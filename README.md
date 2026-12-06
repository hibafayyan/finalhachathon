# Sahulat — Trusted Home & Technical Services Platform

Sahulat is a full-stack MERN services marketplace connecting homeowners with background-verified technicians (AC & HVAC, Electrical, Plumbing, Appliance Repair, Carpentry, Home Cleaning). It features role-based access control (Customer, Provider, Admin), Multer + Cloudinary document verification, immutable booking status tracking (`SH-2026-XXXX`), **Smart Polling** over REST APIs (no Socket.IO/WebSockets), an idempotent simulated Sahulat Wallet with receipts, and an Admin operations console.

---

## System Architecture

```text
+-------------------------------------------------------------------+
|                        FRONTEND (React + Vite)                    |
|  - Pages: Home Directory, Auth, Customer, Provider, Admin         |
|  - State: AuthContext (JWT in memory), React Hook Form            |
|  - Smart Polling Hook (5s interval, pauses when tab is hidden,    |
|    AbortController deduplication, cursor ?since= timestamps)      |
+-------------------------------+-----------------------------------+
                                |
                    Axios REST API (Bearer JWT)
                                |
                                v
+-------------------------------------------------------------------+
|                   BACKEND (Express.js + Node.js)                  |
|  - Middleware: JWT authenticate, authorize(role), Multer upload   |
|  - Controllers: Auth, Provider, Booking, Notification,            |
|                 Wallet (Idempotency-Key), Admin Analytics         |
+---------------+-------------------------------+-------------------+
                |                               |
                v                               v
+-------------------------------+   +-------------------------------+
|     DATABASE (MongoDB)        |   |   FILE STORAGE (Cloudinary)   |
|  - User, ProviderProfile      |   |  - CNIC & Trade Certificates  |
|  - Booking (append-only hist) |   |  - 5MB JPG/PNG/WebP/PDF limit |
|  - Notification, Receipt      |   +-------------------------------+
|  - WalletTransaction          |
+-------------------------------+
```

---

## Folder Structure

- `src/` — React frontend application
  - `components/` — Reusable UI (`Navbar`, `NotificationDrawer`, `ReceiptModal`)
  - `context/` — `AuthContext` holding user session & JWT in memory
  - `hooks/` — `useSmartPolling` hook with tab-visibility awareness
  - `layouts/` — `MainLayout` combining top bar, footer, and notification polling
  - `pages/` — `HomePage`, `AuthPage`, `CustomerPortalPage`, `ProviderPortalPage`, `AdminDashboardPage`
  - `routes/` — `ProtectedRoute` for role-based navigation
  - `services/` — Axios client (`apiClient`) with Bearer interceptor
  - `utils/` — Domain TypeScript types, categories, areas, and PKR formatters
- `backend/` — Express REST API & MongoDB layer
  - `config/` — Environment variables (`env.ts`) and MongoDB connector (`db.ts`)
  - `controllers/` — Route handlers for Auth, Providers, Bookings, Notifications, Wallet, Admin
  - `middleware/` — JWT & RBAC guards (`auth.ts`), Multer + Cloudinary upload (`upload.ts`)
  - `models/` — Mongoose schemas (`User`, `ProviderProfile`, `Booking`, `Notification`, `PaymentReceipt`, `WalletTransaction`)
  - `routes/` — REST API route definitions (`apiRoutes.ts`)
  - `utils/` — Booking state machine (`constants.ts`) and dual-mode repository (`dataStore.ts`)
  - `package.json`, `.env.example`, `vercel.json`, `index.ts` — Standalone backend deployment files
- `server.ts` — Unified dev/prod Express + Vite server entry point on port `3000`
- `sahulat-postman-collection.json` — Ready-to-import Postman API test suite

---

## Running & Testing

### 1. Unified Full-Stack Run (Default)
```bash
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:3000`.

### 2. Standalone Backend Run
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

### 3. Environment Variables
- `MONGODB_URI`: MongoDB Atlas connection string. When left blank in local preview, Sahulat uses a seeded in-memory data store with identical validation and ownership checks.
- `JWT_SECRET`: Secret used to sign Bearer JWT tokens.
- `ADMIN_INVITE_CODE`: Server-side invite code required for Admin signup. If unset and no Admin exists yet, the Auth page displays a one-time **First-Run Admin Setup** tab.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: Cloudinary credentials for provider verification document storage.

### 4. Testing Roles Quickly
1. Open `/auth` and click **Continue as Demo Customer** or **Continue as Demo Provider**, or register a fresh account.
2. To test **Admin Console**, either configure `ADMIN_INVITE_CODE` and register as Admin, or use the **First-Run Admin Setup** tab on `/auth` to claim Admin access.
3. Import `sahulat-postman-collection.json` into Postman to test all REST endpoints directly.
