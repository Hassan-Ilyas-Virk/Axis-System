import { useEffect, useState } from 'react';
import { api, CLASS_TYPES, formatDate } from '../api.js';
import { useAuth, can } from '../auth.jsx';

const inp =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none';

const CLASS_BADGE = {
  'Non Consumable': 'bg-sky-100 text-sky-700',
  'Semi Consumable': 'bg-amber-100 text-amber-700',
  Consumable: 'bg-rose-100 text-rose-700',
};

const EMPTY = {
  item_name: '',
  part_no: '',
  serial_no: '',
  description: '',
  purchase_date: '',
  bill_no: '',
  class_type: 'Consumable',
};

// A date value from the API is an ISO string; the <input type=date> wants
// YYYY-MM-DD. Empty/invalid → ''.
const toDateInput = (v) => (v ? new Date(v).toISOString().slice(0, 10) : '');

export default function Inventory() {
  const { user } = useAuth();
  const canManage = can.manageInventory(user.role);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  // null = closed, 'new' = create, or an item id = editing that row.
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = async (search = '') => {
    setLoading(true);
    try {
      const { items } = await api.listInventory(search);
      setItems(items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const runSearch = (e) => {
    e.preventDefault();
    load(q.trim());
  };

  const openNew = () => {
    setForm(EMPTY);
    setEditing('new');
    setError('');
  };

  const openEdit = (it) => {
    setForm({
      item_name: it.item_name || '',
      part_no: it.part_no || '',
      serial_no: it.serial_no || '',
      description: it.description || '',
      purchase_date: toDateInput(it.purchase_date),
      bill_no: it.bill_no || '',
      class_type: it.class_type || 'Consumable',
    });
    setEditing(it.id);
    setError('');
  };

  const cancel = () => {
    setEditing(null);
    setError('');
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing === 'new') await api.createInventory(form);
      else await api.updateInventory(editing, form);
      setEditing(null);
      await load(q.trim());
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!confirm('Delete this inventory item?')) return;
    await api.deleteInventory(id);
    load(q.trim());
  };

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-semibold text-slate-900">Inventory</h2>
        {canManage && editing === null && (
          <button
            onClick={openNew}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
          >
            + Add Item
          </button>
        )}
      </div>

      <form onSubmit={runSearch} className="flex gap-2 mb-5">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, part no. or serial no."
          className={inp}
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-600 hover:bg-slate-50 whitespace-nowrap"
        >
          Search
        </button>
      </form>

      {/* Create / edit form */}
      {editing !== null && (
        <form
          onSubmit={save}
          className="mb-6 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3"
        >
          <p className="text-sm font-semibold text-indigo-700">
            {editing === 'new' ? 'New inventory item' : 'Edit item'}
          </p>
          {error && (
            <p className="text-sm text-rose-700 bg-rose-50 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Item name *
              </label>
              <input
                required
                value={form.item_name}
                onChange={set('item_name')}
                className={inp}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Classification *
              </label>
              <select
                required
                value={form.class_type}
                onChange={set('class_type')}
                className={`${inp} bg-white`}
              >
                {CLASS_TYPES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Purchase date
              </label>
              <input
                type="date"
                value={form.purchase_date}
                onChange={set('purchase_date')}
                className={inp}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Part no.
              </label>
              <input
                value={form.part_no}
                onChange={set('part_no')}
                className={inp}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Serial no.
              </label>
              <input
                value={form.serial_no}
                onChange={set('serial_no')}
                className={inp}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Bill no.
              </label>
              <input
                value={form.bill_no}
                onChange={set('bill_no')}
                className={inp}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Description
              </label>
              <textarea
                rows="2"
                value={form.description}
                onChange={set('description')}
                className={inp}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium"
            >
              {saving ? 'Saving…' : editing === 'new' ? 'Create' : 'Save'}
            </button>
            <button
              type="button"
              onClick={cancel}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Desktop table */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b border-slate-200">
              <th className="py-2 pr-3 font-medium">Item</th>
              <th className="py-2 pr-3 font-medium">Class</th>
              <th className="py-2 pr-3 font-medium">Part / Serial</th>
              <th className="py-2 pr-3 font-medium">Bill</th>
              <th className="py-2 pr-3 font-medium">Purchased</th>
              {canManage && <th className="py-2 font-medium" />}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6" className="py-6 text-center text-slate-400">
                  Loading…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan="6" className="py-6 text-center text-slate-400">
                  No inventory items.
                </td>
              </tr>
            ) : (
              items.map((it) => (
                <tr key={it.id} className="border-b border-slate-100 align-top">
                  <td className="py-2 pr-3">
                    <p className="font-medium text-slate-800">{it.item_name}</p>
                    {it.description && (
                      <p className="text-xs text-slate-400 max-w-xs truncate">
                        {it.description}
                      </p>
                    )}
                  </td>
                  <td className="py-2 pr-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        CLASS_BADGE[it.class_type] || 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {it.class_type}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-slate-500">
                    {[it.part_no, it.serial_no].filter(Boolean).join(' / ') || '—'}
                  </td>
                  <td className="py-2 pr-3 text-slate-500">
                    {it.bill_no || '—'}
                  </td>
                  <td className="py-2 pr-3 text-slate-500 whitespace-nowrap">
                    {it.purchase_date
                      ? formatDate(it.purchase_date).split(',')[0]
                      : '—'}
                  </td>
                  {canManage && (
                    <td className="py-2 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEdit(it)}
                        className="text-slate-400 hover:text-indigo-600 text-xs font-medium mr-3"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => remove(it.id)}
                        className="text-slate-400 hover:text-rose-600 text-lg leading-none"
                        title="Delete"
                      >
                        ×
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="sm:hidden">
        {loading ? (
          <p className="py-6 text-center text-slate-400 text-sm">Loading…</p>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-slate-400 text-sm">
            No inventory items.
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((it) => (
              <li key={it.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800 break-words">
                      {it.item_name}
                    </p>
                    <span
                      className={`mt-1 inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        CLASS_BADGE[it.class_type] || 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {it.class_type}
                    </span>
                  </div>
                  {canManage && (
                    <div className="text-right shrink-0 space-y-1">
                      <button
                        onClick={() => openEdit(it)}
                        className="block text-xs text-slate-500 hover:text-indigo-600 font-medium"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => remove(it.id)}
                        className="block text-xs text-slate-400 hover:text-rose-600 font-medium"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
                {(it.part_no || it.serial_no) && (
                  <p className="mt-2 text-xs text-slate-500">
                    {[it.part_no, it.serial_no].filter(Boolean).join(' / ')}
                  </p>
                )}
                {it.description && (
                  <p className="mt-1 text-sm text-slate-500 break-words">
                    {it.description}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
