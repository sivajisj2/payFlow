# Security, operations and interview review

- JWT validates algorithm, issuer, audience, expiry of issued tokens and role/tenant claims; local CLI is a trusted demo issuer. Replace with OIDC identity provider, mandatory expiration, asymmetric signing, key rotation, revocation and scoped permissions. OAuth 2.0 delegates access; OIDC authenticates; JWT is a token format. MFA/step-up, beneficiary enrollment, maker-checker approval binding and atomic limits belong at high-risk boundaries. Tenant roles are trusted issuer claims, not caller-provided headers.
- HMAC is integrity/authenticity, not encryption. Use TLS, raw signed bytes, timestamp tolerance, provider/account/event scoping, secret rotation and constant-time compare. Current fake has one provider and global event ID. Local rate limiter is per IP/process; distributed tenant/provider limits and webhook admission control needed. Local secrets are examples, not deployment credentials. Protect against sensitive-data logging, restrict DB permissions, redact PII and minimize retention. PCI DSS scope, ISO 27001 controls and GDPR require specialist assessment; no certification claimed.
- Monitor API p95, event-loop lag, DB pool wait, deadlocks, provider latency, ambiguous status age, expired leases, queue backlog, webhook lag and settlement discrepancies. Current implementation only exposes live/ready checks, request IDs and runtime log. Add OpenTelemetry, structured logs and alert thresholds after load testing. Use bounded concurrency and backpressure; do not blindly raise pool size. If money invariant threatened, pause new payouts, preserve evidence, reconcile provider status, assign incident owner and communicate impact.
- Deployment: use migration review, expand/backfill/switch/contract, staged rollout, least-privilege identities, rollback compatible application versions. Use backup and point-in-time recovery; verify restore on isolated infrastructure, compare ledger and balances, freeze provider jobs until status reconciled. RPO is acceptable data loss; RTO is recovery time objective. Both must be agreed with business owners. Current schema is first-run bootstrap, not a versioned migration system.
- Cross-border: real FX quotes require trusted rate source, quote ID, rational scale, expiration, explicit rounding, fees and atomic consumption. Collections need unique external reference and balanced credit on canonical confirmation. Chargebacks/refunds need independent idempotent operations and compensating journal. Stablecoin settlement requires chain/token allowlists, confirmation/finality and reorg rollback or compensating entries. Never reroute an unknown transfer to another provider.
- Lead review: prioritize money precision, tenant boundaries, duplicate and crash cases, lock scope and migration safety. Communicate risk and customer impact; separate what was personally implemented from what is proposed. Public job context is not evidence of Koyn internal stack.

## Coverage matrix

| Guide topic | Status |
|---|---|
| Express routes, validation, JWT, RBAC, tenant checks | Implemented demo; integration unverified |
| Exact minor-unit money, idempotency, reserve, locks, deadlock retries | Implemented; DB tests unrun |
| Maker-checker, beneficiary version, daily limits, audit | Implemented demo |
| Durable outbox job, leases, timeout after commit, bounded retry | Implemented fake provider |
| Webhook signature, freshness, dedupe, durable inbox | Implemented single-provider demo |
| Journals, settlement matching, discrepancy report | Simplified implementation |
| SQL pagination, joins, window functions, EXPLAIN | Route plus documented query exercises |
| FX | Exact estimate only; no executable quotes, fees or expiry |
| Collections, refunds, chargebacks, digital assets | Design discussion only |
| OAuth/OIDC, MFA, secrets rotation, compliance | Design discussion only |
| Cloud, Redis, microservices, metrics, migrations, backups | Documented tradeoffs; not deployed or verified |
| Integration and failure testing | Test source included; not executed |

## Review questions

1. Why does a provider timeout not mean failed? It may have committed before reply was lost.
2. Why use a unique key as well as a fingerprint? The DB arbitrates concurrent inserts; the fingerprint detects different requests sharing a key.
3. Why avoid HTTP in transactions? Locks stay held while latency is uncertain, causing contention and deadlocks.
4. What happens when worker dies after provider commit? Lease expires; same durable reference is queried; finalization is conditional and locked.
5. Why separate settlement and success? Execution confirmation is not external cash settlement.
6. Why is JavaScript Number unsuitable for arbitrary money? Binary floating-point decimals and unsafe integer rounding. Strings/BigInt preserve exactness.
7. Why HMAC over raw bytes? Re-serialization may change signed content; verify original bytes.
8. Why not claim exactly once? Database, network and external provider cannot share a single atomic transaction; dedupe and recovery achieve logical idempotency under explicit assumptions.
9. What should happen to a dead job? Keep reserve, investigate canonical provider status and authorize recovery, never blindly release.
10. What is still missing for production? Independent provider, formal ledger, real authentication, regulatory review, load and restore evidence, additional test coverage and operational controls.
