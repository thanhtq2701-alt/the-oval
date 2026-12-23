const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const core = require('../app/game-core.js');
const content = require('../data/content.js');

function test(name, run) {
  run();
  console.log('PASS ' + name);
}

test('initial state has the original starting values and a balanced topic queue', function () {
  const state = core.createInitialState(() => 0.5);

  assert.equal(state.turn, 1);
  assert.deepEqual(state.bars, {
    publicApproval: 50,
    internationalTension: 30,
    economicState: 70,
    stateAuthority: 50,
    partyLoyalty: 60
  });
  assert.equal(state.energy, 100);
  assert.equal(state.topicQueue.length, 40);
  for (const topic of ['environment', 'war', 'economy', 'civilrights', 'scandal']) {
    assert.equal(state.topicQueue.filter(item => item === topic).length, 8);
  }
});

test('normal choices preserve delta caps and clamp resource bars', function () {
  const state = core.createInitialState(() => 0.5);
  state.bars.publicApproval = 96;
  state.energy = 98;

  core.applyDeltas(state, { approval: 20, tension: -20, energy: 8, empathy: 150 });

  assert.equal(state.bars.publicApproval, 100);
  assert.equal(state.bars.internationalTension, 21);
  assert.equal(state.energy, 100);
  assert.equal(state.empathy, 100);
});

test('convergence route preserves its multiplier and bypasses the normal delta cap', function () {
  const state = core.createInitialState(() => 0.5);
  state.activeArc = { id: 'convergence_route' };
  state.activeArcActIndex = 0;

  core.applyDeltas(state, { approval: 15, energy: -50 });

  assert.equal(state.bars.publicApproval, 87.5);
  assert.equal(state.energy, 0);
});

test('scaled choices round display deltas without changing the original choice', function () {
  const choice = { approval: 1.6, empathy: -2.4, energy: 3 };
  const scaled = core.scaleChoice(choice);

  assert.deepEqual(scaled, { approval: 2, empathy: -2, energy: 3 });
  assert.deepEqual(choice, { approval: 1.6, empathy: -2.4, energy: 3 });
});

test('hidden behavior counters change only for non-arc choices', function () {
  const state = core.createInitialState(() => 0.5);
  const choice = { empathy: 1, integrity: -1, ideology: 1, unrest: 2, party: 1 };

  core.trackHiddenBehaviors(state, choice, 'environment', false);
  assert.deepEqual(state.hiddenStats.behaviors, {
    environmentHarming: 1,
    compassionate: 1,
    authoritarian: 1,
    corrupt: 1
  });

  core.trackHiddenBehaviors(state, choice, 'environment', true);
  assert.deepEqual(state.hiddenStats.behaviors, {
    environmentHarming: 1,
    compassionate: 1,
    authoritarian: 1,
    corrupt: 1
  });
});

test('extracted game content retains the expected cards, story arcs, and endings', function () {
  const cardCount = Object.keys(content.CARDS).reduce((total, topic) => total + content.CARDS[topic].length, 0);
  const actCount = content.ARCS.reduce((total, arc) => total + arc.acts.length, 0);

  assert.equal(cardCount, 110);
  assert.equal(content.ARCS.length, 4);
  assert.equal(actCount, 70);
  assert.equal(content.ENDINGS.length, 14);
});

test('root web entry point references existing organized assets', function () {
  const repositoryRoot = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(repositoryRoot, 'index.html'), 'utf8');
  const references = html.match(/(?:src|href)="([^"]+)"/g) || [];
  const localAssets = references
    .map(function (reference) { return reference.match(/="([^"]+)"/)[1]; })
    .filter(function (reference) { return /\.(?:js|css)$/.test(reference); });

  assert.equal(localAssets.length, 12);
  localAssets.forEach(function (asset) {
    assert.ok(fs.existsSync(path.join(repositoryRoot, asset)), 'Missing web asset: ' + asset);
  });
});

// ── Turn rules (app/game-core.js) ──────────────────────────────────────────

const arcById = id => content.ARCS.find(arc => arc.id === id);

test('a confirmed choice reports the change actually applied, not the raw card numbers', function () {
  const state = core.createInitialState(() => 0.5);
  state.bars.publicApproval = 95;
  const { applied } = core.applyChoice(state, { text: 'Cut taxes', approval: 12, eco: -3 }, 'economy', false, 'Budget');

  assert.deepEqual(applied, { approval: 5, eco: -3 }); // +12 is capped at +9, then the bar stops at 100
  assert.equal(state.arcTriggerCounts.economy, 1);
  assert.deepEqual(state.definingChoices[0], { topic: 'ECONOMY', card: 'Budget', choice: 'Cut taxes' });
});

test('the end-screen summary keeps the three biggest applied changes in turn order and every arc met', function () {
  const state = core.createInitialState(() => 0.5);
  const play = (turn, choice) => { state.turn = turn; return core.applyChoice(state, choice, 'economy', false, 'Card ' + turn).applied; };
  play(1, { text: 'Small', approval: 2 });
  const big = play(2, { text: 'Big', approval: 9, eco: -9 });
  play(3, { text: 'Nothing', empathy: 5 });              // moves no bar: never a turning point
  play(4, { text: 'Medium', tension: 6 });
  state.bars.publicApproval = 99;
  assert.deepEqual(play(5, { text: 'Capped', approval: 9, party: 4 }), { approval: 1, party: 4 }); // size 5, not 13
  play(6, { text: 'Large', unrest: -8, party: -8 });

  const summary = core.runSummary(state);
  assert.deepEqual(summary.turningPoints.map(t => [t.turn, t.choice, t.size]), [[2, 'Big', 18], [4, 'Medium', 6], [6, 'Large', 16]]);
  assert.deepEqual(summary.turningPoints[0].applied, big);
  assert.equal(summary.turningPoints[0].topic, 'ECONOMY');
  assert.equal(summary.turningPoints[2].authority, state.bars.stateAuthority); // State Control right after that choice

  state.arcsTriggered = ['revolution', 'the_scandal'];
  state.arcsCompleted = ['the_scandal'];
  assert.deepEqual(core.runSummary(state).arcs, [
    { id: 'revolution', name: 'The Revolution', completed: false },
    { id: 'the_scandal', name: 'The Scandal', completed: true }
  ]);
});

test('offering to resign ends the run only when Approval is under 50 as you offer it', function () {
  const revolution = arcById('revolution');
  const resign = revolution.acts.flatMap(act => act.choices).find(choice => choice.resignation);

  // 45 on screen: "If Approval is below 50 they accept", even though the option itself adds Approval.
  const accepted = core.createInitialState(() => 0.5);
  accepted.activeArc = revolution;
  accepted.bars.publicApproval = 45;
  core.applyChoice(accepted, resign, 'arc', true, 'Revolution');
  assert.equal(accepted.resigned, true);
  assert.deepEqual(core.advanceArc(accepted, resign), { end: true });
  assert.equal(core.resolveEnding(accepted).title, 'The Resignation');

  const refused = core.createInitialState(() => 0.5);
  refused.activeArc = revolution;
  refused.bars.publicApproval = 50;
  core.applyChoice(refused, resign, 'arc', true, 'Revolution');
  assert.equal(refused.resigned, false);
  assert.deepEqual(core.advanceArc(refused, resign), { finished: true });
  assert.equal(refused.activeArc, null);
});

test('every Revolution option whose story says you leave office ends the run with The Resignation', function () {
  const revolution = arcById('revolution');
  const leaving = revolution.acts.flatMap(act => act.choices).filter(choice => choice.leavesOffice);
  assert.equal(leaving.length, 15);
  leaving.forEach(choice => {
    const state = core.createInitialState(() => 0.5);
    state.activeArc = revolution;
    state.bars.publicApproval = 90; // no vote: you simply leave
    core.applyChoice(state, choice, 'arc', true, 'Revolution');
    assert.deepEqual(core.advanceArc(state, choice), { end: true }, choice.text);
    assert.equal(core.resolveEnding(state).title, 'The Resignation', choice.text);
  });
  // Staying options in the same acts do not end the run.
  const stay = revolution.acts.flatMap(act => act.choices).find(choice => choice.text === 'Change your mind and stay');
  const state = core.createInitialState(() => 0.5);
  state.activeArc = revolution;
  core.applyChoice(state, stay, 'arc', true, 'Revolution');
  assert.deepEqual(core.advanceArc(state, stay), { finished: true });
});

test('during the Revolution a collapse of the Economy removes you', function () {
  const state = core.createInitialState(() => 0.5);
  state.activeArc = arcById('revolution');
  state.bars.economicState = 8;
  assert.deepEqual(core.advanceArc(state, { nextAct: 1 }), { end: true });
  assert.equal(core.resolveEnding(state).title, 'The Impeached');
});

test('a party revolt warns for three turns and removes you on the fourth', function () {
  const state = core.createInitialState(() => 0.5);
  state.bars.partyLoyalty = 5;
  for (let turn = 1; turn <= 3; turn++) {
    const notices = [];
    assert.equal(core.checkFailSafes(state, notices), false);
    assert.ok(notices.some(n => n.includes(['within 3 turns or', 'within 2 turns or', 'within 1 turn or'][turn - 1])), notices.join(' | '));
  }
  assert.equal(core.checkFailSafes(state, []), true);
  assert.equal(state.impeached, true);
});

test('an economic crisis warns first and only penalises a turn without recovery', function () {
  const recovered = core.createInitialState(() => 0.5);
  recovered.bars.economicState = 10;
  core.checkFailSafes(recovered, []);
  assert.equal(recovered.economyWarned, true);
  recovered.bars.economicState = 30;
  core.checkFailSafes(recovered, []);
  assert.equal(recovered.economyWarned, false);
  assert.equal(recovered.bars.economicState, 30);

  const collapsed = core.createInitialState(() => 0.5);
  collapsed.bars.economicState = 10;
  const notices = [];
  core.checkFailSafes(collapsed, notices);
  assert.ok(notices[0].includes('economy is failing'));
  assert.equal(collapsed.bars.economicState, 10);
  core.checkFailSafes(collapsed, notices);
  assert.deepEqual(collapsed.bars, { publicApproval: 20, internationalTension: 30, economicState: 50, stateAuthority: 30, partyLoyalty: 50 });
});

test('an Approval Crisis warns first, then costs Economy, Loyalty and State Control; State Control under 30 drains Loyalty', function () {
  const state = core.createInitialState(() => 0.5);
  state.bars.publicApproval = 0;
  const notices = [];
  core.checkFailSafes(state, notices);
  assert.ok(notices[0].includes('Approval is collapsing'));
  assert.equal(state.bars.publicApproval, 0);
  core.checkFailSafes(state, notices);
  assert.deepEqual(state.bars, { publicApproval: 50, internationalTension: 30, economicState: 45, stateAuthority: 30, partyLoyalty: 40 });

  const weak = core.createInitialState(() => 0.5);
  weak.bars.stateAuthority = 29;
  core.checkFailSafes(weak, []);
  assert.equal(weak.bars.partyLoyalty, 59);
});

test('the Energy Core is checked before the passive +1: empty means The Lazarus Protocol', function () {
  const empty = core.createInitialState(() => 0.5);
  empty.energy = 0;
  const step = core.nextTurn(empty);
  assert.equal(step.end, true);
  assert.equal(empty.energy, 0);
  empty.bars.stateAuthority = 95; // even a tyrant's station goes dark
  assert.equal(core.resolveEnding(empty).title, 'The Lazarus Protocol');

  const nearlyFull = core.createInitialState(() => 0.5);
  nearlyFull.energy = 99;
  assert.equal(core.nextTurn(nearlyFull).end, false);
  assert.equal(nearlyFull.energy, 100);
  core.nextTurn(nearlyFull);
  assert.equal(nearlyFull.energy, 100);
  assert.equal(nearlyFull.turn, 3);
});

test('a run ends after turn 40 unless a story arc is still running', function () {
  const state = core.createInitialState(() => 0.5);
  state.turn = 40;
  assert.equal(core.nextTurn(state).end, true);

  const inArc = core.createInitialState(() => 0.5);
  inArc.turn = 40;
  inArc.activeArc = arcById('legacy');
  assert.equal(core.nextTurn(inArc).end, false);
  assert.equal(inArc.turn, 41);
});

test('in shorter runs normal cards weigh more; arc acts and Energy do not', function () {
  const card = { approval: 6, energy: -4 };
  const full = core.createInitialState(() => 0.5, 40);
  const short = core.createInitialState(() => 0.5, 20);
  const medium = core.createInitialState(() => 0.5, 30);
  core.applyDeltas(full, card);
  core.applyDeltas(short, card);
  core.applyDeltas(medium, card);
  assert.equal(full.bars.publicApproval, 56);
  assert.equal(short.bars.publicApproval, 60);   // 6 x 1.7 = 10.2, rounded
  assert.equal(medium.bars.publicApproval, 58);  // 6 x 1.25 = 7.5, rounded
  assert.equal(short.energy, 96);

  const capped = core.createInitialState(() => 0.5, 20);
  core.applyDeltas(capped, { approval: 12 });
  assert.equal(capped.bars.publicApproval, 65); // the +-9 cap grows too: 9 x 1.7, rounded to 15

  const inArc = core.createInitialState(() => 0.5, 20);
  inArc.activeArc = arcById('legacy');
  core.applyDeltas(inArc, { approval: 6 });
  assert.equal(inArc.bars.publicApproval, 56);
});

test('a run can last 20, 30 or 40 turns and the Legacy arc opens on its last turn', function () {
  assert.equal(core.createInitialState(() => 0.5).maxTurns, 40);
  assert.equal(core.createInitialState(() => 0.5, 25).maxTurns, 40);

  const short = core.createInitialState(() => 0.5, 20);
  short.turn = 19;
  assert.equal(core.nextTurn(short).arcStarted.id, 'legacy');
  assert.equal(short.turn, 20);
  short.activeArc = null; // the arc was played out
  assert.equal(core.nextTurn(short).end, true);
});

test('story arcs: the Revolution rallies Approval, Convergence waits for turn 6, three arcs at most', function () {
  const revolt = core.createInitialState(() => 0.5);
  revolt.bars.stateAuthority = 20;
  revolt.bars.publicApproval = 5;
  const notices = [];
  assert.equal(core.checkArcTriggers(revolt, notices).id, 'revolution');
  assert.equal(revolt.bars.publicApproval, 20);
  assert.ok(notices[0].includes('rally'));

  const tense = core.createInitialState(() => 0.5);
  tense.bars.internationalTension = 99;
  tense.turn = 5;
  assert.equal(core.checkArcTriggers(tense, []), null);
  tense.turn = 6;
  assert.equal(core.checkArcTriggers(tense, []).id, 'convergence_route');

  const veteran = core.createInitialState(() => 0.5);
  veteran.arcsCompleted = ['the_scandal', 'revolution', 'legacy'];
  veteran.turn = 10;
  veteran.bars.internationalTension = 99;
  assert.equal(core.checkArcTriggers(veteran, []), null);
});

test('cards do not repeat until their topic runs out, and Approval 80+ halves Approval gains', function () {
  const state = core.createInitialState(() => 0.5);
  state.topicQueue = state.topicQueue.map(() => 'economy');
  const pool = content.CARDS.economy;
  const seen = new Set();
  for (let i = 0; i < pool.length; i++) seen.add(core.drawCard(state, () => 0.99).card.title);
  assert.equal(seen.size, pool.length);
  core.drawCard(state, () => 0);
  assert.equal(state.cardHistory.economy.length, 1); // the topic ran out and started over

  state.bars.publicApproval = 85;
  let checked = 0;
  for (let i = 0; i < pool.length; i++) {
    const { card } = core.drawCard(state, () => 0);
    const original = pool.find(c => c.title === card.title);
    card.choices.forEach((choice, k) => {
      const before = original.choices[k].approval;
      if (before > 0) { assert.equal(choice.approval, Math.ceil(before / 2)); checked++; }
    });
  }
  assert.ok(checked > 0);
});

test('gift cards appear once, and low Party Loyalty can lock two of four options', function () {
  const state = core.createInitialState(() => 0.5);
  state.bars.internationalTension = 5;
  assert.equal(core.giftCard(state, () => 0).title, 'The Golden Standard');
  assert.equal(core.giftCard(state, () => 0), null);

  state.bars.partyLoyalty = 30;
  assert.deepEqual(core.partyLock(state, 4, () => 0), []);
  state.bars.partyLoyalty = 5;
  const locked = core.partyLock(state, 4, () => 0);
  assert.equal(locked.length, 2);
  assert.notEqual(locked[0], locked[1]);
  assert.deepEqual(core.partyLock(state, 3, () => 0), []);
});

test('the last Convergence act depends on Tension and picks the matching ending', function () {
  const convergence = arcById('convergence_route');
  const last = convergence.acts[convergence.acts.length - 1];

  const calm = core.createInitialState(() => 0.5);
  calm.activeArc = convergence;
  calm.bars.internationalTension = 40;
  const peace = core.resolveAct(last, calm).choices;
  assert.deepEqual(peace.map(c => c.text), ['The Peacemaker Ending.']);
  const step = core.advanceArc(calm, peace[0]);
  assert.equal(step.end, true);
  assert.equal(core.resolveEnding(calm, step.override).title, 'The Peacemaker');

  const war = core.createInitialState(() => 0.5);
  war.activeArc = convergence;
  war.bars.internationalTension = 70;
  war.bars.publicApproval = 40;
  const wage = core.resolveAct(last, war).choices.find(c => c.text === 'WAGE WAR');
  core.applyChoice(war, wage, 'arc', true, 'Ultimatum');
  assert.equal(war.impeached, true);
  assert.equal(core.resolveEnding(war, core.advanceArc(war, wage).override).title, 'The Impeached');
});

test('a run that ends early says why', function () {
  const broke = core.createInitialState(() => 0.5);
  broke.bars.economicState = 5;
  assert.equal(core.nextTurn(broke).end, true);
  assert.equal(broke.endedBy, 'economy');

  const revolt = core.createInitialState(() => 0.5);
  revolt.bars.partyLoyalty = 5;
  for (let turn = 1; turn <= 3; turn++) assert.equal(core.nextTurn(revolt).end, false);
  assert.equal(core.nextTurn(revolt).end, true);
  assert.equal(revolt.endedBy, 'party');

  const toppled = core.createInitialState(() => 0.5);
  toppled.activeArc = arcById('revolution');
  toppled.bars.publicApproval = 0;
  assert.equal(core.advanceArc(toppled, {}).end, true);
  assert.equal(toppled.endedBy, 'revolution');

  const full = core.createInitialState(() => 0.5, 20);
  full.turn = 20;
  full.bars.economicState = 5; // the last turn was played: the term was not cut short
  assert.equal(core.nextTurn(full).end, true);
  assert.equal(full.endedBy, null);
});

test('an economic collapse ends as The Bankrupt only where the old ending praised the term', function () {
  const endingOf = (bars, endedBy) => {
    const state = core.createInitialState(() => 0.5);
    Object.assign(state.bars, { economicState: 4 }, bars);
    state.endedBy = endedBy;
    return core.resolveEnding(state).title;
  };
  const CASES = [
    [{ publicApproval: 50 }, 'The Neutral', 'The Bankrupt'],
    [{ publicApproval: 20 }, 'The Survivor', 'The Bankrupt'],
    [{ publicApproval: 80 }, 'The Populist', 'The Populist'],
    [{ publicApproval: 80, partyLoyalty: 10 }, 'The Martyr', 'The Martyr'],
    [{ stateAuthority: 90 }, 'The Tyrant', 'The Tyrant']
  ];
  CASES.forEach(([bars, otherwise, collapsed]) => {
    assert.equal(endingOf(bars, null), otherwise);
    assert.equal(endingOf(bars, 'economy'), collapsed);
  });
});

test('a saved run continues exactly where it stopped', function () {
  const dice = seed => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const play = (state, random, turns) => {
    const seen = [];
    for (let n = 0; n < turns; n++) {
      const { card, topic } = core.drawCard(state, random);
      seen.push(card.title, core.applyChoice(state, card.choices[n % 4], topic, false, card.title).applied);
      core.nextTurn(state);
    }
    return seen;
  };
  const state = core.createInitialState(dice(7), 30);
  play(state, dice(8), 5);
  const view = { played: 60000, locked: [1, 3], topic: 'war', card: core.drawCard(state, dice(9)).card };
  const saved = core.unpackRun(core.packRun(state, view));
  assert.deepEqual(saved.view, view);
  assert.deepEqual(play(saved.state, dice(10), 5), play(state, dice(10), 5));

  // In a story arc the arc comes back with its acts and rules, and a confirmed choice stays confirmed.
  const arc = core.createInitialState(dice(1));
  arc.activeArc = arcById('the_scandal');
  arc.activeArcActIndex = 2;
  const pending = { isArc: true, effectiveChoice: { text: 'Go on', nextAct: 4 } };
  const back = core.unpackRun(core.packRun(arc, { pending }));
  assert.equal(back.state.activeArc, arcById('the_scandal'));
  assert.deepEqual(core.advanceArc(back.state, back.view.pending.effectiveChoice), { act: 4 });
});

test('a missing, broken or older save is ignored', function () {
  const state = core.createInitialState(() => 0.5);
  const good = JSON.parse(core.packRun(state, { card: { choices: [{}] }, topic: 'war', locked: [] }));
  assert.ok(core.unpackRun(JSON.stringify(good)));
  const change = edit => { const copy = JSON.parse(JSON.stringify(good)); edit(copy); return JSON.stringify(copy); };
  [null, '', 'null', '{}', '{"version":1', 'hello',
    change(s => { s.version = 0; }), change(s => { delete s.state; }), change(s => { delete s.view.card; }),
    change(s => { s.state.activeArc = 'no_such_arc'; }), change(s => { s.state.activeArc = 'legacy'; s.state.activeArcActIndex = 99; })
  ].forEach(text => assert.equal(core.unpackRun(text), null, String(text).slice(0, 60)));
});

// ── Vietnamese (app/i18n.js + data/vi-*.js) ─────────────────────────────────

const i18n = require('../app/i18n.js');
require('../data/vi-common.js');
require('../data/vi-solo-ui.js');
require('../data/vi-solo-content.js');

// Opens app/i18n.js the way a page does, with an address and what the browser remembers (nothing when storage is blocked).
function visit(address, memory) {
  const page = { address, reloads: 0 };
  const context = {
    URL,
    URLSearchParams,
    location: {
      href: address,
      search: new URL(address).search,
      reload() { page.reloads++; },
      replace(next) { page.address = String(next); }
    },
    get localStorage() {
      if (!memory) throw new Error('storage is blocked');
      return { getItem: key => (key in memory ? memory[key] : null), setItem(key, value) { memory[key] = value; } };
    },
    document: { readyState: 'complete', documentElement: {}, body: {}, addEventListener() {} }
  };
  context.window = context;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../app/i18n.js'), 'utf8'), context);
  page.lang = context.TheOvalI18n.lang;
  page.setLang = context.TheOvalI18n.setLang;
  return page;
}

test('a link can ask for English or Vietnamese and nothing else; the language buttons still win', function () {
  const site = 'https://example.org/the-oval/';
  const memory = {};
  assert.equal(visit(site, memory).lang, 'vi');
  assert.equal(visit(site + '?lang=en', memory).lang, 'en');
  assert.equal(visit(site + 'world.html', memory).lang, 'en'); // remembered on the next page
  assert.equal(visit(site + 'world.html?room=ABCD&lang=vi', memory).lang, 'vi');
  assert.equal(visit(site + '?lang=en').lang, 'en');
  ['fr', 'EN', '', 'en ', 'en,vi', '<b>en</b>'].forEach(other => {
    const link = site + '?lang=' + encodeURIComponent(other);
    assert.equal(visit(link, {}).lang, 'vi', other);
    assert.equal(visit(link, { 'oval.lang': 'en' }).lang, 'en', other);
  });

  // The button changes the address too, or the old link would bring its language back after the reload.
  const opened = visit(site + 'feedback.html?lang=en&room=ABCD#privacy', memory);
  opened.setLang('vi');
  assert.equal(opened.address, site + 'feedback.html?lang=vi&room=ABCD#privacy');
  assert.equal(visit(opened.address, memory).lang, 'vi');
  const plain = visit(site, memory);
  plain.setLang('en');
  assert.deepEqual([plain.address, plain.reloads, memory['oval.lang']], [site, 1, 'en']);
});

test('every solo story text has a Vietnamese translation', function () {
  i18n._setLangForTests('vi');
  const missing = [];
  const check = text => { if (typeof text === 'string' && text.trim() && !i18n.has(text)) missing.push(text); };
  const fields = ['text', 'outcome', 'outcomeAccepted', 'outcomeRefused'];
  Object.values(content.CARDS).flat().forEach(card => {
    check(card.title); check(card.body);
    card.choices.forEach(c => fields.forEach(f => check(c[f])));
  });
  const states = [40, 70].flatMap(tension => [40, 60].map(approval => ({ bars: { internationalTension: tension, publicApproval: approval } })));
  content.ARCS.forEach(arc => {
    check(arc.name);
    check(arc.name.toUpperCase());
    arc.acts.forEach(raw => states.forEach(state => {
      const act = core.resolveAct(raw, state);
      check(act.tag); check(act.title); check(act.body);
      act.choices.forEach(c => fields.forEach(f => check(c[f])));
    }));
  });
  content.ENDINGS.forEach(e => ['title', 'tagline', 'narrative', 'profile'].forEach(f => check(e[f])));
  Object.values(content.GIFTS).forEach(g => { check(g.title); check(g.body); g.choices.forEach(c => fields.forEach(f => check(c[f]))); });
  assert.deepEqual([...new Set(missing)].slice(0, 5), []);
});

test('every first-game tip and its buttons have Vietnamese, and the first one names the bars on the page', function () {
  i18n._setLangForTests('vi');
  const tips = require('../app/tips.js');
  const bars = [...fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').matchAll(/class="bar-label"><span>([^<]+)</g)].map(label => label[1]);
  assert.equal(bars.length, 6);
  bars.forEach(bar => assert.ok(tips.TIPS['solo-bars'].includes(bar), bar));
  Object.values(tips.TIPS).concat(['First game tip', 'Got it', 'Turn off tips', 'Show tips again', 'Tips are on again'])
    .forEach(text => assert.ok(i18n.has(text), text));
});

test('an outcome that says the Economy gains or loses matches what the card does', function () {
  const up = /Economy (rises|spikes|grows|gains)/;
  const down = /Economy (falls|drops|pays)|(costs?|drains|hurts?) the Economy/;
  const wrong = Object.values(content.CARDS).flat().flatMap(card => card.choices
    .filter(c => (up.test(c.outcome) && c.eco < 0) || (down.test(c.outcome) && c.eco > 0)).map(c => card.title + ': ' + c.outcome));
  assert.deepEqual(wrong, []);
});

test('every card topic, gift, story arc and ending has its own illustration, and the window follows the run', function () {
  const art = require('../app/oval-art.js');
  content.ENDINGS.forEach(e => {
    assert.ok(art.SEALS[e.id], e.id);
    assert.doesNotMatch(art.endingSeal(e.id), /NaN|undefined/);
  });
  Object.keys(content.CARDS).concat('gift', content.ARCS.map(a => a.id)).forEach(kind => {
    assert.ok(art.SCENES[kind], kind);
    assert.match(art.sceneArt(kind, 'Any title'), /^<svg [\s\S]*<\/svg>$/);
    assert.doesNotMatch(art.sceneArt(kind, 'Any title'), /NaN|undefined/);
  });
  const calm = art.windowState({ bars: { internationalTension: 10, economicState: 80, publicApproval: 90 }, energy: 100 });
  const crisis = art.windowState({ bars: { internationalTension: 95, economicState: 10, publicApproval: 5 }, energy: 15 });
  assert.ok(crisis.hostile > calm.hostile && crisis.traders < calm.traders && crisis.lights < calm.lights && crisis.lamps < calm.lamps);
});

test("the Thanh's City sign links back to this building and to the other products, in Vietnamese", function () {
  i18n._setLangForTests('vi');
  const city = require('../app/city.js');
  ["Part of Thanh's City", "Also in Thanh's City"].forEach(text => assert.ok(i18n.has(text), text));
  assert.equal(city.cityLink, 'https://thanhcity.onrender.com/#cong-vien-giai-tri');
  assert.equal(city.others.length, city.CITY.products.length - 1);
  assert.ok(city.others.every(p => p.name !== 'The Oval' && /^https:\/\//.test(p.url)));
});

test('the solo rules messages and endings read in Vietnamese', function () {
  i18n._setLangForTests('vi');
  const state = core.createInitialState(() => 0.5);
  state.bars.partyLoyalty = 5;
  state.bars.economicState = 10;
  const notices = [];
  for (let turn = 1; turn <= 3; turn++) core.checkFailSafes(state, notices);
  notices.push('⚡ Arc triggered: The Revolution');
  notices.forEach(n => assert.notEqual(i18n.t(n), n, n));
  assert.equal(i18n.t('⚡ Arc triggered: The Revolution'), '⚡ Tuyến truyện bắt đầu: Cuộc cách mạng');
  assert.equal(i18n.t('Short-term gains for Public Approval, Party Loyalty come with pressure on Economic State.'),
    'Lợi ích trước mắt cho Dân ủng hộ, Lòng trung thành của Đảng đi kèm áp lực lên Kinh tế.');
  // The Convergence ending shows the scenario sentence on its own.
  const war = content.ARCS.find(a => a.id === 'convergence_route').acts.slice(-1)[0];
  const wage = core.resolveAct(war, { bars: { internationalTension: 70, publicApproval: 60 } }).choices[0];
  const ending = core.resolveEnding(core.createInitialState(() => 0.5), wage);
  assert.equal(i18n.t(ending.title), 'Kẻ hiếu chiến');
  // End-screen summary.
  ['Continue your term', 'Starting a new term replaces it.', 'Save and leave', 'Turn 7 / 20', 'The economy collapsed and took your term with it.',
    'Your own party voted you out of office.', 'The revolution drove you out of office.', 'Your term is over', 'Remembered as', 'New ending', 'You can now wear it as a title in', 'Reached', 'Endings reached: 3 / 14', 'The station you leave behind', 'Turning Points', 'Story Arcs Met', 'Completed', 'Unfinished', 'No choice moved the bars this run.', 'No story arc this run.']
    .forEach(text => assert.ok(i18n.has(text), text));
  assert.equal(i18n.t('Turn 12'), 'Lượt 12');
  assert.equal(i18n.t('ECONOMY · Budget'), i18n.t('ECONOMY') + ' · ' + i18n.t('Budget'));
  assert.ok(i18n.has(ending.narrative.split('</b>')[0].replace('<b>', '')));
  i18n._setLangForTests('en');
  assert.equal(i18n.t('The Tyrant'), 'The Tyrant');
  i18n._setLangForTests('vi');
});

// ── How the game presents itself: page heads, link previews, the share text ──

const { loadGame } = require('../tools/sim/oval.js');

test('every page has a title without a version, a description and an icon; both modes have a link preview', function () {
  i18n._setLangForTests('vi');
  const root = path.join(__dirname, '..');
  ['index.html', 'world.html', 'feedback.html'].forEach(page => {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    const meta = name => (html.match(`<meta (?:name|property)="${name}" content="([^"]*)">`) || [])[1];
    const link = rel => (html.match(`<link rel="${rel}" href="([^"]*)"`) || [])[1];
    const picture = file => {
      const png = fs.readFileSync(path.join(root, file));
      assert.equal(png.toString('latin1', 1, 4), 'PNG', file);
      return [png.readUInt32BE(16), png.readUInt32BE(20)];
    };
    const title = html.match(/<title>(.*)<\/title>/)[1];
    assert.doesNotMatch(title, /\d\.\d/, page);
    if (page !== 'world.html') assert.ok(i18n.has(title), title); // its dictionary is not loaded here
    assert.ok(meta('description'), page);
    assert.ok(link('icon'), page + ' has no icon');
    assert.deepEqual(picture(link('icon')), [192, 192]);
    assert.equal(link('apple-touch-icon'), link('icon'));
    if (page === 'feedback.html') return;
    assert.equal(meta('og:title'), title);
    assert.equal(meta('og:description'), meta('description'));
    const [, file] = meta('og:image').match(/^https:\/\/thanhtq2701-alt\.github\.io\/the-oval\/(web\/.+)$/);
    assert.deepEqual(picture(file), [1200, 630]);
    assert.equal(meta('twitter:card'), 'summary_large_image');
  });
});

test('the share text tells how this run ended, in the language on screen, and links to the game', function () {
  const game = loadGame();
  const { context } = game;
  let post;
  context.open = address => { post = new URL(address).searchParams; };
  context.startGame('normal', 20);
  const run = game.state();
  run.turn = 9;
  run.bars.publicApproval = 62.5;
  run.bars.economicState = 48;
  context.showEndScreen();
  const share = context.document.getElementById('end-screen').innerHTML.match(/onclick="(shareToX\(.*?\))"/)[1];

  vm.runInContext(share, context);
  assert.equal(post.get('text'), `I ruled The Oval for 9 turns and got the ending “${game.ending}” (Approval 63, Economy 48). Which ending would you get? #TheOval`);
  assert.equal(post.get('url'), 'https://fleet-council.onrender.com/');

  i18n._setLangForTests('vi');
  context.TheOvalI18n = i18n;
  vm.runInContext(share, context);
  assert.equal(post.get('text'), `Mình đã chỉ huy The Oval 9 lượt và nhận kết thúc “${i18n.t(game.ending)}” (Ủng hộ 63, Kinh tế 48). Bạn sẽ nhận kết thúc nào? #TheOval`);
  assert.equal(post.get('url'), 'https://fleet-council.onrender.com/?lang=vi');
});

// ── The solo page: warnings, hint lines, numbers and keys (app/client.js) ────

test('a crisis warning stands above the situation until the next turn; nothing floats over the options', function () {
  const game = loadGame();
  const { context } = game;
  // What a message box of the page holds: messages are appended, and writing its HTML empties it.
  const messages = id => {
    const texts = [];
    const box = context.document.getElementById(id);
    box.appendChild = note => { texts.push(note.textContent); };
    Object.defineProperty(box, 'innerHTML', { set() { texts.length = 0; } });
    return texts;
  };
  const standing = messages('notices');
  const floating = messages('notif');
  const play = bars => {
    const { el } = game.options()[0];
    game.click(el);
    game.click(el);
    Object.assign(game.state().bars, bars);
    context.continueAfterChoice();
    game.flush();
  };
  context.startGame('normal', 40);
  play({ partyLoyalty: 5, publicApproval: 0, economicState: 60 });
  assert.ok(standing.some(text => text.startsWith('⚠ Party revolt brewing')), standing.join(' | '));
  assert.ok(standing.some(text => text.startsWith('⚠ Approval is collapsing')), standing.join(' | '));
  assert.deepEqual(floating.filter(text => text.startsWith('⚠')), []);
  play({ partyLoyalty: 60, publicApproval: 50, economicState: 60, stateAuthority: 50, internationalTension: 30 });
  assert.deepEqual(standing, []);

  // The Party closes two options of the next card.
  game.state().bars.partyLoyalty = 1;
  vm.runInContext('Math', context).random = () => 0;
  context.renderNextCard();
  assert.deepEqual(standing, ['⚠ Warning: Low Party Loyalty restricted your options.']);

  // A new run starts without the messages and the tip of the last one.
  let tipsClosed = 0;
  context.TheOvalTips = { show() {}, clear() { tipsClosed++; } };
  context.restartGame();
  context.startGame('normal', 20);
  assert.deepEqual([standing.length, tipsClosed], [0, 1]);
  context.showEndScreen();
  assert.equal(tipsClosed, 2);
});

test('a tip goes when the game moves on: to the result, then to the next situation', function () {
  const game = loadGame();
  const { context } = game;
  const calls = [];
  context.TheOvalTips = { show(id) { calls.push(id); }, clear() { calls.push('close'); } };
  context.startGame('normal', 20);
  const { el } = game.options()[0];
  game.click(el);
  assert.deepEqual(calls.splice(0), ['solo-bars', 'solo-card']);
  game.click(el);
  assert.deepEqual(calls.splice(0), ['close', 'solo-result']);
  context.continueAfterChoice();
  assert.deepEqual(calls, ['close']);
});

test('the hint lines name the bars as the page does and appear only when their rule applies', function () {
  i18n._setLangForTests('vi');
  const game = loadGame();
  const { bars } = game.state();
  const box = game.context.document.getElementById('active-directives');
  const shown = () => (box.style.display === 'none' ? [] : [...box.innerHTML.matchAll(/<\/span> ([^<]+)<\/div>/g)].map(line => line[1]));
  const hints = topic => {
    game.context.renderCard(content.CARDS.war[0], topic);
    return shown();
  };
  const starts = lines => lines.map(line => line.split(' is ')[0]).join();
  Object.assign(bars, { publicApproval: 80, stateAuthority: 80, partyLoyalty: 80 });
  assert.equal(starts(hints('war')), 'Public Approval,State Control');
  assert.equal(starts(hints('scandal')), 'Public Approval,State Control,Party Loyalty');
  const lines = hints('scandal');
  assert.deepEqual(hints('gift'), []); // a gift is not changed by the bars
  assert.equal(hints('scandal').length, 3);
  game.context.renderArcAct(content.ARCS.find(arc => arc.id === 'legacy'), 0);
  assert.deepEqual(shown(), []); // neither is an act of a story arc
  Object.assign(bars, { publicApproval: 79, stateAuthority: 29, partyLoyalty: 79 });
  assert.equal(starts(hints('gift')), 'State Control');
  lines.concat(hints('war')).forEach(line => assert.ok(i18n.has(line), line));
});

test('bars and changes are shown as whole numbers, also when the Convergence Route leaves halves', function () {
  const game = loadGame();
  const { context } = game;
  context.startGame('normal', 20);
  const run = game.state();
  Object.assign(run.bars, { economicState: 96.5, publicApproval: 24.5 });
  run.energy = 62.5;
  run.turningPoints = [{ turn: 3, topic: 'ARC', card: 'Any', choice: 'Any', applied: { approval: 37.5, tension: -37.5, energy: -2 }, authority: 50 }];
  context.updateHUD(false);
  const shown = id => context.document.getElementById(id).textContent;
  assert.deepEqual(['val-eco', 'val-approval', 'val-energy'].map(shown).join(), '97,25,63');
  context.showEndScreen();
  const html = context.document.getElementById('end-screen').innerHTML;
  assert.deepEqual([...html.matchAll(/<b>([+-][^<]*)<\/b>/g)].map(change => change[1]).join(), '+38,-38,-2');
  assert.deepEqual([...html.matchAll(/class="bar-val">([^<]*)</g)].filter(value => value[1].includes('.')), []);
  assert.ok(html.includes('<span>Economy</span>'));
});

test('F opens the cheat box but leaves Ctrl+F to the browser, and FULLUNLOCK opens every file', function () {
  i18n._setLangForTests('vi');
  const { context } = loadGame();
  const { document } = context;
  let shown = false;
  let returned = 0;
  document.getElementById('cheat-input').classList = { add() { shown = true; }, remove() { shown = false; }, contains: () => shown };
  document.getElementById('settings').open = false;
  document.activeElement = { focus() { returned++; } };
  // True when the browser keeps the key for itself.
  const press = (key, more) => {
    let kept = true;
    context.onKey(Object.assign({ key, target: {}, preventDefault() { kept = false; } }, more));
    return kept;
  };
  assert.deepEqual([press('f', { ctrlKey: true }), press('f', { metaKey: true }), press(undefined), shown], [true, true, true, false]);
  assert.deepEqual([press('F'), shown], [false, true]);
  press('Escape');
  assert.deepEqual([shown, returned], [false, 1]); // the keyboard goes on from where it was
  document.getElementById('settings').open = true;
  press('f');
  assert.equal(shown, false);

  context.handleCheat({ key: 'Enter', target: { value: 'fullunlock' } });
  const html = document.getElementById('gallery').innerHTML;
  const files = html.match(/<details[^>]*>/g);
  assert.ok(files.length > 100);
  assert.deepEqual(files.filter(file => !/ open>$/.test(file)), []);
  const triggers = [...html.matchAll(/Trigger Condition:<\/b> <span>([^<]*)</g)].map(trigger => trigger[1].replace('&lt;', '<'));
  assert.equal(triggers.length, content.ARCS.length);
  triggers.forEach(trigger => assert.ok(i18n.has(trigger) && !trigger.includes('Authority'), trigger));
});

// ── GitHub Pages: a copy of the site without the game server ────────────────

test('play counters go to the game server; from GitHub Pages or a file nothing is sent', function () {
  const sentFrom = address => {
    const routes = [];
    const { context } = loadGame();
    context.location = new URL(address);
    context.fetch = route => { routes.push(route); return Promise.resolve(); };
    context.startGame('normal', 20);
    return routes;
  };
  assert.deepEqual(sentFrom('https://fleet-council.onrender.com/'), ['api/stats']);
  assert.deepEqual(sentFrom('http://localhost:8080/index.html'), ['api/stats']);
  assert.deepEqual(sentFrom('https://example.github.io/the-oval/?lang=en'), []);
  assert.deepEqual(sentFrom('file:///C:/the-oval/index.html'), []);
});

test('the feedback form is there where a message can arrive; GitHub Pages links to it, in the same language', function () {
  const html = fs.readFileSync(path.join(__dirname, '../feedback.html'), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const formAt = address => {
    const form = { addEventListener(type) { this.waitsFor = type; }, querySelector: () => ({}) };
    const document = { getElementById: id => (id === 'feedback-form' ? form : { addEventListener() {} }) };
    vm.runInNewContext(script, { document, location: new URL(address), TheOvalI18n: { lang: 'en' } });
    return form;
  };
  const own = formAt('https://fleet-council.onrender.com/feedback.html');
  assert.deepEqual([own.waitsFor, own.innerHTML], ['submit', undefined]);
  const copy = formAt('https://example.github.io/the-oval/feedback.html');
  assert.equal(copy.waitsFor, undefined);
  assert.ok(copy.innerHTML.includes('href="https://fleet-council.onrender.com/feedback.html?lang=en"'));
  assert.ok(i18n.has(copy.innerHTML.replace(/<[^>]*>/g, '')));
});
