// Thanh's City: The Oval is one building of Thanh's City (https://thanhcity.onrender.com), the 3D city that
// shows all of Thanh's products. Each page marks a spot with [data-city]; this script puts a small sign there:
// the link back to the city and the city's other products.
// Links only: nothing is tracked, stored or fetched. CITY is the one place that lists the products; the city
// will later publish a shared list to put here instead.
// Texts are English; app/i18n.js shows them in Vietnamese like the rest of the page.
(function (root) {
  const CITY = {
    url: 'https://thanhcity.onrender.com/',
    products: [
      { name: 'Cờ Chill', url: 'https://cochill.vn/', building: 'Quảng trường', code: 'quang-truong' },
      { name: 'Science Lab', url: 'https://science-phenomenons.onrender.com/', building: 'Trường học', code: 'truong-hoc' },
      { name: 'Combina', url: 'https://combina-m17o.onrender.com/', building: 'Trường học', code: 'truong-hoc' },
      { name: 'Quote Sim', url: 'https://quote-sim.onrender.com/', building: 'Khu làm việc', code: 'khu-lam-viec' },
      { name: 'Dual Face', url: 'https://dualface.onrender.com/', building: 'Cầu tàu vui chơi', code: 'khu-vui-choi' },
      { name: 'The Oval', url: 'https://fleet-council.onrender.com/', building: 'Công viên giải trí', code: 'cong-vien-giai-tri' }
    ]
  };
  // Found by name, not by building: a building will hold several products.
  const here = CITY.products.find(p => p.name === 'The Oval');
  const others = CITY.products.filter(p => p !== here);
  // The city opens at this building and stamps the visitor's resident card.
  const cityLink = CITY.url + '#' + here.code;
  const LOGO = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><defs><linearGradient id="tc-logo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#36CFC0"/><stop offset="1" stop-color="#2A66D9"/></linearGradient></defs><rect width="48" height="48" rx="12" fill="url(#tc-logo)"/><circle cx="31.5" cy="16.5" r="6" fill="#FFC65A"/><path d="M10 36V26h6v10M18 36V19.5h7V36M27 36V24h6v12M35 36v-7h4.5v7" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M8 36h32" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>';
  // Translated right away (no English flash before the page translator runs).
  const tr = text => (root.TheOvalI18n ? root.TheOvalI18n.t(text) : text);
  // New tab, so a click never leaves a match or a run in progress.
  const link = (url, html) => `<a href="${url}" target="_blank" rel="noopener">${html}</a>`;

  function addStyle(doc) {
    const style = doc.createElement('style');
    style.textContent = `
      .city-sign { margin: 1rem auto 1.5rem; padding: 0 1rem; text-align: center;
        font: 12px/1.9 var(--body, sans-serif); color: var(--text-mid, #9aabc6); }
      .city-sign p { margin: 0; }
      .city-sign a { color: inherit; text-decoration: none; }
      .city-sign a:hover, .city-sign a:focus-visible { color: var(--text, #e6eefb); text-decoration: underline; }
      .city-sign p + p a { text-decoration: underline; white-space: nowrap; }
      .city-sign svg { margin-right: 6px; vertical-align: middle; }`;
    doc.head.appendChild(style);
  }

  function render(spot) {
    spot.classList.add('city-sign');
    spot.innerHTML = `
      <p>${link(cityLink, `${LOGO}${tr("Part of Thanh's City")} · ${here.building}`)}</p>
      <p>${tr("Also in Thanh's City")}: ${others.map(p => link(p.url, p.name)).join(' · ')}</p>`;
  }

  const spots = root.document ? root.document.querySelectorAll('[data-city]') : [];
  if (spots.length) {
    addStyle(root.document);
    spots.forEach(render);
  }

  const api = { CITY, cityLink, others };
  root.TheOvalCity = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
