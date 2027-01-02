// Realtime relay for the browser games in public/games (NEON RUSH, Indian Fire and RCM).
//
// Players open a room, share its 5-letter code with friends, and the host starts the match.
// The server keeps the match rules that matter for fairness:
//   - NEON RUSH: race distance, start countdown, finishing order and times.
//   - Indian Fire: health, eliminations, respawns and the score limit. Clients report hits;
//     the server checks the shooter and target are alive, in range, and not firing faster than
//     the rifle allows, and computes the damage itself.
//   - RCM: Team Deathmatch. Teams, health (with regeneration), kills, team score, respawns and
//     spawn points are decided here. A hit report names the weapon, the body zone and the point
//     that was hit; the server checks fire rate per weapon, range, no friendly fire, spawn
//     protection, and that the target really was at that point within the last 500 ms (a simple
//     form of lag compensation), then computes the damage from its own weapon table.
// Movement is client-reported and relayed to the room (see README "Cheating limits").
//
// Run:  node server.mjs        (PORT=8090, ALLOWED_ORIGINS=https://example.com,https://www.example.com)
import { createServer } from "node:http";
import { randomInt } from "node:crypto";
import { WebSocketServer } from "ws";

const PORT = Number(process.env.PORT || 8090);
const ORIGINS = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
const MAX_ROOMS = Number(process.env.MAX_ROOMS || 500);
const MAX_PER_IP = Number(process.env.MAX_CONNECTIONS_PER_IP || 12);
const TRUST_PROXY = process.env.TRUST_PROXY !== "0"; // behind Caddy/Nginx the client IP is in X-Forwarded-For

export const GAMES = {
  neon: { max: 4, raceMeters: 3000, finishGraceMs: 45000 },
  fire: { max: 8, scoreLimit: 15, matchMs: 5 * 60 * 1000, respawnMs: 3000, hp: 100, dmg: 22, headMul: 2, range: 170, minShotGapMs: 90 },
  rcm: {
    max: 8, scoreLimit: 30, matchMs: 8 * 60 * 1000, respawnMs: 3000, protectMs: 1500, hp: 100, regenDelayMs: 4000, regenPerSec: 50,
    rewindMs: 500, spawns: 7,
    // Same numbers as the client (public/games/rcm) and the Unreal weapon.
    weapons: {
      ar: { rpm: 750, dmg: [30, 22], fall: [25, 50], head: 1.4, limb: 0.9, range: 220 },
      p9: { rpm: 420, dmg: [28, 17], fall: [12, 30], head: 1.6, limb: 0.9, range: 120 },
    },
  },
};
export const TEAMS = ["Cobalt", "Ember"];
/** Damage for a weapon at a distance in metres (linear falloff between the two fall distances). */
export function rcmDamage(w, dist, zone) {
  const a = Math.min(1, Math.max(0, (dist - w.fall[0]) / Math.max(1, w.fall[1] - w.fall[0])));
  const base = w.dmg[0] + (w.dmg[1] - w.dmg[0]) * a;
  return Math.round(base * (zone === "head" ? w.head : zone === "limb" ? w.limb : 1));
}
const CODE_ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
const COUNTDOWN_MS = 3500;

const rooms = new Map(); // code -> room
const perIp = new Map(); // ip -> open connections
let nextId = 1;

const now = () => Date.now();
const num = (v, lo, hi, d = 0) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const int = (v, lo, hi, d = 0) => Math.round(num(v, lo, hi, d));
export function cleanName(v) {
  const s = String(v ?? "").normalize("NFKC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").trim();
  return s.slice(0, 16) || "Player";
}
function newCode() {
  for (let i = 0; i < 50; i++) {
    let c = "";
    for (let k = 0; k < 5; k++) c += CODE_ABC[randomInt(CODE_ABC.length)];
    if (!rooms.has(c)) return c;
  }
  return null;
}

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}
function broadcast(room, msg, except) {
  const data = JSON.stringify(msg);
  for (const p of room.players.values()) if (p !== except && p.ws.readyState === 1) p.ws.send(data);
}
function roomView(room) {
  return {
    t: "room",
    code: room.code,
    game: room.game,
    host: room.host,
    phase: room.phase,
    players: [...room.players.values()].map((p) => ({ id: p.id, name: p.name, car: p.car, color: p.color, score: p.score, deaths: p.deaths, team: p.team ?? 0 })),
    teams: room.teamScore || [0, 0],
  };
}

// ---------------------------------------------------------------- room lifecycle
function createRoom(p, game) {
  if (rooms.size >= MAX_ROOMS) return send(p.ws, { t: "error", msg: "The game server is full. Try again in a minute." });
  const code = newCode();
  if (!code) return send(p.ws, { t: "error", msg: "Could not create a room. Try again." });
  const room = { code, game, host: p.id, phase: "lobby", players: new Map(), created: now(), timers: [], seed: 0, startAt: 0, finishOrder: [] };
  rooms.set(code, room);
  joinRoom(p, room);
}
function joinRoom(p, room) {
  if (p.room) leaveRoom(p);
  if (room.players.size >= GAMES[room.game].max) return send(p.ws, { t: "error", msg: "That room is full." });
  if (room.phase !== "lobby" && room.game === "neon") return send(p.ws, { t: "error", msg: "That race has already started. Ask your friend to make a new room." });
  p.room = room;
  if (room.game === "rcm") {
    // RCM: join the team with fewer players (ties go to Cobalt).
    const n = [0, 0];
    for (const o of room.players.values()) n[o.team]++;
    p.team = n[1] < n[0] ? 1 : 0;
  }
  // each player in a room gets their own colour: the lowest one nobody is using
  const used = new Set([...room.players.values()].map((o) => o.color));
  p.color = 0;
  while (used.has(p.color) && p.color < 7) p.color++;
  resetPlayer(p, room);
  room.players.set(p.id, p);
  send(p.ws, { t: "joined", code: room.code, you: p.id });
  broadcast(room, roomView(room));
  if (room.phase === "play" && room.game === "fire") send(p.ws, { t: "start", seed: room.seed, in: 0, ends: room.endsAt - now(), late: true });
  if (room.phase === "play" && room.game === "rcm") {
    p.protectUntil = now() + GAMES.rcm.protectMs;
    send(p.ws, { t: "start", seed: room.seed, in: Math.max(0, room.startAt - now()), ends: room.endsAt - now(), limit: GAMES.rcm.scoreLimit, spawn: randomInt(GAMES.rcm.spawns), late: true });
  }
}
function resetPlayer(p, room) {
  p.score = 0;
  p.deaths = 0;
  p.hp = GAMES.fire.hp;
  p.alive = true;
  p.lastShot = 0;
  p.pos = null;
  p.finished = null;
  p.dist = 0;
  p.hist = []; // RCM: recent positions for the hit check
  p.lastHurt = 0;
  p.protectUntil = 0;
  p.gunTokens = { ar: 2, p9: 2 };
  p.tokenAt = now();
}
function leaveRoom(p) {
  const room = p.room;
  if (!room) return;
  p.room = null;
  room.players.delete(p.id);
  if (room.players.size === 0) return closeRoom(room);
  broadcast(room, { t: "left", id: p.id });
  if (room.host === p.id) room.host = room.players.keys().next().value; // host passes to the next player
  broadcast(room, roomView(room));
  if (room.game === "neon" && room.phase === "play") checkRaceDone(room);
}
function closeRoom(room) {
  for (const t of room.timers) clearTimeout(t);
  rooms.delete(room.code);
}
function later(room, ms, fn) {
  const t = setTimeout(() => {
    room.timers = room.timers.filter((x) => x !== t);
    if (rooms.get(room.code) === room) fn();
  }, ms);
  room.timers.push(t);
}

// ---------------------------------------------------------------- match flow
function startMatch(p) {
  const room = p.room;
  if (!room || room.host !== p.id) return;
  if (room.phase === "play") return;
  for (const t of room.timers) clearTimeout(t);
  room.timers = [];
  room.phase = "play";
  room.seed = randomInt(1, 2 ** 31 - 1);
  room.startAt = now() + COUNTDOWN_MS;
  room.finishOrder = [];
  for (const q of room.players.values()) resetPlayer(q, room);
  const cfg = GAMES[room.game];
  if (room.game === "fire" || room.game === "rcm") {
    room.endsAt = room.startAt + cfg.matchMs;
    later(room, COUNTDOWN_MS + cfg.matchMs, () => (room.game === "rcm" ? endRcm(room, "time") : endFire(room, "time")));
  }
  if (room.game === "rcm") {
    room.teamScore = [0, 0];
    // Each player gets their own start spot on their team's side, announced with the start.
    const next = [0, 0];
    for (const q of room.players.values()) {
      q.protectUntil = room.startAt + cfg.protectMs;
      send(q.ws, { t: "start", seed: room.seed, in: COUNTDOWN_MS, ends: COUNTDOWN_MS + cfg.matchMs, limit: cfg.scoreLimit, spawn: next[q.team]++ % cfg.spawns });
    }
  } else broadcast(room, { t: "start", seed: room.seed, in: COUNTDOWN_MS, race: cfg.raceMeters, ends: room.game === "fire" ? COUNTDOWN_MS + cfg.matchMs : 0, limit: cfg.scoreLimit });
  broadcast(room, roomView(room));
}
function backToLobby(room) {
  room.phase = "lobby";
  broadcast(room, roomView(room));
}

// NEON RUSH: clients report their own finish; the server orders them and checks the time is plausible.
function raceFinish(p, m) {
  const room = p.room;
  if (!room || room.game !== "neon" || room.phase !== "play" || p.finished) return;
  const serverMs = now() - room.startAt;
  const ms = int(m.ms, 0, 3600000);
  // 3000 m at the fastest car's nitro speed (about 88 m/s) cannot take less than ~34 s
  if (serverMs < 30000 || ms < 30000 || p.dist < GAMES.neon.raceMeters - 60) return send(p.ws, { t: "error", msg: "Finish time rejected." });
  p.finished = Math.min(ms, serverMs + 1000);
  room.finishOrder.push(p.id);
  broadcast(room, { t: "fin", id: p.id, ms: p.finished, place: room.finishOrder.length });
  if (room.finishOrder.length === 1) later(room, GAMES.neon.finishGraceMs, () => raceResults(room));
  checkRaceDone(room);
}
function checkRaceDone(room) {
  if ([...room.players.values()].every((q) => q.finished)) raceResults(room);
}
function raceResults(room) {
  if (room.phase !== "play") return;
  const list = [...room.players.values()]
    .map((q) => ({ id: q.id, name: q.name, ms: q.finished, dist: Math.round(q.dist) }))
    .sort((a, b) => (a.ms ?? Infinity) - (b.ms ?? Infinity) || b.dist - a.dist);
  broadcast(room, { t: "results", list });
  backToLobby(room);
}

// Indian Fire: server-side health, kills and respawns.
function fireHit(p, m) {
  const room = p.room;
  const cfg = GAMES.fire;
  if (!room || room.game !== "fire" || room.phase !== "play" || now() < room.startAt) return;
  const target = room.players.get(int(m.target, 0, 1e9));
  if (!target || target === p || !p.alive || !target.alive) return;
  const t = now();
  if (t - p.lastShot < cfg.minShotGapMs) return; // faster than the rifle's fire rate
  p.lastShot = t;
  if (p.pos && target.pos) {
    const d = Math.hypot(p.pos[0] - target.pos[0], p.pos[1] - target.pos[1], p.pos[2] - target.pos[2]);
    if (d > cfg.range + 6) return;
  }
  damage(room, target, cfg.dmg * (m.head ? cfg.headMul : 1), p, !!m.head);
}
function selfDamage(p, m) {
  const room = p.room;
  if (!room || room.game !== "fire" || room.phase !== "play" || !p.alive) return;
  damage(room, p, int(m.amount, 1, 120), null, false, String(m.cause || "") === "blast" ? "blast" : "fall");
}
function damage(room, target, amount, attacker, head, cause = "gun") {
  target.hp = Math.max(0, target.hp - amount);
  broadcast(room, { t: "hp", id: target.id, hp: target.hp, by: attacker ? attacker.id : 0 });
  if (target.hp > 0) return;
  target.alive = false;
  target.deaths++;
  if (attacker) attacker.score++;
  broadcast(room, { t: "kill", killer: attacker ? attacker.id : 0, victim: target.id, head, cause });
  broadcast(room, roomView(room));
  if (attacker && attacker.score >= GAMES.fire.scoreLimit) return endFire(room, "score");
  later(room, GAMES.fire.respawnMs, () => {
    if (target.room !== room || room.phase !== "play") return;
    target.alive = true;
    target.hp = GAMES.fire.hp;
    broadcast(room, { t: "alive", id: target.id });
  });
}
function endFire(room, why) {
  if (room.phase !== "play") return;
  for (const t of room.timers) clearTimeout(t);
  room.timers = [];
  const list = [...room.players.values()].map((q) => ({ id: q.id, name: q.name, score: q.score, deaths: q.deaths })).sort((a, b) => b.score - a.score || a.deaths - b.deaths);
  broadcast(room, { t: "results", list, why });
  backToLobby(room);
}

// RCM: server-side health, regeneration, hit checks, team score and respawns.
function rcmHp(p, t = now()) {
  const cfg = GAMES.rcm;
  if (!p.alive) return 0;
  const since = t - p.lastHurt - cfg.regenDelayMs;
  return since > 0 ? Math.min(cfg.hp, p.hp + (since / 1000) * cfg.regenPerSec) : p.hp;
}
/** Was the target within reach of point `at` at some moment in the last rewindMs? Returns the height it had, or 0. */
function rcmWasAt(target, at, t) {
  const cfg = GAMES.rcm;
  for (let i = target.hist.length - 1; i >= 0; i--) {
    const s = target.hist[i];
    if (t - s.t > cfg.rewindMs) break;
    const dxz = Math.hypot(at[0] - s.x, at[2] - s.z);
    if (dxz <= 0.9 && at[1] >= s.y - 0.3 && at[1] <= s.y + s.h + 0.4) return s;
  }
  return null;
}
function rcmHit(p, m) {
  const room = p.room;
  const cfg = GAMES.rcm;
  if (!room || room.game !== "rcm" || room.phase !== "play") return;
  const t = now();
  if (t < room.startAt || !p.alive || !p.pos) return;
  const w = cfg.weapons[m.w === "p9" ? "p9" : "ar"];
  const wid = m.w === "p9" ? "p9" : "ar";
  // Fire rate: a token bucket per weapon, refilled at 115 % of its rate of fire, bursts of 2.
  const el = (t - p.tokenAt) / 1000;
  p.tokenAt = t;
  for (const k of Object.keys(p.gunTokens)) p.gunTokens[k] = Math.min(2, p.gunTokens[k] + (el * cfg.weapons[k].rpm * 1.15) / 60);
  if (p.gunTokens[wid] < 1) return;
  p.gunTokens[wid] -= 1;
  const target = room.players.get(int(m.target, 0, 1e9));
  if (!target || target === p || !target.alive || target.team === p.team || t < target.protectUntil) return;
  if (!Array.isArray(m.at) || m.at.length !== 3) return;
  const at = m.at.map((v) => num(v, -500, 500));
  const s = rcmWasAt(target, at, t);
  if (!s) return; // the target was never near that point: reject
  const dist = Math.hypot(p.pos[0] - at[0], p.pos[1] + 1.5 - at[1], p.pos[2] - at[2]);
  if (dist > w.range) return;
  // A head zone only counts if the point is in the top of the body.
  let zone = m.zone === "head" || m.zone === "limb" ? m.zone : "body";
  if (zone === "head" && at[1] < s.y + s.h * 0.78) zone = "body";
  if (zone === "limb" && at[1] > s.y + s.h * 0.5) zone = "body";
  target.hp = rcmHp(target, t);
  const amount = rcmDamage(w, dist, zone);
  target.hp = Math.max(0, target.hp - amount);
  target.lastHurt = t;
  broadcast(room, { t: "hp", id: target.id, hp: Math.round(target.hp), by: p.id, dmg: amount, zone });
  if (target.hp > 0) return;
  target.alive = false;
  target.deaths++;
  p.score++;
  room.teamScore[p.team]++;
  broadcast(room, { t: "kill", killer: p.id, victim: target.id, head: zone === "head", w: wid });
  broadcast(room, roomView(room));
  if (room.teamScore[p.team] >= cfg.scoreLimit) return endRcm(room, "score");
  later(room, cfg.respawnMs, () => {
    if (target.room !== room || room.phase !== "play") return;
    target.alive = true;
    target.hp = cfg.hp;
    target.hist = [];
    target.protectUntil = now() + cfg.protectMs;
    broadcast(room, { t: "alive", id: target.id, spawn: randomInt(cfg.spawns) });
  });
}
function endRcm(room, why) {
  if (room.phase !== "play") return;
  for (const t of room.timers) clearTimeout(t);
  room.timers = [];
  const list = [...room.players.values()]
    .map((q) => ({ id: q.id, name: q.name, score: q.score, deaths: q.deaths, team: q.team }))
    .sort((a, b) => b.score - a.score || a.deaths - b.deaths);
  const [a, b] = room.teamScore;
  broadcast(room, { t: "results", list, why, teams: [a, b], winner: a === b ? -1 : a > b ? 0 : 1 });
  backToLobby(room);
}

// ---------------------------------------------------------------- state relay
// Only known fields with clamped numbers are relayed, so one client cannot send others junk.
function relayState(p, m) {
  const room = p.room;
  if (!room || room.phase !== "play") return;
  if (room.game === "neon") {
    p.dist = num(m.d, 0, 100000);
    broadcast(room, { t: "st", id: p.id, x: num(m.x, -20, 20), z: num(m.z, -100000, 1000), y: num(m.y, -10, 10), v: num(m.v, 0, 150), n: m.n ? 1 : 0, b: m.b ? 1 : 0, s: num(m.s, -1, 1), c: m.c ? 1 : 0 }, p);
  } else if (room.game === "rcm") {
    if (!p.alive) return;
    const t = now();
    const pos = [num(m.x, -40, 40), num(m.y, -2, 40), num(m.z, -100, 50)];
    const h = num(m.h, 0.9, 1.9, 1.8);
    p.pos = pos;
    p.hist.push({ t, x: pos[0], y: pos[1], z: pos[2], h });
    while (p.hist.length && t - p.hist[0].t > 1000) p.hist.shift();
    broadcast(room, { t: "st", id: p.id, x: pos[0], y: pos[1], z: pos[2], yaw: num(m.yaw, -1e4, 1e4), pitch: num(m.pitch, -90, 90), h, w: m.w ? 1 : 0, a: m.a ? 1 : 0, f: m.f ? 1 : 0, s: m.s ? 1 : 0, vx: num(m.vx, -15, 15), vz: num(m.vz, -15, 15) }, p);
  } else {
    const pos = [num(m.x, -80, 80), num(m.y, -5, 30), num(m.z, -80, 80)];
    p.pos = pos;
    broadcast(room, { t: "st", id: p.id, x: pos[0], y: pos[1], z: pos[2], yaw: num(m.yaw, -360, 360), pitch: num(m.pitch, -90, 90), h: num(m.h, 0.5, 2), st: int(m.st, 0, 2), vx: num(m.vx, -20, 20), vz: num(m.vz, -20, 20), g: m.g ? 1 : 0, a: m.a ? 1 : 0, f: m.f ? 1 : 0 }, p);
  }
}
function relayFx(p, m) {
  const room = p.room;
  if (!room || room.phase !== "play" || (room.game !== "fire" && room.game !== "rcm")) return;
  if (m.k === "shot") {
    const v = (a) => (Array.isArray(a) && a.length === 3 ? a.map((x) => num(x, -400, 400)) : null);
    const from = v(m.from), to = v(m.to);
    if (from && to) broadcast(room, { t: "fx", k: "shot", id: p.id, from, to }, p);
  } else if (m.k === "boom") broadcast(room, { t: "fx", k: "boom", i: int(m.i, 0, 63) }, p);
}

// ---------------------------------------------------------------- connections
function handle(p, raw) {
  let m;
  try {
    m = JSON.parse(raw);
  } catch {
    return;
  }
  if (!m || typeof m !== "object") return;
  switch (m.t) {
    case "hello":
      p.game = m.game === "fire" ? "fire" : m.game === "rcm" ? "rcm" : "neon";
      p.name = cleanName(m.name);
      p.car = int(m.car, 0, 2);
      return send(p.ws, { t: "welcome", id: p.id });
    case "name":
      p.name = cleanName(m.name);
      p.car = int(m.car, 0, 2);
      if (p.room) broadcast(p.room, roomView(p.room));
      return;
    case "create":
      return p.game && createRoom(p, p.game);
    case "join": {
      const room = rooms.get(String(m.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5));
      if (!room || room.game !== p.game) return send(p.ws, { t: "error", msg: "No room with that code. Check the letters and try again." });
      return joinRoom(p, room);
    }
    case "leave":
      leaveRoom(p);
      return send(p.ws, { t: "lobbyLeft" });
    case "start":
      return startMatch(p);
    case "st":
      return relayState(p, m);
    case "fin":
      return raceFinish(p, m);
    case "hit":
      return p.game === "rcm" ? rcmHit(p, m) : fireHit(p, m);
    case "self":
      return selfDamage(p, m);
    case "fx":
      return relayFx(p, m);
    case "ping":
      return send(p.ws, { t: "pong", c: num(m.c, 0, 1e13), s: now() });
  }
}

export function startServer(port = PORT) {
  const http = createServer((req, res) => {
    if (req.url === "/health" || req.url === "/game-ws/health") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    }
    res.writeHead(404).end();
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });

  http.on("upgrade", (req, socket, head) => {
    const origin = req.headers.origin || "";
    if (ORIGINS.length && !ORIGINS.includes(origin)) {
      socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      return socket.destroy();
    }
    const fwd = TRUST_PROXY ? String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() : "";
    const ip = fwd || req.socket.remoteAddress || "?";
    if ((perIp.get(ip) || 0) >= MAX_PER_IP) {
      socket.write("HTTP/1.1 429 Too Many Requests\r\n\r\n");
      return socket.destroy();
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      perIp.set(ip, (perIp.get(ip) || 0) + 1);
      const p = { id: nextId++, ws, ip, name: "Player", car: 0, color: 0, game: null, room: null, tokens: 60, last: now(), strikes: 0, alive: true };
      ws.isAlive = true;
      ws.on("pong", () => (ws.isAlive = true));
      ws.on("message", (data, isBinary) => {
        if (isBinary) return;
        // token bucket: 40 messages a second, bursts of 60
        const t = now();
        p.tokens = Math.min(60, p.tokens + ((t - p.last) / 1000) * 40);
        p.last = t;
        if (p.tokens < 1) {
          if (++p.strikes > 200) ws.close(1008, "Too many messages");
          return;
        }
        p.tokens--;
        handle(p, data.toString());
      });
      ws.on("close", () => {
        leaveRoom(p);
        const n = (perIp.get(ip) || 1) - 1;
        if (n <= 0) perIp.delete(ip);
        else perIp.set(ip, n);
      });
      ws.on("error", () => {});
    });
  });

  // drop connections that stopped answering pings
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 20000);
  http.on("close", () => clearInterval(beat));
  return new Promise((resolve) => http.listen(port, () => resolve(http)));
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  startServer().then(() => console.log(`game server listening on :${PORT}${ORIGINS.length ? " for " + ORIGINS.join(", ") : " (any origin: set ALLOWED_ORIGINS in production)"}`));
}
