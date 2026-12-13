// lib/pricing.js - single source of truth for cart totals (never trust client prices)
const db = require('../db');

const FREE_SHIPPING_ABOVE = 999;
const SHIPPING_FEE = 79;
const COD_FEE = 30;

function parseProduct(p) {
  return p && { ...p, colors: JSON.parse(p.colors), sizes: JSON.parse(p.sizes) };
}

// items: [{productId, qty, size, color}]
function quote(items, couponCode, paymentMethod) {
  if (!Array.isArray(items) || items.length === 0) throw new Error('Your cart is empty.');
  const lines = [];
  let subtotal = 0;
  for (const it of items) {
    const p = parseProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(Number(it.productId)));
    if (!p) throw new Error('A product in your cart no longer exists.');
    const qty = Math.max(1, Math.min(10, parseInt(it.qty, 10) || 1));
    if (p.stock < qty) throw new Error(`Only ${p.stock} left of "${p.name}".`);
    if (it.size && !p.sizes.includes(it.size)) throw new Error(`Invalid size for "${p.name}".`);
    lines.push({ productId: p.id, name: p.name, price: p.price, mrp: p.mrp, qty, size: it.size || p.sizes[0], color: it.color || p.colors[0].name });
    subtotal += p.price * qty;
  }

  let discount = 0, coupon = null, couponMessage = null;
  if (couponCode) {
    const c = db.prepare('SELECT * FROM coupons WHERE code = ?').get(String(couponCode).trim().toUpperCase());
    if (!c) couponMessage = 'Invalid coupon code.';
    else if (subtotal < c.min_order) couponMessage = `Add items worth Rs.${c.min_order - subtotal} more to use ${c.code}.`;
    else {
      discount = c.type === 'percent' ? Math.round(subtotal * c.value / 100) : c.value;
      discount = Math.min(discount, subtotal);
      coupon = c.code;
      couponMessage = `${c.code} applied: ${c.description}`;
    }
  }
  const afterDiscount = subtotal - discount;
  const shipping = afterDiscount >= FREE_SHIPPING_ABOVE ? 0 : SHIPPING_FEE;
  const codFee = paymentMethod === 'COD' ? COD_FEE : 0;
  const total = afterDiscount + shipping + codFee;
  return { lines, subtotal, discount, shipping, codFee, total, coupon, couponMessage };
}

module.exports = { quote, parseProduct, FREE_SHIPPING_ABOVE };
