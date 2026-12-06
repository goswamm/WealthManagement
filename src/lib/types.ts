/**
 * Lightweight domain types mirroring the Prisma models, used by the business
 * logic in src/lib and by UI components. Kept independent of `@prisma/client`
 * so this logic is testable without a generated client / live database, and
 * so UI code doesn't leak `Decimal` instances - money is plain `number` here.
 * (Production code exchanging these across a network boundary should still
 * validate with the Zod schemas in beneficiary-allocation.ts and friends.)
 */

export type InterestRateType = "FIXED" | "VARIABLE" | "TRACKER" | "HYBRID";
export type LiabilityType = "MORTGAGE" | "HELOC" | "BRIDGING_LOAN" | "PERSONAL_LOAN" | "OTHER";
export type LiabilityStatus = "ACTIVE" | "PAID_OFF" | "DEFAULTED" | "REFINANCED";

export interface LiabilitySummary {
  id: string;
  linkedAssetId?: string | null;
  liabilityType: LiabilityType;
  lenderName: string;
  currencyCode: string;
  principalAmount: number;
  outstandingBalance: number;
  interestRateType: InterestRateType;
  interestRatePercent: number;
  fixedRateExpiryDate?: string | null; // ISO date
  rateResetDate?: string | null;
  tenureMonths: number;
  originationDate: string;
  maturityDate: string;
  monthlyPayment: number;
  status: LiabilityStatus;
}

export interface RealEstateSummary {
  id: string;
  assetId: string;
  addressLine1: string;
  city: string;
  countryCode: string;
  currentValue: number;
  currencyCode: string;
  isLeasehold: boolean;
  leaseholdExpiryDate?: string | null;
  rentalIncomeMonthly?: number | null;
}

export type AlertType =
  | "FIXED_RATE_EXPIRY"
  | "TEASER_RATE_CLIFF"
  | "LOAN_MATURITY"
  | "LEASEHOLD_EXPIRY"
  | "CUSTOM";

export interface GeneratedAlert {
  alertType: AlertType;
  liabilityId?: string;
  realEstateDetailId?: string;
  triggerDate: string; // ISO date the underlying event occurs
  leadTimeDays: number;
  scheduledFireDate: string; // ISO date = triggerDate - leadTimeDays
  daysUntilFire: number; // relative to "now" passed into the calculator, can be negative (overdue)
  urgency: "UPCOMING" | "DUE_SOON" | "OVERDUE";
}

export interface AmortizationEntry {
  paymentNumber: number;
  paymentDate: string;
  principalPortion: number;
  interestPortion: number;
  remainingBalance: number;
}

export type AssetClass =
  | "CASH"
  | "FIXED_DEPOSIT"
  | "EQUITY"
  | "MUTUAL_FUND"
  | "BOND"
  | "REAL_ESTATE"
  | "RETIREMENT_ACCOUNT"
  | "GOLD_SGB"
  | "PRIVATE_BUSINESS"
  | "INSURANCE"
  | "CRYPTO"
  | "OTHER";

export interface PortfolioAssetInput {
  id: string;
  countryCode: string;
  assetClass: AssetClass;
  currencyCode: string;
  currentValue: number;
  currentValueDate: string; // ISO date
}

export interface PortfolioLiabilityInput {
  id: string;
  currencyCode: string;
  outstandingBalance: number;
  asOfDate: string;
}
