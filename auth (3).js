// routes/auth.js - register, login, profile
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { sign, requireAuth } = require('../lib/auth');

const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');
const safe = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone });

router.post('/register', (req, res) => {
  const { name, email, phone, password } = req.body || {};
  if (!name || name.trim().length < 2) return res.status(400).json({ error: 'Please enter your name.' });
  if (!emailOk(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  if (!password || password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  if (phone && !/^\d{10}$/.test(phone)) return res.status(400).json({ error: 'Phone must be 10 digits.' });
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email.toLowerCase()))
    return res.status(409).json({ error: 'An account with this email already exists.' });

  const info = db.prepare('INSERT INTO users (name, email, phone, password_hash) VALUES (?,?,?,?)')
    .run(name.trim(), email.toLowerCase(), phone || null, bcrypt.hashSync(password, 10));
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ token: sign(user), user: safe(user) });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get((email || '').toLowerCase());
  if (!user || !bcrypt.compareSync(password || '', user.password_hash))
    return res.status(401).json({ error: 'Incorrect email or password.' });
  res.json({ token: sign(user), user: safe(user) });
});

router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(401).json({ error: 'Account not found.' });
  res.json({ user: safe(user) });
});

router.put('/me', requireAuth, (req, res) => {
  const { name, phone } = req.body || {};
  if (!name || name.trim().length < 2) return res.status(400).json({ error: 'Please enter your name.' });
  if (phone && !/^\d{10}$/.test(phone)) return res.status(400).json({ error: 'Phone must be 10 digits.' });
  db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name.trim(), phone || null, req.user.id);
  res.json({ user: safe(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});

module.exports = router;
