// First-game tips for both modes: short hints shown once, at the moment they matter, one at a time.
// The page calls TheOvalTips.show(id); a tip already seen (or all tips, once turned off) is skipped.
// A tip goes into the page's [data-tips] element when there is one, else to the end of the page.
// What was seen is remembered in this browser (oval.tips); [data-tips-reset] turns the tips back on.
// Tip texts are English; app/i18n.js shows them in Vietnamese like the rest of the page.
(function (root) {
  const KEY = 'oval.tips';
  const TIPS = {
    // Solo story
    'solo-bars': 'Keep Approval, Economy and Loyalty up, Tension down, and Control near the middle. A bar that flashes red is in danger. If Energy reaches 0, the run ends.',
    'solo-card': 'Each turn brings one hard call. Tap an option to select it, then tap it again to confirm.',
    'solo-result': 'The result and the bars show what actually changed. Press Continue for the next turn.',
    'solo-crisis': 'A warning gives you one turn to recover. Fix that bar now, or the penalty hits next turn.',
    'solo-arc': 'A story arc has started: its acts replace the normal cards until it ends, and its choices weigh heavily.',
    // Fleet Council
    'fleet-lobby': 'Pick the number of worlds, turns and vote time, add bots or share the invite link, then launch the match.',
    'fleet-vote': 'Every pilot votes for one card; the most votes wins. You can change your vote until the timer runs out.',
    'fleet-station': 'You hold one of your world\'s four stations. Its action is yours alone and needs no crew vote; if you skip it, the autopilot acts for you.',
    'fleet-harvest': 'Your buildings filled their storage. Press Harvest to move it into the treasury and earn EXP.',
    'fleet-build': 'Building and ordering ships spend the shared treasury, so they are crew plans: propose one, then the crew votes yes or no.',
    'fleet-report': 'The report shows what your crew chose and what changed this turn. The next turn starts by itself after a few seconds, or as soon as everyone presses Ready.',
    'fleet-raid': 'From turn 2 you can propose a raid on a rival in the Galaxy tab. Check the raid estimate before you attack.',
    'fleet-treaty': 'Another world offers you a trade treaty. Vote on it in the Trade treaty box: both worlds get gold and ore every turn, and neither can raid the other.'
  };
  const queue = [];
  let showing = null;
  // Translated right away (no English flash before the page translator runs).
  const tr = text => (root.TheOvalI18n ? root.TheOvalI18n.t(text) : text);

  function load() {
    try { return JSON.parse(root.localStorage.getItem(KEY)) || { seen: [], off: false }; } catch (error) { return { seen: [], off: false }; }
  }
  function save(data) {
    try { root.localStorage.setItem(KEY, JSON.stringify(data)); } catch (error) { /* not remembered */ }
  }

  function addStyle(doc) {
    if (doc.getElementById('tips-style')) return;
    const style = doc.createElement('style');
    style.id = 'tips-style';
    style.textContent = `
      .tip-panel { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 9999;
        width: min(440px, calc(100vw - 32px)); padding: 14px 16px; border-radius: 12px;
        background: rgba(8, 14, 24, 0.96); border: 1px solid var(--accent, var(--gold, #7cf4ff));
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55); color: var(--text, #e6eefb);
        font: 14px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif; }
      .tip-panel .tip-label { display: block; font-size: 12px; letter-spacing: .1em; text-transform: uppercase;
        color: var(--accent, var(--gold, #7cf4ff)); margin-bottom: 4px; }
      .tip-panel .tip-actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 10px; }
      .tip-panel button { min-height: 32px; padding: 4px 12px; border-radius: 8px; cursor: pointer; font: inherit; font-size: 13px;
        border: 1px solid var(--accent, var(--gold, #7cf4ff)); background: transparent; color: var(--text, #e6eefb); }
      .tip-panel button.tip-ok { background: var(--accent, var(--gold, #7cf4ff)); color: #04161a; font-weight: 600; }`;
    doc.head.appendChild(style);
  }

  function render(id) {
    const doc = root.document;
    addStyle(doc);
    showing = id;
    const panel = doc.createElement('div');
    panel.className = 'tip-panel';
    panel.setAttribute('role', 'status');
    panel.innerHTML = `<span class="tip-label">First game tip</span><p></p>
      <div class="tip-actions"><button type="button" class="tip-off">Turn off tips</button><button type="button" class="tip-ok">Got it</button></div>`;
    panel.querySelector('p').textContent = tr(TIPS[id] || id);
    panel.querySelectorAll('.tip-label, button').forEach(el => { el.textContent = tr(el.textContent); });
    panel.querySelector('.tip-ok').onclick = () => close(panel, false);
    panel.querySelector('.tip-off').onclick = () => close(panel, true);
    (doc.querySelector('[data-tips]') || doc.body).appendChild(panel);
    makeRoom(doc, panel);
  }

  // While a tip is open the page keeps room below its content, and scrolling stops above the tip,
  // so the page's buttons can always be reached. A main button (.btn.primary) already under the tip moves up.
  // Where the tip is a strip above the content (web/world.css, web/styles.css), scrolling stops below it instead.
  function makeRoom(doc, panel) {
    const place = panel && root.getComputedStyle(panel).position;
    const space = place === 'fixed' ? panel.offsetHeight + 24 + 'px' : '';
    doc.body.style.paddingBottom = space;
    doc.documentElement.style.scrollPaddingBottom = space;
    doc.documentElement.style.scrollPaddingTop = place === 'static' ? panel.offsetHeight + 72 + 'px' : '';
    if (place !== 'fixed') return;
    const tip = panel.getBoundingClientRect();
    const covered = [...doc.querySelectorAll('.btn.primary')].find(button => {
      const box = button.getBoundingClientRect();
      return box.height > 0 && box.bottom > tip.top && box.top < tip.bottom && box.right > tip.left && box.left < tip.right;
    });
    if (covered) covered.scrollIntoView({ block: 'nearest' });
  }

  function close(panel, turnOff) {
    const data = load();
    if (showing && !data.seen.includes(showing)) data.seen.push(showing);
    if (turnOff) data.off = true;
    save(data);
    panel.remove();
    showing = null;
    if (turnOff) queue.length = 0;
    if (queue.length) render(queue.shift());
    else makeRoom(root.document, null);
  }

  // Shows a tip once (queued behind the one on screen). Does nothing outside a browser page.
  function show(id) {
    if (!root.document || !root.document.body || !TIPS[id]) return;
    const data = load();
    if (data.off || data.seen.includes(id) || showing === id || queue.includes(id)) return;
    if (showing) queue.push(id);
    else render(id);
  }

  // Another screen has opened: the tip on screen is about the last one, and so are those behind it.
  function clear() {
    queue.length = 0;
    const panel = root.document.querySelector('.tip-panel');
    if (panel) close(panel, false);
  }

  function reset() {
    save({ seen: [], off: false });
  }

  if (root.document) {
    root.document.addEventListener('click', event => {
      const button = event.target.closest && event.target.closest('[data-tips-reset]');
      if (!button) return;
      event.preventDefault();
      reset();
      button.textContent = tr('Tips are on again');
    });
    root.document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || root.document.querySelector('dialog[open]')) return; // that Escape is for the dialog
      if (showing) close(root.document.querySelector('.tip-panel'), false);
    });
  }

  const api = { show, clear, reset, TIPS };
  root.TheOvalTips = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
