// Finds likely transfers between your own accounts: money leaving one source
// and the same amount arriving in another within a few days. These are
// suggestions only; nothing is changed until the user confirms.

export interface TransferCandidateTx {
  id: string;
  date: string; // ISO
  description: string;
  amount: number;
  currency: string;
  source: string;
  entity: string;
}

export interface TransferPair {
  out: TransferCandidateTx;
  in: TransferCandidateTx;
  daysApart: number;
  crossCurrency: boolean;
}

const DAY = 24 * 60 * 60 * 1000;

function toILS(amount: number, currency: string, rates: Record<string, number>): number {
  if (currency === 'ILS') return amount;
  return amount * (rates[`${currency}_ILS`] ?? 1);
}

export function detectTransfers(
  txs: TransferCandidateTx[],
  rates: Record<string, number>,
  opts: { maxDays?: number; fxTolerance?: number } = {},
): TransferPair[] {
  const maxDays = opts.maxDays ?? 4;
  const fxTolerance = opts.fxTolerance ?? 0.03;

  // Lines already tagged as transfer, AMF or personal are settled; skip them.
  const open = txs.filter(t => t.entity === 'business' || !t.entity);
  const outs = open.filter(t => t.amount < 0).sort((a, b) => a.date.localeCompare(b.date));
  const ins = open.filter(t => t.amount > 0).sort((a, b) => a.date.localeCompare(b.date));
  const usedIn = new Set<string>();
  const pairs: TransferPair[] = [];

  for (const o of outs) {
    let best: { tx: TransferCandidateTx; days: number; cross: boolean } | null = null;
    for (const i of ins) {
      if (usedIn.has(i.id)) continue;
      // A transfer needs two different places. Same currency and same (or unknown) source is not one.
      const sameCurrency = i.currency === o.currency;
      if (sameCurrency && (!i.source || !o.source || i.source === o.source)) continue;

      const days = Math.abs(new Date(i.date).getTime() - new Date(o.date).getTime()) / DAY;
      if (days > maxDays) continue;

      let match = false;
      if (sameCurrency) {
        match = Math.abs(i.amount + o.amount) < 0.005;
      } else {
        const a = Math.abs(toILS(o.amount, o.currency, rates));
        const b = Math.abs(toILS(i.amount, i.currency, rates));
        // Small cross-currency amounts match by chance too easily.
        match = a >= 500 && Math.abs(a - b) / a <= fxTolerance;
      }
      if (!match) continue;
      if (!best || days < best.days) best = { tx: i, days, cross: !sameCurrency };
    }
    if (best) {
      usedIn.add(best.tx.id);
      pairs.push({ out: o, in: best.tx, daysApart: Math.round(best.days), crossCurrency: best.cross });
    }
  }
  return pairs;
}
