// Thin fetch wrapper around the /api serverless routes, with JWT auth.

const TOKEN_KEY = 'axis_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => {
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
};

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    // Session missing/expired — drop it and let the app fall back to login.
    setToken(null);
    window.dispatchEvent(new Event('axis-unauthorized'));
  }
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

export const api = {
  // auth
  login: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request('/api/auth/me'),

  // ledger
  balance: () => request('/api/balance'),
  addIncome: (body) =>
    request('/api/income', { method: 'POST', body: JSON.stringify(body) }),
  addExpenditure: (body) =>
    request('/api/expenditure', { method: 'POST', body: JSON.stringify(body) }),
  history: (params) =>
    request('/api/history?' + new URLSearchParams(params).toString()),
  remove: (kind, id) => request(`/api/${kind}/${id}`, { method: 'DELETE' }),

  // inventory
  listInventory: (q) =>
    request('/api/inventory' + (q ? '?q=' + encodeURIComponent(q) : '')),
  createInventory: (body) =>
    request('/api/inventory', { method: 'POST', body: JSON.stringify(body) }),
  updateInventory: (id, body) =>
    request(`/api/inventory/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteInventory: (id) =>
    request(`/api/inventory/${id}`, { method: 'DELETE' }),

  // users (admin)
  listUsers: () => request('/api/users'),
  createUser: (body) =>
    request('/api/users', { method: 'POST', body: JSON.stringify(body) }),
  updateUser: (id, body) =>
    request(`/api/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteUser: (id) => request(`/api/users/${id}`, { method: 'DELETE' }),
};

// Inventory consumability classes (mirrors server/models/Inventory.js).
export const CLASS_TYPES = ['Non Consumable', 'Semi Consumable', 'Consumable'];

export const money = (n) =>
  'Rs. ' +
  Number(n || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const formatDate = (value) =>
  new Date(value).toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
