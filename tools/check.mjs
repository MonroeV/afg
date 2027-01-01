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
import { generateWorld } from '../public/js/shared/worldgen.js';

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
// each part of it, the air goes nowhere).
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

// The roads to it, and its parking lot: you can drive from the foot of its steps both to the road east of
// it and to the highway south of it (on roads, with nothing over them as low as a bus), and it's by itself.
const drive = (r, what) => {
  const [gx, gz] = r.places.temple.gate, lot = r.claims.find(c => c.key === 'temple_lot'), hill = r.claims.find(c => c.key === 'temple');
  if (!lot) return problems.push(`${what}: no roads to the temple`);
  const road = (x, z) => [22, 23, 55, 56, 57].includes(blockId(r.get(x, 0, z))) && !r.get(x, 1, z) && !r.get(x, 2, z);
  // (It may cross the other road's sidewalk; and it has to be wide enough for a bus.)
  const ok = (x, z) => road(x, z) || ((x > lot.x1 || z > lot.z1) && blockId(r.get(x, 0, z)) === 24);
  const seen = new Set([`${gx + 6},${gz}`]), next = [[gx + 6, gz]];
  let east = false, south = false;
  while (next.length && !(east && south)) {
    const [x, z] = next.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx, b = z + dz, k = `${a},${b}`;
      if (seen.has(k) || Math.abs(a - gx) > 200 || Math.abs(b - gz) > 200 || ![[0, 0], [1, 0], [0, 1], [1, 1]].every(([u, v]) => ok(a + u, b + v))) continue;
      seen.add(k);
      if (a > lot.x1 + 30 && Math.abs(b - gz) < 40 && blockId(r.get(a, 0, b)) === 23) east = true; // (a line along that road)
      else if (b > lot.z1 + 30 && a < lot.x1 && blockId(r.get(a, 0, b)) === 55) south = true;
      else next.push([a, b]);
    }
  }
  if (!east || !south) problems.push(`${what}: no way to drive to the temple from the ${east ? 'south' : 'east'}`);
  if (![...r.vehicles.values()].some(v => v.x > lot.x0 && v.x < lot.x1 && v.z > lot.z0 && v.z < lot.z1)) problems.push(`${what}: no cars parked at the temple`);
  for (const c of r.claims) if (c !== lot && c !== hill && c.x1 > hill.x0 - 40 && c.x0 < lot.x1 + 40 && c.z1 > lot.z0 - 40 && c.z0 < lot.z1 + 40) problems.push(`${what}: the temple is right by ${c.key}`);
};
drive(again, 'new world');
// A world with it where it was before version 74, by the lake, and things people had put there first: it
// moves, they stay, and the land there goes back to how it was.
const lake = new GameRoom({ log: () => {} });
lake.load(saved);
const lotCars = lake.takeDownTemple(generateWorld(2024, false), {}, true);
const theirs = [[-43, 0, 239, 24], [-68, 0, 216, 5], [-68, 1, 216, 5], [-60, 0, 212, 27], [-10, 0, 229, 24], ...[0, 1, 2, 3, 4].map(y => [-85, y, 200, 7]), [-84, 4, 200, 8]];
for (const [x, y, z, b] of theirs) {
  lake.world.set(blockKey(x, y, z), b);
  if (b !== 27 && y < 2) lake.strays.map.set(blockKey(x, y, z), Date.now()); // (flowers, and what grows, aren't kept track of)
}
lake.raiseTemple({ cars: lotCars, near: [-164, 236], second: false }); // (just where it was)
lake.spots = { hill: [-150, 8, 240, 0, Date.now()], plain: [again.places.temple.base[0] + 40, 0, again.places.temple.base[2] + 20, 0, Date.now()] };
const old73 = JSON.parse(JSON.stringify(lake.serialize())), moved = new GameRoom({ log: () => {} });
old73.version = 73;
if (lake.places.temple.rect.join() !== '-229,191,-99,281' || !lake.claims.some(c => c.key === 'temple_lot')) problems.push('could not put a temple by the lake, to move it');
else if (!moved.load(old73)) problems.push('a version 73 world would not load');
else {
  temple(moved, 'version 73 world');
  drive(moved, 'version 73 world');
  const mine = new Set(theirs.map(([x, y, z]) => blockKey(x, y, z))), at = k => k.split(',').map(Number);
  const there = k => at(k)[2] > 140 && at(k)[0] > -260 && at(k)[0] < 140 && !mine.has(k);
  let left = 0, lost = 0;
  for (const [k, v] of moved.world) if (there(k) && again.world.get(k) !== v) left++;
  for (const [k, v] of again.world) if (there(k) && moved.world.get(k) !== v) lost++;
  if (left || lost) problems.push(`where the temple was: ${left} blocks of it left, ${lost} of the land's own missing`);
  if (!theirs.every(([x, y, z, b]) => moved.get(x, y, z) === b)) problems.push('moving the temple took something that was somebody’s');
  if (moved.homes.size !== again.homes.size) problems.push(`moving the temple made ${moved.homes.size - again.homes.size} vehicles`);
  const [px, , pz] = moved.spots.plain, { rect } = moved.places.temple;
  if (moved.spots.hill[1] !== 0 || (px >= rect[0] && px <= rect[2] && pz >= rect[1] && pz <= rect[3])) problems.push('somebody who left the game there comes back in the air, or inside the temple');
}

// The gas trucks: each has a proper spot at its station, and parks straight in it; the helper comes
// out with the hose; and the truck keeps well back from an RV, backs up when it backs up at it, and
// finds a way round. A version 74 world gets the spots too.
{
  const bays = (r, what) => {
    for (const n of [1, 2]) if (!r.places?.[`gas${n}`]?.bay || !r.claims.some(c => c.key === `gas bay ${n}`)) problems.push(`${what}: nowhere for gas truck ${n} to park`);
  };
  const r = new GameRoom({ log: () => {} }), old = new GameRoom({ log: () => {} });
  r.generate();
  bays(r, 'new world');
  const was = JSON.parse(JSON.stringify(r.serialize()));
  was.version = 74;
  for (const n of [1, 2]) {
    const c = was.claims.find(o => o.key === `gas bay ${n}`);
    delete was.places[`gas${n}`].bay;
    was.claims = was.claims.filter(o => o !== c);
    const on = ([x, , z]) => x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1;
    for (const [k] of r.world) if (on(k.split(',').map(Number))) r.world.delete(k);
  }
  const bare = JSON.parse(JSON.stringify(r.serialize()));
  Object.assign(bare, { version: 74, places: was.places, claims: was.claims });
  if (!old.load(bare)) problems.push('a version 74 world would not load');
  else bays(old, 'version 74 world');

  let hoses = 0;
  const c = old.connect(m => {
    const msg = typeof m === 'string' ? JSON.parse(m) : m;
    if (msg.t === 'gas_hose' && msg.npc) hoses++;
  }, () => {});
  old.handle(c, { t: 'join', name: 'Trucker', look: {} });
  const step = 0.05, gas = old.gas;
  gas.update(step);
  const t = gas.trucks[0], v = gas.vehicle(t), { bay } = old.places.gas1;
  const until = (done, most, each) => {
    for (let i = 0; i < most / step && !done(); i++) {
      each?.();
      gas.update(step);
    }
    return done();
  };
  t.left = 0;
  until(() => t.stage === 'drive', 20);
  // An RV across its way, a little way down the road.
  const k = t.path.findIndex((p, i) => i > 1 && Math.hypot(p[0] - t.path[i - 1][0], p[1] - t.path[i - 1][1]) > 45);
  const [ax, az] = t.path[k - 1], [bx, bz] = t.path[k], d = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / d, uz = (bz - az) / d;
  const rv = old.addVehicle({ kind: 'rv', color: '#ffffff', x: ax + ux * 30, y: 0, z: az + uz * 30, h: Math.atan2(-ux, -uz), home: 0 });
  rv.driver = c.id;
  c.car = rv.id;
  const gap = () => Math.hypot(v.x - rv.x, v.z - rv.z) - 3.5 - 4.1, sit = () => { c.pos = [rv.x, 0, rv.z]; };
  sit();
  if (!until(() => t.held > 1, 20) || gap() < 8.5) problems.push(`the gas truck stopped ${gap().toFixed(1)} blocks from an RV`);
  let near = Infinity;
  for (let i = 0; i < 100; i++) {
    rv.x -= ux * 2 * step;
    rv.z -= uz * 2 * step;
    sit();
    gas.update(step);
    near = Math.min(near, gap());
  }
  if (near < 3) problems.push(`the gas truck let an RV back up to ${near.toFixed(1)} blocks from it`);
  if (!until(() => Math.hypot(v.x - rv.x, v.z - rv.z) > 40, 90)) problems.push('the gas truck never found a way round an RV');
  old.vehicles.delete(rv.id);
  c.car = 0;
  c.pos = [bay.x, 0, bay.z - 9];
  if (!until(() => t.stage === 'wait' && t.job?.stage === 2, 600) || Math.hypot(v.x - bay.x, v.z - bay.z) > 0.01 || v.h !== bay.h) problems.push(`the gas truck didn't park in its spot (${t.stage} ${v.x.toFixed(1)},${v.z.toFixed(1)})`);
  if (!hoses || !until(() => !t.job, 30)) problems.push('nobody came out of the gas truck with the hose, or they never went back');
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
