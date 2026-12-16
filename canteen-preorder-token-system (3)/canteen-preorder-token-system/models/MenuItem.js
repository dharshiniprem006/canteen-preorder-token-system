const mongoose = require('mongoose');

const CATEGORIES = ['Breakfast', 'Meals', 'Snacks', 'Beverages', 'Desserts', 'Fast Food', 'Other'];

const menuItemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  category: { type: String, enum: CATEGORIES, default: 'Other' },
  price: { type: Number, required: true, min: 0 },
  image: { type: String, default: '' }, // https URL, /path or a data: URL uploaded by admin
  stock: { type: Number, default: 0, min: 0 },
  available: { type: Boolean, default: true },
  prepMinutes: { type: Number, default: 5, min: 1 },
  createdAt: { type: Date, default: Date.now }
});

const MenuItem = mongoose.model('MenuItem', menuItemSchema);
MenuItem.CATEGORIES = CATEGORIES;
module.exports = MenuItem;
