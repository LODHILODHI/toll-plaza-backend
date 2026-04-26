# Backend changes — frontend team ke liye (implement / sync checklist)

Yeh document un **API / data** changes ko list karta hai jo backend mein add ya modify hue hain. Alag frontend repo ho to yahi contract maan kar UI update karo.

---

## 1. Database (sirf context)

- **`User`** model par naya optional unique field: **`tagId`** (`String?`, format `TAG-XXXXXX`).
- Purane users jinke DB row mein `tagId` null ho sakta hai — unke liye UI mein `tagId` optional treat karo jab tak vehicle register / backfill na ho.

---

## 2. Auth — response shape change

**`POST /api/auth/register`** aur **`POST /api/auth/login`** dono ke JSON response mein `user` object ab ye field bhejta hai:

| Field       | Type           | Notes |
|------------|----------------|--------|
| `user.tagId` | `string \| null` | Naye signups par signup ke waqt generate; purane accounts par `null` ho sakta hai |

Baaki fields pehle jaisay: `id`, `fullName`, `cnic`, `mobile`, `role`, `walletAddress`, `accessToken`, `message`.

**`POST /api/auth/register` request body:** `role` field agar bhejo bhi to **backend ignore** karta hai — naya user **hamesha `USER`** banega. `OPERATOR` / `ADMIN` sirf **`PATCH /api/admin/users/:id/role`** se (admin token).

**Frontend action:** User state / context mein `tagId` store karo; register ke baad dashboard par Tag / QR dikhane ke liye use ho sakta hai bina extra call ke.

---

## 3. Profile endpoint — naya path (recommended)

| Method | Path | Auth |
|--------|------|------|
| `GET` | **`/api/user/me`** | `Authorization: Bearer <accessToken>` |

Response body (JSON), pehle `GET /api/me` jaisa + **`tagId`**:

```json
{
  "id": "...",
  "fullName": "...",
  "cnic": "...",
  "mobile": "...",
  "role": "USER | OPERATOR | ADMIN",
  "walletAddress": "...",
  "tagId": "TAG-123456",
  "vehicle": { ... } | null
}
```

**Note:** Purana path **`GET /api/me`** ab bhi same handler chalata hai — backward compatible.

**Frontend action:** Profile fetch ke liye prefer **`/api/user/me`**.

---

## 4. Tag / QR endpoints — behaviour

**`GET /api/tag/me`** — `200`:

```json
{ "tagId": "TAG-123456" }
```

- Pehle sirf vehicle par tag tha; ab **`User.tagId` ya `Vehicle.tagId`** dono mein se jo mile (vehicle prefer jab dono hon).
- Agar koi tag assign nahi: **`404`** `{ "error": "No Tag ID assigned yet" }` (pehle kabhi-kabhi "No vehicle registered" tha).

**`GET /api/tag/qr`** — `200`:

```json
{ "tagId": "TAG-123456", "qrCode": "<data URL image base64>" }
```

- Wahi tag resolution rule; same **`404`** jab tag na ho.

**Frontend action:** Error copy handle karo; QR sirf tab dikhao jab `200` ho.

---

## 5. Vehicle register — tag sync

**`POST /api/vehicle/register`** (body unchanged: `vehicleNumber`, `vehicleType`, `vehicleModel`)

- Agar user ke paas pehle se **`User.tagId`** hai (signup par bana), to **naya random tag generate nahi** — wahi `tagId` **Vehicle** par copy hoti hai.
- Agar `User.tagId` null hai (purana user), tab naya tag generate karke **User + Vehicle** dono align hote hain (backend logic).

Response ab bhi `vehicle` object `tagId` ke sath.

**Frontend action:** Koi extra field bhejne ki zaroorat nahi; sirf ye jaan lo ke vehicle ka `tagId` user ke tag se match ho sakta hai.

---

## 6. Toll charge — important breaking-style rules

**`POST /api/toll/charge`** (OPERATOR ya ADMIN; Bearer token)

Body (unchanged keys):

```json
{
  "tagId": "TAG-123456",
  "plazaId": "<plaza UUID>",
  "amount": 50
}
```

**Naye / strict rules:**

1. **Tag resolve:** Pehle sirf `Vehicle.tagId` se user milta tha; ab **`Vehicle` se na mile to `User.tagId`** se user dhundha jata hai. Dono na milen to **`404`**: `{ "error": "No account found for this Tag ID" }`.
2. **Amount:** `amount` **us plaza ke `tollAmount` ke barabar** hona chahiye (float tolerance `0.001`). Warna **`400`**:  
   `{ "error": "Amount must match plaza toll (<number>)" }`.

**Frontend action (zaroori):**

- Plaza dropdown se `plazaId` select karte waqt **`amount` hamesha usi plaza ka `tollAmount`** bhejo (hardcode / stale amount mat bhejo).
- Error message user ko dikhao.

Success response ab bhi roughly:

```json
{
  "message": "Toll charged successfully",
  "txHash": "0x...",
  "tagId": "...",
  "plazaId": "...",
  "plazaName": "...",
  "amount": 50
}
```

---

## 7. Transactions list / detail — extra fields

**`GET /api/transactions`**

Har item ab **enriched** hai (DB columns +):

| Extra field   | Values |
|---------------|--------|
| `plazaName`   | Toll ke liye plaza ka naam; recharge ke liye **`"Wallet recharge"`** |
| `kind`        | **`"TOLL"`** ya **`"RECHARGE"`** |

`plazaId` ab bhi hai (`"RECHARGE"` recharge rows ke liye).

**`GET /api/transactions/:id`**

`{ "transaction": { ...row, "plazaName", "kind" } }` — same enrichment logic.

**Frontend action:** Tables / filters mein `plazaName` aur `kind` use karo; purani sirf-`plazaId` UI ab optional improve ho sakti hai.

---

## 8. Wallet recharge — mirror tag (minor)

**`POST /api/wallet/recharge`** — behaviour same; off-chain mirror record ke `tagId` field mein ab **vehicle tag → user tag → `"N/A"`** priority hai.

**Frontend action:** Zyada tar koi UI change zaroori nahi; sirf transaction list mein tag column meaningful ho sakta hai.

---

## 9. Admin — naye endpoints

Sab par **`Authorization: Bearer <admin token>`** + role **ADMIN**.

### 9.1 Saari plazas (active + inactive)

```http
GET /api/admin/plazas
```

Response:

```json
{ "plazas": [ { "id", "plazaName", "tollAmount", "status" }, ... ] }
```

**`GET /api/plazas`** (normal user / operator) ab bhi sirf **`status === "active"`** plazas deta hai — toll booth ke liye wahi use karna theek hai.

**Frontend action:** Admin “manage plazas” screen ke liye **`GET /api/admin/plazas`** use karo taake inactive bhi dikhen / edit hon.

### 9.2 User role (operators)

```http
PATCH /api/admin/users/:id/role
Content-Type: application/json

{ "role": "USER" | "OPERATOR" | "ADMIN" }
```

- Apni khud ki role change **`400`**: `"Cannot change your own role"`.
- Invalid role: **`400`** `"Invalid role"`.

**Frontend action:** Operator banane / hataane ke liye yahi API call karo.

### 9.3 Baaki admin APIs

Pehle se: `GET /api/admin/users`, `POST /api/admin/plazas`, `PUT /api/admin/plazas/:id`, `GET /api/admin/transactions` — unchanged paths.

**Order note:** `GET /api/admin/plazas` aur `POST /api/admin/plazas` same path prefix par different methods hain — theek hai.

---

## 10. Environment / deploy (frontend ko indirectly)

- Backend ab bhi **`CONTRACT_ADDRESS`**, **`RPC_URL`**, **`BACKEND_WALLET_PRIVATE_KEY`** par contract calls karta hai.
- Agar contract deploy na ho to wallet/toll APIs fail ho sakti hain — UI par generic error handling rakho.

---

## Quick checklist (copy-paste)

- [ ] Login / register response se **`user.tagId`** read karo (nullable).
- [ ] Profile: **`GET /api/user/me`** prefer karo.
- [ ] Tag/QR: naya **`404`** message handle karo.
- [ ] Toll booth: **`amount` = selected plaza ka `tollAmount`**; server error string dikhao.
- [ ] Transactions: **`plazaName`**, **`kind`** columns / filters.
- [ ] Admin: **`GET /api/admin/plazas`**, **`PATCH /api/admin/users/:id/role`**.

---

---

## Expert drop (v2)

Naye models / routes ka poora integration guide: **`FRONTEND_INTEGRATION_EXPERT.md`** (operator shifts, `POST /api/auth/refresh`, blocklist, admin exports, `accountStatus`, idempotency, `/api-docs`, waghera).

*Last updated: TollPay backend sync doc for frontend.*
