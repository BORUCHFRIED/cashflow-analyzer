'use client';
import { useState, useRef } from 'react';
import { importStatement } from '@/lib/importer';
import { Currency, ENTITIES, ENTITY_LABELS, SOURCES } from '@/types';

interface ParsedRow {
  date: string;
  description: string;
  amount: number;
}

interface Props {
  currency: string;
  month: string;
  onClose: () => void;
  onSuccess: () => void;
}

type AmountMode = 'auto' | 'all-expenses' | 'all-income' | 'flip';

export default function UploadModal({ currency, month, onClose, onSuccess }: Props) {
  const [tab, setTab] = useState<'file' | 'paste'>('paste');
  const [pasteText, setPasteText] = useState('');
  const [rawPreview, setRawPreview] = useState<ParsedRow[]>([]);
  const [amountMode, setAmountMode] = useState<AmountMode>('auto');
  const [parseError, setParseError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const sourceOptions = SOURCES[currency as Currency] ?? [];
  const [source, setSource] = useState('');
  const [entity, setEntity] = useState('business');
  const [plMonth, setPlMonth] = useState('');
  const [mapping, setMapping] = useState('');
  const [skippedLines, setSkippedLines] = useState(0);
  const [doneMessage, setDoneMessage] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  function applyMode(rows: ParsedRow[], mode: AmountMode): ParsedRow[] {
    return rows.map(r => {
      switch (mode) {
        case 'all-expenses': return { ...r, amount: -Math.abs(r.amount) };
        case 'all-income':   return { ...r, amount:  Math.abs(r.amount) };
        case 'flip':         return { ...r, amount: -r.amount };
        default:             return r;
      }
    });
  }

  const preview = applyMode(rawPreview, amountMode);

  function parseText(text: string) {
    setParseError('');
    try {
      const result = importStatement(text);
      setMapping(result.mapping);
      setSkippedLines(result.skipped);
      if (result.rows.length === 0) {
        setParseError('No valid rows found. The data needs a date column and an amount (or in / out) column.');
        return;
      }
      setRawPreview(result.rows);
    } catch {
      setParseError('Error parsing data');
    }
  }

  function handleFileRead(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const text = ev.target?.result as string;
      setPasteText(text);
      parseText(text);
    };
    reader.readAsText(file, 'UTF-8');
  }

  async function handleSubmit() {
    if (preview.length === 0) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currency, transactions: preview, month, source, entity, plMonth, skipDuplicates: true }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? 'Error saving transactions');
        return;
      }
      const saved = await res.json() as { count: number; duplicates: number };
      onSuccess();
      if (saved.duplicates > 0) {
        // Stay open so the user sees that some lines were already stored.
        setRawPreview([]);
        setDoneMessage(`Saved ${saved.count} new transactions. Skipped ${saved.duplicates} that were already stored.`);
        return;
      }
      onClose();
    } catch {
      setError('Connection error');
    } finally {
      setLoading(false);
    }
  }

  const MODES: { key: AmountMode; label: string; desc: string }[] = [
    { key: 'auto',         label: 'Auto',         desc: 'Keep amounts as-is (+ income, - expense)' },
    { key: 'all-expenses', label: 'All expenses', desc: 'All amounts are expenses (will become negative)' },
    { key: 'all-income',   label: 'All income',   desc: 'All amounts are income (will become positive)' },
    { key: 'flip',         label: 'Flip signs',   desc: 'Flip + to - and - to +' },
  ];

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800">
            Upload Transactions — {currency}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
        </div>

        <div className="p-6 flex flex-col gap-5">
          {/* Tabs */}
          <div className="flex gap-2">
            {(['paste', 'file'] as const).map(t => (
              <button
                key={t}
                onClick={() => { setTab(t); setRawPreview([]); setParseError(''); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors
                  ${tab === t ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                {t === 'paste' ? '📋 Paste Data' : '📁 Upload File'}
              </button>
            ))}
          </div>

          {/* Where these lines come from */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1 text-xs text-gray-600">
              <span className="font-medium">Source</span>
              <select value={source} onChange={e => setSource(e.target.value)}
                className="border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300">
                <option value="">Not set</option>
                {sourceOptions.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-gray-600">
              <span className="font-medium">Belongs to</span>
              <select value={entity} onChange={e => setEntity(e.target.value)}
                className="border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300">
                {ENTITIES.map(o => <option key={o} value={o}>{ENTITY_LABELS[o]}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-gray-600">
              <span className="font-medium">Applies to month (optional)</span>
              <input type="month" value={plMonth} onChange={e => setPlMonth(e.target.value)}
                className="border border-gray-300 rounded-lg px-2 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300" />
            </label>
          </div>
          <p className="text-xs text-gray-500 -mt-2">
            Set the source so transfers between accounts can be found. Use &quot;Applies to month&quot; only when the
            whole upload was paid late for an earlier month, such as last month&apos;s payroll.
          </p>

          {/* Format hint */}
          <div className="bg-blue-50 rounded-lg p-3 text-xs text-blue-700">
            <strong>Paste a statement table or upload a CSV.</strong> The columns are found by their headers
            (date, description, amount, or separate in / out columns; English or Hebrew).<br />
            With no header row, use: <span className="font-mono text-blue-500">01/03/2026, Rent, -2100</span>
          </div>

          {tab === 'paste' ? (
            <div className="flex flex-col gap-2">
              <textarea
                value={pasteText}
                onChange={e => { setPasteText(e.target.value); setRawPreview([]); setDoneMessage(''); }}
                placeholder="Paste bank data here..."
                className="border border-gray-300 rounded-xl p-3 text-sm font-mono h-40 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-300"
                dir="ltr"
              />
              <button
                onClick={() => parseText(pasteText)}
                disabled={!pasteText.trim()}
                className="self-start px-4 py-2 bg-gray-700 text-white text-sm rounded-lg hover:bg-gray-800 disabled:opacity-40"
              >
                Parse Data
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleFileRead}
                className="block w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-medium hover:file:bg-indigo-100 cursor-pointer"
              />
            </div>
          )}

          {parseError && (
            <div className="bg-rose-50 text-rose-600 text-sm rounded-lg p-3">{parseError}</div>
          )}

          {rawPreview.length > 0 && mapping && (
            <div className="bg-gray-50 text-gray-600 text-xs rounded-lg p-3">
              {mapping}
              {skippedLines > 0 && <> · {skippedLines} lines skipped (headers, totals or unreadable rows)</>}
            </div>
          )}

          {doneMessage && (
            <div className="bg-emerald-50 text-emerald-700 text-sm rounded-lg p-3">{doneMessage}</div>
          )}

          {/* Amount mode selector — shown once we have parsed rows */}
          {rawPreview.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col gap-3">
              <p className="text-sm font-semibold text-amber-800">Amount type in file:</p>
              <div className="grid grid-cols-2 gap-2">
                {MODES.map(m => (
                  <button
                    key={m.key}
                    onClick={() => setAmountMode(m.key)}
                    className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors
                      ${amountMode === m.key
                        ? 'bg-amber-500 border-amber-500 text-white'
                        : 'bg-white border-amber-200 text-amber-800 hover:bg-amber-100'
                      }`}
                  >
                    <div className="font-semibold">{m.label}</div>
                    <div className={`mt-0.5 ${amountMode === m.key ? 'text-amber-100' : 'text-amber-600'}`}>
                      {m.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Preview */}
          {preview.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-gray-700 mb-2">
                Preview — {preview.length} transactions
              </h4>
              <div className="border border-gray-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-gray-500">Date</th>
                      <th className="px-3 py-2 text-left text-gray-500">Description</th>
                      <th className="px-3 py-2 text-left text-gray-500">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {preview.slice(0, 20).map((row, i) => (
                      <tr key={i}>
                        <td className="px-3 py-1.5 text-gray-600 font-mono">
                          {new Date(row.date).toLocaleDateString('en-GB')}
                        </td>
                        <td className="px-3 py-1.5 text-gray-800">{row.description}</td>
                        <td className={`px-3 py-1.5 font-medium font-mono text-left ${row.amount >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {row.amount >= 0 ? '+' : ''}{row.amount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {preview.length > 20 && (
                <p className="text-xs text-gray-400 mt-1">...and {preview.length - 20} more transactions</p>
              )}
            </div>
          )}

          {error && (
            <div className="bg-rose-50 text-rose-600 text-sm rounded-lg p-3">{error}</div>
          )}

          <div className="flex gap-3 justify-end pt-2">
            <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800">
              {doneMessage ? 'Close' : 'Cancel'}
            </button>
            <button
              onClick={handleSubmit}
              disabled={preview.length === 0 || loading}
              className="px-5 py-2 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : `Save ${preview.length} transactions`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
