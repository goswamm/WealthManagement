import type { FxRateProvider } from "./fx";
import { convertAmount } from "./fx";
import type { AssetClass, PortfolioAssetInput, PortfolioLiabilityInput } from "./types";

export interface PortfolioBreakdownEntry {
  key: string;
  totalValueBase: number;
  percentOfGrossAssets: number;
}

export interface PortfolioSummary {
  baseCurrencyCode: string;
  asOfDate: string;
  grossAssetsBase: number;
  totalLiabilitiesBase: number;
  netWorthBase: number;
  byCountry: PortfolioBreakdownEntry[];
  byAssetClass: PortfolioBreakdownEntry[];
  /** Assets/values that could not be converted (e.g. missing FX rate) - surfaced, never silently dropped. */
  conversionFailures: { assetId: string; currencyCode: string; error: string }[];
}

/**
 * Aggregates a family's globally-dispersed, multi-currency holdings into a
 * single base-currency net worth view, broken down by situs country and by
 * asset class. Every conversion goes through `FxRateProvider` so historical
 * "as of" valuations (not just today's spot rate) are respected.
 */
export async function aggregatePortfolio(
  assets: PortfolioAssetInput[],
  liabilities: PortfolioLiabilityInput[],
  baseCurrencyCode: string,
  fxProvider: FxRateProvider,
  asOfDate: Date = new Date()
): Promise<PortfolioSummary> {
  const conversionFailures: PortfolioSummary["conversionFailures"] = [];

  const convertedAssets = await Promise.all(
    assets.map(async (asset) => {
      try {
        const valueBase = await convertAmount(
          asset.currentValue,
          asset.currencyCode,
          baseCurrencyCode,
          new Date(asset.currentValueDate),
          fxProvider
        );
        return { asset, valueBase };
      } catch (err) {
        conversionFailures.push({
          assetId: asset.id,
          currencyCode: asset.currencyCode,
          error: err instanceof Error ? err.message : String(err)
        });
        return { asset, valueBase: 0 };
      }
    })
  );

  const convertedLiabilities = await Promise.all(
    liabilities.map(async (liability) => {
      try {
        return await convertAmount(
          liability.outstandingBalance,
          liability.currencyCode,
          baseCurrencyCode,
          new Date(liability.asOfDate),
          fxProvider
        );
      } catch (err) {
        conversionFailures.push({
          assetId: liability.id,
          currencyCode: liability.currencyCode,
          error: err instanceof Error ? err.message : String(err)
        });
        return 0;
      }
    })
  );

  const grossAssetsBase = round2(sum(convertedAssets.map((a) => a.valueBase)));
  const totalLiabilitiesBase = round2(sum(convertedLiabilities));

  return {
    baseCurrencyCode,
    asOfDate: asOfDate.toISOString().slice(0, 10),
    grossAssetsBase,
    totalLiabilitiesBase,
    netWorthBase: round2(grossAssetsBase - totalLiabilitiesBase),
    byCountry: groupBy(
      convertedAssets,
      (a) => a.asset.countryCode,
      grossAssetsBase
    ),
    byAssetClass: groupBy(
      convertedAssets,
      (a) => a.asset.assetClass as AssetClass,
      grossAssetsBase
    ),
    conversionFailures
  };
}

function groupBy(
  convertedAssets: { asset: PortfolioAssetInput; valueBase: number }[],
  keyFn: (entry: { asset: PortfolioAssetInput; valueBase: number }) => string,
  grossAssetsBase: number
): PortfolioBreakdownEntry[] {
  const totals = new Map<string, number>();
  for (const entry of convertedAssets) {
    const key = keyFn(entry);
    totals.set(key, (totals.get(key) ?? 0) + entry.valueBase);
  }

  return Array.from(totals.entries())
    .map(([key, totalValueBase]) => ({
      key,
      totalValueBase: round2(totalValueBase),
      percentOfGrossAssets: grossAssetsBase > 0 ? round2((totalValueBase / grossAssetsBase) * 100) : 0
    }))
    .sort((a, b) => b.totalValueBase - a.totalValueBase);
}

function sum(values: number[]): number {
  return values.reduce((acc, v) => acc + v, 0);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
