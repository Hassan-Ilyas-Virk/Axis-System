/**
 * Axis System — Account Unit API (Express, runs as a Vercel serverless function).
 *
 * Holds the MongoDB connection and all logic: conditional validation, balance
 * computation, history merge/filter/pagination, and deletes. The browser only
 * ever talks to this over JSON — DB credentials and validation stay server-side.
 */
import express from 'express';
import mongoose from 'mongoose';

import { connectDB } from './db.js';
import { Income } from './models/Income.js';
import { Expenditure } from './models/Expenditure.js';
import { Inventory } from './models/Inventory.js';
import { User, ROLES } from './models/User.js';
import {
  comparePassword,
  hashPassword,
  signToken,
  publicUser,
  requireAuth,
  requireRole,
} from './auth.js';

const app = express();
app.use(express.json());

// Diagnostic endpoint (no auth, no DB required). Reports whether the required
// env vars are present and whether a DB connection can actually be established,
// surfacing the error type without leaking the connection string.
app.get('/api/health', async (req, res) => {
  const env = {
    MONGO_URL: Boolean(process.env.MONGO_URL),
    DB_NAME: Boolean(process.env.DB_NAME),
    JWT_SECRET: Boolean(process.env.JWT_SECRET),
  };
  let db = 'ok';
  try {
    await connectDB();
  } catch (err) {
    db = `${err.name || 'Error'}: ${err.message}`;
  }
  res.json({ ok: db === 'ok', env, db });
});

// Ensure a DB connection (cached) before handling any request.
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

const PAGE_SIZE = 10;

// --------------------------------------------------------------------------- //
// Helpers
// --------------------------------------------------------------------------- //

// Trim a string field; empty / whitespace-only becomes undefined so Mongoose's
// conditional `required` validators fire (matching the old Python .strip() checks).
const clean = (v) => {
  if (v === undefined || v === null) return undefined;
  const s = String(v).trim();
  return s === '' ? undefined : s;
};

const toAmount = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

const firstError = (err) => {
  if (err?.errors) {
    const key = Object.keys(err.errors)[0];
    return err.errors[key].message;
  }
  return err?.message || 'Invalid data';
};

function dateRange(range, start, end) {
  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  if (range === 'week') return [new Date(now - 7 * DAY), null];
  if (range === 'month') return [new Date(now - 30 * DAY), null];
  if (range === 'custom') {
    const startDt = start ? new Date(start) : null;
    let endDt = null;
    if (end) {
      endDt = new Date(end);
      endDt.setDate(endDt.getDate() + 1); // include the whole "end" day
    }
    return [startDt, endDt];
  }
  return [null, null]; // "all"
}

function dateMatch(startDt, endDt) {
  if (!startDt && !endDt) return {};
  const cond = {};
  if (startDt) cond.$gte = startDt;
  if (endDt) cond.$lt = endDt;
  return { transaction_date: cond };
}

async function sumAmount(Model) {
  const r = await Model.aggregate([
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return r.length ? r[0].total : 0;
}

async function computeBalance() {
  const income = await sumAmount(Income);
  const expenditure = await sumAmount(Expenditure);
  return {
    total_income: income,
    total_expenditure: expenditure,
    current_balance: Math.round((income - expenditure) * 100) / 100,
  };
}

// --------------------------------------------------------------------------- //
// Auth (public)
// --------------------------------------------------------------------------- //

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const user = await User.findOne({ email });
    if (!user || !(await comparePassword(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

// Everything below requires a valid session.
app.use(requireAuth);

app.get('/api/auth/me', (req, res) => {
  res.json({
    user: {
      id: req.user.sub,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
    },
  });
});

// --------------------------------------------------------------------------- //
// Account management (Admin only)
// --------------------------------------------------------------------------- //

app.get('/api/users', requireRole('admin'), async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ users: users.map(publicUser) });
  } catch (err) {
    next(err);
  }
});

app.post('/api/users', requireRole('admin'), async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body || {};
    if (!password || String(password).length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters' });
    }
    if (role && !ROLES.includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    const user = new User({
      name: clean(name),
      email: clean(email),
      role: clean(role) || 'user',
      passwordHash: await hashPassword(password),
    });
    await user.save();
    res.status(201).json({ user: publicUser(user) });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(400)
        .json({ error: 'A user with that email already exists' });
    }
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: firstError(err) });
    }
    next(err);
  }
});

app.patch('/api/users/:id', requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }
    const { name, role, password } = req.body || {};
    const update = {};
    if (clean(name)) update.name = clean(name);
    if (clean(role)) {
      if (!ROLES.includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }
      update.role = role;
    }
    if (password) {
      if (String(password).length < 6) {
        return res
          .status(400)
          .json({ error: 'Password must be at least 6 characters' });
      }
      update.passwordHash = await hashPassword(password);
    }
    const user = await User.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user: publicUser(user) });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: firstError(err) });
    }
    next(err);
  }
});

app.delete('/api/users/:id', requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }
    if (req.params.id === req.user.sub) {
      return res.status(400).json({ error: 'You cannot delete your own account' });
    }
    await User.deleteOne({ _id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// --------------------------------------------------------------------------- //
// Ledger (all authenticated users can read)
// --------------------------------------------------------------------------- //

app.get('/api/balance', async (req, res, next) => {
  try {
    res.json(await computeBalance());
  } catch (err) {
    next(err);
  }
});

app.post('/api/income', requireRole('admin', 'coo'), async (req, res, next) => {
  const b = req.body || {};
  try {
    const doc = new Income({
      amount: toAmount(b.amount),
      source: clean(b.source),
      transaction_date: clean(b.transaction_date)
        ? new Date(b.transaction_date)
        : undefined,
      type: clean(b.type),
      items_list: clean(b.items_list),
      description: clean(b.description),
    });
    await doc.save();
    res.status(201).json({ id: String(doc._id) });
  } catch (err) {
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ error: firstError(err) });
    }
    next(err);
  }
});

app.post(
  '/api/expenditure',
  requireRole('admin', 'coo', 'manager'),
  async (req, res, next) => {
  const b = req.body || {};
  try {
    const type = clean(b.type);
    // Only Procurement Bills carry inventory links; ignore any sent otherwise.
    let inventoryItems = [];
    if (type === 'Procurement Bill' && Array.isArray(b.inventory_items)) {
      const ids = b.inventory_items.filter((id) =>
        mongoose.isValidObjectId(id)
      );
      // Keep only ids that actually exist, so a stale/forged id can't sneak in.
      const found = await Inventory.find({ _id: { $in: ids } }).select('_id');
      inventoryItems = found.map((d) => d._id);
    }
    const doc = new Expenditure({
      amount: toAmount(b.amount),
      transaction_date: clean(b.transaction_date)
        ? new Date(b.transaction_date)
        : undefined,
      type,
      description: clean(b.description),
      inventory_items: inventoryItems,
    });
    await doc.save();
    res.status(201).json({ id: String(doc._id) });
  } catch (err) {
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ error: firstError(err) });
    }
    next(err);
  }
});

// History — filter by kind + date range, ordered newest first, paginated.
app.get('/api/history', async (req, res, next) => {
  try {
    let { filter = 'all', range = 'all', start = '', end = '', page = '1' } =
      req.query;

    if (!['all', 'income', 'expenditure'].includes(filter)) filter = 'all';
    if (!['all', 'week', 'month', 'custom'].includes(range)) range = 'all';
    page = Math.max(1, parseInt(page, 10) || 1);
    const skip = (page - 1) * PAGE_SIZE;

    const [startDt, endDt] = dateRange(range, start, end);
    const match = dateMatch(startDt, endDt);
    const matchStage = Object.keys(match).length ? [{ $match: match }] : [];
    const order = { $sort: { transaction_date: -1, _id: -1 } };
    // Join linked inventory docs (expenditure only; income has no such field).
    // Runs after pagination so it only resolves the current page of rows.
    const lookupInventory = {
      $lookup: {
        from: 'inventory',
        localField: 'inventory_items',
        foreignField: '_id',
        as: 'inventory_detail',
      },
    };
    const paginate = [{ $skip: skip }, { $limit: PAGE_SIZE }, lookupInventory];

    let total;
    let docs;

    if (filter === 'income') {
      total = await Income.countDocuments(match);
      docs = await Income.aggregate([
        { $addFields: { kind: 'income' } },
        ...matchStage,
        order,
        ...paginate,
      ]);
    } else if (filter === 'expenditure') {
      total = await Expenditure.countDocuments(match);
      docs = await Expenditure.aggregate([
        { $addFields: { kind: 'expenditure' } },
        ...matchStage,
        order,
        ...paginate,
      ]);
    } else {
      // all — merge both collections
      total =
        (await Income.countDocuments(match)) +
        (await Expenditure.countDocuments(match));
      docs = await Income.aggregate([
        { $addFields: { kind: 'income' } },
        {
          $unionWith: {
            coll: 'expenditure',
            pipeline: [{ $addFields: { kind: 'expenditure' } }],
          },
        },
        ...matchStage,
        order,
        ...paginate,
      ]);
    }

    const items = docs.map(
      ({ _id, inventory_items, inventory_detail, ...rest }) => ({
        id: String(_id),
        ...rest,
        items: (inventory_detail || []).map(({ _id, __v, ...r }) => ({
          id: String(_id),
          ...r,
        })),
      })
    );
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    res.json({
      items,
      total,
      page,
      total_pages: totalPages,
      filter,
      range,
      start,
      end,
    });
  } catch (err) {
    next(err);
  }
});

const deleteFrom = (Model) => async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }
    await Model.deleteOne({ _id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
};

app.delete('/api/income/:id', requireRole('admin', 'coo'), deleteFrom(Income));
app.delete(
  '/api/expenditure/:id',
  requireRole('admin', 'coo', 'manager'),
  deleteFrom(Expenditure)
);

// --------------------------------------------------------------------------- //
// Inventory (standalone module; writes limited to expenditure-capable roles)
// --------------------------------------------------------------------------- //

const INVENTORY_WRITE = requireRole('admin', 'coo', 'manager');

// Serialize an Inventory doc for the client (string id, drop internal _id).
function publicInventory(doc) {
  const { _id, __v, ...rest } = doc.toObject();
  return { id: String(_id), ...rest };
}

// Build a sanitized inventory payload from the request body.
function inventoryPayload(b = {}) {
  return {
    item_name: clean(b.item_name),
    part_no: clean(b.part_no) || null,
    serial_no: clean(b.serial_no) || null,
    description: clean(b.description) || null,
    purchase_date: clean(b.purchase_date)
      ? new Date(b.purchase_date)
      : null,
    bill_no: clean(b.bill_no) || null,
    class_type: clean(b.class_type),
  };
}

// List — all authenticated users can read. Optional ?q= substring search on
// name / part / serial for the Procurement picker.
app.get('/api/inventory', async (req, res, next) => {
  try {
    const q = clean(req.query.q);
    const filter = q
      ? {
          $or: [
            { item_name: { $regex: q, $options: 'i' } },
            { part_no: { $regex: q, $options: 'i' } },
            { serial_no: { $regex: q, $options: 'i' } },
          ],
        }
      : {};
    const items = await Inventory.find(filter).sort({ item_name: 1 });
    res.json({ items: items.map(publicInventory) });
  } catch (err) {
    next(err);
  }
});

app.post('/api/inventory', INVENTORY_WRITE, async (req, res, next) => {
  try {
    const doc = new Inventory(inventoryPayload(req.body));
    await doc.save();
    res.status(201).json({ item: publicInventory(doc) });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: firstError(err) });
    }
    next(err);
  }
});

app.patch('/api/inventory/:id', INVENTORY_WRITE, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid id' });
    }
    const doc = await Inventory.findByIdAndUpdate(
      req.params.id,
      inventoryPayload(req.body),
      { new: true, runValidators: true }
    );
    if (!doc) return res.status(404).json({ error: 'Item not found' });
    res.json({ item: publicInventory(doc) });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: firstError(err) });
    }
    next(err);
  }
});

app.delete('/api/inventory/:id', INVENTORY_WRITE, deleteFrom(Inventory));

// Fallback error handler.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

export default app;
