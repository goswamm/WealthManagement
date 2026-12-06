/**
 * Multi-currency FX conversion.
 *
 * `FxRateProvider` is an interface, not a concrete HTTP client, so the same
 * conversion logic runs against a live rates API in production and a
 * deterministic in-memory table in tests/storybooks.
 */

export interface FxRateProvider {
  /**
   * Returns the rate such that `amountInBase * rate = amountInQuote`, as of
   * (on or before) `date`. Throws if no rate is available on or before the
   * requested date - callers should not silently fall back to 1:1.
   */
  getRate(baseCurrencyCode: string, quoteCurrencyCode: string, date: Date): Promise<number>;
}

/** Simple provider backed by a preloaded `{code -> {date -> rate}}` table. Good for tests and demos. */
export class InMemoryFxRateProvider implements FxRateProvider {
  // key = `${base}_${quote}`, value = sorted ascending [{date, rate}]
  private table = new Map<string, { date: Date; rate: number }[]>();

  setRates(baseCurrencyCode: string, quoteCurrencyCode: string, rates: { date: Date; rate: number }[]): void {
    const key = `${baseCurrencyCode}_${quoteCurrencyCode}`;
    this.table.set(
      key,
      [...rates].sort((a, b) => a.date.getTime() - b.date.getTime())
    );
  }

  async getRate(baseCurrencyCode: string, quoteCurrencyCode: string, date: Date): Promise<number> {
    if (baseCurrencyCode === quoteCurrencyCode) return 1;

    const direct = this.table.get(`${baseCurrencyCode}_${quoteCurrencyCode}`);
    if (direct) {
      const rate = mostRecentOnOrBefore(direct, date);
      if (rate !== undefined) return rate;
    }

    // Fall back to the inverse pair if that's what was loaded.
    const inverse = this.table.get(`${quoteCurrencyCode}_${baseCurrencyCode}`);
    if (inverse) {
      const rate = mostRecentOnOrBefore(inverse, date);
      if (rate !== undefined) return 1 / rate;
    }

    throw new Error(
      `No FX rate available for ${baseCurrencyCode}->${quoteCurrencyCode} on or before ${date.toISOString().slice(0, 10)}`
    );
  }
}

function mostRecentOnOrBefore(
  series: { date: Date; rate: number }[],
  date: Date
): number | undefined {
  let result: number | undefined;
  for (const point of series) {
    if (point.date.getTime() <= date.getTime()) {
      result = point.rate;
    } else {
      break;
    }
  }
  return result;
}

/** Convert a single amount from one currency to another as of a given date. */
export async function convertAmount(
  amount: number,
  fromCurrencyCode: string,
  toCurrencyCode: string,
  asOfDate: Date,
  provider: FxRateProvider
): Promise<number> {
  if (fromCurrencyCode === toCurrencyCode) return amount;
  const rate = await provider.getRate(fromCurrencyCode, toCurrencyCode, asOfDate);
  return amount * rate;
}

/** Convert many (amount, currency, date) tuples in parallel, preserving order. */
export async function convertMany(
  items: { amount: number; currencyCode: string; asOfDate: Date }[],
  toCurrencyCode: string,
  provider: FxRateProvider
): Promise<number[]> {
  return Promise.all(
    items.map((item) => convertAmount(item.amount, item.currencyCode, toCurrencyCode, item.asOfDate, provider))
  );
}
