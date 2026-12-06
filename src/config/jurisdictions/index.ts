import type {
  AccountCategoryConfig,
  ComplianceContext,
  ComplianceRule,
  JurisdictionConfig,
  ResidencyStatusConfig
} from "./types";
import { US_CONFIG } from "./us";
import { UK_CONFIG } from "./uk";
import { IN_CONFIG } from "./in";

export type { JurisdictionConfig, AccountCategoryConfig, ResidencyStatusConfig, ComplianceRule, ComplianceContext };

/**
 * Registry of all loaded jurisdiction plugins, keyed by ISO 3166-1 alpha-2
 * country code. Adding a new country is: write a `xx.ts` exporting a
 * `JurisdictionConfig`, then `registerJurisdiction(XX_CONFIG)` here (or call
 * it from an app bootstrap file if the country ships as a separate package).
 * No other module in the codebase should import `us.ts` / `uk.ts` / `in.ts`
 * directly - always go through this registry.
 */
const registry = new Map<string, JurisdictionConfig>();

export function registerJurisdiction(config: JurisdictionConfig): void {
  registry.set(config.countryCode, config);
}

[US_CONFIG, UK_CONFIG, IN_CONFIG].forEach(registerJurisdiction);

export class UnsupportedJurisdictionError extends Error {
  constructor(countryCode: string) {
    super(`No JurisdictionConfig registered for country code "${countryCode}"`);
    this.name = "UnsupportedJurisdictionError";
  }
}

export function isJurisdictionSupported(countryCode: string): boolean {
  return registry.has(countryCode);
}

export function listSupportedCountryCodes(): string[] {
  return Array.from(registry.keys());
}

export function getJurisdictionConfig(countryCode: string): JurisdictionConfig {
  const config = registry.get(countryCode);
  if (!config) throw new UnsupportedJurisdictionError(countryCode);
  return config;
}

/** Look up a specific account category (e.g. "UK_ISA") within a country's config. */
export function resolveAccountCategory(
  countryCode: string,
  accountCategoryCode: string
): AccountCategoryConfig | undefined {
  return getJurisdictionConfig(countryCode).accountCategories.find(
    (c) => c.code === accountCategoryCode
  );
}

/** Look up a specific residency status (e.g. "NRI") within a country's config. */
export function resolveResidencyStatus(
  countryCode: string,
  residencyStatusCode: string
): ResidencyStatusConfig | undefined {
  return getJurisdictionConfig(countryCode).residencyStatuses.find(
    (s) => s.code === residencyStatusCode
  );
}

/**
 * Evaluate every compliance rule implied by a user's residency status in a
 * country against a given context (e.g. aggregate foreign asset value), and
 * return the ones currently triggered. This is how FATCA/FBAR/remittance-basis/
 * NRO-repatriation flags surface in the UI without any country-specific code
 * outside the plugin files.
 */
export function evaluateTriggeredComplianceRules(
  countryCode: string,
  residencyStatusCode: string,
  context: ComplianceContext
): ComplianceRule[] {
  const config = getJurisdictionConfig(countryCode);
  const status = resolveResidencyStatus(countryCode, residencyStatusCode);
  const relevantCodes = new Set(status?.impliedComplianceRuleCodes ?? []);

  return config.complianceRules.filter(
    (rule) => relevantCodes.has(rule.code) && rule.evaluate(context)
  );
}

/**
 * Cross-border helper: given a person's *residency* country and the *situs*
 * country of an asset, collect every relevant compliance rule from both
 * sides (e.g. a UK-resident-non-dom NRI with Indian NRO holdings triggers
 * both UK_REMITTANCE_BASIS and IN_NRO_REPATRIATION_LIMIT).
 */
export function evaluateCrossBorderCompliance(
  residencyCountryCode: string,
  residencyStatusCode: string,
  assetSitusCountryCodes: string[],
  aggregateValueInThresholdCurrency: number
): ComplianceRule[] {
  const context: ComplianceContext = {
    aggregateValue: aggregateValueInThresholdCurrency,
    assetCountryCodes: assetSitusCountryCodes
  };

  const home = evaluateTriggeredComplianceRules(residencyCountryCode, residencyStatusCode, context);

  const situsRules = assetSitusCountryCodes
    .filter((code) => code !== residencyCountryCode && isJurisdictionSupported(code))
    .flatMap((code) =>
      getJurisdictionConfig(code).complianceRules.filter((rule) => rule.evaluate(context))
    );

  const seen = new Set<string>();
  return [...home, ...situsRules].filter((rule) => {
    if (seen.has(rule.code)) return false;
    seen.add(rule.code);
    return true;
  });
}

export { US_CONFIG, UK_CONFIG, IN_CONFIG };
