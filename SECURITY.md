# Security Checklist & Controls

This document details the security controls implemented and verified in **Smart Expense Tracker**.

## 1. HTTP & Transport Hardening
- **Helmet (`helmet`)**: Sets secure HTTP headers (`X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`, etc.) on all Express responses (`server/src/app.ts`).
- **Strict CORS**: Configured to only allow `FRONTEND_URL` with `credentials: true` (`server/src/app.ts`).
- **Rate Limiting (`express-rate-limit`)**: Auth endpoints (`/api/auth/*`) are rate-limited to **100 requests per 15 minutes per IP** (`server/src/middleware/rateLimit.ts`).

## 2. Authentication & Password Security
- **Short-Lived JWT Access Tokens**: Signed with `JWT_SECRET` and expiring in `15m` (`JWT_EXPIRES_IN`).
- **Refresh Tokens**: Signed with a separate `JWT_REFRESH_SECRET`, expiring in `7d`, delivered via `httpOnly`, `SameSite=Lax`, `Secure` (in production) cookies.
- **Password Hashing**: `bcryptjs` with **salt rounds = 12** (`server/src/utils/password.ts`). `passwordHash` is explicitly excluded from all API responses.
- **Per-User Data Isolation**: All protected resources (`Account`, `Category`, `Transaction`, `Budget`, `RecurringRule`, `Notification`, `UserCategoryRule`) enforce ownership checks against `req.user.id`.

## 3. Input Validation & Sanitization
- **Zod Validation on All Routes**: Every route validates `body`, `query`, and `params` through `validate(schema)` (`server/src/middleware/validate.ts`); no raw untrusted `req.body` is passed directly to Prisma.
- **HTML Escaping & Trimming**: Descriptions and notes are trimmed and HTML-escaped via `escapeHtml()` (`server/src/utils/sanitize.ts`) to mitigate stored XSS.
- **Decimal Precision**: All monetary amounts are validated as decimal strings and computed with `Prisma.Decimal` inside atomic `prisma.$transaction` blocks.

## 4. Database & SQL Injection Prevention
- **Prisma Parameterized Queries**: All CRUD, `groupBy`, `aggregate`, and `$queryRaw` template-literal queries are strictly parameterized by Prisma. No string-concatenated raw SQL exists anywhere in the codebase.

## 5. File Upload Restrictions
- **Multer Disk Storage (`server/src/middleware/upload.ts`)**:
  - CSV import: `.csv` extension + CSV MIME type check only, max `5MB`.
  - Receipt OCR: `.jpg`/`.jpeg`/`.png` extension + image MIME type check only, max `5MB`.
  - Uploaded files are stored in `server/uploads` (gitignored and dockerignored).

## 6. Secrets & Configuration Hygiene
- `.env` files are excluded via `.gitignore` and `.dockerignore`.
- Only `.env.example` templates are committed.
- Environment variables are strictly validated at startup with Zod (`server/src/config/env.ts`).
