import type { JurisdictionConfig } from "./types";

export const IN_CONFIG: JurisdictionConfig = {
  countryCode: "IN",
  countryName: "India",
  defaultCurrencyCode: "INR",

  accountCategories: [
    {
      code: "IN_NRE",
      label: "Non-Resident External (NRE) Account",
      assetClass: "CASH",
      isRetirementWrapper: false,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: true,
      notes: "Principal and interest tax-free in India; fully and freely repatriable."
    },
    {
      code: "IN_NRO",
      label: "Non-Resident Ordinary (NRO) Account",
      assetClass: "CASH",
      isRetirementWrapper: false,
      isTaxFreeGrowth: false,
      isTaxFreeWithdrawal: false,
      notes:
        "Interest taxable in India (TDS applies). Repatriation capped at USD 1,000,000 " +
        "per financial year, subject to Form 15CA/15CB certification."
    },
    {
      code: "IN_FCNR",
      label: "Foreign Currency Non-Resident (FCNR-B) Deposit",
      assetClass: "FIXED_DEPOSIT",
      isRetirementWrapper: false,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: true,
      notes: "Held in foreign currency (no FX risk to depositor); interest tax-free in India."
    },
    {
      code: "IN_NPS",
      label: "National Pension System (NPS)",
      assetClass: "RETIREMENT_ACCOUNT",
      isRetirementWrapper: true,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: false,
      annualContributionLimit: 200000,
      notes: "Section 80C/80CCD deduction; 60% lump sum at maturity is tax-free, 40% must annuitize."
    },
    {
      code: "IN_PPF",
      label: "Public Provident Fund (PPF)",
      assetClass: "FIXED_DEPOSIT",
      isRetirementWrapper: true,
      isTaxFreeGrowth: true,
      isTaxFreeWithdrawal: true,
      annualContributionLimit: 150000,
      notes: "EEE tax status; NRIs cannot open new accounts but may continue existing ones to maturity."
    },
    {
      code: "IN_MUTUAL_FUND",
      label: "Indian Mutual Fund",
      assetClass: "MUTUAL_FUND",
      isRetirementWrapper: false,
      isTaxFreeGrowth: false,
      isTaxFreeWithdrawal: false,
      notes:
        "For US persons, Indian mutual funds are typically classified as PFICs " +
        "(IRS Form 8621 filing required) - see US config's PFIC_1291 tax type."
    },
    {
      code: "IN_SGB",
      label: "Sovereign Gold Bond (SGB)",
      assetClass: "GOLD_SGB",
      isRetirementWrapper: false,
      isTaxFreeGrowth: false,
      isTaxFreeWithdrawal: true,
      notes: "Capital gains exempt if held to 8-year maturity; 2.5% p.a. taxable interest."
    }
  ],

  residencyStatuses: [
    {
      code: "INDIAN_RESIDENT",
      label: "Resident and Ordinarily Resident (ROR)",
      description: "Taxed on worldwide income.",
      impliedComplianceRuleCodes: []
    },
    {
      code: "RNOR",
      label: "Resident but Not Ordinarily Resident (RNOR)",
      description: "Foreign income generally not taxed in India (transitional status, up to ~3 years).",
      impliedComplianceRuleCodes: []
    },
    {
      code: "NRI",
      label: "Non-Resident Indian (NRI)",
      description: "Indian citizen/person of Indian origin residing outside India; taxed only on India-source income.",
      impliedComplianceRuleCodes: ["IN_NRO_REPATRIATION_LIMIT"]
    },
    {
      code: "OCI",
      label: "Overseas Citizen of India (OCI)",
      description: "Foreign citizen of Indian origin holding an OCI card; FEMA rules track NRI treatment.",
      impliedComplianceRuleCodes: ["IN_NRO_REPATRIATION_LIMIT"]
    }
  ],

  taxRules: [
    {
      assetClass: "EQUITY",
      shortTermRatePercent: 20,
      longTermRatePercent: 12.5,
      longTermHoldingPeriodMonths: 12,
      notes: "Listed equity: STCG 20% (<12mo), LTCG 12.5% above ₹1.25L exemption (>=12mo)."
    },
    {
      assetClass: "MUTUAL_FUND",
      shortTermRatePercent: 20,
      longTermRatePercent: 12.5,
      longTermHoldingPeriodMonths: 12,
      notes: "Equity-oriented funds follow equity rates; debt funds taxed at slab rate regardless of holding period."
    },
    {
      assetClass: "REAL_ESTATE",
      shortTermRatePercent: 30,
      longTermRatePercent: 12.5,
      longTermHoldingPeriodMonths: 24,
      notes: "LTCG on immovable property; Section 54/54EC rollover relief may apply."
    },
    {
      assetClass: "GOLD_SGB",
      longTermRatePercent: 0,
      longTermHoldingPeriodMonths: 96,
      notes: "Capital gains exempt only if redeemed at 8-year maturity via RBI."
    }
  ],

  complianceRules: [
    {
      code: "IN_NRO_REPATRIATION_LIMIT",
      label: "NRO Repatriation Limit (USD 1M / FY)",
      description:
        "Remittance out of India from NRO balances (net of taxes) is capped at USD 1,000,000 " +
        "per financial year under FEMA, and requires a Chartered Accountant's Form 15CB certificate.",
      severity: "WARNING",
      thresholdCurrencyCode: "USD",
      thresholdAmount: 1000000,
      evaluate: (ctx) => (ctx.aggregateValue ?? 0) >= 1000000
    },
    {
      code: "IN_LRS_OUTBOUND_LIMIT",
      label: "Liberalised Remittance Scheme (Resident Outbound, USD 250k/FY)",
      description:
        "Indian residents remitting funds abroad (e.g. to fund NRE/foreign investments before " +
        "an expat move) are capped at USD 250,000 per financial year under RBI's LRS.",
      severity: "WARNING",
      thresholdCurrencyCode: "USD",
      thresholdAmount: 250000,
      evaluate: (ctx) => (ctx.aggregateValue ?? 0) >= 250000
    }
  ],

  estateTerminology: {
    nomineeIsBeneficialOwner: false,
    nomineeLabel: "Nominee (Custodian Only)",
    beneficiaryLabel: "Legal Heir / Beneficiary",
    explanation:
      "Under Indian succession law (as clarified by courts interpreting the Companies Act, " +
      "Banking Regulation Act and Insurance Act), a 'Nominee' generally holds the asset only " +
      "as a trustee/custodian for the legal heirs - beneficial ownership still follows the " +
      "deceased's will or applicable succession law. This is a critical distinction from the " +
      "US/UK, where a named beneficiary usually receives the asset outright."
  }
};
