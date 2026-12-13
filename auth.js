// lib/auth.js - JWT helpers + middleware
const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'urbankart-dev-secret-change-me';

const sign = (user) => jwt.sign({ id: user.id, email: user.email }, SECRET, { expiresIn: '7d' });

function readUser(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  try { return jwt.verify(h.slice(7), SECRET); } catch { return null; }
}

// Requires a valid token
function requireAuth(req, res, next) {
  const u = readUser(req);
  if (!u) return res.status(401).json({ error: 'Please log in to continue.' });
  req.user = u;
  next();
}

module.exports = { sign, readUser, requireAuth };
