# Shop Franchise Store Management System — demo

A clean, self-contained rebuild of a back-office web app for a multi-store food
franchise. Built for a portfolio: it runs with **mock data only** —
no database, no logins, no passwords, no API keys, no `.env`, and no real
employee names or store sales figures.

## Features

| # | Feature | Route | What it shows |
| - | ------- | ----- | ------------- |
| 1 | HACCP food safety records | `/haccp`, `/haccp/report` | Daily fridge/freezer, rice pH, sushi train and display checks. Critical limits flagged as you type; a breach needs a corrective action. Managers' report with CSV export. |
| 2 | Cash check-out | `/cash`, `/cash/report` | End-of-day till count vs. POS. `actual = counted − float`, `variance = actual + receipts − POS`. One record per day. Owner-only monthly report and till float. |
| 3 | Supplier ordering | `/orders`, `/orders/queue` | Store order picker over a shared catalogue with delivery days and cutoffs; head-office queue grouped by store and supplier; "Order" builds the supplier email (nothing is sent). |
| 4 | Staff rostering & onboarding | `/roster`, `/roster/kitchen`, `/roster/foh`, `/roster/onboarding`, `/hire/[token]` | Weekly Kitchen and FOH grids with hours, day totals and contract checks; one person across several stores with double-booking blocked; one-time new-hire form link that puts the hire on the roster. |
| 5 | Role-based access | `/access` | Owner, kitchen manager, FOH manager and staff. Permission matrix generated from the policy file. |

The homepage (`/`) links to all five.

## Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and use **Viewing as** in the header to switch roles.

Other scripts: `npm run build`, `npm start`, `npm run lint`, `npm run typecheck`.

## Deploy to Vercel

No configuration or environment variables are needed.

1. Push this folder to a GitHub repository.
2. In Vercel, **Add New → Project**, import the repository, keep the detected
   Next.js defaults, and deploy.

Or from this folder with the Vercel CLI: `npx vercel` (preview) and
`npx vercel --prod`.

## How it works

- **Look and feel** — follows the production app: narrow phone-first pages
  for staff forms, wide report pages for head office, white cards on slate,
  green/amber status pills, a ← back button on every page instead of a global
  nav, and a spreadsheet-style roster with a whole-week Edit mode. The only
  demo addition is the thin "Viewing as" strip at the top.

- **Roles** — `src/lib/access.ts` is the whole policy: each persona's
  permissions and store scope. Every page's server component reads the chosen
  role (a plain cookie set by a server action, standing in for a signed
  session) and renders a "not available" panel instead of the feature when the
  role lacks access, so a hidden link is also a blocked URL. Inside pages,
  owner-only parts (cash history, till float, office queue, legal names, a
  hire's tax and bank details) are left out for other roles.
- **Mock data** — `src/lib/*.ts` seed each feature from today's date with a
  seeded random generator, so figures look current and are identical between
  the server render and the browser. `src/components/demo-data.ts` keeps the
  data in `localStorage`; **Reset demo data** in the footer reseeds it.
- **Dates** — all "today" logic runs in `Australia/Melbourne` time
  (`src/lib/dates.ts`), whatever timezone the server is in.

```
src/
  app/            routes (server components that gate by role)
  features/       one folder per feature (client UI)
  components/     header, role switcher, data store, UI primitives
  lib/            domain rules, policy and seed data
```

## Notes

- Store names, people, suppliers, products and every dollar figure are
  invented. The onboarding form warns not to enter real details and offers
  sample data; whatever is typed stays in the browser.
- Food-safety limits (fridge ≤ 5 °C, freezer ≤ −15 °C, sushi rice pH ≤ 4.6,
  display ≤ 5 °C) are demo values, not food-safety advice.
- The real system exports Excel, sends email and stores photos; the demo
  replaces those with CSV downloads and an email preview.
