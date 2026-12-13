// db.js - SQLite schema + seed data (run `npm run seed` to reset)
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const DB_FILE = path.join(__dirname, 'urbankart.db');
const IMG_DIR = path.join(__dirname, 'public', 'img');

if (process.argv.includes('--reset') && fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE);

const db = new Database(DB_FILE);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  brand TEXT NOT NULL,
  category TEXT NOT NULL,          -- Men | Women | Kids | Accessories
  price INTEGER NOT NULL,          -- selling price in INR
  mrp INTEGER NOT NULL,            -- original price
  colors TEXT NOT NULL,            -- JSON array [{name, hex}]
  sizes TEXT NOT NULL,             -- JSON array
  stock INTEGER NOT NULL,
  description TEXT,
  rating REAL DEFAULT 0,
  rating_count INTEGER DEFAULT 0,
  popularity INTEGER DEFAULT 0,
  shape TEXT NOT NULL,
  is_new INTEGER DEFAULT 0,
  is_bestseller INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS wishlist (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, product_id)
);
CREATE TABLE IF NOT EXISTS addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  line1 TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  type TEXT NOT NULL,              -- percent | flat
  value INTEGER NOT NULL,
  min_order INTEGER DEFAULT 0,
  description TEXT
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  shipping INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  coupon TEXT,
  payment_method TEXT NOT NULL,    -- UPI | CARD | COD
  payment_status TEXT NOT NULL,
  status INTEGER NOT NULL DEFAULT 0,  -- index into STAGES
  ship_name TEXT, ship_phone TEXT, ship_line1 TEXT, ship_city TEXT, ship_state TEXT, ship_pincode TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  name TEXT NOT NULL,
  size TEXT,
  color TEXT,
  qty INTEGER NOT NULL,
  price INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS newsletter (
  email TEXT PRIMARY KEY,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_products_cat ON products(category);
CREATE INDEX IF NOT EXISTS idx_reviews_prod ON reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
`);

/* ---------- SVG placeholder images (no downloads needed) ---------- */
const SHAPES = {
  tshirt: 'M30 20 L50 12 Q60 24 70 12 L90 20 L100 44 L84 50 L84 104 L36 104 L36 50 L20 44 Z',
  hoodie: 'M28 24 L48 14 Q60 30 72 14 L92 24 L104 56 L88 62 L88 106 L32 106 L32 62 L16 56 Z M48 14 Q60 4 72 14',
  pants:  'M36 12 L84 12 L88 108 L66 108 L60 44 L54 108 L32 108 Z',
  dress:  'M46 10 L74 10 L70 40 L92 108 L28 108 L50 40 Z',
  bag:    'M22 40 L98 40 L104 108 L16 108 Z M42 40 Q42 16 60 16 Q78 16 78 40',
  cap:    'M24 64 Q24 24 62 24 Q94 24 96 64 L112 68 Q112 78 96 76 L24 76 Z',
  watch:  'M44 8 L76 8 L74 32 L46 32 Z M44 112 L76 112 L74 88 L46 88 Z M36 32 L84 32 L84 88 L36 88 Z',
  shades: 'M10 44 Q10 36 20 36 L50 36 Q58 36 58 48 Q58 66 36 66 Q10 66 10 44 Z M62 48 Q62 36 70 36 L100 36 Q110 36 110 44 Q110 66 84 66 Q62 66 62 48 Z'
};

function writeImages(id, shape, hex, name) {
  const dark = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.floor(v * 0.72)).toString(16).padStart(2, '0');
    return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
  };
  const bgs = ['#F5F5F7', '#E9EDF5', '#FDECEE'];
  const body = SHAPES[shape];
  const detail = [
    '',
    `<circle cx="60" cy="62" r="10" fill="#fff" opacity=".25"/>`,
    `<path d="M30 70 L90 70 M30 80 L90 80" stroke="#fff" stroke-width="2" opacity=".3"/>`
  ];
  for (let i = 0; i < 3; i++) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="600" height="600">
<rect width="120" height="120" fill="${bgs[i]}"/>
<ellipse cx="60" cy="112" rx="34" ry="3.5" fill="#000" opacity=".08"/>
<g transform="${i === 1 ? 'translate(6 4) scale(.9)' : ''}">
<path d="${body}" fill="${hex}" stroke="${dark(hex)}" stroke-width="2" stroke-linejoin="round"/>
${detail[i]}
</g>
<title>${name.replace(/&/g, '&amp;')}</title>
</svg>`;
    fs.writeFileSync(path.join(IMG_DIR, `p${id}-${i + 1}.svg`), svg);
  }
}

/* ---------- Seed ---------- */
function seed() {
  if (db.prepare('SELECT COUNT(*) c FROM products').get().c > 0) return;
  fs.mkdirSync(IMG_DIR, { recursive: true });

  const C = {
    navy: { name: 'Navy', hex: '#1F2A44' }, black: { name: 'Black', hex: '#222222' },
    white: { name: 'White', hex: '#F2F2F2' }, coral: { name: 'Coral', hex: '#FF4D5A' },
    olive: { name: 'Olive', hex: '#6B7A4B' }, sky: { name: 'Sky Blue', hex: '#6CB4EE' },
    mustard: { name: 'Mustard', hex: '#E0A526' }, maroon: { name: 'Maroon', hex: '#7B1E3A' },
    grey: { name: 'Grey', hex: '#8A8F98' }, denim: { name: 'Denim', hex: '#3B5B8C' },
    green: { name: 'Green', hex: '#2E9E5B' }, pink: { name: 'Pink', hex: '#F4A6B8' },
    tan: { name: 'Tan', hex: '#B98B5E' }
  };
  const S = ['S', 'M', 'L', 'XL'], K = ['2-3Y', '4-5Y', '6-7Y', '8-9Y'], ONE = ['Free Size'];

  // name, brand, category, price, mrp, colors, sizes, stock, shape, new, best, rating, count, popularity, description
  const rows = [
    ['Classic Cotton Crew Tee', 'UrbanKart Originals', 'Men', 499, 799, [C.white, C.navy, C.black], S, 120, 'tshirt', 1, 1, 4.4, 312, 98, '100% combed cotton, regular fit crew-neck tee. Soft, breathable and perfect for everyday wear.'],
    ['Slim Fit Stretch Jeans', 'Denimo', 'Men', 1299, 2199, [C.denim, C.black], S, 60, 'pants', 0, 1, 4.3, 241, 91, 'Mid-rise slim fit jeans with 2% elastane for all-day comfort.'],
    ['Oversized Fleece Hoodie', 'Nova', 'Men', 1499, 2499, [C.grey, C.navy, C.maroon], S, 45, 'hoodie', 1, 1, 4.6, 188, 95, 'Heavy 320 GSM brushed fleece hoodie with kangaroo pocket and ribbed cuffs.'],
    ['Linen Blend Casual Shirt', 'Nova', 'Men', 999, 1699, [C.sky, C.white, C.olive], S, 70, 'tshirt', 1, 0, 4.2, 97, 70, 'Lightweight linen-cotton shirt for hot days. Relaxed fit with a button-down collar.'],
    ['Chino Trousers', 'Denimo', 'Men', 1199, 1999, [C.tan, C.navy, C.olive], S, 55, 'pants', 0, 0, 4.1, 76, 62, 'Tailored chinos in stretch twill. Smart enough for office, easy enough for weekends.'],
    ['Sports Dry-Fit Tee', 'Trendly', 'Men', 399, 699, [C.coral, C.black, C.navy], S, 150, 'tshirt', 0, 1, 4.0, 410, 88, 'Moisture-wicking polyester tee for gym and running.'],
    ['Floral Wrap Midi Dress', 'Trendly', 'Women', 1399, 2299, [C.maroon, C.pink, C.navy], S, 40, 'dress', 1, 1, 4.5, 203, 94, 'Flowy wrap dress with adjustable waist tie and a flattering A-line cut.'],
    ['High-Rise Skinny Jeans', 'Denimo', 'Women', 1199, 1999, [C.denim, C.black], S, 65, 'pants', 0, 1, 4.3, 265, 90, 'High-rise skinny jeans with comfortable stretch and a clean finish.'],
    ['Cropped Cotton Top', 'UrbanKart Originals', 'Women', 449, 799, [C.white, C.coral, C.mustard], S, 90, 'tshirt', 1, 0, 4.2, 154, 75, 'Soft cotton cropped top, relaxed fit. Pairs with everything.'],
    ['Cozy Zip Hoodie', 'Nova', 'Women', 1599, 2699, [C.pink, C.grey, C.olive], S, 35, 'hoodie', 0, 0, 4.6, 120, 80, 'Fleece-lined zip hoodie with side pockets.'],
    ['Pleated Party Dress', 'Trendly', 'Women', 1899, 3199, [C.coral, C.navy], S, 25, 'dress', 1, 0, 4.4, 61, 66, 'Pleated chiffon dress with a flattering silhouette for evenings out.'],
    ['Wide Leg Palazzo Pants', 'Trendly', 'Women', 799, 1399, [C.black, C.mustard, C.green], S, 80, 'pants', 0, 0, 4.1, 88, 60, 'Breezy wide-leg palazzo in soft viscose with elastic waistband.'],
    ['Kids Graphic Tee', 'Kidzo', 'Kids', 349, 599, [C.sky, C.coral, C.mustard], K, 100, 'tshirt', 1, 1, 4.5, 143, 85, 'Soft cotton tee with fun prints that survive the washing machine.'],
    ['Kids Denim Dungaree Pants', 'Kidzo', 'Kids', 799, 1299, [C.denim], K, 50, 'pants', 0, 0, 4.2, 54, 55, 'Durable stretch denim with adjustable fit for growing kids.'],
    ['Kids Hooded Sweatshirt', 'Kidzo', 'Kids', 699, 1199, [C.green, C.navy, C.pink], K, 60, 'hoodie', 1, 0, 4.4, 72, 64, 'Warm and soft hoodie for chilly mornings.'],
    ['Kids Twirl Party Dress', 'Kidzo', 'Kids', 899, 1499, [C.pink, C.coral], K, 30, 'dress', 0, 1, 4.7, 96, 82, 'Twirly party dress with soft lining so it never itches.'],
    ['Leather Look Backpack', 'UrbanKart Originals', 'Accessories', 1299, 2199, [C.black, C.tan], ONE, 40, 'bag', 1, 1, 4.4, 177, 89, '20L backpack with padded laptop sleeve, water-resistant fabric and 3 zip compartments.'],
    ['Canvas Tote Bag', 'Trendly', 'Accessories', 399, 699, [C.white, C.olive, C.navy], ONE, 120, 'bag', 0, 0, 4.0, 134, 58, 'Sturdy cotton canvas tote. Reusable, roomy and stylish.'],
    ['Classic Baseball Cap', 'Nova', 'Accessories', 349, 599, [C.navy, C.black, C.coral], ONE, 150, 'cap', 0, 1, 4.1, 201, 72, 'Adjustable cotton cap with embroidered logo.'],
    ['Minimal Analog Watch', 'Nova', 'Accessories', 1799, 3499, [C.black, C.tan], ONE, 30, 'watch', 1, 1, 4.5, 95, 87, 'Slim 40mm analog watch with genuine-look strap and water resistance.'],
    ['UV400 Aviator Sunglasses', 'Trendly', 'Accessories', 699, 1299, [C.black, C.mustard], ONE, 70, 'shades', 0, 0, 4.2, 110, 68, 'Lightweight metal frame with UV400 protection.'],
    ['Woolen Winter Beanie', 'Nova', 'Accessories', 299, 499, [C.grey, C.maroon, C.mustard], ONE, 90, 'cap', 1, 0, 4.0, 47, 40, 'Warm ribbed knit beanie. One size fits all.'],
    ['Striped Polo T-Shirt', 'UrbanKart Originals', 'Men', 699, 1199, [C.navy, C.maroon, C.green], S, 85, 'tshirt', 0, 0, 4.3, 99, 73, 'Piqué cotton polo with contrast stripes.'],
    ['Printed Kurti Dress', 'Trendly', 'Women', 999, 1699, [C.mustard, C.maroon, C.green], S, 55, 'dress', 0, 1, 4.4, 130, 83, 'Everyday printed kurti-dress with three-quarter sleeves.']
  ];

  const ins = db.prepare(`INSERT INTO products
    (name, brand, category, price, mrp, colors, sizes, stock, shape, is_new, is_bestseller, rating, rating_count, popularity, description)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);

  db.transaction(() => {
    for (const r of rows) {
      const info = ins.run(r[0], r[1], r[2], r[3], r[4], JSON.stringify(r[5]), JSON.stringify(r[6]), r[7], r[8], r[9], r[10], r[11], r[12], r[13], r[14]);
      writeImages(info.lastInsertRowid, r[8], r[5][0].hex, r[0]);
    }
    const cp = db.prepare('INSERT INTO coupons (code, type, value, min_order, description) VALUES (?,?,?,?,?)');
    cp.run('WELCOME10', 'percent', 10, 0, '10% off your order');
    cp.run('URBAN200', 'flat', 200, 1499, 'Flat Rs.200 off on orders above Rs.1499');
    cp.run('FESTIVE15', 'percent', 15, 2999, '15% off on orders above Rs.2999');

    // demo user + sample reviews
    const uid = db.prepare('INSERT INTO users (name, email, phone, password_hash) VALUES (?,?,?,?)')
      .run('Demo User', 'demo@urbankart.com', '9876543210', bcrypt.hashSync('demo1234', 10)).lastInsertRowid;
    const rv = db.prepare('INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?,?,?,?)');
    const comments = ['Great quality for the price!', 'Fits perfectly, fabric feels premium.', 'Colour is exactly like the photos.', 'Fast delivery and nice packaging.', 'Good, but runs slightly large.'];
    for (let p = 1; p <= rows.length; p++) {
      rv.run(p, uid, 4 + (p % 2), comments[p % comments.length]);
    }
  })();
  console.log('Database seeded: %d products', rows.length);
}

seed();

module.exports = db;
