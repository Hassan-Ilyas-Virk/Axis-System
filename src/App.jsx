import { useCallback, useEffect, useState } from 'react';
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { api, money } from './api.js';
import { useAuth, can, ROLE_LABELS } from './auth.jsx';
import Income from './pages/Income.jsx';
import Expenditure from './pages/Expenditure.jsx';
import Inventory from './pages/Inventory.jsx';
import History from './pages/History.jsx';
import Users from './pages/Users.jsx';
import Login from './pages/Login.jsx';

// Sidebar sections. Each has one or more sub-pages ("tabs"). A section with a
// single visible tab is just one page (no tab bar); Account has several.
const SECTIONS = [
  {
    key: 'account',
    label: 'Account',
    tabs: [
      { to: '/', end: true, label: 'Income', show: can.editIncome },
      { to: '/expenditure', label: 'Expenditure', show: can.editExpenditure },
      { to: '/history', label: 'History', show: () => true },
    ],
  },
  {
    key: 'inventory',
    label: 'Inventory',
    tabs: [{ to: '/inventory', label: 'Inventory', show: () => true }],
  },
  {
    key: 'admin',
    label: 'Administration',
    show: can.manageUsers,
    tabs: [{ to: '/users', label: 'Users', show: () => true }],
  },
];

const visibleTabs = (section, role) => section.tabs.filter((t) => t.show(role));
const sectionPaths = (section) => section.tabs.map((t) => t.to);
// The balance sheet only belongs to the Account unit.
const ACCOUNT_PATHS = SECTIONS[0].tabs.map((t) => t.to);

function Sidebar({ user, logout, onNavigate }) {
  const role = user.role;
  const location = useLocation();

  return (
    <div className="flex flex-col h-full">
      {/* Brand + user */}
      <div className="px-4 py-5 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <img src="/logo.svg" alt="" className="h-10 w-10" />
          <p className="text-sm font-semibold tracking-widest text-indigo-500 uppercase">
            Axis System
          </p>
        </div>
        <p className="mt-4 text-sm font-semibold text-slate-800 break-all">
          {user.name}
        </p>
        <p className="text-xs text-slate-400">{ROLE_LABELS[role]}</p>
      </div>

      {/* Section navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {SECTIONS.map((section) => {
          if (section.show && !section.show(role)) return null;
          const tabs = visibleTabs(section, role);
          if (tabs.length === 0) return null;
          const active = sectionPaths(section).includes(location.pathname);
          return (
            <Link
              key={section.key}
              to={tabs[0].to}
              onClick={onNavigate}
              className={`block px-3 py-2 rounded-lg text-sm font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {section.label}
            </Link>
          );
        })}
      </nav>

      {/* Sign out pinned to the bottom */}
      <div className="p-3 border-t border-slate-200">
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 border border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4"
          >
            <path
              fillRule="evenodd"
              d="M3 4.25A2.25 2.25 0 0 1 5.25 2h5.5A2.25 2.25 0 0 1 13 4.25v2a.75.75 0 0 1-1.5 0v-2a.75.75 0 0 0-.75-.75h-5.5a.75.75 0 0 0-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 0 0 .75-.75v-2a.75.75 0 0 1 1.5 0v2A2.25 2.25 0 0 1 10.75 18h-5.5A2.25 2.25 0 0 1 3 15.75V4.25Z"
              clipRule="evenodd"
            />
            <path
              fillRule="evenodd"
              d="M6 10a.75.75 0 0 1 .75-.75h9.546l-1.048-.943a.75.75 0 1 1 1.004-1.114l2.5 2.25a.75.75 0 0 1 0 1.114l-2.5 2.25a.75.75 0 1 1-1.004-1.114l1.048-.943H6.75A.75.75 0 0 1 6 10Z"
              clipRule="evenodd"
            />
          </svg>
          Sign out
        </button>
      </div>
    </div>
  );
}

// Horizontal pill tabs for the active section's sub-pages (only when >1).
function SubNav({ section, role }) {
  const tabs = visibleTabs(section, role);
  if (tabs.length <= 1) return null;
  const cls = ({ isActive }) =>
    `px-4 py-1.5 rounded-lg text-sm font-medium ${
      isActive ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
    }`;
  return (
    <nav className="mb-6 flex flex-wrap gap-1 bg-white rounded-xl p-1 shadow-sm border border-slate-200 w-fit">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className={cls}>
          {t.label}
        </NavLink>
      ))}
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
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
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

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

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
  const showBalance = ACCOUNT_PATHS.includes(location.pathname);
  const activeSection =
    SECTIONS.find((s) => sectionPaths(s).includes(location.pathname)) ||
    SECTIONS[0];

  return (
    <div className="bg-slate-100 text-slate-800 min-h-screen">
      {/* Mobile drawer backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Fixed sidebar — constant on desktop, drawer on mobile */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <Sidebar
          user={user}
          logout={logout}
          onNavigate={() => setSidebarOpen(false)}
        />
      </aside>

      {/* Scrollable content, offset by the fixed sidebar on desktop */}
      <div className="lg:ml-64 min-h-screen flex flex-col">
        {/* Mobile top bar with hamburger */}
        <div className="lg:hidden sticky top-0 z-20 flex items-center gap-3 bg-white border-b border-slate-200 px-4 py-3">
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="text-slate-600 hover:text-slate-900 text-xl leading-none"
          >
            ☰
          </button>
          <img src="/logo.svg" alt="" className="h-6 w-6" />
          <p className="text-xs font-medium tracking-widest text-indigo-500 uppercase">
            Axis System
          </p>
        </div>

        <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 sm:py-8">
          <SubNav section={activeSection} role={role} />
          {showBalance && <BalanceSheet balance={balance} />}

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
            <Route path="/inventory" element={<Inventory />} />
            <Route
              path="/history"
              element={<History reloadBalance={reloadBalance} />}
            />
            <Route
              path="/users"
              element={
                can.manageUsers(role) ? (
                  <Users />
                ) : (
                  <Navigate to="/history" replace />
                )
              }
            />
            <Route path="*" element={<Navigate to="/history" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
