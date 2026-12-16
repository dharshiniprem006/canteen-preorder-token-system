const express = require('express');
const mongoose = require('mongoose');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Counter = require('../models/Counter');
const { requireRole, requireLogin } = require('../middleware/auth');
const { HttpError, wrap, pad, shapeOrder } = require('../middleware/helpers');

const router = express.Router();

const NEXT_STATUS = { PLACED: 'PREPARING', PREPARING: 'READY', READY: 'COLLECTED' };

// ---------- simulated payment validation (nothing is charged, nothing sensitive is stored) ----------
function validatePayment(method, d = {}) {
  if (!Order.PAYMENT_METHODS.includes(method)) throw new HttpError(400, 'Choose a payment method.');

  if (method === 'UPI' || method === 'Google Pay') {
    const upi = String(d.upiId || '').trim();
    if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upi)) throw new HttpError(400, 'Enter a valid UPI ID, for example name@okbank.');
    const [user, handle] = upi.split('@');
    return { info: `${method}: ${user.slice(0, 2)}***@${handle}`, status: 'Paid' };
  }

  if (method === 'Card') {
    const num = String(d.cardNumber || '').replace(/\s+/g, '');
    if (!/^\d{16}$/.test(num)) throw new HttpError(400, 'Card number must be 16 digits.');
    const m = String(d.expiry || '').match(/^(\d{2})\/(\d{2})$/);
    if (!m || +m[1] < 1 || +m[1] > 12) throw new HttpError(400, 'Enter the card expiry as MM/YY.');
    const expires = new Date(2000 + +m[2], +m[1], 1); // first day after expiry month
    if (expires <= new Date()) throw new HttpError(400, 'This card has expired.');
    if (!/^\d{3,4}$/.test(String(d.cvv || ''))) throw new HttpError(400, 'Enter the 3 or 4 digit CVV.');
    return { info: `Card ending ${num.slice(-4)}`, status: 'Paid' };
  }

  return { info: 'Pay at the counter on pickup', status: 'Pending' };
}

async function notify(userId, orderId, message) {
  return Notification.create({ userId, orderId, message });
}

// ---------- student: place an order ----------
router.post('/orders', requireRole('student'), wrap(async (req, res) => {
  const { items, paymentMethod, paymentDetails } = req.body;
  if (!Array.isArray(items) || !items.length) throw new HttpError(400, 'Your cart is empty.');

  const wanted = new Map(); // menuItemId -> quantity
  for (const it of items) {
    const qty = Number(it.quantity);
    if (!mongoose.isValidObjectId(it.menuItemId) || !Number.isInteger(qty) || qty < 1 || qty > 20) {
      throw new HttpError(400, 'One of the cart items is invalid.');
    }
    const key = String(it.menuItemId);
    wanted.set(key, (wanted.get(key) || 0) + qty);
  }

  const payment = validatePayment(paymentMethod, paymentDetails);

  const docs = await MenuItem.find({ _id: { $in: [...wanted.keys()] } });
  if (docs.length !== wanted.size) throw new HttpError(409, 'Some items are no longer on the menu. Please refresh your cart.');
  for (const d of docs) {
    const qty = wanted.get(String(d._id));
    if (!d.available || d.stock < 1) throw new HttpError(409, `${d.name} is currently unavailable.`);
    if (qty > d.stock) throw new HttpError(409, `Only ${d.stock} of ${d.name} left.`);
  }

  // Reserve stock atomically so two students can't buy the last portion
  const reserved = [];
  const rollback = () => Promise.all(reserved.map(r => MenuItem.updateOne({ _id: r.id }, { $inc: { stock: r.qty } })));
  try {
    for (const d of docs) {
      const qty = wanted.get(String(d._id));
      const ok = await MenuItem.findOneAndUpdate(
        { _id: d._id, available: true, stock: { $gte: qty } },
        { $inc: { stock: -qty } }
      );
      if (!ok) throw new HttpError(409, `${d.name} just ran out. Please update your cart.`);
      reserved.push({ id: d._id, qty });
    }

    const lines = docs.map(d => {
      const quantity = wanted.get(String(d._id));
      return { menuItemId: d._id, name: d.name, quantity, unitPrice: d.price, subtotal: +(d.price * quantity).toFixed(2) };
    });
    const totalAmount = +lines.reduce((s, l) => s + l.subtotal, 0).toFixed(2);

    const queue = await Order.countDocuments({ status: { $in: ['PLACED', 'PREPARING'] } });
    const minutes = Math.max(...docs.map(d => d.prepMinutes)) + Math.min(queue * 2, 20);
    const estimatedPickup = new Date(Date.now() + minutes * 60000);

    const tokenNumber = await Counter.next('orderToken'); // unique, never reused
    const order = await Order.create({
      tokenNumber,
      userId: req.user._id,
      items: lines,
      totalAmount,
      paymentMethod,
      paymentStatus: payment.status,
      paymentInfo: payment.info,
      transactionId: payment.status === 'Paid' ? 'TXN' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase() : '',
      status: 'PLACED',
      statusHistory: [{ status: 'PLACED', at: new Date() }],
      estimatedPickup
    });

    await notify(req.user._id, order._id, `Order #${pad(tokenNumber)} placed successfully.`);
    const staff = await User.find({ role: 'staff', active: true }).select('_id');
    if (staff.length) {
      await Notification.insertMany(staff.map(s => ({ userId: s._id, orderId: order._id, message: `New Order — Token #${pad(tokenNumber)}` })));
    }

    res.status(201).json({ order, message: 'Payment successful. Your order has been placed.' });
  } catch (err) {
    await rollback();
    throw err;
  }
}));

// ---------- student: own orders ----------
router.get('/orders', requireRole('student'), wrap(async (req, res) => {
  const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });
  res.json({ orders });
}));

router.get('/orders/:id', requireLogin, wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid order id.');
  const order = await Order.findById(req.params.id).populate('userId', 'name phone email');
  if (!order) throw new HttpError(404, 'Order not found.');
  const ownerId = order.userId._id.toString();
  if (req.user.role === 'student' && ownerId !== req.user._id.toString()) throw new HttpError(403, 'This is not your order.');
  res.json({ order: shapeOrder(order) });
}));

// ---------- staff: move an order through the workflow ----------
router.patch('/orders/:id/status', requireRole('staff'), wrap(async (req, res) => {
  const status = String(req.body.status || '').toUpperCase();
  if (!['PREPARING', 'READY', 'COLLECTED'].includes(status)) throw new HttpError(400, 'Invalid status.');
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid order id.');

  const order = await Order.findById(req.params.id);
  if (!order) throw new HttpError(404, 'Order not found.');
  if (NEXT_STATUS[order.status] !== status) {
    throw new HttpError(409, `Order #${pad(order.tokenNumber)} is ${order.status}. It can't move to ${status}.`);
  }

  const set = { status };
  if (status === 'COLLECTED') set.paymentStatus = 'Paid'; // cash is settled at the counter
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status }, // guards against two staff clicking at once
    { $set: set, $push: { statusHistory: { status, at: new Date() } } },
    { new: true }
  ).populate('userId', 'name phone email');
  if (!updated) throw new HttpError(409, 'Another staff member already updated this order.');

  const t = pad(updated.tokenNumber);
  const messages = {
    PREPARING: `Your order #${t} is now being prepared.`,
    READY: `Your food has been prepared!\nToken #${t} is ready for collection.`,
    COLLECTED: `Your order #${t} has been collected successfully.`
  };
  await notify(updated.userId._id, updated._id, messages[status]);

  const staffMessage = status === 'COLLECTED' ? `Order #${t} has been collected successfully.` : messages[status];
  res.json({ order: shapeOrder(updated), message: staffMessage });
}));

// ---------- notifications for the logged-in user ----------
router.get('/notifications', requireLogin, wrap(async (req, res) => {
  const notifications = await Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(50);
  const unread = await Notification.countDocuments({ userId: req.user._id, read: false });
  res.json({ notifications, unread });
}));

router.patch('/notifications/read', requireLogin, wrap(async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, read: false }, { $set: { read: true } });
  res.json({ message: 'Marked as read.' });
}));

module.exports = router;
