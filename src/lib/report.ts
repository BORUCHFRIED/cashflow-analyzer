// Builds the monthly business report from raw transactions. Pure: no database access.

export interface ReportTx {
  amount: number;
  currency: string;
  category: string;
  source: string;
  entity: string;
  month: string; // payment month
  plMonth: string; // "applies to" month, "" = same as month
}

export interface ReportLine { name: string; ils: number; count: number }

export interface MonthReport {
  month: string;
  // Profit view: business lines that belong to this month.
  income: ReportLine[];
  costs: ReportLine[];
  totalIncome: number;
  totalCosts: number;
  profit: number;
  margin: number;
  movedIn: number; // lines paid in another month but counted here
  movedOut: number; // lines paid this month but counted in another month
  uncategorized: number;
  // Cash view: everything paid or received this month, by entity and by source.
  byEntity: Array<{ entity: string; inILS: number; outILS: number; count: number }>;
  bySource: Array<{ source: string; currency: string; in: number; out: number; count: number }>;
}

function toILS(amount: number, currency: string, rates: Record<string, number>): number {
  if (currency === 'ILS') return amount;
  return amount * (rates[`${currency}_ILS`] ?? 1);
}

export function buildReport(month: string, txs: ReportTx[], rates: Record<string, number>): MonthReport {
  const incomeMap = new Map<string, ReportLine>();
  const costMap = new Map<string, ReportLine>();
  let movedIn = 0, movedOut = 0, uncategorized = 0;

  for (const t of txs) {
    const isBusiness = !t.entity || t.entity === 'business';
    if (!isBusiness) continue;
    const belongs = (t.plMonth || t.month) === month;
    if (!belongs) { if (t.month === month) movedOut++; continue; }
    if (t.month !== month) movedIn++;
    if (!t.category) uncategorized++;
    const ils = toILS(t.amount, t.currency, rates);
    const map = ils >= 0 ? incomeMap : costMap;
    const name = t.category || 'Uncategorized';
    const line = map.get(name) ?? { name, ils: 0, count: 0 };
    line.ils += Math.abs(ils);
    line.count++;
    map.set(name, line);
  }

  const income = Array.from(incomeMap.values()).sort((a, b) => b.ils - a.ils);
  const costs = Array.from(costMap.values()).sort((a, b) => b.ils - a.ils);
  const totalIncome = income.reduce((s, l) => s + l.ils, 0);
  const totalCosts = costs.reduce((s, l) => s + l.ils, 0);
  const profit = totalIncome - totalCosts;

  const entityMap = new Map<string, { entity: string; inILS: number; outILS: number; count: number }>();
  const sourceMap = new Map<string, { source: string; currency: string; in: number; out: number; count: number }>();
  for (const t of txs) {
    if (t.month !== month) continue;
    const entity = t.entity || 'business';
    const e = entityMap.get(entity) ?? { entity, inILS: 0, outILS: 0, count: 0 };
    const ils = toILS(t.amount, t.currency, rates);
    if (ils >= 0) e.inILS += ils; else e.outILS += -ils;
    e.count++;
    entityMap.set(entity, e);

    const key = `${t.source || 'No source'}|${t.currency}`;
    const s = sourceMap.get(key) ?? { source: t.source || 'No source', currency: t.currency, in: 0, out: 0, count: 0 };
    if (t.amount >= 0) s.in += t.amount; else s.out += -t.amount;
    s.count++;
    sourceMap.set(key, s);
  }

  return {
    month,
    income, costs, totalIncome, totalCosts, profit,
    margin: totalIncome > 0 ? (profit / totalIncome) * 100 : 0,
    movedIn, movedOut, uncategorized,
    byEntity: Array.from(entityMap.values()).sort((a, b) => b.outILS - a.outILS),
    bySource: Array.from(sourceMap.values()).sort((a, b) => a.source.localeCompare(b.source)),
  };
}
