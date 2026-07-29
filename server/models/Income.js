import mongoose from 'mongoose';

export const INCOME_TYPES = [
  'Petty Cash',
  'Procurement Money',
  'Special Fund',
  'Other',
];

// Conditional "required" rules from the spec are enforced here (same guarantees
// as the old Pydantic model validators): an invalid submission is rejected in
// the API before it ever reaches the database.
const incomeSchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
    },
    source: {
      type: String,
      required: [true, 'Source is required'],
      trim: true,
    },
    transaction_date: {
      type: Date,
      required: [true, 'Date of transaction is required'],
    },
    type: {
      type: String,
      required: [true, 'Type is required'],
      enum: { values: INCOME_TYPES, message: 'Invalid income type' },
    },
    items_list: {
      type: String,
      default: null,
      required: [
        function () {
          return this.type === 'Procurement Money';
        },
        "Items is required when type is 'Procurement Money'",
      ],
    },
    description: {
      type: String,
      default: null,
      required: [
        function () {
          return this.type === 'Special Fund' || this.type === 'Other';
        },
        "Description is required for 'Special Fund' and 'Other'",
      ],
    },
  },
  { collection: 'income', versionKey: false }
);

export const Income =
  mongoose.models.Income || mongoose.model('Income', incomeSchema);
