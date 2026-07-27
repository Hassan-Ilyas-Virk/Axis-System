/**
 * Update an existing account's login email, name, and/or password.
 *
 * Usage (values via env vars, so passwords never end up in shell history files):
 *   CURRENT_EMAIL=old@x.com NEW_EMAIL=new@x.com NEW_NAME="Full Name" \
 *   NEW_PASSWORD=secret123 node scripts/set-user.js
 *
 * Only the vars you set are changed; omit any you want to leave as-is.
 */
import 'dotenv/config';
import mongoose from 'mongoose';

import { connectDB } from '../server/db.js';
import { User } from '../server/models/User.js';
import { hashPassword } from '../server/auth.js';

const currentEmail = (process.env.CURRENT_EMAIL || '').trim().toLowerCase();
const newEmail = (process.env.NEW_EMAIL || '').trim().toLowerCase();
const newName = process.env.NEW_NAME;
const newPassword = process.env.NEW_PASSWORD;

if (!currentEmail) {
  console.error('Set CURRENT_EMAIL to the account you want to change.');
  process.exit(1);
}
if (!newEmail && !newName && !newPassword) {
  console.error('Nothing to change — set NEW_EMAIL, NEW_NAME and/or NEW_PASSWORD.');
  process.exit(1);
}

await connectDB();

const user = await User.findOne({ email: currentEmail });
if (!user) {
  console.error(`No account found with email "${currentEmail}".`);
  await mongoose.disconnect();
  process.exit(1);
}

if (newEmail) user.email = newEmail;
if (newName) user.name = newName;
if (newPassword) user.passwordHash = await hashPassword(newPassword);

await user.save();

console.log('Account updated:');
console.log(`  name:  ${user.name}`);
console.log(`  email: ${user.email}`);
console.log(`  role:  ${user.role}`);
if (newPassword) console.log('  password: changed');

await mongoose.disconnect();
process.exit(0);
