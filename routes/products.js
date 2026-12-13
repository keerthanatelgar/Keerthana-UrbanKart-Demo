// routes/products.js - listing, filters, search suggestions, detail, reviews
const router = require('express').Router();
const db = require('../db');
const { requireAuth } = require('../lib/auth');
const { parseProduct } = require('../lib/pricing');
  const productImages = {
  // MEN
  1: 'men1.jpg',    // Classic Cotton Crew Tee
  2: 'men3.1.jpg',  // Slim Fit Stretch Jeans
  3: 'men2.jpg',    // Oversized Fleece Hoodie
  4: 'men6.jpg',    // Linen Blend Casual Shirt
  5: 'men7.jpg',    // Chino Trousers
  6: 'men4.jpg',    // Sports Dry-Fit Tee

  // WOMEN
  7: 'women1.jpg',  // Floral Wrap Midi Dress
  8: 'women2.jpg',  // High-Rise Skinny Jeans
  9: 'women4.jpg',  // Cropped Cotton Top
  10: 'women5.jpg', // Cozy Zip Hoodie
  11: 'women6.jpg', // Pleated Party Dress
  12: 'women7.jpg', // Wide Leg Palazzo Pants

  // KIDS
  13: 'kd1.jpg',    // Kids Graphic Tee
  14: 'kd3.jpg',    // Kids Denim Dungaree Pants
  15: 'kd4.jpg',    // Kids Hooded Sweatshirt
  16: 'kd2.jpg',    // Kids Twirl Party Dress

  // ACCESSORIES
  17: 'a1.jpg',    // Leather Look Backpack
  18: 'a5.jpg',    // Canvas Tote Bag
  19: 'a3.jpg',    // Classic Baseball Cap
  20: 'a2.jpg',    // Minimal Analog Watch
  21: 'a4.jpg',    // UV400 Aviator Sunglasses
  22: 'a6.jpg',    // Woolen Winter Beanie

  // OTHER
  23: 'men5.jpg',   // Striped Polo T-Shirt
  24: 'women3.jpg'  // Printed Kurti Dress
};

const img = (p) => {
  const file = productImages[p.id];
  return file ? [`/img/${file}`] : [];
};

const shape = (p) => ({
  ...parseProduct(p),
  images: img(p),
  discount: Math.round(100 * (p.mrp - p.price) / p.mrp)
});

router.get('/', (req, res) => {
  const { category, q, brand, color, size, minPrice, maxPrice, sort, isNew, best } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(48, parseInt(req.query.limit, 10) || 12);

  const where = [], args = [];
  if (category) { where.push('category = ?'); args.push(category); }
  if (q) { where.push('(name LIKE ? OR brand LIKE ? OR category LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (brand) { const b = brand.split(','); where.push(`brand IN (${b.map(() => '?').join(',')})`); args.push(...b); }
  if (minPrice) { where.push('price >= ?'); args.push(Number(minPrice)); }
  if (maxPrice) { where.push('price <= ?'); args.push(Number(maxPrice)); }
  if (isNew) where.push('is_new = 1');
  if (best) where.push('is_bestseller = 1');

  const orderBy = {
    price_asc: 'price ASC', price_desc: 'price DESC', popularity: 'popularity DESC',
    rating: 'rating DESC', newest: 'id DESC'
  }[sort] || 'popularity DESC';

  let rows = db.prepare(`SELECT * FROM products ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${orderBy}`).all(...args).map(parseProduct);

  // size / colour live inside JSON columns, filter in JS
  if (size) { const s = size.split(','); rows = rows.filter((p) => p.sizes.some((x) => s.includes(x))); }
  if (color) { const c = color.split(','); rows = rows.filter((p) => p.colors.some((x) => c.includes(x.name))); }

  const total = rows.length;
  const items = rows.slice((page - 1) * limit, page * limit).map((p) => ({ ...p, images: img(p), discount: Math.round(100 * (p.mrp - p.price) / p.mrp) }));
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

// filter options for the sidebar
router.get('/facets', (req, res) => {
  const all = db.prepare('SELECT brand, colors, sizes FROM products').all().map(parseProduct);
  res.json({
    brands: [...new Set(all.map((p) => p.brand))].sort(),
    colors: [...new Map(all.flatMap((p) => p.colors).map((c) => [c.name, c])).values()],
    sizes: ['S', 'M', 'L', 'XL', '2-3Y', '4-5Y', '6-7Y', '8-9Y', 'Free Size']
  });
});

// search-as-you-type
router.get('/suggest', (req, res) => {
  const q = (req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const rows = db.prepare('SELECT id, name, category, price FROM products WHERE name LIKE ? OR brand LIKE ? OR category LIKE ? ORDER BY popularity DESC LIMIT 6')
    .all(`%${q}%`, `%${q}%`, `%${q}%`);
  res.json(rows.map((p) => ({ ...p, image: `/img/${productImages[p.id]}` })));
});

router.get('/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id));
  if (!p) return res.status(404).json({ error: 'Product not found.' });
  const reviews = db.prepare(`SELECT r.id, r.rating, r.comment, r.created_at, u.name FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.product_id = ? ORDER BY r.id DESC`).all(p.id);
  const related = db.prepare('SELECT * FROM products WHERE category = ? AND id != ? ORDER BY popularity DESC LIMIT 4').all(p.category, p.id).map(shape);
  res.json({ product: shape(p), reviews, related });
});

router.post('/:id/reviews', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const rating = parseInt(req.body.rating, 10);
  const comment = (req.body.comment || '').trim().slice(0, 500);
  if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(id)) return res.status(404).json({ error: 'Product not found.' });
  if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: 'Choose a rating from 1 to 5.' });
  db.prepare('INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?,?,?,?)').run(id, req.user.id, rating, comment);
  const agg = db.prepare('SELECT AVG(rating) a, COUNT(*) c FROM reviews WHERE product_id = ?').get(id);
  db.prepare('UPDATE products SET rating = ?, rating_count = ? WHERE id = ?').run(Math.round(agg.a * 10) / 10, agg.c, id);
  res.status(201).json({ ok: true });
});

module.exports = router;