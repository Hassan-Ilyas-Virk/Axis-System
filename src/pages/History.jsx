import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, money, formatDate } from '../api.js';
import { useAuth, can } from '../auth.jsx';

const KIND_TABS = [
  ['all', 'Both'],
  ['income', 'Income'],
  ['expenditure', 'Expenditure'],
];

// Clickable pills for the inventory items linked to a procurement expenditure.
function ItemChips({ items, onOpen }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          onClick={() => onOpen(it)}
          title="View item details"
          className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
        >
          {it.item_name}
        </button>
      ))}
    </div>
  );
}

// Popup showing the full detail of one inventory item.
function ItemModal({ item, onClose }) {
  if (!item) return null;
  const rows = [
    ['Classification', item.class_type],
    ['Part no.', item.part_no],
    ['Serial no.', item.serial_no],
    ['Bill no.', item.bill_no],
    [
      'Purchased',
      item.purchase_date ? formatDate(item.purchase_date).split(',')[0] : null,
    ],
  ].filter(([, v]) => v);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-lg max-w-md w-full p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold text-slate-900 break-words">
            {item.item_name}
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-2xl leading-none"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <dl className="mt-3 space-y-2 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <dt className="w-28 shrink-0 text-slate-400">{k}</dt>
              <dd className="text-slate-700 break-words">{v}</dd>
            </div>
          ))}
          {item.description && (
            <div>
              <dt className="text-slate-400 mb-1">Description</dt>
              <dd className="text-slate-700 whitespace-pre-wrap break-words">
                {item.description}
              </dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}
const PERIODS = [
  ['all', 'All time'],
  ['week', 'This week'],
  ['month', 'This month'],
  ['custom', 'Custom range'],
];

export default function History({ reloadBalance }) {
  const { user } = useAuth();
  const role = user.role;
  const [sp, setSp] = useSearchParams();
  const filter = sp.get('filter') || 'all';
  const range = sp.get('range') || 'all';
  const start = sp.get('start') || '';
  const end = sp.get('end') || '';
  const page = Math.max(1, parseInt(sp.get('page') || '1', 10));

  const [data, setData] = useState({
    items: [],
    total: 0,
    page: 1,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [activeItem, setActiveItem] = useState(null);

  // Local state for the date-range form (applied on submit, like the old page).
  const [rangeSel, setRangeSel] = useState(range);
  const [fromV, setFromV] = useState(start);
  const [toV, setToV] = useState(end);
  useEffect(() => {
    setRangeSel(range);
    setFromV(start);
    setToV(end);
  }, [range, start, end]);

  const load = async () => {
    setLoading(true);
    try {
      setData(await api.history({ filter, range, start, end, page }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, range, start, end, page]);

  // Merge params, dropping empties so the URL stays clean.
  const update = (patch) =>
    setSp((prev) => {
      const next = { ...Object.fromEntries(prev), ...patch };
      Object.keys(next).forEach((k) => {
        if (next[k] === '' || next[k] == null) delete next[k];
      });
      return next;
    });

  const applyDates = (e) => {
    e.preventDefault();
    update({ range: rangeSel, start: fromV, end: toV, page: 1 });
  };
  const reset = () => update({ range: 'all', start: '', end: '', page: 1 });

  const remove = async (kind, id) => {
    await api.remove(kind, id);
    load();
    reloadBalance();
  };

  const kindTab = 'flex-1 sm:flex-none px-3 py-1 rounded-md text-sm font-medium';

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Transaction History
        </h2>

        <div className="flex w-full sm:w-auto gap-1 bg-slate-100 rounded-lg p-1">
          {KIND_TABS.map(([key, label]) => (
            <button
              key={key}
              onClick={() => update({ filter: key, page: 1 })}
              className={`${kindTab} ${
                filter === key
                  ? 'bg-white shadow-sm text-indigo-600'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={applyDates}
        className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3 mb-5 pb-5 border-b border-slate-100"
      >
        <div className="w-full sm:w-auto">
          <label className="block text-xs font-medium text-slate-500 mb-1">
            Period
          </label>
          <select
            value={rangeSel}
            onChange={(e) => setRangeSel(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white text-sm"
          >
            {PERIODS.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-3">
          <div className="flex-1 sm:flex-none">
            <label className="block text-xs font-medium text-slate-500 mb-1">
              From
            </label>
            <input
              type="date"
              value={fromV}
              onChange={(e) => setFromV(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex-1 sm:flex-none">
            <label className="block text-xs font-medium text-slate-500 mb-1">
              To
            </label>
            <input
              type="date"
              value={toV}
              onChange={(e) => setToV(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="flex gap-3">
          <button
            type="submit"
            className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={reset}
            className="flex-1 sm:flex-none px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-600 hover:bg-slate-50"
          >
            Reset
          </button>
        </div>
      </form>
      <p className="text-xs text-slate-400 -mt-3 mb-4">
        For a custom range, pick “Custom range” and set From / To. Presets ignore
        the date boxes.
      </p>

      {/* Desktop / tablet: table */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b border-slate-200">
              <th className="py-2 pr-3 font-medium">Date</th>
              <th className="py-2 pr-3 font-medium">Kind</th>
              <th className="py-2 pr-3 font-medium">Type</th>
              <th className="py-2 pr-3 font-medium">Details</th>
              <th className="py-2 pr-3 font-medium text-right">Amount</th>
              <th className="py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6" className="py-6 text-center text-slate-400">
                  Loading…
                </td>
              </tr>
            ) : data.items.length === 0 ? (
              <tr>
                <td colSpan="6" className="py-6 text-center text-slate-400">
                  No transactions.
                </td>
              </tr>
            ) : (
              data.items.map((item) => {
                const isIncome = item.kind === 'income';
                const details =
                  [item.source, item.items_list, item.description]
                    .filter(Boolean)
                    .join(' · ') || '—';
                const canDelete = isIncome
                  ? can.editIncome(role)
                  : can.editExpenditure(role);
                return (
                  <tr
                    key={item.id}
                    className="border-b border-slate-100 align-top"
                  >
                    <td className="py-2 pr-3 text-slate-500 whitespace-nowrap">
                      {formatDate(item.transaction_date)}
                    </td>
                    <td className="py-2 pr-3">
                      {isIncome ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                          Income
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-700">
                          Expenditure
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3">{item.type}</td>
                    <td className="py-2 pr-3 text-slate-500">
                      {!(details === '—' && item.items?.length) && details}
                      <ItemChips items={item.items} onOpen={setActiveItem} />
                    </td>
                    <td
                      className={`py-2 pr-3 text-right font-semibold whitespace-nowrap ${
                        isIncome ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isIncome ? '+' : '−'}
                      {money(item.amount)}
                    </td>
                    <td className="py-2 text-right">
                      {canDelete && (
                        <button
                          onClick={() => remove(item.kind, item.id)}
                          className="text-slate-400 hover:text-rose-600 text-lg leading-none"
                          title="Delete"
                        >
                          ×
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile: cards */}
      <div className="sm:hidden">
        {loading ? (
          <p className="py-6 text-center text-slate-400 text-sm">Loading…</p>
        ) : data.items.length === 0 ? (
          <p className="py-6 text-center text-slate-400 text-sm">
            No transactions.
          </p>
        ) : (
          <ul className="space-y-3">
            {data.items.map((item) => {
              const isIncome = item.kind === 'income';
              const details =
                [item.source, item.items_list, item.description]
                  .filter(Boolean)
                  .join(' · ') || '—';
              const canDelete = isIncome
                ? can.editIncome(role)
                : can.editExpenditure(role);
              return (
                <li
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {isIncome ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                          Income
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-700">
                          Expenditure
                        </span>
                      )}
                      <p className="mt-1 font-medium text-slate-800">
                        {item.type}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-semibold whitespace-nowrap ${
                          isIncome ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {isIncome ? '+' : '−'}
                        {money(item.amount)}
                      </p>
                      {canDelete && (
                        <button
                          onClick={() => remove(item.kind, item.id)}
                          className="mt-1 text-xs text-slate-400 hover:text-rose-600 font-medium"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-400">
                    {formatDate(item.transaction_date)}
                  </p>
                  {details !== '—' && (
                    <p className="mt-1 text-sm text-slate-500 break-words">
                      {details}
                    </p>
                  )}
                  <ItemChips items={item.items} onOpen={setActiveItem} />
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between mt-4 text-sm">
        <span className="text-slate-500">
          Page {data.page} of {data.total_pages} · {data.total} total
        </span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => update({ page: page - 1 })}
            className="px-3 py-1.5 rounded-lg border border-slate-300 enabled:hover:bg-slate-50 disabled:text-slate-300 disabled:border-slate-200"
          >
            Prev
          </button>
          <button
            disabled={page >= data.total_pages}
            onClick={() => update({ page: page + 1 })}
            className="px-3 py-1.5 rounded-lg border border-slate-300 enabled:hover:bg-slate-50 disabled:text-slate-300 disabled:border-slate-200"
          >
            Next
          </button>
        </div>
      </div>

      <ItemModal item={activeItem} onClose={() => setActiveItem(null)} />
    </section>
  );
}
