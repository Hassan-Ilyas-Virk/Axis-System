import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api.js';

const AuthContext = createContext(null);

// Permission helpers — mirror api/auth.js (server is still the source of truth).
export const can = {
  editIncome: (role) => role === 'admin' || role === 'coo',
  editExpenditure: (role) =>
    role === 'admin' || role === 'coo' || role === 'manager',
  manageInventory: (role) =>
    role === 'admin' || role === 'coo' || role === 'manager',
  manageUsers: (role) => role === 'admin',
};

export const ROLES = ['admin', 'coo', 'manager', 'user'];
export const ROLE_LABELS = {
  admin: 'Admin',
  coo: 'COO',
  manager: 'Account Manager',
  user: 'User',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!getToken()) {
        setLoading(false);
        return;
      }
      try {
        const { user } = await api.me();
        if (!cancelled) setUser(user);
      } catch {
        setToken(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Any 401 from the API drops us back to the login screen.
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('axis-unauthorized', onUnauthorized);
    return () => window.removeEventListener('axis-unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email, password) => {
    const { token, user } = await api.login(email, password);
    setToken(token);
    setUser(user);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
