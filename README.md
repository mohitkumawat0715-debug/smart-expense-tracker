# Smart Expense Tracker Web App

A production-ready, full-stack personal finance and expense tracking web application featuring multi-currency support, smart rule + ML auto-categorization, CSV bulk import, receipt OCR stub, recurring automation jobs, real-time budget burn alerts, interactive Recharts dashboards, and Progressive Web App (PWA) offline support.

## Live Demo

- **Frontend (Vercel):** `https://your-smart-expense-tracker.vercel.app` *(placeholder)*
- **Backend API (Render):** `https://your-smart-expense-api.onrender.com/api/health` *(placeholder)*

## Screenshots

| Dashboard | Reports & Budget Burn | Transactions & Auto-Tag |
| :---: | :---: | :---: |
| *Add dashboard screenshot* | *Add reports screenshot* | *Add transactions screenshot* |

## Key Features

- **JWT Auth & Security:** Access (`15m`) + HttpOnly Refresh (`7d`) tokens, `bcryptjs` (12 rounds), Helmet, strict CORS, rate limiting (`100 req / 15m`), Zod validation, and HTML sanitization.
- **Transactions, Accounts & Categories:** Full CRUD with server-side pagination, search, filters, and atomic `Prisma.$transaction` balance updates using `Prisma.Decimal`.
- **Smart Auto-Categorization (Rules + ML Stub + Learning Loop):** Priority keyword engine + lightweight Naive Bayes stub (`< 1ms`) that learns from manual user corrections (`UserCategoryRule`).
- **CSV Import & Receipt OCR Stub:** Drag-and-drop CSV bulk upload with row-level Zod validation + sample template download, plus receipt image upload with OCR draft extraction.
- **Multi-Currency Conversion:** Cached FX rates (`USD`, `EUR`, `GBP`, `INR`) with historical `exchangeRate` and `amountInBaseCurrency` snapshots.
- **Reports & Charts:** 6-month Cashflow BarChart, Category PieChart with centered total, Daily Trend AreaChart, Budget Burn rate (`₹X / day bacha hai`), smart insights, and CSV export (`json2csv`).
- **Automation & In-App Notifications:** Daily `node-cron` jobs for recurring transactions (`00:00`) and budget threshold alerts (`09:00`), surfaced in a Topbar notification bell.
- **PWA & Dark Mode:** `vite-plugin-pwa` offline caching, `manifest.json` (192 & 512 icons), offline fallback banner/page, Install App prompt, and class-based dark mode.

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, shadcn/ui style primitives, React Router, TanStack React Query, Zustand, Recharts, React Hook Form, Zod, Axios, `vite-plugin-pwa`
- **Backend:** Node.js 20, Express, TypeScript, Prisma ORM, PostgreSQL 16, Zod, Multer, `csv-parser`, `json2csv`, `node-cron`, Pino, Helmet, `express-rate-limit`
- **Testing & DevOps:** Vitest, Supertest, React Testing Library, Docker, Nginx, Docker Compose

## Quick Start

### Option 1: Docker Compose (One Command)

Runs PostgreSQL (`:5432`), Express Backend (`:5000`), and Nginx Frontend (`:3000`):

```bash
docker-compose up --build
```

### Option 2: Local Development

1. **Configure environment files**
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

2. **Start Backend**
   ```bash
   cd server
   npm install
   npx prisma migrate deploy
   npx prisma db seed
   npm run dev
   ```

3. **Start Frontend**
   ```bash
   cd client
   npm install
   npm run dev
   ```

4. **Run Tests**
   ```bash
   cd server && npm test
   cd client && npm test
   ```

## API Documentation

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check (`{ status: 'ok', timestamp }`) |
| `POST` | `/api/auth/register` | Public | Register user & issue JWT access + refresh tokens |
| `POST` | `/api/auth/login` | Public | Login & issue JWT access + refresh tokens |
| `POST` | `/api/auth/refresh` | Cookie/Body | Issue new access token |
| `GET` | `/api/auth/me` | Bearer | Get authenticated user profile |
| `GET/POST/PUT/DELETE` | `/api/accounts` | Bearer | Manage financial accounts (Cash, Bank, Card, UPI, Wallet) |
| `GET/POST/PUT/DELETE` | `/api/categories` | Bearer | Manage default + custom categories |
| `GET/POST/PUT/DELETE` | `/api/transactions` | Bearer | Paginated ledger + atomic balance updates |
| `GET` | `/api/transactions/summary` | Bearer | Income, expense, balance & category breakdown |
| `GET/POST/PUT/DELETE` | `/api/budgets` | Bearer | Budgets with live spent/remaining/percentage |
| `GET` | `/api/budgets/alerts` | Bearer | Budgets exceeding 80% usage |
| `POST` | `/api/import/csv` | Bearer | Bulk import transactions from `.csv` |
| `GET` | `/api/import/template` | Bearer | Download sample CSV template |
| `POST` | `/api/import/receipt` | Bearer | Upload receipt image for OCR stub & auto-transaction |
| `GET/POST` | `/api/currency/rates`, `/convert` | Bearer | Multi-currency rates & conversion |
| `POST` | `/api/categorize/predict`, `/learn` | Bearer | Predict category & save user learning rules |
| `GET` | `/api/reports/monthly` | Bearer | Monthly KPIs, prior-month comparison & daily breakdown |
| `GET` | `/api/reports/category` | Bearer | Category breakdown for month/type |
| `GET` | `/api/reports/cashflow` | Bearer | Multi-month income/expense/savings series |
| `GET` | `/api/reports/budget-burn` | Bearer | Daily burn rate & projected overspend |
| `GET` | `/api/reports/export?format=csv` | Bearer | Export all transactions as CSV |
| `GET/POST/PUT/DELETE` | `/api/recurring` (+ `/run-now`) | Bearer | Manage recurring rules & manual trigger |
| `GET/PATCH` | `/api/notifications` | Bearer | List notifications, unread count & mark read |

## Documentation & License

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System design and data flow
- [SECURITY.md](./SECURITY.md) — Security controls checklist
- [LICENSE](./LICENSE) — MIT License
