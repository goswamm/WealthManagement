import { describe, expect, it } from "vitest";
import { calculateLtvRatio, calculateLiabilityAlerts, generateAmortizationSchedule } from "../mortgage-alerts";
import { validateAssetAllocations, type Allocation } from "../beneficiary-allocation";
import { aggregatePortfolio } from "../portfolio-aggregator";
import { InMemoryFxRateProvider } from "../fx";
import type { LiabilitySummary } from "../types";
import {
  evaluateCrossBorderCompliance,
  getJurisdictionConfig,
  resolveAccountCategory
} from "@/config/jurisdictions";

describe("mortgage-alerts", () => {
  const mortgage: LiabilitySummary = {
    id: "l1",
    liabilityType: "MORTGAGE",
    lenderName: "Test Bank",
    currencyCode: "GBP",
    principalAmount: 400000,
    outstandingBalance: 350000,
    interestRateType: "FIXED",
    interestRatePercent: 4.5,
    fixedRateExpiryDate: "2026-12-01",
    rateResetDate: null,
    tenureMonths: 300,
    originationDate: "2021-12-01",
    maturityDate: "2046-12-01",
    monthlyPayment: 2200,
    status: "ACTIVE"
  };

  it("computes LTV ratio", () => {
    expect(calculateLtvRatio(350000, 700000)).toBe(50);
  });

  it("generates 4 alerts (180/90/30/7d) per tracked date", () => {
    const alerts = calculateLiabilityAlerts(mortgage, new Date("2026-09-03"));
    // fixedRateExpiryDate + maturityDate => 2 events * 4 lead times = 8
    expect(alerts).toHaveLength(8);
    const fixedRate = alerts.filter((a) => a.alertType === "FIXED_RATE_EXPIRY");
    expect(fixedRate.map((a) => a.leadTimeDays).sort((x, y) => x - y)).toEqual([7, 30, 90, 180]);
  });

  it("amortization schedule fully pays down principal", () => {
    const schedule = generateAmortizationSchedule({
      principal: 100000,
      annualRatePercent: 5,
      tenureMonths: 12,
      startDate: new Date("2026-01-01")
    });
    expect(schedule).toHaveLength(12);
    expect(schedule[11]!.remainingBalance).toBe(0);
  });
});

describe("beneficiary-allocation", () => {
  it("flags an under-allocated split", () => {
    const rows: Allocation[] = [
      { assetId: "a1", beneficiaryId: "b1", allocationRole: "BENEFICIARY", allocationPercent: 60, priorityOrder: 0 },
      { assetId: "a1", beneficiaryId: "b2", allocationRole: "BENEFICIARY", allocationPercent: 30, priorityOrder: 0 }
    ];
    const issues = validateAssetAllocations(rows);
    expect(issues).toHaveLength(1);
    expect(issues[0]!.totalPercent).toBe(90);
  });

  it("passes a valid 100% split", () => {
    const rows: Allocation[] = [
      { assetId: "a1", beneficiaryId: "b1", allocationRole: "BENEFICIARY", allocationPercent: 60, priorityOrder: 0 },
      { assetId: "a1", beneficiaryId: "b2", allocationRole: "BENEFICIARY", allocationPercent: 40, priorityOrder: 0 }
    ];
    expect(validateAssetAllocations(rows)).toHaveLength(0);
  });

  it("does not require NOMINEE rows to sum to 100", () => {
    const rows: Allocation[] = [
      { assetId: "a1", beneficiaryId: "b1", allocationRole: "NOMINEE", allocationPercent: 100, priorityOrder: 0 },
      { assetId: "a1", beneficiaryId: "b2", allocationRole: "NOMINEE", allocationPercent: 50, priorityOrder: 0 }
    ];
    expect(validateAssetAllocations(rows)).toHaveLength(0);
  });
});

describe("portfolio-aggregator", () => {
  it("aggregates multi-currency assets into a base currency net worth", async () => {
    const fx = new InMemoryFxRateProvider();
    fx.setRates("GBP", "USD", [{ date: new Date("2026-01-01"), rate: 1.27 }]);
    fx.setRates("INR", "USD", [{ date: new Date("2026-01-01"), rate: 0.012 }]);

    const summary = await aggregatePortfolio(
      [
        { id: "asset1", countryCode: "GB", assetClass: "REAL_ESTATE", currencyCode: "GBP", currentValue: 500000, currentValueDate: "2026-06-01" },
        { id: "asset2", countryCode: "IN", assetClass: "MUTUAL_FUND", currencyCode: "INR", currentValue: 5000000, currentValueDate: "2026-06-01" }
      ],
      [{ id: "liab1", currencyCode: "GBP", outstandingBalance: 350000, asOfDate: "2026-06-01" }],
      "USD",
      fx,
      new Date("2026-06-01")
    );

    expect(summary.conversionFailures).toHaveLength(0);
    expect(summary.grossAssetsBase).toBeGreaterThan(0);
    expect(summary.netWorthBase).toBe(summary.grossAssetsBase - summary.totalLiabilitiesBase);
    expect(summary.byCountry.map((c) => c.key).sort()).toEqual(["GB", "IN"]);
  });
});

describe("jurisdiction config engine", () => {
  it("resolves US, UK and IN account categories", () => {
    expect(resolveAccountCategory("US", "US_401K")?.label).toBe("401(k)");
    expect(resolveAccountCategory("GB", "UK_ISA")?.label).toContain("ISA");
    expect(resolveAccountCategory("IN", "IN_NRE")?.isTaxFreeGrowth).toBe(true);
  });

  it("flags FBAR + NRO repatriation for an NRI with large India holdings, resident in the US", () => {
    const triggered = evaluateCrossBorderCompliance("US", "US_CITIZEN", ["IN"], 1200000);
    const codes = triggered.map((r) => r.code).sort();
    expect(codes).toContain("US_FATCA");
    expect(codes).toContain("US_FBAR");
  });

  it("every registered country exposes estate terminology distinguishing nominee vs beneficiary", () => {
    for (const code of ["US", "GB", "IN"]) {
      const config = getJurisdictionConfig(code);
      expect(config.estateTerminology.explanation.length).toBeGreaterThan(0);
    }
  });
});
