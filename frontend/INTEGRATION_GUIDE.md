# TollPay frontend — integration guide (Urdu + English)

Yeh file **setup → API usage → roles → docs** ka order follow karti hai taake tum doosra frontend bhi is backend se jorein ya yeh repo extend karo.

---

## 1. Pehle backend

1. Repo root par `.env` set karo (`DATABASE_URL`, `JWT_SECRET`, blockchain vars jo tum use karte ho).
2. `npx prisma migrate deploy` (ya dev migrate) + `npx prisma generate`.
3. API server chalao: `node src/app.js` ya `npm start` — jo script `package.json` mein ho. Default port **5000**; agar busy ho to backend **5001** le sakta hai — neeche proxy match karo.

---

## 2. Frontend chalana

```bash
cd frontend
npm install
npm run dev
```

- Browser: **http://localhost:5173**
- Vite dev server **5173** par; API calls **`/api/...`** same origin jaati hain kyunki `vite.config.js` mein **proxy** hai:

```js
// vite.config.js — /api → http://localhost:5000
proxy: { "/api": { target: "http://localhost:5000", changeOrigin: true } }
```

**Agar backend 5001 par chal rahi ho** to `vite.config.js` mein `target` ko `http://localhost:5001` kar do, ya root par `.env` banao:

```env
# frontend/.env.development (optional)
VITE_API_URL=http://localhost:5001
```

`VITE_API_URL` set ho to requests **seedha** us URL par jati hain (CORS backend par `5173` allow hona chahiye — repo mein already hai).

---

## 3. Auth (zaroori points)

| Cheez | Detail |
|--------|--------|
| **Access token** | Login / register response se `accessToken` → `localStorage` key **`accessToken`** (yeh repo aisa karti hai). |
| **Header** | Protected routes: `Authorization: Bearer <accessToken>`. |
| **Cookies** | `api()` har request par **`credentials: 'include'`** bhejta hai taake **`refreshToken`** httpOnly cookie aaye / jaye (login, logout, refresh). |
| **Login / register body** | Backend jo expect kare (e.g. `cnic`, `password`) — `Login.jsx` / `Register.jsx` dekho. |

**401 / Token expired** par ideal flow (agar abhi poora implement na ho):

1. Ek dafa `POST /api/auth/refresh` body empty, **`credentials: 'include'`**.
2. Response se naya `accessToken` store karo, phir fail hui request dubara chalao.

Is repo ka `AuthContext` abhi refresh-on-401 automatic wrap nahi karta — agar tum naya UI likh rahe ho to `api()` ke andar ya interceptor mein yeh add kar sakte ho. Details: **`FRONTEND_INTEGRATION_EXPERT.md`** (Auth section).

**Logout:** `POST /api/auth/logout` + `credentials: 'include'` + localStorage se token hatao.

---

## 4. API helper (`src/api/client.js`)

```js
import { api, apiUrl, downloadWithAuth } from "./api/client.js";

// JSON GET/POST/PATCH…
const me = await api("/api/user/me");
await api("/api/toll/charge", {
  method: "POST",
  body: JSON.stringify({ tagId, plazaId, amount }),
});

// CSV (Bearer + cookie) — response blob download
await downloadWithAuth("/api/admin/export/transactions", "transactions.csv");
```

- **`api()`** error par `throw new Error(message)` karta hai — UI mein `try/catch`.
- **`apiUrl()`** zarurat ho to full URL build ke liye (tests, custom fetch).

---

## 5. Roles aur routes (is app ke mutabiq)

| Role | Default home (App.jsx) | Main pages |
|------|-------------------------|------------|
| **USER** | `/dashboard` | Dashboard, Wallet, Transactions |
| **OPERATOR** | `/toll-booth` | Toll booth (+ shift + stats is repo mein) |
| **ADMIN** | `/admin` | Admin + Toll booth (charge bina shift) |

`RequireAuth` + `roles` prop se route protect hota hai — naya page add karte waqt `App.jsx` mein same pattern use karo.

---

## 6. Important API paths (quick reference)

**Auth:** `POST /api/auth/register`, `login`, `refresh`, `logout`

**User:** `GET /api/user/me`, `POST /api/vehicle/register`, `GET /api/tag/me`, `GET /api/tag/qr`

**Wallet:** `GET /api/wallet/balance`, `POST /api/wallet/recharge`

**Transactions:** `GET /api/transactions`, `GET /api/transactions/:id`

**Plazas / toll:** `GET /api/plazas`, `POST /api/toll/charge` (OPERATOR / ADMIN)

**Operator:** `POST /api/operator/shifts/start`, `end`, `GET .../shifts/current`, `GET .../shifts/:id/summary`, **`GET /api/operator/stats/summary`**

**Admin:** `GET/POST/PUT` plazas, users, transactions (see backend `admin.routes.js`), plus expert:

- `GET /api/admin/stats/summary?from=&to=`
- `GET /api/admin/operators/performance?from=&to=&operatorId=`
- `GET /api/admin/system/health`
- `GET /api/admin/export/transactions`, `.../export/audit`
- Blocklist: `GET/POST /api/admin/blocklist`, `PATCH .../:id`

**Swagger:** `http://localhost:<PORT>/api-docs`

---

## 7. Kaunsa doc kab padhna hai

| File | Maqsad |
|------|--------|
| **`FRONTEND_INTEGRATION_EXPERT.md`** | Refresh cookie, suspended 403, shifts, toll headers, rate limits, operator rules. |
| **`FRONTEND_NEW_APIS_INTEGRATION.md`** | Operator performance + operator stats summary + **§6 Expert UI** (jo is repo mein implement hai). |
| **`BACKEND_CHANGES_FOR_FRONTEND.md`** | Pehle wale breaking / additive changes (agar repo mein maujood ho). |

---

## 8. Is repo mein already wired UI (reference)

- **Admin.jsx** — Expert mode toggle, tabs, date range, blocklist, CSV download.
- **TollBooth.jsx** — Operator shift + 7-day stats + last scan chip.
- **Dashboard.jsx / Wallet.jsx** — USER tier + low balance banner.
- **AuthContext.jsx** — login / register / logout / initial `me`.

Naya component likhte waqt in patterns ko copy karo: `useAuth()`, `api()`, error state string.

---

## 9. Production build

```bash
cd frontend
npm run build
```

Output: `frontend/dist/`. Preview: `npm run preview`.

Production mein API same domain par serve karo **ya** `VITE_API_URL` build time par sahi backend URL set karo; CORS mein tumhari web origin allow hona zaroori hai.

---

## 10. Checklist (integrate karte waqt)

- [ ] Backend port aur Vite proxy / `VITE_API_URL` match.
- [ ] Login ke baad `accessToken` save + `credentials: 'include'` on API calls.
- [ ] Role ke hisaab se nav / routes dikhana.
- [ ] OPERATOR toll se pehle **shift start** (backend 400 deta hai warna).
- [ ] Admin expert APIs ke liye Bearer + cookie (CSV ke liye `downloadWithAuth`).
- [ ] Optional: 401 par refresh flow (`FRONTEND_INTEGRATION_EXPERT.md`).

---

*Version: TollPay frontend integration — backend repo ke saath align.*
