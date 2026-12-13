// routes/account.js - wishlist, addresses, newsletter
const router = require('express').Router();
const db = require('../db');
const { requireAuth } = require('../lib/auth');
const { parseProduct } = require('../lib/pricing');

router.get('/wishlist', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT p.* FROM wishlist w JOIN products p ON p.id = w.product_id WHERE w.user_id = ? ORDER BY p.id DESC').all(req.user.id);
  res.json(rows.map((p) => ({ ...parseProduct(p), images: [1, 2, 3].map((i) => `/img/p${p.id}-${i}.svg`), discount: Math.round(100 * (p.mrp - p.price) / p.mrp) })));
});

router.get('/wishlist/ids', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT product_id FROM wishlist WHERE user_id = ?').all(req.user.id).map((r) => r.product_id));
});

// toggle
router.post('/wishlist/:id', requireAuth, (req, res) => {
  const pid = Number(req.params.id);
  if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(pid)) return res.status(404).json({ error: 'Product not found.' });
  const exists = db.prepare('SELECT 1 FROM wishlist WHERE user_id = ? AND product_id = ?').get(req.user.id, pid);
  if (exists) db.prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?').run(req.user.id, pid);
  else db.prepare('INSERT INTO wishlist (user_id, product_id) VALUES (?,?)').run(req.user.id, pid);
  res.json({ wishlisted: !exists });
});

router.get('/addresses', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY id DESC').all(req.user.id));
});

router.post('/addresses', requireAuth, (req, res) => {
  const a = req.body || {};
  if (!a.full_name || !a.line1 || !a.city || !a.state) return res.status(400).json({ error: 'Please complete all address fields.' });
  if (!/^\d{10}$/.test(a.phone || '')) return res.status(400).json({ error: 'Enter a valid 10-digit phone number.' });
  if (!/^\d{6}$/.test(a.pincode || '')) return res.status(400).json({ error: 'Enter a valid 6-digit pincode.' });
  const info = db.prepare('INSERT INTO addresses (user_id, full_name, phone, line1, city, state, pincode) VALUES (?,?,?,?,?,?,?)')
    .run(req.user.id, a.full_name, a.phone, a.line1, a.city, a.state, a.pincode);
  res.status(201).json(db.prepare('SELECT * FROM addresses WHERE id = ?').get(info.lastInsertRowid));
});

router.delete('/addresses/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

router.post('/newsletter', (req, res) => {
  const email = ((req.body && req.body.email) || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  db.prepare('INSERT OR IGNORE INTO newsletter (email) VALUES (?)').run(email);
  res.json({ ok: true });
});

module.exports = router;
