const User = require('../models/User');
const { HttpError, wrap } = require('./helpers');

// Ensures there is a logged-in, active user. Loads the user onto req.user.
const requireLogin = wrap(async (req, res, next) => {
  if (!req.session || !req.session.userId) throw new HttpError(401, 'Please log in to continue.');
  const user = await User.findById(req.session.userId).select('-password');
  if (!user || !user.active) {
    req.session.destroy(() => {});
    throw new HttpError(401, 'Your account is not active. Please contact the admin.');
  }
  req.user = user;
  next();
});

// Ensures the logged-in user has one of the allowed roles.
const requireRole = (...roles) => [
  requireLogin,
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, 'You do not have access to this portal.'));
    }
    next();
  }
];

module.exports = { requireLogin, requireRole };
