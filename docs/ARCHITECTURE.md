# Architecture and correctness

```mermaid
flowchart TD
 A[Client] --> B[Express: auth validation authorization]
 B --> C[Payment service]
 C --> D[(MySQL: payment balance journal audit jobs)]
 W[Worker] --> D
 W --> P[Durable fake provider]
 P --> I[Signed webhook inbox]
 I --> D
 D --> R[Reconciliation report]
```

## State machine

```mermaid
stateDiagram-v2
 [*] --> created: reserve
 created --> approved: different checker
 created --> failed: cancel and release
 approved --> submitted: claim durable job
 submitted --> unknown: ambiguous error
 submitted --> succeeded: canonical success
 submitted --> failed: canonical failure
 unknown --> succeeded: canonical success
 unknown --> failed: canonical failure
```

Settlement is a separate flag. Reversals must be new operations, never changes to terminal history. Cancellation maps to failed with an audit reason in this minimal schema. Approval creates the outbox job in the same transaction. Reservations happen at creation, so unapproved payments can tie up funds: production requires audited expiration/release. Daily limits count approved attempts conservatively, including later failures. Amounts are decimal strings at the API and signed BIGINT in SQL. All FX calculations use BigInt and floor rounding; `/fx/estimate` is non-executable and caller-supplied rates are untrusted estimates.

## Transaction boundaries

1. Look up tenant + operation + key, compare fingerprint; lock active beneficiary version; insert payment under unique constraint; atomically decrement available and increment reserved only if sufficient; insert paired journal and audit; commit. Unique-key race rolls back and re-reads the committed payment. Deadlock retries repeat the entire local transaction.
2. Lock payment; confirm different checker and unchanged beneficiary; atomically enforce daily cap; persist approval and job; commit.
3. Claim ready or expired job with `FOR UPDATE SKIP LOCKED`; lease and mark submitted; commit before contacting provider. No network within DB transaction. Provider's durable idempotency key is payment UUID; the fake provider has a unique key. A timeout after its independent commit is intentionally ambiguous. Re-query canonical status first. Retries bounded; dead jobs retain reserves for review. A stale worker cannot reset a newer lease. Finalization row lock and terminal check guard duplicate postings; canonical fake provider status is immutable. Real providers require documented idempotency retention, nonterminal state mapping, leases/fencing and explicit deadlines.
4. Signed raw webhook bytes are verified before parse. Unique event ID and payload hash protect replay and conflicting IDs. Inbox persisted before 202. Worker fetches canonical fake status, rather than trusting claimed callback state. Missing/mismatched events are currently marked processed and require reconciliation; production should retain a retry/quarantine reason and alert.
5. Settlement matches provider amount/currency and settled flag before paired journal and status update. Fake provider settles immediately; real settlement reports are separate external input.

## Accounting

Journal rows each encode one equal debit and credit (not two independent rows), in a single currency. Simplified internal bucket convention: debit source, credit destination represents a movement between available, reserved, provider_clearing and settled. This is not a formal general-ledger chart of accounts. Balances are a projection, seeded without opening journals. Production needs opening entries, tenant-scoped account IDs, restricted append-only permissions, independently calculated trial balances, compensating operations, settlement cash accounts and reconciliation with external reports. Never use this lab as actual accounting software.

## SQL and scale

`payments(tenant, currency, created_at, id)` supports keyset history; unique key supports idempotency. Run in disposable DB:

```sql
EXPLAIN ANALYZE SELECT id,amount FROM payments WHERE tenant='demo' AND currency='USD' ORDER BY created_at DESC,id DESC LIMIT 50;
SELECT p.currency, COUNT(*) AS n, SUM(p.amount) AS total FROM payments p WHERE p.tenant='demo' GROUP BY p.currency;
SELECT * FROM (SELECT a.*, ROW_NUMBER() OVER(PARTITION BY payment_id ORDER BY id DESC) AS rn FROM audit a WHERE tenant='demo') x WHERE rn=1;
```

InnoDB snapshot reads and locking reads differ; unique constraints and conditional updates enforce invariants despite snapshot staleness. Two-session lab: start transactions in two SQL clients, update the same seeded balance row in A, observe B waiting on its update, rollback both. Never test locks on live data. Lock ordering and precise indexes reduce deadlocks. Pool release occurs in finally. No Redis required for durability; a broker can be added with transactional outbox and at-least-once consumers. Avoid stale replicas for authoritative balances.

## Node runtime

Event loop handles async I/O; CPU-heavy work blocks it. Worker threads do not persist jobs. Express 5 handles rejected async route promises; centralized error mapper hides internal errors. Promise.all is suitable for bounded independent calls, not dependent financial writes; its rejection does not cancel siblings. AbortController bounds client waiting, not provider execution. Runtime event loop p95 logged periodically. Worker and API are separate processes; neither requires Redis. For real provider use HTTP timeout, authenticated status and sandbox contract tests.
