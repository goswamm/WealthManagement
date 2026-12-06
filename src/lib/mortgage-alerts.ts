import type { AlertType, AmortizationEntry, GeneratedAlert, LiabilitySummary, RealEstateSummary } from "./types";

/** Standard alert lead times, in days, applied to every tracked deal-expiry event. */
export const ALERT_LEAD_TIMES_DAYS = [180, 90, 30, 7] as const;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
}

function classifyUrgency(daysUntilFire: number): GeneratedAlert["urgency"] {
  if (daysUntilFire < 0) return "OVERDUE";
  if (daysUntilFire <= 7) return "DUE_SOON";
  return "UPCOMING";
}

function buildAlertSeries(
  triggerDateIso: string,
  alertType: AlertType,
  now: Date,
  ids: { liabilityId?: string; realEstateDetailId?: string }
): GeneratedAlert[] {
  const triggerDate = new Date(`${triggerDateIso}T00:00:00Z`);

  return ALERT_LEAD_TIMES_DAYS.map((leadTimeDays) => {
    const scheduledFireDate = new Date(triggerDate.getTime() - leadTimeDays * MS_PER_DAY);
    const daysUntilFire = daysBetween(now, scheduledFireDate);
    return {
      alertType,
      triggerDate: triggerDateIso,
      leadTimeDays,
      scheduledFireDate: toIsoDate(scheduledFireDate),
      daysUntilFire,
      urgency: classifyUrgency(daysUntilFire),
      ...ids
    };
  });
}

/**
 * Generate the full 180/90/30/7-day alert ladder for a single mortgage/HELOC/
 * bridging loan: fixed-rate (or teaser) expiry, and final maturity payoff.
 * A liability without a `fixedRateExpiryDate` (e.g. already on a variable
 * rate with no scheduled reset) only generates maturity alerts.
 */
export function calculateLiabilityAlerts(liability: LiabilitySummary, now: Date = new Date()): GeneratedAlert[] {
  const alerts: GeneratedAlert[] = [];

  if (liability.fixedRateExpiryDate) {
    const alertType: AlertType =
      liability.interestRateType === "FIXED" ? "FIXED_RATE_EXPIRY" : "TEASER_RATE_CLIFF";
    alerts.push(
      ...buildAlertSeries(liability.fixedRateExpiryDate, alertType, now, { liabilityId: liability.id })
    );
  }

  if (liability.status === "ACTIVE") {
    alerts.push(
      ...buildAlertSeries(liability.maturityDate, "LOAN_MATURITY", now, { liabilityId: liability.id })
    );
  }

  return alerts;
}

/** Generate the leasehold-expiry alert ladder for a UK-style leasehold property. */
export function calculateLeaseholdAlerts(property: RealEstateSummary, now: Date = new Date()): GeneratedAlert[] {
  if (!property.isLeasehold || !property.leaseholdExpiryDate) return [];
  return buildAlertSeries(property.leaseholdExpiryDate, "LEASEHOLD_EXPIRY", now, {
    realEstateDetailId: property.id
  });
}

/**
 * Loan-to-value ratio as a percentage: outstandingBalance / propertyValue * 100.
 * Both figures must already be in the same currency (convert via `convertAmount`
 * from fx.ts first if a property's debt and valuation are denominated differently).
 */
export function calculateLtvRatio(outstandingBalance: number, propertyValue: number): number {
  if (propertyValue <= 0) throw new Error("propertyValue must be positive to compute LTV");
  return Math.round((outstandingBalance / propertyValue) * 10000) / 100;
}

/**
 * Standard amortizing loan schedule (constant monthly payment, monthly
 * compounding), used both to derive `monthlyPayment` for new loans and to
 * project the remaining `AmortizationEntry[]` for an existing one.
 */
export function generateAmortizationSchedule(params: {
  principal: number;
  annualRatePercent: number;
  tenureMonths: number;
  startDate: Date;
}): AmortizationEntry[] {
  const { principal, annualRatePercent, tenureMonths, startDate } = params;
  if (principal <= 0) throw new Error("principal must be positive");
  if (tenureMonths <= 0) throw new Error("tenureMonths must be positive");

  const monthlyRate = annualRatePercent / 100 / 12;
  const monthlyPayment = calculateMonthlyPayment(principal, annualRatePercent, tenureMonths);

  const schedule: AmortizationEntry[] = [];
  let remainingBalance = principal;

  for (let paymentNumber = 1; paymentNumber <= tenureMonths; paymentNumber++) {
    const interestPortion = round2(remainingBalance * monthlyRate);
    const isLastPayment = paymentNumber === tenureMonths;
    const principalPortion = isLastPayment
      ? round2(remainingBalance)
      : round2(monthlyPayment - interestPortion);

    remainingBalance = round2(remainingBalance - principalPortion);

    const paymentDate = new Date(startDate);
    paymentDate.setUTCMonth(paymentDate.getUTCMonth() + paymentNumber);

    schedule.push({
      paymentNumber,
      paymentDate: toIsoDate(paymentDate),
      principalPortion,
      interestPortion,
      remainingBalance: Math.max(remainingBalance, 0)
    });
  }

  return schedule;
}

/** Standard fixed-payment formula: M = P * r(1+r)^n / ((1+r)^n - 1). Falls back to P/n at 0% interest. */
export function calculateMonthlyPayment(
  principal: number,
  annualRatePercent: number,
  tenureMonths: number
): number {
  const monthlyRate = annualRatePercent / 100 / 12;
  if (monthlyRate === 0) return round2(principal / tenureMonths);

  const factor = Math.pow(1 + monthlyRate, tenureMonths);
  return round2((principal * monthlyRate * factor) / (factor - 1));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
