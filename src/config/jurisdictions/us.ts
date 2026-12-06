import type { JurisdictionConfig } from "./types";

export const US_CONFIG: JurisdictionConfig = {
  countryCode: "US",
  countryName: "United States",
  defaultCurrencyCode: "USD",

  accountCategories: [
    {
      code: "US_401K",
      label: "401(k)",
      assetClass: "RETIREMENT_ACCOUNT",
      isRetirementWrapper: true,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: false,
      annualContributionLimit: 23000,
      notes: "Tax-deferred; withdrawals taxed as ordinary income. RMDs apply."
    },
    {
      code: "US_TRADITIONAL_IRA",
      label: "Traditional IRA",
      assetClass: "RETIREMENT_ACCOUNT",
      isRetirementWrapper: true,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: false,
      annualContributionLimit: 7000
    },
    {
      code: "US_ROTH_IRA",
      label: "Roth IRA",
      assetClass: "RETIREMENT_ACCOUNT",
      isRetirementWrapper: true,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: true,
      annualContributionLimit: 7000
    },
    {
      code: "US_HSA",
      label: "Health Savings Account",
      assetClass: "CASH",
      isRetirementWrapper: false,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: true,
      annualContributionLimit: 4150,
      notes: "Tax-free if used for qualified medical expenses."
    },
    {
      code: "US_529",
      label: "529 Education Savings Plan",
      assetClass: "MUTUAL_FUND",
      isRetirementWrapper: false,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: true
    },
    {
      code: "US_TAXABLE_BROKERAGE",
      label: "Taxable Brokerage Account",
      assetClass: "EQUITY",
      isRetirementWrapper: false,
      isTaxFreeGrowth: false,
      isTaxFreeWithdrawal: false
    }
  ],

  residencyStatuses: [
    {
      code: "US_CITIZEN",
      label: "US Citizen",
      description: "Taxed on worldwide income regardless of physical residence.",
      impliedComplianceRuleCodes: ["US_FATCA", "US_FBAR"]
    },
    {
      code: "US_RESIDENT_ALIEN",
      label: "US Resident Alien (Green Card / Substantial Presence)",
      description: "Taxed on worldwide income while resident.",
      impliedComplianceRuleCodes: ["US_FATCA", "US_FBAR"]
    },
    {
      code: "US_NON_RESIDENT_ALIEN",
      label: "US Non-Resident Alien",
      description: "Generally taxed only on US-source income and effectively connected income.",
      impliedComplianceRuleCodes: []
    }
  ],

  taxRules: [
    {
      assetClass: "EQUITY",
      shortTermRatePercent: 37,
      longTermRatePercent: 20,
      longTermHoldingPeriodMonths: 12,
      notes: "Short-term = ordinary income rates up to 37%; long-term capital gains tiered 0/15/20%."
    },
    {
      assetClass: "MUTUAL_FUND",
      shortTermRatePercent: 37,
      longTermRatePercent: 20,
      longTermHoldingPeriodMonths: 12,
      notes: "Foreign (non-US-domiciled) mutual funds held by US persons may be PFICs - see PFIC_1291 tax type."
    },
    {
      assetClass: "REAL_ESTATE",
      longTermRatePercent: 20,
      longTermHoldingPeriodMonths: 12,
      notes: "Section 121 primary-residence exclusion may apply (up to $250k/$500k single/MFJ)."
    }
  ],

  complianceRules: [
    {
      code: "US_FATCA",
      label: "FATCA - Foreign Account Reporting (Form 8938)",
      description:
        "US persons holding specified foreign financial assets above filing thresholds " +
        "(e.g. $50k-$600k depending on filing status and residence) must file Form 8938.",
      severity: "WARNING",
      thresholdCurrencyCode: "USD",
      thresholdAmount: 50000,
      evaluate: (ctx) =>
        (ctx.aggregateValue ?? 0) >= 50000 &&
        (ctx.assetCountryCodes ?? []).some((c) => c !== "US")
    },
    {
      code: "US_FBAR",
      label: "FBAR - Report of Foreign Bank and Financial Accounts (FinCEN 114)",
      description:
        "US persons with an aggregate value exceeding $10,000 in foreign financial " +
        "accounts at any point in the year must file an FBAR.",
      severity: "CRITICAL",
      thresholdCurrencyCode: "USD",
      thresholdAmount: 10000,
      evaluate: (ctx) =>
        (ctx.aggregateValue ?? 0) >= 10000 &&
        (ctx.assetCountryCodes ?? []).some((c) => c !== "US")
    }
  ],

  estateTerminology: {
    nomineeIsBeneficialOwner: true,
    nomineeLabel: "Beneficiary Designation",
    beneficiaryLabel: "Beneficiary",
    explanation:
      "In the US, a named beneficiary on a retirement or brokerage account receives " +
      "beneficial ownership directly, bypassing probate. There is no separate " +
      "custodian-only 'nominee' concept as under Indian law."
  }
};
