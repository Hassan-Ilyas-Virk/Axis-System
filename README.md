# Axis System — Account Unit

A modular financial tracking module: log income and expenditure, and monitor a
live current balance (`Total Income − Total Expenditure`).

## Architecture
**Client-side rendered MERN app, deployable on Vercel.** The UI is a React
single-page app that renders in the browser and talks to a small Express API
over JSON. All logic — conditional validation, balance computation, history
filtering/pagination — lives in the API, which is the only thing that holds the
MongoDB connection (credentials never reach the browser).

On Vercel the React app is served as static assets from the CDN, and the Express
app runs as a single serverless function mounted at `/api/*`.

## Stack
- **Frontend:** React 18 + React Router + Vite, Tailwind CSS v4 (client-side render, responsive)
- **Backend / logic:** Express (Node), running as a Vercel serverless function
- **Auth:** JWT (bcrypt-hashed passwords) with role-based access control
- **Database:** MongoDB Atlas via Mongoose
- **Data layer:** plain `fetch` + React hooks (no extra state library)

## Project layout
Only `api/index.js` is deployed as a serverless function — everything under `/api`
becomes a function on Vercel, so shared app code lives in `server/` and CLI tools
in `scripts/`.
```
Axis System/
├── api/
│   └── index.js             # The one Vercel function — forwards to server/app.js
├── server/                  # Express app + logic (bundled into the function)
│   ├── app.js               # Routes: auth, users, balance, income, expenditure, inventory, history
│   ├── db.js                # Cached Mongoose connection (reads MONGO_URL from env)
│   ├── auth.js              # JWT sign/verify, bcrypt, requireAuth / requireRole
│   └── models/
│       ├── Income.js        # Schema + conditional-required validators
│       ├── Expenditure.js   # + inventory_items[] link (Procurement Bill ↔ Inventory)
│       ├── Inventory.js     # Stock item: name, part/serial, bill, class_type
│       └── User.js          # name / email / passwordHash / role
├── scripts/                 # Local CLI tools (not deployed)
│   ├── dev-server.js        # Runs the Express app on :3001 for local dev
│   ├── seed-admin.js        # Create/promote the first Admin (npm run seed:admin)
│   └── set-user.js          # Change an account's email/name/password (npm run set:user)
├── src/                     # React SPA
│   ├── main.jsx
│   ├── App.jsx              # Layout: nav + balance sheet + role-gated routes
│   ├── auth.jsx             # Auth context + permission helpers
│   ├── api.js               # fetch wrapper (attaches JWT) + formatters
│   └── pages/               # Login, Income, Expenditure, History, Users
├── index.html
├── vite.config.js           # Dev proxy: /api -> localhost:3001
├── vercel.json              # /api/* -> function, everything else -> SPA
├── package.json
├── .env                     # MONGO_URL, DB_NAME, JWT_SECRET (git-ignored)
└── .env.example
```

## Roles & permissions
| Capability                | Admin | COO | Account Manager | User |
|---------------------------|:-----:|:---:|:---------------:|:----:|
| View history + balance    |  ✅   | ✅  |       ✅        |  ✅  |
| Add / delete Income       |  ✅   | ✅  |       ❌        |  ❌  |
| Add / delete Expenditure  |  ✅   | ✅  |       ✅        |  ❌  |
| Manage user accounts      |  ✅   | ❌  |       ❌        |  ❌  |

Permissions are enforced **server-side** on every route (`server/auth.js`) and
mirrored in the UI. Admins manage accounts (create, change role, reset password,
delete) from the **Users** page.

## Running locally
`npm run dev` starts **both** the Express API (`:3001`) and the Vite dev server
(`:5173`) together — Vite proxies `/api` to the API, so it behaves like Vercel.

```bash
cp .env.example .env          # then set MONGO_URL and JWT_SECRET
npm install
npm run seed:admin            # create the first Admin (uses ADMIN_* from .env)
npm run dev
```

Then open **http://localhost:5173/** and sign in.

> If you see a `500` / `ECONNREFUSED` on `/api/*`, the API process isn't running —
> use `npm run dev` (which starts both), not just `vite`.

## Deploying to Vercel
1. Push this repo to GitHub and import it in Vercel (framework auto-detects as **Vite**).
2. In **Project → Settings → Environment Variables**, set:
   - `MONGO_URL` — your Atlas connection string
   - `DB_NAME` — `axis_system`
   - `JWT_SECRET` — a long random string
3. Deploy. `vercel.json` routes `/api/*` to the Express function and serves the
   React SPA for everything else; `npm run build` outputs the static site to `dist/`.
4. Create your first Admin against the same cluster by running `npm run seed:admin`
   locally (with the production `MONGO_URL` in your `.env`).

## Pages
| Route          | Purpose                                                            |
|----------------|--------------------------------------------------------------------|
| `/`            | **Income** — log incoming funds                                    |
| `/expenditure` | **Expenditure** — log outgoing funds                               |
| `/history`     | **History** — filter by kind + date range, ordered newest first, paginated |

The balance sheet (Total Income / Total Expenditure / Current Balance) is shown
on every page and refreshes after each add/delete.

### History filters
- **Kind:** Both · Income · Expenditure
- **Period:** All time · This week (last 7 days) · This month (last 30 days) ·
  Custom range (From / To dates)
- 10 records per page, ordered by transaction timestamp (newest first).
- Filters are reflected in the URL, so a filtered view is bookmarkable/shareable.

## Data model & conditional rules

**Income** — `amount`, `source`, `transaction_date`, `type`
- `Petty Cash` → no extra fields
- `Procurement Money` → **`items_list` required**
- `Special Fund` → **`description` required**

**Expenditure** — `amount`, `transaction_date`, `type`
- `Petty Cash` → no extra fields
- `Procurement Bill` → **`description` required**
- `Utility Bill` → **`description` required**

Conditional rules are enforced in the API (`server/models/*.js`) via Mongoose
`required` validators. If a rule is violated the API responds `400` with a
message, and the form shows it while preserving the entered values.

## Notes
- Data is unchanged from the previous version — the same Atlas collections
  (`income`, `expenditure`) are reused via Mongoose; accounts live in `users`.
- `.env` holds the MongoDB connection string and `JWT_SECRET`, and is git-ignored.
  The current credentials are live — rotate them in Atlas before sharing.
