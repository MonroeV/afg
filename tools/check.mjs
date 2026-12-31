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
import { blockKey } from '../public/js/shared/blocks.js';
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
