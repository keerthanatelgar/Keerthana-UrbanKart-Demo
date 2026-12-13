/* home.js */
(async function () {
  /* slider */
  const slides = document.getElementById('slides'), dots = document.getElementById('dots');
  const n = slides.children.length; let i = 0, timer;
  dots.innerHTML = [...Array(n)].map((_, k) => `<button data-k="${k}" aria-label="Slide ${k + 1}"></button>`).join('');
  const show = (k) => {
    i = (k + n) % n;
    slides.style.transform = `translateX(-${i * 100}%)`;
    [...dots.children].forEach((d, x) => d.classList.toggle('on', x === i));
  };
  const auto = () => { clearInterval(timer); timer = setInterval(() => show(i + 1), 5000); };
  document.getElementById('prev').onclick = () => { show(i - 1); auto(); };
  document.getElementById('next').onclick = () => { show(i + 1); auto(); };
  dots.onclick = (e) => { if (e.target.dataset.k) { show(+e.target.dataset.k); auto(); } };
  show(0); auto();

  /* countdown to midnight */
  const pad = (x) => String(x).padStart(2, '0');
  function tick() {
    const end = new Date(); end.setHours(24, 0, 0, 0);
    const s = Math.max(0, Math.floor((end - new Date()) / 1000));
    document.getElementById('cdH').textContent = pad(Math.floor(s / 3600));
    document.getElementById('cdM').textContent = pad(Math.floor(s % 3600 / 60));
    document.getElementById('cdS').textContent = pad(s % 60);
  }
  tick(); setInterval(tick, 1000);

  /* products */
  try {
    const [a, b] = await Promise.all([UK.api('/products?isNew=1&limit=4&sort=popularity'), UK.api('/products?best=1&limit=4&sort=rating')]);
    document.getElementById('newGrid').innerHTML = a.items.map(UK.productCard).join('');
    document.getElementById('bestGrid').innerHTML = b.items.map(UK.productCard).join('');
  } catch (e) { UK.toast(e.message, true); }

  /* newsletter */
  document.getElementById('newsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await UK.api('/newsletter', { method: 'POST', body: { email: document.getElementById('newsEmail').value } });
      UK.toast('Thanks for subscribing! 🎉'); e.target.reset();
    } catch (err) { UK.toast(err.message, true); }
  });
})();
