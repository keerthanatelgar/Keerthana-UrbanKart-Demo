/* products.js - listing page: filters, sort, pagination (state lives in the URL) */
(async function () {
  const params = new URLSearchParams(location.search);
  const state = {
    category: params.get('category') || '', q: params.get('q') || '',
    isNew: params.get('isNew') || '', best: params.get('best') || '',
    sort: params.get('sort') || 'popularity', page: parseInt(params.get('page'), 10) || 1,
    minPrice: params.get('minPrice') || '', maxPrice: params.get('maxPrice') || '',
    brand: new Set((params.get('brand') || '').split(',').filter(Boolean)),
    size: new Set((params.get('size') || '').split(',').filter(Boolean)),
    color: new Set((params.get('color') || '').split(',').filter(Boolean))
  };
  const $ = (id) => document.getElementById(id);

  /* heading */
  const title = state.q ? `Results for "${state.q}"` : state.category || (state.isNew ? 'New Arrivals' : state.best ? 'Best Sellers' : 'All Products');
  $('title').textContent = title; $('crumb').textContent = title; document.title = title + ' - UrbanKart';
  $('sort').value = state.sort;

  /* sidebar */
  const facets = await UK.api('/products/facets');
  $('sizeChips').innerHTML = facets.sizes.map((s) => `<button class="chip ${state.size.has(s) ? 'on' : ''}" data-v="${s}">${s}</button>`).join('');
  $('colorChips').innerHTML = facets.colors.map((c) => `<button class="color-dot ${state.color.has(c.name) ? 'on' : ''}" data-v="${UK.esc(c.name)}" title="${UK.esc(c.name)}" style="background:${c.hex}"></button>`).join('');
  $('brandList').innerHTML = facets.brands.map((b) => `<label><input type="checkbox" value="${UK.esc(b)}" ${state.brand.has(b) ? 'checked' : ''}> ${UK.esc(b)}</label>`).join('');
  $('minP').value = state.minPrice; $('maxP').value = state.maxPrice;

  const toggleSet = (set, v, el) => { set.has(v) ? set.delete(v) : set.add(v); el.classList.toggle('on'); };
  $('sizeChips').onclick = (e) => { const b = e.target.closest('.chip'); if (b) toggleSet(state.size, b.dataset.v, b); };
  $('colorChips').onclick = (e) => { const b = e.target.closest('.color-dot'); if (b) toggleSet(state.color, b.dataset.v, b); };
  $('apply').onclick = () => {
    state.minPrice = $('minP').value; state.maxPrice = $('maxP').value;
    state.brand = new Set([...document.querySelectorAll('#brandList input:checked')].map((i) => i.value));
    state.page = 1; $('filters').classList.remove('open'); load();
  };
  $('clear').onclick = () => {
    state.size.clear(); state.color.clear(); state.brand.clear(); state.minPrice = state.maxPrice = ''; state.page = 1;
    $('minP').value = $('maxP').value = '';
    document.querySelectorAll('.chip.on,.color-dot.on').forEach((x) => x.classList.remove('on'));
    document.querySelectorAll('#brandList input').forEach((x) => (x.checked = false));
    load();
  };
  $('sort').onchange = (e) => { state.sort = e.target.value; state.page = 1; load(); };
  $('filterBtn').onclick = () => $('filters').classList.toggle('open');

  /* load + render */
  async function load() {
    const p = new URLSearchParams();
    ['category', 'q', 'isNew', 'best', 'minPrice', 'maxPrice'].forEach((k) => state[k] && p.set(k, state[k]));
    ['brand', 'size', 'color'].forEach((k) => state[k].size && p.set(k, [...state[k]].join(',')));
    if (state.sort !== 'popularity') p.set('sort', state.sort);
    if (state.page > 1) p.set('page', state.page);
    history.replaceState(null, '', '?' + p.toString());

    const api = new URLSearchParams(p); api.set('limit', 8); api.set('sort', state.sort);
    $('grid').innerHTML = '<div class="spinner" style="grid-column:1/-1">Loading...</div>';
    try {
      const r = await UK.api('/products?' + api.toString());
      $('count').textContent = `${r.total} product${r.total === 1 ? '' : 's'}`;
      $('grid').innerHTML = r.items.length ? r.items.map(UK.productCard).join('')
        : '<div class="empty" style="grid-column:1/-1"><h3>No products found</h3><p>Try changing or clearing your filters.</p></div>';
      renderPager(r.page, r.pages);
      UK.loadWishlist();
    } catch (e) { UK.toast(e.message, true); }
  }

  function renderPager(page, pages) {
    if (pages <= 1) { $('pager').innerHTML = ''; return; }
    let h = `<button ${page === 1 ? 'disabled' : ''} data-p="${page - 1}">‹</button>`;
    for (let i = 1; i <= pages; i++) h += `<button class="${i === page ? 'on' : ''}" data-p="${i}">${i}</button>`;
    h += `<button ${page === pages ? 'disabled' : ''} data-p="${page + 1}">›</button>`;
    $('pager').innerHTML = h;
  }
  $('pager').onclick = (e) => {
    const b = e.target.closest('button');
    if (b && !b.disabled) { state.page = +b.dataset.p; load(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };

  load();
})();
