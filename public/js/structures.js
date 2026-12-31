// Special things you can make by arranging blocks in a pattern (see the Build Book).
// Every player's game spots these patterns by itself, so no server work is needed.
import { BLOCKS, ISLE_SIDE, blockId, itemOf, blockKey, blockMeta, BED_FOOT } from './shared/blocks.js';

const B = { concrete: 13, log: 7, cobble: 4, lamp: 18, rainbow: 28, metal: 11, black: 17, water: 36, marble: 12, tiles: 20, bounce: 19, glass: 9, bed: 64, planks: 6, lantern: 45, stone: 3, red: 14, yellow: 16, sky: 31, orange: 32, snow: 87 };
const TYPES = ['bed', 'trampoline', 'campfire', 'teleporter', 'cannon', 'fountain', 'tv', 'disco', 'swing', 'zipline', 'hoop', 'balloon', 'rocket', 'volcano', 'fishtank', 'carousel', 'well', 'rainbow', 'snowman'];
const PAINTS = new Set([14, 15, 16, 17, 29, 30, 31, 32, 33, 34]);
const ANCHORS = new Set([B.concrete, B.bounce, B.log, B.lamp, B.metal, B.water, B.glass, B.bed, B.lantern, B.orange, B.rainbow, B.snow]); // (each one's found from one of these)
const PARTS = new Set([...Object.values(B), ...PAINTS]); // everything they're made of
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// For the Build Book: what to build, a top-down picture (block ids, 0 = anything) and what it does.
export const RECIPES = [
  { type: 'bed', icon: '🛏️', name: 'Bed', grid: [[13, 14]], how: 'A Concrete pillow next to a Paint block (any color) with nothing on top.', use: 'Right-click to sleep. You\'ll wake up here when you press R. If everyone sleeps at night, it turns to morning!' },
  { type: 'trampoline', icon: '🤸', name: 'Trampoline', grid: [[19, 19, 19], [19, 19, 19], [19, 19, 19]], how: 'Nine Bounce Pads in a 3 by 3 square.', use: 'Super bounces! Hold Space when you land to bounce higher and higher.' },
  { type: 'campfire', icon: '🔥', name: 'Campfire', grid: [[0, 4, 0], [4, 7, 4], [0, 4, 0]], how: 'A Log with Cobblestone on all four sides.', use: 'A cozy crackling fire that lights up the night.' },
  { type: 'teleporter', icon: '🌀', name: 'Teleporter', grid: [[0, 28, 0], [28, 18, 28], [0, 28, 0]], how: 'A Lamp with Rainbow blocks on all four sides. Build two or more!', use: 'Stand on the Lamp to zoom to the next teleporter.' },
  { type: 'cannon', icon: '💥', name: 'Cannon', grid: [[17]], side: [[17], [11]], how: 'Black Paint on top of a Metal Plate.', use: 'Right-click it to blast yourself into the sky, in the direction you\'re looking!' },
  { type: 'fountain', icon: '⛲', name: 'Fountain', grid: [[0, 12, 0], [12, 36, 12], [0, 12, 0]], how: 'Water with Marble on all four sides.', use: 'Sprays water into the air.' },
  { type: 'tv', icon: '📺', name: 'TV', grid: [[17, 9, 9, 17], [0, 17, 17, 0]], side: [[17, 9, 9, 17], [0, 17, 17, 0]], how: 'Glass with Black Paint at both ends and Black Paint under every Glass block. The screen can be 1, 2 or 3 Glass wide.', use: 'Watch cartoons, news, weather and silly commercials! Right-click it to change the channel.' },
  { type: 'disco', icon: '🪩', name: 'Dance Floor', grid: [[20, 20, 20], [20, 18, 20], [20, 20, 20]], how: 'A Lamp in the middle of eight Floor Tiles.', use: 'Flashing party lights. Press G on it to start a dance party!' },
  { type: 'swing', icon: '🛝', name: 'Swing', grid: [[7, 7, 7]], side: [[7, 7, 7], [7, 0, 7], [7, 0, 7], [7, 0, 7]], how: 'Two Log posts, 3 tall and 2 apart, with 3 Logs across the top.', use: 'A swing hangs from it! Right-click to sit, hold W to swing higher, and press Space to jump off and fly.' },
  { type: 'zipline', icon: '🧗', name: 'Zip Line', grid: [[11]], side: [[11], [7], [7], [7]], how: 'Three Logs with a Metal Plate on top. Build two: one up high (on a hill or a roof) and one lower down.', use: 'A cable joins them. Right-click the high one and zoom down!' },
  { type: 'hoop', icon: '🏀', name: 'Basketball Hoop', grid: [[11]], side: [[11], [11], [11]], how: 'Three Metal Plates stacked up.', use: 'A hoop and backboard appear on top. Throw the Pet Ball through the hoop to score!' },
  { type: 'rocket', icon: '🚀', name: 'Rocket', grid: [[0, 14, 0], [14, 11, 14], [0, 14, 0]], how: 'A Metal Plate with Red Paint on all four sides (and nothing on top).', use: 'A rocket appears! Right-click it: 3, 2, 1, blast off! Float back down with your parachute (WASD steers).' },
  { type: 'volcano', icon: '🌋', name: 'Volcano', grid: [[3, 3, 3], [3, 32, 3], [3, 3, 3]], how: 'Orange Paint in the middle of eight Stone blocks.', use: 'A volcano grows on top. Right-click it to make it ERUPT! (Sometimes it rumbles all by itself.)' },
  { type: 'fishtank', icon: '🐠', name: 'Fish Tank', grid: [[0, 9, 0], [9, 36, 9], [0, 9, 0]], how: 'Water with Glass on all four sides.', use: 'Fish swim in it! Right-click to feed them.' },
  { type: 'carousel', icon: '🎠', name: 'Merry-go-round', grid: [[16, 16, 16], [16, 28, 16], [16, 16, 16]], how: 'A Rainbow block in the middle of eight Yellow Paint blocks.', use: 'It goes round and round! Right-click to ride a horse. Space hops off.' },
  { type: 'well', icon: '⭐', name: 'Wishing Well', grid: [[0, 4, 0], [4, 36, 4], [0, 4, 0]], how: 'Water with Cobblestone on all four sides.', use: 'Right-click to toss in a coin and make a wish!' },
  { type: 'rainbow', icon: '🌈', name: 'Rainbow', grid: [[28]], side: [[28], [31]], how: 'A Rainbow block on top of a Sky Paint block.', use: 'A real rainbow arches across the sky from it!' },
  { type: 'snowman', icon: '⛄', name: 'Snowman', grid: [[87]], side: [[87], [87], [87]], how: 'Three Snow blocks stacked up.', use: 'Eyes, a carrot nose, a hat, a scarf and stick arms appear! Right-click it to say hi.' },
  { type: 'slide', icon: '🎢', name: 'Slide', grid: [[53, 146, 146, 146]], side: [[53, 146, 0, 0], [53, 0, 146, 0], [53, 0, 0, 146]], how: 'Slide blocks in a line going down, each one a step lower than the last (place them facing down the slope), with a Ladder up to the top.', use: 'Whee! Climb up and right-click the slide to zoom down it!' },
  { type: 'balloon', icon: '🎈', name: 'Hot Air Balloon', grid: [[6, 6, 6], [6, 45, 6], [6, 6, 6]], how: 'A Lantern in the middle of eight Planks.', use: 'A balloon floats above it. Right-click to fly! Space fires the burner (up), Shift lets air out (down), WASD steers.' },
];

export class Structures {
  constructor(world) {
    this.world = world;
    this.list = new Map(); // "type:x,y,z" -> { type, x, y, z, ... }
    this.queue = []; // (the city builders' changes, still to look at: x, y, z each)
    this.stale = false;
    this.drainT = 0;
  }

  id(x, y, z) {
    return blockId(this.world.get(x, y, z));
  }

  empty(x, y, z) {
    return !this.world.get(x, y, z);
  }

  // Is there a structure anchored at this cell? Returns it, or null.
  detect(x, y, z) {
    const id = this.id(x, y, z);
    const sides = v => SIDES.every(([dx, dz]) => this.id(x + dx, y, z + dz) === v);
    switch (id) {
      case B.concrete:
        for (const [dx, dz] of SIDES) {
          if (PAINTS.has(this.id(x + dx, y, z + dz)) && this.empty(x, y + 1, z) && this.empty(x + dx, y + 1, z + dz)) {
            return { type: 'bed', x, y, z, dx, dz };
          }
        }
        return null;
      case B.bed: {
        // A Bed block: the head end, with its foot end in front of it.
        const v = this.world.get(x, y, z), q = blockMeta(v) & 3;
        if (blockMeta(v) & BED_FOOT) return null;
        const dx = Math.round(Math.sin(q * Math.PI / 2)), dz = Math.round(Math.cos(q * Math.PI / 2));
        const foot = this.world.get(x + dx, y, z + dz);
        if (blockId(foot) !== B.bed || !(blockMeta(foot) & BED_FOOT) || (blockMeta(foot) & 3) !== q) return null;
        return { type: 'bed', x, y, z, dx, dz, top: y + 0.56, lieY: y + 0.58 };
      }
      case B.bounce: {
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (this.id(x + i, y, z + j) !== B.bounce) return null;
        return { type: 'trampoline', x, y, z };
      }
      case B.log:
        if (sides(B.cobble) && this.empty(x, y + 1, z)) return { type: 'campfire', x, y, z };
        return this.detectSwing(x, y, z);
      case B.lantern:
        return AROUND.every(([dx, dz]) => this.id(x + dx, y, z + dz) === B.planks) ? { type: 'balloon', x, y, z } : null;
      case B.lamp:
        if (sides(B.rainbow) && this.empty(x, y + 1, z) && this.empty(x, y + 2, z)) return { type: 'teleporter', x, y, z };
        if (AROUND.every(([dx, dz]) => this.id(x + dx, y, z + dz) === B.tiles)) return { type: 'disco', x, y, z };
        return null;
      case B.metal:
        // A rocket on its launch pad: room above for the rocket.
        if (sides(B.red) && [1, 2, 3].every(d => this.empty(x, y + d, z))) return { type: 'rocket', x, y, z };
        if (this.id(x, y + 1, z) === B.black) return { type: 'cannon', x, y, z };
        // A zip line post: three logs with the metal plate on top.
        if ([1, 2, 3].every(d => this.id(x, y - d, z) === B.log) && this.empty(x, y + 1, z)) return { type: 'zipline', x, y, z };
        // A hoop: three metal plates stacked (anchored at the bottom one).
        if (this.id(x, y - 1, z) !== B.metal && this.id(x, y + 1, z) === B.metal && this.id(x, y + 2, z) === B.metal && this.empty(x, y + 3, z)) return { type: 'hoop', x, y, z, ...this.hoopFacing(x, y, z) };
        return null;
      case B.water:
        if (sides(B.marble)) return { type: 'fountain', x, y, z };
        if (sides(B.glass)) return { type: 'fishtank', x, y, z };
        if (sides(B.cobble)) return { type: 'well', x, y, z };
        return null;
      case B.snow:
        // A snowman: three snow blocks, one on top of another (found from the bottom one).
        if (this.id(x, y - 1, z) !== B.snow && this.id(x, y + 1, z) === B.snow && this.id(x, y + 2, z) === B.snow && this.empty(x, y + 3, z)) return { type: 'snowman', x, y, z, ...this.hoopFacing(x, y, z) };
        return null;
      case B.orange:
        return AROUND.every(([dx, dz]) => this.id(x + dx, y, z + dz) === B.stone) && this.empty(x, y + 1, z) ? { type: 'volcano', x, y, z } : null;
      case B.rainbow:
        if (AROUND.every(([dx, dz]) => this.id(x + dx, y, z + dz) === B.yellow) && this.empty(x, y + 1, z)) return { type: 'carousel', x, y, z };
        if (this.id(x, y - 1, z) === B.sky && this.empty(x, y + 1, z)) return { type: 'rainbow', x, y, z, ...this.rainbowFacing(x, y, z) };
        return null;
      case B.glass:
        return this.detectTV(x, y, z);
    }
    return null;
  }

  // A swing frame: this log is the bottom of the first post; the second post is two along (+x or
  // +z), and three logs join their tops. Nothing in between, so there's room to swing.
  detectSwing(x, y, z) {
    for (const [ax, az] of [[1, 0], [0, 1]]) {
      const at = (i, dy) => this.id(x + ax * i, y + dy, z + az * i);
      if (at(0, -1) === B.log) continue;
      const posts = [0, 1, 2, 3].every(dy => at(0, dy) === B.log && at(2, dy) === B.log) && at(1, 3) === B.log;
      if (!posts || ![0, 1, 2].every(dy => this.empty(x + ax, y + dy, z + az))) continue;
      return { type: 'swing', x, y, z, ax, az };
    }
    return null;
  }

  // Which way a rainbow goes: along whichever way is more open (it lands about 14 blocks away).
  rainbowFacing(x, y, z) {
    let best = { ax: 1, az: 0 }, most = -1;
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let open = 0;
      for (let d = 1; d <= 14; d++) if (this.empty(x + ax * d, y + 1, z + az * d)) open++;
      if (open > most) [best, most] = [{ ax, az }, open];
    }
    return best;
  }

  // Which way a hoop faces: toward the most open ground around it (where people throw from).
  hoopFacing(x, y, z) {
    let best = { fx: 0, fz: 1 }, most = -1;
    for (const [fx, fz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      let open = 0;
      for (let d = 1; d <= 5; d++) for (let s = -1; s <= 1; s++) if (this.empty(x + fx * d + fz * s, y, z + fz * d + fx * s)) open++;
      if (open > most) [best, most] = [{ fx, fz }, open];
    }
    return best;
  }

  // A TV: a row of 1-3 Glass with Black Paint at each end and under each Glass.
  // It's anchored at the first Glass in the row.
  detectTV(x, y, z) {
    for (const [ax, az] of [[1, 0], [0, 1]]) {
      if (this.id(x - ax, y, z - az) !== B.black) continue;
      let w = 0;
      while (w < 3 && this.id(x + ax * w, y, z + az * w) === B.glass && this.id(x + ax * w, y - 1, z + az * w) === B.black) w++;
      if (w > 0 && this.id(x + ax * w, y, z + az * w) === B.black) return { type: 'tv', x, y, z, ax, az, width: w };
    }
    return null;
  }

  recheck(x, y, z) {
    for (const type of TYPES) this.list.delete(`${type}:${blockKey(x, y, z)}`);
    const s = this.detect(x, y, z);
    if (s) this.list.set(`${s.type}:${blockKey(x, y, z)}`, s);
  }

  // A block changed: look again at everything it could be part of.
  changed(x, y, z) {
    // Wide enough to reach the anchor of a 3-wide TV from its far end.
    // (and down to the bottom of a swing post from the beam on top).
    for (let dx = -4; dx <= 4; dx++)
      for (let dy = -4; dy <= 3; dy++)
        for (let dz = -4; dz <= 4; dz++) this.recheck(x + dx, y + dy, z + dz);
    this.version = (this.version || 0) + 1;
  }

  // The city builders on Paradise Island (since v1.49) change dozens of blocks a second, all the
  // time. Those wait in a queue (only the ones that could be part of something), and drain looks
  // at a few each frame.
  later(x, y, z, old, v) {
    if (BLOCKS[blockId(itemOf(old))]?.light || BLOCKS[blockId(itemOf(v))]?.light) this.stale = true;
    if (PARTS.has(blockId(old)) || PARTS.has(blockId(v))) this.queue.push(x, y, z);
  }

  drain(dt) {
    if (this.queue.length > 12000) return this.scan(); // (heaps at once: just look at everything)
    for (let n = Math.min(10, Math.ceil(this.queue.length / 180)); n > 0; n--) {
      const z = this.queue.pop(), y = this.queue.pop(), x = this.queue.pop();
      // (Something here before that isn't whole any more?)
      for (const [k, s] of this.list) {
        if (Math.abs(s.x - x) > 4 || Math.abs(s.z - z) > 4 || Math.abs(s.y - y) > 4 || this.detect(s.x, s.y, s.z)?.type === s.type) continue;
        this.list.delete(k);
        this.stale = true;
      }
      for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 3; dy++) for (let dz = -4; dz <= 4; dz++) {
        if (!ANCHORS.has(this.id(x + dx, y + dy, z + dz))) continue;
        const s = this.detect(x + dx, y + dy, z + dz), k = s && `${s.type}:${blockKey(s.x, s.y, s.z)}`;
        if (!s || this.list.has(k)) continue;
        this.list.set(k, s);
        this.stale = true;
      }
    }
    // (Lamps and the rest are looked for again whenever the version changes: not too often.)
    if ((this.drainT -= dt) > 0 || !this.stale) return;
    this.drainT = 3;
    this.stale = false;
    this.version = (this.version || 0) + 1;
  }

  scan() {
    this.queue.length = 0;
    this.version = (this.version || 0) + 1;
    this.list.clear();
    for (const [k, v] of this.world.blocks) {
      if (!ANCHORS.has(blockId(v))) continue;
      const [x, y, z] = k.split(',').map(Number);
      // (The list was just emptied: nothing to take off it first, as recheck would. Since
      // v1.24: that was most of the time this took, joining.)
      const s = this.detect(x, y, z);
      if (s) this.list.set(`${s.type}:${k}`, s);
    }
  }

  ofType(type) {
    return [...this.list.values()].filter(s => s.type === type);
  }

  // The structure that includes this block (for right-clicking beds and cannons).
  at(x, y, z) {
    for (const s of this.list.values()) {
      if (s.type === 'bed' && ((s.x === x && s.y === y && s.z === z) || (s.x + s.dx === x && s.y === y && s.z + s.dz === z))) return s;
      if (s.type === 'cannon' && s.x === x && s.z === z && (y === s.y || y === s.y + 1)) return s;
      if (s.type === 'zipline' && s.x === x && s.z === z && y <= s.y && y >= s.y - 3) return s;
      if (s.type === 'hoop' && s.x === x && s.z === z && y >= s.y && y <= s.y + 2) return s;
      if (s.type === 'balloon' && s.y === y && Math.abs(x - s.x) <= 1 && Math.abs(z - s.z) <= 1) return s;
      // (Any block of these: the middle, or what's round it.)
      if (['rocket', 'volcano', 'fishtank', 'carousel', 'well'].includes(s.type) && s.y === y && Math.abs(x - s.x) <= 1 && Math.abs(z - s.z) <= 1) return s;
      if (s.type === 'rainbow' && s.x === x && s.z === z && (y === s.y || y === s.y - 1)) return s;
      if (s.type === 'snowman' && s.x === x && s.z === z && y >= s.y && y <= s.y + 2) return s;
      if (s.type === 'swing') {
        for (let i = 0; i <= 2; i++) {
          const cx = s.x + s.ax * i, cz = s.z + s.az * i;
          if (x === cx && z === cz && y >= s.y && y <= s.y + 3 && (i !== 1 || y === s.y + 3)) return s;
        }
      }
      if (s.type === 'tv' && y >= s.y - 1 && y <= s.y) {
        // Any block of the TV (screen, frame or stand) counts.
        for (let i = -1; i <= s.width; i++) if (x === s.x + s.ax * i && z === s.z + s.az * i) return s;
      }
    }
    return null;
  }

  // Is (x, y, z) a bounce pad that belongs to a trampoline?
  trampolineAt(x, y, z) {
    for (const s of this.list.values()) {
      if (s.type === 'trampoline' && s.y === y && x >= s.x && x <= s.x + 2 && z >= s.z && z <= s.z + 2) return s;
    }
    return null;
  }

  // The teleporter after this one (in a fixed order, so everyone agrees).
  nextTeleporter(from) {
    // (Paradise Island's only go round the island.)
    const all = this.ofType('teleporter').filter(t => (t.x > ISLE_SIDE) === (from.x > ISLE_SIDE)).sort((a, b) => a.x - b.x || a.z - b.z || a.y - b.y);
    if (all.length < 2) return null;
    const i = all.findIndex(t => t.x === from.x && t.y === from.y && t.z === from.z);
    return all[(i + 1) % all.length];
  }

  near(pos, range) {
    const out = [];
    for (const s of this.list.values()) {
      const dx = s.x + 0.5 - pos.x, dz = s.z + 0.5 - pos.z;
      if (dx * dx + dz * dz < range * range) out.push(s);
    }
    return out;
  }
}
