import { useCallback, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { api, money } from './api.js';
import { useAuth, can, ROLE_LABELS } from './auth.jsx';
import Income from './pages/Income.jsx';
import Expenditure from './pages/Expenditure.jsx';
import History from './pages/History.jsx';
import Users from './pages/Users.jsx';
import Login from './pages/Login.jsx';

function Nav({ role }) {
  const tab = 'px-4 py-1.5 rounded-lg text-sm font-medium';
  const cls = ({ isActive }) =>
    `${tab} ${
      isActive ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
    }`;
  return (
    <nav className="mt-4 flex flex-wrap gap-1 bg-white rounded-xl p-1 shadow-sm border border-slate-200 w-fit">
      {can.editIncome(role) && (
        <NavLink to="/" end className={cls}>
          Income
        </NavLink>
      )}
      {can.editExpenditure(role) && (
        <NavLink to="/expenditure" className={cls}>
          Expenditure
        </NavLink>
      )}
      <NavLink to="/history" className={cls}>
        History
      </NavLink>
      {can.manageUsers(role) && (
        <NavLink to="/users" className={cls}>
          Users
        </NavLink>
      )}
    </nav>
  );
}

function BalanceSheet({ balance }) {
  return (
    <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-5 flex sm:block items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
          Total Income
        </p>
        <p className="text-xl sm:text-2xl font-bold sm:mt-1 text-slate-900">
          {money(balance.total_income)}
        </p>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-5 flex sm:block items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">
          Total Expenditure
        </p>
        <p className="text-xl sm:text-2xl font-bold sm:mt-1 text-slate-900">
          {money(balance.total_expenditure)}
        </p>
      </div>
      <div className="bg-indigo-600 rounded-2xl shadow-sm p-4 sm:p-5 text-white flex sm:block items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-200">
          Current Balance
        </p>
        <p className="text-xl sm:text-2xl font-bold sm:mt-1">
          {money(balance.current_balance)}
        </p>
      </div>
    </section>
  );
}

export default function App() {
  const { user, loading, logout } = useAuth();
  const [balance, setBalance] = useState({
    total_income: 0,
    total_expenditure: 0,
    current_balance: 0,
  });

  const reloadBalance = useCallback(async () => {
    try {
      setBalance(await api.balance());
    } catch {
      // Leave the last known balance in place on a transient error.
    }
  }, []);

  useEffect(() => {
    if (user) reloadBalance();
  }, [user, reloadBalance]);

  if (loading) {
    return (
      <div className="bg-slate-100 min-h-screen flex items-center justify-center text-slate-400">
        Loading…
      </div>
    );
  }

  if (!user) return <Login />;

  const role = user.role;
  // Where "/" should land for roles without income access.
  const home = can.editIncome(role)
    ? null
    : can.editExpenditure(role)
      ? '/expenditure'
      : '/history';

  return (
    <div className="bg-slate-100 text-slate-800 min-h-screen">
      <div className="max-w-4xl mx-auto px-4 py-6 sm:py-8">
        <header className="mb-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs sm:text-sm font-medium tracking-widest text-indigo-500 uppercase">
                Axis System
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Account Unit
              </h1>
            </div>
            <div className="text-right shrink-0">
              <p className="text-sm font-medium text-slate-700 break-all">
                {user.name}
              </p>
              <p className="text-xs text-slate-400">{ROLE_LABELS[role]}</p>
              <button
                onClick={logout}
                className="mt-1 text-xs text-slate-500 hover:text-rose-600 font-medium"
              >
                Sign out
              </button>
            </div>
          </div>
          <Nav role={role} />
        </header>

        <BalanceSheet balance={balance} />

        <Routes>
          <Route
            path="/"
            element={
              home ? (
                <Navigate to={home} replace />
              ) : (
                <Income reloadBalance={reloadBalance} />
              )
            }
          />
          <Route
            path="/expenditure"
            element={
              can.editExpenditure(role) ? (
                <Expenditure reloadBalance={reloadBalance} />
              ) : (
                <Navigate to="/history" replace />
              )
            }
          />
          <Route
            path="/history"
            element={<History reloadBalance={reloadBalance} />}
          />
          <Route
            path="/users"
            element={
              can.manageUsers(role) ? <Users /> : <Navigate to="/history" replace />
            }
          />
          <Route path="*" element={<Navigate to="/history" replace />} />
        </Routes>
      </div>
    </div>
  );
}
