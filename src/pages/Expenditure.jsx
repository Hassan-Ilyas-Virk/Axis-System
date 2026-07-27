import { useState } from 'react';
import { api } from '../api.js';

const TYPES = ['Petty Cash', 'Procurement Bill', 'Utility Bill'];
const NEEDS_DESCRIPTION = ['Procurement Bill', 'Utility Bill'];
const EMPTY = {
  amount: '',
  transaction_date: '',
  type: 'Petty Cash',
  description: '',
};

const inp =
  'w-full rounded-lg border border-slate-300 px-3 py-2 focus:ring-2 focus:ring-rose-400 focus:outline-none';

export default function Expenditure({ reloadBalance }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setOk(false);
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setOk(false);
    try {
      await api.addExpenditure(form);
      setForm(EMPTY);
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
