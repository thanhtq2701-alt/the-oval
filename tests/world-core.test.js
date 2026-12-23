const assert = require('assert');
const http = require('http');
const content = require('../data/world-content.js');
const core = require('../app/world-core.js');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { Room } = require('../app/world-room.js');
const { fileStorage, upstashStorage } = require('../server/storage.js');
const { createApp } = require('../server/server.js');

function tempStorage() {
  return fileStorage(fs.mkdtempSync(path.join(os.tmpdir(), 'fleet-council-test-')));
}

async function startApp(storage) {
  const app = createApp({ storage });
  const port = await app.start(0);
  const base = `http://127.0.0.1:${port}`;
  const post = (route, body, headers) => fetch(base + route, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: JSON.stringify(body) })
    .then(async r => Object.assign({ status: r.status }, await r.json()));
  return { app, base, post };
}

function firstSnapshot(base, code, token) {
  return new Promise((done, fail) => {
    const req = http.get(`${base}/api/events?code=${code}&token=${token}`, res => {
      let buffer = '';
      res.on('data', chunk => {
        buffer += chunk;
        const match = buffer.match(/data: (.*)\n\n/);
        if (match) {
          req.destroy();
          done(JSON.parse(match[1]));
        }
      });
    });
    req.on('error', fail);
  });
}

// The real Fleet Council page script in a stand-in page, talking to a real server. The tab already holds a seat,
// or none (null) on a first visit; hostname is where the page was opened, session what the tab kept from before a reload.
// Its event streams and timers are run by hand, so a test can end a stream the way a browser does.
function openPage(base, seat, query, hostname, session) {
  const elements = {};
  const document = {
    getElementById: id => elements[id] || (elements[id] = element(id)),
    querySelector: () => null,
    querySelectorAll: () => []
  };
  // An element keeps its HTML and knows the buttons written in it. As in a browser, new HTML throws the old buttons away.
  function element(id) {
    let html = '';
    let buttons = [];
    const el = {
      classList: { toggle() {} },
      addEventListener(type, run) { this[type] = run; },
      contains: node => node === el || (id === 'view' ? !!node : buttons.includes(node)),
      querySelectorAll: selector => (selector === 'button' ? buttons : []),
      focus() { document.activeElement = el; },
      getBoundingClientRect: () => ({ top: 0 }),
      get innerHTML() { return html; },
      set innerHTML(value) {
        if (el !== document.activeElement && el.contains(document.activeElement)) document.activeElement = null;
        html = value;
        buttons = [...value.matchAll(/<button([^>]*)>/g)].map(([, text]) => ({
          disabled: / disabled(?= |$)/.test(text),
          dataset: Object.fromEntries([...text.matchAll(/ data-([a-z]+)="([^"]*)"/g)].map(([, key, data]) => [key, data])),
          focus() { document.activeElement = this; }
        }));
      }
    };
    return el;
  }
  const storage = values => ({
    getItem: key => (key in values ? values[key] : null),
    setItem(key, value) { values[key] = value; },
    removeItem(key) { delete values[key]; }
  });
  const page = { elements, streams: [], timers: [], clocks: [], requests: [], fetched: [], tips: [], serverDown: false };
  page.session = session || (seat ? { 'fc.session': JSON.stringify({ code: seat.code, token: seat.token }) } : {});
  page.html = id => (elements[id || 'view'] || {}).innerHTML || '';
  page.show = snapshot => page.streams[page.streams.length - 1].onmessage({ data: JSON.stringify(snapshot) });
  page.focus = (id, act) => elements[id].querySelectorAll('button').find(button => button.dataset.act === act && !button.disabled).focus();
  page.focused = () => document.activeElement;
  page.endStream = () => {
    const stream = page.streams[page.streams.length - 1];
    stream.readyState = 2;
    stream.onerror();
  };
  page.runTimers = () => page.timers.splice(0).forEach(run => run());
  page.press = (act, kind, data) => elements.view.click({
    target: { closest: selector => (selector === `[data-${kind || 'act'}]` ? { dataset: Object.assign({ [kind || 'act']: act }, data) } : null) }
  });
  page.local = { 'fc.name': JSON.stringify('Ada') };
  const context = {
    FleetCouncilContent: content,
    FleetCouncilCore: core,
    FleetCouncilRoom: { Room },
    FleetCouncilArt: require('../app/world-art.js'),
    URLSearchParams,
    TheOvalI18n: { lang: /lang=(en|vi)|$/.exec(query || '')[1] || 'vi', t: text => text },
    TheOvalTips: { show(id) { page.tips.push(id); }, clear() { page.tips.push('close'); } },
    addEventListener(type, run) { page[type] = run; },
    scrollTo() {},
    document,
    location: { hostname, origin: base, pathname: '/world.html', search: seat ? '?room=' + seat.code + (query || '') : '' },
    history: {
      replaceState(state, title, address) {
        page.address = address;
        context.location.search = address.replace(/^[^?]*/, '');
      }
    },
    localStorage: storage(page.local),
    sessionStorage: storage(page.session),
    EventSource: class {
      static CLOSED = 2;
      constructor(url) {
        this.url = url;
        this.readyState = 1;
        page.streams.push(this);
      }
      close() { this.readyState = 2; }
    },
    fetch(route, options) {
      page.fetched.push(route);
      if (options.method === 'POST') page.requests.push(JSON.parse(options.body).type || route);
      return page.serverDown ? Promise.resolve(new Response('<h1>Bad gateway</h1>', { status: 502 })) : fetch(base + route, options);
    },
    setTimeout(run) { page.timers.push(run); },
    clearTimeout() {},
    setInterval(run) { page.clocks.push(run); },
    clearInterval() {}
  };
  context.window = context;
  document.getElementById('name').value = 'Ada';
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../app/world-client.js'), 'utf8'), context);
  return page;
}

async function until(what, check) {
  for (let i = 0; i < 200 && !check(); i++) await new Promise(done => setTimeout(done, 10));
  assert.ok(check(), what);
}

// Tests run one after another so the server tests never overlap.
let chain = Promise.resolve();
function test(name, run) {
  chain = chain.then(async () => {
    try {
      await run();
      console.log('PASS ' + name);
    } catch (error) {
      console.error('FAIL ' + name);
      console.error(error);
      process.exitCode = 1;
    }
  });
}

function twoWorldMatch(extraPlayers) {
  return core.createMatch({
    seed: 7,
    maxTurns: 10,
    worlds: content.WORLD_TEMPLATES.slice(0, 2),
    players: [
      { id: 'a1', name: 'A1', worldId: 'aurora' },
      { id: 'a2', name: 'A2', worldId: 'aurora' },
      { id: 'n1', name: 'N1', worldId: 'nova' }
    ].concat(extraPlayers || [])
  });
}

// Keeps the crew stations out of a test about something else: none of them does anything this turn.
function idleStations(match) {
  match.worldOrder.forEach(id => {
    Object.keys(content.STATIONS).forEach(s => { match.worlds[id].stations[s] = { by: null, text: 'idle' }; });
  });
}

test('every poll offers 3-4 balanced options with a real trade-off', function () {
  const ids = new Set();
  content.SITUATIONS.forEach(situation => {
    assert.ok(!ids.has(situation.id), 'duplicate id ' + situation.id);
    ids.add(situation.id);
    assert.ok(situation.options.length >= 3 && situation.options.length <= 4, situation.id);
    const values = situation.options.map(o => core.optionValue(o.effects));
    assert.ok(Math.max(...values) - Math.min(...values) <= 1, `${situation.id} options are not balanced: ${values}`);
    situation.options.forEach((option, i) => {
      const deltas = Object.values(option.effects);
      assert.ok(deltas.some(d => d > 0) && deltas.some(d => d < 0), `${situation.id} option ${i + 1} has no trade-off`);
      Object.entries(option.effects).forEach(([key, d]) => {
        if (core.STAT_KEYS.includes(key)) assert.ok(Math.abs(d) <= 10, `${situation.id} stat delta too large`);
      });
    });
  });
  assert.ok(content.SITUATIONS.length >= 20);
});

test('all worlds start equal at 50', function () {
  const match = twoWorldMatch();
  Object.values(match.worlds).forEach(world => {
    assert.deepEqual(world.stats, { morale: 50, economy: 50, energy: 50, security: 50 });
    assert.equal(world.gold, 50);
    assert.equal(world.ore, 50);
    assert.equal(world.ships, 3);
  });
  // Every world starts with as many cards as the largest crew (2), shared among its pilots.
  assert.equal(match.players.a1.inventory.length + match.players.a2.inventory.length, 2);
  assert.equal(match.players.n1.inventory.length, 2);
});

test('plurality vote wins and the report shows the change actually applied', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  const world = match.worlds.aurora;
  world.poll = { situationId: 'solar_flare', vetoed: [] };
  world.stats.security = 97; // option 1 gives +6 Security, which must clamp at 100
  core.castVote(match, 'a1', 0);
  core.castVote(match, 'a2', 0);
  const report = core.resolveTurn(match).worlds.aurora;
  assert.equal(report.chosenIndex, 0);
  assert.equal(report.pollDelta.security, 3);
  assert.equal(report.pollDelta.energy, -5);
});

test('no votes fall back to the first available option; locked options cannot be voted', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  const world = match.worlds.aurora;
  world.poll = { situationId: 'miners_strike', vetoed: [] };
  world.gold = 5; // "Raise their wages" costs 16 gold
  assert.throws(() => core.castVote(match, 'a1', 0), /Needs 16 gold/);
  const tally = core.tallyPoll(match, world);
  assert.equal(tally.option.index, 1);
});

test('veto strikes an option, clears its votes and keeps at least two options', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  const world = match.worlds.aurora;
  world.poll = { situationId: 'reactor_overload', vetoed: [] };
  match.players.a1.inventory = [{ uid: 'v1', type: 'veto' }, { uid: 'v2', type: 'veto' }];
  match.players.a2.inventory = [{ uid: 'v3', type: 'veto' }];
  core.castVote(match, 'a2', 2);
  core.playCard(match, 'a1', 'v1', 2);
  assert.equal(world.votes.a2, undefined);
  assert.throws(() => core.playCard(match, 'a1', 'v2', 1), /No special card plays left this turn/);
  core.playCard(match, 'a2', 'v3', 3);
  assert.equal(core.pollOptions(world).filter(o => !o.vetoed).length, 2);
});

test('buildings fill storage, harvesting moves it to the treasury and grants EXP', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  core.resolveTurn(match);
  const world = match.worlds.aurora;
  const stored = world.buildings.mine.storage;
  assert.ok(stored > 0);
  const goldBefore = world.gold;
  const expBefore = match.players.a1.exp;
  const result = core.harvest(match, 'a1', 'mine');
  assert.equal(result.amount, stored);
  assert.equal(world.gold, goldBefore + stored);
  assert.equal(world.buildings.mine.storage, 0);
  assert.ok(match.players.a1.exp > expBefore);
  assert.throws(() => core.harvest(match, 'a1', 'mine'), /Storage is empty/);
});

test('storage is capped at three turns of production', function () {
  const match = twoWorldMatch();
  for (let i = 0; i < 6; i++) {
    core.startTurn(match);
    core.resolveTurn(match);
  }
  const mine = match.worlds.aurora.buildings.mine;
  assert.equal(mine.storage, core.storageCap('mine', mine.level));
});

// One turn of the crew of two with a neutral poll and idle stations, so what changes comes from the rule under test.
function quietTurn(prepare) {
  const match = twoWorldMatch();
  core.startTurn(match);
  neutralPoll(match, 'aurora');
  idleStations(match);
  prepare(match.worlds.aurora, match);
  core.resolveTurn(match);
  return match.worlds.aurora;
}

test('output follows Economy, falls when Energy or Morale is low, and rises with Overclock or when behind', function () {
  // What a level 4 Gold Mine stores in one turn: 40 gold when nothing changes it.
  const output = (stats, prepare) => quietTurn((world, match) => {
    world.buildings.mine.level = 4;
    Object.assign(world.stats, stats);
    if (prepare) prepare(world, match);
  }).buildings.mine.storage;
  assert.deepEqual([0, 50, 100].map(economy => output({ economy })), [20, 40, 60]);
  assert.deepEqual([25, 24, 0].map(energy => output({ energy })), [40, 20, 0]);
  assert.equal(output({ morale: 10 }), 30);
  assert.equal(output({}, world => { world.underdog = true; }), 52);
  assert.equal(output({}, (world, match) => {
    match.players.a1.inventory = [{ uid: 'o', type: 'overclock' }];
    core.playCard(match, 'a1', 'o');
  }), 60);
});

test('every turn costs Energy and Morale; the Reactor and the Habitat Ring give some back', function () {
  const after = level => {
    const { stats } = quietTurn(world => { world.buildings.reactor.level = world.buildings.habitat.level = level; });
    return [stats.energy, stats.morale];
  };
  // Three ships: 3 Energy and 1 Morale of upkeep. The neutral poll takes 2 Morale.
  assert.deepEqual(after(0), [50 - 3, 50 - 1 - 2]);
  assert.deepEqual(after(2), [50 - 3 + 6, 50 - 1 - 2 + 4]);
});

// A poll option without gold or ore effects, so treasury checks only see construction and upkeep.
function neutralPoll(match, worldId) {
  match.worlds[worldId].poll = { situationId: 'alien_signal', vetoed: [] };
  core.membersOf(match, worldId).forEach(p => core.castVote(match, p.id, 1));
}

test('construction is a crew plan: nothing is spent until the vote ends and it is approved', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  neutralPoll(match, 'aurora');
  const world = match.worlds.aurora;
  assert.throws(() => core.proposeBuild(match, 'a1', 'mine'), /Needs Command Core Lv2/);
  core.proposeBuild(match, 'a1', 'shipyard');
  assert.equal(world.gold, 50);
  assert.throws(() => core.proposeBuild(match, 'a2', 'shield'), /One build per turn/);
  assert.throws(() => core.cancelBuild(match, 'a2'), /Only the proposer/);
  core.voteBuild(match, 'a2', true);
  const report = core.resolveTurn(match).worlds.aurora;
  assert.equal(world.buildings.shipyard.level, 1);
  assert.equal(world.gold, 50 - 15 - 2); // Shipyard 15 gold, then upkeep: 1 gold per 2 ships, rounded up
  assert.equal(world.ore, 50 - 15);
  assert.equal(core.fleetCap(world), 6);
  assert.equal(match.players.a1.record.builds, 1);
  assert.ok(report.notes.some(n => /Crew approved Shipyard Lv1 \(2 yes, 0 no\)/.test(n)));
});

test('a teammate can veto a build plan; in a crew of two silence does not block it; solo worlds decide alone', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  neutralPoll(match, 'aurora');
  core.proposeBuild(match, 'a1', 'shipyard');
  core.voteBuild(match, 'a2', false);
  core.proposeBuild(match, 'n1', 'shipyard');
  let report = core.resolveTurn(match);
  assert.equal(match.worlds.aurora.buildings.shipyard.level, 0);
  assert.equal(match.worlds.aurora.gold, 50 - 2);
  assert.ok(report.worlds.aurora.notes.some(n => /voted down \(1 yes, 1 no\)/.test(n)));
  assert.equal(match.worlds.nova.buildings.shipyard.level, 1);

  core.startTurn(match);
  neutralPoll(match, 'aurora');
  core.proposeBuild(match, 'a1', 'shipyard');
  report = core.resolveTurn(match);
  assert.equal(match.worlds.aurora.buildings.shipyard.level, 1);
});

test('a plan needs more yes than no, and yes from at least half the crew', function () {
  const passes = (crew, yes, no) => {
    const match = crewMatch([crew, 1]);
    core.startTurn(match);
    core.proposeBuild(match, 'w0p0', 'shipyard'); // the first yes
    for (let i = 1; i < yes + no; i++) core.voteBuild(match, 'w0p' + i, i < yes);
    return core.buildPasses(match, match.worlds.aurora);
  };
  // The rest of the crew stays silent: one yes is enough for one or two pilots, three or four need two.
  assert.deepEqual([1, 2, 3, 4].map(crew => passes(crew, 1, 0)), [true, true, false, false]);
  assert.deepEqual([3, 4].map(crew => passes(crew, 2, 0)), [true, true]);
  assert.deepEqual([passes(4, 2, 1), passes(4, 2, 2), passes(3, 1, 2)], [true, false, false]);
});

test('a raid needs crew support and a winning raid moves loot and protects the loser', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  assert.throws(() => core.proposeRaid(match, 'a1', 'nova'), /turn 2/);
  core.resolveTurn(match);
  core.startTurn(match);

  core.proposeRaid(match, 'a1', 'nova');
  core.voteRaid(match, 'a2', false);
  assert.equal(core.raidPasses(match, match.worlds.aurora), false);
  core.voteRaid(match, 'a2', true);
  assert.equal(core.raidPasses(match, match.worlds.aurora), true);

  const attacker = match.worlds.aurora;
  const defender = match.worlds.nova;
  attacker.ships = 6;
  attacker.buildings.shipyard.level = 1;
  defender.ships = 1;
  const report = core.resolveTurn(match);
  const battle = report.worlds.aurora.battles[0];
  assert.equal(battle.winner, 'aurora');
  assert.ok(battle.goldLoot > 0);
  assert.equal(defender.protectedUntilTurn, match.turn);
  assert.ok(match.players.a1.record.raidsWon === 1 && match.players.a2.record.raidsWon === 1);
  core.startTurn(match);
  assert.match(core.raidLockReason(match, attacker, defender), /protection/);
});

test('ship orders are crew plans: 1-3 ships, paid only when approved, limited by treasury', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  neutralPoll(match, 'aurora');
  const world = match.worlds.aurora;
  assert.throws(() => core.proposeShips(match, 'a1', 1), /Build a Shipyard first/);
  world.buildings.shipyard.level = 1;
  assert.throws(() => core.proposeShips(match, 'a1', 4), /Order 1 to 3 ships/);
  core.proposeShips(match, 'a1', 2);
  assert.equal(world.gold, 50);
  assert.throws(() => core.proposeShips(match, 'a2', 1), /One ship order per turn/);
  core.votePlan(match, 'a2', 'ships', true);
  let report = core.resolveTurn(match).worlds.aurora;
  assert.equal(world.ships, 5);
  assert.equal(world.gold, 50 - 16 - 3); // two ships at 8 gold, then upkeep for five ships
  assert.equal(world.ore, 50 - 16);
  assert.ok(report.notes.some(n => /Crew approved 2 ships \(2 yes, 0 no\): 2 launched/.test(n)));

  // Approved, but the treasury now only pays for one.
  core.startTurn(match);
  neutralPoll(match, 'aurora');
  core.proposeShips(match, 'a1', 1);
  world.shipPlan.count = 3;
  world.gold = 10;
  report = core.resolveTurn(match).worlds.aurora;
  assert.equal(world.ships, 6);
  assert.ok(report.notes.some(n => /1 launched.*Only 1 could be paid for/.test(n)));
});

test('aid is a crew plan: a teammate can block it, an approved shipment moves 20 units', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  idleStations(match);
  neutralPoll(match, 'aurora');
  neutralPoll(match, 'nova');
  assert.throws(() => core.proposeAid(match, 'a1', 'aurora', 'ore'), /Choose another world/);
  core.proposeAid(match, 'a1', 'nova', 'ore');
  assert.throws(() => core.proposeAid(match, 'a2', 'nova', 'gold'), /One aid shipment per turn/);
  core.votePlan(match, 'a2', 'aid', false);
  let reports = core.resolveTurn(match).worlds;
  assert.equal(match.worlds.aurora.ore, 50);
  assert.equal(match.worlds.nova.ore, 50);
  assert.ok(reports.aurora.notes.some(n => /voted down \(1 yes, 1 no\)/.test(n)));

  core.startTurn(match);
  idleStations(match);
  neutralPoll(match, 'aurora');
  neutralPoll(match, 'nova');
  const expBefore = match.players.a1.exp;
  core.proposeAid(match, 'a1', 'nova', 'ore');
  assert.throws(() => core.cancelPlan(match, 'a2', 'aid'), /Only the proposer/);
  reports = core.resolveTurn(match).worlds;
  assert.equal(match.worlds.aurora.ore, 30); // sent 20
  assert.equal(match.worlds.nova.ore, 80);   // received 30
  assert.ok(reports.nova.notes.some(n => n.includes('Aurora Prime sent you aid: +30 ore')));
  assert.equal(match.worlds.aurora.stats.morale, 50 - 2 - 2 + 4 - 1 - 1); // two neutral polls, goodwill, morale drift
  // It arrived on turn 2: no raid back on turns 3 and 4.
  const pact = [3, 4, 5].map(turn => /peace pact/.test(core.raidLockReason(Object.assign(match, { turn }), match.worlds.nova, match.worlds.aurora)));
  assert.deepEqual(pact, [true, true, false]);
  assert.equal(match.players.a1.exp - expBefore, core.EXP.aid + core.EXP.vote);
});

test('a trade treaty needs both crews, pays both worlds for three turns and stops raids between them', function () {
  const match = crewMatch([2, 1, 1]);
  const [a, b, c] = match.worldOrder.map(id => match.worlds[id]);
  const next = () => { core.startTurn(match); idleStations(match); match.worldOrder.forEach(id => neutralPoll(match, id)); };
  next();
  core.proposeTreaty(match, 'w0p0', b.id);
  assert.throws(() => core.proposeTreaty(match, 'w0p1', c.id), /One treaty offer per turn/);
  let reports = core.resolveTurn(match).worlds;
  assert.ok(reports[b.id].notes.some(n => /offers you a trade treaty/.test(n)));
  assert.equal(a.treaty, null);

  // The other crew answers the next turn; nobody can cancel an offer that came from outside.
  next();
  assert.equal(b.treatyPlan.answer, true);
  assert.throws(() => core.proposeTreaty(match, 'w1p0', c.id), /Answer the offer/);
  assert.throws(() => core.cancelPlan(match, 'w1p0', 'treaty'), /Only the proposer/);
  const expBefore = match.players.w0p0.exp;
  core.votePlan(match, 'w1p0', 'treaty', true);
  reports = core.resolveTurn(match).worlds;
  assert.deepEqual([a.treaty.withId, b.treaty.withId, a.treaty.untilTurn], [b.id, a.id, 5]);
  assert.equal(match.players.w0p0.exp - expBefore, core.EXP.treaty + core.EXP.vote);
  assert.ok(!reports[a.id].notes.some(n => /: \+5 gold, \+5 ore/.test(n)), 'paid from the turn after signing');

  // Turns 3 to 5: both are paid, and neither can raid the other. Others still can.
  for (let turn = 3; turn <= 5; turn++) {
    next();
    assert.match(core.raidLockReason(match, a, b), /^Trade treaty with/);
    assert.match(core.raidLockReason(match, b, a), /^Trade treaty with/);
    assert.equal(core.raidLockReason(match, c, a), null);
    assert.match(core.treatyLockReason(match, c, a), /already has a trade treaty/);
    reports = core.resolveTurn(match).worlds;
    [a, b].forEach(w => assert.ok(reports[w.id].notes.some(n => /^Trade treaty with .*: \+5 gold, \+5 ore\.$/.test(n))));
    assert.ok(!reports[c.id].notes.some(n => /Trade treaty/.test(n)));
  }
  next();
  assert.equal(core.activeTreaty(match, a), null);
  assert.equal(core.raidLockReason(match, a, b), null);
});

test('a treaty falls through after a battle or another signature, silence declines it, and two worlds cannot sign one', function () {
  const start = () => { const match = crewMatch([1, 1, 1]); core.startTurn(match); return match; };
  const offer = (match, from, to) => core.proposeTreaty(match, `w${from}p0`, match.worldOrder[to]);
  const turn = match => { const r = core.resolveTurn(match).worlds; core.startTurn(match); return match.worldOrder.map(id => r[id].notes.join(' ')); };

  let match = start();
  offer(match, 0, 1);
  turn(match);
  let notes = turn(match); // nobody answered
  assert.match(notes[0], /turned down your trade treaty/);
  assert.equal(match.worlds[match.worldOrder[0]].treaty, null);

  match = start();
  offer(match, 0, 1);
  turn(match);
  core.votePlan(match, 'w1p0', 'treaty', true);
  core.proposeRaid(match, 'w0p0', match.worldOrder[1]);
  notes = turn(match);
  assert.match(notes[1], /your worlds fought this turn/);
  assert.equal(match.worlds[match.worldOrder[1]].treaty, null);

  // Offers to each other in the same turn sign at once; a third world asking one of them is too late.
  match = start();
  offer(match, 0, 1);
  offer(match, 1, 0);
  turn(match);
  const [a, b, c] = match.worldOrder.map(id => match.worlds[id]);
  assert.deepEqual([a.treaty.withId, b.treaty.withId, a.treaty.fromTurn], [b.id, a.id, 2]);
  assert.throws(() => offer(match, 2, 0), /already has a trade treaty/);
  assert.equal(c.treaty, null);

  match.turn = match.maxTurns - 1;
  a.treaty = b.treaty = null;
  assert.match(core.treatyLockReason(match, a, b), /Too late/);
  const duel = twoWorldMatch();
  core.startTurn(duel);
  assert.throws(() => core.proposeTreaty(duel, 'a1', 'nova'), /need at least 3 worlds/);
});

test('an upgrade is worth what it cost, so it does not lower Power, and buildings stop at level 4', function () {
  Object.keys(content.BUILDINGS).forEach(id => {
    for (let level = 1; level <= content.BUILDINGS[id].maxLevel; level++) {
      const cost = core.buildCost(id, level);
      const gain = core.buildingPower(id, level) - core.buildingPower(id, level - 1);
      assert.ok(Math.abs(gain - (cost.gold + cost.ore) / 2) <= 1, id + ' Lv' + level);
    }
  });
  const match = twoWorldMatch();
  const world = match.worlds.aurora;
  world.gold = world.ore = 500;
  const target = id => core.buildOptions(world).find(o => o.id === id);
  world.buildings.core.level = 3;
  world.buildings.mine.level = 3;
  assert.equal(target('mine').lockReason, 'Needs Command Core Lv4');
  assert.deepEqual([target('core').target, target('core').cost, target('core').lockReason], [4, { gold: 100, ore: 100 }, null]);
  world.buildings.core.level = 4;
  assert.equal(target('core').lockReason, 'Max level');
  assert.equal(target('mine').lockReason, null);
});

function crewMatch(sizes) {
  const players = [];
  sizes.forEach((size, w) => {
    for (let i = 0; i < size; i++) players.push({ id: `w${w}p${i}`, name: `W${w}P${i}`, worldId: content.WORLD_TEMPLATES[w].id });
  });
  return core.createMatch({ seed: 11, maxTurns: 10, worlds: content.WORLD_TEMPLATES.slice(0, sizes.length), players });
}

test('a veto never leaves a poll where no option can be voted', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  const world = match.worlds.aurora;
  world.poll = { situationId: 'pirate_toll', vetoed: [] }; // pay 12 gold / lose a ship / pay 6 gold
  world.gold = 7;
  world.ships = 1;
  assert.deepEqual(core.pollOptions(world).filter(o => !o.lockReason).map(o => o.index), [2]);
  match.players.a1.inventory = [{ uid: 'v', type: 'veto' }];
  core.playCard(match, 'a1', 'v', 2); // strikes the only affordable option
  const open = core.pollOptions(world).filter(o => !o.vetoed);
  assert.equal(open.length, 2);
  assert.ok(open.every(o => !o.lockReason), 'remaining options must be votable');
  core.castVote(match, 'a2', 0);
});

test('about a third of polls are crises, and smaller crews get a small production bonus', function () {
  const match = crewMatch([1, 4]);
  let crises = 0;
  let polls = 0;
  for (let t = 0; t < 200; t++) {
    core.startTurn(match);
    match.worldOrder.forEach(id => {
      polls++;
      if (content.SITUATIONS.find(s => s.id === match.worlds[id].poll.situationId).crisis) crises++;
    });
  }
  assert.ok(crises / polls > 0.28 && crises / polls < 0.42, 'crisis share ' + crises / polls);
  assert.equal(match.worlds.aurora.crewGap, 3);
  assert.equal(match.worlds.nova.crewGap, 0);
  // Same economy, same level 4 mine: the solo world's produces 6% more (2% per missing pilot).
  idleStations(match);
  match.worlds.aurora.buildings.mine.level = match.worlds.nova.buildings.mine.level = 4;
  match.worlds.aurora.buildings.mine.storage = 0;
  match.worlds.nova.buildings.mine.storage = 0;
  match.worlds.aurora.stats.economy = match.worlds.nova.stats.economy = 50;
  match.worlds.aurora.underdog = match.worlds.nova.underdog = false;
  match.worlds.aurora.poll = match.worlds.nova.poll = { situationId: 'alien_signal', vetoed: [] };
  match.worlds.aurora.votes = { w0p0: 1 };
  match.worlds.nova.votes = { w1p0: 1, w1p1: 1, w1p2: 1, w1p3: 1 };
  core.resolveTurn(match);
  assert.equal(match.worlds.nova.buildings.mine.storage, 40);
  assert.equal(match.worlds.aurora.buildings.mine.storage, Math.round(40 * 1.06));
});

test('an exact tie averages the tied options; a clear majority decides alone', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  match.worlds.aurora.poll = { situationId: 'solar_flare', vetoed: [] };
  core.castVote(match, 'a1', 0); // security +6, energy -5, economy +2
  core.castVote(match, 'a2', 1); // energy +9, security -4, morale -2
  const report = core.resolveTurn(match).worlds.aurora;
  assert.deepEqual(report.chosenIndices, [0, 1]);
  assert.deepEqual(report.pollDelta, { security: 1, energy: 2, economy: 1, morale: -1 });
  assert.match(report.reason, /average/);

  const big = crewMatch([4, 1]);
  core.startTurn(big);
  big.worlds.aurora.poll = { situationId: 'solar_flare', vetoed: [] };
  ['w0p0', 'w0p1', 'w0p2'].forEach(id => core.castVote(big, id, 0));
  core.castVote(big, 'w0p3', 1);
  const majority = core.resolveTurn(big).worlds.aurora;
  assert.deepEqual(majority.chosenIndices, [0]);
  assert.deepEqual(majority.pollDelta, { security: 6, energy: -5, economy: 2 });
});

test('a solo pilot against a crew of four holds and plays as many cards as the whole crew', function () {
  const match = crewMatch([1, 4]);
  core.startTurn(match);
  assert.equal(match.players.w0p0.inventory.length, 4);
  ['w1p0', 'w1p1', 'w1p2', 'w1p3'].forEach(id => assert.equal(match.players[id].inventory.length, 1));
  assert.equal(core.cardAllowance(match, 'aurora'), 4);
  assert.equal(core.cardAllowance(match, 'nova'), 1);
  const solo = match.players.w0p0;
  solo.inventory = [1, 2, 3, 4, 5].map(i => ({ uid: 'r' + i, type: 'rally' }));
  for (let i = 1; i <= 4; i++) core.playCard(match, 'w0p0', 'r' + i);
  assert.equal(core.cardsLeft(match, solo), 0);
  assert.throws(() => core.playCard(match, 'w0p0', 'r5'), /No special card plays left/);
});

test('one harvest in four finds a card; a pilot holds five at most, and twenty when alone against four', function () {
  const match = crewMatch([1, 4]);
  core.startTurn(match);
  const harvest = (id, world) => {
    match.worlds[world].buildings.mine.storage = 10;
    return core.harvest(match, id, 'mine').card;
  };
  let found = 0;
  for (let i = 0; i < 4000; i++) {
    match.players.w0p0.inventory = [];
    if (harvest('w0p0', 'aurora')) found++;
  }
  assert.ok(found > 900 && found < 1100, found + ' cards in 4000 harvests');
  for (let i = 0; i < 400; i++) {
    harvest('w0p0', 'aurora');
    harvest('w1p0', 'nova');
  }
  assert.deepEqual(['w0p0', 'w1p0'].map(id => match.players[id].inventory.length), [20, 5]);
});

test('raids pay big spoils, give the loser revenge and the underdog bonus, and repelling pays a bounty', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  core.resolveTurn(match);
  core.startTurn(match);
  neutralPoll(match, 'aurora');
  neutralPoll(match, 'nova');
  const attacker = match.worlds.aurora;
  const defender = match.worlds.nova;
  attacker.ships = 6;
  attacker.buildings.shipyard.level = 1;
  defender.ships = 1;
  defender.gold = 40;
  defender.ore = 50;
  defender.buildings.mine.storage = 10;
  defender.buildings.refinery.storage = 8;
  core.proposeRaid(match, 'a1', 'nova');
  const battle = core.resolveTurn(match).worlds.aurora.battles[0];
  assert.equal(battle.winner, 'aurora');
  assert.equal(battle.goldLoot, 20 + 5 + core.RAID_SPOILS.gold); // half the gold, half the gold storage, spoils
  assert.equal(battle.oreLoot, 20 + 4 + core.RAID_SPOILS.ore);   // 40% of the ore, half the ore storage, spoils
  assert.deepEqual(defender.revenge, { targetId: 'aurora', untilTurn: 4 });

  core.startTurn(match);
  assert.equal(defender.underdog, true);
  assert.equal(attacker.underdog, false);
  // The estimate counts the Energy the raid will spend, exactly like the battle.
  defender.ships = 3; // the raid took its only ship
  const plain = 3 * 10 * (0.75 + (defender.stats.energy - core.RAID_ENERGY_COST) / 200) * 1.1; // its Navigator steers for the attack
  assert.equal(core.raidOdds(match, defender, attacker).attack, Math.round(plain * 1.3));
  const shown = core.raidOdds(match, defender, attacker);
  defender.stats.energy -= core.RAID_ENERGY_COST;
  assert.deepEqual(core.raidOdds(match, defender, attacker, true), shown);
  defender.stats.energy += core.RAID_ENERGY_COST;

  // A weak raid is repelled: the defender salvages a bounty.
  const second = twoWorldMatch();
  core.startTurn(second);
  core.resolveTurn(second);
  core.startTurn(second);
  neutralPoll(second, 'aurora');
  neutralPoll(second, 'nova');
  second.worlds.aurora.ships = 2;
  second.worlds.nova.ships = 6;
  second.worlds.nova.buildings.shipyard.level = 1;
  second.worlds.nova.buildings.shield.level = 2;
  const goldBefore = second.worlds.nova.gold;
  core.proposeRaid(second, 'a1', 'nova');
  const repelled = core.resolveTurn(second).worlds.nova.battles[0];
  assert.equal(repelled.winner, 'nova');
  assert.equal(repelled.bounty, core.DEFENCE_BOUNTY);
  assert.ok(second.worlds.nova.gold > goldBefore);
});

test('a won raid moves the loot from one world to the other and costs Energy; a repelled one costs 35% of the ships', function () {
  const raid = (attackerShips, defenderShips) => {
    const match = twoWorldMatch();
    match.turn = 2; // raids open
    core.startTurn(match);
    neutralPoll(match, 'aurora');
    neutralPoll(match, 'nova');
    idleStations(match);
    const { aurora, nova } = match.worlds;
    aurora.buildings.shipyard.level = nova.buildings.shipyard.level = 1;
    nova.buildings.shield.level = 2;
    aurora.ships = attackerShips;
    Object.assign(nova, { ships: defenderShips, gold: 40, ore: 50 });
    nova.buildings.mine.storage = 20;
    core.proposeRaid(match, 'a1', 'nova');
    const { winner } = core.resolveTurn(match).worlds.aurora.battles[0];
    return { winner, aurora, nova, exp: ['a1', 'n1'].map(id => match.players[id].exp) };
  };
  const won = raid(6, 1);
  assert.equal(won.winner, 'aurora');
  // Half the gold, 40% of the ore and half of what the mine stored are gone; the mine then adds this turn's 10.
  assert.deepEqual([won.nova.gold, won.nova.ore, won.nova.buildings.mine.storage, won.nova.ships], [20, 30, 10 + 10, 0]);
  // The raiders bring all of it home with 30 gold and 30 ore of spoils, then pay 3 gold for the five ships they have left.
  assert.deepEqual([won.aurora.gold, won.aurora.ore], [50 + 20 + 10 + 30 - 3, 50 + 20 + 30]);
  assert.equal(won.aurora.stats.energy, 50 - 10); // the raid; the Reactor makes up for the upkeep
  assert.deepEqual(won.exp, [5 + 20, 5]); // a vote, and the raid
  assert.equal(won.aurora.stats.morale - won.nova.stats.morale, 5); // the raided world loses heart
  assert.equal(raid(12, 4).nova.ships, 3); // a quarter of the defending ships

  const repelled = raid(6, 6);
  assert.equal(repelled.winner, 'nova');
  assert.equal(repelled.aurora.ships, 3); // 35% of six ships are lost, rounded up
  assert.equal(raid(5, 6).aurora.ships, 3); // two of five
  assert.equal(repelled.nova.ships, 5); // the defender loses one
  assert.equal(repelled.nova.stats.security - repelled.aurora.stats.security, 3);
  assert.deepEqual(repelled.exp, [5, 5 + 8]);
});

test('luck moves each side of a battle by up to 15% around the estimate', function () {
  const swings = [];
  for (let seed = 1; seed <= 300; seed++) {
    const match = twoWorldMatch();
    match.turn = 2;
    core.startTurn(match);
    neutralPoll(match, 'aurora');
    neutralPoll(match, 'nova');
    idleStations(match);
    match.worlds.aurora.ships = match.worlds.nova.ships = 100; // big numbers, so that rounding does not count
    core.proposeRaid(match, 'a1', 'nova');
    match.rngState = seed * 7919;
    // The poll moves the stats the strengths depend on, so each side is compared with its own average.
    const { attack, defence } = core.resolveTurn(match).worlds.aurora.battles[0];
    swings.push([attack, defence]);
  }
  [0, 1].forEach(side => {
    const values = swings.map(s => s[side]);
    const lowest = Math.min(...values);
    const highest = Math.max(...values);
    assert.ok(Math.abs(highest / lowest - 1.15 / 0.85) < 0.03, `${lowest} to ${highest}`);
  });
});

test('the Navigator, the Shield Array, the Shield Matrix card and being behind strengthen the defence', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  const { aurora, nova } = match.worlds;
  const defence = () => core.raidOdds(match, aurora, nova).defence;
  nova.flags.course = 'attack'; // its Navigator does not help the defence
  assert.equal(defence(), 40); // 10 for each of the three ships, and 10
  nova.flags.course = 'defence';
  assert.equal(defence(), 44); // 10% more
  nova.flags.course = 'attack';
  nova.buildings.shield.level = 2;
  assert.equal(defence(), 30 * 1.4 + 10);
  nova.buildings.shield.level = 0;
  nova.underdog = true;
  assert.equal(defence(), 40 * 1.25);
  nova.underdog = false;
  match.players.n1.inventory = [{ uid: 'm', type: 'shield_matrix' }];
  core.playCard(match, 'n1', 'm');
  assert.equal(defence(), 40 * 2);
  core.startTurn(match); // the card and the course are for one turn only
  assert.equal(defence(), 44); // no course yet: counted as defence
});

test('Trade Convoy, Rally, Recruit Crew and Sabotage do what their cards say, once', function () {
  const play = (type, shipyard, target) => {
    const match = twoWorldMatch();
    core.startTurn(match);
    const { aurora, nova } = match.worlds;
    aurora.buildings.shipyard.level = shipyard;
    nova.buildings.mine.storage = 20;
    match.players.a1.inventory = [{ uid: 'c', type }];
    core.playCard(match, 'a1', 'c', target);
    assert.deepEqual(match.players.a1.inventory, []);
    return { gold: aurora.gold, ore: aurora.ore, morale: aurora.stats.morale, ships: aurora.ships, stored: nova.buildings.mine.storage, energy: nova.stats.energy };
  };
  const before = { gold: 50, ore: 50, morale: 50, ships: 3, stored: 20, energy: 50 };
  assert.deepEqual(play('convoy', 0), Object.assign({}, before, { gold: 65, ore: 60 }));
  assert.deepEqual(play('rally', 0), Object.assign({}, before, { morale: 56 }));
  assert.deepEqual(play('sabotage', 0, 'nova'), Object.assign({}, before, { stored: 10, energy: 46 }));
  assert.deepEqual(play('recruit', 1), Object.assign({}, before, { ships: 4 }));
  assert.throws(() => play('recruit', 0), /Fleet is at its cap/);
});

test('a crew cannot plan what its world cannot pay for', function () {
  const match = twoWorldMatch();
  match.turn = 2; // raids open
  core.startTurn(match);
  const { aurora } = match.worlds;
  aurora.buildings.shipyard.level = 1;
  Object.assign(aurora, { gold: 7, ore: 7 });
  assert.throws(() => core.proposeBuild(match, 'a1', 'shield'), /Not enough resources/);
  assert.throws(() => core.proposeShips(match, 'a1', 1), /Not enough resources/);
  assert.throws(() => core.proposeAid(match, 'a1', 'nova', 'gold'), /Needs 20 gold/);
  aurora.stats.energy = 9;
  assert.throws(() => core.proposeRaid(match, 'a1', 'nova'), /Needs 10 Energy/);
  aurora.ships = 1;
  assert.throws(() => core.proposeRaid(match, 'a1', 'nova'), /Needs at least 2 ships/);
});

test('the world with the most Power wins the match; equal Power shares the win', function () {
  const finish = (auroraGold, novaGold) => {
    const match = twoWorldMatch();
    match.maxTurns = 1;
    core.startTurn(match);
    neutralPoll(match, 'aurora');
    neutralPoll(match, 'nova');
    idleStations(match);
    match.worlds.aurora.gold = auroraGold;
    match.worlds.nova.gold = novaGold;
    core.resolveTurn(match);
    return { winners: match.results.winners, exp: ['a1', 'n1'].map(id => match.players[id].exp) };
  };
  // Every pilot voted (5 EXP) and finished (10); a win gives 30 more.
  assert.deepEqual(finish(90, 50), { winners: ['aurora'], exp: [45, 15] });
  assert.deepEqual(finish(50, 90), { winners: ['nova'], exp: [15, 45] });
  assert.deepEqual(finish(50, 50), { winners: ['aurora', 'nova'], exp: [45, 45] });
});

test('the match summary comes from the changes actually applied: turning point, biggest raid, crew records', function () {
  const match = twoWorldMatch();
  match.maxTurns = 3;
  const reports = [];
  core.startTurn(match);
  reports.push(core.resolveTurn(match));

  // Turn 2: both crews vote, Aurora raids Nova with both pilots, Nova's pilot sends aid.
  core.startTurn(match);
  neutralPoll(match, 'aurora');
  neutralPoll(match, 'nova');
  Object.assign(match.worlds.aurora, { ships: 6 });
  match.worlds.aurora.buildings.shipyard.level = 1;
  Object.assign(match.worlds.nova, { ships: 1, gold: 60 });
  core.proposeRaid(match, 'a1', 'nova');
  core.votePlan(match, 'a2', 'raid', true);
  core.proposeAid(match, 'n1', 'aurora', 'gold');
  reports.push(core.resolveTurn(match));

  core.startTurn(match);
  reports.push(core.resolveTurn(match));
  assert.equal(match.finished, true);
  const summary = match.results.summary;

  // Turning point: the poll whose applied change was largest (earliest on a tie), with that applied change.
  ['aurora', 'nova'].forEach(id => {
    let best = null;
    reports.forEach((report, i) => {
      const r = report.worlds[id];
      const size = core.effectSize(r.pollDelta);
      if (size > 0 && (!best || size > best.size)) best = { turn: i + 1, title: r.situationTitle, choice: r.chosenText, delta: r.pollDelta, size };
    });
    assert.deepEqual(summary.turningPoints[id], best);
  });

  // Biggest raid: the loot the attacker actually received.
  const battle = reports[1].worlds.aurora.battles[0];
  assert.equal(battle.winner, 'aurora');
  assert.deepEqual(summary.biggestRaid, {
    turn: 2, attackerId: 'aurora', defenderId: 'nova', attack: battle.attack, defence: battle.defence,
    revenge: false, goldLoot: battle.goldLoot, oreLoot: battle.oreLoot
  });

  // Crew records: votes cast, plans carried out (the raid, the aid), raids joined.
  const crew = id => summary.crews[id].map(m => [m.name, m.votes, m.plans, m.cards, m.raids]);
  assert.deepEqual(crew('aurora'), [['A1', 1, 1, 0, 1], ['A2', 1, 0, 0, 1]]);
  assert.deepEqual(crew('nova'), [['N1', 1, 1, 0, 0]]);

  // A repelled raid is not a "biggest raid".
  const quiet = twoWorldMatch();
  quiet.maxTurns = 2;
  core.startTurn(quiet);
  core.resolveTurn(quiet);
  core.startTurn(quiet);
  Object.assign(quiet.worlds.aurora, { ships: 2 });
  Object.assign(quiet.worlds.nova, { ships: 6 });
  quiet.worlds.nova.buildings.shipyard.level = 1;
  quiet.worlds.nova.buildings.shield.level = 2;
  core.proposeRaid(quiet, 'a1', 'nova');
  assert.equal(core.resolveTurn(quiet).worlds.nova.battles[0].winner, 'nova');
  assert.equal(quiet.results.summary.biggestRaid, null);
  assert.equal(quiet.results.summary.crews.aurora[0].raids, 1);
});

test('every pilot holds a different station, and the next match deals other ones', function () {
  const ids = Object.keys(content.STATIONS);
  const stationsOf = (match, world) => core.membersOf(match, world).map(p => p.station);
  const match = crewMatch([4, 1]);
  assert.deepEqual(stationsOf(match, 'aurora').slice().sort(), ids.slice().sort());
  assert.equal(stationsOf(match, 'nova').length, 1);
  const solo = [1, 2, 3, 4].map(seed => stationsOf(core.createMatch({ seed, worlds: content.WORLD_TEMPLATES.slice(0, 1), players: [{ id: 'a', name: 'A', worldId: 'aurora' }] }), 'aurora')[0]);
  assert.equal(new Set(solo).size, 4);
});

test('a station acts once per turn, with the effect it names', function () {
  const setup = station => {
    const match = twoWorldMatch();
    core.startTurn(match);
    idleStations(match);
    match.players.a1.station = station;
    delete match.worlds.aurora.stations[station];
    neutralPoll(match, 'aurora');
    neutralPoll(match, 'nova');
    return { match, world: match.worlds.aurora };
  };

  const eng = setup('engineer');
  core.useStation(eng.match, 'a1', 'mine');
  assert.throws(() => core.useStation(eng.match, 'a1', 'refinery'), /already acted/);
  assert.equal(eng.match.players.a1.exp, core.EXP.station);
  core.resolveTurn(eng.match);
  assert.ok(eng.world.buildings.mine.storage >= eng.world.buildings.refinery.storage * 1.4);

  const trade = setup('quartermaster');
  trade.world.ore = 5;
  assert.throws(() => core.useStation(trade.match, 'a1', 'ore'), /Needs 10 ore/);
  core.useStation(trade.match, 'a1', 'gold');
  assert.deepEqual([trade.world.gold, trade.world.ore], [40, 15]);

  const nav = setup('navigator');
  const odds = () => core.raidOdds(nav.match, nav.world, nav.match.worlds.nova).attack;
  const usual = odds(); // the autopilot would set an attack course for a raid, so the estimate already counts it
  core.useStation(nav.match, 'a1', 'defence');
  assert.ok(odds() < usual);

  const envoy = setup('envoy');
  envoy.world.stats.security = 99;
  core.useStation(envoy.match, 'a1', 'security');
  assert.equal(envoy.world.stats.security, 100);
  assert.equal(envoy.world.stations.envoy.text, '+1 Security'); // what was applied, not the +2 on the card
  assert.throws(() => core.useStation(setup('envoy').match, 'a1', 'mine'), /Unknown choice/);
});

test('stations nobody used run on autopilot, and never spend what an approved plan needs', function () {
  const match = twoWorldMatch();
  core.startTurn(match);
  neutralPoll(match, 'aurora');
  neutralPoll(match, 'nova');
  const world = match.worlds.aurora;
  Object.assign(world, { gold: 45, ore: 20 });
  world.stats.security = 20;
  core.proposeBuild(match, 'a1', 'shield'); // 15 gold, 20 ore
  core.voteBuild(match, 'a2', true);
  const report = core.resolveTurn(match).worlds.aurora;
  assert.equal(world.buildings.shield.level, 1);
  const did = Object.fromEntries(report.stations.map(s => [s.id, s]));
  assert.deepEqual(Object.keys(did), Object.keys(content.STATIONS));
  assert.ok(report.stations.every(s => s.by === null));
  assert.equal(did.envoy.text, '+2 Security');
  assert.equal(did.navigator.text, 'Defence course: +10% defence');
  assert.equal(did.quartermaster.text, '10 gold traded for 10 ore'); // after the build was paid: 30 gold, 0 ore
});

test('the vote waits for people to use their station, but only a few seconds', function () {
  const { STATION_GRACE_MS } = require('../app/world-room.js');
  const room = new Room({ code: 'WAIT', seed: 5, now: 0 });
  const host = room.join('Host', 0);
  room.setConnected(host.id, 1, 0);
  room.command(host.id, 'fillBots', {}, 0);
  room.command(host.id, 'start', {}, 0);
  room.tick(7000); // the bot has acted
  const vote = () => room.command(host.id, 'vote', { option: core.pollOptions(room.match.worlds[host.worldId]).find(o => !o.lockReason).index }, 7000);
  vote();
  room.tick(7100);
  assert.equal(room.phase, 'vote');
  assert.equal(room.deadline, 7100 + STATION_GRACE_MS);
  assert.equal(room.snapshot(host.id, 7100).me.station.used, null);
  assert.equal(room.command(host.id, 'station', { choice: 'auto' }, 7200).ok, true);
  room.tick(7300);
  assert.equal(room.phase, 'report');
});

test('a title from the solo story shows to the whole room and survives a restart; anything else is refused', function () {
  const { ENDINGS } = require('../data/content.js');
  assert.deepEqual(content.TITLES, Object.fromEntries(ENDINGS.map(e => [e.id, e.title])));
  const room = new Room({ code: 'TITLE', seed: 4, now: 0 });
  const a = room.join('Alpha', 0);
  const b = room.join('Bravo', 0);
  const seen = r => r.snapshot(b.id, 0).lobby.flatMap(w => w.members).find(m => m.id === a.id).title;
  assert.equal(seen(room), null);
  room.command(a.id, 'title', { id: 'technocrat' }, 0);
  assert.equal(seen(room), 'technocrat');
  assert.equal(seen(Room.fromJSON(JSON.parse(JSON.stringify(room.toJSON(0))), {}, 0)), 'technocrat');
  room.command(a.id, 'start', {}, 0);
  assert.equal(room.snapshot(b.id, 0).match.worlds.flatMap(w => w.members).find(m => m.id === a.id).title, 'technocrat');
  ['<b>boss</b>', 'constructor', '', undefined].forEach(id => {
    room.command(a.id, 'title', { id }, 0);
    assert.equal(room.players.get(a.id).title, null);
  });
});

test('a match saved before stations existed goes on, and its crews get stations next turn', function () {
  const room = new Room({ code: 'OLD', seed: 8, now: 0 });
  const host = room.join('Host', 0);
  room.setConnected(host.id, 1, 0);
  room.command(host.id, 'fillBots', {}, 0);
  room.command(host.id, 'start', {}, 0);
  const data = JSON.parse(JSON.stringify(room.toJSON(0)));
  delete data.match.stationShift;
  Object.values(data.match.players).forEach(p => { delete p.station; });
  Object.values(data.match.worlds).forEach(w => { delete w.stations; });
  const old = Room.fromJSON(data, {}, 0);
  old.setConnected(host.id, 1, 0);
  assert.equal(old.snapshot(host.id, 0).me.station, null);
  assert.equal(old.command(host.id, 'station', { choice: 'auto' }, 0).ok, false);
  old.lockAndResolve(1000);
  old.beginVote(2000);
  assert.ok(old.snapshot(host.id, 2000).me.station.options.length >= 2);
});

test('Fleet Council content and every message of a full bot match read in Vietnamese', function () {
  const i18n = require('../app/i18n.js');
  require('../data/vi-common.js');
  require('../data/vi-fleet-ui.js');
  require('../data/vi-fleet-content.js');
  i18n._setLangForTests('vi');
  const missing = new Set();
  const check = text => { if (typeof text === 'string' && text.trim() && !i18n.has(text)) missing.add(text); };
  content.SITUATIONS.forEach(s => { check(s.title); check(s.body); s.options.forEach(o => { check(o.text); check(o.outcome); }); });
  Object.values(content.BUILDINGS).forEach(b => { check(b.name); [0, 1, 2, 3, 4].forEach(l => check(b.describe(l))); });
  Object.values(content.SPECIAL_CARDS).forEach(c => { check(c.name); check(c.text); });
  content.SIGNALS.forEach(check);
  Object.values(content.TITLES).concat(['Title', 'No title', 'Reach an ending in the solo story', 'to unlock a title to wear here.']).forEach(check);
  Object.values(content.STATIONS).forEach(s => { check(s.name); check(s.text); });
  ['Give 10 gold, get 10 ore', '+10% attack', '+10% defence', '+2 Morale', 'Autopilot', 'Your station', 'Crew stations', 'Leave it to the autopilot', 'Already at 100',
    'Needs 10 ore.', 'You have no station this turn.', 'Your station already acted this turn.'].forEach(check);
  assert.equal(i18n.t('Thanh (Engineer): Gold Mine on overtime: +50% output.'), 'Thanh (Kỹ sư): Mỏ vàng tăng ca: +50% sản lượng.');

  ['Your world already has a trade treaty.', 'Nova Kepler already has a trade treaty.', 'Answer the offer you received first.', 'One treaty offer per turn.', 'Too late in the match for a treaty.',
    'Treaties need at least 3 worlds.', 'Sign a trade treaty with Nova Kepler?', 'Offer Nova Kepler a trade treaty?', 'There is no treaty plan.',
    'The trade treaty with Nova Kepler fell through: your worlds fought this turn.', 'The trade treaty with Nova Kepler fell through: one of you has just signed with another world.',
    'The treaty offer to Nova Kepler was voted down (1 yes, 1 no).', 'Trade treaty with Nova Kepler until the end of turn 5.'].forEach(check);
  assert.equal(i18n.t('Proposed by Nova Kepler. Each world gets 5 gold and 5 ore a turn for 3 turns, and neither can raid the other. Decided when the vote ends: more yes than no, and at least half the crew says yes. Staying silent counts as not objecting.').includes('Each'), false);

  // Every log line, report note, battle text and vote reason of several bot matches.
  for (let seed = 1; seed <= 6; seed++) {
    let now = 0;
    const room = new Room({ code: 'VI' + seed, seed });
    room.settings.worldCount = 3;
    room.settings.maxTurns = 14;
    ['aurora', 'nova', 'vega'].forEach(id => { room.addPlayer('Bot ' + id, now, true, id); room.addPlayer('Mate ' + id, now, true, id); });
    room.startMatch(now);
    while (room.phase !== 'ended') {
      now += 500;
      if (room.phase === 'vote') {
        room.runBots(now);
        if (room.everyoneDecided() || now >= room.deadline) {
          room.lockAndResolve(now);
          Object.values(room.match.lastReport.worlds).forEach(r => {
            check(r.reason); check(r.chosenText); check(r.outcome);
            r.notes.forEach(check);
            r.stations.forEach(x => check(x.text));
            r.battles.forEach(b => check(b.text));
          });
        }
      } else if (room.phase === 'report') room.beginVote(now);
    }
    room.match.log.forEach(e => check(e.text));
    Object.values(room.match.results.summary.turningPoints).forEach(tp => { if (tp) { check(tp.title); check(tp.choice); } });
  }
  assert.deepEqual([...missing].slice(0, 8), []);
  // Match summary lines (end screen and the copied text).
  assert.equal(i18n.t('Turn 4'), 'Lượt 4');
  assert.equal(i18n.t('2 votes · 1 plan carried out · 0 cards played · 1 raid joined'), '2 phiếu · 1 kế hoạch được thực hiện · 0 thẻ đã dùng · 1 lần đột kích');
  assert.equal(i18n.t('Aurora Prime raided Nova Kepler (52 vs 40) and took 45 gold, 38 ore.'), 'Aurora Prime đột kích Nova Kepler (52 so với 40) và lấy được 45 vàng, 38 quặng.');
  assert.equal(i18n.t('Crew votes 2/3'), 'Đội đã bỏ phiếu 2/3');
  assert.equal(i18n.t('Not enough resources.'), 'Không đủ tài nguyên.');
});

test('a full room with bots plays to the end and ranks every pilot', function () {
  let now = 0;
  let ended = null;
  const room = new Room({ code: 'TEST', seed: 99, now, onMatchEnd: (r, results) => { ended = results; } });
  const host = room.join('Host', now);
  room.setConnected(host.id, 1, now);
  assert.equal(room.command(host.id, 'settings', { worldCount: 3, maxTurns: 6 }, now).ok, true);
  assert.equal(room.command(host.id, 'start', {}, now).ok, false);
  room.command(host.id, 'fillBots', {}, now);
  room.command(host.id, 'addBot', { worldId: host.worldId }, now);
  assert.equal(room.command(host.id, 'start', {}, now).ok, true);

  let decidedEarly = 0;
  for (let guard = 0; room.phase !== 'ended' && guard < 10000; guard++) {
    now += 500;
    if (room.phase === 'vote') {
      const world = room.match.worlds[host.worldId];
      if (world.votes[host.id] === undefined) room.command(host.id, 'vote', { option: core.pollOptions(world).find(o => !o.lockReason && !o.vetoed).index }, now);
      if (core.stationOpen(room.match, host.id)) {
        const choice = core.stationOptions(world, room.match.players[host.id].station).find(o => !o.lockReason).choice;
        assert.equal(room.command(host.id, 'station', { choice }, now).ok, true);
      }
      Object.entries(core.PLAN_FIELDS).forEach(([kind, field]) => {
        if (world[field] && world[field].votes[host.id] === undefined) {
          assert.equal(room.command(host.id, 'planVote', { kind, yes: kind !== 'raid' }, now).ok, true);
        }
      });
    }
    const wasVoting = room.phase === 'vote';
    const deadline = room.deadline;
    room.tick(now);
    if (wasVoting && room.phase !== 'vote' && now < deadline) decidedEarly++;
  }
  assert.ok(decidedEarly > 0, 'votes should lock early once every plan is answered');
  assert.equal(room.phase, 'ended');
  assert.ok(ended && ended.winners.length >= 1);
  assert.equal(ended.players.length, 4); // host, a bot teammate, and one bot in each empty world
  for (let i = 1; i < ended.players.length; i++) assert.ok(ended.players[i - 1].exp >= ended.players[i].exp);
});

test('a host who stays away hands the role to a pilot who is there, so nobody is stuck in the lobby', function () {
  let now = 0;
  const room = new Room({ code: 'HOST', seed: 3, now });
  const wait = seconds => { for (const end = now + seconds * 1000; now < end;) room.tick(now += 500); };
  const come = player => room.setConnected(player.id, 1, now);
  const go = player => room.setConnected(player.id, -1, now);
  const ada = room.join('Ada', now);
  room.command(ada.id, 'addBot', {}, now);
  room.join('Bo', now); // never connects
  const cy = room.join('Cy', now);
  come(ada);
  come(cy);
  wait(60);
  assert.equal(room.hostId, ada.id);

  // A reload or a short drop keeps the role, and the time starts again after it.
  go(ada);
  wait(25);
  come(ada);
  wait(5);
  go(ada);
  wait(25);
  assert.equal(room.hostId, ada.id);

  // Nobody is waiting, so the host loses nothing.
  go(cy);
  wait(60);
  come(cy);
  wait(25);
  assert.equal(room.hostId, ada.id);

  const version = room.version;
  wait(6);
  assert.equal(room.hostId, cy.id);
  assert.ok(room.version > version, 'every page hears about it');
  assert.equal(room.snapshot(cy.id, now).me.isHost, true);

  // The first host comes back as a pilot like the others. During a match nobody is blocked, so the role stays.
  come(ada);
  wait(60);
  assert.equal(room.hostId, cy.id);
  room.command(cy.id, 'settings', { maxTurns: 6 }, now);
  assert.equal(room.command(cy.id, 'start', {}, now).ok, true);
  go(cy);
  while (room.phase !== 'ended') {
    wait(35);
    if (room.phase !== 'ended') assert.equal(room.hostId, cy.id);
  }
  wait(31);
  assert.equal(room.hostId, ada.id);
  assert.equal(room.command(ada.id, 'restart', {}, now).ok, true);
});

test('snapshots hide rival polls, raid plans and inventories', function () {
  const now = 0;
  const room = new Room({ code: 'HIDE', seed: 3, now });
  const a = room.join('Alpha', now);
  const b = room.join('Bravo', now);
  room.setConnected(a.id, 1, now);
  room.setConnected(b.id, 1, now);
  assert.notEqual(a.worldId, b.worldId);
  room.command(a.id, 'start', {}, now);
  const view = room.snapshot(a.id, now);
  const mine = view.match.worlds.find(w => w.id === a.worldId);
  const rival = view.match.worlds.find(w => w.id === b.worldId);
  assert.ok(mine.poll && mine.buildOptions);
  assert.equal(rival.poll, undefined);
  assert.equal(rival.raid, undefined);
  assert.equal(rival.buildings.mine.storage, undefined);
  assert.equal(JSON.stringify(view).includes(b.token), false);
  assert.ok(view.me.inventory.length === 1);
});

test('a command can only name a world of this match; a name that every object has is not one', function () {
  let now = 0;
  const room = new Room({ code: 'NAME', seed: 5, now });
  const ada = room.join('Ada', now);
  room.setConnected(ada.id, 1, now);
  const refusal = (type, payload) => room.command(ada.id, type, payload, now).error;
  const names = ['__proto__', 'constructor', 'toString', ['__proto__'], 'nowhere', 7];
  const everyObjectHas = Object.getOwnPropertyNames(Object.prototype).join();
  assert.equal(refusal('settings', { worldCount: 3 }), undefined);
  names.forEach(worldId => assert.equal(refusal('addBot', { worldId }), 'Unknown world.', String(worldId)));
  ['fillBots', 'start'].forEach(type => assert.equal(refusal(type), undefined));
  assert.throws(() => core.addPlayer(room.match, { id: 'p99', name: 'Cy', worldId: 'constructor' }), /Unknown world/);

  while (room.match.turn < 3) {
    names.forEach(targetId => {
      room.match.players[ada.id].inventory = [{ uid: 'c1', type: 'sabotage' }];
      assert.equal(refusal('proposeAid', { targetId, resource: 'gold' }), 'Choose another world.', String(targetId));
      assert.equal(refusal('proposeTreaty', { targetId }), 'Choose another world.', String(targetId));
      assert.equal(refusal('proposeRaid', { targetId }), 'Choose a rival world.', String(targetId));
      assert.equal(refusal('playCard', { uid: 'c1', target: targetId }), 'Choose a rival world.', String(targetId));
    });
    for (const phase of ['report', 'vote']) {
      room.tick(now = room.deadline);
      assert.equal(room.phase, phase);
    }
  }
  assert.equal(Object.getOwnPropertyNames(Object.prototype).join(), everyObjectHas);

  ['constructor', 'length', '__proto__', -1, 0.5].forEach(index => assert.equal(refusal('signal', { index }), 'Unknown signal.', String(index)));
  assert.equal(refusal('signal', { index: 0 }), undefined);
});

test('file storage round-trips JSON values and treats missing keys as empty', async function () {
  const storage = tempStorage();
  assert.equal(await storage.get('rooms'), null);
  await storage.set('room:ABCD', { a: 1, list: [1, 2] });
  assert.deepEqual(await storage.get('room:ABCD'), { a: 1, list: [1, 2] });
  await storage.del('room:ABCD');
  await storage.del('room:ABCD');
  assert.equal(await storage.get('room:ABCD'), null);
});

test('Upstash storage sends Redis commands over HTTPS with the token and a key prefix', async function () {
  const calls = [];
  const db = {};
  const fakeFetch = async (url, init) => {
    const command = JSON.parse(init.body);
    calls.push({ url, auth: init.headers.Authorization, command });
    let result = null;
    if (command[0] === 'SET') { db[command[1]] = command[2]; result = 'OK'; }
    if (command[0] === 'GET') result = command[1] in db ? db[command[1]] : null;
    if (command[0] === 'DEL') { delete db[command[1]]; result = 1; }
    return { ok: true, json: async () => ({ result }) };
  };
  const storage = upstashStorage('https://example.upstash.io', 'secret', fakeFetch);
  await storage.set('leaderboard', { thanh: { exp: 5 } });
  assert.deepEqual(await storage.get('leaderboard'), { thanh: { exp: 5 } });
  assert.equal(await storage.get('missing'), null);
  assert.deepEqual(calls[0], { url: 'https://example.upstash.io', auth: 'Bearer secret', command: ['SET', 'fc:leaderboard', '{"thanh":{"exp":5}}'] });
  const failing = upstashStorage('https://example.upstash.io', 'bad', async () => ({ ok: false, status: 401, json: async () => ({ error: 'Unauthorized' }) }));
  await assert.rejects(() => failing.get('x'), /Unauthorized/);
});

test('a saved room resumes mid-vote with its timer, seats and match intact', function () {
  let now = 1000;
  const room = new Room({ code: 'SAVE', seed: 5, now });
  const host = room.join('Host', now, 'host');
  room.setConnected(host.id, 1, now);
  room.command(host.id, 'fillBots', {}, now);
  room.command(host.id, 'start', {}, now);
  now += 30000; // 15 of the default 45 seconds left
  const saved = JSON.parse(JSON.stringify(room.toJSON(now)));

  const later = now + 10 * 60 * 1000; // the server was down for ten minutes
  const restored = Room.fromJSON(saved, {}, later);
  assert.equal(restored.phase, 'vote');
  assert.equal(restored.deadline, later + 15000);
  assert.equal(restored.playerByToken(host.token).id, host.id);
  assert.equal(restored.playerByAccount('host').id, host.id);
  assert.equal(restored.players.get(host.id).connections, 0);
  assert.equal(restored.match.turn, 1);

  restored.setConnected(host.id, 1, later);
  const world = restored.match.worlds[host.worldId];
  const option = core.pollOptions(world).find(o => !o.lockReason).index;
  assert.equal(restored.command(host.id, 'vote', { option }, later).ok, true);
  for (let t = later; restored.phase === 'vote' && t < later + 60000; t += 500) restored.tick(t);
  assert.equal(restored.phase, 'report');
  assert.equal(restored.match.turn, 2);
});

test('PIN accounts protect a pilot name, lock after repeated wrong PINs and rank only registered pilots', async function () {
  const { app, base, post } = await startApp(tempStorage());
  try {
    const health = await fetch(base + '/healthz');
    assert.equal(health.status, 200);

    const host = await post('/api/create', { name: 'Thanh', pin: '2701' });
    assert.equal(host.status, 200);
    assert.equal(host.registered, true);
    assert.equal((await post('/api/create', { name: 'thanh' })).status, 403);
    assert.equal((await post('/api/join', { code: host.code, name: 'THANH' })).status, 403);
    assert.equal((await post('/api/join', { code: host.code, name: 'Thanh', pin: '12' })).status, 400);

    // The right PIN on another device takes the same seat instead of a second one.
    const sameSeat = await post('/api/join', { code: host.code, name: 'thanh', pin: '2701' });
    assert.equal(sameSeat.playerId, host.playerId);

    const guest = await post('/api/join', { code: host.code, name: 'Guest' });
    assert.equal(guest.registered, false);

    for (let i = 0; i < 5; i++) assert.equal((await post('/api/join', { code: host.code, name: 'Thanh', pin: '0000' })).status, 403);
    assert.equal((await post('/api/join', { code: host.code, name: 'Thanh', pin: '2701' })).status, 429);

    // Play a short match to the end: only the registered pilot is ranked.
    const room = app.rooms.get(host.code);
    assert.equal((await post('/api/command', { code: host.code, token: host.token, type: 'settings', payload: { maxTurns: 6 } })).ok, true);
    assert.equal((await post('/api/command', { code: host.code, token: host.token, type: 'start' })).ok, true);
    room.setConnected(host.playerId, 1, Date.now());
    let t = Date.now();
    while (room.phase !== 'ended') {
      t += 1000;
      if (room.phase === 'report') room.deadline = t;
      if (room.phase === 'vote') room.deadline = t;
      room.tick(t);
    }
    const ranking = await (await fetch(base + '/api/leaderboard')).json();
    assert.deepEqual(ranking.players.map(p => p.name), ['Thanh']);
    assert.equal(ranking.players[0].matches, 1);
  } finally {
    await app.stop();
  }
});

test('one network address cannot fill the server, guess PINs for long or lock a pilot out elsewhere', async function () {
  const { app, post } = await startApp({ get: async () => null, set: async () => {}, del: async () => {} });
  const realNow = Date.now;
  // What Render's proxy sends: its own header with the real address, after whatever the visitor claims.
  const from = (address, claimed) => ({ 'CF-Connecting-IP': address, 'X-Forwarded-For': `${claimed || address}, ${address}` });
  const crowd = from('203.0.113.7');
  const home = from('198.51.100.1');
  const times = (n, action) => Promise.all(Array.from({ length: n }, (_, i) => action(i)));
  const statuses = replies => replies.map(r => r.status).sort().join();
  const all = (n, status) => Array(n).fill(status).join();
  try {
    // Rooms: 20 an hour, also when they are asked for at once under invented addresses and new names with a PIN.
    const opened = await times(25, i => post('/api/create', { name: 'Flood' + i, pin: '1234' }, from('203.0.113.7', '10.0.0.' + i)));
    assert.equal(statuses(opened), all(20, 200) + ',' + all(5, 429));
    assert.equal(app.rooms.size, 20);
    assert.equal(opened.find(r => r.status === 429).error, 'Many rooms were opened from your network in the last hour. Try again later.');
    const host = await post('/api/create', { name: 'Ada', pin: '2468' }, home);
    assert.equal(host.status, 200);

    // Joining: 60 tries in ten minutes, wrong codes included. Going back to one's own seat is never refused.
    const guest = await post('/api/join', { code: host.code, name: 'Guest' }, crowd);
    assert.equal(guest.status, 200);
    assert.equal(statuses(await times(60, () => post('/api/join', { code: 'ZZZZ', name: 'Guest' }, crowd))), all(59, 404) + ',429');
    assert.equal((await post('/api/join', { code: host.code, name: 'Guest', token: guest.token }, crowd)).playerId, guest.playerId);

    // PINs: the right one forgets the wrong ones before it; five wrong ones close the name for that address only.
    for (const pin of ['0000', '0000', '0000', '0000', '2468', '0000', '2468']) {
      assert.equal((await post('/api/join', { code: host.code, name: 'Ada', pin }, home)).status, pin === '2468' ? 200 : 403);
    }
    const guesser = from('192.0.2.9');
    const guess = (name, pin) => post('/api/join', { code: host.code, name, pin }, guesser);
    assert.equal(statuses(await times(5, () => guess('Ada', '0000'))), all(5, 403));
    assert.equal((await guess('Ada', '2468')).error, 'Too many wrong PINs for this name. Try again in a few minutes.');
    assert.equal((await post('/api/join', { code: host.code, name: 'Ada', pin: '2468' }, home)).playerId, host.playerId);
    // Twenty wrong ones, whatever the names, close every name with a PIN for it.
    for (const name of ['Flood0', 'Flood1', 'Flood2']) await times(5, () => guess(name, '0000'));
    assert.equal((await guess('Flood3', '1234')).error, 'Too many wrong PINs from your network. Try again in a few minutes.');
    assert.equal((await guess('Newcomer')).status, 200);

    // Feedback: an invented address does not get around the pause between two messages.
    assert.equal((await post('/api/feedback', { text: 'One' }, from('192.0.2.9', '10.0.0.1'))).status, 200);
    assert.equal((await post('/api/feedback', { text: 'Two' }, from('192.0.2.9', '10.0.0.2'))).status, 429);

    // One home has many IPv6 addresses: the first half names the home.
    const v6 = await times(21, i => post('/api/create', { name: 'Six' }, from('2001:db8:1:2::' + (i + 1).toString(16))));
    assert.equal(statuses(v6), all(20, 200) + ',429');
    assert.equal((await post('/api/create', { name: 'Six' }, from('2001:db8:1:3::1'))).status, 200);

    Date.now = () => realNow() + 11 * 60 * 1000;
    assert.equal((await guess('Ada', '2468')).playerId, host.playerId);
    assert.equal((await post('/api/create', { name: 'Late' }, crowd)).status, 429);
    Date.now = () => realNow() + 61 * 60 * 1000;
    await app.flush(); // the save every 15 seconds also forgets the addresses
    assert.equal(app.recent.size, 0);
    assert.equal((await post('/api/create', { name: 'Late' }, crowd)).status, 200);
  } finally {
    Date.now = realNow;
    await app.stop();
  }
});

test('a pilot can be called Constructor or __proto__, with or without a PIN, also after a restart', async function () {
  const storage = tempStorage();
  const names = ['Constructor', '__proto__'];
  for (const name of names) { // the second name arrives on a server that has loaded the first
    const first = await startApp(storage);
    try {
      assert.equal((await first.post('/api/create', { name })).status, 200, name);
      const pilot = await first.post('/api/create', { name, pin: '4321' });
      assert.equal(pilot.status, 200, name);
      assert.equal(pilot.registered, true);
      assert.equal((await first.post('/api/create', { name })).error, `"${name}" is protected by a PIN. Enter its PIN to use this name.`);

      // A match of one turn puts the pilot in the ranking.
      for (const type of ['fillBots', 'start']) await first.post('/api/command', { code: pilot.code, token: pilot.token, type });
      const room = first.app.rooms.get(pilot.code);
      room.setConnected(pilot.playerId, 1, Date.now());
      room.match.maxTurns = 1;
      room.tick(room.deadline);
      assert.equal(room.phase, 'ended');
    } finally {
      await first.app.stop();
    }
  }

  const second = await startApp(storage);
  try {
    for (const name of names) {
      assert.equal((await second.post('/api/create', { name })).status, 403, name);
      assert.equal((await second.post('/api/create', { name, pin: '1111' })).error, 'Wrong PIN for this pilot name.');
      assert.equal((await second.post('/api/create', { name, pin: '4321' })).registered, true, name);
    }
    const ranking = await (await fetch(second.base + '/api/leaderboard')).json();
    assert.deepEqual(ranking.players.map(p => [p.name, p.matches]).sort(), [['Constructor', 1], ['__proto__', 1]]);
  } finally {
    await second.app.stop();
  }
});

test('the server keeps rooms, accounts and the ranking across a restart', async function () {
  const storage = tempStorage();
  const first = await startApp(storage);
  const host = await first.post('/api/create', { name: 'Host', pin: '4321' });
  const guest = await first.post('/api/join', { code: host.code, name: '<b>Guest</b>' });
  assert.equal((await first.post('/api/command', { code: host.code, token: guest.token, type: 'start' })).ok, false);
  const snapshot = await firstSnapshot(first.base, host.code, host.token);
  assert.equal(JSON.stringify(snapshot.lobby).includes('<'), false);
  assert.equal(snapshot.lobby.reduce((n, w) => n + w.members.length, 0), 2);
  assert.equal((await first.post('/api/command', { code: host.code, token: host.token, type: 'start' })).ok, true);
  assert.equal((await fetch(first.base + '/server/server.js')).status, 404);
  // In another room the host plays a match of one turn to its end, which puts them in the ranking.
  const short = await first.post('/api/create', { name: 'Host', pin: '4321' });
  for (const type of ['fillBots', 'start']) await first.post('/api/command', { code: short.code, token: short.token, type });
  const room = first.app.rooms.get(short.code);
  room.setConnected(short.playerId, 1, Date.now());
  room.match.maxTurns = 1;
  room.tick(room.deadline);
  assert.equal(room.phase, 'ended');
  await first.app.stop(); // what Render's SIGTERM triggers

  const second = await startApp(storage);
  try {
    const rejoin = await second.post('/api/join', { code: host.code, token: guest.token });
    assert.equal(rejoin.status, 200);
    assert.equal(rejoin.playerId, guest.playerId);
    const view = await firstSnapshot(second.base, host.code, host.token);
    assert.equal(view.phase, 'vote');
    assert.equal(view.match.turn, 1);
    assert.equal((await second.post('/api/create', { name: 'host', pin: '1111' })).status, 403);
    assert.equal((await second.post('/api/create', { name: 'host', pin: '4321' })).status, 200);
    const ranking = await (await fetch(second.base + '/api/leaderboard')).json();
    assert.deepEqual(ranking.players.map(p => [p.name, p.matches]), [['Host', 1]]);
  } finally {
    await second.app.stop();
  }
});

test('anonymous counters and feedback are kept without names and survive a restart', async function () {
  const storage = tempStorage();
  const first = await startApp(storage);
  try {
    assert.equal((await first.post('/api/stats', { event: 'oval_start', turns: 20 })).status, 200);
    assert.equal((await first.post('/api/stats', { event: 'oval_end', ending: 'The Tyrant', turn: 40, minutes: 17 })).status, 200);
    assert.equal((await first.post('/api/stats', { event: 'oval_end', ending: '<b>made up</b>', turn: 'x' })).status, 200);
    assert.equal((await first.post('/api/stats', { event: 'oval_turn', turn: 5 })).status, 200);
    assert.equal((await first.post('/api/stats', { event: 'oval_turn', turn: 6 })).status, 400);
    assert.equal((await first.post('/api/stats', { event: 'anything' })).status, 400);

    // A Fleet Council match start is counted by the server itself.
    const host = await first.post('/api/create', { name: 'Counter' });
    await first.post('/api/command', { code: host.code, token: host.token, type: 'fillBots' });
    assert.equal((await first.post('/api/command', { code: host.code, token: host.token, type: 'start' })).ok, true);

    assert.equal((await first.post('/api/feedback', { game: 'oval', text: '   ' })).status, 400);
    assert.equal((await first.post('/api/feedback', { game: 'oval', text: 'x'.repeat(501) })).status, 400);
    assert.equal((await first.post('/api/feedback', { game: 'fleet', text: 'Raids feel strong.' })).status, 200);
    assert.equal((await first.post('/api/feedback', { game: 'fleet', text: 'Again right away' })).status, 429);
  } finally {
    await first.app.stop();
  }

  const second = await startApp(storage);
  try {
    const { counts } = await (await fetch(second.base + '/api/stats')).json();
    assert.deepEqual(counts, {
      'oval.started': 1, 'oval.length.20': 1, 'oval.finished': 2, 'oval.ending.The Tyrant': 1, 'oval.ending.Other': 1,
      'oval.reached.5': 1,
      'oval.turn.31-40': 1, 'oval.minutes.10-20': 1, 'fleet.started': 1
    });
    const saved = await storage.get('feedback');
    assert.equal(saved.length, 1);
    assert.deepEqual(Object.keys(saved[0]).sort(), ['day', 'game', 'text']);
    assert.equal(saved[0].text, 'Raids feel strong.');
    assert.equal((await fetch(second.base + '/feedback.html')).status, 200);
  } finally {
    await second.app.stop();
  }
});

test('a JSON body that is not an object is a bad request, not a server error', async function () {
  const { app, post } = await startApp(tempStorage());
  try {
    for (const route of ['/api/create', '/api/join', '/api/command', '/api/stats', '/api/feedback']) {
      for (const body of [null, 5, 'text']) assert.equal((await post(route, body)).status, 400, `${route} ${JSON.stringify(body)}`);
    }
    assert.equal(app.rooms.size, 0);
  } finally {
    await app.stop();
  }
});

test('an error in one room closes that room only; the server and the other rooms go on', async function () {
  const storage = tempStorage();
  const { app, base, post } = await startApp(storage);
  const broken = await post('/api/create', { name: 'Ada' });
  const other = await post('/api/create', { name: 'Bo' });
  const seats = [broken, await post('/api/join', { code: broken.code, name: 'Cy' })];
  let connection = null; // of the second page
  app.server.on('request', ({ url, socket }) => { if (url.includes(seats[1].token)) connection = socket; });
  let watching = 0;
  let ended = 0;
  seats.forEach(({ token }) => http.get(`${base}/api/events?code=${broken.code}&token=${token}`, res => {
    watching++;
    res.resume().on('end', () => { ended++; });
  }));
  await until('both pages watch the room', () => watching === 2);
  // The second page's connection is stuck, as on a phone that has gone to sleep: what is sent to it waits.
  const waiting = [];
  connection.write = (...sent) => { waiting.push(sent); return false; };
  app.rooms.get(broken.code).tick = () => { throw new Error('a rule broke'); };
  await until('one page hears that the room is gone', () => ended === 1);
  delete connection.write;
  waiting.forEach(sent => connection.write(...sent));
  await until('the other hears it when its connection is back', () => ended === 2);
  assert.equal((await post('/api/join', { code: broken.code, token: broken.token })).status, 404);
  assert.equal((await post('/api/command', { code: other.code, token: other.token, type: 'addBot' })).status, 200);
  await app.stop();
  assert.deepEqual(await storage.get('rooms'), [other.code]);
});

test('a malformed address gets an answer, never stops the server and never leaves the public folders', async function () {
  const { app, base } = await startApp(tempStorage());
  // fetch() tidies an address before sending it; http.request sends it as written.
  const status = (target, method) => new Promise((done, fail) => {
    http.request(base, { path: target, method: method || 'GET' }, res => { res.resume(); done(res.statusCode); }).on('error', fail).end();
  });
  try {
    for (const target of ['/%', '/%E0%A4%A', '/app/%', '//', '///', '/\\', 'http://[', '/app/%00']) {
      assert.equal(await status(target), 400, target);
    }
    assert.equal(await status('/%', 'HEAD'), 400);
    for (const target of ['/app/..%2fserver%2fserver.js', '/app/..%2fpackage.json', '/..%2f..%2fpackage.json', '/server/server.js', '/app']) {
      assert.equal(await status(target), 404, target);
    }
    for (const target of ['/', '/?room=ABCD', '/world.html', '/feedback.html', '/app/world-core.js', '/app/world%2Dcore.js', '/web/world.css', '/healthz']) {
      assert.equal(await status(target), 200, target);
    }
  } finally {
    await app.stop();
  }
});

test('every answer of the server carries the security headers', async function () {
  const { app, base, post } = await startApp(tempStorage());
  try {
    const host = await post('/api/create', { name: 'Ada' });
    const answers = [
      ['/', 'GET', 200], ['/world.html', 'GET', 200], ['/app/world-core.js', 'GET', 200], ['/web/world.css', 'GET', 200], ['/healthz', 'GET', 200],
      ['/api/leaderboard', 'GET', 200], [`/api/events?code=${host.code}&token=${host.token}`, 'GET', 200],
      ['/%', 'GET', 400], ['/nothing', 'GET', 404], ['/app/nothing.js', 'GET', 404], ['/api/nothing', 'GET', 405], ['/', 'POST', 405]
    ];
    for (const [route, method, status] of answers) {
      const response = await fetch(base + route, { method });
      const what = `${method} ${route}`;
      assert.equal(response.status, status, what);
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff', what);
      assert.equal(response.headers.get('referrer-policy'), 'same-origin', what);
      assert.equal(response.headers.get('permissions-policy'), 'camera=(), microphone=(), geolocation=(), payment=()', what);
      assert.equal(response.headers.get('content-security-policy'), "frame-ancestors 'self'", what);
      await response.body.cancel();
    }
  } finally {
    await app.stop();
  }
});

test('a reload or a server restart keeps the seat in an online room; only a room that is gone leads home', async function () {
  const { app, base, post } = await startApp(tempStorage());
  try {
    const seat = await post('/api/create', { name: 'Ada' });
    const page = openPage(base, seat);
    await until('the page takes its seat', () => page.streams.length === 1);

    // Reloading: the browser ends the stream for good a moment before the page goes away.
    page.endStream();
    assert.deepEqual(page.requests, ['/api/join']);
    assert.equal(JSON.parse(page.session['fc.session']).token, seat.token);

    // The page is still there, so the server refused the stream: a restart, then the room is back.
    page.serverDown = true;
    page.runTimers();
    await until('the page keeps trying', () => page.timers.length === 1);
    assert.equal(page.html(), '');
    page.serverDown = false;
    page.runTimers();
    await until('the page takes the same seat again', () => page.streams.length === 2);
    assert.ok(page.streams[1].url.includes(seat.token));
    assert.equal(app.rooms.get(seat.code).players.size, 1);

    // Leaving is final, before the page asks for the seat again and also while it is asking.
    for (const asking of [false, true]) {
      const other = openPage(base, seat);
      await until('the other page takes a seat', () => other.streams.length === 1);
      other.endStream();
      if (asking) other.runTimers();
      other.press('leave');
      other.runTimers();
      await until('the pilot is out', () => app.rooms.get(seat.code).players.size === 0);
      await new Promise(done => setTimeout(done, 50));
      assert.deepEqual(other.requests, asking ? ['/api/join', '/api/join', 'leave'] : ['/api/join', 'leave']);
      assert.equal(other.streams.length, 1);
      assert.equal(other.session['fc.session'], undefined);
    }

    app.rooms.delete(seat.code);
    page.endStream();
    page.runTimers();
    await until('the page goes home', () => page.html().includes('The room is no longer available.'));
    assert.ok(page.html().indexOf('The room is no longer available.') < page.html().indexOf('id="name"'), 'and says why where a phone shows it');
    assert.equal(page.session['fc.session'], undefined);
  } finally {
    await app.stop();
  }
});

test('a language asked for in the link stays in the address, in a room and after leaving it', async function () {
  const { app, base, post } = await startApp(tempStorage());
  try {
    const seat = await post('/api/create', { name: 'Ada' });
    const page = openPage(base, seat, '&lang=en');
    await until('the page takes its seat', () => page.streams.length === 1);
    assert.equal(page.address, `world.html?room=${seat.code}&lang=en`);
    page.press('leave');
    assert.equal(page.address, 'world.html?lang=en');
    const plain = openPage(base, seat);
    await until('the page takes a seat', () => plain.streams.length === 1);
    assert.equal(plain.address, 'world.html?room=' + seat.code);
    plain.press('leave');
    assert.equal(plain.address, 'world.html');
  } finally {
    await app.stop();
  }
});

test('GitHub Pages has no game server: the home screen offers practice at once and does not ask for the ranking', async function () {
  const { app, base } = await startApp(tempStorage());
  try {
    const copy = openPage(base, null, '', 'example.github.io');
    assert.deepEqual(copy.fetched, []);
    assert.ok(copy.html('server-note').includes('Online rooms are off on this site'));
    assert.ok(copy.html('server-note').includes('about a minute')); // the server the page links to may be asleep
    assert.ok(copy.html('hall').includes('Practice matches on this device.'));

    const own = openPage(base, null, '', 'fleet-council.onrender.com');
    assert.deepEqual(own.fetched, ['/api/leaderboard']);
    await until('the ranking is there', () => own.html('hall').includes('Only pilots with a PIN are ranked.'));
    assert.equal(own.html('server-note'), '');
  } finally {
    await app.stop();
  }
});

test('playing by keyboard, the focus stays on the same button when the page is drawn again', async function () {
  const { app, base, post } = await startApp(tempStorage());
  try {
    const seat = await post('/api/create', { name: 'Ada' });
    const room = app.rooms.get(seat.code);
    const ada = room.playerByToken(seat.token);
    const page = openPage(base, seat);
    await until('the page takes its seat', () => page.streams.length === 1);
    const show = (type, payload) => {
      if (type) assert.ok(room.command(ada.id, type, payload, Date.now()).ok, type);
      page.show(room.snapshot(ada.id, Date.now()));
    };
    show('fillBots');
    page.focus('lobby-foot', 'start');
    show('start');
    assert.equal(page.focused().contains, page.elements.view.contains); // a new screen: the keyboard goes on from its start

    page.focus('g-council', 'vote');
    const before = page.focused();
    show('vote', { option: Number(before.dataset.option) });
    assert.notEqual(page.focused(), before);
    assert.deepEqual(page.focused().dataset, before.dataset);

    page.focus('g-council', 'station');
    show('station', { choice: 'auto' });
    assert.equal(page.focused(), page.elements['g-council']); // the station's buttons are gone

    room.match.worlds[ada.worldId].buildings.mine.storage = 5;
    show();
    page.focus('g-base', 'harvest');
    show('harvest', { buildingId: 'mine' });
    assert.equal(page.focused(), page.elements['g-base']); // the button is still there, but switched off
  } finally {
    await app.stop();
  }
});

test('a tip goes when the report replaces the vote and when the next vote replaces the report', async function () {
  const { app, base, post } = await startApp(tempStorage());
  try {
    const seat = await post('/api/create', { name: 'Ada' });
    const room = app.rooms.get(seat.code);
    const ada = room.playerByToken(seat.token);
    const page = openPage(base, seat);
    await until('the page takes its seat', () => page.streams.length === 1);
    ['fillBots', 'start'].forEach(type => assert.ok(room.command(ada.id, type, {}, Date.now()).ok, type));
    const draw = () => {
      page.tips.length = 0;
      page.show(room.snapshot(ada.id, Date.now()));
      return page.tips;
    };
    draw();
    assert.deepEqual(draw(), ['fleet-vote', 'fleet-station']); // the same vote drawn again keeps its tip
    room.lockAndResolve(Date.now());
    assert.deepEqual(draw(), ['close', 'fleet-report']);
    assert.deepEqual(draw(), ['fleet-report']);
    room.beginVote(Date.now());
    assert.equal(draw()[0], 'close');
  } finally {
    await app.stop();
  }
});

test('after voting, a pilot sees when the turn ends and what is still open for them', async function () {
  const { app, base, post } = await startApp(tempStorage());
  try {
    const seat = await post('/api/create', { name: 'Ada' });
    const room = app.rooms.get(seat.code);
    const ada = room.playerByToken(seat.token);
    const page = openPage(base, seat);
    await until('the page takes its seat', () => page.streams.length === 1);
    ['fillBots', 'start'].forEach(type => assert.ok(room.command(ada.id, type, {}, Date.now()).ok, type));
    const world = room.match.worlds[ada.worldId];
    world.buildPlan = { id: 'core', target: 2, by: ada.id, votes: {} };
    const line = () => {
      page.show(room.snapshot(ada.id, Date.now()));
      const found = page.html('g-council').match(/<p class="note waiting">(.*?)<\/p>/);
      return found && found[1].replace(/<[^>]*>/g, '');
    };
    assert.equal(line(), null); // nothing before the vote
    room.command(ada.id, 'vote', { option: core.pollOptions(world).find(o => !o.lockReason).index }, Date.now());
    assert.equal(line(), 'The turn ends when everyone has decided, or in --:--. Still open for you: your station · Command Core Lv2?');
    room.command(ada.id, 'planVote', { kind: 'build', yes: true }, Date.now());
    assert.equal(line(), 'The turn ends when everyone has decided, or in --:--. Still open for you: your station');
    room.command(ada.id, 'station', { choice: 'auto' }, Date.now());
    assert.equal(line(), 'The turn ends when everyone has decided, or in --:--.');
  } finally {
    await app.stop();
  }
});

test('a practice match goes on after a reload or a change of language, until the pilot leaves it', async function () {
  const page = openPage('', null, '', 'example.github.io');
  page.press('practice', 'home');
  await until('the lobby is there', () => page.html('lobby-head').includes('PRACTICE'));
  page.press('start');
  await until('the vote is open', () => page.html('g-council').includes('data-act="vote"'));
  page.pagehide();

  const again = openPage('', null, '', 'example.github.io', page.session);
  const vote = p => p.html('g-council').split('class="sit-body"')[1]; // the picture above it gets new ids each time
  await until('the same vote is open', () => vote(again) === vote(page));
  again.press('leave');
  again.pagehide();
  assert.deepEqual(again.session, {});

  const broken = openPage('', null, '', 'example.github.io', { 'fc.session': '{"practice":{"players":[]}}' });
  await until('a match it cannot read leads home', () => broken.html().includes('home-form'));
  broken.pagehide();
  assert.deepEqual(broken.session, {});
});

test('the lobby names its settings and its invite link keeps the language; a ship order states the real upkeep', async function () {
  const { app, base, post } = await startApp(tempStorage());
  try {
    const seat = await post('/api/create', { name: 'Ada' });
    const room = app.rooms.get(seat.code);
    const ada = room.playerByToken(seat.token);
    const page = openPage(base, seat, '&lang=en');
    await until('the page takes its seat', () => page.streams.length === 1);
    page.show(room.snapshot(ada.id, Date.now()));
    const head = page.html('lobby-head');
    assert.ok(head.includes(`${base}/world.html?room=${seat.code}&amp;lang=en"`), head);
    assert.deepEqual([...head.matchAll(/role="group" aria-label="([^"]*)"/g)].map(m => m[1]), ['Worlds', 'Turns', 'Vote time']);
    assert.equal(head.split('aria-pressed="true"').length - 1, 3);

    ['fillBots', 'start'].forEach(type => assert.ok(room.command(ada.id, type, {}, Date.now()).ok, type));
    const world = room.match.worlds[ada.worldId];
    world.buildings.shipyard.level = 1;
    assert.ok(room.command(ada.id, 'proposeShips', { count: 2 }, Date.now()).ok);
    page.show(room.snapshot(ada.id, Date.now()));
    assert.equal(core.shipUpkeep({ ships: 6 }), 3);
    assert.ok(page.html('g-side').includes('1 gold per 2 ships, rounded up'));
    assert.ok(page.html('g-base').includes('1 gold per 2 ships, rounded up'));
  } finally {
    await app.stop();
  }
});

test('the page says that a ship order, aid or a treaty was proposed, or why it was refused', async function () {
  const { app, base, post } = await startApp(tempStorage());
  try {
    const seat = await post('/api/create', { name: 'Ada' });
    const room = app.rooms.get(seat.code);
    const ada = room.playerByToken(seat.token);
    const run = (type, payload) => assert.ok(room.command(ada.id, type, payload, Date.now()).ok, type);
    run('settings', { worldCount: 3 });
    const rivals = content.WORLD_TEMPLATES.slice(0, 3).map(w => w.id).filter(id => id !== ada.worldId);
    rivals.forEach(worldId => run('addBot', { worldId }));
    run('start');
    const world = room.match.worlds[ada.worldId];
    world.buildings.shipyard.level = 1;
    world.gold = world.ore = 100;
    const page = openPage(base, seat, '&lang=en');
    await until('the page takes its seat', () => page.streams.length === 1);
    page.show(room.snapshot(ada.id, Date.now()));

    const rival = room.match.worlds[rivals[0]].name;
    const says = async (act, data, text) => {
      page.press(act, 'act', data);
      await until(`${act}: ${text}`, () => (page.elements.toast || {}).textContent === text);
    };
    await says('ships', { count: '2' }, 'Proposed ordering 2 ships. Your crew votes until the vote ends.');
    await says('ships', { count: '1' }, 'One ship order per turn.');
    await says('aid', { id: rivals[0], res: 'gold' }, `Proposed sending 20 gold to ${rival}. Your crew votes until the vote ends.`);
    await says('treaty', { id: rivals[0] }, `Proposed a trade treaty with ${rival}. Your crew votes until the vote ends.`);
  } finally {
    await app.stop();
  }
});

test('the practice ranking keeps every pilot name, also Constructor and __proto__', async function () {
  for (const name of ['Constructor', '__proto__']) {
    const page = openPage('', null, '', 'example.github.io');
    page.elements.name.value = name;
    page.press('practice', 'home');
    await until('the lobby is there', () => page.html('lobby-head').includes('PRACTICE'));
    page.press('start');
    page.pagehide();
    const kept = JSON.parse(page.session['fc.session']);
    kept.practice.match.maxTurns = 1;

    // The match goes on after a reload, now with one turn, twice: the second result adds to the first.
    const local = {};
    for (const matches of [1, 2]) {
      const again = openPage('', null, '', 'example.github.io', { 'fc.session': JSON.stringify(kept) });
      Object.assign(again.local, local);
      again.press('skip');
      again.clocks.forEach(run => run());
      await until('the match is over', () => again.html('end').includes('Match summary'));
      Object.assign(local, again.local);
      const entries = Object.entries(JSON.parse(local['fc.ranks']));
      assert.deepEqual(entries.map(([key, entry]) => [key, entry.name, entry.matches]), [[name.toLowerCase(), name, matches]]);
    }
  }
});

chain.then(() => {
  if (process.exitCode) process.exit(process.exitCode);
});
