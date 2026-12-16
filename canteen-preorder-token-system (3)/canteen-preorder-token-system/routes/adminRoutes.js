const express = require('express');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const { requireRole } = require('../middleware/auth');
const { HttpError, wrap, shapeOrder, startOfToday } = require('../middleware/helpers');

const router = express.Router();
router.use(requireRole('admin'));

const LOW_STOCK = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ACTIVE = ['PLACED', 'PREPARING', 'READY'];

const checkId = id => { if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Invalid id.'); };

// ---------- dashboard ----------
router.get('/stats', wrap(async (req, res) => {
  const today = startOfToday();
  const [totalStudents, totalStaff, totalOrders, todayOrders, sales, activeOrders, totalMenuItems, availableItems, lowStockItems] =
    await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'staff' }),
      Order.countDocuments(),
      Order.countDocuments({ createdAt: { $gte: today } }),
      Order.aggregate([{ $match: { createdAt: { $gte: today }, paymentStatus: 'Paid' } }, { $group: { _id: null, total: { $sum: '$totalAmount' } } }]),
      Order.countDocuments({ status: { $in: ACTIVE } }),
      MenuItem.countDocuments(),
      MenuItem.countDocuments({ available: true, stock: { $gt: 0 } }),
      MenuItem.countDocuments({ stock: { $lte: LOW_STOCK } })
    ]);

  const recent = await Order.find().sort({ createdAt: -1 }).limit(6).populate('userId', 'name phone email');
  res.json({
    stats: { totalStudents, totalStaff, totalOrders, todayOrders, todaySales: sales[0]?.total || 0, activeOrders, totalMenuItems, availableItems, lowStockItems },
    lowStockThreshold: LOW_STOCK,
    recentOrders: recent.map(shapeOrder)
  });
}));

// ---------- users ----------
router.get('/users', wrap(async (req, res) => {
  const filter = ['student', 'staff', 'admin'].includes(req.query.role) ? { role: req.query.role } : {};
  const users = await User.find(filter).select('-password').sort({ role: 1, createdAt: -1 });
  res.json({ users });
}));

router.post('/users', wrap(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const password = String(req.body.password || '');
  const role = req.body.role || 'staff';

  if (name.length < 2) throw new HttpError(400, 'Enter the full name.');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  if (!['staff', 'admin', 'student'].includes(role)) throw new HttpError(400, 'Invalid role.');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');
  if (await User.findOne({ email })) throw new HttpError(409, 'A user with this email already exists.');

  const user = await User.create({ name, email, phone, role, password: await bcrypt.hash(password, 10) });
  const { password: _pw, ...safe } = user.toObject();
  res.status(201).json({ user: safe });
}));

router.patch('/users/:id', wrap(async (req, res) => {
  checkId(req.params.id);
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'User not found.');
  const isSelf = user._id.equals(req.user._id);

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (name.length < 2) throw new HttpError(400, 'Enter the full name.');
    user.name = name;
  }
  if (req.body.email !== undefined) {
    const email = String(req.body.email).trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email address.');
    if (await User.findOne({ email, _id: { $ne: user._id } })) throw new HttpError(409, 'That email is already in use.');
    user.email = email;
  }
  if (req.body.phone !== undefined) user.phone = String(req.body.phone).trim();
  if (req.body.role !== undefined) {
    if (!['student', 'staff', 'admin'].includes(req.body.role)) throw new HttpError(400, 'Invalid role.');
    if (isSelf && req.body.role !== 'admin') throw new HttpError(400, "You can't change your own role.");
    user.role = req.body.role;
  }
  if (req.body.active !== undefined) {
    if (isSelf && !req.body.active) throw new HttpError(400, "You can't deactivate your own account.");
    user.active = !!req.body.active;
  }
  if (req.body.password) {
    if (String(req.body.password).length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');
    user.password = await bcrypt.hash(String(req.body.password), 10);
  }

  await user.save();
  const { password: _pw, ...safe } = user.toObject();
  res.json({ user: safe });
}));

// ---------- menu ----------
function menuFields(body, partial) {
  const out = {};
  const need = (key, fn) => { if (!partial || body[key] !== undefined) out[key] = fn(body[key]); };

  need('name', v => {
    const s = String(v || '').trim();
    if (s.length < 2) throw new HttpError(400, 'Enter the food name.');
    return s;
  });
  need('category', v => {
    if (!MenuItem.CATEGORIES.includes(v)) throw new HttpError(400, 'Choose a valid category.');
    return v;
  });
  need('price', v => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) throw new HttpError(400, 'Enter a valid price.');
    return n;
  });
  need('stock', v => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0) throw new HttpError(400, 'Stock must be a whole number, 0 or more.');
    return n;
  });
  need('prepMinutes', v => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > 120) throw new HttpError(400, 'Preparation time must be 1 to 120 minutes.');
    return n;
  });
  if (body.description !== undefined) out.description = String(body.description).trim().slice(0, 300);
  if (body.available !== undefined) out.available = !!body.available;
  if (body.image !== undefined) {
    const img = String(body.image);
    const ok = img === '' || /^https?:\/\//.test(img) || img.startsWith('/') || /^data:image\/(png|jpe?g|webp|gif);base64,/.test(img);
    if (!ok) throw new HttpError(400, 'Image must be an uploaded picture or an image URL.');
    if (img.length > 1_500_000) throw new HttpError(400, 'Image is too large. Use a picture under 1 MB.');
    out.image = img;
  }
  return out;
}

router.get('/menu', wrap(async (req, res) => {
  const items = await MenuItem.find().sort({ category: 1, name: 1 });
  res.json({ items, categories: MenuItem.CATEGORIES, lowStockThreshold: LOW_STOCK });
}));

router.post('/menu', wrap(async (req, res) => {
  const item = await MenuItem.create(menuFields(req.body, false));
  res.status(201).json({ item });
}));

router.patch('/menu/:id', wrap(async (req, res) => {
  checkId(req.params.id);
  const item = await MenuItem.findByIdAndUpdate(req.params.id, { $set: menuFields(req.body, true) }, { new: true, runValidators: true });
  if (!item) throw new HttpError(404, 'Menu item not found.');
  res.json({ item });
}));

router.delete('/menu/:id', wrap(async (req, res) => {
  checkId(req.params.id);
  const item = await MenuItem.findByIdAndDelete(req.params.id);
  if (!item) throw new HttpError(404, 'Menu item not found.');
  res.json({ message: `${item.name} was deleted.` });
}));

// ---------- orders ----------
router.get('/orders', wrap(async (req, res) => {
  const filter = {};
  if (Order.STATUSES.includes(req.query.status)) filter.status = req.query.status;
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '')) {
    const from = new Date(req.query.date + 'T00:00:00');
    filter.createdAt = { $gte: from, $lt: new Date(from.getTime() + 86400000) };
  }
  const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(300).populate('userId', 'name phone email');
  res.json({ orders: orders.map(shapeOrder) });
}));

// ---------- reports ----------
router.get('/reports', wrap(async (req, res) => {
  const today = startOfToday();
  const since = new Date(today.getTime() - 6 * 86400000);

  const [overall, popular, recentOrders, byStatus, lowStock] = await Promise.all([
    Order.aggregate([{ $group: { _id: null, sales: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$totalAmount', 0] } }, orders: { $sum: 1 } } }]),
    Order.aggregate([
      { $unwind: '$items' },
      { $group: { _id: '$items.name', quantity: { $sum: '$items.quantity' }, revenue: { $sum: '$items.subtotal' } } },
      { $sort: { quantity: -1 } },
      { $limit: 8 }
    ]),
    Order.find({ createdAt: { $gte: since } }).select('createdAt totalAmount paymentStatus'),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    MenuItem.find({ stock: { $lte: LOW_STOCK } }).sort({ stock: 1 }).select('name category stock available')
  ]);

  const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(since.getTime() + i * 86400000);
    days.push({ date: key(d), orders: 0, sales: 0 });
  }
  for (const o of recentOrders) {
    const row = days.find(x => x.date === key(o.createdAt));
    if (row) { row.orders += 1; if (o.paymentStatus === 'Paid') row.sales += o.totalAmount; }
  }

  res.json({
    totalSales: overall[0]?.sales || 0,
    totalOrders: overall[0]?.orders || 0,
    activeOrders: await Order.countDocuments({ status: { $in: ACTIVE } }),
    popular: popular.map(p => ({ name: p._id, quantity: p.quantity, revenue: p.revenue })),
    daily: days,
    byStatus: Object.fromEntries(byStatus.map(s => [s._id, s.count])),
    lowStock,
    lowStockThreshold: LOW_STOCK
  });
}));

module.exports = router;
