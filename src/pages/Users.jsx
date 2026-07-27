import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth, ROLES, ROLE_LABELS } from '../auth.jsx';

const inp =
  'w-full rounded-lg border border-slate-300 px-3 py-2 focus:ring-2 focus:ring-indigo-400 focus:outline-none';

const EMPTY = { name: '', email: '', password: '', role: 'user' };

const roleBadge = {
  admin: 'bg-indigo-100 text-indigo-700',
  coo: 'bg-violet-100 text-violet-700',
  manager: 'bg-amber-100 text-amber-700',
  user: 'bg-slate-100 text-slate-600',
};

export default function Users() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [saving, setSaving] = useState(false);

  // Per-row password reset.
  const [pwFor, setPwFor] = useState(null); // user id whose password is being set
  const [pwValue, setPwValue] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { users } = await api.listUsers();
      setUsers(users);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setError('');
    setOk('');
  };

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setOk('');
    try {
      await api.createUser(form);
      setOk(`Account created for ${form.email}.`);
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const changeRole = async (id, role) => {
    setError('');
    try {
      await api.updateUser(id, { role });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (id, email) => {
    setError('');
    if (!window.confirm(`Delete the account for ${email}?`)) return;
    try {
      await api.deleteUser(id);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const openPassword = (id) => {
    setError('');
    setOk('');
    setPwValue('');
    setPwFor(id);
  };

  const cancelPassword = () => {
    setPwFor(null);
    setPwValue('');
  };

  const savePassword = async (id, email) => {
    setError('');
    setOk('');
    setPwBusy(true);
    try {
      await api.updateUser(id, { password: pwValue });
      setOk(`Password updated for ${email}.`);
      cancelPassword();
    } catch (err) {
      setError(err.message);
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Create account */}
      <form
        onSubmit={create}
        className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-4"
      >
        <h2 className="text-lg font-semibold text-slate-900">Create account</h2>

        {ok && (
          <p className="text-sm text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2">
            {ok}
          </p>
        )}
        {error && (
          <p className="text-sm text-rose-700 bg-rose-50 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Name</label>
            <input
              required
              value={form.name}
              onChange={set('name')}
              className={inp}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={set('email')}
              className={inp}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              placeholder="At least 6 characters"
              value={form.password}
              onChange={set('password')}
              className={inp}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Role</label>
            <select
              value={form.role}
              onChange={set('role')}
              className={`${inp} bg-white`}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold rounded-lg px-5 py-2.5 transition"
        >
          {saving ? 'Creating…' : 'Create account'}
        </button>
      </form>

      {/* Existing accounts */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Accounts</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2 pr-3 font-medium">Name</th>
                <th className="py-2 pr-3 font-medium">Email</th>
                <th className="py-2 pr-3 font-medium">Role</th>
                <th className="py-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="4" className="py-6 text-center text-slate-400">
                    Loading…
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isMe = u.id === me.id;
                  return (
                    <tr key={u.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3">
                        {u.name}
                        {isMe && (
                          <span className="ml-2 text-xs text-slate-400">
                            (you)
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-slate-500">{u.email}</td>
                      <td className="py-2 pr-3">
                        {isMe ? (
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${roleBadge[u.role]}`}
                          >
                            {ROLE_LABELS[u.role]}
                          </span>
                        ) : (
                          <select
                            value={u.role}
                            onChange={(e) => changeRole(u.id, e.target.value)}
                            className="rounded-lg border border-slate-300 px-2 py-1 bg-white text-sm"
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="py-2 text-right">
                        {pwFor === u.id ? (
                          <div className="flex items-center justify-end gap-2">
                            <input
                              type="password"
                              autoFocus
                              minLength={6}
                              placeholder="New password"
                              value={pwValue}
                              onChange={(e) => setPwValue(e.target.value)}
                              className="rounded-lg border border-slate-300 px-2 py-1 text-sm w-40"
                            />
                            <button
                              onClick={() => savePassword(u.id, u.email)}
                              disabled={pwBusy || pwValue.length < 6}
                              className="text-indigo-600 hover:text-indigo-800 disabled:text-slate-300 text-sm font-medium"
                            >
                              {pwBusy ? 'Saving…' : 'Save'}
                            </button>
                            <button
                              onClick={cancelPassword}
                              className="text-slate-400 hover:text-slate-600 text-sm"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-3">
                            <button
                              onClick={() => openPassword(u.id)}
                              className="text-slate-500 hover:text-indigo-600 text-sm font-medium"
                            >
                              Set password
                            </button>
                            {!isMe && (
                              <button
                                onClick={() => remove(u.id, u.email)}
                                className="text-slate-400 hover:text-rose-600 text-sm font-medium"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
