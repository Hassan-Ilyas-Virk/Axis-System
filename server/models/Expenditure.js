import mongoose from 'mongoose';

export const EXPENDITURE_TYPES = ['Petty Cash', 'Procurement Bill', 'Utility Bill'];

const NEEDS_DESCRIPTION = ['Procurement Bill', 'Utility Bill'];

const expenditureSchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
    },
    transaction_date: {
      type: Date,
      required: [true, 'Date of transaction is required'],
    },
    type: {
      type: String,
      required: [true, 'Type is required'],
      enum: { values: EXPENDITURE_TYPES, message: 'Invalid expenditure type' },
    },
    description: {
      type: String,
      default: null,
      required: [
        function () {
          return NEEDS_DESCRIPTION.includes(this.type);
        },
        function () {
          return `Description is required when type is '${this.type}'`;
        },
      ],
    },
    // Inventory items procured on this bill (many-to-many). Only meaningful for
    // 'Procurement Bill'; other types leave this empty.
    inventory_items: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory' },
    ],
  },
  { collection: 'expenditure', versionKey: false }
);

export const Expenditure =
  mongoose.models.Expenditure ||
  mongoose.model('Expenditure', expenditureSchema);
