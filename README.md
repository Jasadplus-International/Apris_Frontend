# ARPIS Frontend

Frontend for JasadPlus / ARPIS — a multi-tenant school records platform.

Two consoles in one SPA:

- **ARPIS University console** — legacy Access/Excel DB import, registrations, result entry, broadsheets, transcripts, carry-overs, user admin with MFA.
- **ARPIS Secondary portal** — enrolment, score entry -> review -> publish, report cards with email/SMS, attendance, promotion, student/parent portal, a termly fees ledger with payments and balances, plus a built-in rule-based agent engine: report-card remark drafting, a pre-publish results review and an Agent Studio for building your own agents.

Plus public marketing/legal pages and a tenant-approvals console.

## Stack

- React 19, Vite
- **Mantine 8** — component layer (`@mantine/core`, `@mantine/hooks`, `@mantine/notifications`)
- **AG Grid Community** — large administrative data tables (`ag-grid-react`)
- **Motion** — transitions (`motion/react`)
- **Tabler Icons** — the single icon set
- **CSS Modules + CSS variables** — component and theme styling (no Tailwind)
- No router — pages are state machines; navigation lives in `src/App.jsx` (university + public) and `src/secondary/SecondaryApp.jsx` (secondary portal)
- Auth: JWT in localStorage, all requests go through `src/lib/api.js` (`authFetch`)
- API is same-origin (`/api`); in dev, Vite proxies `/api` to `localhost:8010`

## Getting started

```
npm install
npm run dev      # backend expected on :8010
npm run build
npm run lint
```

## Design system

- `src/styles/tokens.css` — colour, spacing, type, radius, elevation and motion
  tokens for light and dark themes
- `src/styles/global.css` — document baseline, ledger/document primitives, print
  rules and AG Grid glue
- `src/theme.js` — Mantine theme (colour ramps, component defaults)
- `src/components/ui.jsx` — shared kit: `PageHeader`, `StatCard`, `Modal`,
  `Button`, `EmptyState`, `Spinner`, `StatusBadge`, `Reveal`, `CountUp`
- `src/components/DataGrid.jsx` — themed AG Grid wrapper for large datasets
- `docs/ui-system.md` — the conventions every page follows

Light mode is the default; the sidebar footer toggles dark mode (persisted by
Mantine in localStorage).

## Layout

- `src/pages` — university console + public pages
- `src/secondary/pages` — secondary portal pages
- `src/lib` — API client (`api.js`) and institution context (`useInstitution.jsx`)
- `src/components` — app shell (`Sidebar.jsx`), shared UI kit and data grid
- `src/styles` — design tokens and global CSS

The backend is a separate repo (FastAPI). In production it serves the built SPA.

## AI agents (secondary) — built in, no external model

ARPIS ships its own deterministic agent engine (`app/secondary/agents`). There
is **no API key, no per-request cost and no model provider**: agents run on the
school's own backend, work offline, and every output is explainable.

- **Agent Studio** — *Administration → AI Agents*. Build an agent from a safe
  catalogue: enrolment integrity, teacher assignment gaps, guardian contacts,
  profile completeness, publication readiness, missing marks, score-entry
  progress, score anomalies, attendance completeness, attendance risk, fee
  collection, fee follow-up, discount audit, performance risk, teacher
  workload, subject failure rates, class summary, portal adoption and remark
  drafts. Each check has configurable thresholds where they make sense.
- **Remark drafting** — *Report Cards → Draft remarks with AI* composes the
  class teacher's and principal's remarks from published results, attendance
  and affective ratings. Existing remarks are left unticked by default.
- **Pre-publish review** — *Report Cards → Publish → Review with AI* returns a
  blocker/warning checklist before you publish.
- **Fee reminders** — after a *Fee follow-up* run, *Prepare fee reminders*
  drafts SMS or email messages for the guardians. When a fee schedule exists the
  message quotes the exact outstanding balance, and any discount or scholarship
  is noted in the email. Every message is editable and unticked messages are not
  sent; sending goes through the existing SMS gateway or email provider and
  every attempt is logged in `fee_reminder_log`.

Agents never write. Findings are advisory; remark drafts are applied through
the normal `PUT /results/remarks` path after an administrator approves them.
Every run (steps, findings, proposals) is recorded per school in
`ai_agent_runs`.

A model-backed brain can be added later behind the same `Brain` interface
without changing any agent definition, skill or screen.

## Fees & Balances (secondary)

*Administration → Fees & Balances* is the school's fee ledger:

- **Fee schedule** — a termly set of fee items per class arm (tuition, books,
  etc.), with a total per student. A schedule can be copied to every other arm
  at the same level.
- **Payments** — record cash, transfer, POS, cheque or waiver payments with a
  date, reference and notes. Each payment gets a receipt number; a payment can
  be deleted and the balance recalculates.
- **Discounts and scholarships** — a per-student credit, fixed in naira or a
  percentage of the gross bill, with a kind (discount, scholarship, waiver,
  other) and a reason. Credits are capped at the gross bill, so a fully waived
  student shows as paid and never owes a negative amount. Several can apply to
  one student.
- **Discount approvals** — a discount above the school's configured threshold
  stays **pending** and does not affect the balance until a *different*
  SchoolAdmin approves it. The **Approvals** tab lists the queue; the creator
  can withdraw their own request, and an approved discount can only be removed
  by another administrator. Thresholds are set in Settings.
- **Balances** — gross bill, discounts, net billed, paid and outstanding are
  computed per student for the term, with the guardian contact and a payment
  history.
- `students.fee_status` is kept in sync with the ledger whenever a schedule,
  payment or discount changes, so the student profile badge agrees with the
  balances.

Money is stored as `numeric(12,2)` and handled as Decimal on the server; the
browser only formats it.

## School identity (secondary)

*Administration → Settings → School identity* edits branding stored in the
school's own database:

- **Logo** — PNG or JPEG, up to 2 MB; upload, replace or remove.
- **School name**, **short name** (report header) and **motto**.

The changes flow to the sidebar, the `/api/institution` profile, report cards,
transcripts and ID cards. They survive redeploys because they live in the
school's Postgres database, not a profile file.

## Repo notes

`dev-tools/` holds one-off dev-time verification scripts and fixtures for the legacy-broadsheet fidelity work (`check_routes.py` belongs to the backend) — not part of the frontend build.
