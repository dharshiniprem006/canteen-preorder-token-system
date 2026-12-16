const express = require('express');
const MenuItem = require('../models/MenuItem');
const { requireLogin } = require('../middleware/auth');
const { wrap } = require('../middleware/helpers');

const router = express.Router();

// Everything on the menu, including sold-out items (shown greyed out to students)
router.get('/', requireLogin, wrap(async (req, res) => {
  const items = await MenuItem.find().sort({ category: 1, name: 1 });
  res.json({ items, categories: MenuItem.CATEGORIES });
}));

module.exports = router;
