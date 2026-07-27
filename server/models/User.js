import mongoose from 'mongoose';

// Roles, ordered from most to least privileged.
export const ROLES = ['admin', 'coo', 'manager', 'user'];
export const ROLE_LABELS = {
  admin: 'Admin',
  coo: 'COO',
  manager: 'Account Manager',
  user: 'User',
};

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      unique: true,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      required: true,
      default: 'user',
      enum: { values: ROLES, message: 'Invalid role' },
    },
  },
  { collection: 'users', versionKey: false, timestamps: true }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);
