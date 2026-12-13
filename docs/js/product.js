/* product.js - product detail: gallery zoom, size/colour, add to cart, reviews, related */
(async function () {
  const id = UK.qs('id');
  const root = document.getElementById('root');
  let data;
  try { data = await UK.api('/products/' + id); }
  catch (e) { root.innerHTML = `<div class="empty"><h3>Product not found</h3><a class="btn btn-navy" href="/">Back to shop</a></div>`; return; }

  const p = data.product;
  document.title = p.name + ' - UrbanKart';
  let size = p.sizes.length === 1 ? p.sizes[0] : '', color = p.colors[0].name, qty = 1;

  const stockHtml = p.stock === 0 ? '<span class="stock out">Out of stock</span>'
    : p.stock <= 10 ? `<span class="stock low">Only ${p.stock} left!</span>` : '<span class="stock in">In stock</span>';

  root.innerHTML = `
    <div class="page-title"><div class="crumbs"><a href="/">Home</a> / <a href="/products.html?category=${p.category}">${p.category}</a> / ${UK.esc(p.name)}</div></div>
    <div class="pd">
      <div class="gallery">
        <div class="thumbs">${p.images.map((s, i) => `<img src="${s}" class="${i === 0 ? 'on' : ''}" data-i="${i}" alt="View ${i + 1}">`).join('')}</div>
        <div class="zoom" id="zoom"><img id="mainImg" src="${p.images[0]}" alt="${UK.esc(p.name)}"><span class="zoom-hint">🔍 Hover to zoom</span></div>
      </div>
      <div class="pd-info">
        <span class="brand" style="color:var(--muted);text-transform:uppercase;font-size:.8rem;letter-spacing:.6px">${UK.esc(p.brand)}</span>
        <h1>${UK.esc(p.name)}</h1>
        <div class="stars">${UK.stars(p.rating)} <small>${p.rating} (${p.rating_count} ratings)</small></div>
        <div class="pd-price"><b>${UK.money(p.price)}</b><s>${UK.money(p.mrp)}</s><em>${p.discount}% off</em></div>
        <small style="color:var(--muted)">Inclusive of all taxes. ${p.price >= 999 ? 'Free delivery.' : 'Free delivery on orders over ₹999.'}</small>
        <div style="margin-top:12px">${stockHtml}</div>

        <div class="opt-label"><span>Colour: <span id="colorName" style="font-weight:400">${UK.esc(color)}</span></span></div>
        <div class="chips" id="colors">${p.colors.map((c, i) => `<button class="color-dot ${i === 0 ? 'on' : ''}" data-v="${UK.esc(c.name)}" title="${UK.esc(c.name)}" style="background:${c.hex}"></button>`).join('')}</div>

        <div class="opt-label"><span>Size</span><small>Select a size</small></div>
        <div class="chips" id="sizes">${p.sizes.map((s) => `<button class="chip ${s === size ? 'on' : ''}" data-v="${s}">${s}</button>`).join('')}</div>

        <div class="opt-label"><span>Quantity</span></div>
        <div class="qty"><button id="minus">−</button><span id="qty">1</span><button id="plus">+</button></div>

        <div class="pd-actions">
          <button class="btn btn-navy" id="addCart" ${p.stock === 0 ? 'disabled' : ''}>🛒 Add to Cart</button>
          <button class="btn btn-primary" id="buyNow" ${p.stock === 0 ? 'disabled' : ''}>Buy Now</button>
          <button class="btn btn-outline heart-btn heart" data-id="${p.id}" style="position:static;width:auto;height:auto;border-radius:10px;padding:14px 18px;box-shadow:none;flex:0 0 auto;min-width:0" aria-label="Wishlist">♥</button>
        </div>
        <div class="trust"><div>🚚<br>Free delivery over ₹999</div><div>↩️<br>7-day easy returns</div><div>✅<br>100% genuine</div></div>
      </div>
    </div>

    <div class="section" style="padding-top:20px">
      <div class="tabs"><button class="on" data-t="desc">Description</button><button data-t="rev">Reviews (${data.reviews.length})</button></div>
      <div id="tab-desc"><p style="max-width:760px">${UK.esc(p.description)}</p>
        <ul style="margin:14px 0 0 18px;color:var(--muted)"><li>Category: ${p.category}</li><li>Brand: ${UK.esc(p.brand)}</li><li>Machine washable</li></ul></div>
      <div id="tab-rev" class="hidden"></div>
    </div>

    <div class="section" style="padding-top:0">
      <div class="section-head"><h2>Related Products</h2></div>
      <div class="grid">${data.related.map(UK.productCard).join('')}</div>
    </div>`;

  /* gallery + zoom */
  const mainImg = document.getElementById('mainImg'), zoom = document.getElementById('zoom');
  document.querySelector('.thumbs').onclick = (e) => {
    const t = e.target.closest('img'); if (!t) return;
    mainImg.src = p.images[+t.dataset.i];
    document.querySelectorAll('.thumbs img').forEach((x) => x.classList.toggle('on', x === t));
  };
  zoom.addEventListener('mouseenter', () => zoom.classList.add('zooming'));
  zoom.addEventListener('mouseleave', () => { zoom.classList.remove('zooming'); mainImg.style.transformOrigin = 'center'; });
  zoom.addEventListener('mousemove', (e) => {
    const r = zoom.getBoundingClientRect();
    mainImg.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
  });

  /* options */
  document.getElementById('colors').onclick = (e) => {
  const b = e.target.closest('.color-dot');
  if (!b) return;

  color = b.dataset.v;

  document.getElementById('colorName').textContent = color;

  document.querySelectorAll('#colors .color-dot').forEach((x) => {
    x.classList.toggle('on', x === b);
  });

  // Change product image if an image exists for this colour
  const colorImages = p.colorImages || {};
  const newImage = colorImages[color];

  if (newImage) {
    mainImg.src = newImage;
    document.querySelectorAll('.thumbs img').forEach((x) => {
      x.classList.remove('on');
    });
  }
};
  document.getElementById('sizes').onclick = (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    size = b.dataset.v; document.querySelectorAll('#sizes .chip').forEach((x) => x.classList.toggle('on', x === b));
  };
  const setQty = (n) => { qty = Math.max(1, Math.min(Math.min(10, p.stock || 1), n)); document.getElementById('qty').textContent = qty; };
  document.getElementById('minus').onclick = () => setQty(qty - 1);
  document.getElementById('plus').onclick = () => setQty(qty + 1);

  function addToCart() {
    if (!size) { UK.toast('Please select a size.', true); document.getElementById('sizes').scrollIntoView({ block: 'center', behavior: 'smooth' }); return false; }
    UK.cart.add({ productId: p.id, name: p.name, price: p.price, mrp: p.mrp, image: p.images[0], size, color, qty });
    return true;
  }
  document.getElementById('addCart').onclick = () => { if (addToCart()) UK.toast('Added to cart 🛒'); };
  document.getElementById('buyNow').onclick = () => { if (addToCart()) location.href = '/checkout.html'; };

  /* tabs + reviews */
  const revBox = document.getElementById('tab-rev');
  function renderReviews(list) {
    const logged = !!UK.getToken();
    revBox.innerHTML = (list.length ? list.map((r) => `<div class="review"><span class="stars">${UK.stars(r.rating)}</span> <b>${UK.esc(r.name)}</b><small>${new Date(r.created_at + 'Z').toLocaleDateString('en-IN')}</small><p>${UK.esc(r.comment)}</p></div>`).join('') : '<p style="color:var(--muted)">No reviews yet. Be the first!</p>')
      + `<div style="margin-top:24px;max-width:520px"><h3>Write a review</h3>${logged ? `
        <div class="rate-input" id="rateInput">${[1, 2, 3, 4, 5].map((n) => `<span data-n="${n}">★</span>`).join('')}</div>
        <textarea class="input" id="rvText" rows="3" placeholder="Share your experience..."></textarea>
        <button class="btn btn-navy btn-sm" id="rvBtn" style="margin-top:10px">Submit review</button>`
        : '<p style="margin-top:8px"><a href="/login.html?next=' + encodeURIComponent(location.pathname + location.search) + '" style="color:var(--coral);font-weight:600">Log in</a> to write a review.</p>'}</div>`;
    let rating = 0;
    const ri = document.getElementById('rateInput');
    if (ri) {
      ri.onclick = (e) => { const s = e.target.closest('span'); if (!s) return; rating = +s.dataset.n; [...ri.children].forEach((c, i) => c.classList.toggle('on', i < rating)); };
      document.getElementById('rvBtn').onclick = async () => {
        if (!rating) return UK.toast('Please choose a star rating.', true);
        try {
          await UK.api(`/products/${p.id}/reviews`, { method: 'POST', body: { rating, comment: document.getElementById('rvText').value } });
          UK.toast('Thanks for your review!'); location.reload();
        } catch (err) { UK.toast(err.message, true); }
      };
    }
  }
  renderReviews(data.reviews);
  document.querySelector('.tabs').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
    document.getElementById('tab-desc').classList.toggle('hidden', b.dataset.t !== 'desc');
    revBox.classList.toggle('hidden', b.dataset.t !== 'rev');
  };
  UK.loadWishlist();
})();