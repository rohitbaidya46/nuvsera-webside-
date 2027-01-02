// Integration tests: run with `npm test` (node --test). Starts the server on a random port.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import WebSocket from "ws";

process.env.ALLOWED_ORIGINS = "http://allowed.test";
const { startServer, cleanName, GAMES, rcmDamage } = await import("./server.mjs");
let server, url;

before(async () => {
  server = await startServer(0);
  url = `ws://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

function client(game, name, origin = "http://allowed.test") {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, { origin });
    const inbox = [];
    const waiters = [];
    ws.on("message", (d) => {
      const m = JSON.parse(d.toString());
      const i = waiters.findIndex((w) => w.pred(m));
      if (i >= 0) waiters.splice(i, 1)[0].res(m);
      else inbox.push(m);
    });
    ws.on("error", reject);
    ws.on("unexpected-response", (_req, res) => reject(new Error("HTTP " + res.statusCode)));
    const c = {
      ws,
      send: (m) => ws.send(JSON.stringify(m)),
      next: (pred, ms = 2000) =>
        new Promise((res, rej) => {
          const i = inbox.findIndex(pred);
          if (i >= 0) return res(inbox.splice(i, 1)[0]);
          const w = { pred, res };
          waiters.push(w);
          setTimeout(() => {
            const k = waiters.indexOf(w);
            if (k >= 0) {
              waiters.splice(k, 1);
              rej(new Error("timeout waiting for message"));
            }
          }, ms);
        }),
      drain: () => inbox.splice(0),
    };
    ws.on("open", async () => {
      c.send({ t: "hello", game, name });
      const w = await c.next((m) => m.t === "welcome");
      c.id = w.id;
      resolve(c);
    });
  });
}

test("names are cleaned", () => {
  assert.equal(cleanName("  Rohit\u202e<b>  "), "Rohit<b>");
  assert.equal(cleanName(""), "Player");
  assert.equal(cleanName("x".repeat(40)).length, 16);
});

test("origins outside the allow-list are refused", async () => {
  await assert.rejects(client("neon", "Eve", "http://evil.test"), /403/);
});

test("create, join by code, wrong code, start a race", async () => {
  const a = await client("neon", "Asha");
  const b = await client("neon", "Bilal");
  a.send({ t: "create" });
  const joined = await a.next((m) => m.t === "joined");
  assert.match(joined.code, /^[A-HJ-NP-Z2-9]{5}$/);
  b.send({ t: "join", code: "zzzzz" });
  assert.equal((await b.next((m) => m.t === "error")).msg.startsWith("No room"), true);
  b.send({ t: "join", code: joined.code.toLowerCase() });
  await b.next((m) => m.t === "joined");
  const view = await a.next((m) => m.t === "room" && m.players.length === 2);
  assert.equal(view.host, a.id);
  b.send({ t: "start" }); // only the host may start
  a.send({ t: "start" });
  const s = await b.next((m) => m.t === "start");
  assert.equal(s.race, GAMES.neon.raceMeters);
  assert.ok(s.seed > 0);
  // positions are relayed with clamped numbers
  a.send({ t: "st", x: 999, z: -50, v: 40, d: 50, n: 1, junk: "x" });
  const st = await b.next((m) => m.t === "st");
  assert.equal(st.x, 20);
  assert.equal(st.junk, undefined);
  // a finish seconds after the start is rejected
  a.send({ t: "fin", ms: 40000 });
  assert.match((await a.next((m) => m.t === "error")).msg, /rejected/);
  a.ws.close();
  b.ws.close();
});

test("indian fire: hits, server damage, kill, respawn, host leaves", async () => {
  const a = await client("fire", "Asha");
  const b = await client("fire", "Bilal");
  a.send({ t: "create" });
  const { code } = await a.next((m) => m.t === "joined");
  b.send({ t: "join", code });
  await b.next((m) => m.t === "joined");
  a.send({ t: "start" });
  await a.next((m) => m.t === "start");
  // hits during the countdown don't count
  a.send({ t: "hit", target: b.id, head: true });
  await new Promise((r) => setTimeout(r, 3600));
  a.drain();
  a.send({ t: "st", x: 0, y: 0, z: 0 });
  b.send({ t: "st", x: 0, y: 0, z: 300 }); // clamped to 80: still in range
  await a.next((m) => m.t === "st");
  // two headshots (44 each) then one body shot (22) = dead; shots are spaced by the fire rate
  for (const head of [true, true, false]) {
    a.send({ t: "hit", target: b.id, head });
    await new Promise((r) => setTimeout(r, 110));
  }
  const kill = await b.next((m) => m.t === "kill");
  assert.deepEqual([kill.killer, kill.victim], [a.id, b.id]);
  // a dead player can't be hit again
  a.send({ t: "hit", target: b.id });
  const alive = await b.next((m) => m.t === "alive", 4000);
  assert.equal(alive.id, b.id);
  // hits faster than the rifle allows are ignored
  a.drain();
  a.send({ t: "hit", target: b.id });
  a.send({ t: "hit", target: b.id });
  await new Promise((r) => setTimeout(r, 200));
  const hps = a.drain().filter((m) => m.t === "hp");
  assert.equal(hps.length, 1);
  assert.equal(hps[0].hp, 78);
  // host leaves: host passes on
  a.ws.close();
  const v = await b.next((m) => m.t === "room" && m.players.length === 1);
  assert.equal(v.host, b.id);
  b.ws.close();
});

test("rcm: damage falloff matches the weapon table", () => {
  const ar = GAMES.rcm.weapons.ar;
  assert.equal(rcmDamage(ar, 10, "body"), 30);
  assert.equal(rcmDamage(ar, 37.5, "body"), 26);
  assert.equal(rcmDamage(ar, 80, "body"), 22);
  assert.equal(rcmDamage(ar, 10, "head"), 42);
  assert.equal(rcmDamage(ar, 10, "limb"), 27);
});

test("rcm: teams, no friendly fire, hit checks, kill and team score", async () => {
  const a = await client("rcm", "Asha");
  const b = await client("rcm", "Bilal");
  const c = await client("rcm", "Chen");
  a.send({ t: "create" });
  const { code } = await a.next((m) => m.t === "joined");
  b.send({ t: "join", code });
  await b.next((m) => m.t === "joined");
  c.send({ t: "join", code });
  await c.next((m) => m.t === "joined");
  const view = await a.next((m) => m.t === "room" && m.players.length === 3);
  const team = Object.fromEntries(view.players.map((p) => [p.id, p.team]));
  assert.deepEqual([team[a.id], team[b.id], team[c.id]], [0, 1, 0]); // balanced by join order
  a.send({ t: "start" });
  const s = await a.next((m) => m.t === "start");
  assert.ok(Number.isInteger(s.spawn));
  assert.equal(s.limit, GAMES.rcm.scoreLimit);
  // wait out the countdown and the spawn protection
  await new Promise((r) => setTimeout(r, 3500 + GAMES.rcm.protectMs + 100));
  for (const [p, z] of [[a, 0], [b, -10], [c, 2]]) p.send({ t: "st", x: 0, y: 0, z, h: 1.8 });
  await new Promise((r) => setTimeout(r, 100));
  a.drain();
  b.drain();
  // friendly fire is ignored
  a.send({ t: "hit", target: c.id, w: "ar", zone: "body", at: [0, 1.2, 2] });
  // a point where the target never was is rejected
  await new Promise((r) => setTimeout(r, 90));
  a.send({ t: "hit", target: b.id, w: "ar", zone: "body", at: [5, 1.2, -10] });
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(a.drain().filter((m) => m.t === "hp").length, 0);
  // a head zone claimed at chest height only counts as a body shot (10 m: 30)
  a.send({ t: "hit", target: b.id, w: "ar", zone: "head", at: [0, 1.0, -10] });
  let hp = await b.next((m) => m.t === "hp");
  assert.deepEqual([hp.id, hp.dmg, hp.zone, hp.hp], [b.id, 30, "body", 70]);
  // two real headshots (42 each) finish it
  for (let i = 0; i < 2; i++) {
    b.send({ t: "st", x: 0, y: 0, z: -10, h: 1.8 }); // positions arrive 15 times a second in the game
    await new Promise((r) => setTimeout(r, 90));
    a.send({ t: "hit", target: b.id, w: "ar", zone: "head", at: [0, 1.65, -10] });
  }
  const kill = await b.next((m) => m.t === "kill");
  assert.deepEqual([kill.killer, kill.victim, kill.head], [a.id, b.id, true]);
  const after = await a.next((m) => m.t === "room" && m.teams[0] === 1);
  assert.equal(after.players.find((p) => p.id === a.id).score, 1);
  const alive = await b.next((m) => m.t === "alive", 4000);
  assert.equal(alive.id, b.id);
  assert.ok(Number.isInteger(alive.spawn));
  // just respawned: protected
  b.send({ t: "st", x: 0, y: 0, z: -10, h: 1.8 });
  await new Promise((r) => setTimeout(r, 60));
  a.drain();
  a.send({ t: "hit", target: b.id, w: "ar", zone: "body", at: [0, 1.2, -10] });
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(a.drain().filter((m) => m.t === "hp").length, 0);
  // pistol: fire rate is checked per weapon (two quick hits pass on the burst, the third does not)
  await new Promise((r) => setTimeout(r, GAMES.rcm.protectMs));
  b.send({ t: "st", x: 0, y: 0, z: -10, h: 1.8 });
  await new Promise((r) => setTimeout(r, 60));
  a.drain();
  for (let i = 0; i < 3; i++) a.send({ t: "hit", target: b.id, w: "p9", zone: "body", at: [0, 1.2, -10] });
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(a.drain().filter((m) => m.t === "hp").length, 2);
  for (const p of [a, b, c]) p.ws.close();
});

test("message flood is throttled", async () => {
  const a = await client("neon", "Flood");
  a.send({ t: "create" });
  await a.next((m) => m.t === "joined");
  a.drain();
  for (let i = 0; i < 200; i++) a.send({ t: "ping", c: i });
  await new Promise((r) => setTimeout(r, 300));
  const pongs = a.drain().filter((m) => m.t === "pong").length;
  assert.ok(pongs < 100, `expected throttling, got ${pongs} pongs`);
  a.ws.close();
});
