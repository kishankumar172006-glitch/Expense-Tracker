# LedgerFlow — Personal Expense Tracker

A full-stack Personal Expense Tracker built with **Next.js (App Router, TypeScript)**, **PostgreSQL**, **Prisma ORM**, **Auth.js v5 (`next-auth`)**, **Tailwind CSS**, **Recharts**, **lucide-react**, and **Zod**.

## Features

- **PostgreSQL + Prisma Schema:** Relational `User`, `Category`, and `Transaction` models with `Decimal(12, 2)` precision, cascade deletes, and composite indexes on `(userId, date)` and `(userId, categoryId)`.
- **Authentication & Isolation:** Credentials sign-up/sign-in with `bcryptjs` password hashing, transactional starter categories on registration, protected `/dashboard/*` routes, and strict `session.user.id` scoping on every API query.
- **Database-Aggregated Dashboard:** Monthly KPIs (Income, Expenses, Net Balance, Savings Rate), Category Breakdown Donut Chart, 6-Month Income vs. Expense Bar Chart, and Monthly Budget progress bar (green `<75%`, amber `75%–90%`, red `>90%`).
- **Transactions Ledger:** Full CRUD modal with inline Zod validation, recurring transaction metadata, multi-criteria filtering, sorting, and pagination.
- **CSV Import & Export:** Export filtered transactions to CSV or bulk-import bank statement CSVs with interactive column mapping and preview before committing.
- **Settings & Theme:** Manage custom categories (color & icon), default currency (`INR ₹`, `USD $`, `EUR €`, `GBP £`), monthly budget, and Light/Dark/System theme persisted to PostgreSQL.

---

## 1. Start PostgreSQL

Choose any of the following options:

### Option A: Local Docker Compose (Recommended)
```bash
docker compose up -d
```
This starts PostgreSQL 16 on `localhost:5432` with database `expense_tracker` (`postgres` / `postgres`).

### Option B: Prisma Local Postgres (`prisma dev`)
If you do not have Docker installed, Prisma includes a local Postgres server:
```bash
npx prisma dev
```
Copy the printed `DATABASE_URL` into your `.env` file.

### Option C: Free Managed PostgreSQL (Neon / Render / Supabase)
1. Create a PostgreSQL database on [Neon](https://neon.tech), [Render](https://render.com), or [Supabase](https://supabase.com).
2. Copy the connection string (including `?sslmode=require` if required by the provider).

---

## 2. Configure Environment, Migrate & Seed

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Set `DATABASE_URL` and generate a strong `AUTH_SECRET`:
   ```bash
   npx auth secret
   ```
   (Or set `AUTH_SECRET` to a random 32+ character base64 string.)
3. Install dependencies (automatically runs `prisma generate` via `postinstall`):
   ```bash
   npm install
   ```
4. Apply Prisma migrations and seed the demo account:
   ```bash
   npx prisma migrate deploy
   npx prisma db seed
   ```
   **Seeded Demo Account:**
   - Email: `demo@expensetracker.app`
   - Password: `Demo@1234`
5. Start the development server:
   ```bash
   npm run dev
   ```

---

## 3. Production Deployment (Vercel / Render / Railway)

1. Provision a managed PostgreSQL database (Neon, Supabase, Render PostgreSQL, or Railway PostgreSQL).
2. Set the following environment variables in your hosting dashboard:
   - `DATABASE_URL`: Production PostgreSQL connection string.
   - `AUTH_SECRET`: Production secret (`openssl rand -base64 32`).
   - `AUTH_TRUST_HOST`: `true`
3. Configure build & migration commands:
   - **Install command:** `npm install` (runs `postinstall` -> `prisma generate`)
   - **Release / Pre-deploy command:** `npx prisma migrate deploy`
   - **Build command:** `npm run build`
   - **Start command:** `npm run start`
# Expense-Tracker
