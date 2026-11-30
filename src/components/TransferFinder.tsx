'use client';
import { useState } from 'react';
import { CURRENCY_SYMBOLS, Currency } from '@/types';
import { formatDate } from '@/lib/utils';

interface PairTx {
  id: string;
  date: string;
  description: string;
  amount: number;
  currency: string;
  source: string;
}
interface Pair { out: PairTx; in: PairTx; daysApart: number; crossCurrency: boolean }

interface Props { month: string; onChanged: () => void }

function money(t: PairTx) {
  const symbol = CURRENCY_SYMBOLS[t.currency as Currency] ?? t.currency;
  return `${symbol}${Math.abs(t.amount).toLocaleString('en-GB', { maximumFractionDigits: 2 })}`;
}

// Suggests money that moved between your own accounts, so it can be marked
// as a transfer and left out of income and expenses. Nothing changes until confirmed.
export default function TransferFinder({ month, onChanged }: Props) {
  const [pairs, setPairs] = useState<Pair[] | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  async function find() {
    setLoading(true);
    setMessage('');
    try {
      const res = await fetch(`/api/transfers?month=${month}`);
      const data = await res.json();
      if (!res.ok) { setMessage(data.error ?? 'Error finding transfers'); return; }
      setPairs(data.pairs);
      // Same-currency exact matches are pre-ticked; cross-currency ones are estimates, so they are not.
      setPicked(new Set((data.pairs as Pair[]).map((p, i) => (p.crossCurrency ? -1 : i)).filter(i => i >= 0)));
    } finally {
      setLoading(false);
    }
  }

  async function confirm() {
    if (!pairs) return;
    const ids = pairs.flatMap((p, i) => (picked.has(i) ? [p.out.id, p.in.id] : []));
    if (!ids.length) return;
    setLoading(true);
    try {
      const res = await fetch('/api/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      if (!res.ok) { setMessage(data.error ?? 'Error marking transfers'); return; }
      setMessage(`Marked ${data.updated} lines as transfers.`);
      setPairs(null);
      onChanged();
    } finally {
      setLoading(false);
    }
  }

  function toggle(i: number) {
    setPicked(prev => { const n = new Set(prev); n.has(i) ? n.delete(i) : n.add(i); return n; });
  }

  return (
    <div className="card p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-700">Transfers between your own accounts</h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Finds money that left one source and arrived in another within 4 days. Needs the source set on upload.
          </p>
        </div>
        <button onClick={find} disabled={loading}
          className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 disabled:opacity-40">
          {loading ? 'Working...' : 'Find transfers'}
        </button>
      </div>

      {message && <p className="text-xs text-gray-600">{message}</p>}

      {pairs && pairs.length === 0 && (
        <p className="text-xs text-gray-500">No likely transfers found for this month.</p>
      )}

      {pairs && pairs.length > 0 && (
        <>
          <div className="border border-gray-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 text-gray-500">
                <tr>
                  <th className="px-3 py-2 w-8"></th>
                  <th className="px-3 py-2 text-left">Money out</th>
                  <th className="px-3 py-2 text-left">Money in</th>
                  <th className="px-3 py-2 text-left">Match</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {pairs.map((p, i) => (
                  <tr key={`${p.out.id}-${p.in.id}`}>
                    <td className="px-3 py-2">
                      <input type="checkbox" checked={picked.has(i)} onChange={() => toggle(i)}
                        className="w-4 h-4 rounded accent-indigo-600 cursor-pointer" />
                    </td>
                    <td className="px-3 py-2">
                      <span className="text-rose-600 font-medium">{money(p.out)}</span>
                      <span className="text-gray-500"> · {p.out.source || p.out.currency} · {formatDate(p.out.date)}</span>
                      <span dir="auto" className="block text-gray-500 truncate max-w-[260px]">{p.out.description}</span>
                    </td>
                    <td className="px-3 py-2">
                      <span className="text-emerald-600 font-medium">{money(p.in)}</span>
                      <span className="text-gray-500"> · {p.in.source || p.in.currency} · {formatDate(p.in.date)}</span>
                      <span dir="auto" className="block text-gray-500 truncate max-w-[260px]">{p.in.description}</span>
                    </td>
                    <td className="px-3 py-2 text-gray-600">
                      {p.crossCurrency ? 'Estimate: amounts match after conversion' : 'Exact amount'}
                      {p.daysApart > 0 ? `, ${p.daysApart} day${p.daysApart > 1 ? 's' : ''} apart` : ', same day'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button onClick={confirm} disabled={loading || picked.size === 0}
            className="self-start px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-xl hover:bg-emerald-700 disabled:opacity-40">
            Mark {picked.size} ticked pair{picked.size === 1 ? '' : 's'} as transfers
          </button>
        </>
      )}
    </div>
  );
}
