// Fleet Council room: lobby, phases, timers, bots and per-player snapshots.
// The same class runs on the Node server (online play) and in the browser (practice mode).
// Time is always passed in, so the room never reads a clock by itself.
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const content = isNode ? require('../data/world-content.js') : root.FleetCouncilContent;
  const core = isNode ? require('./world-core.js') : root.FleetCouncilCore;
  const { WORLD_TEMPLATES, SPECIAL_CARDS, SIGNALS, SITUATIONS, BUILDINGS, TITLES } = content;

  const REPORT_MS = 12000;
  const STATION_GRACE_MS = 8000; // once every vote is in, this long to use your station
  const HOST_AWAY_MS = 30000; // how long pilots wait for a host who went away before one of them takes over
  const NAME_MAX = 16;
  const BOT_NAMES = ['Unit-7', 'Astra', 'Kepler', 'Halley', 'Nyx', 'Cosmo', 'Lumen', 'Vesta', 'Orbit', 'Quasar'];

  const DEFAULT_SETTINGS = { worldCount: 2, maxTurns: 10, voteSeconds: 45 };
  const ALLOWED = { worldCount: [2, 3, 4], maxTurns: [6, 10, 14], voteSeconds: [30, 45, 75] };

  function cleanName(name) {
    const text = String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, NAME_MAX);
    return text || 'Pilot';
  }

  class Room {
    constructor(options) {
      this.code = options.code;
      this.seed = options.seed >>> 0 || 1;
      this.makeToken = options.makeToken || (() => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2));
      this.onChange = options.onChange || (() => {});
      this.onMatchEnd = options.onMatchEnd || (() => {});
      this.players = new Map();
      this.hostId = null;
      this.hostAwaySince = null;
      this.settings = Object.assign({}, DEFAULT_SETTINGS);
      this.phase = 'lobby';
      this.deadline = null;
      this.match = null;
      this.version = 0;
      this.signals = [];
      this.botPlans = new Map();
      this.nextId = 1;
      this.lastActivity = options.now || 0;
      this.botRng = { rngState: (this.seed ^ 0x9e3779b9) | 0 };
    }

    // ── Membership ─────────────────────────────────────────────────────────

    activeWorldIds() {
      return WORLD_TEMPLATES.slice(0, this.settings.worldCount).map(w => w.id);
    }

    worldMembers(worldId) {
      return [...this.players.values()].filter(p => p.worldId === worldId);
    }

    smallestWorld() {
      const ids = this.activeWorldIds().filter(id => this.worldMembers(id).length < core.MAX_MEMBERS);
      ids.sort((a, b) => this.worldMembers(a).length - this.worldMembers(b).length);
      return ids[0] || null;
    }

    uniqueName(name) {
      const taken = new Set([...this.players.values()].map(p => p.name.toLowerCase()));
      if (!taken.has(name.toLowerCase())) return name;
      for (let i = 2; ; i++) {
        const candidate = name.slice(0, NAME_MAX - 3) + ' ' + i;
        if (!taken.has(candidate.toLowerCase())) return candidate;
      }
    }

    // `account` is the server's key for a PIN-protected pilot name (null for guests and bots).
    addPlayer(name, now, bot, worldId, account) {
      const target = worldId || this.smallestWorld();
      if (!target) throw new core.GameError('Every world is full (4 per world).');
      if (!this.activeWorldIds().includes(target)) throw new core.GameError('Unknown world.');
      if (this.worldMembers(target).length >= core.MAX_MEMBERS) throw new core.GameError('That world is full.');
      const player = {
        id: 'p' + (this.nextId++),
        name: this.uniqueName(cleanName(name)),
        token: bot ? null : this.makeToken(),
        bot: !!bot,
        account: account || null,
        worldId: target,
        connections: 0,
        ready: false
      };
      this.players.set(player.id, player);
      if (!bot && !this.hostId) this.hostId = player.id;
      if (this.match) {
        core.addPlayer(this.match, { id: player.id, name: player.name, bot: player.bot, worldId: player.worldId });
        if (bot && this.phase === 'vote') this.planBot(player, now);
      }
      this.touch(now);
      return player;
    }

    join(name, now, account) {
      return this.addPlayer(name, now, false, null, account);
    }

    playerByToken(token) {
      if (!token) return null;
      return [...this.players.values()].find(p => p.token === token) || null;
    }

    // Lets a registered pilot continue on another device without a second seat.
    playerByAccount(account) {
      if (!account) return null;
      return [...this.players.values()].find(p => p.account === account && !p.left) || null;
    }

    // ── Saving and restoring ───────────────────────────────────────────────
    // Times are stored relative to `now`, so a restored room resumes its timers
    // where they stopped instead of expiring during the downtime.

    toJSON(now) {
      return {
        format: 1,
        code: this.code,
        seed: this.seed,
        settings: this.settings,
        phase: this.phase,
        deadlineLeft: this.deadline === null ? null : Math.max(0, this.deadline - now),
        match: this.match,
        version: this.version,
        signals: this.signals,
        nextId: this.nextId,
        hostId: this.hostId,
        botRng: this.botRng,
        players: [...this.players.values()].map(p => Object.assign({}, p, { connections: 0 })),
        botPlans: [...this.botPlans].map(([id, at]) => [id, Math.max(0, at - now)])
      };
    }

    static fromJSON(data, options, now) {
      const room = new Room(Object.assign({}, options, { code: data.code, seed: data.seed, now }));
      room.settings = data.settings;
      room.phase = data.phase;
      room.deadline = data.deadlineLeft === null ? null : now + data.deadlineLeft;
      room.match = data.match;
      room.version = data.version;
      room.signals = data.signals || [];
      room.nextId = data.nextId;
      room.hostId = data.hostId;
      room.botRng = data.botRng;
      room.players = new Map(data.players.map(p => [p.id, p]));
      room.botPlans = new Map(data.botPlans.map(([id, left]) => [id, now + left]));
      return room;
    }

    setConnected(playerId, delta, now) {
      const player = this.players.get(playerId);
      if (!player) return;
      player.connections = Math.max(0, player.connections + delta);
      this.touch(now);
    }

    removePlayer(playerId, now) {
      const player = this.players.get(playerId);
      if (!player) return;
      if (this.phase === 'lobby') {
        this.players.delete(playerId);
      } else {
        player.connections = 0;
        player.left = true;
      }
      if (this.hostId === playerId) {
        const next = [...this.players.values()].find(p => !p.bot && !p.left && p.id !== playerId);
        this.hostId = next ? next.id : null;
      }
      this.touch(now);
    }

    humans() {
      return [...this.players.values()].filter(p => !p.bot && !p.left);
    }

    touch(now) {
      if (typeof now === 'number') this.lastActivity = now;
      this.version++;
      this.onChange(this);
    }

    // ── Commands ───────────────────────────────────────────────────────────

    command(playerId, type, payload, now) {
      const player = this.players.get(playerId);
      if (!player) return { ok: false, error: 'You are not in this room.' };
      payload = payload || {};
      try {
        const result = this.dispatch(player, type, payload, now);
        this.touch(now);
        return { ok: true, result: result || null };
      } catch (error) {
        if (error instanceof core.GameError) return { ok: false, error: error.message };
        throw error;
      }
    }

    requireHost(player) {
      if (player.id !== this.hostId) throw new core.GameError('Only the host can do that.');
    }

    requirePhase(...phases) {
      if (!phases.includes(this.phase)) throw new core.GameError('Not available right now.');
    }

    dispatch(player, type, payload, now) {
      const m = this.match;
      switch (type) {
        case 'signal': {
          const text = Number.isInteger(payload.index) && SIGNALS[payload.index];
          if (!text) throw new core.GameError('Unknown signal.');
          const last = this.signals[this.signals.length - 1];
          if (last && last.playerId === player.id && now - last.at < 3000) throw new core.GameError('Slow down a little.');
          this.signals.push({ playerId: player.id, name: player.name, worldId: player.worldId, text, at: now });
          if (this.signals.length > 30) this.signals.shift();
          return null;
        }
        // A title from the solo story, or none. The endings live in the pilot's browser, so this is taken
        // on trust: a title changes nothing in the match.
        case 'title':
          player.title = Object.keys(TITLES).includes(payload.id) ? payload.id : null;
          return null;
        case 'settings': {
          this.requirePhase('lobby');
          this.requireHost(player);
          Object.keys(ALLOWED).forEach(key => {
            const value = Number(payload[key]);
            if (payload[key] !== undefined && ALLOWED[key].includes(value)) this.settings[key] = value;
          });
          // Players whose world disappeared move to the smallest remaining world.
          const active = this.activeWorldIds();
          [...this.players.values()].forEach(p => {
            if (!active.includes(p.worldId)) {
              const target = this.smallestWorld();
              if (target) p.worldId = target;
              else this.players.delete(p.id);
            }
          });
          return null;
        }
        case 'pickWorld': {
          this.requirePhase('lobby');
          if (!this.activeWorldIds().includes(payload.worldId)) throw new core.GameError('Unknown world.');
          if (payload.worldId === player.worldId) return null;
          if (this.worldMembers(payload.worldId).length >= core.MAX_MEMBERS) throw new core.GameError('That world is full.');
          player.worldId = payload.worldId;
          return null;
        }
        case 'addBot': {
          this.requirePhase('lobby');
          this.requireHost(player);
          const name = BOT_NAMES[this.nextId % BOT_NAMES.length] + ' [BOT]';
          this.addPlayer(name, now, true, payload.worldId || null);
          return null;
        }
        case 'fillBots': {
          this.requirePhase('lobby');
          this.requireHost(player);
          this.activeWorldIds().forEach(id => {
            if (this.worldMembers(id).length === 0) {
              this.addPlayer(BOT_NAMES[this.nextId % BOT_NAMES.length] + ' [BOT]', now, true, id);
            }
          });
          return null;
        }
        case 'removeBot': {
          this.requirePhase('lobby');
          this.requireHost(player);
          const bot = this.players.get(payload.playerId);
          if (!bot || !bot.bot) throw new core.GameError('Not a bot.');
          this.players.delete(bot.id);
          return null;
        }
        case 'start': {
          this.requirePhase('lobby');
          this.requireHost(player);
          const empty = this.activeWorldIds().filter(id => this.worldMembers(id).length === 0);
          if (empty.length) throw new core.GameError('Every world needs at least one member. Add bots or change the world count.');
          this.startMatch(now);
          return null;
        }
        case 'vote':
          this.requirePhase('vote');
          core.castVote(m, player.id, Number(payload.option));
          return null;
        case 'proposeRaid':
          this.requirePhase('vote');
          core.proposeRaid(m, player.id, payload.targetId);
          return null;
        case 'playCard':
          this.requirePhase('vote');
          return core.playCard(m, player.id, payload.uid, payload.target);
        case 'build':
          this.requirePhase('vote');
          return core.proposeBuild(m, player.id, payload.buildingId);
        case 'proposeShips':
          this.requirePhase('vote');
          core.proposeShips(m, player.id, payload.count);
          return null;
        case 'proposeAid':
          this.requirePhase('vote');
          core.proposeAid(m, player.id, payload.targetId, payload.resource);
          return null;
        case 'proposeTreaty':
          this.requirePhase('vote');
          core.proposeTreaty(m, player.id, payload.targetId);
          return null;
        // Yes/no and cancel for any crew plan: kind is raid, build, ships, aid or treaty.
        case 'planVote':
          this.requirePhase('vote');
          core.votePlan(m, player.id, payload.kind, !!payload.yes);
          return null;
        case 'cancelPlan':
          this.requirePhase('vote');
          core.cancelPlan(m, player.id, payload.kind);
          return null;
        case 'station':
          this.requirePhase('vote');
          core.useStation(m, player.id, payload.choice);
          return null;
        case 'harvest':
          this.requirePhase('vote', 'report');
          return core.harvest(m, player.id, payload.buildingId);
        case 'ready':
          this.requirePhase('report');
          player.ready = true;
          return null;
        case 'skip':
          this.requireHost(player);
          this.requirePhase('vote', 'report');
          this.deadline = now;
          return null;
        case 'restart':
          this.requirePhase('ended');
          this.requireHost(player);
          this.match = null;
          this.phase = 'lobby';
          this.deadline = null;
          [...this.players.values()].forEach(p => { if (p.left) this.players.delete(p.id); });
          return null;
        default:
          throw new core.GameError('Unknown command.');
      }
    }

    // ── Phases ─────────────────────────────────────────────────────────────

    startMatch(now) {
      const worlds = WORLD_TEMPLATES.slice(0, this.settings.worldCount);
      const players = [...this.players.values()].map(p => ({ id: p.id, name: p.name, bot: p.bot, worldId: p.worldId }));
      this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
      this.match = core.createMatch({ seed: this.seed, maxTurns: this.settings.maxTurns, worlds, players });
      this.beginVote(now);
    }

    beginVote(now) {
      core.startTurn(this.match);
      this.phase = 'vote';
      this.deadline = now + this.settings.voteSeconds * 1000;
      this.botPlans.clear();
      [...this.players.values()].filter(p => p.bot).forEach(bot => this.planBot(bot, now));
    }

    // Bots leave their stations to the autopilot, so only people are waited for.
    everyoneDecided(stationsMayWait) {
      const m = this.match;
      const deciders = [...this.players.values()].filter(p => !p.left && (p.bot || p.connections > 0));
      if (!deciders.length) return false;
      return deciders.every(p => {
        const world = m.worlds[p.worldId];
        if (p.bot && this.botPlans.has(p.id)) return false;
        if (world.votes[p.id] === undefined) return false;
        if (!stationsMayWait && !p.bot && core.stationOpen(m, p.id)) return false;
        return Object.values(core.PLAN_FIELDS).every(field => !world[field] || world[field].votes[p.id] !== undefined);
      });
    }

    lockAndResolve(now) {
      core.resolveTurn(this.match);
      [...this.players.values()].forEach(p => { p.ready = p.bot; });
      if (this.match.finished) {
        this.phase = 'ended';
        this.deadline = null;
        this.onMatchEnd(this, this.match.results);
      } else {
        this.phase = 'report';
        this.deadline = now + REPORT_MS;
      }
    }

    tick(now) {
      // With no human connected the clock pauses, so bots cannot play the match out alone.
      const anyoneHere = this.humans().some(p => p.connections > 0);
      if (!anyoneHere && this.deadline && this.lastTick !== undefined) this.deadline += now - this.lastTick;
      this.lastTick = now;
      this.passHost(now, anyoneHere);
      if (!anyoneHere) return;
      if (this.phase === 'vote') {
        let changed = this.runBots(now);
        if (now >= this.deadline || this.everyoneDecided()) {
          this.lockAndResolve(now);
          changed = true;
        } else if (this.deadline > now + STATION_GRACE_MS && this.everyoneDecided(true)) {
          this.deadline = now + STATION_GRACE_MS;
          changed = true;
        }
        if (changed) this.touch(now);
      } else if (this.phase === 'report') {
        const waiting = this.humans().filter(p => p.connections > 0 && !p.ready);
        if (now >= this.deadline || !waiting.length) {
          this.beginVote(now);
          this.touch(now);
        }
      }
    }

    // Only the host can launch a match and open the lobby again after it. If the host stays away while others
    // wait for that, the role goes to the one of them who joined first. A reload is over long before.
    passHost(now, anyoneHere) {
      const host = this.players.get(this.hostId);
      const needed = this.phase === 'lobby' || this.phase === 'ended';
      if (!anyoneHere || !needed || !host || host.connections > 0) {
        this.hostAwaySince = null;
      } else if (this.hostAwaySince === null) {
        this.hostAwaySince = now;
      } else if (now - this.hostAwaySince >= HOST_AWAY_MS) {
        this.hostId = this.humans().find(p => p.connections > 0).id;
        this.hostAwaySince = null;
        this.touch(now);
      }
    }

    // ── Bots ───────────────────────────────────────────────────────────────

    planBot(bot, now) {
      const delay = 1500 + Math.floor(core.random(this.botRng) * 4500);
      this.botPlans.set(bot.id, now + delay);
    }

    runBots(now) {
      let acted = false;
      for (const [id, at] of [...this.botPlans]) {
        if (at > now) continue;
        this.botPlans.delete(id);
        const bot = this.players.get(id);
        if (bot) { this.botAct(bot); acted = true; }
      }
      // Bots answer plans proposed after they already acted, and vote again if a Veto struck their option.
      [...this.players.values()].filter(p => p.bot && !this.botPlans.has(p.id)).forEach(bot => {
        if (this.botVotePlans(bot)) acted = true;
        if (this.match.worlds[bot.worldId].votes[bot.id] === undefined && this.botVotePoll(bot)) acted = true;
      });
      return acted;
    }

    // Votes on every open crew plan the bot has not answered yet. Returns true if it voted.
    botVotePlans(bot) {
      const world = this.match.worlds[bot.worldId];
      let voted = false;
      Object.entries(core.PLAN_FIELDS).forEach(([kind, field]) => {
        const plan = world[field];
        if (!plan || plan.votes[bot.id] !== undefined) return;
        core.votePlan(this.match, bot.id, kind, this.botLikesPlan(world, kind, plan));
        voted = true;
      });
      return voted;
    }

    // Bots back builds they can afford, ship orders that keep a small reserve,
    // raids they expect to win, aid that leaves the treasury healthy, and treaties that do not feed a runaway leader.
    botLikesPlan(world, kind, plan) {
      const m = this.match;
      if (kind === 'raid') {
        const odds = core.raidOdds(m, world, m.worlds[plan.targetId]);
        return odds.attack >= odds.defence * 0.85; // balance_multi_1: 0.9 before the estimate counted the Energy cost
      }
      if (kind === 'build') {
        const cost = core.buildCost(plan.id, plan.target);
        return world.gold >= cost.gold && world.ore >= cost.ore;
      }
      if (kind === 'ships') return world.gold - core.SHIP_COST.gold * plan.count >= 8 && world.ore >= core.SHIP_COST.ore * plan.count;
      if (kind === 'treaty') return core.worldPower(m.worlds[plan.targetId]) <= core.worldPower(world) * 1.2;
      return world[plan.resource] - plan.amount >= 15;
    }

    // Rivals whose expected attack beats this world's expected defence.
    botThreats(world) {
      const m = this.match;
      return m.worldOrder.filter(id => id !== world.id).map(id => m.worlds[id])
        .filter(r => r.ships >= 2 && !core.raidLockReason(m, r, world) && core.raidOdds(m, r, world).attack > core.raidOdds(m, r, world).defence);
    }

    // Score of a poll option for this world: its value, plus a push towards the weakest stat.
    botScore(world, option) {
      const weakest = core.STAT_KEYS.slice().sort((a, b) => world.stats[a] - world.stats[b])[0];
      return option.value + (option.effects[weakest] || 0) * 0.5;
    }

    botAct(bot) {
      const m = this.match;
      const world = m.worlds[bot.worldId];
      const attempt = fn => { try { return fn(); } catch (e) { if (!(e instanceof core.GameError)) throw e; return null; } };
      const rivals = m.worldOrder.filter(id => id !== world.id).map(id => m.worlds[id]);
      const threats = this.botThreats(world);

      // Leave harvesting to human teammates unless the storage is about to overflow.
      const humansAboard = this.worldMembers(world.id).some(p => !p.bot && !p.left && p.connections > 0);
      Object.keys(BUILDINGS).forEach(id => {
        const b = world.buildings[id];
        const nearlyFull = b.storage >= core.storageCap(id, b.level) * 0.8;
        if (b.storage > 0 && (!humansAboard || nearlyFull)) attempt(() => core.harvest(m, bot.id, id));
      });

      this.botPlayCards(bot, world, rivals, threats, attempt);

      // Build: the Command Core first (it unlocks everything else), then income, then defence.
      const priorities = ['core', 'mine', 'refinery', 'shipyard', 'shield', 'habitat', 'reactor'];
      if (threats.length) priorities.splice(1, 0, 'shield');
      if (world.stats.energy < 35) priorities.unshift('reactor');
      if (world.stats.morale < 35) priorities.unshift('habitat');
      const builds = core.buildOptions(world);
      // Save up for the Command Core when it is close to affordable instead of spending on smaller builds.
      const coreNext = builds.find(b => b.id === 'core');
      const saving = coreNext.lockReason === 'Not enough resources' && world.gold >= coreNext.cost.gold * 0.6 && world.ore >= coreNext.cost.ore * 0.6;
      const choice = saving ? null : priorities.map(id => builds.find(b => b.id === id)).find(b => b && !b.lockReason);
      if (choice) attempt(() => core.proposeBuild(m, bot.id, choice.id));

      // Ships: a fleet that grows with the Core, larger when a rival could beat us.
      const wanted = 3 + world.buildings.core.level + (threats.length ? 2 : 0);
      const reserve = choice ? choice.cost.gold : saving ? coreNext.cost.gold : 8;
      const affordable = Math.floor(Math.max(0, world.gold - reserve) / core.SHIP_COST.gold);
      const count = Math.min(core.MAX_SHIP_ORDER, wanted - world.ships, affordable);
      if (count > 0) attempt(() => core.proposeShips(m, bot.id, count));

      this.botVotePoll(bot);

      // Raid the rival with the best expected loot that we expect to beat; revenge first.
      if (!world.raid && core.random(this.botRng) < 0.85) {
        const targets = rivals
          .filter(r => !core.raidLockReason(m, world, r))
          .map(r => ({ r, odds: core.raidOdds(m, world, r) }))
          .filter(t => t.odds.attack >= t.odds.defence * 0.95) // balance_multi_1: 1.0 before; keeps bots as bold as before
          .map(t => ({ r: t.r, value: t.r.gold * 0.5 + t.r.ore * 0.4 + (world.revenge && world.revenge.targetId === t.r.id ? 100 : 0) + core.random(this.botRng) * 5 }))
          .sort((a, b) => b.value - a.value);
        if (targets.length) attempt(() => core.proposeRaid(m, bot.id, targets[0].r.id));
      }

      // Diplomacy: buy a peace pact with aid when a rival could beat our defence.
      if (!world.aidPlan && threats.length && core.random(this.botRng) < 0.5) {
        const resource = world.gold >= 40 ? 'gold' : world.ore >= 40 ? 'ore' : null;
        const target = threats[Math.floor(core.random(this.botRng) * threats.length)];
        if (resource) attempt(() => core.proposeAid(m, bot.id, target.id, resource));
      }

      // A trade treaty, first with a rival that could beat us. A crew of bots offers as often as a single one.
      const partners = rivals.filter(r => !core.treatyLockReason(m, world, r) && this.botLikesPlan(world, 'treaty', { targetId: r.id }));
      if (partners.length && core.random(this.botRng) < 0.4 / core.membersOf(m, world.id).length) {
        const wanted = partners.filter(r => threats.includes(r));
        const pool = wanted.length ? wanted : partners;
        attempt(() => core.proposeTreaty(m, bot.id, pool[Math.floor(core.random(this.botRng) * pool.length)].id));
      }

      this.botVotePlans(bot);
    }

    // Votes for the poll option that scores best for this world, with a little noise. Returns true if it voted.
    botVotePoll(bot) {
      const world = this.match.worlds[bot.worldId];
      const options = core.pollOptions(world).filter(o => !o.vetoed && !o.lockReason);
      if (!options.length) return false;
      const scored = options.map(o => ({ o, score: this.botScore(world, o) + core.random(this.botRng) * 3 }));
      scored.sort((a, b) => b.score - a.score);
      core.castVote(this.match, bot.id, scored[0].o.index);
      return true;
    }

    botPlayCards(bot, world, rivals, threats, attempt) {
      const m = this.match;
      const player = m.players[bot.id];
      if (!player) return;
      const play = (type, target) => {
        if (core.cardsLeft(m, player) <= 0) return;
        const card = player.inventory.find(c => c.type === type);
        if (card) attempt(() => core.playCard(m, bot.id, card.uid, target));
      };
      // Veto the option that is worst for us, before voting.
      const open = core.pollOptions(world).filter(o => !o.vetoed);
      if (open.length >= 3) {
        const worst = open.slice().sort((a, b) => this.botScore(world, a) - this.botScore(world, b))[0];
        play('veto', worst.index);
      }
      const leader = rivals.slice().sort((a, b) => core.worldPower(b) - core.worldPower(a) || core.random(this.botRng) - 0.5)[0];
      if (leader && core.storageOf(leader, 'gold') + core.storageOf(leader, 'ore') >= 10) play('sabotage', leader.id);
      if (threats.length) play('shield_matrix');
      if (world.ships < core.fleetCap(world)) play('recruit');
      play('overclock');
      play('convoy');
      if (world.stats.morale < 70) play('rally');
    }

    // ── Snapshots ──────────────────────────────────────────────────────────

    publicWorld(world) {
      return {
        id: world.id,
        name: world.name,
        hue: world.hue,
        stats: world.stats,
        gold: world.gold,
        ore: world.ore,
        ships: world.ships,
        fleetCap: core.fleetCap(world),
        buildings: Object.fromEntries(Object.entries(world.buildings).map(([id, b]) => [id, { level: b.level }])),
        power: core.worldPower(world),
        protected: world.protectedUntilTurn >= this.match.turn,
        raidedLastTurn: world.raidedLastTurn,
        underdog: !!world.underdog,
        revenge: world.revenge && world.revenge.untilTurn >= this.match.turn ? world.revenge : null,
        treaty: core.activeTreaty(this.match, world),
        members: this.worldMembers(world.id).map(p => this.memberView(p))
      };
    }

    memberView(p) {
      const mp = this.match && this.match.players[p.id];
      const world = this.match && this.match.worlds[p.worldId];
      return {
        id: p.id,
        name: p.name,
        bot: p.bot,
        online: p.bot || p.connections > 0,
        left: !!p.left,
        level: mp ? core.playerLevel(mp.exp) : 1,
        voted: !!(world && world.votes[p.id] !== undefined),
        station: mp ? mp.station : null,
        title: p.title || null,
        ready: p.ready
      };
    }

    privateWorld(world, me) {
      const situation = world.poll && SITUATIONS.find(s => s.id === world.poll.situationId);
      const votes = {};
      Object.entries(world.votes).forEach(([pid, index]) => {
        const p = this.players.get(pid);
        (votes[index] = votes[index] || []).push(p ? p.name : '?');
      });
      return Object.assign(this.publicWorld(world), {
        buildings: Object.fromEntries(Object.entries(world.buildings).map(([id, b]) => [id, {
          level: b.level, storage: b.storage, cap: core.storageCap(id, b.level)
        }])),
        buildOptions: core.buildOptions(world),
        pendingBuild: world.pendingBuild,
        flags: world.flags,
        poll: situation ? {
          id: situation.id, title: situation.title, body: situation.body, art: situation.art, crisis: !!situation.crisis,
          options: core.pollOptions(world), votes, myVote: world.votes[me.id]
        } : null,
        pacts: world.pacts || {},
        upkeep: core.shipUpkeep(world),
        raid: this.planView(world, 'raid', me, p => ({ targetId: p.targetId })),
        buildPlan: this.planView(world, 'build', me, p => ({ id: p.id, target: p.target, cost: core.buildCost(p.id, p.target) })),
        shipPlan: this.planView(world, 'ships', me, p => ({
          count: p.count, cost: { gold: core.SHIP_COST.gold * p.count, ore: core.SHIP_COST.ore * p.count }
        })),
        aidPlan: this.planView(world, 'aid', me, p => ({
          targetId: p.targetId, targetName: this.match.worlds[p.targetId].name, resource: p.resource, amount: p.amount
        })),
        treatyPlan: this.planView(world, 'treaty', me, p => ({ targetId: p.targetId, targetName: this.match.worlds[p.targetId].name, answer: p.answer })),
        history: world.history.slice(-6)
      });
    }

    // What a crewmate sees of an open plan: details, who proposed it, the votes so far.
    planView(world, kind, me, details) {
      const plan = world[core.PLAN_FIELDS[kind]];
      if (!plan) return null;
      const name = id => (this.players.get(id) || {}).name;
      return Object.assign(details(plan), {
        by: plan.by ? name(plan.by) : this.match.worlds[plan.targetId].name, // a treaty offer comes from the other world
        byMe: plan.by === me.id,
        yes: Object.entries(plan.votes).filter(([, v]) => v).map(([id]) => name(id)),
        no: Object.entries(plan.votes).filter(([, v]) => !v).map(([id]) => name(id)),
        myVote: plan.votes[me.id],
        passing: core.planPasses(this.match, world, kind)
      });
    }

    snapshot(playerId, now) {
      const me = this.players.get(playerId);
      const base = {
        code: this.code,
        phase: this.phase,
        version: this.version,
        serverNow: now,
        deadline: this.deadline,
        settings: this.settings,
        hostId: this.hostId,
        signals: this.signals.slice(-12),
        me: me ? { id: me.id, name: me.name, worldId: me.worldId, isHost: me.id === this.hostId, ready: me.ready, registered: !!me.account } : null
      };
      if (!this.match || this.phase === 'lobby') {
        base.lobby = WORLD_TEMPLATES.slice(0, this.settings.worldCount).map(t => ({
          id: t.id, name: t.name, hue: t.hue,
          members: this.worldMembers(t.id).map(p => ({ id: p.id, name: p.name, bot: p.bot, online: p.bot || p.connections > 0, title: p.title || null }))
        }));
        return base;
      }
      const m = this.match;
      const mine = me && m.players[me.id];
      base.match = {
        turn: Math.min(m.turn, m.maxTurns),
        maxTurns: m.maxTurns,
        worlds: m.worldOrder.map(id => (me && id === me.worldId) ? this.privateWorld(m.worlds[id], me) : this.publicWorld(m.worlds[id])),
        players: core.playerRanking(m),
        log: m.log.filter(entry => !entry.worldId || (me && entry.worldId === me.worldId)).slice(-25),
        lastReport: m.lastReport ? this.reportView(m.lastReport, me) : null,
        results: m.results,
        raidReasons: me ? Object.fromEntries(m.worldOrder.filter(id => id !== me.worldId).map(id => [id, core.raidLockReason(m, m.worlds[me.worldId], m.worlds[id])])) : {},
        treatyReasons: me ? Object.fromEntries(m.worldOrder.filter(id => id !== me.worldId).map(id => [id, core.treatyLockReason(m, m.worlds[me.worldId], m.worlds[id])])) : {},
        // Expected strengths if my world raided each rival (before the ±15% battle roll).
        raidOdds: me ? Object.fromEntries(m.worldOrder.filter(id => id !== me.worldId).map(id => [id, core.raidOdds(m, m.worlds[me.worldId], m.worlds[id])])) : {}
      };
      if (mine) {
        base.me.exp = mine.exp;
        base.me.level = core.playerLevel(mine.exp);
        base.me.nextLevelExp = 25 * Math.pow(core.playerLevel(mine.exp), 2);
        base.me.inventory = mine.inventory.map(c => Object.assign({ uid: c.uid, type: c.type }, SPECIAL_CARDS[c.type]));
        base.me.cardsLeft = core.cardsLeft(m, mine);
        base.me.cardAllowance = core.cardAllowance(m, mine.worldId);
        base.me.record = mine.record;
        const world = m.worlds[mine.worldId];
        base.me.station = mine.station && world.stations
          ? { id: mine.station, used: world.stations[mine.station] || null, options: core.stationOptions(world, mine.station) } : null;
      }
      return base;
    }

    // Other worlds see what a rival chose and how battles went, not its vote split.
    reportView(report, me) {
      const worlds = {};
      Object.entries(report.worlds).forEach(([id, r]) => {
        if (me && id === me.worldId) worlds[id] = r;
        else worlds[id] = { worldId: id, situationTitle: r.situationTitle, chosenText: r.chosenText, battles: r.battles, power: r.power };
      });
      return { turn: report.turn, worlds };
    }
  }

  const api = { Room, DEFAULT_SETTINGS, ALLOWED, REPORT_MS, STATION_GRACE_MS, cleanName };
  root.FleetCouncilRoom = api;
  if (isNode) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
