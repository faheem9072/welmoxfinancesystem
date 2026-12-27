# Welmox International — Finance & Accounts System

> **“From today onwards, every rupee and every order will be tracked.”**

A lightweight, executive **White & Blue** finance, order-tracking, expense, and operations portal built for **Welmox International**, powered by **Cloudflare Workers** and **Cloudflare D1** (plus standalone local Node.js mode with AES-256-GCM encrypted storage).

---

## Portals & Role Separation

- **Admin & Finance Portal (`/`)** — Full executive dashboard for Managing Directors & Accounts:
  1. **Current Financial Position** (Cash in Hand, Bank & UPI Balance, Client Receivables, Supplier Payables, Office Rent & Salaries Due, Loans/Debts, Directors' Investment) + Daily Rupee Ledger
  2. **Pending Orders Review** (Order Value, Advance Received, Balance Pending, Production Status, Dispatch Status)
  3. **Monthly Fixed Expenses** (Office Rent, Salaries, Electricity, Internet, Petrol, Food, Custom Rows)
  4. **Problems & Solutions — Action Plan**
  5. **Printable Meeting Report**, JSON/CSV backups, and **User Management**
- **Staff Operations Portal (`/staff`)** — Dedicated, access-controlled portal for staff:
  - Track **Orders** & update **Production / Dispatch Status** or log new orders
  - Submit **Daily Petty Cash / Voucher Entries** (automatically syncs to Finance Ledger without exposing company bank balances, loans, salaries, or directors' capital)
  - Track & update **Assigned Action Plan / Issues**
  - Manage their own **Login ID & Password**

---

## Tech Stack

- **Cloud Backend:** Cloudflare Workers (`src/worker.js`) + Cloudflare D1 (`migrations/0001_init.sql`)
- **Security:** PBKDF2-SHA256 (`100,000` iterations, constant-time `timingSafeEqual`), rate-limited login, `HttpOnly; SameSite=Strict; Secure` session cookies, strict server-side role enforcement (`403 Forbidden` on Admin routes for `Staff` logins)
- **Frontend:** Vanilla HTML/CSS/JS (`public/`)
- **Local Mode:** `local-server.mjs` with AES-256-GCM encryption (`start-welmox.bat`)

---

## Local Development

```bash
npm install
# Optional: set initial admin password for first-time local setup
# WELMOX_ADMIN_PASSWORD=YourStrongPassword node local-server.mjs
node local-server.mjs
```

Open:
- Admin Portal: `http://localhost:3000/`
- Staff Portal: `http://localhost:3000/staff`

---

## Cloudflare Workers + D1 Setup

1. Create D1 database and set `database_id` in `wrangler.jsonc`.
2. Apply migration:
   ```bash
   npx wrangler d1 migrations apply welmox-finance-db --remote
   ```
3. Set initial admin password secret before first bootstrap:
   ```bash
   npx wrangler secret put INITIAL_ADMIN_PASSWORD
   ```
4. Deploy:
   ```bash
   npx wrangler deploy
   ```
