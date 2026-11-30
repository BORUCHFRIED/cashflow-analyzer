'use client';
import { useState, useEffect, useCallback } from 'react';
import { CURRENCY_SYMBOLS, Currency, ENTITY_LABELS } from '@/types';
import { monthLabel } from '@/lib/utils';
import type { MonthReport } from '@/lib/report';
import TransferFinder from './TransferFinder';

interface Props { month: string }

const ils = (n: number) => `₪${Math.round(n).toLocaleString('en-GB')}`;

function Bar({ value, max, tone }: { value: number; max: number; tone: 'in' | 'out' }) {
  const width = max > 0 ? Math.max((value / max) * 100, 1) : 0;
  return (
    <div className="h-2 rounded bg-gray-100 overflow-hidden">
      <div className={`h-full rounded ${tone === 'in' ? 'bg-emerald-400' : 'bg-rose-300'}`} style={{ width: `${width}%` }} />
    </div>
  );
}

// The month's business profit (Minki's lines only, counted in the month they
// belong to) and where the month's cash went by entity and by source.
export default function ProfitView({ month }: Props) {
  const [report, setReport] = useState<MonthReport | null>(null);
  const [rates, setRates] = useState<Record<string, number>>({});
  const [ratesForMonth, setRatesForMonth] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/report?month=${month}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Error loading report');
      setReport(data.report);
      setRates(data.rates);
      setRatesForMonth(data.ratesAreForThisMonth);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error loading report');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return <div className="card p-8 text-center text-sm text-gray-500">Loading report...</div>;
  }
  if (error || !report) {
    return (
      <div className="bg-rose-50 rounded-xl p-6 text-center text-rose-700">
        <p>{error || 'No report'}</p>
        <button onClick={load} className="mt-3 px-4 py-1.5 bg-rose-600 text-white text-sm rounded-lg">Try again</button>
      </div>
    );
  }

  const maxLine = Math.max(...report.income.map(l => l.ils), ...report.costs.map(l => l.ils), 1);
  const empty = report.income.length === 0 && report.costs.length === 0;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-gray-700">Business profit — {monthLabel(month)}</h2>
        <p className="text-xs text-gray-500 mt-1">
          Minki&apos;s lines only, in shekels. Transfers, AMF and personal lines are left out.
          Rates: £1 = ₪{rates.GBP_ILS}, $1 = ₪{rates.USD_ILS}
          {!ratesForMonth && ' (not set for this month: set them in the Consolidated view)'}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Income', value: ils(report.totalIncome), color: 'text-emerald-600' },
          { label: 'Costs', value: ils(report.totalCosts), color: 'text-rose-600' },
          { label: 'Profit', value: ils(report.profit), color: report.profit >= 0 ? 'text-indigo-600' : 'text-rose-600' },
          { label: 'Margin', value: `${report.margin.toFixed(0)}%`, color: report.margin >= 20 ? 'text-emerald-600' : 'text-amber-500' },
        ].map(c => (
          <div key={c.label} className="card p-5">
            <p className="text-sm font-medium text-gray-500">{c.label}</p>
            <p className={`text-2xl font-bold mt-1 ${c.color}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {(report.uncategorized > 0 || report.movedIn > 0 || report.movedOut > 0) && (
        <div className="card px-5 py-3 text-xs text-gray-600 flex flex-wrap gap-x-6 gap-y-1">
          {report.uncategorized > 0 && <span className="text-amber-600">{report.uncategorized} lines have no category yet</span>}
          {report.movedIn > 0 && <span>{report.movedIn} lines paid in another month are counted here</span>}
          {report.movedOut > 0 && <span>{report.movedOut} lines paid this month are counted in another month</span>}
        </div>
      )}

      {empty ? (
        <div className="card p-8 text-center text-gray-400 text-sm">No business transactions for this month yet.</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {([['Income', report.income, 'in'], ['Costs', report.costs, 'out']] as const).map(([title, lines, tone]) => (
            <div key={title} className="card p-5">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">{title} by category</h3>
              {lines.length === 0 && <p className="text-xs text-gray-400">None</p>}
              <div className="flex flex-col gap-3">
                {lines.map(l => (
                  <div key={l.name}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-gray-700">{l.name} <span className="text-gray-400">({l.count})</span></span>
                      <span className="font-medium text-gray-800">{ils(l.ils)}</span>
                    </div>
                    <Bar value={l.ils} max={maxLine} tone={tone} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-1">Where this month&apos;s cash went</h3>
          <p className="text-xs text-gray-500 mb-3">Everything paid or received this month, by who it belongs to.</p>
          <table className="w-full text-xs">
            <thead className="text-gray-500">
              <tr><th className="text-left py-1">Belongs to</th><th className="text-right py-1">In</th><th className="text-right py-1">Out</th><th className="text-right py-1">Lines</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {report.byEntity.map(e => (
                <tr key={e.entity}>
                  <td className="py-1.5 text-gray-700">{ENTITY_LABELS[e.entity] ?? e.entity}</td>
                  <td className="py-1.5 text-right text-emerald-600">{ils(e.inILS)}</td>
                  <td className="py-1.5 text-right text-rose-600">{ils(e.outILS)}</td>
                  <td className="py-1.5 text-right text-gray-500">{e.count}</td>
                </tr>
              ))}
              {report.byEntity.length === 0 && <tr><td colSpan={4} className="py-3 text-center text-gray-400">No transactions</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-1">By source</h3>
          <p className="text-xs text-gray-500 mb-3">Totals in each source&apos;s own currency, to check against the statement.</p>
          <table className="w-full text-xs">
            <thead className="text-gray-500">
              <tr><th className="text-left py-1">Source</th><th className="text-right py-1">In</th><th className="text-right py-1">Out</th><th className="text-right py-1">Lines</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {report.bySource.map(s => {
                const symbol = CURRENCY_SYMBOLS[s.currency as Currency] ?? s.currency;
                const fmt = (n: number) => `${symbol}${n.toLocaleString('en-GB', { maximumFractionDigits: 2 })}`;
                return (
                  <tr key={`${s.source}-${s.currency}`}>
                    <td className={`py-1.5 ${s.source === 'No source' ? 'text-amber-600' : 'text-gray-700'}`}>{s.source} <span className="text-gray-400">{s.currency}</span></td>
                    <td className="py-1.5 text-right text-emerald-600">{fmt(s.in)}</td>
                    <td className="py-1.5 text-right text-rose-600">{fmt(s.out)}</td>
                    <td className="py-1.5 text-right text-gray-500">{s.count}</td>
                  </tr>
                );
              })}
              {report.bySource.length === 0 && <tr><td colSpan={4} className="py-3 text-center text-gray-400">No transactions</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <TransferFinder month={month} onChanged={load} />
    </div>
  );
}
