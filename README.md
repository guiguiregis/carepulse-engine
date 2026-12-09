# CarePulse Engine

Multi-clinic scheduling API and dashboard for a small practice. Staff sign in with a JWT, see only their clinic's patients and appointments, and every sensitive change is written to an append-only audit log.

This is a portfolio project with fake demo data. It is not a HIPAA certification, a PIPEDA certification, or a system you should use for real patient records.

## Live demo

Deployed from [`render.yaml`](render.yaml) when a Render account is connected. Until that deploy exists, run it locally with the commands below.

| Surface | URL |
| --- | --- |
| Web | http://localhost:3000 |
| API | http://localhost:8080 |
| Swagger | http://localhost:8080/swagger |
| Health | http://localhost:8080/health |
| Postgres | `localhost:15432` |

Demo password for every seeded account: `ChangeMe_Admin!234`

| Clinic | Code | Admin | Practitioner | Patient |
| --- | --- | --- | --- | --- |
| Harbor Health | `HARBOR` | `admin@carepulse.local` | `maya.chen@carepulse.local` | `elena.vasquez@carepulse.local` |
| Northside Clinic | `NORTH` | `north.admin@carepulse.local` | `ruth.nguyen@carepulse.local` | `priya.shah@carepulse.local` |

The patient logins use the same email as that person's chart, so Elena and Priya see their own visits. A patient can request and change those visits, update the health details on their profile, open a doctor's profile, and leave one note per doctor. Sign in as each admin and confirm the other clinic's patients are absent.

## What to look at

- Clinic isolation is a `clinic_id` claim on the JWT plus EF Core global query filters in `ApplicationDbContext`. Login and refresh run before a clinic claim exists, so those filters allow every row. A patient id from another clinic is not found: the list hides it, and `GET /api/patients/{id}` returns 404.
- Registration requires a clinic code. Admin accounts cannot be self-registered. A patient and a chart are matched by email, so a login and a chart can be created separately. A foreign key from user to patient would be stricter; email is what the demo uses so the seeded patient accounts line up with the seeded charts.
- Appointment booking rejects overlapping active visits, and visits outside a practitioner's office hours, with HTTP 409. Demo clinics use America/New_York. Staff hours are Monday–Friday 08:00–19:00 in that zone, because a clock stored as UTC would be wrong for half the year. A practitioner with no hours on file can be booked at any time.
- Patient and appointment lists are paginated. Login is limited to 10 attempts per minute from the same address.
- Access tokens last 15 minutes. Login also returns a refresh token that lasts 14 days. The database stores only the SHA-256 hash. Each refresh revokes the presented token and issues the next one. Presenting a token that was already rotated revokes the rest of that login. Logout revokes the refresh token immediately. The access token cannot be revoked and stays valid until those 15 minutes elapse. The browser keeps the refresh token in local storage because the web app and the API are on different origins in the local demo; an httpOnly cookie is the production shape when both are on one site.
- `AuditSaveChangesInterceptor` appends audit rows for user, patient, appointment, and doctor-review changes and redacts password hashes. Refresh tokens are not audit rows.
- Workspace settings are stored per user. The header search calls `GET /api/search` and stays inside the caller's clinic. A patient dashboard lists chart notes as Profile and visit notes as Appointment.

```mermaid
flowchart LR
  login[Login] --> pair[Access token plus refresh token]
  pair --> api[API request]
  api --> filter[EF clinic filter]
  filter --> rows[Only that clinic]
  pair --> refresh[Refresh rotates the server row]
```

## Interview demo

Three checks, about five minutes. Password for every seeded account: `ChangeMe_Admin!234`.

1. Sign in as `admin@carepulse.local`. The patient list includes Elena Vasquez and omits Priya Shah. Sign out and sign in as `north.admin@carepulse.local`. Priya is there and Elena is not. The same rule is `GET /api/patients/{id}`: a Northside id from a Harbor token returns 404.
2. Sign in as `maya.chen@carepulse.local` and book her on a Saturday, or before 08:00 America/New_York. The API answers 409 and the visit is not created.
3. As `admin@carepulse.local`, change a chart note or a password, then open Audit. The row records the change. Password hashes are redacted.

Elena Vasquez (`elena.vasquez@carepulse.local`) sees Notes for you on the dashboard: the chart note is Profile, the follow-up is Appointment.

## In production

Appointment reminders, OpenTelemetry traces, and a health check that pings Postgres are the next production pieces. This repo keeps `/health` as a process check and does not claim a compliance certification.

## Run locally

Docker Desktop:

```bash
docker compose up --build
```

The API container listens on port 8080. `dotnet run` uses the launch profile on port 5050 and expects Postgres from Compose on port 15432:

```bash
docker compose up db -d
dotnet test CarePulse.sln
dotnet run --project src/CarePulse.Api
```

Web, if you are not using the Compose web container:

```bash
cd src/carepulse-web
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_URL` to `http://localhost:8080/api` for Compose, or `http://localhost:5050/api` for `dotnet run`.

Demo seeding runs when `Seed:DemoData` is true (`appsettings.Development.json` and `Seed__DemoData` in Compose). Tests turn it off and use their own database.

## Deploy

The blueprint creates Postgres, the API image, and the web image. Secrets stay in Render, not in git. `render blueprint launch` reads [`render.yaml`](render.yaml) and sets:

| Variable | Where | Value |
| --- | --- | --- |
| `ConnectionStrings__DefaultConnection` | API | Render Postgres connection string |
| `Jwt__SecretKey` | API | generated by Render |
| `Jwt__Issuer` / `Jwt__Audience` / `Jwt__ExpirationMinutes` / `Jwt__RefreshTokenDays` | API | `CarePulse.Engine` / `CarePulse.Clients` / `15` / `14` |
| `Seed__DemoData` | API | `true` |
| `Swagger__Enabled` | API | `true` |
| `Cors__AllowedOrigins__0` | API | `https://carepulse-web.onrender.com` |
| `Cors__AllowedOrigins__1` | API | `http://localhost:3000` |
| `ASPNETCORE_URLS` / `PORT` | API | `http://+:8080` / `8080` |
| `NEXT_PUBLIC_API_URL` | web, build arg | `https://carepulse-api.onrender.com/api` |
| `PORT` | web | `3000` |

```bash
render blueprint launch
```

If Render assigns a hostname other than `carepulse-web.onrender.com` or `carepulse-api.onrender.com`, set `Cors__AllowedOrigins__0` and `NEXT_PUBLIC_API_URL` to those hosts and redeploy the web service so the browser bundle points at the API.

## Tests

`dotnet test CarePulse.sln` runs the unit tests and the Postgres integration tests (Testcontainers). Unit tests cover refresh-token rotation, a patient booking only their own chart, a cross-clinic patient id returning no row, and the web tests cover Profile versus Appointment notes. The API image build runs the unit tests only, because that build does not have a Docker socket for Testcontainers. GitHub Actions runs the full suite plus `npm test`, `npm run lint`, and `npm run build`.
