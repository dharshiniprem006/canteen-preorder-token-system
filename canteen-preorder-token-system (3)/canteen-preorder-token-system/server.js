require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const mongoose = require('mongoose');

const { seedDatabase } = require('./seed');
const authRoutes = require('./routes/authRoutes');
const menuRoutes = require('./routes/menuRoutes');
const orderRoutes = require('./routes/orderRoutes');
const staffRoutes = require('./routes/staffRoutes');
const adminRoutes = require('./routes/adminRoutes');

const { PORT = 3000, MONGODB_URI, SESSION_SECRET } = process.env;
if (!MONGODB_URI || !SESSION_SECRET) {
  console.error('Missing MONGODB_URI or SESSION_SECRET. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const app = express();
app.use(express.json({ limit: '4mb' })); // admin uploads food images as base64
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 }
}));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', authRoutes);          // /register /login /logout /me
app.use('/api/menu', menuRoutes);
app.use('/api', orderRoutes);         // /orders, /orders/:id, /orders/:id/status, /notifications
app.use('/api/staff', staffRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));

// Central error handler
app.use((err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: err.message });
  if (err.code === 11000) return res.status(409).json({ error: 'That value already exists.' });
  if (err.name === 'ValidationError') return res.status(400).json({ error: Object.values(err.errors).map(e => e.message).join(' ') });
  if (err.name === 'CastError') return res.status(400).json({ error: 'Invalid value supplied.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'The upload is too large.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

mongoose.connect(MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    await seedDatabase();
    app.listen(PORT, () => console.log(`Campus Canteen running at http://localhost:${PORT}`));
  })
  .catch(err => {
    console.error('Could not connect to MongoDB. Is mongod running?\n', err.message);
    process.exit(1);
  });
