# CarePulse Engine API

High-security, multi-tenant healthcare workflow backend built with **.NET 8**, **EF Core 8**, **PostgreSQL**, and **JWT RBAC**. Scaffolded as a modular monolith with Clean Architecture-style layering, automatic audit logging, and conflict-free appointment scheduling.

## Solution layout

```
CarePulse.sln
├── src/CarePulse.Api/
│   ├── Controllers/          # Auth, Appointments, AuditLogs
│   ├── Data/                 # DbContext, Migrations, Audit interceptor
│   ├── Models/               # Entities, DTOs, Enums
│   ├── Services/             # Business logic + interfaces
│   ├── Middlewares/          # Global exception + audit context
│   ├── Configuration/        # JwtSettings
│   └── Program.cs            # DI, JWT, Swagger, pipeline
└── tests/CarePulse.Api.Tests/  # xUnit + Moq
```

## Frontend (Next.js dashboard)

```bash
cd carepulse-web
npm run dev
```

Dashboard: http://localhost:3000/dashboard/appointments  
Axios client targets `http://localhost:5000/api` (see `carepulse-web/.env.local`).

## Quick start (Docker)

Requires Docker Desktop / Docker Compose.

```bash
docker compose up --build
```

| Service | URL |
|---------|-----|
| API     | http://localhost:8080 |
| Swagger | http://localhost:8080/swagger |
| Health  | http://localhost:8080/health |
| Postgres| `localhost:15432` from host / `db:5432` inside Docker |

Default seeded admin (change immediately outside local dev):

- Email: `admin@carepulse.local`
- Password: `ChangeMe_Admin!234`

## Local development (.NET 8 SDK)

```bash
# Start CarePulse Postgres only (published on localhost:15432)
docker compose up db -d

dotnet restore CarePulse.sln
dotnet run --project src/CarePulse.Api
dotnet test CarePulse.sln
```

API listens on `http://localhost:5080` (see `launchSettings.json`).  
Development connection string targets `localhost:15432` (Compose DB), not your system Postgres on `5432`.

## Key endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | Anonymous | Register Patient / Practitioner |
| POST | `/api/auth/login` | Anonymous | Issue JWT |
| POST | `/api/appointments` | Admin, Practitioner | Create appointment (overlap-checked) |
| GET | `/api/appointments/{id}` | Authenticated | Get appointment |
| GET | `/api/appointments/practitioner/{id}` | Admin, Practitioner | List by practitioner |
| PATCH | `/api/appointments/{id}` | Admin, Practitioner | Update status / notes |
| GET | `/api/audit-logs` | Admin | Recent compliance audit entries |

### Example: book an appointment

```http
POST /api/appointments
Authorization: Bearer <token>
Content-Type: application/json

{
  "patientId": "<guid>",
  "practitionerId": "<guid>",
  "scheduledAt": "2026-08-01T14:00:00Z",
  "durationMinutes": 30,
  "notes": "Follow-up visit"
}
```

Overlapping active appointments for the same practitioner return **409 Conflict**.

## Architecture notes

- **Audit trail**: `AuditSaveChangesInterceptor` records Created / Updated / Deleted rows for `User` and `Appointment` into `audit_logs`, capturing actor user id + client IP. Password hashes are redacted.
- **Conflict-free scheduling**: `AppointmentService` rejects overlapping windows for statuses Scheduled / Confirmed / InProgress.
- **JWT RBAC**: Roles `Admin`, `Practitioner`, `Patient` are embedded as `ClaimTypes.Role` and enforced via `[Authorize(Roles = ...)]` and named policies.
- **Secrets**: Override `Jwt__Secret` and DB credentials via environment variables in every non-dev environment.

## Configuration

| Key | Purpose |
|-----|---------|
| `ConnectionStrings:DefaultConnection` | PostgreSQL connection |
| `Jwt:Secret` | HS256 signing key (≥ 32 chars) |
| `Jwt:Issuer` / `Jwt:Audience` | Token validation |
| `Jwt:ExpirationMinutes` | Access token lifetime |
| `Swagger:Enabled` | Toggle OpenAPI UI |

## Compliance posture (scaffold)

This scaffold provides foundational controls for HIPAA/PIPEDA-style auditing (immutable-style audit append, credential redaction, RBAC). Production hardening still required: TLS termination, secret management (Key Vault), row-level tenancy, encryption at rest, backup/DR, and formal BAA with cloud providers.
