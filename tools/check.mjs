#!/usr/bin/env node
// Quick check of the game's rules, without a browser (about half a minute). Prints a few lines,
// and exits 1 if anything's wrong:
//   - a brand-new world: made, run for a while, saved and loaded back the same;
//   - every kind of message the server takes, sent junk by a player: nothing crashes;
//   - the saved world in data/world.json (if there is one) still loads. (Only read: never written.)
//
//   node tools/check.mjs
import fs from 'fs';
import zlib from 'zlib';
import { GameRoom, SAVE_VERSION } from '../public/js/shared/game.js';
import { findClip, voiceOf } from '../public/js/shared/voicecast.js';
import { blockId, blockKey, isSolidBlock } from '../public/js/shared/blocks.js';
import { buildTemple, towers } from '../public/js/shared/temple.js';
import { terminalLayers } from '../public/js/shared/isle.js';

const problems = [];
const t0 = Date.now();
const counts = r => ({ blocks: r.world.size, vehicles: [...r.vehicles.values()].filter(v => !v.gasTruck).length, claims: r.claims.length, homes: r.homes.size, tunnels: r.tunnels.size });

// A new world, a couple of players, a minute of play.
const room = new GameRoom({ log: () => {} });
room.onError = (what, err) => problems.push(`${what}: ${err.message}`);
room.generate();
const join = name => {
  const out = [];
  const c = room.connect(m => out.push(m), () => {});
  room.handle(c, { t: 'join', name, look: {} });
  return c;
};
const a = join('Checker'), b = join('Helper');
for (let i = 0; i < 600; i++) room.tick(0.1);
console.log(`new world: ${JSON.stringify(counts(room))} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);

// Saved and loaded back: the same.
const saved = JSON.parse(JSON.stringify(room.serialize()));
const again = new GameRoom({ log: () => {} });
if (!again.load(saved)) problems.push('a saved new world would not load');
else if (JSON.stringify(counts(again)) !== JSON.stringify(counts(room))) problems.push(`save and load changed it: ${JSON.stringify(counts(again))}`);

// Both airport terminals all there (doors, desks, gate), also in a world where version 67 left
// them sealed up.
const terminals = (r, what) => {
  for (const key of ['intlair', 'isle_air']) {
    if (!r.places?.[key]) problems.push(`${what}: no ${key}`);
    else {
      const wrong = [...terminalLayers(r.places[key], key === 'isle_air').last].filter(([k, v]) => r.world.get(k) !== v).length;
      if (wrong) problems.push(`${what}: ${wrong} blocks of ${key} wrong or missing`);
    }
  }
};
terminals(again, 'new world');
// Nobody has anybody else's number (talking to one of them would reach the other).
const ids = again.npcs.list.map(n => n.id), twice = ids.filter((id, i) => ids.indexOf(id) !== i);
if (twice.length) problems.push(`two people share a number: ${twice}`);
// The Bus Depot's there, and there's a road from it to enough places for a route.
const busRoute = (r, what) => {
  const c = r.connect(() => {}, () => {});
  r.handle(c, { t: 'join', name: 'Driver', look: {} });
  r.startTask(c, 'bus');
  for (let i = 0; i < 300 && !Array.isArray(r.jobs.get(c.id)?.paths[0]); i++) r.tick(0.05);
  if (!Array.isArray(r.jobs.get(c.id)?.paths[0]) || r.jobs.get(c.id).stops.length < 4) problems.push(`${what}: no bus route`);
  if ([...r.vehicles.values()].filter(v => v.kind === 'citybus').length !== 2) problems.push(`${what}: no city buses`);
  r.disconnect(c);
};
busRoute(again, 'new world');
for (const key of ['intlair', 'isle_air']) for (const [k, v] of terminalLayers(again.places[key], key === 'isle_air').first) again.world.set(k, v);
const sealed = JSON.parse(JSON.stringify(again.serialize())), opened = new GameRoom({ log: () => {} });
sealed.version = 67;
if (!opened.load(sealed)) problems.push('a version 67 world would not load');
else terminals(opened, 'version 67 world');

// The Salt Lake Temple: there, just as it's built now, and with no way inside (from in the middle of
// each part of it, the air goes nowhere). Also in a world with the one from version 71 (a block
// further east, with gaps by its towers), and nothing of anybody else's is touched putting it right.
const temple = (r, what) => {
  const p = r.places?.temple;
  if (!p) return problems.push(`${what}: no temple`);
  const made = new Map(), [bx, by, bz] = p.base;
  const plan = buildTemple({ get: () => 0, set: (x, y, z, v) => v && !made.has(blockKey(x, y, z)) && made.set(blockKey(x, y, z), v), canUse: () => true }).place;
  let wrong = 0;
  for (const [k, v] of made) {
    const [x, y, z] = k.split(',').map(Number);
    if (y >= by && r.get(x - plan.base[0] + bx, y, z - plan.base[2] + bz) !== v) wrong++;
  }
  if (wrong) problems.push(`${what}: ${wrong} blocks of the temple wrong or missing`);
  const [x0, z0, x1, z1] = p.rect, W = x1 - x0 + 3, D = z1 - z0 + 3, seen = new Uint8Array(W * D * 128);
  const ways = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const [u, y, v] of [[46, 20, 29], ...towers().flatMap(t => [t.top, t.stage2[1], t.stage3[1]].map(top => [Math.floor(t.u), top - 3, Math.floor(t.v)]))]) {
    const todo = [bx + u, by + y, bz + v];
    let out = false;
    while (todo.length && !out) {
      const z = todo.pop(), yy = todo.pop(), x = todo.pop();
      out = x < x0 || x > x1 || z < z0 || z > z1 || yy > 126;
      for (const [a, b, c] of out ? [] : ways) {
        const i = ((yy + b) * D + z + c - z0 + 1) * W + x + a - x0 + 1;
        if (yy + b < 0 || seen[i]) continue;
        seen[i] = 1;
        const block = r.get(x + a, yy + b, z + c);
        if (!block || !isSolidBlock(block)) todo.push(x + a, yy + b, z + c);
      }
    }
    if (out) problems.push(`${what}: a way into the temple at ${u},${y},${v}`);
  }
};
temple(again, 'new world');

// The road to it, and its parking lot: you can drive from the town's main road to the foot of its steps
// (on roads, with nothing over them as low as a bus), and there are spaces with cars in some.
const drive = (r, what) => {
  const [gx, gz] = r.places.temple.gate, lot = r.claims.find(c => c.key === 'temple_lot');
  if (!lot) return problems.push(`${what}: no road to the temple`);
  const road = (x, z) => [22, 23, 55, 56, 57].includes(blockId(r.get(x, 0, z))) && !r.get(x, 1, z) && !r.get(x, 2, z);
  const seen = new Set([`${gx + 6},${gz}`]), next = [[gx + 6, gz]];
  let there = false;
  while (next.length && !there) {
    const [x, z] = next.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx, b = z + dz, k = `${a},${b}`;
      // (It may cross the town's sidewalk; and it has to be wide enough for a bus.)
      const ok = (u, v) => road(u, v) || (u > lot.x1 && blockId(r.get(u, 0, v)) === 24);
      if (seen.has(k) || Math.abs(a - gx) > 250 || Math.abs(b - gz) > 250 || ![[0, 0], [1, 0], [0, 1], [1, 1]].every(([u, v]) => ok(a + u, b + v))) continue;
      seen.add(k);
      next.push([a, b]);
      if (a > lot.x1 + 10 && blockId(r.get(a, 0, b)) === 23) there = true;
    }
  }
  if (!there) problems.push(`${what}: no way to drive from the town to the temple`);
  const parked = [...r.vehicles.values()].filter(v => v.x > lot.x0 && v.x < lot.x1 && v.z > lot.z0 && v.z < lot.z1).length;
  if (!parked) problems.push(`${what}: no cars parked at the temple`);
};
drive(again, 'new world');
const was71 = new GameRoom({ log: () => {} });
was71.load(saved);
{
  const p = was71.places.temple, [bx, by, bz] = p.base;
  for (let y = 0; y < 40; y++) for (const u of [15, 78]) was71.world.delete(blockKey(bx + u, by + y, bz + 5)); // (gaps)
  for (let y = 0; y < 60; y++) was71.world.set(blockKey(bx - 1, by + y, bz + 3), 160); // (old stone where there isn't any now)
  was71.world.set(blockKey(bx - 1, by + 1, bz + 50), 5); // (something that isn't the temple's: it stays)
  was71.spots = { inside: [bx + 46, by + 2, bz + 29, 0, Date.now()], outside: [bx - 60, 0, bz, 0, Date.now()] };
  p.base = [bx + 1, by, bz];
  // And no road or parking lot yet, just a footpath (as in version 72), with things people have put there.
  const lot = was71.claims.find(c => c.key === 'temple_lot'), [gx, gz] = p.gate, inLot = (x, z) => x >= lot.x0 && x <= lot.x1 && z >= lot.z0 && z <= lot.z1;
  const wild = (x, y, z) => [7, 8, 10].includes(blockId(was71.get(x, y, z))) && blockId(was71.get(x, y + 1, z)) !== 94; // (trees and sand, not the sign's post)
  const ours = [...was71.world.keys()].filter(k => {
    const [x, y, z] = k.split(',').map(Number);
    return y >= 0 && y < 12 && (inLot(x, z) || (x > lot.x1 && x < 8 && z > gz - 20 && z < gz + 8)) && !wild(x, y, z);
  });
  for (const k of ours) was71.world.delete(k);
  was71.claims = was71.claims.filter(c => c !== lot);
  for (const [id, v] of was71.vehicles) if (inLot(v.x, v.z)) was71.vehicles.delete(id), was71.homes.delete(v.home);
  for (let v = 0; v < 3; v++) was71.world.set(blockKey(gx, 0, gz + v), 24);
  for (let u = 0; u < 60; u++) was71.world.set(blockKey(gx + u, 0, gz + 3), 24);
  for (const [u, v, b] of [[55, 3, 24], [30, -20, 5]]) {
    was71.world.set(blockKey(gx + u, 0, gz + v), b);
    was71.strays.map.set(blockKey(gx + u, 0, gz + v), Date.now());
  }
  was71.holes.set(`${gx + 25},${gz + 20}`, Date.now());
}
const old71 = JSON.parse(JSON.stringify(was71.serialize())), righted = new GameRoom({ log: () => {} });
old71.version = 71;
if (!righted.load(old71)) problems.push('a version 71 world would not load');
else {
  const [bx, by, bz] = righted.places.temple.base;
  temple(righted, 'version 71 world');
  if (righted.spots.inside[0] < righted.places.temple.rect[2] || righted.spots.outside[0] !== bx - 60) problems.push('somebody who left the game inside the temple is still shut in there');
  if (righted.get(bx - 1, by + 1, bz + 50) !== 5) problems.push('putting the temple right took something that wasn’t its own');
  if (righted.get(bx - 1, by + 30, bz + 3)) problems.push('putting the temple right left some of the old one');
  const [gx, gz] = righted.places.temple.gate;
  drive(righted, 'version 71 world');
  if (righted.get(gx + 55, 0, gz + 3) !== 24 || righted.get(gx + 30, 0, gz - 20) !== 5) problems.push('the temple’s parking lot took something somebody had put there');
  if (blockId(righted.get(gx + 54, 0, gz + 3)) === 24) problems.push('the temple’s old footpath is still lying across its parking lot');
}

// Junk for every message: nothing should throw (handle() reports it to onError).
const junk = [undefined, null, 0, -1, 1e9, NaN, '', 'x'.repeat(300), [], [1, 2, 3], {}, { x: 1 }, true];
const pick = () => junk[Math.floor(Math.random() * junk.length)];
const fields = ['id', 'x', 'y', 'z', 'h', 'b', 'v', 'kind', 'name', 'text', 'item', 'cells', 'list', 'color', 'on', 'what', 'to', 'key', 'pos', 'rot', 'look', 'msg'];
let sent = 0;
for (const t of Object.keys(room.handlers)) {
  if (t === 'join') continue;
  for (let n = 0; n < 40; n++) {
    const msg = { t };
    for (const f of fields) if (Math.random() < 0.4) msg[f] = pick();
    room.handle(Math.random() < 0.5 ? a : b, msg);
    sent++;
  }
}
for (let i = 0; i < 50; i++) room.tick(0.1);
console.log(`messages: ${Object.keys(room.handlers).length} kinds, ${sent} junk sent`);

// Bodyguards after somebody up on a roof, right over their heads (up to v1.60 they ran till they
// were nowhere at all, and then nobody could click on anything): everybody's still somewhere.
{
  const x = 300, z = 300, climber = join('Climber'), rich = room.wallet(climber);
  room.claims.push({ owner: 'Zed', key: 'zed', x0: x, z0: z, x1: x + 15, z1: z + 15, createdAt: Date.now() });
  room.wallets.zed = { ...rich, owned: ['bodyguards'], guests: [] };
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) for (let y = 0; y < 20; y++) room.world.delete(blockKey(x + i, y, z + j));
  for (let i = 4; i < 9; i++) for (let j = 4; j < 9; j++) room.world.set(blockKey(x + i, 3, z + j), 5);
  room.updateGuards();
  climber.pos = [x + 6.5, 4, z + 6.5];
  room.handle(climber, { t: 'intrude', key: 'zed', how: 'foot' });
  const guards = room.npcs.list.filter(n => n.def.land === 'zed'), put = room.npcs.putBack;
  let after = false;
  room.npcs.putBack = n => problems.push(`${n.def.name} got lost`) && put.call(room.npcs, n);
  for (let i = 0; i < 300; i++) {
    room.tick(0.066);
    after ||= guards.some(n => n.catch);
  }
  if (!guards.length || !after) problems.push('no bodyguard went after the intruder on the roof');
  room.npcs.putBack = put;
  // And if somebody does get lost, they're put back.
  guards[0].pos = [NaN, 0, NaN];
  room.tick(0.066);
  if (!guards[0].pos.every(Number.isFinite)) problems.push('a lost bodyguard stayed lost');
}

// The real saved world, if this computer has one.
const file = new URL('../data/world.json', import.meta.url);
if (fs.existsSync(file)) {
  const bytes = fs.readFileSync(file); // (gzipped since v1.20; older saves are plain JSON)
  const data = JSON.parse((bytes[0] === 0x1f && bytes[1] === 0x8b ? zlib.gunzipSync(bytes) : bytes).toString('utf8'));
  const r = new GameRoom({ log: () => {} });
  if (!r.load(data)) problems.push('data/world.json would not load');
  else {
    terminals(r, 'data/world.json');
    busRoute(r, 'data/world.json');
  }
  console.log(`data/world.json: version ${data.version} -> ${SAVE_VERSION}, ${JSON.stringify(counts(r))}`);
}

// People talking out loud: every recording on the list is there, and a hello finds its own.
const { clips } = JSON.parse(fs.readFileSync(new URL('../public/sounds/people/list.json', import.meta.url)));
const spoken = new Set(Object.entries(clips).flatMap(([v, all]) => all.map(c => `${v}/${c}`)));
for (const f of spoken) if (!fs.existsSync(new URL(`../public/sounds/people/${f}.m4a`, import.meta.url))) problems.push(`no recording ${f}`);
if (!findClip(f => spoken.has(f), voiceOf(-1), 'Hi Zed! Welcome to the Luxe Store! ✨', ['Zed'])) problems.push('Penny has lost her voice');
console.log(`voices: ${spoken.size} recordings`);

if (problems.length) {
  console.log(`PROBLEMS (${problems.length}):\n  ${[...new Set(problems)].slice(0, 20).join('\n  ')}`);
  process.exit(1);
}
console.log(`check ok (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
