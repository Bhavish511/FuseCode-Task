# Orders API

A production-ready NestJS Orders API with advanced distributed systems patterns:

- **Idempotent create** via `Idempotency-Key` header (Redis-backed, 1-hour TTL)
- **Optimistic locking** on order confirmation using `If-Match` version header
- **Keyset pagination** for stable, performant listing
- **Transactional outbox** pattern for reliable event publishing
- **Multi-tenancy** via `X-Tenant-Id` header
- **Correlation ID** tracking via `X-Request-ID` header

## Tech Stack

- **NestJS** 10.x with TypeScript
- **TypeORM** with PostgreSQL 16
- **Redis** for idempotency key storage
- **Docker Compose** for local infrastructure
- **Jest + Supertest** for integration testing
- **Swagger/OpenAPI** documentation
- **pnpm** package manager

## Prerequisites

- **Node.js** 20+ 
- **pnpm** 8+
- **Docker** and **Docker Compose**

## Quick Start

### 1. Clone and Install

```bash
cd FuseCode_Task
pnpm install
```

### 2. Start Infrastructure

```bash
docker-compose up -d
```

This starts:
- PostgreSQL on `localhost:5432`
- Redis on `localhost:6379`

### 3. Run Migrations

```bash
pnpm migration:run
```

### 4. Start the Application

```bash
# Development mode with hot reload
pnpm start:dev

# Production mode
pnpm build && pnpm start:prod
```

The API will be available at `http://localhost:3000`

Swagger documentation: `http://localhost:3000/api`

## Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
# Application
NODE_ENV=development
PORT=3000
SERVICE_NAME=orders-service

# Database
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USERNAME=orders_user
DATABASE_PASSWORD=orders_pass
DATABASE_NAME=orders_db

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
```

## Database Schema

### `orders` Table

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `tenant_id` | TEXT | Tenant identifier |
| `status` | ENUM | `draft`, `confirmed`, `closed` |
| `version` | INT | For optimistic locking (starts at 1) |
| `total_cents` | INT | Order total in cents (nullable until confirmed) |
| `created_at` | TIMESTAMPTZ | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | Last update timestamp |

**Indexes:**
- `tenant_id`
- `(tenant_id, created_at DESC, id DESC)` for keyset pagination

### `outbox` Table

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `event_type` | TEXT | Event type (e.g., `orders.closed`) |
| `order_id` | UUID | Related order ID |
| `tenant_id` | TEXT | Tenant identifier |
| `payload` | JSONB | Event payload |
| `published_at` | TIMESTAMPTZ | Publication timestamp (nullable) |
| `created_at` | TIMESTAMPTZ | Creation timestamp |

## API Endpoints

All endpoints require the `X-Tenant-Id` header for multi-tenancy.

### 1. Create Draft Order (Idempotent)

**POST** `/api/v1/orders`

**Headers:**
- `X-Tenant-Id: <tenant>` (required)
- `Idempotency-Key: <string>` (required)
- `X-Request-ID: <uuid>` (optional, generated if missing)

**Body:** `{}`

**Response (200):**
```json
{
  "id": "uuid",
  "tenantId": "tenant-123",
  "status": "draft",
  "version": 1,
  "totalCents": null,
  "createdAt": "2025-12-26T19:07:52.000Z",
  "updatedAt": "2025-12-26T19:07:52.000Z"
}
```

**Idempotency Behavior:**
- Same key + same body within 1 hour → replays original response (200)
- Same key + different body → `409 Conflict`

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "X-Tenant-Id: tenant-123" \
  -H "Idempotency-Key: order-create-001" \
  -H "Content-Type: application/json" \
  -d '{}'
```

---

### 2. Confirm Order (Optimistic Locking)

**PATCH** `/api/v1/orders/:id/confirm`

**Headers:**
- `X-Tenant-Id: <tenant>` (required)
- `If-Match: <version>` (required, e.g., `"1"`)
- `X-Request-ID: <uuid>` (optional)

**Body:**
```json
{
  "totalCents": 1234
}
```

**Response (200):**
```json
{
  "id": "uuid",
  "tenantId": "tenant-123",
  "status": "confirmed",
  "version": 2,
  "totalCents": 1234,
  "createdAt": "2025-12-26T19:07:52.000Z",
  "updatedAt": "2025-12-26T19:08:15.000Z"
}
```

**Errors:**
- Stale `If-Match` version → `409 Conflict`
- Invalid status transition → `400 Bad Request`

**cURL Example:**
```bash
curl -X PATCH http://localhost:3000/api/v1/orders/<ORDER_ID>/confirm \
  -H "X-Tenant-Id: tenant-123" \
  -H "If-Match: 1" \
  -H "Content-Type: application/json" \
  -d '{"totalCents": 1234}'
```

---

### 3. Close Order (Transactional Outbox)

**POST** `/api/v1/orders/:id/close`

**Headers:**
- `X-Tenant-Id: <tenant>` (required)
- `X-Request-ID: <uuid>` (optional)

**Body:** None

**Response (200):**
```json
{
  "id": "uuid",
  "tenantId": "tenant-123",
  "status": "closed",
  "version": 3,
  "totalCents": 1234,
  "createdAt": "2025-12-26T19:07:52.000Z",
  "updatedAt": "2025-12-26T19:09:30.000Z"
}
```

**Behavior:**
- Updates order to `closed` status
- Creates outbox entry in **same transaction**
- Publishes `orders.closed` event

**Preconditions:**
- Order must be in `confirmed` status

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/v1/orders/<ORDER_ID>/close \
  -H "X-Tenant-Id: tenant-123"
```

---

### 4. List Orders (Keyset Pagination)

**GET** `/api/v1/orders?limit=10&cursor=<opaque>`

**Headers:**
- `X-Tenant-Id: <tenant>` (required)
- `X-Request-ID: <uuid>` (optional)

**Query Parameters:**
- `limit` (optional, default: 20, max: 100)
- `cursor` (optional, opaque cursor for next page)

**Response (200):**
```json
{
  "items": [
    {
      "id": "uuid",
      "tenantId": "tenant-123",
      "status": "confirmed",
      "version": 2,
      "totalCents": 1234,
      "createdAt": "2025-12-26T19:07:52.000Z",
      "updatedAt": "2025-12-26T19:08:15.000Z"
    }
  ],
  "nextCursor": "eyJjcmVhdGVkQXQiOiIyMDI1LTEyLTI2VDE5OjA3OjUyLjAwMFoiLCJpZCI6InV1aWQifQ=="
}
```

**Pagination:**
- Sorted by `created_at DESC, id DESC`
- Stable keyset pagination (no duplicates/skips)
- Tenant-scoped results

**cURL Example:**
```bash
curl -X GET "http://localhost:3000/api/v1/orders?limit=10" \
  -H "X-Tenant-Id: tenant-123"
```

---

### 5. Health Checks

#### Liveness Probe

**GET** `/health/liveness`

**Response (200):**
```json
{
  "status": "ok"
}
```

#### Readiness Probe

**GET** `/health/readiness`

**Response (200):**
```json
{
  "status": "ready",
  "checks": {
    "database": "up",
    "redis": "up"
  }
}
```

---

## Testing

### Run Integration Tests

```bash
# Start infrastructure first
docker-compose up -d

# Run migrations
pnpm migration:run

# Run e2e tests
pnpm test:e2e
```

**Test Coverage:**
- ✅ Idempotency (replay & conflict)
- ✅ Optimistic locking (version checking)
- ✅ Transactional outbox (order close + outbox entry)
- ✅ Keyset pagination (stable, no duplicates)
- ✅ Health checks
- ✅ Error handling

## Architecture & Design Decisions

### 1. Redis-Based Idempotency

**Why:** Better performance and TTL management compared to database table.

**How:** 
- Hash request body (SHA-256)
- Store in Redis with 1-hour TTL
- Key format: `idempotency:{tenant_id}:{idempotency_key}`

### 2. Optimistic Locking

**Why:** Prevents lost updates in concurrent scenarios.

**How:**
- `version` field incremented on each mutation
- Client sends `If-Match: <version>` header
- 409 Conflict on version mismatch

### 3. Transactional Outbox

**Why:** Ensures order update and event publication are atomic.

**How:**
- Order update + outbox insert in same DB transaction
- Separate process can publish events from outbox
- `published_at` field tracks publication status

### 4. Keyset Pagination

**Why:** More stable and performant than offset-based pagination.

**How:**
- Sort by `(created_at DESC, id DESC)`
- Cursor encodes last item's `(created_at, id)`
- Next page filters using `WHERE (created_at, id) < (cursor_values)`

### 5. Multi-Tenancy

**Why:** Support multiple tenants in single deployment.

**How:**
- `X-Tenant-Id` header (simpler than JWT for this exercise)
- All queries filtered by `tenant_id`
- TenantGuard enforces header presence

### 6. Correlation ID

**Why:** Request tracing across distributed systems.

**How:**
- Extract or generate `X-Request-ID`
- Store in AsyncLocalStorage
- Include in logs and event envelopes

### 7. Mock Event Publisher

**Why:** Focus on core patterns within time constraint.

**How:**
- Production-ready event envelope structure
- Logs events to console
- Easy to swap Apache Pulsar client later

## Project Structure

```
src/
├── common/
│   ├── correlation/         # AsyncLocalStorage for correlation ID
│   ├── exceptions/          # Custom exception classes
│   ├── filters/             # Global exception filter
│   └── middleware/          # Correlation ID middleware
├── config/                  # Configuration modules
├── database/
│   ├── entities/            # TypeORM entities (Order, Outbox)
│   └── migrations/          # Database migrations
├── events/                  # Event publisher service
├── health/                  # Health check endpoints
├── modules/
│   └── orders/              # Orders module
│       ├── dto/             # Request/response DTOs
│       ├── services/        # Business logic
│       │   ├── idempotency.service.ts
│       │   └── orders.service.ts
│       └── orders.controller.ts
├── redis/                   # Redis module
├── tenant/                  # Tenant guard & decorator
├── app.module.ts
└── main.ts

test/
└── orders.e2e-spec.ts       # Integration tests
```

## cURL Workflow Example

```bash
# 1. Create draft order
ORDER_RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/orders \
  -H "X-Tenant-Id: tenant-123" \
  -H "Idempotency-Key: demo-001" \
  -H "Content-Type: application/json" \
  -d '{}')

ORDER_ID=$(echo $ORDER_RESPONSE | jq -r '.id')
echo "Created order: $ORDER_ID"

# 2. Confirm order with optimistic locking
curl -X PATCH http://localhost:3000/api/v1/orders/$ORDER_ID/confirm \
  -H "X-Tenant-Id: tenant-123" \
  -H "If-Match: 1" \
  -H "Content-Type: application/json" \
  -d '{"totalCents": 1234}'

# 3. Close order (creates outbox entry)
curl -X POST http://localhost:3000/api/v1/orders/$ORDER_ID/close \
  -H "X-Tenant-Id: tenant-123"

# 4. List orders with pagination
curl -X GET "http://localhost:3000/api/v1/orders?limit=10" \
  -H "X-Tenant-Id: tenant-123"
```

## Future Enhancements

- [ ] Replace mock event publisher with Apache Pulsar client
- [ ] Implement outbox processor background job
- [ ] Add JWT authentication instead of `X-Tenant-Id` header
- [ ] Structured logging with Winston/Pino
- [ ] OpenTelemetry distributed tracing
- [ ] Rate limiting per tenant
- [ ] Soft delete for orders

## License

MIT
