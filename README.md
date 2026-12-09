# Qbits Convert – Admin Dashboard

React + TypeScript + Vite + Tailwind CSS dashboard for managing Qbits Convert
customers, payments, licenses and registered devices. It talks only to the
licensing backend in `../admin_back`.

## Screens

1. **Login** – email + password, Qbits Convert branding. No registration screen
   (admins are created with the backend seed script).
2. **Dashboard**
   - Statistics: total users, students, employees, paid, unpaid, active
     licenses, total collected (INR), active devices.
   - User table: name, phone, email, type, education/profession, payment status
     and amount, active devices (`1/2`), license status, created date.
   - Search (name / email / phone), filters (type, payment, license), pagination.
   - Add / Edit user modal (student → education level, employee → profession;
     payment yes/no + INR amount; explicit authorisation to activate unpaid users).
   - User details drawer: profile, payment update (with note), license
     suspend / reactivate / mark expired (with reason), devices with masked IDs,
     `x / 2 Devices Active`, revoke, device history, recent audit activity.
   - Delete user with typed-email confirmation; logout confirmation popup.

## Run

```bash
cd admin_front
npm install
cp .env.example .env     # optional; defaults work with the dev proxy
npm run dev              # http://localhost:5173 (API: https://converter-backend-f6iw.onrender.com)
```

`npm run build` type-checks and produces `dist/`; `npm run preview` serves it.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | API base URL used by the browser |
| `VITE_DEV_API_PROXY` | `https://converter-backend-f6iw.onrender.com` | Where the dev server proxies `/api` |

## Authentication model

The backend issues an HttpOnly, `SameSite=Strict` session cookie; JavaScript
never sees the token. The app calls `/api/admin/me` on load to restore the
session and returns to the login screen on any `401`. All requests send
`X-Requested-With: XMLHttpRequest` (required by the backend CSRF check).

In production, `vercel.json` forwards `/api` to the Render licensing API so the
browser still calls the dashboard host and the session cookie stays first-party.
Redeploy the dashboard after changing that file.

## Layout

```
src/
  main.tsx, App.tsx          router + protected routes
  auth/AuthContext.tsx       session state (login / logout / me)
  lib/api.ts                 Axios client + typed API calls + error mapping
  lib/types.ts, format.ts
  pages/LoginPage.tsx, DashboardPage.tsx
  components/                StatsGrid, UserTable, UserFormModal, UserDrawer, Toast, ui primitives
```
