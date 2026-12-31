// 🍂 Stray builds fade away (since v1.19). Blocks people put down on land that's nobody's (not
// the town's own blocks: those mend themselves, see mend() in game.js) are noted here, with
// when. A little bunch of them (under STRAY_BIG blocks, joined up: something somebody started and
// left, not a finished build) that nobody's touched for STRAY_AFTER fades, a block at a time from
// the top, back to how the map was (empty). Never with anyone nearby, never on anyone's land
// (claiming land keeps everything on it), and never big builds.
import { ISLE_SIDE, blockKey, blockId, shapeOf, isFlower, isCrop, BLOCKS, carryPaint, inBounds } from './blocks.js';
import { claimAt } from './claims.js';

export const STRAY_AFTER = 3 * 24 * 60 * 60 * 1000; // untouched this long (real time)
export const STRAY_BIG = 40; // this many blocks, joined up, and it's a build: it stays
const FADE_EVERY = 30; // seconds between fading a block (from each bunch)
const FADE_MOST = 6; // blocks each time, in all
const AWAY = 24; // blocks from anyone

const parse = k => k.split(',').map(Number);

export class Strays {
  constructor(room) {
    this.room = room;
    this.map = new Map(); // 'x,y,z' -> when it (or the last block next to it) was put down
    this.t = FADE_EVERY;
  }

  // A block was put down (or taken away) by someone.
  note(x, y, z, b) {
    const k = blockKey(x, y, z), room = this.room;
    if (x > ISLE_SIDE) return room.city?.touched(x, z, b); // (Paradise Island: the city builders see to it)
    if (!b || y < 0) return void this.map.delete(k);
    if (room.original?.has(k) || claimAt(room.claims, x, z) || isCrop(b) || isFlower(b)) return void this.map.delete(k);
    this.map.set(k, Date.now());
  }

  save() {
    return [...this.map].map(([k, at]) => [...parse(k), at]);
  }

  load(list) {
    this.map.clear();
    for (const s of Array.isArray(list) ? list : []) {
      if (!Array.isArray(s) || !s.slice(0, 3).every(Number.isInteger) || !Number.isFinite(s[3]) || !inBounds(s[0], s[1], s[2])) continue;
      const k = blockKey(s[0], s[1], s[2]);
      if (this.room.world.has(k)) this.map.set(k, s[3]);
    }
  }

  // Worlds from before v1.19 didn't keep track: the little bunches of plain building blocks that
  // aren't the map's (gen), on nobody's land and well away from any of the town's places, count
  // as strays from now (so they wait STRAY_AFTER like any other). Things the game's upgrades
  // added (sidewalks, trees, lamps, benches...) aren't plain building blocks, or are near a place.
  seed(gen) {
    const room = this.room, made = new Set(), cand = new Set();
    for (const [x, y, z] of gen.blocks) made.add(blockKey(x, y, z));
    const rects = Object.values(room.places || {}).map(p => p?.rect || p?.area || p?.building).filter(r => Array.isArray(r) && r.length >= 4 && r.slice(0, 4).every(Number.isFinite));
    const nearPlace = (x, z) => rects.some(r => x >= Math.min(r[0], r[2]) - 6 && x <= Math.max(r[0], r[2]) + 6 && z >= Math.min(r[1], r[3]) - 6 && z <= Math.max(r[1], r[3]) + 6)
      || Object.values(room.places || {}).some(p => Number.isFinite(p?.x) && Number.isFinite(p?.z) && Math.hypot(p.x - x, p.z - z) < 12);
    for (const [k, v] of room.world) {
      if (made.has(k) || this.map.has(k)) continue;
      const [x, y, z] = parse(k);
      if (y < 0 || !plain(v) || claimAt(room.claims, x, z) || nearPlace(x, z)) continue;
      cand.add(k);
    }
    // Only whole little bunches: one that touches anything else that isn't the map's (an upgrade's
    // things, say) is left alone.
    let n = 0;
    const now = Date.now();
    for (const comp of components(cand)) {
      if (comp.length >= STRAY_BIG) continue;
      let alone = true;
      for (const k of comp) {
        const [x, y, z] = parse(k);
        for (let dx = -1; dx <= 1 && alone; dx++) for (let dy = -1; dy <= 1 && alone; dy++) for (let dz = -1; dz <= 1 && alone; dz++) {
          const nk = blockKey(x + dx, y + dy, z + dz);
          if (!cand.has(nk) && room.world.has(nk) && !made.has(nk) && y + dy >= 0) alone = false;
        }
        if (!alone) break;
      }
      if (!alone) continue;
      for (const k of comp) this.map.set(k, now);
      n += comp.length;
    }
    return n;
  }

  // Every so often (from the room's tick).
  update(dt) {
    if (!this.map.size || (this.t -= dt) > 0) return;
    this.t = FADE_EVERY;
    this.fade();
  }

  // Does this bunch touch something that isn't the map's and isn't a stray: a build from before
  // anyone kept track (or something the game's upgrades added)? Then it's part of that: it stays.
  joined(comp) {
    const room = this.room;
    for (const k of comp) {
      const [x, y, z] = parse(k);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        if (y + dy < 0) continue;
        const nk = blockKey(x + dx, y + dy, z + dz);
        if (!this.map.has(nk) && room.world.has(nk) && !room.original?.has(nk)) return true;
      }
    }
    return false;
  }

  fade(now = Date.now()) {
    const room = this.room, people = [...room.clients.values()].filter(c => c.joined && c.pos);
    // (Gone, or now on someone's land: not a stray any more.)
    for (const k of [...this.map.keys()]) {
      const [x, , z] = parse(k);
      if (!room.world.has(k) || claimAt(room.claims, x, z)) this.map.delete(k);
    }
    const cells = [];
    for (const comp of components(new Set(this.map.keys()))) {
      if (cells.length >= FADE_MOST * 4) break;
      if (comp.length >= STRAY_BIG) continue;
      let last = 0;
      for (const k of comp) last = Math.max(last, this.map.get(k));
      if (now - last < STRAY_AFTER || this.joined(comp)) continue;
      const top = comp.map(parse).sort((a, b) => b[1] - a[1])[0];
      if (people.some(c => Math.hypot(c.pos[0] - top[0] - 0.5, c.pos[2] - top[2] - 0.5) < AWAY)) continue;
      const k = blockKey(...top), old = room.world.get(k);
      room.world.delete(k);
      this.map.delete(k);
      carryPaint(room.paints, k, old, 0);
      room.carrySign?.(k, 0);
      cells.push(...top, 0);
    }
    if (cells.length) {
      room.broadcast({ t: 'many', cells });
      room.onDirty();
    }
    return cells.length / 4;
  }
}

// Plain building blocks (whole cubes: not lights, plants, trees, roads, sidewalks or furniture).
function plain(v) {
  const id = blockId(v), def = BLOCKS[id];
  if (!def || def.light || def.water || def.price || shapeOf(v) !== 'cube' || v > 255) return false;
  return ![7, 8, 87, 88, 89].includes(id); // (logs, leaves, snow, ice, pine needles: trees and winter)
}

// Joined-up bunches (touching, corners too).
function components(set) {
  const seen = new Set(), out = [];
  for (const k of set) {
    if (seen.has(k)) continue;
    const comp = [], q = [k];
    seen.add(k);
    while (q.length) {
      const c = q.pop();
      comp.push(c);
      const [x, y, z] = parse(c);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const n = blockKey(x + dx, y + dy, z + dz);
        if (set.has(n) && !seen.has(n)) {
          seen.add(n);
          q.push(n);
        }
      }
    }
    out.push(comp);
  }
  return out;
}
