// Fleet Council browser client.
// Renders room snapshots and sends commands. Two transports share one interface:
//   NetTransport   - online room on the Node server (fetch + Server-Sent Events)
//   LocalTransport - offline practice room with bots, running the same Room class in the page
(function () {
  const C = window.FleetCouncilContent;
  const Art = window.FleetCouncilArt;
  const Core = window.FleetCouncilCore;
  const Seals = window.TheOvalArt; // the seals of the solo endings, shown with a pilot's title
  const { Room } = window.FleetCouncilRoom;
  const view = document.getElementById('view');

  const STAT_ORDER = ['morale', 'economy', 'energy', 'security'];
  const LABEL = { morale: 'Morale', economy: 'Economy', energy: 'Energy', security: 'Security', gold: 'Gold', ore: 'Ore', ships: 'Ships' };
  const PHASE_LABEL = { vote: 'Council vote', report: 'Turn report', lobby: 'Lobby', ended: 'Match over' };
  // Where online rooms run. Static copies of the site link here instead of offering broken buttons.
  const ONLINE_URL = 'https://fleet-council.onrender.com/world.html';
  const NO_SERVER = /\.github\.io$/.test(location.hostname); // GitHub Pages: do not even ask for the game server
  const RETRY_MS = 2000; // between two tries to get back into a room
  const LANG = window.TheOvalI18n ? 'lang=' + window.TheOvalI18n.lang : ''; // links to give away open in the language on screen

  const app = { transport: null, snap: null, clockOffset: 0, screen: null, cache: {}, tab: 'galaxy', busy: false, phase: null, waiting: false };

  // ── Utilities ────────────────────────────────────────────────────────────

  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (error) {
        return fallback;
      }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* storage unavailable */ }
    },
    remove(key) {
      try { localStorage.removeItem(key); } catch (error) { /* storage unavailable */ }
    }
  };

  // Room sessions live per tab, so two tabs in one browser are two different pilots,
  // while reloading a tab rejoins as the same pilot.
  const tabStore = {
    get(key, fallback) {
      try {
        const raw = sessionStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (error) {
        return fallback;
      }
    },
    set(key, value) {
      try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* storage unavailable */ }
    },
    remove(key) {
      try { sessionStorage.removeItem(key); } catch (error) { /* storage unavailable */ }
    }
  };

  function esc(value) {
    return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function signed(n) {
    return (n > 0 ? '+' : '') + n;
  }

  function chips(effects, empty) {
    const keys = Object.keys(effects || {}).filter(k => effects[k]);
    if (!keys.length) return `<span class="chip neutral">${empty || 'No change'}</span>`;
    return keys.map(k => `<span class="chip ${effects[k] > 0 ? 'up' : 'down'}">${signed(effects[k])} ${LABEL[k] || k}</span>`).join('');
  }

  function count(n, word) {
    return `${n} ${word}${n === 1 ? '' : 's'}`;
  }

  function cost(c) {
    return `${c.gold} gold · ${c.ore} ore`;
  }

  let toastTimer = null;
  function toast(message, kind) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.className = 'show ' + (kind || '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = ''; }, 3200);
  }

  function setConn(text) {
    const el = document.getElementById('conn');
    el.hidden = !text;
    el.textContent = text || '';
  }

  // New HTML replaces the buttons and the scrolled lists. The same button gets the keyboard focus back, or the part
  // of the page it was in when that button is gone or switched off, and the lists stay where they were.
  function draw(el, html) {
    const lists = () => [...el.querySelectorAll('.tab-body, .log, .signal-feed')];
    const places = lists().map(list => list.scrollTop);
    const focused = el.contains(document.activeElement) ? JSON.stringify(document.activeElement.dataset) : null;
    el.innerHTML = html;
    lists().forEach((list, i) => { list.scrollTop = places[i] || 0; });
    if (focused === null) return;
    const same = [...el.querySelectorAll('button')].find(button => !button.disabled && JSON.stringify(button.dataset) === focused);
    if (!same) el.tabIndex = -1;
    (same || el).focus({ preventScroll: true });
  }

  // Another screen starts at its top, without the tip about the last one.
  function openScreen(key, html) {
    app.screen = key;
    app.cache = {};
    closeTip();
    draw(view, html);
    window.scrollTo(0, 0);
  }

  function ensureScreen(key, html) {
    if (app.screen !== key) openScreen(key, html);
  }

  function setRegion(id, html) {
    if (app.cache[id] === html) return;
    app.cache[id] = html;
    const el = document.getElementById(id);
    if (el) draw(el, html);
  }

  // Animated SVG is only rebuilt when what it depicts changes.
  function setKeyed(id, key, build) {
    const cacheKey = id + '#key';
    if (app.cache[cacheKey] === key) return;
    app.cache[cacheKey] = key;
    const el = document.getElementById(id);
    if (el) el.innerHTML = build();
  }

  function myWorld() {
    const s = app.snap;
    return s && s.match && s.match.worlds.find(w => w.id === s.me.worldId);
  }

  function worldById(id) {
    return app.snap.match.worlds.find(w => w.id === id);
  }

  function worldName(id) {
    const list = (app.snap.match && app.snap.match.worlds) || app.snap.lobby || [];
    const w = list.find(x => x.id === id);
    return w ? w.name : id;
  }

  function hueOf(id) {
    const t = C.WORLD_TEMPLATES.find(w => w.id === id);
    return t ? t.hue : 200;
  }

  // ── Titles from the solo story ───────────────────────────────────────────
  // The solo story keeps the endings a player reached in oval.endings; each one unlocks its title here.

  function unlockedTitles() {
    const reached = store.get('oval.endings', []);
    return Array.isArray(reached) ? Object.keys(C.TITLES).filter(id => reached.includes(id)) : [];
  }

  function chosenTitle() {
    const id = store.get('fc.title', '');
    return unlockedTitles().includes(id) ? id : '';
  }

  function titleHtml(id) {
    return id && C.TITLES[id] ? `<span class="pilot-title" style="--tone: ${Seals.endingTone(id)}">${Seals.endingSeal(id)}<span>${C.TITLES[id]}</span></span>` : '';
  }

  function titlePicker() {
    const titles = unlockedTitles();
    if (!titles.length) return '<p class="note title-hint"><a href="index.html">Reach an ending in the solo story</a> <span>to unlock a title to wear here.</span></p>';
    const chosen = chosenTitle();
    return `<div class="title-row"><label class="field">Title
        <select id="title"><option value="">No title</option>${titles.map(id => `<option value="${id}" ${id === chosen ? 'selected' : ''}>${C.TITLES[id]}</option>`).join('')}</select>
      </label><span id="title-preview">${titleHtml(chosen)}</span></div>`;
  }

  // ── Local ranking (offline practice) ─────────────────────────────────────

  function recordLocal(results) {
    // Looked up by pilot name, so without the keys every object has: "Constructor" is a name too.
    const ranks = Object.assign(Object.create(null), store.get('fc.ranks', {}));
    results.players.filter(p => !p.bot).forEach(p => {
      const key = p.name.toLowerCase();
      const entry = ranks[key] || { name: p.name, exp: 0, matches: 0, wins: 0, raidsWon: 0 };
      entry.exp += p.exp;
      entry.matches += 1;
      entry.raidsWon += p.record.raidsWon;
      if (results.winners.includes(p.worldId)) entry.wins += 1;
      ranks[key] = entry;
    });
    store.set('fc.ranks', ranks);
  }

  // ── Transports ───────────────────────────────────────────────────────────

  async function post(path, body) {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    let data = {};
    try { data = await response.json(); } catch (error) { /* empty body */ }
    if (!response.ok && !('ok' in data)) {
      // refused: the game server itself said no. Without it nobody answered, or the host sent its own error page.
      throw Object.assign(new Error(data.error || 'The server did not answer.'), { refused: !!data.error });
    }
    return data;
  }

  class NetTransport {
    constructor(code, token) {
      this.code = code;
      this.token = token;
      this.offline = false;
    }

    static async create(name, pin) {
      const data = await post('/api/create', { name, pin });
      return new NetTransport(data.code, data.token);
    }

    static async join(code, name, token, pin) {
      const data = await post('/api/join', { code, name, token, pin });
      return new NetTransport(data.code, data.token);
    }

    connect(onSnapshot) {
      const url = `/api/events?code=${encodeURIComponent(this.code)}&token=${encodeURIComponent(this.token)}`;
      this.events = new EventSource(url);
      this.events.onmessage = event => onSnapshot(JSON.parse(event.data));
      this.events.onopen = () => setConn('');
      this.events.onerror = () => {
        setConn('Reconnecting…');
        // CLOSED: the browser will not try again, because the server refused the stream or because this
        // page is being reloaded. In the second case the next page takes the seat, so it is not given up here.
        if (this.events.readyState === EventSource.CLOSED) setTimeout(() => rejoin(this), RETRY_MS);
      };
    }

    send(type, payload) {
      return post('/api/command', { code: this.code, token: this.token, type, payload: payload || {} });
    }

    close(leaving) {
      if (leaving) this.send('leave').catch(() => {});
      if (this.events) this.events.close();
    }
  }

  class LocalTransport {
    // saved: the practice room this tab kept before a reload
    constructor(name, saved) {
      this.offline = true;
      this.code = 'PRACTICE';
      const now = Date.now();
      const options = {
        code: this.code,
        seed: Math.floor(Math.random() * 2147483647),
        now,
        onChange: () => this.queue(),
        onMatchEnd: (room, results) => recordLocal(results)
      };
      if (saved) {
        this.room = Room.fromJSON(saved, options, now);
        this.me = this.room.humans()[0];
        this.room.setConnected(this.me.id, 1, now);
        return;
      }
      this.room = new Room(options);
      this.me = this.room.join(name, now);
      this.room.setConnected(this.me.id, 1, now);
      const rival = C.WORLD_TEMPLATES[1].id;
      this.room.command(this.me.id, 'addBot', { worldId: this.me.worldId }, now);
      this.room.command(this.me.id, 'addBot', { worldId: this.me.worldId }, now);
      this.room.command(this.me.id, 'addBot', { worldId: rival }, now);
      this.room.command(this.me.id, 'addBot', { worldId: rival }, now);
      this.room.command(this.me.id, 'addBot', { worldId: rival }, now);
    }

    queue() {
      if (this.pending) return;
      this.pending = true;
      Promise.resolve().then(() => {
        this.pending = false;
        if (this.onSnapshot) this.onSnapshot(this.room.snapshot(this.me.id, Date.now()));
      });
    }

    connect(onSnapshot) {
      this.onSnapshot = onSnapshot;
      this.timer = setInterval(() => this.room.tick(Date.now()), 250);
      this.queue();
    }

    send(type, payload) {
      return Promise.resolve(this.room.command(this.me.id, type, payload || {}, Date.now()));
    }

    close() {
      clearInterval(this.timer);
      this.onSnapshot = null;
    }
  }

  // ── Flow ─────────────────────────────────────────────────────────────────

  // The address names the room the pilot is in. A language asked for in the link stays in it.
  function setAddress(room) {
    const query = new URLSearchParams(location.search);
    if (room) query.set('room', room);
    else query.delete('room');
    const text = query.toString();
    history.replaceState(null, '', 'world.html' + (text ? '?' + text : ''));
  }

  function enterRoom(transport) {
    app.transport = transport;
    if (!transport.offline) {
      tabStore.set('fc.session', { code: transport.code, token: transport.token });
      setAddress(transport.code);
    }
    transport.connect(onSnapshot);
    if (unlockedTitles().length) transport.send('title', { id: chosenTitle() }).catch(() => { /* the pilot plays without a title */ });
  }

  // Takes the same seat again with its token. Only the server can say that the room is gone;
  // while nobody answers (a restart, a lost network) keep trying.
  async function rejoin(transport) {
    if (app.transport !== transport) return; // the pilot has left meanwhile
    try {
      const again = await NetTransport.join(transport.code, store.get('fc.name', ''), transport.token);
      if (app.transport === transport) enterRoom(again);
    } catch (error) {
      if (app.transport !== transport) return;
      if (error.refused) leaveToHome('The room is no longer available.');
      else setTimeout(() => rejoin(transport), RETRY_MS);
    }
  }

  function leaveToHome(message) {
    if (app.transport) app.transport.close(true);
    app.transport = null;
    app.snap = null;
    app.screen = null;
    setConn('');
    tabStore.remove('fc.session');
    setAddress(null);
    renderHome(message);
  }

  // A reload, or a change of language, brings an online seat back (boot below). A practice match lives in this page only,
  // so the tab keeps it.
  window.addEventListener('pagehide', () => {
    if (app.transport && app.transport.offline) tabStore.set('fc.session', { practice: app.transport.room.toJSON(Date.now()) });
  });

  function onSnapshot(snap) {
    if (!snap.me) {
      leaveToHome('You are no longer in that room.');
      return;
    }
    app.clockOffset = snap.serverNow - Date.now();
    app.snap = snap;
    render();
  }

  async function send(type, payload) {
    if (!app.transport) return null;
    try {
      const outcome = await app.transport.send(type, payload);
      if (!outcome.ok) {
        toast(outcome.error, 'warn');
        return null;
      }
      return outcome.result || true; // most commands have no result; null means refused
    } catch (error) {
      toast(error.message, 'warn');
      return null;
    }
  }

  // ── Home ─────────────────────────────────────────────────────────────────

  function renderHome(message) {
    const name = store.get('fc.name', '');
    const code = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
    const demo = {
      id: 'aurora-demo', name: 'Aurora Prime', hue: 188, ships: 6, raidedLastTurn: false,
      stats: { morale: 62, economy: 58, energy: 70, security: 55 },
      buildings: { core: { level: 2 }, mine: { level: 2 }, refinery: { level: 2 }, reactor: { level: 1 }, shipyard: { level: 2 }, shield: { level: 1 }, habitat: { level: 1 } }
    };
    openScreen('home', `
      <section class="home">
        <div class="hero">
          <div class="hero-copy">
            <p class="eyebrow">Team strategy · 2–4 worlds · 1–4 pilots per world</p>
            <h1>Every team is a world.</h1>
            <p class="lead">Your crew votes on each crisis together. Between votes you build your planet, harvest what it produces, and choose whether to trade with rival worlds or raid them.</p>
            <form id="home-form" class="home-form" onsubmit="return false">
              ${message ? `<p class="note warn">${esc(message)}</p>` : ''}
              <div class="name-row">
                <label class="field">Pilot name
                  <input id="name" maxlength="16" value="${esc(name)}" placeholder="Your name" autocomplete="nickname">
                </label>
                <label class="field pin-field">PIN
                  <input id="pin" type="password" inputmode="numeric" maxlength="8" placeholder="Optional" autocomplete="off">
                </label>
              </div>
              <p class="note pin-note">A PIN (4–8 digits) reserves your pilot name and keeps your EXP in the all-time ranking. Without one you play as a guest. The first PIN you use for a name becomes its PIN.</p>
              ${titlePicker()}
              <div class="home-actions">
                <button type="button" class="btn primary" data-home="create">Create online room</button>
                <div class="join-row">
                  <input id="code" maxlength="4" placeholder="CODE" value="${esc(code)}" aria-label="Room code" autocomplete="off">
                  <button type="button" class="btn" data-home="join">Join room</button>
                </div>
                <button type="button" class="btn ghost" data-home="practice">Practice offline with bots</button>
              </div>
              <p id="server-note" class="note"></p>
            </form>
          </div>
          <div class="hero-art">${Art.planetScene(demo)}</div>
        </div>
        <div class="home-grid">
          <article class="panel guide">
            <h2><span data-guide-text="vi">Cách chơi một lượt</span><span data-guide-text="en">How a turn works</span></h2>
            <div data-guide-text="vi" lang="vi">
              <ol class="steps">
                <li><b>Tình huống.</b> Mỗi thế giới nhận một tình huống với 3–4 lá lựa chọn. Lá nào cũng có cái được và cái mất; khoảng một phần ba là khủng hoảng, chọn lá nào cũng thiệt một chút.</li>
                <li><b>Bỏ phiếu.</b> Mỗi phi công một phiếu, lá nhiều phiếu nhất thắng. Hòa tuyệt đối thì lấy trung bình hiệu ứng các lá hòa; không ai bầu thì dùng lá mặc định.</li>
                <li><b>Trạm của bạn.</b> Mỗi phi công giữ một trạm và có một hành động riêng mỗi lượt: Kỹ sư, Thủ kho, Hoa tiêu hoặc Đặc sứ. Trạm nào chưa dùng thì máy tự làm. Trận sau bạn sẽ giữ trạm khác.</li>
                <li><b>Xây và thu hoạch.</b> Công trình tích dần vào kho mỗi lượt. Thu hoạch để lấy vàng, quặng, EXP và cơ hội nhận thẻ đặc biệt. Lõi Chỉ huy giới hạn cấp của mọi công trình khác.</li>
                <li><b>Kế hoạch của đội.</b> Xây, đóng tàu, đột kích và viện trợ đều tiêu tài nguyên chung nên cả đội bỏ phiếu: thông qua khi số Đồng ý nhiều hơn Không và ít nhất nửa đội đồng ý. Im lặng không bị tính là phản đối, nhưng đội 3–4 người cần ít nhất hai phiếu đồng ý.</li>
                <li><b>Đột kích hay viện trợ.</b> Đột kích thắng lấy được nhiều vàng và quặng của đối thủ; bên thua được bảo vệ một lượt và được cộng sức tấn công để phục thù. Viện trợ gửi 20 nhận 30, và bên nhận không được đột kích bên gửi trong 2 lượt.</li>
                <li><b>Hiệp ước thương mại.</b> Trận có từ ba thế giới: đội bạn bỏ phiếu gửi lời mời, lượt sau đội kia bỏ phiếu trả lời. Ký xong, mỗi bên nhận thêm 5 vàng và 5 quặng mỗi lượt trong 3 lượt, và hai bên không đột kích nhau.</li>
                <li><b>Thắng trận.</b> Hết lượt, thế giới có Sức mạnh cao nhất thắng (chỉ số, tài nguyên, tàu và công trình). Công trình được tính theo số vàng và quặng đã bỏ ra, nên nâng cấp không làm giảm Sức mạnh. Mỗi phi công còn có EXP riêng trên bảng xếp hạng.</li>
              </ol>
              <p class="note">Mọi thế giới bắt đầu như nhau: mọi chỉ số 50, 50 vàng, 50 quặng, 3 tàu.</p>
            </div>
            <div data-guide-text="en" lang="en">
              <ol class="steps">
                <li><b>Crisis.</b> Each world draws a situation with 3–4 option cards. Every card has a gain and a cost; about a third are crises where every option loses something.</li>
                <li><b>Vote.</b> Every pilot has one vote and the most votes wins. An exact tie takes the average of the tied options; if nobody votes, the default option is used.</li>
                <li><b>Your station.</b> Every pilot holds one station with one action of their own each turn: Engineer, Quartermaster, Navigator or Envoy. A station nobody uses runs on autopilot. Next match you hold another one.</li>
                <li><b>Build &amp; harvest.</b> Buildings fill their storage every turn. Harvest for gold, ore, EXP and a chance at a special card. The Command Core caps the level of every other building.</li>
                <li><b>Crew plans.</b> Building, ordering ships, raids and aid spend the world's shared resources, so the crew votes: a plan passes with more yes than no and at least half the crew saying yes. Silence is not a no, but a crew of three or four needs at least two yes votes.</li>
                <li><b>Raid or aid.</b> A winning raid takes a big share of the rival's gold and ore; the loser is protected for a turn and gets a revenge bonus. Aid sends 20 and arrives as 30, and the receiver cannot raid the giver for 2 turns.</li>
                <li><b>Trade treaty.</b> In matches with three worlds or more, your crew votes to make an offer and the other crew votes on it next turn. Once signed, each world gets 5 gold and 5 ore a turn for 3 turns, and neither can raid the other.</li>
                <li><b>Winning.</b> After the last turn the world with the highest Power wins (stats, resources, ships and buildings). Buildings count for the gold and ore you put into them, so an upgrade does not lower your Power. Every pilot also earns EXP for the ranking.</li>
              </ol>
              <p class="note">All worlds start equal: every stat at 50, 50 gold, 50 ore, 3 ships.</p>
            </div>
            <p class="note"><button type="button" class="link-btn" data-tips-reset>Show tips again</button></p>
          </article>
          <article class="panel">
            <h2>Pilot ranking</h2>
            <div id="hall"><p class="note">Loading…</p></div>
          </article>
        </div>
      </section>`);
    loadHall();
  }

  function hallTable(players, source) {
    if (!players.length) return `<p class="note"><span>No finished matches yet.</span> <span>${source}</span></p>`;
    return `<table class="rank-table"><thead><tr><th>#</th><th>Pilot</th><th>Lv</th><th>EXP</th><th>Wins</th><th>Matches</th></tr></thead><tbody>
      ${players.slice(0, 15).map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.name)}</td><td>${window.FleetCouncilCore.playerLevel(p.exp)}</td><td>${p.exp}</td><td>${p.wins}</td><td>${p.matches}</td></tr>`).join('')}
      </tbody></table><p class="note">${source}</p>`;
  }

  async function loadHall() {
    const note = () => document.getElementById('server-note');
    const hall = () => document.getElementById('hall');
    try {
      if (NO_SERVER) throw new Error('offline');
      const response = await fetch('/api/leaderboard', { cache: 'no-store' });
      if (!response.ok) throw new Error('offline');
      const data = await response.json();
      app.serverOnline = true;
      if (hall()) hall().innerHTML = hallTable(data.players, 'Only pilots with a PIN are ranked.');
    } catch (error) {
      app.serverOnline = false;
      const local = Object.values(store.get('fc.ranks', {})).sort((a, b) => b.exp - a.exp);
      if (hall()) hall().innerHTML = hallTable(local, 'Practice matches on this device.');
      if (note()) note().innerHTML = '<b>Online rooms are off on this site</b> because it runs without the game server. The online server sleeps when nobody plays, so its first page can take about a minute.';
      showOfflineActions();
    }
  }

  // Without a server, practice becomes the main action and what needs one is not offered at all,
  // instead of failing only after a click.
  function showOfflineActions() {
    const actions = document.querySelector('.home-actions');
    if (!actions) return;
    const practice = actions.querySelector('[data-home="practice"]');
    practice.className = 'btn primary';
    actions.prepend(practice);
    document.querySelectorAll('.pin-field, .pin-note, .join-row, [data-home="create"]').forEach(el => { el.hidden = true; });
    if (location.origin !== new URL(ONLINE_URL).origin) {
      const online = document.createElement('a');
      online.className = 'btn';
      const query = new URLSearchParams(location.search);
      if (window.TheOvalI18n) query.set('lang', window.TheOvalI18n.lang); // the other site does not know this choice
      online.href = `${ONLINE_URL}?${query}`;
      online.textContent = 'Play online with other people →';
      practice.after(online);
    }
  }

  async function homeAction(kind) {
    if (app.busy) return;
    const nameInput = document.getElementById('name');
    const name = nameInput.value.trim();
    if (!name) {
      toast('Enter a pilot name first.', 'warn');
      nameInput.focus();
      return;
    }
    store.set('fc.name', name);
    if (kind === 'practice') {
      enterRoom(new LocalTransport(name));
      return;
    }
    if (app.serverOnline === false) {
      toast('The online server is not running. Try practice mode.', 'warn');
      return;
    }
    const pin = document.getElementById('pin').value.trim();
    if (pin && !/^\d{4,8}$/.test(pin)) {
      toast('The PIN must be 4 to 8 digits, or leave it empty to play as a guest.', 'warn');
      return;
    }
    app.busy = true;
    try {
      if (kind === 'create') {
        enterRoom(await NetTransport.create(name, pin));
      } else {
        const code = document.getElementById('code').value.trim().toUpperCase();
        if (!/^[A-Z]{4}$/.test(code)) {
          toast('Room codes have 4 letters.', 'warn');
          return;
        }
        const session = tabStore.get('fc.session', null);
        enterRoom(await NetTransport.join(code, name, session && session.code === code ? session.token : null, pin));
      }
    } catch (error) {
      toast(error.message, 'warn');
    } finally {
      app.busy = false;
    }
  }

  // ── Router ───────────────────────────────────────────────────────────────

  function render() {
    const s = app.snap;
    if (!s) return;
    if (s.phase === 'lobby') renderLobby(s);
    else if (s.phase === 'ended') renderEnded(s);
    else renderGame(s);
    updateTimer();
    // For screen readers: the rest of the page changes too often to be read out.
    const poll = s.phase === 'vote' && myWorld().poll;
    setRegion('phase-note', `<span>${PHASE_LABEL[s.phase]}</span>${poll ? ` <span>${esc(poll.title)}</span>` : ''}`);
  }

  // ── Lobby ────────────────────────────────────────────────────────────────

  function renderLobby(s) {
    ensureScreen('lobby', `
      <section class="lobby">
        <div id="lobby-head" class="lobby-head"></div>
        <div id="lobby-worlds" class="lobby-worlds"></div>
        <div id="lobby-foot" class="lobby-foot"></div>
        <div id="lobby-signals" class="panel signals-panel"></div>
      </section>`);
    const offline = app.transport && app.transport.offline;
    const host = s.me.isHost;
    const link = `${location.origin}${location.pathname}?room=${s.code}${LANG && '&' + LANG}`;
    const seg = (label, key, values, suffix) => `<span class="label">${label}</span><div class="seg" role="group" aria-label="${label}">${values.map(v =>
      `<button class="${s.settings[key] === v ? 'on' : ''}" aria-pressed="${s.settings[key] === v}" data-act="settings" data-key="${key}" data-value="${v}" ${host ? '' : 'disabled'}>${v}${suffix}</button>`).join('')}</div>`;

    setRegion('lobby-head', `
      <div class="room-code">
        <span class="eyebrow">${offline ? 'Offline practice room' : 'Room code'}</span>
        <strong${offline ? ' class="words"' : ''}>${offline ? 'PRACTICE' : esc(s.code)}</strong>
        ${offline ? '<span class="note">Bots are labelled BOT. Practice results are saved on this device only.</span>'
          : `<button class="btn small" data-act="copy" data-link="${esc(link)}">Copy invite link</button>`}
      </div>
      <div class="settings">
        <div>${seg('Worlds', 'worldCount', [2, 3, 4], '')}</div>
        <div>${seg('Turns', 'maxTurns', [6, 10, 14], '')}</div>
        <div>${seg('Vote time', 'voteSeconds', [30, 45, 75], 's')}</div>
      </div>`);

    setRegion('lobby-worlds', s.lobby.map(w => {
      const mine = w.id === s.me.worldId;
      return `<article class="world-col ${mine ? 'mine' : ''}" style="--h:${w.hue}">
        <header><span class="dot"></span><h3>${esc(w.name)}</h3><span class="count">${w.members.length}/4</span></header>
        <ul class="members">${w.members.map(m => `<li>
          <span class="online ${m.online ? 'on' : ''}" title="${m.online ? 'Online' : 'Offline'}"></span>
          ${esc(m.name)}${m.id === s.me.id ? ' <em>(you)</em>' : ''}${m.id === s.hostId ? ' <span class="tag">HOST</span>' : ''} ${titleHtml(m.title)}
          ${host && m.bot ? `<button class="x" data-act="removeBot" data-id="${m.id}" aria-label="Remove ${esc(m.name)}">×</button>` : ''}
        </li>`).join('') || '<li class="empty">No pilots yet</li>'}</ul>
        <footer>
          ${mine ? '<span class="note">Your world</span>' : `<button class="btn small" data-act="pickWorld" data-id="${w.id}" ${w.members.length >= 4 ? 'disabled' : ''}>Join this world</button>`}
          ${host ? `<button class="btn small ghost" data-act="addBot" data-id="${w.id}" ${w.members.length >= 4 ? 'disabled' : ''}>+ Bot</button>` : ''}
        </footer>
      </article>`;
    }).join(''));

    const empty = s.lobby.filter(w => !w.members.length).length;
    setRegion('lobby-foot', `
      ${host ? `<button class="btn primary big" data-act="start" ${empty ? 'disabled' : ''}>Launch match</button>
        ${empty ? `<button class="btn" data-act="fillBots">Fill empty worlds with bots</button><span class="note">${count(empty, 'world')} without pilots.</span>` : ''}`
        : '<span class="note">Waiting for the host to launch the match…</span>'}
      <button class="btn ghost" data-act="leave">Leave</button>`);

    setRegion('lobby-signals', signalsHtml(s));
    if (host) tip('fleet-lobby');
  }

  function signalsHtml(s) {
    return `<h3>Signals</h3>
      <div class="signal-feed">${s.signals.slice().reverse().map(x =>
        `<p style="--h:${hueOf(x.worldId)}"><b>${esc(x.name)}</b> ${esc(x.text)}</p>`).join('') || '<p class="note">Send a quick signal to every world.</p>'}</div>
      <div class="signal-buttons">${C.SIGNALS.map((text, i) => `<button class="btn tiny" data-act="signal" data-i="${i}">${esc(text)}</button>`).join('')}</div>`;
  }

  // ── Game ─────────────────────────────────────────────────────────────────

  function renderGame(s) {
    ensureScreen('game', `
      <section class="game">
        <div id="g-status" class="statusbar"></div>
        <div class="game-grid">
          <div class="col-world panel">
            <div id="g-planet" class="planet-wrap"></div>
            <div id="g-base"></div>
          </div>
          <div id="g-council" class="col-council"></div>
          <div id="g-side" class="col-side"></div>
        </div>
      </section>`);
    const world = myWorld();
    renderStatus(s, world);
    setKeyed('g-planet', planetKey(world), () => Art.planetScene(world));
    renderBase(s, world);
    if (s.phase === 'vote') renderPoll(s, world);
    else renderReport(s, world);
    renderSide(s, world);
    const phase = s.phase + s.match.turn;
    if (app.phase !== phase) closeTip(); // it was about the last vote or report
    // First-game tips (app/tips.js), each shown once.
    if (s.phase === 'vote') {
      // Spread over the first turns: the vote and the station, then the planet, then raids.
      if (world.treatyPlan && world.treatyPlan.answer) tip('fleet-treaty');
      tip('fleet-vote');
      if (s.me.station) tip('fleet-station');
      if (Object.values(world.buildings).some(b => b.storage > 0)) tip('fleet-harvest');
      if (s.match.turn >= 2) tip('fleet-build');
      if (s.match.turn >= 3) tip('fleet-raid');
    } else {
      tip('fleet-report');
    }
    // The report replaces the vote, and the next vote the report: a pilot who was waiting for it reads it from its top.
    const council = document.getElementById('g-council');
    if (app.phase !== phase && app.waiting && council.getBoundingClientRect().top < 0) council.scrollIntoView();
    app.phase = phase;
  }

  function tip(id) {
    if (window.TheOvalTips) window.TheOvalTips.show(id);
  }

  function closeTip() {
    if (window.TheOvalTips) window.TheOvalTips.clear();
  }

  function planetKey(w) {
    const levels = Object.values(w.buildings).map(b => b.level).join('');
    return [w.id, levels, Math.min(w.ships, 12), w.stats.energy < 25, w.raidedLastTurn].join('|');
  }

  function renderStatus(s, world) {
    const me = s.me;
    const floor = 25 * Math.pow(me.level - 1, 2);
    const pct = Math.round(100 * (me.exp - floor) / Math.max(1, me.nextLevelExp - floor));
    setRegion('g-status', `
      <div class="turn"><span class="label">Turn</span><strong>${s.match.turn}</strong><span class="of">/ ${s.match.maxTurns}</span></div>
      <div class="phase ${s.phase}"><span class="label">${PHASE_LABEL[s.phase]}</span><strong id="timer">--:--</strong></div>
      <div class="me-world" style="--h:${world.hue}"><span class="dot"></span>${esc(world.name)}</div>
      <div class="me-exp" title="${me.exp} EXP"><span class="label">${esc(me.name)} · Lv ${me.level}</span>
        <div class="xpbar"><span style="width:${pct}%"></span></div><span class="xp">${me.exp} EXP</span></div>
      <div class="status-actions">
        ${me.isHost ? `<button class="btn tiny ghost" data-act="skip" title="End this phase now">Skip timer</button>` : ''}
        <button class="btn tiny ghost" data-act="leave">Leave</button>
      </div>`);
  }

  function statBars(stats) {
    return STAT_ORDER.map(k => `<div class="stat ${k} ${stats[k] < 25 ? 'danger' : ''}">
      <span class="stat-name">${LABEL[k]}</span><span class="stat-val">${stats[k]}</span>
      <div class="bar"><span style="width:${stats[k]}%"></span></div></div>`).join('');
  }

  function renderBase(s, w) {
    const pending = w.pendingBuild;
    const shipCost = C.SHIP_COST;
    // Ship orders are crew plans like construction: propose 1-3 ships, the crew votes.
    const shipButtons = s.phase !== 'vote'
      ? '<span class="note">Order ships during the council vote</span>'
      : Array.from({ length: Core.MAX_SHIP_ORDER }, (_, i) => i + 1).map(n => {
        const why = Core.shipOrderLockReason(w, n);
        return `<button class="btn tiny" data-act="ships" data-count="${n}" ${why ? 'disabled' : ''} title="${esc(why || `Propose ordering ${count(n, 'ship')} to your crew`)}">${n} · ${cost({ gold: shipCost.gold * n, ore: shipCost.ore * n })}</button>`;
      }).join('');
    const tiles = Object.keys(C.BUILDINGS).map(id => {
      const def = C.BUILDINGS[id];
      const b = w.buildings[id];
      const opt = w.buildOptions.find(o => o.id === id);
      const isPending = pending && pending.id === id;
      const storage = def.produces && b.level ? `
        <div class="storage"><div class="bar"><span style="width:${Math.round(100 * b.storage / Math.max(1, b.cap))}%"></span></div>
          <span>${b.storage}/${b.cap}</span></div>
        <button class="btn tiny harvest" data-act="harvest" data-id="${id}" ${b.storage > 0 ? '' : 'disabled'}>${b.storage > 0 ? `Harvest +${b.storage} ${def.produces}` : 'Nothing yet'}</button>` : '';
      const planned = w.buildPlan && w.buildPlan.id === id;
      const voting = s.phase === 'vote';
      const upgrade = planned
        ? `<span class="building-now">Proposed Lv${w.buildPlan.target} · crew is voting</span>`
        : isPending
          ? `<span class="building-now">Building Lv${pending.target}…</span>`
          : opt.lockReason === 'Max level'
            ? '<span class="note">Max level</span>'
            : `<button class="btn tiny" data-act="build" data-id="${id}" ${opt.lockReason || !voting ? 'disabled' : ''} title="${esc(opt.lockReason || (voting ? 'Ask your crew to approve this construction' : 'Propose during the council vote'))}">
                <span>Propose ${b.level ? 'Lv' + opt.target : 'build'}</span> <span>${cost(opt.cost)}</span></button>
               ${opt.lockReason && opt.lockReason !== 'One build per turn' ? `<span class="lock">${esc(opt.lockReason)}</span>` : ''}`;
      return `<div class="bld ${b.level ? '' : 'unbuilt'} ${isPending || planned ? 'pending' : ''}">
        <div class="bld-head">${Art.buildingIcon(id, b.level)}<div><b>${def.name}</b><span class="lv">${b.level ? 'Lv' + b.level : 'Not built'}</span></div></div>
        <p class="bld-desc">${def.describe(Math.max(1, b.level))}</p>${storage}<div class="bld-actions">${upgrade}</div></div>`;
    }).join('');

    setRegion('g-base', `
      <div class="stats">${statBars(w.stats)}</div>
      <div class="resources">
        <div><span class="label">Gold</span><strong class="gold">${w.gold}</strong></div>
        <div><span class="label">Ore</span><strong class="ore">${w.ore}</strong></div>
        <div><span class="label">Ships</span><strong>${w.ships}<small>/${w.fleetCap}</small></strong></div>
        <div><span class="label">Power</span><strong>${w.power}</strong></div>
      </div>
      <div class="fleet-row">
        <span class="ships">${Array.from({ length: Math.min(w.ships, 12) }, () => Art.shipIcon(w.hue)).join('')}</span>
        <div class="ship-order"><span class="label">Propose ships</span><div class="row">${shipButtons}</div></div>
      </div>
      ${(() => {
        const flags = [];
        if (w.flags && w.flags.overclock) flags.push('⚡ Overclock active');
        if (w.flags && w.flags.shieldMatrix) flags.push('🛡 Shield Matrix active');
        if (w.underdog) flags.push(`📈 Underdog: +${Math.round((Core.UNDERDOG_PRODUCTION - 1) * 100)}% production, +${Math.round((Core.UNDERDOG_DEFENCE - 1) * 100)}% defence this turn`);
        if (w.revenge) flags.push(`🔥 Revenge on ${esc(worldName(w.revenge.targetId))}: +${Math.round((Core.REVENGE_ATTACK - 1) * 100)}% attack until turn ${w.revenge.untilTurn}`);
        return flags.length ? `<p class="flags">${flags.join('<br>')}</p>` : '';
      })()}
      <p class="note">Upkeep: ${w.upkeep} gold per turn for ${count(w.ships, 'ship')} (1 gold per 2 ships, rounded up).</p>
      <h3 class="section-title">Your planet <span class="note">Construction needs crew approval · one per turn · decided when the vote ends</span></h3>
      <div class="buildings">${tiles}</div>`);
  }

  function renderPoll(s, w) {
    const poll = w.poll;
    const open = poll.options.filter(o => !o.vetoed && !o.lockReason);
    const fallback = open[0] || poll.options.find(o => !o.vetoed);
    const voters = w.members.filter(m => !m.left);
    const votedCount = voters.filter(m => m.voted).length;
    setRegion('g-council', `
      <article class="situation panel">
        <div class="sit-art-wrap">${Art.situationArt(poll.art, w.hue)}</div>
        <div class="sit-body">
          <span class="eyebrow">Council of ${esc(w.name)}${poll.crisis ? ' <span class="tag red" title="Every option costs something: choose the least bad">CRISIS</span>' : ''}</span>
          <h2>${esc(poll.title)}</h2>
          <p>${esc(poll.body)}</p>
          <p class="note">If the vote ends in an exact tie, the tied options' effects are averaged.</p>
        </div>
      </article>
      <div class="options count-${poll.options.length}">
        ${poll.options.map(o => {
          const mine = poll.myVote === o.index;
          const names = poll.votes[o.index] || [];
          const disabled = o.vetoed || o.lockReason;
          return `<article class="opt ${mine ? 'mine' : ''} ${o.vetoed ? 'vetoed' : ''} ${o.lockReason ? 'locked' : ''}">
            <div class="opt-top"><span class="opt-num">${o.index + 1}</span>
              ${fallback && fallback.index === o.index ? '<span class="tag" title="Chosen if nobody votes">DEFAULT</span>' : ''}
              ${o.vetoed ? '<span class="tag red">VETOED</span>' : ''}</div>
            <p class="opt-text">${esc(o.text)}</p>
            <div class="chips">${chips(o.effects)}</div>
            <div class="opt-votes">${names.map(n => `<span class="voter">${esc(n)}</span>`).join('')}</div>
            <button class="btn ${mine ? 'primary' : ''}" data-act="vote" data-option="${o.index}" ${disabled ? 'disabled' : ''}>
              ${o.vetoed ? 'Struck out' : o.lockReason ? esc(o.lockReason) : mine ? '✓ Your vote' : 'Vote'}</button>
          </article>${mine ? waitingHtml(s, w) : ''}`;
        }).join('')}
      </div>
      ${stationHtml(s.me.station)}
      <div class="crew panel">
        <span class="label">Crew votes ${votedCount}/${voters.length}</span>
        ${voters.map(m => `<span class="crew-member ${m.voted ? 'done' : ''}"><span>${m.voted ? '✓' : '…'} ${esc(m.name)}${m.online ? '' : ' (offline)'}</span>${m.station ? ` <small>${C.STATIONS[m.station].name}</small>` : ''}</span>`).join('')}
        <p class="note">The vote locks when everyone online has voted, used their station and answered the crew plans, or when the timer runs out. You can change your vote until then.</p>
      </div>`);
    // The line under the pilot's vote may lie just below the screen.
    const line = app.justVoted && document.querySelector('.waiting');
    if (line) {
      line.scrollIntoView({ block: 'nearest' });
      app.justVoted = false;
    }
  }

  // Under the pilot's vote: when the turn ends, and what they can still decide (the vote waits for it until then).
  function waitingHtml(s, w) {
    const st = s.me.station;
    const open = planTitles(w).filter(p => p.plan.myVote === undefined).map(p => p.title);
    if (st && !st.used && st.options.some(o => !o.lockReason)) open.unshift('your station');
    return `<p class="note waiting"><span>The turn ends when everyone has decided, or in</span> <b class="clock">--:--</b>.${
      open.length ? ` <span>Still open for you:</span> ${open.map(x => `<b>${x}</b>`).join(' · ')}` : ''}</p>`;
  }

  // The pilot's own action this turn (crew stations in app/world-core.js).
  function stationHtml(st) {
    if (!st) return '';
    const def = C.STATIONS[st.id];
    const label = choice => {
      if (st.id === 'engineer') return C.BUILDINGS[choice].name;
      if (st.id === 'quartermaster') return `Give ${def.amount} ${choice}, get ${def.amount} ${choice === 'gold' ? 'ore' : 'gold'}`;
      if (st.id === 'navigator') return `+${Math.round(def.bonus * 100)}% ${choice}`;
      return `+${def.gain} ${LABEL[choice]}`;
    };
    return `<article class="station panel ${st.used ? 'used' : ''}">
      ${Art.cardGlyph(st.id)}
      <div>
        <span class="eyebrow">Your station</span>
        <h3>${def.name}</h3>
        ${st.used ? `<p class="ok"><span>✓</span> <span>${esc(st.used.text)}</span></p>` : `<p>${def.text}</p>
        <div class="row">${st.options.map(o => `<button class="btn small" data-act="station" data-choice="${o.choice}" ${o.lockReason ? 'disabled' : ''} title="${esc(o.lockReason || '')}">${label(o.choice)}</button>`).join('')}
          <button class="btn small ghost" data-act="station" data-choice="auto">Leave it to the autopilot</button></div>`}
      </div>
    </article>`;
  }

  function renderReport(s, w) {
    const report = s.match.lastReport;
    if (!report) {
      setRegion('g-council', '<div class="panel">Resolving…</div>');
      return;
    }
    const mine = report.worlds[w.id];
    const situation = C.SITUATIONS.find(x => x.title === mine.situationTitle);
    const total = Object.values(mine.counts).reduce((a, b) => a + b, 0);
    const humans = s.match.worlds.flatMap(x => x.members).filter(m => !m.bot && m.online && !m.left);
    const waiting = humans.filter(m => !m.ready).map(m => m.name);
    const battles = mine.battles.map(b => {
      const attacker = worldById(b.attackerId);
      const defender = worldById(b.defenderId);
      const won = b.winner === w.id;
      if (b.aborted) return `<div class="battle"><p>${esc(b.text)}</p></div>`;
      return `<div class="battle ${won ? 'won' : 'lost'}">
        ${Art.battleArt(attacker.hue, defender.hue, b.winner === b.attackerId)}
        <p><b>${won ? 'Victory' : 'Defeat'}</b> — ${esc(b.text)}</p>
        <p class="note">Losses: ${esc(attacker.name)} −${count(b.attackerLoss, 'ship')}, ${esc(defender.name)} −${count(b.defenderLoss, 'ship')}.</p>
      </div>`;
    }).join('');
    const rivals = Object.values(report.worlds).filter(r => r.worldId !== w.id);

    setRegion('g-council', `
      <article class="report panel">
        <span class="eyebrow">Turn ${report.turn} report</span>
        <h2>${esc(mine.situationTitle)}</h2>
        <div class="decision">
          <p class="chosen">“${esc(mine.chosenText)}”</p>
          <p class="outcome">${esc(mine.outcome)}</p>
          <p class="note">${esc(mine.reason)}</p>
        </div>
        ${situation ? `<div class="tally">${situation.options.map((o, i) => {
          const n = mine.counts[i] || 0;
          return `<div class="tally-row ${(mine.chosenIndices || [mine.chosenIndex]).includes(i) ? 'win' : ''}"><span>${i + 1}. ${esc(o.text)}</span>
            <div class="bar"><span style="width:${total ? Math.round(100 * n / total) : 0}%"></span></div><b>${n}</b></div>`;
        }).join('')}</div>` : ''}
        <div class="delta-block"><span class="label">Decision effect</span><div class="chips">${chips(mine.pollDelta)}</div></div>
        <div class="delta-block"><span class="label">Whole turn (decision, crew plans, raids, production, upkeep)</span><div class="chips">${chips(mine.totalDelta)}</div></div>
        ${mine.stations ? `<div class="delta-block"><span class="label">Crew stations</span><ul class="station-log">${mine.stations.map(x => `<li><b>${C.STATIONS[x.id].name}</b> <small>${x.by ? esc(x.by) : 'Autopilot'}</small> <span>${esc(x.text)}</span></li>`).join('')}</ul></div>` : ''}
        ${mine.notes.length ? `<ul class="notes">${mine.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        ${battles}
        ${rivals.length ? `<div class="rivals-report"><span class="label">Other worlds</span>${rivals.map(r => `<p style="--h:${hueOf(r.worldId)}"><span class="dot"></span><b>${esc(worldName(r.worldId))}</b> faced “${esc(r.situationTitle)}” and chose “${esc(r.chosenText)}”</p>`).join('')}</div>` : ''}
        <div class="ready-row">
          <button class="btn primary" data-act="ready" ${s.me.ready ? 'disabled' : ''}>${s.me.ready ? '✓ Ready' : `Ready for turn ${s.match.turn}`}</button>
          <span class="note">${waiting.length ? 'Waiting for ' + waiting.map(esc).join(', ') : 'Starting…'} · you can still harvest and build now.</span>
        </div>
      </article>`);
  }

  function renderSide(s, w) {
    const tabs = [['galaxy', 'Galaxy'], ['cards', `Cards (${s.me.inventory.length})`], ['ranking', 'Ranking'], ['log', 'Log']];
    let body = '';
    if (app.tab === 'galaxy') body = galaxyHtml(s, w);
    else if (app.tab === 'cards') body = cardsHtml(s, w);
    else if (app.tab === 'ranking') body = rankingHtml(s);
    else body = logHtml(s);
    setRegion('g-side', `
      ${plansHtml(s, w)}
      <div class="panel side-panel">
        <div class="tabs" role="tablist">${tabs.map(([id, label]) => `<button role="tab" aria-selected="${app.tab === id}" class="${app.tab === id ? 'on' : ''}" data-act="tab" data-tab="${id}">${label}</button>`).join('')}</div>
        <div class="tab-body">${body}</div>
      </div>`);
  }

  // The crew plans open for a vote, each with the question it asks.
  function planTitles(w) {
    const { raid, buildPlan: b, shipPlan: sp, aidPlan: a, treatyPlan: t } = w;
    return [
      { kind: 'raid', plan: raid, title: raid && `Raid ${esc(worldById(raid.targetId).name)}?` },
      { kind: 'build', plan: b, title: b && `${esc(C.BUILDINGS[b.id].name)} Lv${b.target}?` },
      { kind: 'ships', plan: sp, title: sp && `Order ${count(sp.count, 'ship')}?` },
      { kind: 'aid', plan: a, title: a && `Send ${a.amount} ${a.resource} to ${esc(a.targetName)}?` },
      { kind: 'treaty', plan: t, title: t && (t.answer ? `Sign a trade treaty with ${esc(t.targetName)}?` : `Offer ${esc(t.targetName)} a trade treaty?`) }
    ].filter(p => p.plan);
  }

  // Open crew plans (raid, construction, ship order, aid, trade treaty), each with Yes / No / Cancel.
  // All are decided when the vote ends: more yes than no, and at least half the crew says yes.
  function plansHtml(s, w) {
    if (s.phase !== 'vote') return '';
    const titles = Object.fromEntries(planTitles(w).map(p => [p.kind, p.title]));
    const panel = (kind, plan, css, eyebrow, detail, yesLabel, passLabel) => !plan ? '' : `
      <div class="panel ${css}">
        <span class="eyebrow">${eyebrow}</span>
        <h3>${titles[kind]}</h3>
        <p class="note">Proposed by ${esc(plan.by)}. ${detail} Decided when the vote ends: more yes than no, and at least half the crew says yes. Staying silent counts as not objecting.</p>
        <p>Yes: ${plan.yes.map(esc).join(', ') || '—'}<br>No: ${plan.no.map(esc).join(', ') || '—'}</p>
        <p class="${plan.passing ? 'ok' : 'warn'}">${plan.passing ? passLabel : 'Not enough support yet'}</p>
        <div class="row">
          <button class="btn small ${plan.myVote === true ? 'primary' : ''}" data-act="planVote" data-kind="${kind}" data-yes="1">${yesLabel}</button>
          <button class="btn small ${plan.myVote === false ? 'primary' : ''}" data-act="planVote" data-kind="${kind}" data-yes="0">No</button>
          ${plan.byMe ? `<button class="btn small ghost" data-act="cancelPlan" data-kind="${kind}">Cancel plan</button>` : ''}</div>
      </div>`;
    const b = w.buildPlan;
    const sp = w.shipPlan;
    const a = w.aidPlan;
    const t = w.treatyPlan;
    const terms = `Each world gets ${Core.TREATY_INCOME.gold} gold and ${Core.TREATY_INCOME.ore} ore a turn for ${Core.TREATY_TURNS} turns, and neither can raid the other.`;
    return [
      panel('raid', w.raid, 'raid-plan', '⚔ Raid plan',
        'Costs 10 Energy.', 'Yes, attack', 'Will launch'),
      panel('build', b, 'build-plan', '🏗 Build plan',
        b ? `Costs ${cost(b.cost)} from the shared treasury.` : '', 'Yes, build', 'Will be built'),
      panel('ships', sp, 'build-plan', '🚀 Ship order',
        sp ? `Costs ${cost(sp.cost)} from the shared treasury. Upkeep is 1 gold per 2 ships, rounded up, each turn.` : '', 'Yes, order', 'Will be built'),
      panel('aid', a, 'build-plan', '🤝 Aid plan',
        'Paid from the shared treasury.', 'Yes, send', 'Will be sent'),
      panel('treaty', t, 'build-plan', '📜 Trade treaty',
        t && t.answer ? terms : `${terms} They answer next turn.`, t && t.answer ? 'Yes, sign' : 'Yes, offer', t && t.answer ? 'Will be signed' : 'Will be sent')
    ].join('');
  }

  function galaxyHtml(s, w) {
    const rivals = s.match.worlds.filter(x => x.id !== w.id);
    const voting = s.phase === 'vote';
    return rivals.map(r => {
      const reason = s.match.raidReasons[r.id];
      const odds = (s.match.raidOdds || {})[r.id];
      const pact = (w.pacts || {})[r.id] >= s.match.turn;
      const favoured = odds && odds.attack > odds.defence;
      const treatyWhy = (s.match.treatyReasons || {})[r.id];
      return `<div class="rival" style="--h:${r.hue}">
        <div class="rival-head"><span class="dot"></span><b>${esc(r.name)}</b>
          ${r.protected ? '<span class="tag">PROTECTED</span>' : ''}${r.raidedLastTurn ? '<span class="tag red">RAIDED</span>' : ''}
          ${r.underdog ? '<span class="tag" title="Behind the leader: production and defence bonus">UNDERDOG</span>' : ''}
          ${pact ? '<span class="tag" title="They sent you aid: you cannot raid them for now">PACT</span>' : ''}
          ${r.treaty ? '<span class="tag" title="This world has a trade treaty">TREATY</span>' : ''}
          ${w.revenge && w.revenge.targetId === r.id ? '<span class="tag red" title="They raided you: +30% attack against them">REVENGE</span>' : ''}</div>
        ${odds ? `<p class="odds ${favoured ? 'ok' : 'warn'}">Raid estimate: your attack ~${odds.attack} vs their defence ~${odds.defence} (±15% in battle)</p>` : ''}
        <div class="rival-stats">
          <span>Power <b>${r.power}</b></span><span>Ships <b>${r.ships}</b></span><span>Shield <b>Lv${r.buildings.shield.level}</b></span>
          <span>Gold <b>${r.gold}</b></span><span>Ore <b>${r.ore}</b></span>
        </div>
        <div class="mini-stats">${STAT_ORDER.map(k => `<div class="mini ${k}" title="${LABEL[k]} ${r.stats[k]}"><span style="width:${r.stats[k]}%"></span></div>`).join('')}</div>
        <p class="crew-line">${r.members.map(m => `<span>${esc(m.name)}</span>${titleHtml(m.title)}`).join(' ')}</p>
        ${r.treaty && r.treaty.withId !== w.id ? `<p class="note">Trade treaty with ${esc(worldName(r.treaty.withId))} until the end of turn ${r.treaty.untilTurn}.</p>` : ''}
        <div class="row">
          ${voting ? `<button class="btn tiny danger" data-act="raid" data-id="${r.id}" ${reason ? 'disabled' : ''} title="${esc(reason || 'Propose a raid to your crew')}">⚔ Propose raid</button>` : ''}
          ${voting ? ['gold', 'ore'].map(res => {
            const why = Core.aidLockReason(w, r, res);
            return `<button class="btn tiny" data-act="aid" data-id="${r.id}" data-res="${res}" ${why ? 'disabled' : ''} title="${esc(why || 'Propose this shipment to your crew')}">Propose aid: ${Core.AID_AMOUNT} ${res} (they get ${Core.AID_RECEIVED})</button>`;
          }).join('') : ''}
          ${voting && rivals.length + 1 >= Core.TREATY_MIN_WORLDS ? `<button class="btn tiny" data-act="treaty" data-id="${r.id}" ${treatyWhy ? 'disabled' : ''} title="${esc(treatyWhy || 'Propose this treaty to your crew')}">📜 Propose trade treaty</button>` : ''}
        </div>
        ${voting && reason ? `<p class="lock">${esc(reason)}</p>` : ''}
      </div>`;
    }).join('') + `<p class="note">Raids and aid are crew plans: one of each per turn, approved by vote.
      <b>Raid win:</b> half their gold, 40% of their ore, half their unharvested storage, plus ${Core.RAID_SPOILS.gold} gold and ${Core.RAID_SPOILS.ore} ore in spoils. Repelling a raid pays ${Core.DEFENCE_BOUNTY} gold.
      <b>Aid:</b> you send ${Core.AID_AMOUNT}, they receive ${Core.AID_RECEIVED}; you gain +${Core.AID_GOODWILL.morale} Morale and +${Core.AID_GOODWILL.economy} Economy, and they cannot raid you for ${Core.PACT_TURNS} turns.
      ${rivals.length + 1 >= Core.TREATY_MIN_WORLDS ? `<b>Trade treaty:</b> both crews have to agree. Each world gets ${Core.TREATY_INCOME.gold} gold and ${Core.TREATY_INCOME.ore} ore a turn for ${Core.TREATY_TURNS} turns, and neither can raid the other.` : ''}</p>`;
  }

  function cardsHtml(s, w) {
    const inv = s.me.inventory;
    if (!inv.length) return '<p class="note">No special cards. Harvesting has a 25% chance to find one.</p>';
    const voting = s.phase === 'vote';
    const blocked = !voting ? 'Cards can be played during the council vote.' : s.me.cardsLeft <= 0 ? 'No card plays left this turn.' : '';
    const rivals = s.match.worlds.filter(x => x.id !== w.id);
    const openOptions = w.poll ? w.poll.options.filter(o => !o.vetoed) : [];
    const allowance = `<p class="note">You can play ${count(s.me.cardAllowance, 'card')} per turn (smaller crews play more each, so every world plays about the same number). Left this turn: ${s.me.cardsLeft}.</p>`;
    return `${allowance}${blocked ? `<p class="note">${blocked}</p>` : ''}${inv.map(card => {
      let buttons = '';
      if (card.target === 'world') {
        buttons = rivals.map(r => `<button class="btn tiny" data-act="card" data-uid="${card.uid}" data-target="${r.id}" ${blocked ? 'disabled' : ''}>On ${esc(r.name)}</button>`).join('');
      } else if (card.target === 'option') {
        buttons = openOptions.map(o => `<button class="btn tiny" data-act="card" data-uid="${card.uid}" data-target="${o.index}" ${blocked || openOptions.length <= 2 ? 'disabled' : ''}>Strike ${o.index + 1}</button>`).join('');
      } else {
        buttons = `<button class="btn tiny" data-act="card" data-uid="${card.uid}" ${blocked ? 'disabled' : ''}>Play</button>`;
      }
      return `<div class="special ${card.type}">${Art.cardGlyph(card.type)}<div><b>${esc(card.name)}</b><p>${esc(card.text)}</p><div class="row">${buttons}</div></div></div>`;
    }).join('')}`;
  }

  function rankingHtml(s) {
    const worlds = s.match.worlds.slice().sort((a, b) => b.power - a.power);
    const top = Math.max(...worlds.map(x => x.power), 1);
    return `<h4>Worlds by power</h4>
      ${worlds.map((x, i) => `<div class="power-row" style="--h:${x.hue}"><span>${i + 1}. ${esc(x.name)}</span><div class="bar"><span style="width:${Math.round(100 * x.power / top)}%"></span></div><b>${x.power}</b></div>`).join('')}
      <h4>Pilots by EXP</h4>
      <table class="rank-table"><thead><tr><th>#</th><th>Pilot</th><th>Lv</th><th>EXP</th></tr></thead><tbody>
      ${s.match.players.map((p, i) => `<tr class="${p.id === s.me.id ? 'me' : ''}"><td>${i + 1}</td><td><span class="dot" style="--h:${hueOf(p.worldId)}"></span>${esc(p.name)}</td><td>${p.level}</td><td>${p.exp}</td></tr>`).join('')}
      </tbody></table>
      <p class="note">EXP: vote +5, station +3, approved build (proposer) +4, harvest +1 per 4 units, special card +3, approved aid (proposer) +5, signed treaty (proposer) +5, winning raid +20, repelling a raid +8, finishing +10, winning world +30.</p>`;
  }

  function logHtml(s) {
    return `<div class="log">${s.match.log.slice().reverse().map(e => `<p><span class="t">T${e.turn}</span>${esc(e.text)}</p>`).join('') || '<p class="note">Nothing yet.</p>'}</div>
      <div class="signals-inline">${signalsHtml(s)}</div>`;
  }

  // ── Ended ────────────────────────────────────────────────────────────────

  function renderEnded(s) {
    ensureScreen('ended', '<section id="end" class="end"></section>');
    const results = s.match.results;
    const winners = results.winners.map(id => worldName(id));
    const mineWon = results.winners.includes(s.me.worldId);
    const top = Math.max(...results.worlds.map(w => w.power), 1);
    const titles = Object.fromEntries(s.match.worlds.flatMap(w => w.members).map(m => [m.id, m.title]));
    setRegion('end', `
      <div class="end-hero ${mineWon ? 'won' : ''}">
        <span class="eyebrow">Match over · ${s.match.maxTurns} turns</span>
        <h1>${esc(winners.join(' & '))} ${winners.length > 1 ? 'share' : 'takes'} the sector</h1>
        <p class="lead">${mineWon ? 'Your world finished on top. Every pilot of the winning world earns +30 EXP.' : 'Your world did not finish first this time. Every pilot still earns +10 EXP for finishing.'}</p>
      </div>
      ${summaryHtml(s)}
      <div class="end-grid">
        <article class="panel">
          <h2>Worlds</h2>
          ${results.worlds.map((w, i) => `<div class="power-row" style="--h:${w.hue}"><span>${i + 1}. ${esc(w.name)}</span><div class="bar"><span style="width:${Math.round(100 * w.power / top)}%"></span></div><b>${w.power}</b></div>`).join('')}
        </article>
        <article class="panel">
          <h2>Pilot ranking</h2>
          <table class="rank-table"><thead><tr><th>#</th><th>Pilot</th><th>Lv</th><th>EXP</th><th>Votes</th><th>Harvested</th><th>Raids won</th></tr></thead><tbody>
          ${results.players.map((p, i) => `<tr class="${p.id === s.me.id ? 'me' : ''}"><td>${i + 1}</td><td><span class="dot" style="--h:${hueOf(p.worldId)}"></span>${esc(p.name)}${titleHtml(titles[p.id])}</td><td>${p.level}</td><td>${p.exp}</td><td>${p.record.votes}</td><td>${p.record.harvested}</td><td>${p.record.raidsWon}</td></tr>`).join('')}
          </tbody></table>
          <p class="note">${app.transport && app.transport.offline ? 'Saved to this device\'s practice ranking.' : (s.me.registered ? 'Your EXP was added to the all-time ranking.' : 'You played as a guest, so this match is not in the all-time ranking. Add a PIN next time to keep your EXP.')}</p>
        </article>
      </div>
      <div class="end-actions">
        ${s.me.isHost ? '<button class="btn primary" data-act="restart">Back to lobby with this crew</button>' : '<span class="note">The host can start another match.</span>'}
        <button class="btn ghost" data-act="leave">Leave</button>
      </div>`);
  }

  // Match summary: built by the rules (results.summary) from what was actually applied.
  function contributionText(m) {
    return `${count(m.votes, 'vote')} · ${count(m.plans, 'plan')} carried out · ${count(m.cards, 'card')} played · ${count(m.raids, 'raid')} joined`;
  }

  function raidText(r) {
    return `${worldName(r.attackerId)} raided ${worldName(r.defenderId)} (${r.attack} vs ${r.defence}) and took ${r.goldLoot} gold, ${r.oreLoot} ore.`;
  }

  function summaryHtml(s) {
    const sum = s.match.results.summary;
    if (!sum) return '';
    const tp = sum.turningPoints[s.me.worldId];
    const raid = sum.biggestRaid;
    const crew = sum.crews[s.me.worldId] || [];
    return `<article class="panel match-summary">
      <div class="summary-head"><h2>Match summary</h2><button class="btn small" data-act="copySummary">Copy summary</button></div>
      <div class="summary-grid">
        <section><span class="label">Turning point</span>
          ${tp ? `<p class="note">Turn ${tp.turn}</p><p><b>“${esc(tp.title)}”</b></p><p>“${esc(tp.choice)}”</p><div class="chips">${chips(tp.delta)}</div>`
            : '<p class="note">No council decision changed your world.</p>'}
        </section>
        <section><span class="label">Biggest raid</span>
          ${raid ? `<p class="note">Turn ${raid.turn}</p><p>${esc(raidText(raid))}</p>` : '<p class="note">No raid succeeded in this match.</p>'}
        </section>
        <section><span class="label">Your crew</span>
          <ul class="crew-list">${crew.map(m => `<li><b>${esc(m.name)}</b><span>${contributionText(m)}</span></li>`).join('')}</ul>
        </section>
      </div>
    </article>`;
  }

  // Plain text for group chats, in the language on screen.
  function summaryText(s) {
    const tr = text => (window.TheOvalI18n ? window.TheOvalI18n.t(text) : text);
    const results = s.match.results;
    const sum = results.summary;
    const myId = s.me.worldId;
    const rank = results.worlds.findIndex(w => w.id === myId) + 1;
    const lines = [
      `Fleet Council · ${tr(`Match over · ${s.match.maxTurns} turns`)}`,
      tr(`${results.winners.map(worldName).join(' & ')} ${results.winners.length > 1 ? 'share' : 'takes'} the sector`),
      `${worldName(myId)}: #${rank}/${results.worlds.length} · ${tr('Power')} ${results.worlds[rank - 1].power}`
    ];
    const tp = sum.turningPoints[myId];
    if (tp) lines.push(`${tr('Turning point')}: ${tr(`Turn ${tp.turn}`)} · “${tr(tp.title)}” → “${tr(tp.choice)}”`);
    if (sum.biggestRaid) lines.push(`${tr('Biggest raid')}: ${tr(raidText(sum.biggestRaid))}`);
    const crew = sum.crews[myId] || [];
    if (crew.length) lines.push(`${tr('Your crew')}: ` + crew.map(m => `${m.name} (${tr(contributionText(m))})`).join('; '));
    lines.push(ONLINE_URL + (LANG && '?' + LANG));
    return lines.join('\n');
  }

  // ── Timer ────────────────────────────────────────────────────────────────

  function updateTimer() {
    if (!app.snap || !app.snap.deadline) return;
    const left = Math.max(0, app.snap.deadline - (Date.now() + app.clockOffset));
    const sec = Math.ceil(left / 1000);
    document.querySelectorAll('#timer, .clock').forEach(el => {
      el.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      el.classList.toggle('urgent', sec <= 10);
    });
  }
  setInterval(updateTimer, 250);

  // ── Events ───────────────────────────────────────────────────────────────

  async function act(d) {
    switch (d.act) {
      case 'vote':
        app.justVoted = true;
        await send('vote', { option: Number(d.option) });
        break;
      case 'station': await send('station', { choice: d.choice }); break;
      case 'harvest': {
        const r = await send('harvest', { buildingId: d.id });
        if (r) toast(`+${r.amount} ${r.resource} · +${r.exp} EXP${r.card ? ` · Found a card: ${C.SPECIAL_CARDS[r.card.type].name}!` : ''}`, r.card ? 'good' : '');
        break;
      }
      case 'build': {
        const r = await send('build', { buildingId: d.id });
        if (r) toast(`Proposed ${C.BUILDINGS[d.id].name} Lv${r.target}. Your crew votes until the vote ends.`);
        break;
      }
      case 'planVote': await send('planVote', { kind: d.kind, yes: d.yes === '1' }); break;
      case 'cancelPlan': await send('cancelPlan', { kind: d.kind }); break;
      case 'ships':
        if (await send('proposeShips', { count: Number(d.count) }) !== null) toast(`Proposed ordering ${count(Number(d.count), 'ship')}. Your crew votes until the vote ends.`);
        break;
      case 'raid': await send('proposeRaid', { targetId: d.id }); break;
      case 'aid':
        if (await send('proposeAid', { targetId: d.id, resource: d.res }) !== null) toast(`Proposed sending ${Core.AID_AMOUNT} ${d.res} to ${worldName(d.id)}. Your crew votes until the vote ends.`);
        break;
      case 'treaty':
        if (await send('proposeTreaty', { targetId: d.id }) !== null) toast(`Proposed a trade treaty with ${worldName(d.id)}. Your crew votes until the vote ends.`);
        break;
      case 'card': {
        const r = await send('playCard', { uid: d.uid, target: d.target });
        if (r) toast(`${C.SPECIAL_CARDS[r.type].name} played.`, 'good');
        break;
      }
      case 'ready': await send('ready'); break;
      case 'skip': await send('skip'); break;
      case 'signal': await send('signal', { index: Number(d.i) }); break;
      case 'settings': await send('settings', { [d.key]: Number(d.value) }); break;
      case 'pickWorld': await send('pickWorld', { worldId: d.id }); break;
      case 'addBot': await send('addBot', { worldId: d.id }); break;
      case 'removeBot': await send('removeBot', { playerId: d.id }); break;
      case 'fillBots': await send('fillBots'); break;
      case 'start': await send('start'); break;
      case 'restart': await send('restart'); break;
      case 'tab':
        app.tab = d.tab;
        document.querySelector('.tab-body').scrollTop = 0; // another list starts at its top
        render();
        break;
      case 'copy':
        try {
          await navigator.clipboard.writeText(d.link);
          toast('Invite link copied.');
        } catch (error) {
          toast(d.link);
        }
        break;
      case 'copySummary': {
        const text = summaryText(app.snap);
        try {
          await navigator.clipboard.writeText(text);
          toast('Summary copied. Paste it into your group chat.');
        } catch (error) {
          toast(text);
        }
        break;
      }
      case 'leave': leaveToHome(); break;
      default: break;
    }
  }

  view.addEventListener('click', event => {
    const home = event.target.closest('[data-home]');
    if (home) {
      homeAction(home.dataset.home);
      return;
    }
    const button = event.target.closest('[data-act]');
    if (!button || button.disabled) return;
    app.waiting = ['vote', 'station', 'planVote', 'ready', 'skip'].includes(button.dataset.act); // the phase ends when all have done these
    act(button.dataset);
  });

  view.addEventListener('change', event => {
    if (event.target.id !== 'title') return;
    store.set('fc.title', event.target.value);
    document.getElementById('title-preview').innerHTML = titleHtml(event.target.value);
  });

  view.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    if (event.target.id === 'code') homeAction('join');
    else if (event.target.id === 'name' || event.target.id === 'pin') homeAction(document.getElementById('code').value.trim() ? 'join' : 'create');
  });

  // ── Boot ─────────────────────────────────────────────────────────────────

  async function boot() {
    const code = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
    const session = tabStore.get('fc.session', null);
    const name = store.get('fc.name', '');
    if (!code && session && session.practice) {
      tabStore.remove('fc.session'); // kept again when the page closes, so a match that cannot be read is tried only once
      try {
        enterRoom(new LocalTransport(name, session.practice));
        return;
      } catch (error) { /* saved by an older version of the game */ }
    }
    if (code && session && session.code === code && name) {
      try {
        enterRoom(await NetTransport.join(code, name, session.token));
        return;
      } catch (error) {
        tabStore.remove('fc.session');
      }
    }
    renderHome();
  }

  boot();
})();
