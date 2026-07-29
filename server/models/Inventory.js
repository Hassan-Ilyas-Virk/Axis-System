import mongoose from 'mongoose';

// Consumability classification for a stock item.
export const CLASS_TYPES = ['Non Consumable', 'Semi Consumable', 'Consumable'];

// Standalone inventory item. Only item_name and class_type are required; every
// other field is optional detail captured when available (often off a bill).
const inventorySchema = new mongoose.Schema(
  {
    item_name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
    },
    part_no: { type: String, default: null, trim: true },
    serial_no: { type: String, default: null, trim: true },
    description: { type: String, default: null },
    purchase_date: { type: Date, default: null },
    bill_no: { type: String, default: null, trim: true },
    class_type: {
      type: String,
      required: [true, 'Classification is required'],
      enum: { values: CLASS_TYPES, message: 'Invalid classification' },
    },
  },
  { collection: 'inventory', versionKey: false, timestamps: true }
);

export const Inventory =
  mongoose.models.Inventory || mongoose.model('Inventory', inventorySchema);
