/* UrbanKart - app.js : shared helpers loaded on every page */
const UK = (() => {
  /* ---------- helpers ---------- */
  const money = (n) => '₹' + Number(n).toLocaleString('en-IN');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const qs = (k) => new URLSearchParams(location.search).get(k);
  const stars = (r) => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));
  const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /* ---------- auth ---------- */
  const getToken = () => localStorage.getItem('uk_token');
  const getUser = () => { try { return JSON.parse(localStorage.getItem('uk_user')); } catch { return null; } };
  const setAuth = (token, user) => { localStorage.setItem('uk_token', token); localStorage.setItem('uk_user', JSON.stringify(user)); };
  const logout = () => { localStorage.removeItem('uk_token'); localStorage.removeItem('uk_user'); location.href = '/'; };
  const requireLogin = () => {
    if (getToken()) return true;
    location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search);
    return false;
  };

  /* ---------- API ---------- */
  async function api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (getToken()) headers.Authorization = 'Bearer ' + getToken();
    const res = await fetch('/api' + path, { ...opts, headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && getToken()) { localStorage.removeItem('uk_token'); localStorage.removeItem('uk_user'); }
    if (!res.ok) throw new Error(data.error || 'Something went wrong.');
    return data;
  }

  /* ---------- toast ---------- */
  function toast(msg, isErr) {
    let wrap = document.querySelector('.toast-wrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
    const t = document.createElement('div');
    t.className = 'toast' + (isErr ? ' err' : '');
    t.textContent = msg;
    wrap.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  }

  /* ---------- cart (localStorage) ---------- */
  const readCart = () => { try { return JSON.parse(localStorage.getItem('uk_cart')) || []; } catch { return []; } };
  const writeCart = (c) => { localStorage.setItem('uk_cart', JSON.stringify(c)); updateBadges(); };
  const cart = {
    items: readCart,
    count: () => readCart().reduce((s, i) => s + i.qty, 0),
    add(item) {
      const c = readCart();
      const found = c.find((i) => i.productId === item.productId && i.size === item.size && i.color === item.color);
      if (found) found.qty = Math.min(10, found.qty + item.qty); else c.push(item);
      writeCart(c);
    },
    setQty(idx, qty) { const c = readCart(); if (c[idx]) c[idx].qty = Math.max(1, Math.min(10, qty)); writeCart(c); },
    remove(idx) { const c = readCart(); c.splice(idx, 1); writeCart(c); },
    clear() { writeCart([]); }
  };

  /* ---------- wishlist ---------- */
  let wishIds = new Set();
  async function loadWishlist() {
    if (!getToken()) return;
    try { wishIds = new Set(await api('/wishlist/ids')); } catch { /* ignore */ }
    document.querySelectorAll('.heart').forEach((h) => h.classList.toggle('on', wishIds.has(Number(h.dataset.id))));
    updateBadges();
  }
  async function toggleWish(id, btn) {
    if (!requireLogin()) return;
    try {
      const r = await api('/wishlist/' + id, { method: 'POST' });
      r.wishlisted ? wishIds.add(id) : wishIds.delete(id);
      if (btn) btn.classList.toggle('on', r.wishlisted);
      toast(r.wishlisted ? 'Added to wishlist ♥' : 'Removed from wishlist');
      updateBadges();
    } catch (e) { toast(e.message, true); }
  }
  // one delegated listener for every heart button on the page
  document.addEventListener('click', (e) => {
    const h = e.target.closest('.heart');
    if (h) { e.preventDefault(); toggleWish(Number(h.dataset.id), h); }
  });

  function updateBadges() {
    const cb = document.getElementById('cartBadge'), wb = document.getElementById('wishBadge');
    if (cb) { const n = cart.count(); cb.textContent = n; cb.classList.toggle('hidden', n === 0); }
    if (wb) { wb.textContent = wishIds.size; wb.classList.toggle('hidden', wishIds.size === 0); }
  }

  /* ---------- product card ---------- */
  function productCard(p) {
    const colors = p.colors.slice(0, 4).map((c) => `<i class="sw" title="${esc(c.name)}" style="background:${c.hex}"></i>`).join('');
    return `<article class="card">
      <a href="/product.html?id=${p.id}" class="thumb">
        <img src="${p.images[0]}" alt="${esc(p.name)}" loading="lazy">
        ${p.discount > 0 ? `<span class="sale-tag">${p.discount}% OFF</span>` : ''}
        ${p.is_new && !(p.discount > 0) ? '<span class="new-tag">NEW</span>' : ''}
      </a>
      <button class="heart ${wishIds.has(p.id) ? 'on' : ''}" data-id="${p.id}" aria-label="Add to wishlist">♥</button>
      <a href="/product.html?id=${p.id}" class="info">
        <span class="brand">${esc(p.brand)}</span>
        <h3>${esc(p.name)}</h3>
        <span class="stars">${stars(p.rating)}<small>(${p.rating_count})</small></span>
        <span class="price"><b>${money(p.price)}</b><s>${money(p.mrp)}</s><em>${p.discount}% off</em></span>
        <span class="swatches">${colors}</span>
      </a>
    </article>`;
  }

  /* ---------- header + footer ---------- */
  function mountLayout() {
    const user = getUser();
    const path = location.pathname;
    const cat = qs('category');
    const act = (c) => (path.endsWith('products.html') && cat === c ? 'active' : '');
    document.body.insertAdjacentHTML('afterbegin', `
      <div class="announce">🚚 Free delivery over <b>₹999</b> &nbsp;|&nbsp; Use code <b>WELCOME10</b> for 10% off your first order</div>
      <header class="header"><div class="container header-row">
        <button class="icon-btn menu-toggle" id="menuBtn" aria-label="Menu">☰</button>
        <a href="/" class="logo">Urban<span>Kart</span></a>
        <nav class="nav" id="nav">
          <a href="/" class="${path === '/' || path.endsWith('index.html') ? 'active' : ''}">Home</a>
          <a href="/products.html?category=Men" class="${act('Men')}">Men</a>
          <a href="/products.html?category=Women" class="${act('Women')}">Women</a>
          <a href="/products.html?category=Kids" class="${act('Kids')}">Kids</a>
          <a href="/products.html?category=Accessories" class="${act('Accessories')}">Accessories</a>
          <a href="/track.html" class="${path.endsWith('track.html') ? 'active' : ''}">Track Order</a>
        </nav>
        <div class="search">
          <span class="ico">🔍</span>
          <input id="searchInput" type="search" placeholder="Search for t-shirts, jeans, bags..." autocomplete="off" aria-label="Search products">
          <div class="suggest hidden" id="suggest"></div>
        </div>
        <div class="icons">
          <a class="icon-btn" href="/account.html#wishlist" title="Wishlist">♡<span class="badge hidden" id="wishBadge">0</span></a>
          <a class="icon-btn" href="/cart.html" title="Cart">🛒<span class="badge hidden" id="cartBadge">0</span></a>
          <a class="icon-btn" href="${user ? '/account.html' : '/login.html'}" title="${user ? esc(user.name) : 'Login'}">👤</a>
        </div>
      </div></header>`);

    document.body.insertAdjacentHTML('beforeend', `
      <footer class="footer"><div class="container">
        <div class="footer-grid">
          <div><a href="/" class="logo">Urban<span style="color:#ff4d5a">Kart</span></a>
            <p>Clean, modern fashion for the whole family. Quality you can trust, delivered across India.</p>
            <div class="pay-icons"><span>UPI</span><span>VISA</span><span>MASTERCARD</span><span>RuPay</span><span>COD</span></div></div>
          <div><h4>Shop</h4>
            <a href="/products.html?category=Men">Men</a><a href="/products.html?category=Women">Women</a>
            <a href="/products.html?category=Kids">Kids</a><a href="/products.html?category=Accessories">Accessories</a></div>
          <div><h4>Help</h4>
            <a href="/info.html#returns">Return Policy</a><a href="/info.html#shipping">Shipping Info</a>
            <a href="/info.html#faq">FAQ</a><a href="/track.html">Track Order</a></div>
          <div><h4>Contact</h4>
            <a href="mailto:support@urbankart.com">support@urbankart.com</a>
            <a href="tel:+911800123456">1800-123-456 (Toll free)</a>
            <p style="font-size:.9rem;padding-top:6px">Mon–Sat, 9am–7pm</p></div>
        </div>
        <div class="copy">© ${new Date().getFullYear()} UrbanKart. College project – not a real store.</div>
      </div></footer>`);

    document.getElementById('menuBtn').onclick = () => document.getElementById('nav').classList.toggle('open');
    initSearch();
    updateBadges();
    loadWishlist();
  }

  /* ---------- search with suggestions ---------- */
  function initSearch() {
    const input = document.getElementById('searchInput'), box = document.getElementById('suggest');
    let items = [], sel = -1;
    input.value = qs('q') || '';
    const go = () => { const v = input.value.trim(); if (v) location.href = '/products.html?q=' + encodeURIComponent(v); };
    const draw = () => {
      box.classList.toggle('hidden', items.length === 0);
      box.innerHTML = items.map((p, i) => `<a href="/product.html?id=${p.id}" class="${i === sel ? 'sel' : ''}">
        <img src="${p.image}" alt=""><span>${esc(p.name)}<br><small>${esc(p.category)} · ${money(p.price)}</small></span></a>`).join('');
    };
    input.addEventListener('input', debounce(async () => {
      const v = input.value.trim();
      if (v.length < 2) { items = []; return draw(); }
      try { items = await api('/products/suggest?q=' + encodeURIComponent(v)); sel = -1; draw(); } catch { /* ignore */ }
    }));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); draw(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(-1, sel - 1); draw(); e.preventDefault(); }
      else if (e.key === 'Enter') { sel >= 0 ? (location.href = '/product.html?id=' + items[sel].id) : go(); }
      else if (e.key === 'Escape') { items = []; draw(); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.search')) { items = []; draw(); } });
  }

  document.addEventListener('DOMContentLoaded', mountLayout);

  return { money, esc, qs, stars, debounce, api, toast, cart, productCard, getUser, getToken, setAuth, logout, requireLogin, loadWishlist, toggleWish, updateBadges };
})();
