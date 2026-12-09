# PayFlow — payment reliability lab

An independent interview-practice project inspired by public Koyn role requirements, not Koyn software. Backend only. Node.js 22, Express 5, JavaScript ESM, MySQL 8.4/InnoDB, mysql2, Zod, JWT, HMAC, Docker Compose and Node test runner. Simulated money only; never connect to live payment rails.

## Quick start (PowerShell)

Install Node 22 and Docker Desktop. From this directory:

```powershell
npm install
docker compose up -d --wait
$env:MYSQL_URL='mysql://payflow:local-password@localhost:3306/payflow'
$env:JWT_SECRET='local-demo-jwt-secret-replace-123456789'
$env:WEBHOOK_SECRET='local-demo-webhook-secret-replace-987654321'
npm start
```

In another PowerShell terminal set the same three environment variables and run `npm run worker`. The schema and seed load on first database initialization. Do not run `docker compose down -v` against any data you want to retain. This command destroys the local database volume. Environment values above are development-only. The API binds to loopback.

In a third terminal set JWT_SECRET to the same development value, then:

```powershell
$maker = node src/token.js maker demo alice
$checker = node src/token.js checker demo bob
$headers = @{ Authorization = "Bearer $maker"; 'Idempotency-Key' = 'demo-001' }
$p = Invoke-RestMethod -Method Post -Uri http://localhost:3000/payments -Headers $headers -ContentType 'application/json' -Body '{"currency":"USD","amount":"1250","beneficiary":"beneficiary-1","scenario":"timeout"}'
$checkHeaders = @{ Authorization = "Bearer $checker" }
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/payments/$($p.id)/approve" -Headers $checkHeaders
Invoke-RestMethod -Uri "http://localhost:3000/payments/$($p.id)" -Headers $headers
# Poll status until succeeded; timeout scenario should recover automatically.
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/payments/$($p.id)/settle" -Headers $checkHeaders
Invoke-RestMethod -Uri http://localhost:3000/balances -Headers $headers
Invoke-RestMethod -Uri http://localhost:3000/ledger -Headers $headers
Invoke-RestMethod -Uri http://localhost:3000/reconciliation -Headers $checkHeaders
```

A payment of 1250 USD minor units means $12.50. Seed available 1000000, after reserve 998750 available and 1250 reserved, after successful capture 998750 available and 0 reserved. Settlement adds a clearing-to-settled journal without debiting the wallet again. Same key and payload replay returns the same ID; changing amount with that key returns 409. A different maker cannot approve unless assigned the checker role; the same subject cannot approve its own payment even with a checker token.

## Testing

`npm test` runs pure unit tests (no dependencies). `npm run check` runs syntax checks on Unix; on Windows use `Get-ChildItem src,test -Filter *.js -Recurse | ForEach-Object { node --check $_.FullName }`. `npm run test:integration` requires npm dependencies and a freshly initialized, dedicated test database. It creates a unique tenant but processes the shared job queue, so do not run against a demo or production DB or with another worker running. Tests leave database rows for inspection. The workflow uses a disposable service database. See docs/VALIDATION.md.

## Layout

- `schema.sql`: InnoDB schema, indexes, constraints and seed.
- `src/domain.js`: exact money, signatures, fingerprint and state rules.
- `src/db.js`: pool, transaction and bounded deadlock retry.
- `src/payments.js`: reservation, approval, cancellation, finalization, settlement.
- `src/provider.js`: durable fake provider using independent autocommit operations.
- `src/worker.js`: leases, retries, unknown outcomes and recovery.
- `src/app.js`: Express middleware, routes, signed inbox and reporting.
- `src/server.js`: listener and graceful shutdown.
- `src/token.js`: local-only token issuer, not a real login server.
- `docs/`: architecture, operations, requirements coverage, API contract and validation.

## Important limitations

This is a practice implementation, not production-ready. Core payout paths are implemented but database-backed verification has not run in the authoring environment. Collections, executable FX quotes, full refunds/reversals, stablecoin settlement, real banking adapters, OAuth/OIDC/MFA, production IAM, fully immutable database permissions, separate provider infrastructure, production telemetry and restore drills are not implemented. See the coverage matrix before making claims in an interview. No lockfile was generated because npm registry DNS failed; direct dependency versions are pinned, but transitive dependencies are not reproducible until `npm install` creates a lockfile. Commit that lockfile and use `npm ci` after validating it.
