'use client';
import { useState, useMemo } from 'react';
import { Transaction, ENTITIES, ENTITY_LABELS, ENTITY_BADGE } from '@/types';
import { formatDate, formatCurrency } from '@/lib/utils';
import { CategoryOption } from '@/hooks/useCategories';

interface EditState {
  date: string;
  description: string;
  amount: string;
  category: string;
  notes: string;
  entity: string;
  plMonth: string;
}

type SortField = 'date' | 'amount' | 'category';

interface Props {
  transactions: Transaction[];
  currency: string;
  categoryOptions: CategoryOption[];
  onUpdate: (id: string, data: Partial<Transaction>) => void;
  onDelete: (id: string) => void;
  onDeleteMany: (ids: string[]) => void;
  onBulkUpdate: (ids: string[], data: Partial<Transaction>) => void;
  onClassify: () => void;
  classifying: boolean;
}

export default function TransactionTable({
  transactions, currency, categoryOptions, onUpdate, onDelete, onDeleteMany, onBulkUpdate, onClassify, classifying,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editState, setEditState] = useState<EditState>({ date: '', description: '', amount: '', category: '', notes: '', entity: 'business', plMonth: '' });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [quickNoteId, setQuickNoteId] = useState<string | null>(null);
  const [quickNoteText, setQuickNoteText] = useState('');
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterEntity, setFilterEntity] = useState('');
  const [filterSource, setFilterSource] = useState('');
  const sources = useMemo(
    () => Array.from(new Set(transactions.map(t => t.source).filter(Boolean))).sort(),
    [transactions],
  );
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const visible = useMemo(() => {
    let list = [...transactions];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(t =>
        t.description.toLowerCase().includes(q) ||
        (t.notes ?? '').toLowerCase().includes(q)
      );
    }
    if (filterCategory) {
      list = filterCategory === '__none__'
        ? list.filter(t => !t.category)
        : list.filter(t => t.category === filterCategory);
    }
    if (filterEntity) list = list.filter(t => (t.entity || 'business') === filterEntity);
    if (filterSource) {
      list = filterSource === '__none__' ? list.filter(t => !t.source) : list.filter(t => t.source === filterSource);
    }
    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') cmp = a.date.localeCompare(b.date);
      else if (sortField === 'amount') cmp = a.amount - b.amount;
      else if (sortField === 'category') cmp = (a.category ?? '').localeCompare(b.category ?? '');
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [transactions, search, filterCategory, filterEntity, filterSource, sortField, sortDir]);

  function toggleSort(field: SortField) {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  }

  function sortIcon(field: SortField) {
    if (sortField !== field) return <span className="text-gray-300 ms-1">↕</span>;
    return <span className="text-indigo-500 ms-1">{sortDir === 'asc' ? '↑' : '↓'}</span>;
  }

  const uncategorized = transactions.filter(t => !t.category).length;
  const allSelected = visible.length > 0 && visible.every(t => selected.has(t.id));
  const someSelected = selected.size > 0;

  function toggleOne(id: string) {
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(visible.map(t => t.id)));
  }
  function handleDeleteSelected() {
    if (!confirm(`Delete ${selected.size} transactions?`)) return;
    onDeleteMany(Array.from(selected));
    setSelected(new Set());
  }

  function startEdit(t: Transaction) {
    setEditingId(t.id);
    setQuickNoteId(null);
    setEditState({
      date: t.date.slice(0, 10),
      description: t.description,
      amount: String(t.amount),
      category: t.category,
      notes: t.notes ?? '',
      entity: t.entity || 'business',
      plMonth: t.plMonth ?? '',
    });
  }

  function saveEdit(id: string) {
    const amount = parseFloat(editState.amount);
    if (isNaN(amount)) return;
    onUpdate(id, {
      date: new Date(editState.date).toISOString(),
      description: editState.description,
      amount,
      category: editState.category,
      notes: editState.notes,
      entity: editState.entity,
      plMonth: editState.plMonth,
    });
    setEditingId(null);
  }

  function openQuickNote(t: Transaction) {
    setQuickNoteId(t.id);
    setQuickNoteText(t.notes ?? '');
    setEditingId(null);
  }

  function saveQuickNote(id: string) {
    onUpdate(id, { notes: quickNoteText });
    setQuickNoteId(null);
  }

  if (transactions.length === 0) {
    return (
      <div className="card p-8 text-center text-gray-400 text-sm">
        No transactions for this month. Upload a CSV file or paste bank data.
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      {/* Toolbar */}
      <div className="px-5 py-3 border-b border-gray-100 flex flex-col gap-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-semibold text-gray-700">
              Transactions ({visible.length}{visible.length !== transactions.length ? ` of ${transactions.length}` : ''})
            </h3>
            {someSelected && <span className="text-xs text-indigo-600 font-medium">{selected.size} selected</span>}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {someSelected && (
              <select
                value=""
                onChange={e => {
                  if (!e.target.value) return;
                  onBulkUpdate(Array.from(selected), { entity: e.target.value });
                  setSelected(new Set());
                }}
                className="border border-indigo-200 text-indigo-700 rounded-lg px-2 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-300"
                title="Set who the selected lines belong to"
              >
                <option value="">Mark selected as…</option>
                {ENTITIES.map(e => <option key={e} value={e}>{ENTITY_LABELS[e]}</option>)}
              </select>
            )}
            {someSelected && (
              <button onClick={handleDeleteSelected}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 text-white text-xs font-medium rounded-lg hover:bg-rose-700 transition-colors">
                🗑️ Delete selected ({selected.size})
              </button>
            )}
            {uncategorized > 0 && (
              <button onClick={onClassify} disabled={classifying}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                {classifying
                  ? <><div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />Classifying...</>
                  : <>✨ Auto Classify ({uncategorized})</>}
              </button>
            )}
          </div>
        </div>

        {/* Search + filter row */}
        <div className="flex gap-2 flex-wrap">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="🔍 Search by description or note..."
            dir="auto"
            className="flex-1 min-w-[180px] border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-300"
          />
          <select
            value={filterCategory}
            onChange={e => setFilterCategory(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-300"
          >
            <option value="">All Categories</option>
            <option value="__none__">No category</option>
            {categoryOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select
            value={filterEntity}
            onChange={e => setFilterEntity(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-300"
          >
            <option value="">All entities</option>
            {ENTITIES.map(e => <option key={e} value={e}>{ENTITY_LABELS[e]}</option>)}
          </select>
          {sources.length > 0 && (
            <select
              value={filterSource}
              onChange={e => setFilterSource(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-300"
            >
              <option value="">All sources</option>
              <option value="__none__">No source</option>
              {sources.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          )}
          {(search || filterCategory || filterEntity || filterSource) && (
            <button onClick={() => { setSearch(''); setFilterCategory(''); setFilterEntity(''); setFilterSource(''); }}
              className="text-xs text-gray-400 hover:text-rose-500 px-2 transition-colors">
              ✕ Clear
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-xs text-gray-500 font-medium">
              <th className="px-3 py-3 w-10">
                <input type="checkbox" checked={allSelected} onChange={toggleAll}
                  className="w-4 h-4 rounded accent-indigo-600 cursor-pointer" title="Select all" />
              </th>
              <th className="px-4 py-3 text-left cursor-pointer select-none hover:text-indigo-600"
                onClick={() => toggleSort('date')}>
                Date {sortIcon('date')}
              </th>
              <th className="px-4 py-3 text-left">Description</th>
              <th className="px-4 py-3 text-left cursor-pointer select-none hover:text-indigo-600"
                onClick={() => toggleSort('amount')}>
                Amount {sortIcon('amount')}
              </th>
              <th className="px-4 py-3 text-left cursor-pointer select-none hover:text-indigo-600"
                onClick={() => toggleSort('category')}>
                Category {sortIcon('category')}
              </th>
              <th className="px-4 py-3 text-left">Belongs to</th>
              <th className="px-4 py-3 text-center w-28">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {visible.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-gray-400 text-xs">
                  No transactions match your search
                </td>
              </tr>
            )}
            {visible.map(t => (
              <>
                <tr key={t.id} className={`tx-row ${selected.has(t.id) ? 'bg-indigo-50' : ''}`}>
                  <td className="px-3 py-2.5">
                    <input type="checkbox" checked={selected.has(t.id)} onChange={() => toggleOne(t.id)}
                      className="w-4 h-4 rounded accent-indigo-600 cursor-pointer" />
                  </td>

                  {editingId === t.id ? (
                    <>
                      <td className="px-4 py-2">
                        <input type="date" value={editState.date}
                          onChange={e => setEditState(s => ({ ...s, date: e.target.value }))}
                          className="date-input border border-gray-300 rounded-md px-2 py-1 text-xs w-32" />
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex flex-col gap-1">
                          <input value={editState.description}
                            onChange={e => setEditState(s => ({ ...s, description: e.target.value }))}
                            className="border border-gray-300 rounded-md px-2 py-1 text-xs w-full min-w-[160px]" dir="auto" />
                          <input value={editState.notes}
                            onChange={e => setEditState(s => ({ ...s, notes: e.target.value }))}
                            placeholder="Note (optional)"
                            className="border border-gray-200 rounded-md px-2 py-1 text-xs w-full text-gray-500" dir="auto" />
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <input type="number" value={editState.amount}
                          onChange={e => setEditState(s => ({ ...s, amount: e.target.value }))}
                          className="ltr-field border border-gray-300 rounded-md px-2 py-1 text-xs w-24" step="0.01" />
                      </td>
                      <td className="px-4 py-2">
                        <select value={editState.category}
                          onChange={e => setEditState(s => ({ ...s, category: e.target.value }))}
                          className="border border-gray-300 rounded-md px-2 py-1 text-xs">
                          <option value="">No category</option>
                          {categoryOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex flex-col gap-1">
                          <select value={editState.entity}
                            onChange={e => setEditState(s => ({ ...s, entity: e.target.value }))}
                            className="border border-gray-300 rounded-md px-2 py-1 text-xs">
                            {ENTITIES.map(e => <option key={e} value={e}>{ENTITY_LABELS[e]}</option>)}
                          </select>
                          <input type="month" value={editState.plMonth}
                            onChange={e => setEditState(s => ({ ...s, plMonth: e.target.value }))}
                            title="Applies to month, if different from the payment month"
                            className="border border-gray-200 rounded-md px-2 py-1 text-xs text-gray-500" />
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex gap-1 justify-center">
                          <button onClick={() => saveEdit(t.id)}
                            className="px-2 py-1 bg-emerald-500 text-white text-xs rounded hover:bg-emerald-600">Save</button>
                          <button onClick={() => setEditingId(null)}
                            className="px-2 py-1 bg-gray-200 text-gray-700 text-xs rounded hover:bg-gray-300">Cancel</button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-2.5 text-gray-600 whitespace-nowrap">{formatDate(t.date)}</td>
                      <td className="px-4 py-2.5 text-gray-800 max-w-[260px]">
                        <span dir="auto" className="block truncate">{t.description}</span>
                        {(t.source || t.plMonth) && (
                          <span className="block text-xs text-gray-400 truncate mt-0.5">
                            {t.source}{t.source && t.plMonth ? ' · ' : ''}{t.plMonth ? `counts in ${t.plMonth}` : ''}
                          </span>
                        )}
                        {t.notes && (
                          <span dir="auto" className="block text-xs text-amber-600 truncate mt-0.5">
                            📝 {t.notes}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 ltr-field whitespace-nowrap font-medium">
                        <span className={t.amount >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                          {t.amount >= 0 ? '+' : ''}{formatCurrency(t.amount, currency)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        {t.category
                          ? <span className="inline-block bg-indigo-50 text-indigo-700 text-xs px-2 py-0.5 rounded-full">{categoryOptions.find(o => o.value === t.category)?.label ?? t.category}</span>
                          : <span className="inline-block bg-amber-50 text-amber-600 text-xs px-2 py-0.5 rounded-full">Uncategorized</span>}
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          value={t.entity || 'business'}
                          onChange={e => onUpdate(t.id, { entity: e.target.value })}
                          className={`text-xs px-2 py-0.5 rounded-full border-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-300 ${ENTITY_BADGE[t.entity || 'business'] ?? ''}`}
                          title="Who this line belongs to. Only Minki's lines count in income and expenses."
                        >
                          {ENTITIES.map(e => <option key={e} value={e}>{ENTITY_LABELS[e]}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex gap-1 justify-center">
                          <button onClick={() => openQuickNote(t)}
                            className={`p-1.5 rounded transition-colors ${t.notes ? 'text-amber-500 hover:bg-amber-50' : 'text-gray-400 hover:text-amber-500 hover:bg-amber-50'}`}
                            title="Add note">📝</button>
                          <button onClick={() => startEdit(t)}
                            className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors" title="Edit">✏️</button>
                          <button onClick={() => onDelete(t.id)}
                            className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors" title="Delete">🗑️</button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>

                {quickNoteId === t.id && (
                  <tr key={`note-${t.id}`} className="bg-amber-50">
                    <td colSpan={7} className="px-5 py-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-amber-700 font-medium whitespace-nowrap">📝 Note:</span>
                        <input
                          value={quickNoteText}
                          onChange={e => setQuickNoteText(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && saveQuickNote(t.id)}
                          placeholder="Add a note for this transaction..."
                          autoFocus
                          className="flex-1 border border-amber-300 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-300 bg-white"
                        />
                        <button onClick={() => saveQuickNote(t.id)}
                          className="px-3 py-1.5 bg-amber-500 text-white text-xs rounded-lg hover:bg-amber-600">Save</button>
                        <button onClick={() => setQuickNoteId(null)}
                          className="px-3 py-1.5 bg-gray-100 text-gray-600 text-xs rounded-lg hover:bg-gray-200">Cancel</button>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
