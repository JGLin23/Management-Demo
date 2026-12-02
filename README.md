# Shop Management System — demo

[![CI](https://github.com/JGLin23/Management-Demo/actions/workflows/ci.yml/badge.svg)](https://github.com/JGLin23/Management-Demo/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live-demo-brightgreen)](https://management-demo-opal.vercel.app)

A back-office web app for a multi-store food business: HACCP food-safety records, cash
check-out, supplier ordering, rostering and new-hire onboarding, and role-based access.
This is a self-contained rebuild of a production system — same screens, same rules, with
the database, logins and email replaced by mock data in the browser.

**Live demo: <https://management-demo-opal.vercel.app>**

![HACCP records: the store's screen on the left, head office's on the right](docs/haccp.png)

## The idea: every screen exists twice

The people who use this system sit on two sides of it. A store manager fills in a fridge
temperature; head office reads the record book. The demo puts both on one page — the
store's screen on the left, head office's on the right, both reading the same data — so
you can type something on one side and watch the other side update. The right side only
offers what that role is allowed to do, which makes the permission model visible instead
of something you have to take on trust.

Each side is a CSS container, so the screens inside lay themselves out by the panel's
width rather than the window's — a phone-sized panel on a desktop screen still gets the
phone layout. On a screen too narrow for both, the pair scrolls sideways.

## Features

| # | Feature | Route | Store side (left) | Head office side (right) |
| - | ------- | ----- | ----------------- | ------------------------ |
| 1 | HACCP food safety records | `/haccp` | Staff fill in fridge/freezer, rice pH, sushi train and display checks. Limits flagged as you type; a breach needs a corrective action. | Record-book report by day, readings and corrective actions, CSV export. |
| 2 | Cash check-out | `/cash` | Staff count the till: `actual = counted − float`, `variance = actual + receipts − POS`. One record per day. | Monthly report with variance, till float setting, CSV export. |
| 3 | Supplier ordering | `/orders` | Kitchen manager orders from a shared catalogue with delivery days and cutoffs, plus a free-text note. | Queue of store orders by day → per-store review grouped by supplier: edit lines, order by email or mark as ordered (nothing is sent). |
| 4 | Rostering & onboarding | `/roster`, `/hire/[token]` | Pick kitchen manager, FOH manager or staff: edit your own section's week, view the other; FOH manager sends one-time new-hire form links and sees status only. | Both rosters with legal names; submitted forms with tax, super and bank details. |
| 5 | Role-based access | `/access` | — | Permission matrix for owner, kitchen manager, FOH manager and staff. |

The homepage (`/`) links to all five.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Vitest.
No database, no auth provider, no API keys, no environment variables: state lives in
`localStorage` and is seeded per day.

## Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

| Script | What it does |
| ------ | ------------ |
| `npm run dev` | Dev server |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Production build |

## Tests

`npm test` runs 96 tests over the parts that carry a rule worth getting right:

| File | What it pins down |
| --- | --- |
| `src/lib/cash.test.ts` | Variance sign convention, the ±$5 tolerance, receipts, cent rounding |
| `src/lib/haccp.test.ts` | The critical limits (5 °C, −15 °C, pH 4.6), breach detection, check and day completion states |
| `src/lib/roster.test.ts` | Shift length around breaks, the "what people actually type" time parser (9, 930, 5pm, 5:30pm), contract hours |
| `src/lib/onboarding.test.ts` | Step-by-step validation, TFN/BSB/account shapes, masking, invite expiry |
| `src/lib/orders.test.ts` | Each/carton pricing, delivery-day and cutoff arithmetic, what still needs action |
| `src/lib/dates.test.ts` | Melbourne-time "today", DST, week arithmetic |
| `src/lib/access.test.ts` | The permission matrix: what each role may and may not do |
| `src/lib/csv.test.ts` | Quoting and escaping in the CSV export |

CI runs lint, typecheck, tests and a production build on every push and pull request.

## Engineering notes

A few decisions that weren't obvious:

- **"Today" is a Melbourne date, everywhere.** Dates travel as `YYYY-MM-DD` strings and
  arithmetic happens in UTC on those strings (`src/lib/dates.ts`), so the server render and
  the browser always agree on which day it is, and no timezone can shift a day across.
- **Seeded data must render identically twice.** The mock data is generated from a seeded
  PRNG keyed by store and date, not `Math.random()`, so the server render and the hydration
  pass produce the same numbers instead of a mismatch warning.
- **The policy is one file.** `src/lib/access.ts` is the whole answer to "who can do what";
  every screen asks it rather than checking roles inline. In production the same rules are
  enforced on the server against a signed session — the demo has no logins, so the client
  is the only enforcement point and the README says so.
- **Money is rounded at the boundary.** `actual`, `variance` and line totals go through a
  single `round2`, because float drift in a variance column reads as a bug to an accountant.
- **A breach is only savable with a corrective action**, and the check for it lives with the
  limit definitions, not in the form component.

## What's real and what's mocked

Real: the screens and flows, the business rules above, the role policy, the CSV format.

Mocked: the database (`localStorage`), logins (a "persona" stands in for a session), email
(an email preview instead of a send), Excel export (CSV instead), photo storage.

Every store, person, supplier, product and dollar figure is invented. The onboarding form
warns against real details and offers sample data; whatever is typed stays in the browser.

## Built with AI assistance

This was built with Claude (Anthropic's coding assistant) in the loop. I decided what to
build, the data model, the business rules and the role policy; Claude helped write and
refactor code; I reviewed every change and ran the app, the tests and the build before
committing. Saying so is more useful to a reader than leaving them to guess from the
commit trailers.

## Deploy

No configuration or environment variables are needed.

1. Push this folder to a GitHub repository.
2. In Vercel, **Add New → Project**, import the repository, keep the detected Next.js
   defaults, deploy.

Or from this folder: `npx vercel` (preview) and `npx vercel --prod`.

## Layout

```
src/
  app/            routes (thin pages)
  features/       one folder per feature: screens and the split page
  components/     split view, page shell, data store, UI primitives
  lib/            domain rules, policy, seed data, unit tests
```
