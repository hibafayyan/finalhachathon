# Sahulat — Trusted Home & Technical Services Platform

Sahulat is a full-stack MERN services marketplace (`JavaScript / JSX ES Modules`) connecting homeowners with background-verified technicians (**AC & HVAC**, **Electrical**, **Plumbing**, **Appliance Repair**, **Carpentry**, **Home Cleaning**). It includes role-based access control (Customer, Provider, Admin), Multer + Cloudinary document verification, append-only booking status tracking (`SH-2026-XXXX`), Booking QR Code generation & camera/manual QR verification, **Smart Polling** notifications, an idempotent simulated **Sahulat Wallet** with receipts, and an Admin analytics & moderation console.

---

## Project Structure

```text
sahulat/
├── frontend/
│   ├── public/                 # Static assets (favicon.svg)
│   ├── src/
│   │   ├── assets/             # Product photography & visual assets
│   │   ├── components/         # Navbar, NotificationDrawer, ReceiptModal, BookingQrCard
│   │   ├── context/            # AuthContext (in-memory Bearer JWT)
│   │   ├── hooks/              # useSmartPolling hook (5s REST polling)
│   │   ├── layouts/            # MainLayout shell
│   │   ├── pages/              # HomePage, AuthPage, Customer/Provider/Admin, BookingDetailsPage, QrScannerPage
│   │   ├── routes/             # ProtectedRoute (RBAC route guard)
│   │   ├── services/           # Axios client (VITE_API_URL)
│   │   ├── utils/              # Categories, areas, status badges, PKR formatters
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   ├── vercel.json             # SPA client-side route rewrites
│   ├── .env
│   └── .gitignore
├── backend/
│   ├── config/                 # env.js & db.js (MongoDB Atlas + in-memory fallback)
│   ├── controllers/            # auth, provider, booking (+QR verify), notification, wallet, admin
│   ├── middleware/             # JWT auth/RBAC & Multer + Cloudinary uploads
│   ├── models/                 # Mongoose schemas
│   ├── routes/                 # Express REST API routes
│   ├── utils/                  # State machine constants & dual-mode dataStore
│   ├── app.js                  # Express app, CORS, error handler
│   ├── index.js                # Standalone local & Vercel serverless entry
│   ├── package.json
│   ├── vercel.json             # Vercel Node.js API routing
│   ├── .env
│   └── .gitignore
├── .gitignore
├── package.json                # Root workspace scripts (dev/build/lint)
├── server.js                   # Unified local preview server (port 3000)
└── README.md
```

---

## Running Locally

### Option 1: Separate Frontend & Backend Servers (Recommended for Local Development)

1. **Install dependencies independently:**
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```
2. **Start the Backend API (Port `5000`):**
   ```bash
   cd backend
   npm run dev
   ```
3. **Start the Frontend Dev Server (Port `5173`, proxies `/api` to `http://127.0.0.1:5000`):**
   ```bash
   cd frontend
   npm run dev
   ```
4. Open `http://localhost:5173`.

### Option 2: Unified Local Server (Port `3000`)

```bash
npm run install:all
npm run dev
```

Open `http://localhost:3000`.

---

## Environment Variable & Vercel Deployment Guide

> **Email / SMTP:** No email or SMTP integration is used anywhere in the Sahulat codebase (`nodemailer` / `SMTP_*` variables do not exist).  
> **Security Rule:** Never expose backend secrets (`MONGODB_URI`, `JWT_SECRET`, `ADMIN_INVITE_CODE`, `CLOUDINARY_API_SECRET`) in `frontend/.env` or any `VITE_*` variable, and never commit `.env` files to GitHub.

---

### SECTION 1: BACKEND — VERCEL ENVIRONMENT VARIABLES

- **Vercel Project Root Directory:** `backend`
- **Entrypoint / Routing:** `backend/index.js` via `backend/vercel.json`
- **Source Files Inspected:** `backend/config/env.js`, `backend/config/db.js`, `backend/app.js`, `backend/index.js`, `backend/middleware/auth.js`, `backend/middleware/upload.js`, `backend/controllers/authController.js`, `backend/models/schemas.js`, and `server.js`

| Environment Variable (Exact Name) | Required / Optional | Purpose in Codebase | Where to Obtain Value | Needed In | Different on Vercel? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `MONGODB_URI` | **Required** (Production) / Optional (Local falls back to seeded memory) | MongoDB Atlas connection string (`backend/config/env.js`, `db.js`, `app.js`). Without it, serverless invocations lose data between cold starts. | MongoDB Atlas → Cluster → **Connect** → **Drivers** (`mongodb+srv://...`) | Both | Recommended (use a dedicated production DB/cluster, or same Atlas cluster with production DB name) |
| `JWT_SECRET` | **Required** (Production) / Optional (Local uses ephemeral secret) | Signs and verifies Bearer JWT tokens (`backend/middleware/auth.js`). Without it, tokens fail verification across Vercel serverless instances. | Generate a random 64-char hex string (`openssl rand -hex 32`) | Both | **Yes** (use a unique production secret distinct from local dev) |
| `JWT_EXPIRES_IN` | Optional (defaults to `7d`) | JWT token expiration duration passed to `jsonwebtoken` (`env.js`, `middleware/auth.js`). | Duration string such as `7d`, `24h`, or `12h` | Both | Optional (same `7d` works, or tighten for production) |
| `ADMIN_INVITE_CODE` | **Required** (to enable `/api/auth/admin/signup`) | Server-side secret validated with SHA-256 timing-safe comparison (`controllers/authController.js`). If unset, invite-code Admin signup is disabled. | Self-chosen strong passphrase | Both | **Yes** (use a strong private production invite code) |
| `CLOUDINARY_CLOUD_NAME` | **Required on Vercel** for persistent uploads / Optional locally (memory fallback) | Cloudinary cloud name for provider CNIC & certificate uploads (`middleware/upload.js`). Local `/api/uploads/:fileId` memory fallback does not persist across Vercel functions. | Cloudinary Console → **Programmable Media** → **API Keys** | Both | Optional (can share or use separate prod Cloudinary environment) |
| `CLOUDINARY_API_KEY` | **Required on Vercel** for persistent uploads / Optional locally | Cloudinary API key (`config/env.js`, `middleware/upload.js`). | Cloudinary Console → **API Keys** | Both | Optional (matches chosen Cloudinary cloud) |
| `CLOUDINARY_API_SECRET` | **Required on Vercel** for persistent uploads / Optional locally | Cloudinary API secret for signed upload streams (`config/env.js`, `middleware/upload.js`). | Cloudinary Console → **API Keys** | Both | Optional (matches chosen Cloudinary cloud) |
| `FRONTEND_URL` | **Required on Vercel** (with or via `CORS_ORIGIN`) / Optional locally | Added directly to the backend CORS allowlist (`config/env.js`, `app.js`). Trailing slashes are stripped automatically. | Copy the deployed **Frontend Vercel URL** (e.g. `https://sahulat-web.vercel.app`) | Production | **Yes** (not needed locally; must match deployed Vercel frontend origin) |
| `CORS_ORIGIN` | **Required on Vercel** if multiple origins are used / Optional locally | Comma-separated list of allowed browser origins (`config/env.js`, `app.js`). `localhost:3000/5173/8080` are already allowed by default. | Exact frontend origin(s), e.g. `https://sahulat-web.vercel.app,https://sahulat.pk` | Both | **Yes** (set to your deployed Frontend Vercel origin(s); no trailing `/`) |
| `NODE_ENV` | Optional (auto-set to `production` by Vercel) | Set to `production` to disable demo quick-login when MongoDB is connected (`controllers/authController.js`). | `development` locally, `production` on Vercel | Both | **Yes** (`development` locally, `production` on Vercel) |
| `APP_URL` | Optional (AI Studio / Cloud Run only) | Auto-set in AI Studio/Cloud Run previews and added to CORS allowlist (`app.js`, `env.js`). | Not required on Vercel (or set to backend URL if needed) | AI Studio / Cloud Run | Not needed on Vercel |
| `PORT` | Optional (Local only; defaults to `5000`) | HTTP listen port in standalone `backend/index.js`. Ignored on Vercel because `if (!process.env.VERCEL)` skips `app.listen`. | Any local port (e.g. `5000`) | Local only | **Do not set on Vercel** |
| `VERCEL` | Platform-managed (Never set manually) | Automatically injected by Vercel (`"1"`). Causes `backend/index.js` to export the Express app instead of calling `app.listen`. | Set automatically by Vercel | Production (auto) | Platform-managed |
| `SERVER_PORT` | Optional (Unified root `server.js` only; defaults to `3000`) | Port override for root `server.js` local preview. Not used by `backend/` or `frontend/` Vercel projects. | `3000` (local unified preview only) | Local unified server only | Not used on Vercel |

---

### SECTION 2: FRONTEND — VERCEL ENVIRONMENT VARIABLES

- **Vercel Project Root Directory:** `frontend`
- **Framework / Build:** Vite (`npm run build` → `dist/`, SPA fallback via `frontend/vercel.json`)
- **Source Files Inspected:** `frontend/src/services/api.js`, `frontend/vite.config.js`, `frontend/.env`

| Environment Variable (Exact Name) | Required / Optional | Purpose in Codebase | Local Value (`frontend/.env`) | Production Value (Frontend Vercel Project) |
| :--- | :--- | :--- | :--- | :--- |
| `VITE_API_URL` | **Required** (Production) | Base API URL for Axios (`frontend/src/services/api.js`). Automatically appends `/api` if omitted and rejects `localhost` URLs when running on a remote host. | `/api` (proxied by `vite.config.js` to `http://127.0.0.1:5000`) | `https://<your-backend-project>.vercel.app/api` |
| `VITE_API_BASE_URL` | **Legacy / Duplicate Alias (Do not set)** | Read only as a fallback if `VITE_API_URL` is unset (`api.js` line 6). Leftover from before restructuring. | Omit (use `VITE_API_URL`) | **Do not add on Vercel** (use `VITE_API_URL` only) |
| `DISABLE_HMR` | Optional (Local/AI Studio dev only) | Disables Vite HMR & file watching (`frontend/vite.config.js`). Unused in `vite build`. | Optional (`true` in AI Studio) | **Do not add on Vercel** |

> **Frontend vs. Backend Separation:** Only `VITE_API_URL` belongs in the **Frontend** Vercel project (Vite embeds `VITE_*` values into public browser JavaScript). Never add database, JWT, Admin invite, or Cloudinary API secrets to the Frontend project.

---

### CORS, URL Wiring & Duplicate/Obsolete Notes

- **`VITE_API_URL`** (Frontend Vercel Project) must point to your deployed **Backend** domain ending in `/api`: `https://<your-backend-project>.vercel.app/api`.
- **`FRONTEND_URL`** and/or **`CORS_ORIGIN`** (Backend Vercel Project) must contain your deployed **Frontend** domain **without a trailing slash or path**: `https://<your-frontend-project>.vercel.app`.
- **`APP_URL`** is only needed for Google AI Studio / Cloud Run preview containers (`backend/app.js` also notes a minor internal duplication where `APP_URL` is read in both `backend/config/env.js` and `backend/app.js`). You can omit `APP_URL` on Vercel.
- **`VITE_API_BASE_URL`** is a legacy fallback alias kept for backward compatibility in `frontend/src/services/api.js`—configure **`VITE_API_URL`** only.

---

### Ready-to-Use Vercel Environment Variable Checklist

#### 1. Backend Vercel Project (Root Directory: `backend`)
- [ ] `MONGODB_URI`
- [ ] `JWT_SECRET`
- [ ] `JWT_EXPIRES_IN` *(optional, e.g. `7d`)*
- [ ] `ADMIN_INVITE_CODE`
- [ ] `CLOUDINARY_CLOUD_NAME`
- [ ] `CLOUDINARY_API_KEY`
- [ ] `CLOUDINARY_API_SECRET`
- [ ] `FRONTEND_URL` *(set to `https://<your-frontend-domain>.vercel.app`)*
- [ ] `CORS_ORIGIN` *(set to `https://<your-frontend-domain>.vercel.app`, comma-separated if multiple)*
- [ ] `NODE_ENV` *(optional — Vercel defaults to `production`; set `production` explicitly if desired)*

*(Do NOT set `PORT`, `VERCEL`, `SERVER_PORT`, or `VITE_*` in the Backend Vercel project.)*

#### 2. Frontend Vercel Project (Root Directory: `frontend`)
- [ ] `VITE_API_URL` *(set to `https://<your-backend-domain>.vercel.app/api`)*

*(Do NOT set `VITE_API_BASE_URL`, `DISABLE_HMR`, or any backend secrets in the Frontend Vercel project.)*

