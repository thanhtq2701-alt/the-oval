// The Oval online server: serves both modes (solo story and Fleet Council) and runs Fleet Council rooms.
// Zero dependencies: Node's http module serves the static game, a small JSON API,
// and Server-Sent Events that push each player their own view of the room.
// Rooms, PIN accounts and the all-time ranking are kept in storage (Upstash Redis or files),
// so a restart or a free-tier spin-down does not lose them. Anonymous play counters and feedback
// messages are stored too; feedback.html lists everything that is kept about players.
//
//   node server/server.js            (PORT defaults to 8080)
//
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Room, cleanName } = require('../app/world-room.js');
const { ENDINGS } = require('../data/content.js');
const { createStorage } = require('./storage.js');

const ROOT = path.resolve(__dirname, '..');
const MAX_ROOMS = 200;
const ROOM_IDLE_MS = 2 * 60 * 60 * 1000;
const SAVE_EVERY_MS = 15000;
const MAX_BODY = 8 * 1024;
const PIN_PATTERN = /^\d{4,8}$/;
const FEEDBACK_KEEP = 200;          // newest messages kept
const FEEDBACK_LENGTH = 500;
const FEEDBACK_GAMES = ['oval', 'fleet', 'other'];
// How often one network address may do something. A class on one Wi-Fi shares an address, so there is room for about 30 people.
const LIMITS = {
  create: { max: 20, ms: 60 * 60 * 1000, error: 'Many rooms were opened from your network in the last hour. Try again later.' },
  join: { max: 60, ms: 10 * 60 * 1000, error: 'Too many tries to join from your network. Try again in a few minutes.' },
  pinForName: { max: 5, ms: 10 * 60 * 1000, error: 'Too many wrong PINs for this name. Try again in a few minutes.' },
  pin: { max: 20, ms: 10 * 60 * 1000, error: 'Too many wrong PINs from your network. Try again in a few minutes.' },
  feedback: { max: 1, ms: 30 * 1000, error: 'Thanks! Please wait a moment before sending another message.' }
};
// Endings the solo story can report; anything else is counted as "Other".
const OVAL_ENDINGS = new Set(ENDINGS.map(e => e.title));
const PUBLIC_DIRS = ['app', 'data', 'web'];
const PUBLIC_FILES = ['index.html', 'world.html', 'feedback.html'];
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};
// Sent with every answer. Other sites cannot show the game in a frame, and a link out of the game does not pass on
// the address of the page, which holds the room code. index.html has inline handlers, so there is no script policy yet.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Content-Security-Policy': "frame-ancestors 'self'"
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// The visitor's network address. Render's proxy (Cloudflare) sets CF-Connecting-IP itself, while the start of
// X-Forwarded-For can be anything the visitor sent. One home has many IPv6 addresses, so their first half counts.
function senderAddress(req) {
  const address = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress)
    .split(',')[0].trim().replace(/^::ffff:/, '');
  return address.includes(':') ? address.split('::')[0].split(':').slice(0, 4).join(':') : address;
}

function createApp(options) {
  const storage = options.storage;
  const log = options.log || (() => {});
  const rooms = new Map();
  const streams = new Map(); // room code -> Set of { res, playerId }
  const savedVersions = new Map(); // room code -> version last written to storage
  const matchStarts = new Map(); // room code -> time its match started (for the duration counter)
  const recent = new Map(); // "create 203.0.113.7" -> times of the latest tries: in memory only, never stored
  let leaderboard = {};
  let accounts = {};
  let stats = {};      // anonymous counters: "oval.ending.The Tyrant" -> 12
  let feedback = [];   // { day, game, text }
  let statsDirty = false;
  let feedbackDirty = false;
  let savedIndex = '[]';
  let saving = null;

  // ── Limits per network address ───────────────────────────────────────────

  function recentTries(what, who, now) {
    return (recent.get(what + ' ' + who) || []).filter(at => now - at < LIMITS[what].ms);
  }

  function checkLimit(what, who, now) {
    if (recentTries(what, who, now).length >= LIMITS[what].max) throw new HttpError(429, LIMITS[what].error);
  }

  function addTry(what, who, now) {
    recent.set(what + ' ' + who, recentTries(what, who, now).concat(now));
  }

  function forgetOldTries() {
    const now = Date.now();
    recent.forEach((times, key) => { if (now - times[times.length - 1] >= LIMITS[key.split(' ')[0]].ms) recent.delete(key); });
  }

  // ── Accounts ─────────────────────────────────────────────────────────────

  function hashPin(pin, salt) {
    return crypto.scryptSync(pin, salt, 32).toString('hex');
  }

  // Returns the account key for a PIN-protected name, or null for a guest.
  async function authenticate(name, pin, address, now) {
    const key = name.toLowerCase();
    const account = accounts[key];
    if (pin === undefined || pin === null || pin === '') {
      if (account) throw new HttpError(403, `"${account.name}" is protected by a PIN. Enter its PIN to use this name.`);
      return null;
    }
    pin = String(pin);
    if (!PIN_PATTERN.test(pin)) throw new HttpError(400, 'The PIN must be 4 to 8 digits.');
    if (!account) {
      const salt = crypto.randomBytes(16).toString('hex');
      accounts[key] = { name, salt, pinHash: hashPin(pin, salt), created: now };
      await storage.set('accounts', accounts);
      log(`New pilot account: ${name}`);
      return key;
    }
    // Counted per address, so nobody can lock a pilot out from somewhere else.
    const guesser = address + ' ' + key;
    checkLimit('pinForName', guesser, now);
    checkLimit('pin', address, now);
    const expected = Buffer.from(account.pinHash, 'hex');
    const given = Buffer.from(hashPin(pin, account.salt), 'hex');
    if (!crypto.timingSafeEqual(expected, given)) {
      addTry('pinForName', guesser, now);
      addTry('pin', address, now);
      throw new HttpError(403, 'Wrong PIN for this pilot name.');
    }
    recent.delete('pinForName ' + guesser);
    return key;
  }

  // ── Leaderboard ──────────────────────────────────────────────────────────

  // ── Anonymous counters and feedback ──────────────────────────────────────
  // Counters hold no names, ids or addresses. They are written with the room save, only when changed.

  function count(key) {
    stats[key] = (stats[key] || 0) + 1;
    statsDirty = true;
  }

  function bucket(value, edges, last) {
    for (const [limit, label] of edges) if (value <= limit) return label;
    return last;
  }

  function countDuration(game, minutes) {
    if (Number.isFinite(minutes) && minutes >= 0) {
      count(`${game}.minutes.` + bucket(minutes, [[5, '0-5'], [10, '5-10'], [20, '10-20'], [30, '20-30']], '30+'));
    }
  }

  function recordOvalEvent(body) {
    if (body.event === 'oval_start') {
      count('oval.started');
      if ([20, 30, 40].includes(Number(body.turns))) count('oval.length.' + Number(body.turns));
      return;
    }
    if (body.event === 'oval_turn') { // shows where unfinished runs stop
      if (![5, 10, 20, 30].includes(body.turn)) throw new HttpError(400, 'Unknown turn.');
      count('oval.reached.' + body.turn);
      return;
    }
    if (body.event !== 'oval_end') throw new HttpError(400, 'Unknown event.');
    count('oval.finished');
    count('oval.ending.' + (OVAL_ENDINGS.has(body.ending) ? body.ending : 'Other'));
    const turn = Number(body.turn);
    if (Number.isFinite(turn)) count('oval.turn.' + bucket(turn, [[10, '1-10'], [20, '11-20'], [30, '21-30']], '31-40'));
    countDuration('oval', Number(body.minutes));
  }

  function recordMatchCounters(room) {
    count('fleet.finished');
    count('fleet.worlds.' + room.settings.worldCount);
    count('fleet.turns.' + room.settings.maxTurns);
    count('fleet.humans.' + [...room.players.values()].filter(p => !p.bot).length);
    if (matchStarts.has(room.code)) countDuration('fleet', (Date.now() - matchStarts.get(room.code)) / 60000);
    matchStarts.delete(room.code);
  }

  function addFeedback(body, address, now) {
    const text = String(body.text || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();
    if (!text) throw new HttpError(400, 'Write a message first.');
    if (text.length > FEEDBACK_LENGTH) throw new HttpError(400, `Keep it under ${FEEDBACK_LENGTH} characters.`);
    checkLimit('feedback', address, now);
    addTry('feedback', address, now);
    const game = FEEDBACK_GAMES.includes(body.game) ? body.game : 'other';
    feedback.push({ day: new Date(now).toISOString().slice(0, 10), game, text });
    if (feedback.length > FEEDBACK_KEEP) feedback.splice(0, feedback.length - FEEDBACK_KEEP);
    feedbackDirty = true;
  }

  // Only PIN-protected pilots are ranked, so nobody can collect EXP under someone else's name.
  function recordMatch(room, results) {
    recordMatchCounters(room);
    results.players.forEach(p => {
      const seat = room.players.get(p.id);
      if (!seat || !seat.account) return;
      const account = accounts[seat.account];
      const entry = leaderboard[seat.account] || { name: account ? account.name : p.name, exp: 0, matches: 0, wins: 0, raidsWon: 0 };
      entry.exp += p.exp;
      entry.matches += 1;
      entry.raidsWon += p.record.raidsWon;
      if (results.winners.includes(p.worldId)) entry.wins += 1;
      leaderboard[seat.account] = entry;
    });
    storage.set('leaderboard', leaderboard).catch(error => log('Could not save leaderboard: ' + error.message));
  }

  function topPlayers() {
    return Object.values(leaderboard).sort((a, b) => b.exp - a.exp).slice(0, 50);
  }

  // ── Rooms ────────────────────────────────────────────────────────────────

  function newCode() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    for (;;) {
      let code = '';
      for (let i = 0; i < 4; i++) code += letters[crypto.randomInt(letters.length)];
      if (!rooms.has(code)) return code;
    }
  }

  function broadcast(room) {
    const set = streams.get(room.code);
    if (!set) return;
    const now = Date.now();
    set.forEach(client => {
      client.res.write(`data: ${JSON.stringify(room.snapshot(client.playerId, now))}\n\n`);
    });
  }

  function roomOptions() {
    return {
      makeToken: () => crypto.randomBytes(18).toString('base64url'),
      onChange: r => broadcast(r),
      onMatchEnd: recordMatch
    };
  }

  function createRoom(now) {
    const room = new Room(Object.assign(roomOptions(), { code: newCode(), seed: crypto.randomInt(2 ** 31), now }));
    rooms.set(room.code, room);
    return room;
  }

  function findRoom(code) {
    return rooms.get(String(code || '').toUpperCase()) || null;
  }

  function tickRooms() {
    const now = Date.now();
    rooms.forEach((room, code) => {
      const viewers = streams.get(code);
      try {
        room.tick(now);
      } catch (error) {
        // Thrown in a timer, it would end the process and every room with it: only this room closes.
        log(error.stack || String(error));
        rooms.delete(code);
        streams.delete(code);
        if (viewers) viewers.forEach(client => client.res.end());
        return;
      }
      if (now - room.lastActivity > ROOM_IDLE_MS && (!viewers || viewers.size === 0)) rooms.delete(code);
    });
  }

  function pingStreams() {
    streams.forEach(set => set.forEach(client => client.res.write(': ping\n\n')));
  }

  // ── Persistence ──────────────────────────────────────────────────────────

  async function load() {
    const now = Date.now();
    // Looked up by pilot name, so without the keys every object has: "Constructor" is a name too.
    leaderboard = Object.assign(Object.create(null), await storage.get('leaderboard'));
    accounts = Object.assign(Object.create(null), await storage.get('accounts'));
    stats = (await storage.get('stats')) || {};
    feedback = (await storage.get('feedback')) || [];
    const codes = (await storage.get('rooms')) || [];
    for (const code of codes) {
      const data = await storage.get('room:' + code);
      if (!data) continue;
      const room = Room.fromJSON(data, roomOptions(), now);
      rooms.set(code, room);
      savedVersions.set(code, room.version);
    }
    savedIndex = JSON.stringify([...rooms.keys()].sort());
    log(`Storage: ${storage.kind}. Restored ${rooms.size} room(s), ${Object.keys(accounts).length} account(s).`);
  }

  // Writes only rooms that changed since the last save, to stay inside free-tier limits.
  async function saveRooms() {
    const now = Date.now();
    for (const [code, room] of rooms) {
      if (savedVersions.get(code) === room.version) continue;
      const version = room.version;
      await storage.set('room:' + code, room.toJSON(now));
      savedVersions.set(code, version);
    }
    for (const code of [...savedVersions.keys()]) {
      if (rooms.has(code)) continue;
      await storage.del('room:' + code);
      savedVersions.delete(code);
    }
    const index = JSON.stringify([...rooms.keys()].sort());
    if (index !== savedIndex) {
      await storage.set('rooms', JSON.parse(index));
      savedIndex = index;
    }
    if (statsDirty) {
      statsDirty = false;
      await storage.set('stats', stats).catch(error => { statsDirty = true; throw error; });
    }
    if (feedbackDirty) {
      feedbackDirty = false;
      await storage.set('feedback', feedback).catch(error => { feedbackDirty = true; throw error; });
    }
  }

  function flush() {
    forgetOldTries();
    if (!saving) {
      saving = saveRooms()
        .catch(error => log('Could not save rooms: ' + error.message))
        .finally(() => { saving = null; });
    }
    return saving;
  }

  // ── HTTP helpers ─────────────────────────────────────────────────────────

  function sendJson(res, status, body) {
    res.writeHead(status, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', chunk => {
        size += chunk.length;
        if (size > MAX_BODY) {
          reject(new HttpError(400, 'Request too large.'));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        try {
          const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
          if (body === null || typeof body !== 'object') throw new TypeError('Not an object');
          resolve(body);
        } catch (error) {
          reject(new HttpError(400, 'Invalid JSON.'));
        }
      });
      req.on('error', reject);
    });
  }

  // pathname is already decoded, so what is checked is the file it really leads to:
  // an encoded "../" must not reach anything outside the public folders.
  function serveStatic(req, res, pathname) {
    const file = path.resolve(ROOT, pathname.replace(/^\/+/, '') || 'index.html');
    const rel = path.relative(ROOT, file).split(path.sep);
    if (!PUBLIC_FILES.includes(rel.join('/')) && !PUBLIC_DIRS.includes(rel[0])) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    fs.readFile(file, (error, data) => {
      if (error) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  }

  // ── API ──────────────────────────────────────────────────────────────────

  function seatReply(room, player) {
    return { code: room.code, token: player.token, playerId: player.id, registered: !!player.account };
  }

  async function handleApi(req, res, url) {
    const route = url.pathname;

    if (req.method === 'GET' && route === '/api/leaderboard') {
      sendJson(res, 200, { players: topPlayers() });
      return;
    }

    // Anonymous counters only (served from memory, so reading them costs no storage command).
    if (req.method === 'GET' && route === '/api/stats') {
      sendJson(res, 200, { counts: stats });
      return;
    }

    if (req.method === 'GET' && route === '/api/events') {
      const room = findRoom(url.searchParams.get('code'));
      const player = room && room.playerByToken(url.searchParams.get('token'));
      if (!player) throw new HttpError(404, 'Room or player not found.');
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-store',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no'
      });
      const client = { res, playerId: player.id };
      if (!streams.has(room.code)) streams.set(room.code, new Set());
      streams.get(room.code).add(client);
      room.setConnected(player.id, 1, Date.now());
      req.on('close', () => {
        const set = streams.get(room.code);
        if (set) set.delete(client);
        room.setConnected(player.id, -1, Date.now());
      });
      return;
    }

    if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
    const body = await readBody(req);
    const now = Date.now();
    const address = senderAddress(req);

    if (route === '/api/stats') {
      recordOvalEvent(body);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (route === '/api/feedback') {
      addFeedback(body, address, now);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (route === '/api/create') {
      if (rooms.size >= MAX_ROOMS) throw new HttpError(503, 'The server is full. Try again later.');
      checkLimit('create', address, now);
      addTry('create', address, now); // before the PIN, which can take a moment: many requests at once count too
      const name = cleanName(body.name);
      const account = await authenticate(name, body.pin, address, now);
      const room = createRoom(now);
      const player = room.join(account ? accounts[account].name : name, now, account);
      sendJson(res, 200, seatReply(room, player));
      return;
    }

    if (route === '/api/join') {
      const room = findRoom(body.code);
      const existing = room && room.playerByToken(body.token);
      if (existing && !existing.left) {
        sendJson(res, 200, seatReply(room, existing));
        return;
      }
      checkLimit('join', address, now);
      addTry('join', address, now);
      if (!room) throw new HttpError(404, 'No room with that code.');
      const name = cleanName(body.name);
      const account = await authenticate(name, body.pin, address, now);
      const seat = room.playerByAccount(account);
      if (seat) {
        sendJson(res, 200, seatReply(room, seat));
        return;
      }
      try {
        sendJson(res, 200, seatReply(room, room.join(account ? accounts[account].name : name, now, account)));
      } catch (error) {
        throw new HttpError(409, error.message);
      }
      return;
    }

    if (route === '/api/command') {
      const room = findRoom(body.code);
      const player = room && room.playerByToken(body.token);
      if (!player) throw new HttpError(404, 'Room or player not found.');
      if (body.type === 'leave') {
        room.removePlayer(player.id, now);
        sendJson(res, 200, { ok: true });
        return;
      }
      const outcome = room.command(player.id, String(body.type || ''), body.payload, now);
      if (outcome.ok && body.type === 'start') {
        count('fleet.started');
        matchStarts.set(room.code, now);
      }
      sendJson(res, outcome.ok ? 200 : 400, outcome);
      return;
    }

    throw new HttpError(404, 'Unknown endpoint.');
  }

  // The address with its path decoded, or null when it cannot be one ("//", a bad % escape, a null byte).
  // An error thrown while answering would end the process and every room with it.
  function parseAddress(address) {
    try {
      const url = new URL(address, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      return pathname.includes('\0') ? null : { url, pathname };
    } catch (error) {
      return null;
    }
  }

  const server = http.createServer((req, res) => {
    Object.entries(SECURITY_HEADERS).forEach(([name, value]) => res.setHeader(name, value));
    const address = parseAddress(req.url);
    if (!address) {
      res.writeHead(400);
      res.end('Bad request');
      return;
    }
    const { url, pathname } = address;
    if (url.pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('ok');
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      handleApi(req, res, url).catch(error => {
        if (!(error instanceof HttpError)) log(error.stack || String(error));
        if (!res.headersSent) sendJson(res, error.status || 500, { error: error instanceof HttpError ? error.message : 'Server error.' });
      });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      res.end();
      return;
    }
    serveStatic(req, res, pathname);
  });

  let timers = [];
  async function start(port) {
    await load();
    timers = [setInterval(tickRooms, 400), setInterval(pingStreams, 20000), setInterval(flush, SAVE_EVERY_MS)];
    await new Promise(resolve => server.listen(port, resolve));
    return server.address().port;
  }

  async function stop() {
    timers.forEach(clearInterval);
    streams.forEach(set => set.forEach(client => client.res.end()));
    if (saving) await saving; // a save already in flight may miss the latest changes
    await flush();
    await new Promise(resolve => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }

  return { server, rooms, recent, start, stop, flush };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 8080;
  const app = createApp({ storage: createStorage(process.env, path.join(ROOT, 'var')), log: message => console.log(message) });
  app.start(port).then(() => {
    console.log(`Fleet Council server on http://localhost:${port}/world.html`);
  }).catch(error => {
    console.error('Could not start:', error);
    process.exit(1);
  });
  // Render sends SIGTERM before a deploy or a free-tier spin-down: save rooms first.
  let stopping = false;
  const shutdown = signal => {
    if (stopping) return;
    stopping = true;
    console.log(`${signal}: saving rooms before exit.`);
    app.stop().finally(() => process.exit(0));
    setTimeout(() => process.exit(0), 8000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = { createApp };
