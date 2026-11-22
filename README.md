# Shop Management System — demo

**Live demo:** https://management-demo-opal.vercel.app

A clean, self-contained rebuild of a back-office web app for a multi-store food
business. Built for a portfolio: it runs with **mock data only** —
no database, no logins, no passwords, no API keys, no `.env`, and no real
employee names or store sales figures.

Every feature page is split in two: **the store's screen on the left, head
office's on the right**, both reading the same data — enter something on the
left and the right updates straight away. Both sides are always visible
together; on a screen too narrow for both, the pair scrolls sideways. Each
panel is a CSS container, so the screens inside lay themselves out by the
panel's width rather than the window's.

## Features

| # | Feature | Route | Store side (left) | Head office side (right) |
| - | ------- | ----- | ----------------- | ------------------------ |
| 1 | HACCP food safety records | `/haccp` | Staff fill in fridge/freezer, rice pH, sushi train and display checks. Limits flagged as you type; a breach needs a corrective action. | Record-book report by day, readings and corrective actions, CSV export. |
| 2 | Cash check-out | `/cash` | Staff count the till: `actual = counted − float`, `variance = actual + receipts − POS`. One record per day. | Monthly report with variance, till float setting, CSV export. |
| 3 | Supplier ordering | `/orders` | Kitchen manager orders from a shared catalogue with delivery days and cutoffs, plus a free-text note. | Queue of store orders by day → per-store review grouped by supplier: edit lines, order by email or mark as ordered (nothing is sent). |
| 4 | Rostering & onboarding | `/roster`, `/hire/[token]` | Pick kitchen manager, FOH manager or staff: edit your own section's week, view the other; FOH manager sends one-time new-hire form links and sees status only. | Both rosters with legal names; submitted forms with tax, super and bank details. |
| 5 | Role-based access | `/access` | — | Permission matrix for owner, kitchen manager, FOH manager and staff. |

The homepage (`/`) links to all five.

## Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Other scripts: `npm run build`, `npm start`, `npm run lint`, `npm run typecheck`.

## Deploy to Vercel

No configuration or environment variables are needed.

1. Push this folder to a GitHub repository.
2. In Vercel, **Add New → Project**, import the repository, keep the detected
   Next.js defaults, and deploy.

Or from this folder with the Vercel CLI: `npx vercel` (preview) and
`npx vercel --prod`.

## How it works

- **Look and feel** — follows the production app: white cards on slate,
  green/amber status pills, a ← back button instead of a global nav, separate
  queue and review screens for orders, and a spreadsheet-style roster with a
  whole-week Edit mode.
- **Split pages** — `src/components/split-view.tsx` renders one feature twice,
  each side inside its own role (`PersonaProvider`), so the same screens show
  different controls for a store role and for head office.
- **Roles** — `src/lib/access.ts` is the whole policy: each persona's
  permissions and store scope. Owner-only parts (cash history, till float,
  sending orders, legal names, a hire's tax and bank details) are left out for
  other roles. The production system also checks every page and save on the
  server against a signed session; the demo has no logins.
- **Mock data** — `src/lib/*.ts` seed each feature from today's date with a
  seeded random generator, so figures look current and are identical between
  the server render and the browser. `src/components/demo-data.ts` keeps the
  data in `localStorage`; **Reset demo data** in the footer reseeds it.
- **Dates** — all "today" logic runs in `Australia/Melbourne` time
  (`src/lib/dates.ts`), whatever timezone the server is in.

```
src/
  app/            routes (thin pages)
  features/       one folder per feature: screens and the split page
  components/     split view, page shell, data store, UI primitives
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
