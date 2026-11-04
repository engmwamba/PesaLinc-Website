# PesaLinc

PesaLinc is being developed as a Kenyan KES earning platform with a Next.js member experience, NestJS API, PostgreSQL ledger, and controlled M-Pesa integration boundary. The supplied prototype is preserved as a design and module reference; no sample balances or browser-generated rewards have been carried into this application.

## Current implementation status

- Responsive Next.js workspace shell based on the supplied PesaLinc screens.
- NestJS API scaffold with versioned health endpoint and secure HTTP defaults.
- Prisma/PostgreSQL domain schema for identity, tasks, referrals, accounting, withdrawals, payments, and notifications.
- Seeded chart of accounts only; it creates no members, balances, or payments.
- Append-only double-entry posting service with integer minor units, balanced-entry checks, and idempotency.
- Initial task lifecycle: published task listing, member start/submit, role-protected reviewer decision, and atomic reward plus completion/funding updates.
- Withdrawal request reservation and finance review/rejection, with an atomic ledger hold/release, same-account payout-number restriction, and no provider payout call.
- Session-based local registration/login with Argon2id passwords, hashed sessions, hashed short-lived verification codes, and server-side account verification state.
- Guest screen hides personal finance data and explicitly marks payment actions unavailable.

Verification delivery, task-provider proof adapters and eligibility rules, referral qualification rewards, withdrawal payout/reconciliation states, Daraja adapters, comprehensive admin tools, operational workers, legal content, and most of the required test suite remain incomplete. Do not represent this repository as a live financial service.

## Local setup

Requirements: Node.js 20+, npm 10+, Docker Desktop or Docker Engine.

```sh
cp .env.example .env
docker compose up -d postgres redis
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev:api
```

In a second terminal:

```sh
npm run dev:web
```

Open <http://localhost:3000>. The API health endpoint is <http://localhost:4000/api/v1/health>.

The local compose credentials are disposable development-only values. Replace secrets and database credentials for every shared environment. `PAYMENT_MODE=mock` is the default. There is no Daraja call in this codebase, so this is not yet a provider sandbox integration.

## Commands

```sh
npm run build
npm run lint
npm test
npm run db:generate
npm run db:migrate
npm run db:seed
```

The current Jest suite covers ledger balancing and duplicate idempotency only. API workflow, database concurrency, end-to-end, accessibility, security, and payment sandbox tests are still outstanding; this is not acceptance evidence for the complete platform.

## Docker

The compose file runs PostgreSQL, Redis, API, and web containers. Set up `.env`, start PostgreSQL and Redis, and run the migration and seed commands above before starting the application containers with `docker compose up --build api web`. The API container currently runs in development watch mode; production containers, queue workers, observability, backups, and restore procedures still need implementation.

## Architecture

```text
apps/web       Next.js App Router and responsive PesaLinc workspace
apps/api       NestJS REST API and domain modules
packages/contracts Shared validated API types
apps/api/prisma PostgreSQL schema, initial migration, and chart-of-accounts seed
docs           Readiness and operational documentation
```

API routes use `/api/v1`. Implemented routes are `/health`, `/auth/*`, `/dashboard`, `/tasks`, reviewer decisions under `/tasks/submissions/*/review`, and member withdrawal requests plus finance review under `/withdrawals`. OpenAPI documentation, many requested modules, and typed generated API clients remain outstanding. M-Pesa secrets must remain server-side and production payment capability must stay disabled until commercial, legal, compliance, and provider approval is complete.

## Deployment status

No production deployment procedure is claimed. Before deployment, complete auth/authorization, verification providers, core workflows, migrations, security controls, recovery and backup practices, the test suite, and the checks in [docs/SECURITY-READINESS.md](docs/SECURITY-READINESS.md). Production needs separate credentials, databases, callback URLs, and an authorized Daraja application.
