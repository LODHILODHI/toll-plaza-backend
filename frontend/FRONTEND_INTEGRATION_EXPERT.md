# TollPay — expert backend integration (frontend)

Yeh document **naye / extend** APIs describe karta hai jo “expert level” backend add ke baad integrate karne hain. Pehle wala `BACKEND_CHANGES_FOR_FRONTEND.md` bhi relevant hai (register, toll amount, `/api/user/me`, waghera).

---

## 1. Auth — refresh cookie + suspended users

### Login / register response

`user` object mein ab **`accountStatus`** (`ACTIVE` | `SUSPENDED`) bhi aata hai.

### Suspended

Agar user **SUSPENDED** ho to:

- **Login:** `403` — `{ "error": "Account suspended" }`
- **Har protected API (Bearer):** `403` — `{ "error": "Account suspended" }`

### Refresh token (opaque) — **httpOnly cookie**

- Login / register ke baad browser ko **`Set-Cookie: refreshToken=...`** milta hai (opaque string, ~96 hex chars).
- **`POST /api/auth/refresh`** — **body empty**; zaroori hai ke request **`credentials: 'include'`** ho taake cookie jaye.
- Success: `{ "accessToken": "...", "user": { ... } }` (same shape as login user + `accountStatus`).

**Frontend checklist**

- `fetch('/api/auth/login', { method:'POST', credentials:'include', ... })` aur register bhi.
- Access token 401 / `Token expired` par **ek baar** `POST /api/auth/refresh` with `credentials:'include'` try karo; success par naya access store karo.
- Logout: `POST /api/auth/logout` with `credentials:'include'` (cookie clear + server session revoke).

**Vite proxy:** same-origin `/api` proxy use ho raha ho to cookie path `/` par theek rehta hai; agar frontend seedha `http://localhost:5000` call kare to **CORS + credentials** backend mein already `credentials: true` + origin `5173` hai — phir bhi `credentials:'include'` zaroori.

---

## 2. Operator — shifts (zaroori toll flow)

**OPERATOR** toll tab charge kar sakta hai jab uska **OPEN shift** ho. Pehle shift start karo.

| Method | Path | Body | Role |
|--------|------|------|------|
| `POST` | `/api/operator/shifts/start` | `{ "plazaId": "<optional uuid>" }` | OPERATOR, ADMIN |
| `POST` | `/api/operator/shifts/end` | — | OPERATOR, ADMIN |
| `GET` | `/api/operator/shifts/current` | — | returns `{ shift: null | {...} }` |
| `GET` | `/api/operator/shifts/:id/summary` | — | operator apni shift; **ADMIN** kisi ki bhi |

**Errors**

- Start jab pehle se OPEN shift ho: `409` + `shift` object.
- Agar operator ko **plaza binding** mili ho aur `start` mein galat `plazaId` ho: `403`.

**Toll booth UI flow**

1. Operator login → `GET /api/operator/shifts/current` — agar `null` ho to **“Start shift”** button → `POST .../start` (optional plaza).
2. Phir toll charge (neeche).
3. Shift khatam: **“End shift”** → `POST .../end`.
4. Optional: end ke baad **summary** screen → `GET .../shifts/:id/summary` (totals + transaction list).

---

## 3. Plazas list — operator filtering

**`GET /api/plazas`** (Bearer)

- **USER / ADMIN:** saari active plazas (pehle jaisa behaviour intent).
- **OPERATOR** jis ke paas **kam az kam ek** `operatorPlazas` assignment ho (admin ne set ki ho): sirf **assigned** plazas.
- **OPERATOR** jis ke paas **koi assignment na ho** (empty list): **saari** active plazas (backward compatible / demo).

Assignment set karne ke liye admin API neeche.

---

## 4. Toll charge — naye headers / fields

**`POST /api/toll/charge`** (OPERATOR ya ADMIN)

### Idempotency (optional)

- Header: **`Idempotency-Key: <unique string>`** ya body: `"idempotencyKey": "..."`.
- Agar same key pehle successful mirror row bani ho to **`200`** + `{ "duplicate": true, ... }` (same `txHash` waghera) — UI duplicate submit / double Enter handle kar sakti hai.

### Blocklist

- Blocked tag / CNIC par **`403`** — `{ "error": "This Tag ID is blocked" }` ya `"This account is blocked"`.

### Operator rules

- **Plaza binding:** agar operator ko plazas assign hon to sirf unhi par charge.
- **OPEN shift zaroori** — bina shift: **`400`** `"Start an operator shift before charging toll"`.

### Response extra field

- Success body mein optional **`shiftId`** (mirror row se link).

### Admin optional

- Body mein **`shiftId`** optional — sirf **ADMIN** toll ko kisi recorded shift se link karne ke liye (rare).

---

## 5. Profile — `GET /api/user/me`

Response mein **`accountStatus`** add ho chuka hai.

Operators ke liye **`operatorPlazas`** ab **`GET /api/admin/users`** response mein nested hai (admin UI); normal user `/api/user/me` par abhi **operatorPlazas include nahi** (sirf admin list detailed hai). Agar operator ko apni assignments chahiye to admin users API use karo ya future mein `/api/user/me` extend karwa sakte ho.

---

## 6. Admin — naye endpoints (sab `Authorization: Bearer` + role **ADMIN**)

### Stats

- **`GET /api/admin/stats/summary?from=<ISO>&to=<ISO>`**  
  Toll count, toll revenue, recharge sum, `byPlaza[]`.

### System health

- **`GET /api/admin/system/health`**  
  `{ database: { ok }, blockchain: { ok, rpcUrl, contractAddress, blockNumber? } }`

### CSV export (browser download)

- **`GET /api/admin/export/transactions`** → `Content-Disposition: attachment; filename="transactions.csv"`
- **`GET /api/admin/export/audit`** → `audit.csv`

### Blocklist

- **`GET /api/admin/blocklist`** — active items  
- **`POST /api/admin/blocklist`** — body `{ "kind": "TAG" | "CNIC", "value": "...", "reason": "..." }`  
- **`PATCH /api/admin/blocklist/:id`** — body `{ "active": false }` (soft deactivate)

### Operator ↔ plaza binding

- **`PUT /api/admin/operators/:operatorId/plazas`**  
  Body: `{ "plazaIds": ["uuid1", "uuid2"] }` — **poori list replace** hoti hai. Empty array = “sab plazas allowed” (unrestricted operator).

### User suspend

- **`PATCH /api/admin/users/:id/account-status`**  
  Body: `{ "accountStatus": "ACTIVE" | "SUSPENDED" }`  
  Khud ko change nahi kar sakta (`400`).

### Reconcile (sample)

- **`GET /api/admin/reconcile`** — max ~40 users: on-chain balance vs mirror-based heuristic `drift` (FYP demo / tooling).

### Pehle se maujood

- `PATCH /api/admin/users/:id/role`, plazas CRUD, transactions list — unchanged paths; **audit** in actions ke peechay DB mein likha ja sakta hai.

---

## 7. Swagger

- Browser: **`http://localhost:<PORT>/api-docs`** (PORT wahi jo server print kare — 5000 ya fallback 5001…).

---

## 8. Rate limits (high level)

- Auth `register` / `login`: ~80 / 15 min per IP (order of magnitude).
- `refresh`: ~60 / 5 min.
- `POST /api/toll/charge`: ~120 / min per IP.

UI par agar `429` aaye to user ko “thodi dair baad try karein” dikhao.

---

## 9. DB migration reminder

Backend repo mein **`npx prisma migrate deploy`** (ya dev migrate) chal chuka ho + **`npx prisma generate`** — taake Prisma client naye models (Session, OperatorShift, …) use kar sake.

---

## 10. Suggested UI pages (short)

| Area | Idea |
|------|------|
| Operator | Shift strip (current / start / end) + toll form; after end → summary link |
| Admin | Stats cards, system health widget, CSV buttons, blocklist table + form, operator plaza multi-select, user row suspend toggle |
| Auth | `accountStatus` badge; refresh flow on 401 |

---

*Document version: expert backend drop — backend team ke saath sync karke implement karo.*
