/**
 * Jurisdiction Config Engine - shared types.
 *
 * Every country plugs into the platform by exporting a single `JurisdictionConfig`.
 * Nothing in `src/lib` or `src/components` hardcodes country logic - it all reads
 * through this contract, resolved at runtime via the registry in `index.ts`.
 */

export type AssetClassCode =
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

export type ComplianceSeverity = "INFO" | "WARNING" | "CRITICAL";

/** A single account "wrapper" type available in a jurisdiction, e.g. ISA, 401(k), NPS. */
export interface AccountCategoryConfig {
  /** Globally unique code, conventionally `${countryCode}_${SHORT_NAME}`, e.g. "US_401K". */
  code: string;
  label: string;
  assetClass: AssetClassCode;
  isRetirementWrapper: boolean;
  isTaxFreeGrowth: boolean;
  isTaxFreeWithdrawal: boolean;
  /** Annual contribution limit in the account's native currency, if capped. */
  annualContributionLimit?: number;
  notes?: string;
}

/** A residency / tax-status label a user's JurisdictionProfile can carry for this country. */
export interface ResidencyStatusConfig {
  code: string;
  label: string;
  description: string;
  /** Compliance rule codes (below) that are always relevant to holders of this status. */
  impliedComplianceRuleCodes: string[];
}

/** Simplified tax treatment reference for an asset class in this jurisdiction. */
export interface TaxRuleConfig {
  assetClass: AssetClassCode;
  shortTermRatePercent?: number;
  longTermRatePercent?: number;
  longTermHoldingPeriodMonths?: number;
  incomeTaxWithholdingPercent?: number;
  notes?: string;
}

export interface ComplianceContext {
  /** Total value, in the rule's `thresholdCurrencyCode`, of the assets/accounts being evaluated. */
  aggregateValue?: number;
  /** ISO country codes of where the assets are held/situated. */
  assetCountryCodes?: string[];
  /** Any additional facts a specific rule's evaluator wants to read. */
  [key: string]: unknown;
}

/** A cross-border / regulatory reporting obligation, e.g. FATCA, FBAR, remittance basis. */
export interface ComplianceRule {
  code: string;
  label: string;
  description: string;
  severity: ComplianceSeverity;
  thresholdCurrencyCode?: string;
  thresholdAmount?: number;
  /** Returns true if this rule is currently triggered for the given context. */
  evaluate: (context: ComplianceContext) => boolean;
}

/**
 * How this country's law distinguishes a "Nominee" (temporary custodian, not
 * beneficial owner - notably under Indian succession law) from a true
 * "Beneficiary / Legal Heir" (beneficial ownership passes directly). The UI
 * and validation layer use this to label AllocationRole options correctly
 * per jurisdiction rather than assuming one global meaning.
 */
export interface EstateTerminologyConfig {
  nomineeIsBeneficialOwner: boolean;
  nomineeLabel: string;
  beneficiaryLabel: string;
  explanation: string;
}

export interface JurisdictionConfig {
  countryCode: string; // ISO 3166-1 alpha-2
  countryName: string;
  defaultCurrencyCode: string; // ISO 4217
  accountCategories: AccountCategoryConfig[];
  residencyStatuses: ResidencyStatusConfig[];
  taxRules: TaxRuleConfig[];
  complianceRules: ComplianceRule[];
  estateTerminology: EstateTerminologyConfig;
}
