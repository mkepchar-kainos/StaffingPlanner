# Staffing Planner

Web app for staffing Workday integration consultants on Kainos implementation projects. It tracks each consultant's weekly hours forecast against their own utilization target (a % of a 40h week), shows availability for future projects, and matches consultants to projects by required skills.

**Stack:** Next.js 15 (App Router, TypeScript), PostgreSQL + Prisma, Tailwind CSS, Vitest.

## Features
- **Availability** – consultants × weeks heatmap showing free hours vs. target (negative = over target), filterable by skill and date range; hover for project detail.
- **Find consultants** – pick a project (or skills, date range, hours/week) and get a ranked list with matched/missing skills and weekly availability.
- **Consultants / Projects / Skills** – CRUD; consultants have a utilization target and skill tags, projects have required skills and a weekly-hours forecast per consultant.
- **CSV import** – consultants, projects, allocations (templates on the Import page; all-or-nothing validation).

Capacity per week = `40 × target%`. Available = capacity − allocated hours. Match score = 60% skill coverage + 40% average availability vs. hours needed.

## Deploy (100% web, no local database)
Host the app on Vercel with a cloud Postgres (e.g. Neon or Supabase, both have free tiers):
1. Create a Postgres database and copy its connection string.
2. In Vercel, import the `StaffingPlanner` GitHub repo and set the env var `DATABASE_URL` to that connection string (add `?sslmode=require` if the provider needs it).
3. Deploy. `vercel-build` applies the migrations automatically; the app is then available at your Vercel URL.
4. Optional sample data: run `npm run db:seed` once locally with `DATABASE_URL` pointed at the cloud database (this wipes existing data).

There is no authentication yet, so restrict access (e.g. Vercel password protection / SSO) before putting real data in.

## Getting started (local)
On Windows, run `.\start.ps1` — it starts the database and app and opens http://localhost:3000 in your browser. Manual steps:
```bash
npm install
cp .env.example .env          # DATABASE_URL points to localhost:5433

# Postgres: either Docker...
docker compose up -d
# ...or without Docker (keep running in its own terminal):
npm run db:local

npx prisma migrate deploy     # apply schema
npm run db:seed               # optional sample data (wipes existing data!)
npm run dev                   # http://localhost:3000
```

## Scripts
`npm test` (unit tests for capacity/matching logic) · `npm run lint` · `npm run build`

## Notes
- No authentication in the MVP.
- Skills are free-form tags managed on the Skills page (seeded with Integration Lead, Integration Architect, Studio, Third Party Payroll, Benefits, Orchestrate, BIRT, Paradox, PSA, Financials, HCM).
- PTO/holidays are not modelled yet.
