"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Home,
  Landmark,
  PlusCircle,
  Trash2
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import {
  ALERT_LEAD_TIMES_DAYS,
  calculateLeaseholdAlerts,
  calculateLiabilityAlerts,
  calculateLtvRatio
} from "@/lib/mortgage-alerts";
import type { GeneratedAlert, LiabilitySummary, RealEstateSummary } from "@/lib/types";
import {
  validateAssetAllocations,
  type Allocation,
  type AllocationRole
} from "@/lib/beneficiary-allocation";

// ---------------------------------------------------------------------------
// Demo data. In the real app this comes from TanStack Query hooks reading
// /api/assets, /api/liabilities, /api/beneficiaries (Prisma-backed).
// ---------------------------------------------------------------------------

const PROPERTY: RealEstateSummary = {
  id: "re_1",
  assetId: "asset_re_1",
  addressLine1: "14 Maple Court",
  city: "London",
  countryCode: "GB",
  currentValue: 685000,
  currencyCode: "GBP",
  isLeasehold: true,
  leaseholdExpiryDate: "2027-11-30",
  rentalIncomeMonthly: null
};

const MORTGAGE: LiabilitySummary = {
  id: "liab_1",
  linkedAssetId: "asset_re_1",
  liabilityType: "MORTGAGE",
  lenderName: "Halifax",
  currencyCode: "GBP",
  principalAmount: 420000,
  outstandingBalance: 371500,
  interestRateType: "FIXED",
  interestRatePercent: 4.29,
  fixedRateExpiryDate: "2026-12-15",
  rateResetDate: null,
  tenureMonths: 300,
  originationDate: "2021-12-15",
  maturityDate: "2046-12-15",
  monthlyPayment: 2340.12,
  status: "ACTIVE"
};

const BENEFICIARIES = [
  { id: "ben_1", fullName: "Aditi Shah (Spouse)" },
  { id: "ben_2", fullName: "Rohan Shah (Son)" },
  { id: "ben_3", fullName: "Priya Shah (Daughter)" }
];

const INITIAL_ALLOCATIONS: Allocation[] = [
  { assetId: "asset_re_1", beneficiaryId: "ben_1", allocationRole: "BENEFICIARY", allocationPercent: 60, priorityOrder: 0 },
  { assetId: "asset_re_1", beneficiaryId: "ben_2", allocationRole: "BENEFICIARY", allocationPercent: 25, priorityOrder: 0 },
  { assetId: "asset_re_1", beneficiaryId: "ben_3", allocationRole: "BENEFICIARY", allocationPercent: 10, priorityOrder: 0 }
];

// ---------------------------------------------------------------------------

const URGENCY_STYLES: Record<GeneratedAlert["urgency"], string> = {
  OVERDUE: "bg-red-100 text-red-700 border-red-300",
  DUE_SOON: "bg-amber-100 text-amber-700 border-amber-300",
  UPCOMING: "bg-slate-100 text-slate-600 border-slate-300"
};

const ALERT_LABEL: Record<string, string> = {
  FIXED_RATE_EXPIRY: "Fixed-rate expiry",
  TEASER_RATE_CLIFF: "Teaser-rate cliff",
  LOAN_MATURITY: "Loan maturity",
  LEASEHOLD_EXPIRY: "Leasehold expiry"
};

function formatCurrency(value: number, currencyCode: string): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: currencyCode }).format(value);
}

function nearestAlert(alerts: GeneratedAlert[]): GeneratedAlert | undefined {
  return [...alerts].sort((a, b) => a.daysUntilFire - b.daysUntilFire)[0];
}

export default function RealEstateMortgageDashboard() {
  const [allocations, setAllocations] = useState<Allocation[]>(INITIAL_ALLOCATIONS);

  const ltv = calculateLtvRatio(MORTGAGE.outstandingBalance, PROPERTY.currentValue);
  const equity = PROPERTY.currentValue - MORTGAGE.outstandingBalance;

  const mortgageAlerts = useMemo(() => calculateLiabilityAlerts(MORTGAGE, new Date("2026-12-06")), []);
  const leaseholdAlerts = useMemo(() => calculateLeaseholdAlerts(PROPERTY, new Date("2026-12-06")), []);
  const allAlerts = [...mortgageAlerts, ...leaseholdAlerts].filter(
    (a) => a.leadTimeDays === Math.min(...ALERT_LEAD_TIMES_DAYS) || a.urgency !== "UPCOMING"
  );
  const headlineAlert = nearestAlert([...mortgageAlerts, ...leaseholdAlerts]);

  const validationIssues = validateAssetAllocations(allocations);
  const totalAllocated = allocations
    .filter((a) => a.allocationRole === "BENEFICIARY")
    .reduce((acc, a) => acc + a.allocationPercent, 0);

  function updatePercent(beneficiaryId: string, role: AllocationRole, percent: number) {
    setAllocations((prev) =>
      prev.map((a) =>
        a.beneficiaryId === beneficiaryId && a.allocationRole === role
          ? { ...a, allocationPercent: Math.max(0, Math.min(100, percent)) }
          : a
      )
    );
  }

  function removeAllocation(beneficiaryId: string, role: AllocationRole) {
    setAllocations((prev) => prev.filter((a) => !(a.beneficiaryId === beneficiaryId && a.allocationRole === role)));
  }

  function addAllocation() {
    const unassigned = BENEFICIARIES.find(
      (b) => !allocations.some((a) => a.beneficiaryId === b.id && a.allocationRole === "BENEFICIARY")
    );
    if (!unassigned) return;
    setAllocations((prev) => [
      ...prev,
      { assetId: PROPERTY.assetId, beneficiaryId: unassigned.id, allocationRole: "BENEFICIARY", allocationPercent: 0, priorityOrder: 0 }
    ]);
  }

  const pieData = [
    { name: "Equity", value: Math.max(equity, 0) },
    { name: "Outstanding debt", value: MORTGAGE.outstandingBalance }
  ];
  const PIE_COLORS = ["#16a34a", "#dc2626"];

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      {/* Header / property card */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-md bg-slate-100 p-2">
              <Home className="h-6 w-6 text-slate-700" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{PROPERTY.addressLine1}</h2>
              <p className="text-sm text-slate-500">
                {PROPERTY.city}, {PROPERTY.countryCode} &middot; Leasehold
                {PROPERTY.leaseholdExpiryDate ? ` expiring ${PROPERTY.leaseholdExpiryDate}` : ""}
              </p>
            </div>
          </div>

          {headlineAlert && (
            <div
              className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${URGENCY_STYLES[headlineAlert.urgency]}`}
            >
              {headlineAlert.urgency === "OVERDUE" ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              {ALERT_LABEL[headlineAlert.alertType]} in {headlineAlert.daysUntilFire}d
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Current value" value={formatCurrency(PROPERTY.currentValue, PROPERTY.currencyCode)} />
          <Stat label="Outstanding balance" value={formatCurrency(MORTGAGE.outstandingBalance, MORTGAGE.currencyCode)} />
          <Stat label="Equity" value={formatCurrency(equity, PROPERTY.currencyCode)} />
          <Stat label="LTV ratio" value={`${ltv}%`} accent={ltv > 80 ? "text-amber-600" : "text-slate-900"} />
        </div>
      </div>

      {/* Mortgage detail + LTV chart */}
      <div className="grid gap-6 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:col-span-2">
          <div className="mb-3 flex items-center gap-2">
            <Landmark className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">{MORTGAGE.lenderName} - Fixed Mortgage</h3>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
            <Field label="Rate" value={`${MORTGAGE.interestRatePercent}% (${MORTGAGE.interestRateType.toLowerCase()})`} />
            <Field label="Monthly payment" value={formatCurrency(MORTGAGE.monthlyPayment, MORTGAGE.currencyCode)} />
            <Field label="Fixed-rate expiry" value={MORTGAGE.fixedRateExpiryDate ?? "-"} />
            <Field label="Final maturity" value={MORTGAGE.maturityDate} />
            <Field label="Tenure" value={`${MORTGAGE.tenureMonths} months`} />
            <Field label="Status" value={MORTGAGE.status} />
          </dl>

          <div className="mt-5 space-y-2">
            <h4 className="text-xs font-medium uppercase tracking-wide text-slate-500">Upcoming alerts</h4>
            <ul className="space-y-1.5">
              {allAlerts.map((alert, i) => (
                <li
                  key={`${alert.alertType}-${alert.leadTimeDays}-${i}`}
                  className={`flex items-center justify-between rounded-md border px-3 py-1.5 text-xs ${URGENCY_STYLES[alert.urgency]}`}
                >
                  <span>
                    {ALERT_LABEL[alert.alertType]} &middot; T-{alert.leadTimeDays}d reminder
                  </span>
                  <span className="font-medium">
                    {alert.daysUntilFire >= 0 ? `fires in ${alert.daysUntilFire}d` : `overdue by ${-alert.daysUntilFire}d`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Equity vs. debt</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" innerRadius={45} outerRadius={70} paddingAngle={2}>
                  {pieData.map((entry, index) => (
                    <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatCurrency(v, PROPERTY.currencyCode)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Beneficiary split controls */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Beneficiary allocation</h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              totalAllocated === 100 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
            }`}
          >
            {totalAllocated}% allocated
          </span>
        </div>

        <div className="space-y-2">
          {allocations
            .filter((a) => a.allocationRole === "BENEFICIARY")
            .map((allocation) => {
              const beneficiary = BENEFICIARIES.find((b) => b.id === allocation.beneficiaryId);
              return (
                <div key={allocation.beneficiaryId} className="flex items-center gap-3">
                  <span className="w-48 truncate text-sm text-slate-700">{beneficiary?.fullName}</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={allocation.allocationPercent}
                    onChange={(e) => updatePercent(allocation.beneficiaryId, "BENEFICIARY", Number(e.target.value))}
                    className="flex-1 accent-slate-700"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={allocation.allocationPercent}
                    onChange={(e) => updatePercent(allocation.beneficiaryId, "BENEFICIARY", Number(e.target.value))}
                    className="w-16 rounded-md border border-slate-300 px-2 py-1 text-right text-sm"
                  />
                  <span className="text-sm text-slate-500">%</span>
                  <button
                    onClick={() => removeAllocation(allocation.beneficiaryId, "BENEFICIARY")}
                    className="text-slate-400 hover:text-red-500"
                    aria-label={`Remove ${beneficiary?.fullName}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}

          <button
            onClick={addAllocation}
            className="mt-2 flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
          >
            <PlusCircle className="h-4 w-4" />
            Add beneficiary
          </button>
        </div>

        {validationIssues.length > 0 && (
          <div className="mt-4 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div>
              {validationIssues.map((issue, i) => (
                <p key={i}>{issue.message}</p>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-base font-semibold ${accent ?? "text-slate-900"}`}>{value}</p>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-800">{value}</dd>
    </div>
  );
}
