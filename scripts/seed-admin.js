/**
 * Create (or promote) the first Admin account. Because only an Admin can create
 * other accounts, this script bootstraps that first user.
 *
 * Usage: set ADMIN_EMAIL and ADMIN_PASSWORD (optionally ADMIN_NAME) in .env, then
 *   npm run seed:admin
 */
import 'dotenv/config';
import mongoose from 'mongoose';

import { connectDB } from '../server/db.js';
import { User } from '../server/models/User.js';
import { hashPassword } from '../server/auth.js';

const name = process.env.ADMIN_NAME || 'Administrator';
const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';

if (!email || !password) {
  console.error(
    'Set ADMIN_EMAIL and ADMIN_PASSWORD (optionally ADMIN_NAME) in .env, then re-run.'
  );
  process.exit(1);
}

await connectDB();

const existing = await User.findOne({ email });
if (existing) {
  existing.name = name;
  existing.role = 'admin';
  existing.passwordHash = await hashPassword(password);
  await existing.save();
  console.log(`Updated existing user "${email}" → Admin.`);
} else {
  await User.create({
    name,
    email,
    role: 'admin',
    passwordHash: await hashPassword(password),
  });
  console.log(`Created Admin "${email}".`);
}

await mongoose.disconnect();
process.exit(0);
