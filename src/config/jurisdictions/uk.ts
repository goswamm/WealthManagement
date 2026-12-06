import type { JurisdictionConfig } from "./types";

export const UK_CONFIG: JurisdictionConfig = {
  countryCode: "GB",
  countryName: "United Kingdom",
  defaultCurrencyCode: "GBP",

  accountCategories: [
    {
      code: "UK_ISA",
      label: "Individual Savings Account (ISA)",
      assetClass: "EQUITY",
      isRetirementWrapper: false,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: true,
      annualContributionLimit: 20000
    },
    {
      code: "UK_LISA",
      label: "Lifetime ISA",
      assetClass: "EQUITY",
      isRetirementWrapper: false,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: true,
      annualContributionLimit: 4000,
      notes: "25% government bonus; withdrawal penalty applies outside qualifying uses."
    },
    {
      code: "UK_SIPP",
      label: "Self-Invested Personal Pension (SIPP)",
      assetClass: "RETIREMENT_ACCOUNT",
      isRetirementWrapper: true,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: false,
      annualContributionLimit: 60000,
      notes: "Tax relief on contributions; 25% tax-free lump sum, rest taxed as income on withdrawal."
    },
    {
      code: "UK_WORKPLACE_PENSION",
      label: "Workplace Defined Contribution Pension",
      assetClass: "RETIREMENT_ACCOUNT",
      isRetirementWrapper: true,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: false
    },
    {
      code: "UK_GIA",
      label: "General Investment Account",
      assetClass: "EQUITY",
      isRetirementWrapper: false,
      isTaxFreeGrowth: false,
      isTaxFreeWithdrawal: false
    }
  ],

  residencyStatuses: [
    {
      code: "UK_RESIDENT_DOMICILED",
      label: "UK Resident & Domiciled",
      description: "Taxed on worldwide income and gains as they arise.",
      impliedComplianceRuleCodes: []
    },
    {
      code: "UK_RESIDENT_NON_DOM",
      label: "UK Resident, Non-Domiciled",
      description:
        "May elect the remittance basis: foreign income/gains taxed only when remitted to the UK.",
      impliedComplianceRuleCodes: ["UK_REMITTANCE_BASIS"]
    },
    {
      code: "UK_NON_RESIDENT",
      label: "UK Non-Resident",
      description: "Generally taxed only on UK-source income under the Statutory Residence Test.",
      impliedComplianceRuleCodes: []
    }
  ],

  taxRules: [
    {
      assetClass: "EQUITY",
      longTermRatePercent: 20,
      notes: "Capital Gains Tax: 10% basic-rate / 20% higher-rate taxpayers, after annual exempt amount."
    },
    {
      assetClass: "REAL_ESTATE",
      longTermRatePercent: 24,
      notes: "Residential property CGT: 18%/24% depending on income tax band (non-primary residence)."
    },
    {
      assetClass: "RETIREMENT_ACCOUNT",
      incomeTaxWithholdingPercent: 0,
      notes: "Pension growth is tax-free; withdrawals beyond the 25% tax-free lump sum taxed as income."
    }
  ],

  complianceRules: [
    {
      code: "UK_REMITTANCE_BASIS",
      label: "Remittance Basis Charge",
      description:
        "Non-doms who have been UK resident 7+ of the last 9 tax years and use the " +
        "remittance basis pay an annual charge (£30,000 or £60,000) and lose personal allowances.",
      severity: "WARNING",
      thresholdCurrencyCode: "GBP",
      thresholdAmount: 2000,
      evaluate: (ctx) =>
        (ctx.aggregateValue ?? 0) >= 2000 && (ctx.assetCountryCodes ?? []).some((c) => c !== "GB")
    },
    {
      code: "UK_SRT_TIE_BREAK",
      label: "Statutory Residence Test - Sufficient Ties",
      description:
        "Days spent in the UK combined with family/work/accommodation ties determine tax residence.",
      severity: "INFO",
      evaluate: () => false
    }
  ],

  estateTerminology: {
    nomineeIsBeneficialOwner: true,
    nomineeLabel: "Nominated Beneficiary",
    beneficiaryLabel: "Beneficiary",
    explanation:
      "UK pension nominations and named beneficiaries generally pass beneficial " +
      "ownership/discretion directly to the named party, distinct from the Indian " +
      "'nominee as custodian only' doctrine."
  }
};
