import { useEffect, useState } from 'react';
import { api, CLASS_TYPES } from '../api.js';

const TYPES = ['Petty Cash', 'Procurement Bill', 'Utility Bill'];
const NEEDS_DESCRIPTION = ['Procurement Bill', 'Utility Bill'];
const EMPTY = {
  amount: '',
  transaction_date: '',
  type: 'Petty Cash',
  description: '',
};

const NEW_ITEM = {
  item_name: '',
  part_no: '',
  serial_no: '',
  description: '',
  class_type: 'Consumable',
};

const inp =
  'w-full rounded-lg border border-slate-300 px-3 py-2 focus:ring-2 focus:ring-rose-400 focus:outline-none';

export default function Expenditure({ reloadBalance }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [saving, setSaving] = useState(false);

  // Procurement ↔ inventory linking.
  const [inventory, setInventory] = useState([]);
  const [invLoading, setInvLoading] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [showNewItem, setShowNewItem] = useState(false);
  const [newItem, setNewItem] = useState(NEW_ITEM);
  const [creatingItem, setCreatingItem] = useState(false);
  const [itemError, setItemError] = useState('');
  const [itemQuery, setItemQuery] = useState('');

  const isProcurement = form.type === 'Procurement Bill';

  const q = itemQuery.trim().toLowerCase();
  const shownItems = q
    ? inventory.filter((it) =>
        [it.item_name, it.part_no, it.serial_no]
          .filter(Boolean)
          .some((v) => v.toLowerCase().includes(q))
      )
    : inventory;

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setOk(false);
    setError('');
  };

  // Load the inventory list the first time Procurement Bill is selected.
  useEffect(() => {
    if (!isProcurement || inventory.length || invLoading) return;
    let cancelled = false;
    setInvLoading(true);
    api
      .listInventory()
      .then(({ items }) => {
        if (!cancelled) setInventory(items);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setInvLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isProcurement]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleItem = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const setNew = (key) => (e) =>
    setNewItem((n) => ({ ...n, [key]: e.target.value }));

  // Create an inventory item inline, then check it in the current bill.
  const addNewItem = async () => {
    setCreatingItem(true);
    setItemError('');
    try {
      const { item } = await api.createInventory(newItem);
      setInventory((list) =>
        [...list, item].sort((a, b) => a.item_name.localeCompare(b.item_name))
      );
      setSelected((prev) => new Set(prev).add(item.id));
      setNewItem(NEW_ITEM);
      setShowNewItem(false);
    } catch (err) {
      setItemError(err.message);
    } finally {
      setCreatingItem(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setOk(false);
    try {
      await api.addExpenditure({
        ...form,
        inventory_items: isProcurement ? [...selected] : [],
      });
      setForm(EMPTY);
      setSelected(new Set());
      setShowNewItem(false);
      setOk(true);
      reloadBalance();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-4"
    >
      <h2 className="text-lg font-semibold text-rose-700 flex items-center gap-2">
        <span className="inline-block w-2 h-2 rounded-full bg-rose-500" /> Log
        Expenditure
      </h2>

      {ok && (
        <p className="text-sm text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2">
          Expenditure recorded.
        </p>
      )}
      {error && (
        <p className="text-sm text-rose-700 bg-rose-50 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <div>
        <label className="block text-sm font-medium mb-1">Amount</label>
        <input
          name="amount"
          type="number"
          step="0.01"
          min="0.01"
          required
          value={form.amount}
          onChange={set('amount')}
          className={inp}
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">
          Date of Transaction
        </label>
        <input
          name="transaction_date"
          type="datetime-local"
          required
          value={form.transaction_date}
          onChange={set('transaction_date')}
          className={inp}
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Type</label>
        <select
          name="type"
          required
          value={form.type}
          onChange={set('type')}
          className={`${inp} bg-white`}
        >
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {NEEDS_DESCRIPTION.includes(form.type) && (
        <div>
          <label className="block text-sm font-medium mb-1">Description</label>
          <textarea
            name="description"
            rows="2"
            placeholder="What is this bill for?"
            value={form.description}
            onChange={set('description')}
            className={inp}
          />
        </div>
      )}

      {/* Procurement: link inventory items */}
      {isProcurement && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <label className="text-sm font-medium text-slate-700">
              Procured items
              {selected.size > 0 && (
                <span className="ml-2 text-xs font-normal text-slate-400">
                  {selected.size} selected
                </span>
              )}
            </label>
            <button
              type="button"
              onClick={() => {
                setShowNewItem((v) => !v);
                setItemError('');
              }}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              {showNewItem ? 'Close' : '+ Add New Item'}
            </button>
          </div>

          {/* Inline new-item creator */}
          {showNewItem && (
            <div className="rounded-lg border border-indigo-200 bg-white p-3 space-y-2">
              {itemError && (
                <p className="text-xs text-rose-700 bg-rose-50 rounded px-2 py-1">
                  {itemError}
                </p>
              )}
              <input
                value={newItem.item_name}
                onChange={setNew('item_name')}
                placeholder="Item name *"
                className={`${inp} text-sm`}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={newItem.part_no}
                  onChange={setNew('part_no')}
                  placeholder="Part no."
                  className={`${inp} text-sm`}
                />
                <input
                  value={newItem.serial_no}
                  onChange={setNew('serial_no')}
                  placeholder="Serial no."
                  className={`${inp} text-sm`}
                />
              </div>
              <select
                value={newItem.class_type}
                onChange={setNew('class_type')}
                className={`${inp} text-sm bg-white`}
              >
                {CLASS_TYPES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                value={newItem.description}
                onChange={setNew('description')}
                placeholder="Description (optional)"
                className={`${inp} text-sm`}
              />
              <button
                type="button"
                onClick={addNewItem}
                disabled={creatingItem || !newItem.item_name.trim()}
                className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium py-2"
              >
                {creatingItem ? 'Adding…' : 'Add & select'}
              </button>
            </div>
          )}

          {/* Existing inventory checklist */}
          {invLoading ? (
            <p className="text-sm text-slate-400">Loading inventory…</p>
          ) : inventory.length === 0 ? (
            <p className="text-sm text-slate-400">
              No inventory items yet — add one above.
            </p>
          ) : (
            <>
              <input
                type="text"
                value={itemQuery}
                onChange={(e) => setItemQuery(e.target.value)}
                placeholder="Search items…"
                className={`${inp} text-sm`}
              />
              {shownItems.length === 0 ? (
                <p className="text-sm text-slate-400">No items match.</p>
              ) : (
                <ul className="max-h-52 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                  {shownItems.map((it) => (
                <li key={it.id}>
                  <label className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={selected.has(it.id)}
                      onChange={() => toggleItem(it.id)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-400"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium text-slate-700">
                        {it.item_name}
                      </span>
                      {(it.part_no || it.serial_no) && (
                        <span className="text-slate-400">
                          {' '}
                          · {[it.part_no, it.serial_no].filter(Boolean).join(' / ')}
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-slate-400 shrink-0">
                      {it.class_type}
                    </span>
                  </label>
                </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="w-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-semibold rounded-lg py-2.5 transition"
      >
        {saving ? 'Saving…' : 'Add Expenditure'}
      </button>
    </form>
  );
}
