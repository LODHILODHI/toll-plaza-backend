# TollPay frontend

Yeh folder **naya** add hua hai — pehle sirf Node/Express backend repo tha. Ab yahan **Vite + React** ka web UI hai jo TollPay APIs ko call karta hai.

## Kya change / add hua

| Pehle | Ab |
|--------|-----|
| Koi React/Next app repo mein nahi thi | `frontend/` mein poora SPA |
| Sirf API (`localhost:5000`) | Browser se **7 pages**: Register, Login, Dashboard, Wallet, Transactions, Toll booth, Admin |
| CORS pehle se `http://localhost:5173` ke liye set tha | Ab wahi port par **Vite dev server** chalao — backend se match |

## Pages (routes)

| Route | Kaam |
|--------|------|
| `/register` | User signup → backend `POST /api/auth/register` (ab response mein **Tag ID** bhi aati hai) |
| `/login` | CNIC + password → role ke hisaab se redirect (USER → dashboard, OPERATOR → toll booth, ADMIN → admin) |
| `/dashboard` | Profile, Tag ID, QR (print), vehicle form, recent transactions |
| `/wallet` | Balance + **Recharge** → `POST /api/wallet/recharge` (contract `topUp`) |
| `/transactions` | Poori list + plaza name / type (backend ne enrich kiya) |
| `/toll-booth` | Sirf **OPERATOR** ya **ADMIN** — Tag input **auto-focus**, USB scanner Enter se charge (form submit) |
| `/admin` | Sirf **ADMIN** — plazas, users ki role (operator banane ke liye), saari transactions |

**Note:** Seed ke baad demo **OPERATOR** account pehle se maujood hai; naye operators ke liye admin panel se role change karo.

## Expert APIs (frontend integration)

Naye features (operator shifts, blocklist, admin stats/CSV, refresh cookie, suspend, …) ke liye:  
**`frontend/FRONTEND_INTEGRATION_EXPERT.md`**

## Demo logins — screenshot table

Browser mein khol kar screenshot: **`frontend/demo-accounts-screenshot.html`** (Admin / User / Operator — CNIC + password table).

## Chalana ka tareeqa

1. Backend (repo root): **ek hi command** local chain + deploy + API: `npm run dev:all` (Hardhat node **8545**, phir deploy, phir **5000**). Sirf API (agar chain pehle se chal rahi ho): `npm run dev`.
2. MySQL + Prisma migrate / generate theek hon.
3. Is folder mein: `npm install` phir `npm run dev` → [http://localhost:5173](http://localhost:5173).

**Proxy:** `vite.config.js` mein `/api` → `http://localhost:5000` proxy hai, is liye browser se seedha `/api/...` call ho sakti hai (alag se `VITE_API_URL` zaroori nahi jab dono local hon).

Agar API alag host/port par ho to root par `.env` banao:

```env
VITE_API_URL=http://localhost:5000
```

## Auth

Login/register ke baad **JWT** `localStorage` key `accessToken` mein save hota hai; har request par `Authorization: Bearer …` bheja jata hai.

## Backend se jude naye / relevant changes (short)

- **`GET /api/user/me`** — spec jaisa path (purana `GET /api/me` bhi chalta hai).
- Register par **Tag ID** (`TAG-XXXXXX`) user create hote waqt generate hoti hai; QR `/api/tag/qr` se.
- Toll charge par **amount plaza ke toll ke barabar** hona zaroori hai (backend validation).
- Admin: **`GET /api/admin/plazas`**, **`PATCH /api/admin/users/:id/role`** (operators).

In details ke liye repo root par backend files / previous commit diff dekho.
