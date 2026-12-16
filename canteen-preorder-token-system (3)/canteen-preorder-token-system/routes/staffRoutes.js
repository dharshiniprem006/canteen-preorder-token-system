const express = require('express');
const Order = require('../models/Order');
const { requireRole } = require('../middleware/auth');
const { wrap, shapeOrder, startOfToday } = require('../middleware/helpers');

const router = express.Router();

// Order queue: everything still in progress, plus what was collected today
router.get('/orders', requireRole('staff'), wrap(async (req, res) => {
  const orders = await Order.find({
    $or: [
      { status: { $in: ['PLACED', 'PREPARING', 'READY'] } },
      { status: 'COLLECTED', updatedAt: { $gte: startOfToday() } }
    ]
  }).sort({ createdAt: 1 }).populate('userId', 'name phone email');

  res.json({ orders: orders.map(shapeOrder) });
}));

module.exports = router;
