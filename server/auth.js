import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET || 'dev-insecure-secret-change-me';
const EXPIRES_IN = '7d';

if (!process.env.JWT_SECRET) {
  console.warn(
    '[auth] JWT_SECRET is not set — using an insecure dev fallback. ' +
      'Set JWT_SECRET in .env (and in Vercel) before deploying.'
  );
}

export const hashPassword = (pw) => bcrypt.hash(String(pw), 10);
export const comparePassword = (pw, hash) => bcrypt.compare(String(pw), hash);

export function signToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, name: user.name, email: user.email },
    SECRET,
    { expiresIn: EXPIRES_IN }
  );
}

export function publicUser(u) {
  return { id: String(u._id), name: u.name, email: u.email, role: u.role };
}

// Permission helpers — the single source of truth, mirrored on the client.
export const can = {
  editIncome: (role) => role === 'admin' || role === 'coo',
  editExpenditure: (role) =>
    role === 'admin' || role === 'coo' || role === 'manager',
  manageInventory: (role) =>
    role === 'admin' || role === 'coo' || role === 'manager',
  manageUsers: (role) => role === 'admin',
};

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    return res
      .status(401)
      .json({ error: 'Session expired — please log in again' });
  }
}

export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ error: 'You do not have permission to do that' });
    }
    next();
  };
