# TollPay — naye APIs (frontend integration)

**Setup / ports / auth / roles:** pehle **`INTEGRATION_GUIDE.md`** (same `frontend/` folder) padho.

Yeh document **isi drop** ke naye endpoints explain karta hai jo pehle `FRONTEND_INTEGRATION_EXPERT.md` / `BACKEND_CHANGES_FOR_FRONTEND.md` mein cover nahi the — **operator analytics + admin operator performance**.

Baqi auth, shifts, toll charge, admin blocklist, waghera ke liye pehle wale docs relevant hain.

---

## 1. Admin — har operator: scans, revenue, shifts

### `GET /api/admin/operators/performance`

- **Auth:** `Authorization: Bearer <accessToken>`
- **Role:** sirf **ADMIN** (baqi admin routes jaisa)

### Query parameters (optional)

| Param | Meaning |
|--------|--------|
| `from` | ISO datetime — range start (default: poori history, practically epoch se) |
| `to` | ISO datetime — range end (default: ab) |
| `operatorId` | Agar sirf **ek** operator chahiye ho to us user ka UUID |

### Response (JSON)

```json
{
  "range": { "from": "...", "to": "..." },
  "operators": [
    {
      "id": "uuid",
      "fullName": "...",
      "cnic": "...",
      "mobile": "...",
      "scanCount": 42,
      "totalRevenue": 1260.5,
      "shifts": [
        {
          "shiftId": "uuid",
          "operatorId": "uuid",
          "status": "CLOSED",
          "startedAt": "...",
          "endedAt": "...",
          "plazaId": "uuid-or-null",
          "plazaName": "..." ,
          "scansTotal": 10,
          "revenueTotal": 300,
          "scansInRange": 8,
          "revenueInRange": 240
        }
      ]
    }
  ]
}
```

### Fields ka matlab

- **`scanCount` / `totalRevenue` (operator level):** sirf un toll transactions ka jo **`createdAt`** `from`–`to` ke andar hon **aur** jin ka `shiftId` ho (yani operator shift se link). `RECHARGE` count nahi hota.
- **`shifts`:** jo shifts is date range se **overlap** karti hon (start/end logic backend par). Har shift par:
  - **`scansTotal` / `revenueTotal`:** us shift par **kul zindagi** mein kitne toll (poori shift).
  - **`scansInRange` / `revenueInRange`:** sirf `from`–`to` ke andar hone wale toll us shift par.

### Frontend ideas

- Admin page par **date range** (preset: aaj, kal se aaj, maah) → `from` / `to` query mein bhejo.
- Table: operator name, CNIC, **scanCount**, **totalRevenue**; row expand / drawer mein **shifts** list (start, end, OPEN/CLOSED, plaza, scans).
- Optional filter: dropdown se `operatorId` pass karo taake ek operator drill-down.

### Example call (same pattern as baqi admin APIs)

```js
import { api } from "./api/client";

const q = new URLSearchParams();
q.set("from", new Date(Date.now() - 7 * 864e5).toISOString());
q.set("to", new Date().toISOString());

const data = await api(`/api/admin/operators/performance?${q}`);
// data.operators — render
```

---

## 2. Operator — apna dashboard (stats + shifts)

### `GET /api/operator/stats/summary`

- **Auth:** Bearer
- **Role:** response tabhi milta hai jab logged-in user **`OPERATOR`** ho.

**Agar ADMIN is URL ko call kare** to **`403`** + `{ "error": "Only operators can view this dashboard" }`.

> Note: Route file mein `OPERATOR` + `ADMIN` dono middleware allowed hain (baqi shift APIs ke liye), lekin **is handler** mein sirf operator ko data diya jata hai.

### Query (optional)

Same: **`from`**, **`to`** (ISO). Default: poori history range.

### Response (JSON)

```json
{
  "range": { "from": "...", "to": "..." },
  "summary": {
    "scanCount": 15,
    "totalRevenue": 450
  },
  "shifts": [
    {
      "shiftId": "uuid",
      "operatorId": "uuid",
      "status": "CLOSED",
      "startedAt": "...",
      "endedAt": "...",
      "plazaId": "...",
      "plazaName": "...",
      "scansTotal": 10,
      "revenueTotal": 300,
      "scansInRange": 10,
      "revenueInRange": 300
    }
  ]
}
```

`shifts` array ka shape admin performance wale shift objects jaisa hi hai (is operator ki shifts).

### Frontend ideas

- Operator dashboard / home: cards **“Scans (range)”**, **“Toll amount (range)”** + list **recent shifts** (start/end, scans, amount).
- `TollBooth` ya alag **“My stats”** page — mount par default last **7 din** ka `from`/`to` set karna achha UX.

```js
const q = new URLSearchParams();
q.set("from", startOfTodayOrWeek);
q.set("to", new Date().toISOString());
const data = await api(`/api/operator/stats/summary?${q}`);
```

---

## 3. Pehle se maujood (reference)

- **`GET /api/operator/shifts/:id/summary`** — **ek** shift ki detail + us shift ki **transactions[]** (poori list). Analytics table ke liye upar wale summary endpoints zyada suitable hain.
- **`GET /api/admin/stats/summary`** — system-wide toll/recharge/plaza breakdown (operator-wise nahi).

---

## 4. Swagger

Browser: **`http://localhost:<PORT>/api-docs`** — paths update hon to yahan bhi dikhenge (`/api/admin/operators/performance`, `/api/operator/stats/summary`).

---

## 5. Chhoti checklist

- [ ] Admin UI: `operators/performance` + date range (+ optional operator filter).
- [ ] Operator UI: `stats/summary` + **403** handle (agar koi admin URL test kare).
- [ ] Dono responses mein **`range.from` / `range.to`** ISO strings — UI par format karke dikhana.
- [ ] Auth refresh / `credentials: 'include'` waghera ke liye `FRONTEND_INTEGRATION_EXPERT.md` dekho (yeh naye GETs sirf Bearer use karti hain jaisa `client.js`).

---

## 6. Expert mode UI (implemented in frontend)

- **Admin:** toggle **Expert mode** (saved in `localStorage` key `tollpay_admin_expert`). Tabs: **Analytics**, **Operators**, **System**, **Blocklist**, **CSV**, **Core data**. Date presets (Today / 7d / 30d / all) drive stats + operator performance queries. CSV buttons use `downloadWithAuth()` with Bearer + `credentials: 'include'`.
- **Operator — Toll booth:** **Start / End shift**, 7-day **scan / revenue / best shift** strip, **last successful scan** chip, `Enter` tip.
- **User — Dashboard / Wallet:** **Traveller tier** (Explorer → Bronze → Silver → Gold) from toll trip count; **low balance** banner when balance &lt; 200 PKR (no SMS).

---

*Document: operator + admin analytics APIs — backend ke saath sync.*
