# Staffing Planner

Web app for staffing Workday integration consultants on Kainos implementation projects. It tracks each consultant's weekly hours forecast against their own utilization target (a % of a 40h week), shows availability for future projects, and matches consultants to projects by required skills.

**Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS, Vitest. Data is stored in a single JSON file (`data/db.json`) — no database server required.

## Features
- **Availability** – consultants × weeks heatmap showing free hours vs. target (negative = over target), filterable by skill and date range; hover for project detail.
- **Workday forecast import** (Availability page) – upload the "Project Forecast" `.xlsx` export, review name matches against the consultant database (create / map / skip; choices are remembered), then import. Capacity (net of time off and holidays) and forecast hours come from the file; its project rows, time off and holidays show as view-only rows. Re-importing replaces the weeks covered by the file. Hours assigned in this app are added on top. `*.xlsx` is git-ignored because exports contain real staffing data.
- **Find & assign consultants** (own page, `/match`) – pick a project (or skills and a date range) to get a ranked list with matched/missing skills and weekly availability; with a project selected, Lead and Consultant hours/week are suggested from remaining hours ÷ weeks, and you can assign a consultant directly (role + hours/week over the date range).
- **Consultants / Projects / Skills** – CRUD; consultants have a utilization target and skill tags, projects have required skills and a weekly-hours forecast per consultant.
- **CSV import** – consultants, projects, allocations (templates on the Import page; all-or-nothing validation).

Capacity per week = `40 × target%`. Available = capacity − allocated hours. Match score = 60% skill coverage + 40% average availability vs. hours needed.

## Run it
Requires Node.js 20+.

```powershell
.\start.ps1        # Windows: installs deps if needed, starts the app, opens http://localhost:3000
```
or manually:
```bash
npm install
npm run dev        # http://localhost:3000
```

On first run an empty `data/db.json` is created with the default skills (Integration Lead, Integration Architect, Studio, Third Party Payroll, Benefits, Orchestrate, BIRT, Paradox, PSA, Financials, HCM). To load sample data instead: `npm run seed` (overwrites existing data).

## Data file
- Modules: use the **Module** dropdown in the header to switch between Integrations, Data Conversion and Reporting. Each module has its own independent Availability, Find & Assign, Consultants, Projects and Skills data (the choice is remembered in a cookie). New modules start with their own default skill list (see `src/lib/modules.ts`).
- Location (git-ignored): Integrations `data/db.json` (override with `DATA_FILE`), Data Conversion `data/db-data-conversion.json`, Reporting `data/db-reporting.json`.
- Back it up by copying the file. Writes are atomic (temp file + rename).
- Designed for one app instance. Put the file on shared storage only if a single server process uses it.

## Scripts
`npm test` (unit tests for capacity/matching logic) · `npm run lint` · `npm run build` · `npm run seed`

## Notes
- No authentication in the MVP.
- Skills are free-form tags managed on the Skills page.
- PTO/holidays are not modelled yet.
