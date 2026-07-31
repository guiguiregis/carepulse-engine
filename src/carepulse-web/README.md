# CarePulse Web (`src/carepulse-web`)

Next.js App Router portal for CarePulse Engine.

## Run

```bash
cd src/carepulse-web
npm install
npm run dev
```

Open http://localhost:3000/dashboard/appointments

## Key files

| Path | Purpose |
|------|---------|
| `lib/api.ts` | Axios client + JWT + global errors |
| `app/dashboard/layout.tsx` | Fixed sidebar + header shell |
| `app/dashboard/appointments/page.tsx` | Appointments management (mock data) |

## Env

```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```
