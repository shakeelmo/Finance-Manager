# Saudi Startup Finance Manager

A full-stack finance management application for a startup company in Saudi Arabia. It tracks SAR cash movement, income, expenses, purchases, investments, invoices, VAT, approvals, attachments, audit logs, and profit/loss reporting.

## Stack

- Frontend: Next.js App Router, React, Tailwind CSS, Recharts, lucide-react
- Backend: Next.js API routes
- Database: PostgreSQL
- ORM: Prisma 7 with PostgreSQL adapter
- Auth: JWT session cookie with role-based permissions
- Currency: SAR
- Language: English-first structure, with Arabic-ready invoice metadata/layout fields

## Implemented Modules

- Role-based login: Owner/Admin, Accountant, Manager, Viewer
- Company setup with CR, VAT number, address, fiscal year, opening capital, VAT rate, bank accounts
- Money received/income tracking
- Expense tracking with approval status
- Purchase tracking with approval status and asset depreciation flag
- Investment tracking
- Automatic cash-flow ledger postings
- Invoice CRUD with VAT calculations and PDF export
- VAT reports with CSV/PDF export
- Dashboard charts and reports
- Approval history for expenses and purchases
- Attachment upload metadata with local development storage
- Audit logs for financial changes
- Seed data for a realistic Saudi startup

## Important ZATCA Note

The invoice model is structured for future ZATCA e-invoicing integration, but this project does **not** claim full ZATCA compliance. Full compliance still requires ZATCA XML generation, TLV QR payload generation, cryptographic stamp/signing, and ZATCA API clearance/reporting integration.

## Environment

Copy the example environment file:

```bash
cp .env.example .env
```

Update `DATABASE_URL` for your PostgreSQL database and replace `AUTH_SECRET` with a long random production secret.

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/saudi_startup_finance?schema=public"
AUTH_SECRET="replace-with-a-long-random-production-secret"
UPLOAD_DIR="./storage/uploads"
NEXT_PUBLIC_APP_NAME="Saudi Startup Finance Manager"
```

Do not commit production secrets or VPS passwords.

## Local Setup

```bash
npm install
npm run prisma:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Open `http://localhost:3000`.

Seed users:

- `owner@smartuniit.com`
- `accountant@smartuniit.com`
- `manager@smartuniit.com`
- `viewer@smartuniit.com`

Seed password: `Password123!`

## Useful Commands

```bash
npm run lint
npm run build
npm run prisma:generate
npm run db:migrate
npm run db:push
npm run db:seed
npm run db:studio
```

## API Overview

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET/PATCH /api/company`
- `GET /api/dashboard`
- `GET/POST /api/incomes`
- `GET/PATCH/DELETE /api/incomes/:id`
- `GET/POST /api/expenses`
- `GET/PATCH/DELETE /api/expenses/:id`
- `GET/POST /api/purchases`
- `GET/PATCH/DELETE /api/purchases/:id`
- `GET/POST /api/investments`
- `GET/PATCH/DELETE /api/investments/:id`
- `GET/POST /api/invoices`
- `GET/PATCH/DELETE /api/invoices/:id`
- `GET /api/invoices/:id/pdf`
- `GET/POST /api/approvals`
- `GET/POST /api/ledger`
- `GET/POST /api/vat-reports`
- `GET /api/vat-reports/export?format=csv`
- `GET /api/vat-reports/export?format=pdf`
- `POST /api/attachments`
- `GET/POST /api/vendors`
- `GET/PATCH/DELETE /api/vendors/:id`
- `GET/POST /api/customers`
- `GET/PATCH/DELETE /api/customers/:id`
- `GET/POST /api/categories`
- `PATCH/DELETE /api/categories/:id`

Financial records that are approved or posted to the ledger are protected from normal deletion. Use reversal entries through `POST /api/ledger` instead.

## Role Permissions

- Owner/Admin: full company, finance, approval, settings, and reports access
- Accountant: create/update financial records and reports access
- Manager: create financial records, approve/review expenses and purchases, reports access
- Viewer: read-only company, finance, and reports access

## Deployment Notes

Recommended production shape:

- App: Next.js process behind CyberPanel/OpenLiteSpeed reverse proxy
- Database: PostgreSQL on the database VPS
- Storage: local uploads for development; S3-compatible storage for production
- TLS: CyberPanel/Let’s Encrypt certificate for `fin.smartuniit.com`
- Process manager: PM2 or a systemd service

Example DNS records:

```text
fin.smartuniit.com.      A      109.199.116.107
db.fin.smartuniit.com.   A      167.86.95.22
```

If the root site is also moving to the CyberPanel VPS:

```text
smartuniit.com.          A      109.199.116.107
www.smartuniit.com.      CNAME  smartuniit.com.
```

Before changing DNS or migrating the live website, confirm:

- Current website stack on the old VPS: static, WordPress, Laravel, Node, or another app
- Document root/database names for the existing `smartuniit.com` site
- Whether email for `smartuniit.com` is hosted on the same DNS zone
- Whether the database should truly stay on `167.86.95.22` while the app runs on `109.199.116.107`
- Preferred production subdomain: `fin.smartuniit.com`

Rotate any server passwords that were shared in chat before production use.
