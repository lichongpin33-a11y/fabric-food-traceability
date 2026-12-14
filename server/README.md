# Fabric Food API

Node.js/TypeScript HTTP API for the four-organization Fabric food traceability
network.

## Requirements

- Node.js 22.12+
- Running `foodtracechannel`
- Deployed `foodtrace` chaincode version 1.3+

## Configuration

Copy `.env.example` to `.env` and adjust values when needed.

## Commands

```bash
npm install
npm run typecheck
npm test
npm audit
npm run build
npm start
```

The API listens on port `3000` by default.

The recommended Windows entry point is:

```powershell
powershell -ExecutionPolicy Bypass -File ..\scripts\foodtrace-api.ps1 -Action Start
powershell -ExecutionPolicy Bypass -File ..\scripts\foodtrace-api.ps1 -Action Test
```

## Main endpoints

Authentication:

```text
POST /api/auth/login
GET  /api/auth/me
GET  /api/auth/demo-accounts
GET  /health
```

Authenticated batch and product operations:

```text
GET  /api/batches
GET  /api/batches/:batchId
GET  /api/batches/:batchId/timeline
GET  /api/batches/:batchId/products
POST /api/batches
POST /api/batches/:batchId/receive-processor
POST /api/batches/:batchId/finish-processing
POST /api/batches/:batchId/products
POST /api/batches/:batchId/ship
POST /api/batches/:batchId/receive-retailer
POST /api/batches/:batchId/on-sale
GET  /api/products
GET  /api/products/:productId
POST /api/products/:productId/sell
```

Anonymous consumer trace:

```text
GET /api/public/trace/:traceToken
GET /api/public/qr/:traceToken.svg
```

The browser application is served by the same Express process:

```text
/login                   enterprise login and public verification
/                        authenticated role workspace
/verify                  camera/manual consumer verification
/trace/:traceToken       public consumer trace result
```

## Demo accounts

All demo accounts use password `FoodTrace@2026` unless `DEMO_PASSWORD` is
changed:

```text
supplier
processor
logistics
retailer
```

Business identity is selected from the JWT account; request bodies cannot
choose or override the Fabric organization.

Each organization uses its own `User1` Fabric certificate and peer endpoint.
The demo password and development JWT secret must be replaced before any real
deployment. The public trace endpoint deliberately omits certificate actor IDs
and transaction IDs while preserving the event and evidence hashes.

Run the automated browser check from the project root:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\foodtrace-api.ps1 -Action UiTest
```

Screenshots and browser assertions are saved under `artifacts/ui/`.
