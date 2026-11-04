# Security and launch readiness

This checklist tracks required work before a real member or payment pilot. Current code is a development foundation and must not be used to accept funds or represent earnings.

## Implemented foundation

- Integer minor-unit fields (`BigInt` / integer) for ledger amounts.
- Append-only ledger records with balanced entry validation and idempotency keys.
- Role and account-status data models.
- Global request validation, Helmet headers, and origin-limited CORS.
- No seeded member accounts, rewards, or payment records.
- Reviewer-gated task approval requires verified campaign funding and existing settled ledger reserves, then records the reward, consumes capacity/funding, and audits the decision in one serializable database transaction.
- Withdrawal creation reserves member payable balance in the same database transaction; rejection restores the hold, and review cannot be performed by the withdrawing member.
- Payment mode defaults to `mock`; no provider credentials are included.
- Guest frontend does not expose member or finance data.

## Required before a member pilot

- [ ] Complete registration, verified email and phone challenges, login, secure session cookies, logout/revocation, password recovery, and throttling.
- [ ] Add MFA and backend role guards for all staff/admin operations.
- [ ] Complete database migrations, indexes, foreign-key rules, and integration tests against PostgreSQL.
- [ ] Complete task-provider proof adapters, eligibility evaluation, review queue UX, sponsor funding settlement, and race/recovery tests.
- [ ] Complete referral qualification rules, attribution abuse controls, and disclosure.
- [ ] Complete withdrawal payout/reconciliation states, provider callbacks, reversal handling, dual approval policy, and concurrent-request database tests.
- [ ] Add validated, deduplicated provider callbacks and independent transaction-status verification.
- [ ] Complete email/SMS delivery, support cases, data export/deletion workflows, privacy notices, and retention controls.
- [ ] Add rate limits, CSRF protections for cookie sessions, secret management, monitoring, backups, restore drills, and incident response.
- [ ] Run unit, database integration, API, browser, accessibility, security, and payment sandbox tests.
- [ ] Obtain Kenyan legal, privacy, tax, payment-product, and commercial reviews.
- [ ] Obtain Safaricom/Daraja approvals and credentials for the exact product and business model. Keep production payment mode disabled until then.

## Payment rule

An administrator action or a browser-submitted form is not evidence of settlement. Only independently verified provider events may settle a payment. Repeated events must be idempotent, and payout failures must remain recoverable without duplicate disbursement.
