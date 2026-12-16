const mongoose = require('mongoose');

const STATUSES = ['PLACED', 'PREPARING', 'READY', 'COLLECTED'];
const PAYMENT_METHODS = ['UPI', 'Google Pay', 'Card', 'Cash on Pickup'];

const orderItemSchema = new mongoose.Schema({
  menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 },
  subtotal: { type: Number, required: true, min: 0 }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  tokenNumber: { type: Number, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: { type: [orderItemSchema], validate: v => v.length > 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
  paymentStatus: { type: String, enum: ['Paid', 'Pending'], default: 'Pending' },
  paymentInfo: { type: String, default: '' }, // masked reference only, never full card data
  transactionId: { type: String, default: '' },
  status: { type: String, enum: STATUSES, default: 'PLACED', index: true },
  statusHistory: [{ _id: false, status: String, at: { type: Date, default: Date.now } }],
  estimatedPickup: { type: Date }
}, { timestamps: true }); // adds createdAt + updatedAt

const Order = mongoose.model('Order', orderSchema);
Order.STATUSES = STATUSES;
Order.PAYMENT_METHODS = PAYMENT_METHODS;
module.exports = Order;
