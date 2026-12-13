// routes/orders.js - quote, place order, history, tracking
const router = require('express').Router();
const db = require('../db');
const { requireAuth } = require('../lib/auth');
const { quote } = require('../lib/pricing');

const STAGES = ['Order Placed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];
const MINUTES_PER_STAGE = 1; // DEMO MODE: progresses every minute. Use 24*60 for a real-looking store.

// status auto-advances with time so you can demo tracking without an admin panel
function refreshStatus(order) {
  const mins = (Date.now() - new Date(order.created_at + 'Z').getTime()) / 60000;
  const stage = Math.min(STAGES.length - 1, Math.floor(mins / MINUTES_PER_STAGE));
  if (stage > order.status) {
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(stage, order.id);
    order.status = stage;
  }
  return order;
}

function fullOrder(order) {
  refreshStatus(order);
  const items = db.prepare('SELECT product_id, name, size, color, qty, price FROM order_items WHERE order_id = ?').all(order.id)
    .map((i) => ({ ...i, image: `/img/p${i.product_id}-1.svg` }));
  const start = new Date(order.created_at + 'Z').getTime();
  const timeline = STAGES.map((label, i) => ({
    label, done: i <= order.status,
    at: i <= order.status ? new Date(start + i * MINUTES_PER_STAGE * 60000).toISOString() : null
  }));
  return { ...order, stageLabel: STAGES[order.status], timeline, items };
}

router.post('/quote', (req, res) => {
  try {
    const { items, coupon, paymentMethod } = req.body || {};
    res.json(quote(items, coupon, paymentMethod));
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.post('/', requireAuth, (req, res) => {
  try {
    const { items, coupon, paymentMethod, address, upiId, card } = req.body || {};
    if (!['UPI', 'CARD', 'COD'].includes(paymentMethod)) throw new Error('Select a payment method.');

    // address validation
    const a = address || {};
    if (!a.full_name || !a.line1 || !a.city || !a.state) throw new Error('Please complete the delivery address.');
    if (!/^\d{10}$/.test(a.phone || '')) throw new Error('Enter a valid 10-digit phone number.');
    if (!/^\d{6}$/.test(a.pincode || '')) throw new Error('Enter a valid 6-digit pincode.');

    // payment validation (simulated gateway - nothing is stored)
    if (paymentMethod === 'UPI' && !/^[\w.\-]{2,}@[\w]{2,}$/.test(upiId || '')) throw new Error('Enter a valid UPI ID (e.g. name@upi).');
    if (paymentMethod === 'CARD') {
      const num = String((card && card.number) || '').replace(/\s/g, '');
      if (!/^\d{16}$/.test(num)) throw new Error('Card number must be 16 digits.');
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test((card && card.expiry) || '')) throw new Error('Card expiry must be MM/YY.');
      if (!/^\d{3}$/.test((card && card.cvv) || '')) throw new Error('CVV must be 3 digits.');
    }

    const q = quote(items, coupon, paymentMethod);
    const code = 'UK-' + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(Math.random() * 90 + 10);

    const orderId = db.transaction(() => {
      const info = db.prepare(`INSERT INTO orders
        (code, user_id, subtotal, discount, shipping, total, coupon, payment_method, payment_status,
         ship_name, ship_phone, ship_line1, ship_city, ship_state, ship_pincode)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(code, req.user.id, q.subtotal, q.discount, q.shipping + q.codFee, q.total, q.coupon, paymentMethod,
          paymentMethod === 'COD' ? 'Pay on delivery' : 'Paid',
          a.full_name, a.phone, a.line1, a.city, a.state, a.pincode);
      const insItem = db.prepare('INSERT INTO order_items (order_id, product_id, name, size, color, qty, price) VALUES (?,?,?,?,?,?,?)');
      const dec = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?');
      for (const l of q.lines) {
        if (dec.run(l.qty, l.productId, l.qty).changes === 0) throw new Error(`"${l.name}" just went out of stock.`);
        insItem.run(info.lastInsertRowid, l.productId, l.name, l.size, l.color, l.qty, l.price);
      }
      return info.lastInsertRowid;
    })();

    res.status(201).json({ order: fullOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)) });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

router.get('/', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  res.json(rows.map(fullOrder));
});

// Tracking: logged-in owner, OR order code + the email used on the account
router.get('/track/:code', (req, res) => {
  const row = db.prepare(`SELECT o.*, u.email FROM orders o JOIN users u ON u.id = o.user_id WHERE o.code = ?`).get(req.params.code.trim().toUpperCase());
  const email = (req.query.email || '').toLowerCase();
  if (!row || row.email !== email) return res.status(404).json({ error: 'No order found with that code and email.' });
  const { email: _omit, ...order } = row;
  res.json(fullOrder(order));
});

module.exports = router;
