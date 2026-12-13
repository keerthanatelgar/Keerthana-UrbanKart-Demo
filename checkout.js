/* checkout.js - address, payment (UPI/Card/COD), summary, place order */
(async function () {
  if (!UK.requireLogin()) return;
  const root = document.getElementById('root');
  const items = UK.cart.items();
  if (!items.length) { root.innerHTML = '<div class="empty"><h3>Your cart is empty</h3><a class="btn btn-primary" href="/products.html">Shop now</a></div>'; return; }

  const user = UK.getUser() || {};
  let pay = 'UPI', saved = [];
  try { saved = await UK.api('/addresses'); } catch { /* ignore */ }
  const coupon = sessionStorage.getItem('uk_coupon') || '';

  root.innerHTML = `<div class="two-col">
    <div>
      <div class="panel"><h3>1. Delivery Address</h3>
        ${saved.length ? `<div class="form-grid" style="margin-bottom:14px">${saved.map((a, i) => `<div class="saved-addr" data-i="${i}"><b>${UK.esc(a.full_name)}</b><br>${UK.esc(a.line1)}, ${UK.esc(a.city)}, ${UK.esc(a.state)} - ${a.pincode}<br>📞 ${a.phone}</div>`).join('')}</div>` : ''}
        <div class="form-grid" id="addr">
          <div class="field"><label>Full name</label><input class="input" id="a_name" value="${UK.esc(user.name || '')}"></div>
          <div class="field"><label>Phone (10 digits)</label><input class="input" id="a_phone" maxlength="10" value="${UK.esc(user.phone || '')}"></div>
          <div class="field full"><label>Address (house no, street, area)</label><input class="input" id="a_line1"></div>
          <div class="field"><label>City</label><input class="input" id="a_city"></div>
          <div class="field"><label>State</label><input class="input" id="a_state"></div>
          <div class="field"><label>Pincode</label><input class="input" id="a_pin" maxlength="6"></div>
          <label class="full" style="display:flex;gap:8px;align-items:center;font-size:.9rem"><input type="checkbox" id="a_save"> Save this address to my account</label>
        </div>
      </div>
      <div class="panel"><h3>2. Payment Method</h3>
        <label class="pay-option on" data-p="UPI"><input type="radio" name="pay" checked> <div><b>UPI</b><br><small>GPay, PhonePe, Paytm</small></div></label>
        <div class="pay-extra" id="x_UPI"><input class="input" id="upi" placeholder="yourname@upi"></div>
        <label class="pay-option" data-p="CARD"><input type="radio" name="pay"> <div><b>Credit / Debit Card</b><br><small>Visa, Mastercard, RuPay</small></div></label>
        <div class="pay-extra hidden" id="x_CARD">
          <div class="form-grid"><div class="field full"><input class="input" id="c_num" placeholder="Card number (16 digits)" maxlength="19"></div>
          <div class="field"><input class="input" id="c_exp" placeholder="MM/YY" maxlength="5"></div>
          <div class="field"><input class="input" id="c_cvv" placeholder="CVV" maxlength="3" type="password"></div></div>
        </div>
        <label class="pay-option" data-p="COD"><input type="radio" name="pay"> <div><b>Cash on Delivery</b><br><small>₹30 extra handling fee</small></div></label>
        <p style="font-size:.8rem;color:var(--muted);margin-top:8px">🔒 Demo project: payments are simulated and no card details are stored.</p>
      </div>
    </div>
    <aside class="summary" id="sum"><div class="spinner">Loading...</div></aside>
  </div>`;

  const $ = (id) => document.getElementById(id);

  /* saved address pick */
  root.querySelectorAll('.saved-addr').forEach((el) => el.onclick = () => {
    const a = saved[+el.dataset.i];
    root.querySelectorAll('.saved-addr').forEach((x) => x.classList.toggle('on', x === el));
    $('a_name').value = a.full_name; $('a_phone').value = a.phone; $('a_line1').value = a.line1;
    $('a_city').value = a.city; $('a_state').value = a.state; $('a_pin').value = a.pincode;
  });

  /* payment toggle */
  root.querySelectorAll('.pay-option').forEach((el) => el.onclick = () => {
    pay = el.dataset.p;
    root.querySelectorAll('.pay-option').forEach((x) => { x.classList.toggle('on', x === el); x.querySelector('input').checked = x === el; });
    ['UPI', 'CARD'].forEach((k) => $('x_' + k).classList.toggle('hidden', k !== pay));
    summary();
  });
  $('c_num').oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim(); };
  $('c_exp').oninput = (e) => { let v = e.target.value.replace(/\D/g, '').slice(0, 4); if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2); e.target.value = v; };

  /* summary */
  async function summary() {
    try {
      const q = await UK.api('/orders/quote', { method: 'POST', body: { items, coupon, paymentMethod: pay } });
      $('sum').innerHTML = `<h3>Order Summary</h3>
        ${q.lines.map((l) => `<div class="row"><span>${UK.esc(l.name)} <small style="color:var(--muted)">(${UK.esc(l.size)}) ×${l.qty}</small></span><span>${UK.money(l.price * l.qty)}</span></div>`).join('')}
        <hr style="border:none;border-top:1px solid var(--line);margin:10px 0">
        <div class="row"><span>Subtotal</span><span>${UK.money(q.subtotal)}</span></div>
        ${q.discount ? `<div class="row"><span>Discount (${q.coupon})</span><span class="green">− ${UK.money(q.discount)}</span></div>` : ''}
        <div class="row"><span>Delivery</span><span>${q.shipping ? UK.money(q.shipping) : '<span class="green">FREE</span>'}</span></div>
        ${q.codFee ? `<div class="row"><span>COD fee</span><span>${UK.money(q.codFee)}</span></div>` : ''}
        <div class="row total"><span>Total</span><span>${UK.money(q.total)}</span></div>
        <button class="btn btn-primary btn-block" id="place" style="margin-top:16px">Place Order</button>`;
      $('place').onclick = placeOrder;
    } catch (e) { $('sum').innerHTML = `<p class="msg err">${UK.esc(e.message)}</p><a class="btn btn-outline" href="/cart.html">Back to cart</a>`; }
  }

  async function placeOrder() {
    const btn = $('place'); btn.disabled = true; btn.textContent = 'Placing order...';
    const address = { full_name: $('a_name').value.trim(), phone: $('a_phone').value.trim(), line1: $('a_line1').value.trim(), city: $('a_city').value.trim(), state: $('a_state').value.trim(), pincode: $('a_pin').value.trim() };
    try {
      const body = { items, coupon, paymentMethod: pay, address, upiId: $('upi').value.trim(), card: { number: $('c_num').value, expiry: $('c_exp').value, cvv: $('c_cvv').value } };
      const { order } = await UK.api('/orders', { method: 'POST', body });
      if ($('a_save').checked) { try { await UK.api('/addresses', { method: 'POST', body: address }); } catch { /* ignore */ } }
      UK.cart.clear(); sessionStorage.removeItem('uk_coupon');
      root.innerHTML = `<div class="success"><div class="check">✓</div><h2>Order placed successfully!</h2>
        <p style="margin:10px 0 4px">Thank you, ${UK.esc(address.full_name)}. Your order code is</p>
        <p style="font-size:1.6rem;font-weight:800;color:var(--navy);font-family:Montserrat">${order.code}</p>
        <p style="color:var(--muted);margin:8px 0 24px">Total ${UK.money(order.total)} · ${order.payment_method === 'COD' ? 'Pay on delivery' : 'Paid'}</p>
        <a class="btn btn-primary" href="/account.html#orders">View My Orders</a>
        <a class="btn btn-outline" href="/products.html">Continue Shopping</a></div>`;
      window.scrollTo(0, 0);
    } catch (e) { UK.toast(e.message, true); btn.disabled = false; btn.textContent = 'Place Order'; }
  }
  summary();
})();
