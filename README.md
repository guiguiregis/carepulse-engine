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

# 🩺 CarePulse Engine — Production-Grade HealthTech SaaS Platform

[![.NET 8](https://img.shields.io/badge/.NET-8.0-512BD4?style=flat&logo=dotnet)](https://dotnet.microsoft.com/)
[![Next.js 14](https://img.shields.io/badge/Next.js-14.2-000000?style=flat&logo=next.js)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat&logo=postgresql)](https://www.postgresql.org/)
[![HIPAA Compliant Design](https://img.shields.io/badge/Compliance-HIPAA%2FPIPEDA-green?style=flat)](#-hipaa--pipeda-compliance--audit-trail)

**CarePulse Engine** is a full-stack, enterprise-grade digital health engine designed for clinical practice management, patient onboarding, and secure medical scheduling. Built with performance, security, and medical data compliance at its core.

---

## 🏛️ System Architecture

The application follows **Clean Architecture** principles on the backend and modern **Server/Client Component patterns** on the frontend.

```mermaid
graph TD
    subgraph Client ["Frontend (Next.js 14 - App Router)"]
        UI[UI Components / Tailwind CSS]
        State[TanStack Query v5 / Axios Interceptors]
        AuthGuard[Protected Route Guards & JWT Context]
    end

    subgraph API ["Backend API (.NET 8 - Clean Architecture)"]
        Controllers[REST Controllers / RBAC]
        Services[Application Services & DTOs]
        Interceptor[EF Core Immutable Audit Interceptor]
        DbContext[ApplicationDbContext]
    end

    subgraph Infrastructure ["Data & Security"]
        Postgres[(PostgreSQL DB)]
        JWT[JWT Bearer Auth & BCrypt Hashing]
    end

    UI --> State
    State -->|HTTPS / Bearer Token| Controllers
    Controllers --> AuthGuard
    Controllers --> Services
    Services --> Interceptor
    Interceptor --> DbContext
    DbContext --> Postgres
