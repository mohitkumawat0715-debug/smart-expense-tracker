# Smart Expense Tracker — System Architecture

## 1. System Overview

Smart Expense Tracker is a modular full-stack web application designed for personal and multi-currency expense tracking, budgeting, recurring transaction automation, receipt ingestion, and financial analytics.

### Core Stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| **Frontend** | React 18 (Vite) + TypeScript + Tailwind CSS + shadcn/ui | Responsive SPA, accessible UI primitives, PWA shell |
| **Client State** | Zustand + TanStack React Query | Auth/UI session state (Zustand) & server cache/synchronization (React Query) |
| **HTTP & Validation** | Axios + Zod | Typed API client with JWT refresh interceptor & schema-driven form validation |
| **Backend API** | Node.js + Express + TypeScript | RESTful API (`/api/v1`), security headers (`helmet`), logging (`morgan`), CORS |
| **Backend Validation** | Zod | Strict validation of `req.body`, `req.query`, and `req.params` |
| **Database & ORM** | PostgreSQL 16 + Prisma ORM | Relational data modeling, Decimal precision for money, indexed queries |
| **Auth** | JWT (Access + Refresh Token) | Short-lived Bearer access token (15m) + HttpOnly rotated refresh token cookie (7d) |
| **Local DevOps** | Docker + Docker Compose | Reproducible 3-container dev environment (`postgres`, `server`, `client`) |

---

## 2. Planned Features List

### 2.1 Authentication & Security (Auth)
- Email/password registration and login with `bcryptjs` password hashing.
- Short-lived JWT Access Token (`15m`) kept in memory (Zustand) and sent via `Authorization: Bearer <token>`.
- Long-lived JWT Refresh Token (`7d`) stored in an `HttpOnly`, `SameSite=Lax`, `Secure` (in prod) cookie, with its hash persisted in `users.refreshTokenHash` for rotation and revocation on logout.
- Strict per-user data isolation enforced at the query layer (`where: { userId: req.user.sub }`).

### 2.2 Categories
- Seeded system default categories (`isDefault: true`) for both `INCOME` and `EXPENSE` (e.g., Salary, Freelance, Groceries, Rent, Utilities, Dining, Transport).
- Custom user-created categories with icon and color tags.
- Unique constraint per `(userId, name, type)` to prevent duplicates.

### 2.3 Budgets
- Support for `WEEKLY`, `MONTHLY`, and `YEARLY` budget periods.
- Can target a specific `categoryId` or act as an overall spending cap (`categoryId: null`).
- Configurable `alertThreshold` (default `80%`) to trigger warning states when actual spending approaches or exceeds `limitAmount`.

### 2.4 Recurring Transactions
- Rule-based engine (`RecurringRule`) supporting `DAILY`, `WEEKLY`, `MONTHLY`, and `YEARLY` frequencies with custom `interval` (e.g., every 2 weeks).
- Tracks `nextRunAt`, `lastRunAt`, `startDate`, `endDate`, and `isActive`.
- Scheduled background job (or on-demand trigger endpoint) materializes due rules into `Transaction` records linked via `recurringRuleId` and advances `nextRunAt`.

### 2.5 CSV Import
- Multi-step import workflow: upload CSV -> preview & map columns (`date`, `amount`, `type`, `category`, `merchant`, `description`, `currency`) -> Zod row-level validation -> atomic batch insert.
- Duplicate detection using a composite fingerprint (user, date, amount, merchant/description).
- Returns a structured import summary (`importedCount`, `skippedCount`, `errors[]`).

### 2.6 Receipt OCR Stub
- Dedicated receipt upload endpoint (`POST /api/v1/ocr/receipt`) accepting image/PDF uploads.
- Provider-agnostic `OcrService` interface starting with a deterministic stub implementation that returns parsed draft fields (`merchant`, `amount`, `currency`, `occurredAt`, `suggestedCategory`, `confidence`).
- Designed for drop-in replacement with Tesseract, Google Cloud Vision, or AWS Textract in later phases.

### 2.7 Multi-Currency Support
- Each user selects a `defaultCurrency` (ISO 4217 3-letter code, e.g., `USD`, `EUR`, `INR`).
- Exchange rates are cached in `CurrencyRate` (`baseCurrency`, `targetCurrency`, `rate`, `fetchedAt`) and refreshed periodically from an external FX provider or manually seeded.
- Every `Transaction` stores:
  - `amount` and `currency` (original transaction currency),
  - `exchangeRate` (historical snapshot at transaction time),
  - `baseAmount` (normalized amount in the user's `defaultCurrency` for fast, accurate aggregations and charts).

### 2.8 Charts & Financial Analytics
- Aggregated reporting endpoints powered by PostgreSQL/Prisma grouping queries:
  - **KPI Summary:** Total income, total expenses, net balance, savings rate for any date range.
  - **Cashflow Trend:** Time-series income vs. expense bar/line chart (daily/weekly/monthly).
  - **Category Breakdown:** Expense distribution donut/pie chart.
  - **Budget Utilization:** Progress bars comparing actual `baseAmount` spend vs. `limitAmount`.

### 2.9 Progressive Web App (PWA)
- Web App Manifest (`manifest.webmanifest`) and app icons for installability on desktop and mobile.
- Service Worker via `vite-plugin-pwa` (Workbox) for static asset precaching and stale-while-revalidate API read caching.
- Offline banner and mutation queue roadmap for logging expenses offline and syncing on reconnect.

---

## 3. Data Flow

### 3.1 Standard Authenticated API Request Flow

```text
React Component (React Query hook)
  │
  ▼
Axios Client (client/src/lib/axios.ts)
  │  Attaches Authorization: Bearer <accessToken> from Zustand store
  ▼
Express Server (server/src/app.ts)
  │  helmet() -> cors() -> morgan() -> express.json() -> cookieParser()
  ▼
Route Middleware Pipeline
  │  1. authenticate()   — verifies JWT access token, populates req.user
  │  2. validate(schema) — validates body/query/params via Zod
  ▼
Controller / Service Layer
  │  Executes business logic, multi-currency conversion, and ownership checks
  ▼
Prisma ORM (server/src/utils/prisma.ts)
  │  Parameterized SQL queries
  ▼
PostgreSQL 16
  │
  ▼
JSON Response  ◄── (or routed to global errorHandler on AppError / ZodError / Prisma error)
```

### 3.2 JWT Access & Refresh Token Rotation Flow

```text
1. Client sends API request with expired accessToken.
2. Server responds 401 Unauthorized.
3. Axios response interceptor catches 401 (with request queue to prevent concurrent refresh storms).
4. Interceptor calls POST /api/v1/auth/refresh (browser sends HttpOnly refreshToken cookie).
5. Server verifies refreshToken, checks hash against users.refreshTokenHash, rotates both tokens.
6. Interceptor updates Zustand store with new accessToken and replays all queued requests.
7. If refresh fails (expired/revoked), store clears auth state and user is redirected to /login.
```

### 3.3 Multi-Currency Transaction Normalization Flow

```text
User submits Transaction (amount, currency, occurredAt)
  ├── If currency === user.defaultCurrency:
  │     exchangeRate = 1.000000, baseAmount = amount
  └── Else:
        Lookup CurrencyRate(baseCurrency: currency, targetCurrency: user.defaultCurrency)
        baseAmount = round(amount * rate, 2)
  ▼
Persist immutable snapshot (amount, currency, exchangeRate, baseAmount) in transactions table
```

---

## 4. Database Schema Overview

Defined in `server/prisma/schema.prisma`:

- **`User`**: Core account, `defaultCurrency`, `passwordHash`, `refreshTokenHash`.
- **`Category`**: `INCOME` / `EXPENSE` classification, system default or user-owned.
- **`Transaction`**: Financial ledger entry with `Decimal(14,2)` precision, multi-currency snapshot, optional `recurringRuleId`, indexed on `(userId, occurredAt DESC)` and `(userId, type, occurredAt)`.
- **`Budget`**: Spending limits per period (`WEEKLY`/`MONTHLY`/`YEARLY`), optional `categoryId`, `alertThreshold`.
- **`RecurringRule`**: Recurrence schedule (`DAILY`/`WEEKLY`/`MONTHLY`/`YEARLY`), `nextRunAt` index for worker scans.
- **`CurrencyRate`**: Unique `(baseCurrency, targetCurrency)` FX rate cache with `Decimal(18,6)` precision.

---

## 5. API Endpoints Contract (`/api/v1`)

### System

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | API and PostgreSQL connectivity health check |

### Authentication

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | Create user account and issue access + refresh tokens |
| `POST` | `/api/v1/auth/login` | Public | Authenticate credentials and issue access + refresh tokens |
| `POST` | `/api/v1/auth/refresh` | Cookie | Rotate refresh token cookie and return new access token |
| `POST` | `/api/v1/auth/logout` | Bearer | Revoke refresh token hash and clear cookie |
| `GET` | `/api/v1/auth/me` | Bearer | Get authenticated user profile and preferences |
| `PATCH` | `/api/v1/auth/me` | Bearer | Update user profile (full name, `defaultCurrency`) |

### Categories

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/categories` | Bearer | List system default and user-owned categories (filterable by `type`) |
| `POST` | `/api/v1/categories` | Bearer | Create a custom category |
| `PATCH` | `/api/v1/categories/:id` | Bearer | Update a user-owned category |
| `DELETE` | `/api/v1/categories/:id` | Bearer | Delete a user-owned category (if unused or reassigned) |

### Transactions

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/transactions` | Bearer | Paginated list with filters (`type`, `categoryId`, `from`, `to`, `search`, `sort`) |
| `GET` | `/api/v1/transactions/:id` | Bearer | Get single transaction details |
| `POST` | `/api/v1/transactions` | Bearer | Create a transaction (auto-computes `exchangeRate` & `baseAmount`) |
| `PATCH` | `/api/v1/transactions/:id` | Bearer | Update a transaction |
| `DELETE` | `/api/v1/transactions/:id` | Bearer | Delete a transaction |

### Budgets

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/budgets` | Bearer | List budgets with computed spent amount, remaining, and utilization % |
| `POST` | `/api/v1/budgets` | Bearer | Create a new budget |
| `PATCH` | `/api/v1/budgets/:id` | Bearer | Update budget limit, period, or alert threshold |
| `DELETE` | `/api/v1/budgets/:id` | Bearer | Delete a budget |

### Recurring Rules

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/recurring` | Bearer | List user's recurring rules |
| `POST` | `/api/v1/recurring` | Bearer | Create a recurring income/expense rule |
| `PATCH` | `/api/v1/recurring/:id` | Bearer | Update rule or toggle `isActive` |
| `DELETE` | `/api/v1/recurring/:id` | Bearer | Delete a recurring rule (preserves past transactions) |
| `POST` | `/api/v1/recurring/process` | Bearer | Manually trigger materialization of due rules (also run via cron) |

### Multi-Currency

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/currencies/rates` | Bearer | Fetch cached exchange rates for a `base` currency |
| `POST` | `/api/v1/currencies/sync` | Bearer | Refresh cached rates from configured FX provider |

### CSV Import & OCR Stub

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/imports/csv/preview` | Bearer | Parse uploaded CSV and return detected headers + sample rows |
| `POST` | `/api/v1/imports/csv/commit` | Bearer | Validate mapped rows with Zod, deduplicate, and bulk insert transactions |
| `POST` | `/api/v1/ocr/receipt` | Bearer | Upload receipt image/PDF to OCR stub; returns extracted transaction draft |

### Analytics & Charts

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/analytics/summary` | Bearer | Total income, expense, net balance, and savings rate for date range |
| `GET` | `/api/v1/analytics/cashflow` | Bearer | Time-series income vs. expense dataset (`granularity=day|week|month`) |
| `GET` | `/api/v1/analytics/by-category` | Bearer | Category spending breakdown normalized in user's `defaultCurrency` |
