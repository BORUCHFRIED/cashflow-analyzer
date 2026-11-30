import { prisma } from '@/lib/prisma';

const DEFAULTS: Record<string, number> = { GBP_ILS: 4.72, USD_ILS: 3.73 };

// Rates for a month: the ones saved for that month, else the most recently
// saved ones, else the built-in defaults. `isCustom` is true only for the first.
export async function ratesForMonth(month: string): Promise<{ rates: Record<string, number>; isCustom: boolean }> {
  const saved = await prisma.exchangeRate.findMany({ where: { month } });
  if (saved.length) {
    const rates = { ...DEFAULTS };
    for (const r of saved) rates[`${r.fromCurrency}_${r.toCurrency}`] = r.rate;
    return { rates, isCustom: true };
  }
  const latest = await prisma.exchangeRate.findMany({ orderBy: { updatedAt: 'desc' }, take: 10 });
  const rates = { ...DEFAULTS };
  const seen = new Set<string>();
  for (const r of latest) {
    const k = `${r.fromCurrency}_${r.toCurrency}`;
    if (!seen.has(k)) { rates[k] = r.rate; seen.add(k); }
  }
  return { rates, isCustom: false };
}
