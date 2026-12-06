# WealthLifecycle

A global, multi-jurisdiction wealth management platform for families and
high-net-worth individuals to track the end-to-end lifecycle of assets,
liabilities, and estate distribution across the US, UK, and India, with
first-class support for NRI / dual-tax-resident cross-border scenarios.

## Stack

- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS, Recharts, lucide-react
- **Backend/DB:** PostgreSQL + Prisma, Postgres Row-Level Security for multi-tenant family isolation
- **Validation:** Zod
- **Data fetching:** TanStack Query (wired up at the API-hook layer, not included in this scaffold)
- **Scheduling:** BullMQ / Celery / `pg_cron` for the daily alert sweep (see `AlertSchedule`)

## Layout

```
prisma/
  schema.prisma          Full data model (deliverable 1)
  sql/rls_policies.sql    Row-Level Security policies + a DB-level trigger that
                          mirrors the 100%-allocation-split rule as defense in depth
src/
  config/jurisdictions/    Modular Country Config Engine (deliverable 2)
    types.ts               Plugin contract every country config implements
    us.ts / uk.ts / in.ts   One plugin per country (account types, residency
                             statuses, tax rules, compliance rules, estate terms)
    index.ts                Registry + country-agnostic resolver API
  lib/                      Core business logic (deliverable 3)
    fx.ts                   Multi-currency conversion (pluggable FxRateProvider)
    mortgage-alerts.ts       LTV, amortization schedule, 180/90/30/7-day alert ladder
    portfolio-aggregator.ts  Cross-border net worth rollup by country / asset class
    beneficiary-allocation.ts  Zod schema + 100%-split validation
    __tests__/               Vitest smoke tests covering all of the above
  components/
    RealEstateMortgageDashboard.tsx  Interactive dashboard (deliverable 4)
  app/                      Minimal Next.js host page for the dashboard demo
```

## 1. Database / Prisma schema

See `prisma/schema.prisma`. Highlights:

- **Country-agnostic core:** `Country`, residency status, and account-category
  codes are plain strings (not Postgres enums), so a new country plugs in via
  the TypeScript config engine without a schema migration. Structural
  concepts that *are* universal (asset class, liability type, allocation
  role, alert type) are proper enums for type safety.
- **Multi-tenancy:** `FamilyGroup` is the tenant boundary; every asset,
  liability, and beneficiary hangs off `familyGroupId`. `prisma/sql/rls_policies.sql`
  enables Postgres RLS so a compromised query can't cross family boundaries,
  gated on a `SET LOCAL app.current_user_id` set by the API layer per request.
- **Full asset lifecycle:** `Asset` → `AssetValuation` (history) →
  `YieldEvent` (dividends/interest/rent) → `TaxLiability` → disposal fields
  on `Asset` itself, plus `AssetOwner` for joint/fractional ownership.
- **Real estate & debt:** `RealEstateDetail` (1:1 with `Asset`) can have one
  or more `Liability` rows (mortgage/HELOC/bridging loan) linked via
  `linkedAssetId`, each with an `AmortizationEntry[]` schedule and
  `AlertSchedule[]` rows for fixed-rate expiry, maturity, and (via
  `RealEstateDetail`) leasehold expiry.
- **Estate planning:** `Beneficiary` (individual/trust/charity/estate) +
  `AssetNomineeAllocation`, which carries an `allocationRole`
  (`NOMINEE | BENEFICIARY | CONTINGENT_BENEFICIARY | LEGAL_HEIR`) so the
  Indian "nominee is a custodian, not an owner" distinction is modeled
  explicitly rather than assumed equivalent to US/UK beneficiary designations.
  100%-split enforcement is layered: Zod at the API boundary
  (`src/lib/beneficiary-allocation.ts`) and a Postgres constraint trigger
  (`rls_policies.sql`) as a second line of defense.

## 2. Modular Country Config Engine

`src/config/jurisdictions/types.ts` defines the `JurisdictionConfig`
contract; `us.ts`, `uk.ts`, `in.ts` each implement it (account categories
like 401(k)/IRA vs. ISA/SIPP vs. NPS/NRE/NRO/FCNR, residency statuses,
simplified tax rules, compliance rules such as FATCA/FBAR, UK remittance
basis, and India's NRO repatriation/LRS limits, and estate terminology).
`index.ts` is a registry (`registerJurisdiction`) with a country-agnostic
resolver API (`getJurisdictionConfig`, `resolveAccountCategory`,
`evaluateCrossBorderCompliance`, ...) — nothing outside the three plugin
files contains country-specific logic. Adding Singapore or the UAE later is
a new `sg.ts` file plus one `registerJurisdiction` call.

`evaluateCrossBorderCompliance(residencyCountry, residencyStatus, assetSitusCountries, aggregateValue)`
is the key cross-border primitive: it evaluates compliance rules from both
the person's residency jurisdiction and every country where they hold
assets, de-duplicates, and returns everything currently triggered (e.g. a
US-citizen NRI with >$1M in Indian NRO holdings gets both `US_FATCA`/`US_FBAR`
and India's `IN_NRO_REPATRIATION_LIMIT` flagged in one call).

## 3. Core business logic

- **`mortgage-alerts.ts`** — `calculateLtvRatio`, `generateAmortizationSchedule`
  / `calculateMonthlyPayment` (standard fixed-payment amortization), and
  `calculateLiabilityAlerts` / `calculateLeaseholdAlerts`, which expand a
  single expiry/maturity/leasehold date into the required 180/90/30/7-day
  alert ladder (`ALERT_LEAD_TIMES_DAYS`), each tagged `UPCOMING` /
  `DUE_SOON` / `OVERDUE` relative to "now".
- **`portfolio-aggregator.ts`** — `aggregatePortfolio` converts every asset
  and liability to a family's base currency as of its own valuation date
  (via a pluggable `FxRateProvider`, so historical FX is respected, not just
  today's spot rate), and returns net worth plus breakdowns by country and
  asset class. Conversion failures are surfaced, never silently zeroed.
- **`beneficiary-allocation.ts`** — Zod schema + `validateAssetAllocations`,
  enforcing that `BENEFICIARY`/`LEGAL_HEIR` rows sum to exactly 100% per
  asset, and `CONTINGENT_BENEFICIARY` rows sum to 100% per fallback tier
  (`priorityOrder`) independently. `NOMINEE` rows are deliberately exempt
  from the 100% rule, reflecting that a nominee is a custodian, not a
  claimant on a fixed share.

Run the test suite: `npm install && npm run test`.

## 4. Interactive UI

`src/components/RealEstateMortgageDashboard.tsx` — a client component
demonstrating a property + its attached mortgage: LTV, equity-vs-debt
donut chart, a live 180/90/30/7-day alert feed (fixed-rate expiry, loan
maturity, leasehold expiry) color-coded by urgency, and an editable
beneficiary-split control (slider + numeric input per beneficiary) with
inline validation against `validateAssetAllocations`. Mounted at `/` via
`src/app/page.tsx` for a runnable demo (`npm run dev`).

## Getting started

```bash
npm install
cp .env.example .env   # set DATABASE_URL
npx prisma migrate dev # apply schema.prisma, then apply prisma/sql/rls_policies.sql
npm run dev
```
