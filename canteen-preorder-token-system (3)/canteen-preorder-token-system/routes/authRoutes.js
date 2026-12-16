const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { requireLogin } = require('../middleware/auth');
const { HttpError, wrap } = require('../middleware/helpers');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+\-\s]{10,15}$/;

const publicUser = u => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role });

// Student self-registration (staff/admin accounts are created by the admin)
router.post('/register', wrap(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const password = String(req.body.password || '');

  if (name.length < 2) throw new HttpError(400, 'Please enter your full name.');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (!PHONE_RE.test(phone)) throw new HttpError(400, 'Please enter a valid phone number (10 digits).');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');
  if (await User.findOne({ email })) throw new HttpError(409, 'An account with this email already exists.');

  const user = await User.create({
    name, email, phone, role: 'student', password: await bcrypt.hash(password, 10)
  });
  req.session.userId = user._id.toString();
  res.status(201).json({ user: publicUser(user) });
}));

// Login for any portal. `role` is the portal the person is trying to enter.
router.post('/login', wrap(async (req, res, next) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const portal = req.body.role;

  if (!email || !password) throw new HttpError(400, 'Enter your email and password.');
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new HttpError(401, 'Incorrect email or password.');
  }
  if (!user.active) throw new HttpError(403, 'This account has been deactivated. Please contact the admin.');
  if (portal && user.role !== portal) {
    throw new HttpError(403, `This account is not a ${portal} account. Use the ${user.role} portal instead.`);
  }

  req.session.regenerate(err => {
    if (err) return next(err);
    req.session.userId = user._id.toString();
    req.session.save(() => res.json({ user: publicUser(user) }));
  });
}));

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ message: 'Logged out.' });
  });
});

router.get('/me', requireLogin, (req, res) => res.json({ user: publicUser(req.user) }));

module.exports = router;
