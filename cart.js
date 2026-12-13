/* cart.js - cart page: quantity, remove, coupon, server-calculated summary */
(function () {
  const root = document.getElementById('cartRoot');
  let coupon = sessionStorage.getItem('uk_coupon') || '';

  async function render() {
    const items = UK.cart.items();
    if (!items.length) {
      root.innerHTML = '<div class="empty"><h3>Your cart is empty</h3><p style="margin-bottom:16px">Looks like you haven\'t added anything yet.</p><a class="btn btn-primary" href="/products.html">Start Shopping</a></div>';
      return;
    }
    let q = null, err = '';
    try { q = await UK.api('/orders/quote', { method: 'POST', body: { items, coupon } }); }
    catch (e) { err = e.message; }

    root.innerHTML = `<div class="two-col">
      <div>
        ${items.map((i, idx) => `<div class="cart-item">
          <a href="/product.html?id=${i.productId}"><img src="${i.image}" alt=""></a>
          <div>
            <h3><a href="/product.html?id=${i.productId}">${UK.esc(i.name)}</a></h3>
            <small>Size: ${UK.esc(i.size)} · Colour: ${UK.esc(i.color)}</small>
            <div class="qty"><button data-a="minus" data-i="${idx}">−</button><span>${i.qty}</span><button data-a="plus" data-i="${idx}">+</button></div>
            <button class="remove" data-a="remove" data-i="${idx}">Remove</button>
          </div>
          <div class="line-total price" style="flex-direction:column;align-items:flex-end;gap:0"><b>${UK.money(i.price * i.qty)}</b><s>${UK.money(i.mrp * i.qty)}</s></div>
        </div>`).join('')}
        <a href="/products.html" style="display:inline-block;margin-top:18px;color:var(--coral);font-weight:600">← Continue shopping</a>
      </div>
      <aside class="summary">
        <h3>Order Summary</h3>
        ${err ? `<p class="msg err">${UK.esc(err)}</p>` : ''}
        <div class="coupon"><input class="input" id="cpn" placeholder="Coupon code" value="${UK.esc(coupon)}"><button class="btn btn-outline btn-sm" id="applyCpn">Apply</button></div>
        ${q && q.couponMessage ? `<p class="msg ${q.coupon ? 'ok' : 'err'}">${UK.esc(q.couponMessage)}</p>` : '<p class="msg" style="color:var(--muted)">Try WELCOME10, URBAN200 or FESTIVE15</p>'}
        ${q ? `
        <div class="row"><span>Subtotal</span><span>${UK.money(q.subtotal)}</span></div>
        ${q.discount ? `<div class="row"><span>Discount</span><span class="green">− ${UK.money(q.discount)}</span></div>` : ''}
        <div class="row"><span>Delivery</span><span>${q.shipping ? UK.money(q.shipping) : '<span class="green">FREE</span>'}</span></div>
        <div class="row total"><span>Total</span><span>${UK.money(q.total)}</span></div>
        <a class="btn btn-primary btn-block" href="/checkout.html" style="margin-top:16px">Proceed to Checkout</a>` : ''}
      </aside></div>`;

    root.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => {
      const i = +b.dataset.i, a = b.dataset.a;
      if (a === 'remove') UK.cart.remove(i);
      else UK.cart.setQty(i, items[i].qty + (a === 'plus' ? 1 : -1));
      render();
    });
    const apply = document.getElementById('applyCpn');
    if (apply) apply.onclick = () => {
      coupon = document.getElementById('cpn').value.trim().toUpperCase();
      coupon ? sessionStorage.setItem('uk_coupon', coupon) : sessionStorage.removeItem('uk_coupon');
      render();
    };
  }
  render();
})();
