/* account.js - orders, wishlist, addresses, profile */
(function () {
  if (!UK.requireLogin()) return;
  const $c = document.getElementById('content');
  let tab = (location.hash || '#orders').slice(1);

  function timeline(o) {
    return `<div class="timeline">${o.timeline.map((s, i) => `<div class="tl-step ${s.done ? 'done' : ''}"><div class="dot">${s.done ? '✓' : i + 1}</div><div>${s.label}${s.at ? `<small>${new Date(s.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>` : ''}</div></div>`).join('')}</div>`;
  }
  window.UKtimeline = timeline;

  const views = {
    async orders() {
      const orders = await UK.api('/orders');
      if (!orders.length) return '<div class="empty"><h3>No orders yet</h3><a class="btn btn-primary" href="/products.html">Start shopping</a></div>';
      return '<h2 style="margin-bottom:16px">My Orders</h2>' + orders.map((o) => `<div class="order-card">
        <div class="order-top"><span><b>${o.code}</b> · ${new Date(o.created_at + 'Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          <span class="status-pill">${o.stageLabel}</span><span><b>${UK.money(o.total)}</b> · ${o.payment_method}</span></div>
        <div class="order-body">${o.items.map((i) => `<div class="order-line"><img src="${i.image}" alt=""><div style="flex:1"><a href="/product.html?id=${i.product_id}"><b>${UK.esc(i.name)}</b></a><br><small style="color:var(--muted)">${UK.esc(i.size)} · ${UK.esc(i.color)} · Qty ${i.qty}</small></div><span>${UK.money(i.price * i.qty)}</span></div>`).join('')}
        ${timeline(o)}
        <small style="color:var(--muted)">Delivering to ${UK.esc(o.ship_name)}, ${UK.esc(o.ship_line1)}, ${UK.esc(o.ship_city)} - ${o.ship_pincode}</small></div></div>`).join('');
    },
    async wishlist() {
      const list = await UK.api('/wishlist');
      if (!list.length) return '<div class="empty"><h3>Your wishlist is empty</h3><p>Tap the ♥ on any product to save it here.</p></div>';
      return '<h2 style="margin-bottom:16px">My Wishlist</h2><div class="grid" style="grid-template-columns:repeat(3,1fr)">' + list.map(UK.productCard).join('') + '</div>';
    },
    async addresses() {
      const list = await UK.api('/addresses');
      return `<h2 style="margin-bottom:16px">Saved Addresses</h2>
        <div class="form-grid" style="margin-bottom:24px">${list.map((a) => `<div class="panel" style="margin:0"><b>${UK.esc(a.full_name)}</b><br>${UK.esc(a.line1)}, ${UK.esc(a.city)}, ${UK.esc(a.state)} - ${a.pincode}<br>📞 ${a.phone}<br><button class="remove" data-del="${a.id}" style="margin:8px 0 0">Delete</button></div>`).join('') || '<p style="color:var(--muted)">No saved addresses.</p>'}</div>
        <div class="panel"><h3>Add new address</h3><form id="addrForm" class="form-grid">
          <input class="input" name="full_name" placeholder="Full name"><input class="input" name="phone" placeholder="Phone (10 digits)" maxlength="10">
          <input class="input full" name="line1" placeholder="Address"><input class="input" name="city" placeholder="City"><input class="input" name="state" placeholder="State">
          <input class="input" name="pincode" placeholder="Pincode" maxlength="6"><button class="btn btn-navy" type="submit">Save address</button></form></div>`;
    },
    async profile() {
      const { user } = await UK.api('/auth/me');
      return `<h2 style="margin-bottom:16px">My Profile</h2><div class="panel" style="max-width:480px"><form id="profForm">
        <div class="field" style="margin-bottom:12px"><label>Name</label><input class="input" name="name" value="${UK.esc(user.name)}"></div>
        <div class="field" style="margin-bottom:12px"><label>Email</label><input class="input" value="${UK.esc(user.email)}" disabled></div>
        <div class="field" style="margin-bottom:16px"><label>Phone</label><input class="input" name="phone" maxlength="10" value="${UK.esc(user.phone || '')}"></div>
        <button class="btn btn-navy" type="submit">Update profile</button></form></div>`;
    }
  };

  async function show(t) {
    tab = views[t] ? t : 'orders';
    document.querySelectorAll('#side [data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    $c.innerHTML = '<div class="spinner">Loading...</div>';
    try { $c.innerHTML = await views[tab](); } catch (e) { $c.innerHTML = `<p class="msg err">${UK.esc(e.message)}</p>`; return; }
    bind(); UK.loadWishlist();
  }

  function bind() {
    $c.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { await UK.api('/addresses/' + b.dataset.del, { method: 'DELETE' }); show('addresses'); });
    const af = document.getElementById('addrForm');
    if (af) af.onsubmit = async (e) => {
      e.preventDefault();
      try { await UK.api('/addresses', { method: 'POST', body: Object.fromEntries(new FormData(af)) }); UK.toast('Address saved'); show('addresses'); }
      catch (err) { UK.toast(err.message, true); }
    };
    const pf = document.getElementById('profForm');
    if (pf) pf.onsubmit = async (e) => {
      e.preventDefault();
      try { const r = await UK.api('/auth/me', { method: 'PUT', body: Object.fromEntries(new FormData(pf)) }); UK.setAuth(UK.getToken(), r.user); UK.toast('Profile updated'); }
      catch (err) { UK.toast(err.message, true); }
    };
  }

  document.getElementById('side').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'logout') return UK.logout();
    location.hash = b.dataset.t; show(b.dataset.t);
  };
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));
  show(tab);
})();
