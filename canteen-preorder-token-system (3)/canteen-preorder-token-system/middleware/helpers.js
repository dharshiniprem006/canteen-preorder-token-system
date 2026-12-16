class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wrap async route handlers so rejected promises reach the error handler.
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const pad = n => String(n).padStart(3, '0');

// Populated order -> plain object with `student` and plain `userId`
function shapeOrder(doc) {
  const o = doc.toObject ? doc.toObject() : { ...doc };
  if (o.userId && typeof o.userId === 'object' && o.userId._id) {
    o.student = { _id: o.userId._id, name: o.userId.name, phone: o.userId.phone, email: o.userId.email };
    o.userId = o.userId._id;
  }
  return o;
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

module.exports = { HttpError, wrap, pad, shapeOrder, startOfToday };
