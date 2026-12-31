// The tools the builders' plans are drawn with (buildplans.js): smooth shapes made of blocks, floors,
// stairs, and furnished rooms. On top of the little kit in toys.js: across, up, ahead.
import { f, kit } from './toys.js';
import { BLOCKS } from './blocks.js';

export { f };
export const GRASS = 1, DIRT = 2, STONE = 3, COBBLE = 4, BRICK = 5, PLANKS = 6, LOG = 7, LEAVES = 8, GLASS = 9, SAND = 10, METAL = 11, MARBLE = 12, CONCRETE = 13, RED = 14, BLUE = 15, YELLOW = 16, BLACK = 17,
  LAMP = 18, BOUNCE = 19, TILES = 20, DOOR = 21, ROAD = 22, PAVING = 24, WOOD = 25, ROOF = 26, FLOWERS = 27, RAINBOW = 28, PINK = 29, MINT = 30, SKY = 31, ORANGE = 32, PURPLE = 33, GREEN = 34, CARPET = 35, WATER = 36,
  MIRROR = 37, GOLD = 38, TABLE_LAMP = 39, FLOOR_LAMP = 40, CEILING = 41, CHANDELIER = 42, CANDLE = 43, LAVA_LAMP = 44, LANTERN = 45, GARDEN_LIGHT = 47, TORCH = 48, PARTY = 49, NEON_PINK = 50, NEON_BLUE = 51, NEON_GREEN = 52,
  LADDER = 53, RAIL = 54, TINTED = 59, CHAIR = 60, COUCH = 61, TABLE = 62, SHELF = 63, BED = 64, PAINTING = 65, POSTER = 66, POT = 67, TEDDY = 68, DESK = 73, SWIVEL = 74, COMPUTER = 75, FILING = 76, COOLER = 77, BOARD = 78, PIANO = 79,
  FISH = 80, STATUE = 81, SNOW = 87, ICE = 88, PINE = 89, OVEN = 92, UMBRELLA = 98, HAY = 99, PUMPKIN = 100, PICNIC = 102, LIFT = 103, SLIDE = 146, STAIRS = 149, FALLS = 152;
// Windows are Clear Glass (Glass with black at its ends and under it is a TV!).
export const PANE = 112;
export const N = [0, 1], S = [0, -1], E = [1, 0], W = [-1, 0];
const DOOR_TOP = 8, BED_FOOT = 4;

// The same "random" number (0 to 1) for the same spot, always.
export const spot = (a, y, b) => {
  const n = Math.sin(a * 127.1 + y * 311.7 + b * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---------- Shapes: functions that say whether a spot is inside them ----------

export const ball = (a, y, b, ra, ry = ra, rb = ra) => (i, j, l) => ((i - a) / ra) ** 2 + ((j - y) / ry) ** 2 + ((l - b) / rb) ** 2 <= 1;
// A tube from p to q, r thick at one end and r2 at the other.
export const limb = (p, q, r, r2 = r) => {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], n = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
  return (i, j, l) => {
    const t = clamp(((i - p[0]) * d[0] + (j - p[1]) * d[1] + (l - p[2]) * d[2]) / n, 0, 1);
    return (i - p[0] - d[0] * t) ** 2 + (j - p[1] - d[1] * t) ** 2 + (l - p[2] - d[2] * t) ** 2 <= mix(r, r2, t) ** 2;
  };
};
// Straight up, with a radius for every height: r(y) (0 or less: nothing there).
export const lathe = (a, b, r) => (i, j, l) => {
  const q = r(j);
  return q > 0 && (i - a) ** 2 + (l - b) ** 2 <= q * q;
};
export const brick = (a0, a1, y0, y1, b0, b1) => (i, j, l) => i >= a0 && i <= a1 && j >= y0 && j <= y1 && l >= b0 && l <= b1;
export const any = (...s) => (i, j, l) => s.some(q => q(i, j, l));

export function pen(furnished = true) {
  const k = kit(), { cells } = k, key = (a, y, b) => `${a},${y},${b}`, kept = new Set(), outs = new Set();
  let groups = 0;
  const free = (a, y, b) => !cells.has(key(a, y, b)) && !kept.has(key(a, y, b)) && !outs.has(key(a, y, b));
  Object.assign(k, {
    has: (a, y, b) => cells.has(key(a, y, b)),
    at: (a, y, b) => cells.get(key(a, y, b))?.[3],
    free,
    // Nothing (no furniture, no carpet) goes here: it's the way through.
    keep(a0, a1, y0, y1, b0, b1) {
      for (let a = a0; a <= a1; a++) for (let y = y0; y <= y1; y++) for (let b = b0; b <= b1; b++) kept.add(key(a, y, b));
    },
    // Not in the room at all (it's outside, or in the wall).
    outside(a, y, b, h = 4) {
      for (let u = 0; u <= h; u++) outs.add(key(a, y + u, b));
    },
    walk: (a, y, b) => !cells.has(key(a, y, b)) && !outs.has(key(a, y, b)),
    clear: (a0, a1, y0, y1, b0, b1) => {
      for (let a = a0; a <= a1; a++) for (let y = y0; y <= y1; y++) for (let b = b0; b <= b1; b++) k.hole(a, y, b);
    },
    // A shape: only its skin (hollow inside), or all of it. [a0, a1, y0, y1, b0, b1]: where to look.
    shape(inside, [a0, a1, y0, y1, b0, b1], v, solid = false) {
      [a0, a1, y0, y1, b0, b1] = [Math.floor(a0), Math.ceil(a1), Math.max(0, Math.floor(y0)), Math.ceil(y1), Math.floor(b0), Math.ceil(b1)];
      for (let a = a0; a <= a1; a++) for (let y = y0; y <= y1; y++) for (let b = b0; b <= b1; b++) {
        if (!inside(a, y, b)) continue;
        if (!solid && inside(a + 1, y, b) && inside(a - 1, y, b) && inside(a, y + 1, b) && (y === 0 || inside(a, y - 1, b)) && inside(a, y, b + 1) && inside(a, y, b - 1)) continue;
        const q = typeof v === 'function' ? v(a, y, b) : v;
        if (q) k.put(a, y, b, q);
      }
    },
    // A floor inside a shape, at one height.
    deck(inside, y, [a0, a1, b0, b1], v) {
      for (let a = Math.floor(a0); a <= a1; a++) for (let b = Math.floor(b0); b <= b1; b++) if (inside(a, y, b) && !cells.has(key(a, y, b))) k.put(a, y, b, typeof v === 'function' ? v(a, y, b) : v);
    },
    // A round wall (or a filled-in circle).
    ring(a, b, r, y0, y1, v, filled = false) {
      const n = Math.ceil(r);
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const d = Math.hypot(i, j);
        if (d <= r + 0.4 && (filled || d > r - 0.7)) k.box(a + i, a + i, y0, y1, b + j, b + j, v);
      }
    },
    // A door (shut), looking the way `d` goes in. Nothing's put in its way.
    gate(a, y, b, d = N) {
      const g = `d${++groups}`;
      cells.set(key(a, y, b), [a, y, b, f(DOOR, ...d), g]);
      cells.set(key(a, y + 1, b), [a, y + 1, b, f(DOOR, ...d, DOOR_TOP), g]);
      for (const s of [-2, -1, 1, 2]) k.keep(a + d[0] * s, a + d[0] * s, y, y + 1, b + d[1] * s, b + d[1] * s);
    },
    // A way through a wall (or a floor's hole), with room to walk either side.
    gap(a, y, b, d = N, h = 2) {
      for (let i = 0; i < h; i++) k.hole(a, y + i, b);
      for (let s = -2; s <= 2; s++) k.keep(a + d[0] * s, a + d[0] * s, y, y + 1, b + d[1] * s, b + d[1] * s);
    },
    rail: (a, y, b, ...sides) => free(a, y, b) && k.put(a, y, b, { id: RAIL, rails: sides }),
    // Railings round the edge of a flat rectangle.
    rails(a0, a1, y, b0, b1, skip = () => false) {
      for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
        const s = [a === a0 && W, a === a1 && E, b === b0 && S, b === b1 && N].filter(Boolean);
        if (s.length && !skip(a, b)) k.rail(a, y, b, ...s);
      }
    },
    // Straight stairs, h steps up from (a, y, b) going d: the last one's in the floor above. `under`:
    // what's under them (0: nothing).
    climb(a, y, b, d, h, under = 0, wide = 1) {
      const [da, db] = d, [ra, rb] = [Math.abs(db), Math.abs(da)];
      for (let w = 0; w < wide; w++) for (let i = -1; i <= h; i++) {
        const ca = a + da * i + ra * w, cb = b + db * i + rb * w;
        if (i >= 0 && i < h) {
          k.put(ca, y + i, cb, f(STAIRS, -da, -db));
          if (under && i) k.box(ca, ca, y, y + i - 1, cb, cb, under);
          for (let u = 1; u <= 3; u++) k.hole(ca, y + i + u, cb);
        }
        k.keep(ca, ca, y + Math.max(0, i), y + h + 1, cb, cb);
      }
    },
    // Stairs round and round a post, r out from it: up from y by `rise`, a corner's a landing.
    // They start at the corner (a - r, b - r), and go round once every 8r - 4 up (r 1: 4).
    spiral(a, b, y, rise, { r = 1, step = PLANKS, post = LOG, turn = 0 } = {}) {
      if (post) k.box(a, a, y, y + rise + 1, b, b, post);
      const path = [];
      for (let i = -r; i < r; i++) path.push([i, -r, 1, 0]);
      for (let i = -r; i < r; i++) path.push([r, i, 0, 1]);
      for (let i = r; i > -r; i--) path.push([i, r, -1, 0]);
      for (let i = r; i > -r; i--) path.push([-r, i, 0, -1]);
      const n = path.length;
      k.keep(a - r, a + r, y, y + rise + 1, b - r, b + r);
      const open = [];
      for (let i = turn * 2 * r, up = 0; up < rise; i++) {
        const [i0, j0, da, db] = path[i % n], ca = a + i0, cb = b + j0, corner = Math.abs(i0) === r && Math.abs(j0) === r;
        if (corner) {
          if (up) k.put(ca, y + up - 1, cb, step);
          open.push([ca, y + up, cb]);
        } else {
          k.put(ca, y + up, cb, f(STAIRS, -da, -db));
          open.push([ca, y + up + 1, cb]);
          up++;
        }
        if (up === rise) {
          const [i1, j1] = path[(i + 1) % n];
          k.put(a + i1, y + rise - 1, b + j1, step);
          open.push([a + i1, y + rise, b + j1]);
        }
      }
      for (const [ca, cy, cb] of open) for (let u = 0; u < 3; u++) if (cy + u < y + rise + 2) k.hole(ca, cy + u, cb);
    },
    // An elevator at (a, b), its doors looking d: stops at each of these heights. (From the first.)
    lift(a, b, d, stops, top) {
      for (let y = stops[0]; y < top; y++) k.put(a, y, b, f(LIFT, ...d, (stops.includes(y) ? 1 : stops.includes(y - 1) ? 2 : 0) << 2));
      for (const y of [...stops, top]) {
        k.gap(a + d[0], y, b + d[1], d);
        k.keep(a + d[0] * 2, a + d[0] * 2, y, y + 1, b + d[1] * 2, b + d[1] * 2);
      }
    },
    // A ladder on the front of a post (holes in the floors as it goes through them).
    ladder(a, b, y0, y1, d = S, post = LOG) {
      if (post) k.box(a - d[0], a - d[0], y0, y1 - 1, b - d[1], b - d[1], post);
      for (let y = y0; y < y1; y++) k.put(a, y, b, f(LADDER, ...d));
      k.keep(a, a, y0, y1 + 1, b, b);
      k.keep(a + d[0], a + d[0], y0, y1 + 1, b + d[1], b + d[1]);
    },
    // A tree: a fat trunk and a round top.
    tree(a, b, h, r, leaf = LEAVES, y = 0) {
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let u = -r; u <= r; u++) {
        const d = Math.hypot(i, j, u * 1.25) + spot(a + i, u, b + j) * 0.8;
        if (d <= r + 0.3 && free(a + i, y + h + u, b + j)) k.put(a + i, y + h + u, b + j, leaf);
      }
      k.box(a, a, y, y + h - 1, b, b, LOG);
    },
    palm(a, b, h, y = 0) {
      k.box(a, a, y, y + h - 1, b, b, LOG);
      k.put(a, y + h, b, LEAVES);
      for (const [da, db] of [E, W, N, S]) for (let i = 1; i <= 3; i++) if (free(a + da * i, y + h - (i > 2 ? 1 : 0), b + db * i)) k.put(a + da * i, y + h - (i > 2 ? 1 : 0), b + db * i, LEAVES);
    },
    fresh: () => pen(furnished),
    room: (kind, a0, a1, b0, b1, y, back, more) => furnished && furnish(k, kind, a0, a1, b0, b1, y, back, more),
    // Everything that's drawn. (No carpet over the stairs, or hanging in the air.)
    done() {
      tidy(k);
      const [c0, c1, d0, d1] = k.clip || [-Infinity, Infinity, -Infinity, Infinity];
      return k.list().filter(([a, y, b, v]) => {
        if (a < c0 || a > c1 || b < d0 || b > d1) return false;
        const flat = typeof v === 'number' && [WOOD, CARPET, PAVING].includes(v);
        return !flat || ((y === 0 || cells.has(key(a, y - 1, b))) && !(y && kept.has(key(a, y, b)) && !solidAt(k, a, y - 1, b)));
      });
    },
  });
  return k;
}
// Some patterns of blocks turn into things by themselves (structures.js): three Snow in a stack is a
// snowman, Black Paint on Metal is a cannon… Only where they're meant to (k.real: 'a,y,b').
function tidy(k) {
  const id = (a, y, b) => {
    const v = k.at(a, y, b);
    return typeof v === 'object' ? v.id : v || 0;
  };
  for (const [a, y, b, v, g] of [...k.cells.values()]) {
    if (g || k.real?.has(`${a},${y},${b}`)) continue;
    if ((v === SNOW || v === METAL) && id(a, y - 1, b) === v && id(a, y - 2, b) === v && id(a, y - 3, b) !== v && !id(a, y + 1, b)) k.put(a, y, b, v === SNOW ? MARBLE : CONCRETE);
    else if (v === METAL && id(a, y + 1, b) === BLACK) k.put(a, y, b, CONCRETE);
  }
  for (const [a, y, b, v] of [...k.cells.values()])
    if (v === CONCRETE && !id(a, y + 1, b) && [N, S, E, W].some(([i, j]) => PAINTS.has(id(a + i, y, b + j)) && !id(a + i, y + 1, b + j))) k.put(a, y, b, STONE);
}
const PAINTS = new Set([RED, BLUE, YELLOW, BLACK, PINK, MINT, SKY, ORANGE, PURPLE, GREEN]);

const solidAt = (k, a, y, b) => {
  const v = k.at(a, y, b);
  return !!v && !BLOCKS[typeof v === 'object' ? v.id : v].shape;
};

// ---------- Furnished rooms ----------

// A room between these walls (all inside), with its best things along the `back` wall. Things only
// go where there's nothing yet (never in a doorway or on the stairs), so any room works, a small one
// with less in it. h: how high it is.
function furnish(k, kind, a0, a1, b0, b1, y, back, { h = 4, rug = CARPET, light = CEILING, color = BLUE, glow = NEON_BLUE } = {}) {
  const inn = [-back[0], -back[1]], right = back[1] ? [back[1], 0] : [0, -back[0]];
  const w = back[1] ? a1 - a0 + 1 : b1 - b0 + 1, d = back[1] ? b1 - b0 + 1 : a1 - a0 + 1;
  const oa = back[1] ? (right[0] > 0 ? a0 : a1) : back[0] > 0 ? a1 : a0, ob = back[1] ? (back[1] > 0 ? b1 : b0) : right[1] > 0 ? b0 : b1;
  // u along the back wall, v out from it.
  const A = (u, v) => oa + right[0] * u + inn[0] * v, B = (u, v) => ob + right[1] * u + inn[1] * v;
  const ok = (u, v, up = 0) => u >= 0 && u < w && v >= 0 && v < d && up < h && k.free(A(u, v), y + up, B(u, v));
  const way = { in: inn, out: back, right, left: [-right[0], -right[1]] };
  // Nothing may cut the room in two (you can always walk to everything): how many separate bits of
  // floor there are now.
  const parts = () => {
    const seen = new Uint8Array(w * d);
    let n = 0;
    for (let i = 0; i < w * d; i++) {
      if (seen[i] || !k.walk(A(i % w, Math.floor(i / w)), y, B(i % w, Math.floor(i / w)))) continue;
      n++;
      const todo = [i];
      seen[i] = 1;
      while (todo.length) {
        const j = todo.pop(), u = j % w, v = Math.floor(j / w);
        for (const [p, q] of [[u + 1, v], [u - 1, v], [u, v + 1], [u, v - 1]]) {
          if (p < 0 || q < 0 || p >= w || q >= d || seen[q * w + p] || !k.walk(A(p, q), y, B(p, q))) continue;
          seen[q * w + p] = 1;
          todo.push(q * w + p);
        }
      }
    }
    return n;
  };
  let whole = parts(), loose = false;
  // Put these in together, or (if they'd be in the way) not at all.
  const together = (list, draw) => {
    if (!all(...list)) return false;
    loose = true;
    draw();
    loose = false;
    const n = parts();
    if (n > whole) {
      for (const [u, v, up = 0] of list) k.hole(A(u, v), y + up, B(u, v));
      return false;
    }
    whole = n;
    return true;
  };
  const put = (u, v, up, item, dir) => {
    if (!ok(u, v, up)) return false;
    k.put(A(u, v), y + up, B(u, v), dir ? f(item, ...way[dir]) : item);
    if (up || loose || !item || item === WATER) return true;
    const n = parts();
    if (n > whole) {
      k.hole(A(u, v), y, B(u, v));
      return false;
    }
    whole = n;
    return true;
  };
  const all = (...list) => list.every(([u, v, up = 0]) => ok(u, v, up));
  const pic = (u, v, up, dir, n = 0, art = PAINTING) => ok(u, v, up) && k.put(A(u, v), y + up, B(u, v), f(art, ...way[dir], n << 2));
  const c = Math.floor((w - 1) / 2);
  // (In a round room the wall may be further in: the nearest place it goes.)
  const bed = (u0, near = 2) => {
    let u = u0, v = 0, found = false;
    for (v = 0; v < Math.max(1, d - 1) && !found; v++) for (let e = 0; e <= near * 2 && !found; e++) {
      u = u0 + (e % 2 ? 1 : -1) * Math.ceil(e / 2);
      found = all([u, v], [u, v + 1]) && v;
      if (found === 0) found = true;
      else if (found) found = v + 1;
    }
    if (!found) return false;
    v--;
    const g = `b${A(u, v)},${y},${B(u, v)}`;
    if (!together([[u, v], [u, v + 1]], () => {
      for (const [i, m] of [[0, 0], [1, BED_FOOT]]) k.cells.set(`${A(u, v + i)},${y},${B(u, v + i)}`, [A(u, v + i), y, B(u, v + i), f(BED, ...inn, m), g]);
    })) return false;
    bedV = v;
    return u + 1;
  };
  let bedV = 0, tvV = 0;
  // A real TV (it has channels, and a video game): n wide, along the back wall or (flip) the front one.
  const tv = (u, n = 2, flip = false) => {
    for (; n > 0; n--) for (let i0 = 0; i0 < Math.max(1, d >> 1); i0++) for (const s of [0, 1, -1, 2, -2]) {
      const v = flip ? d - 1 - i0 : i0;
      const u0 = u + s - Math.floor(n / 2), list = [];
      for (let i = 0; i <= n + 1; i++) list.push([u0 + i, v, 0], [u0 + i, v, 1]);
      if (!together(list, () => {
        for (let i = 0; i <= n + 1; i++) {
          put(u0 + i, v, 0, BLACK);
          put(u0 + i, v, 1, i && i <= n ? GLASS : BLACK);
        }
      })) continue;
      tvV = v;
      return u0 + (n + 1) / 2;
    }
    return null;
  };
  const table = (u, v, long = 1, top = CANDLE) => {
    for (let i = 0; i < long; i++) {
      if (!put(u + i, v, 0, TABLE)) continue;
      if (i % 2 === 0) put(u + i, v, 1, top);
      put(u + i, v - 1, 0, CHAIR, 'in');
      put(u + i, v + 1, 0, CHAIR, 'out');
    }
  };
  const lay = (v, u0 = 0, u1 = w - 1, v0 = 0, v1 = d - 1) => {
    for (let u = u0; u <= u1; u++) for (let i = v0; i <= v1; i++) if (u >= 0 && u < w && i >= 0 && i < d) k.floor(A(u, i), A(u, i), B(u, i), B(u, i), y, v);
  };
  const lamp = () => {
    for (const [u, v] of w > 9 && d > 4 ? [[2, d >> 1], [w - 3, d >> 1]] : [[w >> 1, d >> 1]]) put(u, v, h - 1, light);
  };
  lay(WOOD);
  const rooms = {
    living() {
      const m = tv(c, w > 7 ? 3 : 2) ?? c, u = Math.round(m) - 1, v = Math.min(d - 1, tvV + 4);
      lay(rug, u - 1, u + 3, 1, v);
      for (let i = 0; i < 3; i++) put(u + i, v, 0, COUCH, 'out');
      if (v > tvV + 2) put(u + 1, v - 2, 0, TABLE) && put(u + 1, v - 2, 1, LAVA_LAMP);
      for (const [q, dir] of [[u - 1, 'right'], [u + 3, 'left']]) put(q, v - 1, 0, COUCH, dir);
      put(0, 0, 0, FLOOR_LAMP);
      put(w - 1, 0, 0, POT);
      put(0, d - 1, 0, FISH);
      put(w - 1, d - 1, 0, SHELF) && put(w - 1, d - 1, 1, SHELF);
      pic(c, 0, 2, 'in', 1);
    },
    bedroom() {
      const u = Math.max(1, c);
      const first = bed(u, w), v0 = bedV, two = (first ? 1 : 0) + (first && w > 4 && bed(first, 1) ? 1 : 0);
      lay(rug, u - 1, u + 2, 1, 3);
      for (const q of [u - 1, u + (two > 1 ? 2 : 1)]) put(q, v0, 0, TABLE) && put(q, v0, 1, TABLE_LAMP);
      pic(u, 0, 2, 'in', 2);
      if (d > 4) tv(u, w > 5 ? 2 : 1, true);
      else if (w > 6) tv(w - 2, 1);
      put(0, d - 1, 0, SHELF) && put(0, d - 1, 1, SHELF);
      put(w - 1, 0, 0, TEDDY, 'in');
      put(w - 1, d - 2, 0, DESK, 'right') && (put(w - 1, d - 2, 1, COMPUTER, 'left'), put(w - 2, d - 2, 0, SWIVEL, 'right'));
      put(0, 0, 0, POT);
    },
    kids() {
      // Bunks with a teddy each, somewhere to draw, toys, and their own little TV.
      lay(rug, 1, w - 2, 1, d - 2);
      bed(0);
      bed(w - 1);
      if (w > 6) bed(c, 1);
      for (const q of [1, w - 2]) put(q, 0, 0, TEDDY, 'in');
      if (w > 4) tv(c, 1, true);
      put(0, d - 1, 0, SHELF) && put(0, d - 1, 1, LAVA_LAMP);
      put(w - 1, d - 1, 0, color) && put(w - 1, d - 1, 1, TEDDY, 'out');
      put(0, 3, 0, DESK, 'left') && put(0, 3, 1, TABLE_LAMP);
      pic(0, 0, 2, 'in', 0, POSTER);
      pic(w - 1, 0, 2, 'in', 1, POSTER);
      put(c, d >> 1, h - 1, PARTY);
    },
    kitchen() {
      // Cupboards and a cooker along the wall, a tall fridge, then the table.
      const line = [METAL, MARBLE, OVEN, MARBLE, MARBLE, COOLER, MARBLE];
      for (let u = 0; u < w; u++) {
        const it = u === 0 ? METAL : line[u % line.length];
        put(u, 0, 0, it, it === OVEN ? 'in' : undefined);
        if (u === 0) put(u, 0, 1, SNOW); // (the fridge)
        else if (it === MARBLE && u % 3 === 1) put(u, 0, 1, u % 2 ? POT : LANTERN);
        if (h > 3 && u && it !== OVEN) put(u, 0, 2, PLANKS);
      }
      lay(TILE(k), 0, w - 1, 0, 1);
      if (d > 3) table(Math.max(1, c - 1), Math.min(d - 2, 3), Math.min(w - 2, w > 7 ? 5 : 3), POT);
      put(w - 1, d - 1, 0, POT);
    },
    dining() {
      const n = Math.max(1, w - 4);
      lay(rug, 1, w - 2, 0, 3);
      table(2, Math.min(d - 2, 2), n);
      put(c, Math.min(d - 2, 2), h - 1, CHANDELIER);
      put(0, 0, 0, STATUE, 'in');
      put(w - 1, 0, 0, STATUE, 'in');
      pic(c, 0, 2, 'in', 3);
    },
    bath() {
      // A big tub to jump in (a bubble bath upstairs), a basin with a mirror, a loo.
      const u = Math.max(1, w - 3);
      together([[u - 1, 0], [u, 0], [u + 1, 0], [u - 1, 1], [u, 1], [u + 1, 1], [u, 2], [u - 1, 2], [u + 1, 2]], () => {
        for (const q of [u - 1, u + 1]) for (let v = 0; v < 3; v++) put(q, v, 0, MARBLE);
        for (const v of [0, 1]) put(u, v, 0, WATER);
        put(u, 2, 0, STAIRS, 'in');
      });
      put(0, 0, 0, MARBLE) && put(0, 0, 1, MIRROR);
      put(0, 2, 0, SNOW) && put(0, d > 3 ? 3 : 2, 0, TEDDY, 'right');
      put(1, 0, 0, POT);
      lay(PAVING);
    },
    office() {
      for (let u = 1; u < w; u += 3) {
        put(u, 0, 0, DESK, 'out') && put(u, 0, 1, COMPUTER, 'in');
        put(u, 1, 0, SWIVEL, 'out');
        put(u + 1, 0, 0, FILING);
        pic(u, 0, 2, 'in', u % 3, BOARD);
      }
      put(0, 0, 0, COOLER);
      put(w - 1, d - 1, 0, POT);
      if (d > 4) for (let i = 0; i < 3; i++) put(c - 1 + i, d - 1, 0, COUCH, 'in');
    },
    library() {
      for (let u = 0; u < w; u++) for (let up = 0; up < Math.min(3, h); up++) put(u, 0, up, SHELF);
      for (let v = 1; v < d - 1; v += 1) for (const u of [0, w - 1]) if (v % 4) put(u, v, 0, SHELF) && put(u, v, 1, SHELF);
      lay(rug, 1, w - 2, 1, 3);
      const m = Math.max(1, c);
      put(m, 2, 0, TABLE) && put(m, 2, 1, TABLE_LAMP);
      put(m - 1, 2, 0, COUCH, 'right');
      put(m + 1, 2, 0, COUCH, 'left');
      put(m, d - 1, 0, LANTERN);
    },
    music() {
      put(c, 1, 0, PIANO, 'in');
      for (const u of [0, w - 1]) put(u, 0, 0, STATUE, 'in');
      lay(rug, 1, w - 2, 0, d - 2);
      for (let u = 1; u < w - 1; u++) put(u, d - 1, 0, COUCH, 'out');
      pic(c - 1, 0, 2, 'in', 0);
      pic(c + 1, 0, 2, 'in', 3);
      put(c, d >> 1, h - 1, CHANDELIER);
    },
    cinema() {
      // A great big screen, and rows of couches to watch it from.
      tv(c, 3);
      for (let v = 3; v < d; v += 2) for (let u = 0; u < w; u++) if (w < 7 || u !== c) put(u, v, 0, COUCH, 'out');
      lay(rug);
      for (const u of [0, w - 1]) put(u, 0, 0, glow);
    },
    games() {
      // A TV to play on, a dance floor (it lights up), and party lights.
      tv(1, 1);
      put(1, 2, 0, COUCH, 'out');
      put(2, 2, 0, COUCH, 'out');
      const u = w - 3, v = Math.max(0, d - 3), pad = [];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) pad.push([u + i, v + j]);
      together(pad, () => {
        for (const [i, j] of pad) put(i, j, 0, i === u + 1 && j === v + 1 ? LAMP : TILES);
      });
      put(w - 1, 0, 0, LAVA_LAMP);
      put(0, d - 1, 0, glow);
      put(c, d >> 1, h - 1, PARTY);
      pic(w - 2, 0, 2, 'in', 2, POSTER);
    },
    fire() {
      // By the fire: a real one, in a stone hearth with its chimney over it.
      const u = Math.max(1, c), hearth = [[u, 0], [u - 1, 1], [u, 1], [u + 1, 1], [u, 2], [u - 1, 0], [u + 1, 0]];
      if (together(hearth, () => {
        for (const [i, j] of hearth) put(i, j, 0, i === u && j === 1 ? LOG : COBBLE);
      })) {
        for (const i of [u - 1, u + 1]) for (let up = 1; up < h; up++) put(i, 0, up, up === h - 1 ? COBBLE : BRICK);
        for (let up = 2; up < h; up++) put(u, 0, up, BRICK);
      }
      lay(rug, u - 2, u + 2, 3, d - 1);
      const v = Math.min(d - 1, 4);
      for (let i = -1; i <= 1; i++) put(u + i, v, 0, COUCH, 'out');
      put(u - 2, 3, 0, COUCH, 'right');
      put(u + 2, 3, 0, COUCH, 'left');
      put(0, 0, 0, HAY);
      put(w - 1, 0, 0, SHELF) && put(w - 1, 0, 1, SHELF);
      put(0, d - 1, 0, POT);
    },
    lab() {
      for (let u = 0; u < w; u++) {
        const it = [MARBLE, DESK, MARBLE, FILING][u % 4];
        put(u, 0, 0, it, it === DESK ? 'out' : undefined);
        put(u, 0, 1, [LAVA_LAMP, COMPUTER, FISH, LAVA_LAMP][u % 4], u % 4 === 1 ? 'in' : undefined);
        if (u % 4 === 1) put(u, 1, 0, SWIVEL, 'out');
      }
      put(w - 1, d - 1, 0, glow);
      put(0, d - 1, 0, COOLER);
      pic(c, 0, 2, 'in', 1, BOARD);
      lay(PAVING);
    },
    treasure() {
      for (let u = 0; u < w; u++) for (let v = 0; v < Math.min(3, d); v++) {
        const n = 2.2 - v - Math.abs(u - c) * 0.5 + spot(u, y, v);
        for (let up = 0; up < n && up < 3; up++) put(u, v, up, GOLD);
      }
      put(c, 1, k.has(A(c, 1), y + 1, B(c, 1)) ? 2 : 1, STATUE, 'in');
      for (const u of [0, w - 1]) put(u, d - 1, 0, TORCH);
    },
    throne() {
      lay(CARPET, c, c, 0, d - 1);
      for (const q of [c - 1, c, c + 1]) put(q, 0, 0, GOLD) && q !== c && put(q, 0, 1, STATUE, 'in');
      put(c, 0, 1, CHAIR, 'in');
      put(c, 0, 2, 0);
      put(c, 1, 0, STAIRS, 'in');
      for (const q of [c - 2, c + 2]) for (let v = 2; v < d - 1; v += 3) put(q, v, 0, TORCH);
      put(c, d >> 1, h - 1, CHANDELIER);
    },
    spa() {
      // A pool to swim in (on the ground), or paddle in (upstairs).
      for (let u = 1; u < w - 1; u++) for (let v = 1; v < d - 1; v++) put(u, v, 0, WATER);
      for (const [u, v] of [[0, 0], [w - 1, 0]]) put(u, v, 0, glow);
      for (let u = 1; u < w - 1; u += 2) put(u, 0, 0, u % 4 === 1 ? POT : CHAIR, u % 4 === 1 ? undefined : 'in');
      lay(PAVING);
    },
  };
  rooms[kind]();
  lamp();
}
const TILE = () => PAVING;

// A house's floor: a hall down the middle (3 wide) with the stairs in it, and two rooms on each side
// of it, front and back: [front left, back left, front right, back right]. `up`: there's a floor above.
export function fourRooms(k, { a0, a1, b0, b1, y, h, kinds, wall, up, more, hall = WOOD, split = 0.5 }) {
  const mid = Math.round(mix(b0, b1, split)), top = y + h - 2;
  for (const s of [-2, 2]) k.box(s, s, y, top, b0 + 1, b1 - 1, wall);
  const pair = kinds.length < 3; // (a small house: one long room each side)
  if (!pair) k.box(a0 + 1, -3, y, top, mid, mid, wall), k.box(3, a1 - 1, y, top, mid, mid, wall);
  k.floor(-1, 1, b0 + 1, b1 - 1, y, hall);
  // (Each floor's stairs on the other side from the ones below, and no door opening onto stairs.)
  const side = Math.round(y / h) % 2 ? -1 : 1, from = Math.max(b0 + 2, b1 - h - 2);
  for (const s of [-1, 1]) {
    const stairs = (up && s === side) || (y > 0 && s !== side);
    k.gap(s * 2, y, Math.min(mid - 2, b0 + 3, stairs ? from - 1 : mid), E);
    k.gap(s * 2, y, stairs ? b1 - 2 : mid + 2, E);
  }
  if (up) k.climb(side, y, from, N, h, wall);
  k.put(-side, top, b0 + 2, CEILING);
  const m = { h: h - 1, ...more };
  if (pair) {
    k.room(kinds[0], a0 + 1, -3, b0 + 1, b1 - 1, y, W, m);
    k.room(kinds[1], 3, a1 - 1, b0 + 1, b1 - 1, y, E, m);
    return;
  }
  k.room(kinds[0], a0 + 1, -3, b0 + 1, mid - 1, y, W, m);
  k.room(kinds[1], a0 + 1, -3, mid + 1, b1 - 1, y, W, m);
  k.room(kinds[2], 3, a1 - 1, b0 + 1, mid - 1, y, E, m);
  k.room(kinds[3], 3, a1 - 1, mid + 1, b1 - 1, y, E, m);
}

// Windows in a straight wall from (a0, b0) to (a1, b1): `wide` of glass, then `gapw` of wall.
export function windows(k, a0, a1, b0, b1, y, tall, { wide = 2, gapw = 2, glass = PANE, frame = 0, box = 0, out = null } = {}) {
  const along = a1 > a0, n = along ? a1 - a0 : b1 - b0, step = wide + gapw;
  const count = Math.max(0, Math.floor((n - 1 + gapw - 2) / step)), start = Math.ceil((n - (count * step - gapw)) / 2 + 0.01);
  for (let i = 0; i < count; i++) {
    const p = start + i * step, q = p + wide - 1;
    if (q >= n) break;
    const [x0, x1, z0, z1] = along ? [a0 + p, a0 + q, b0, b0] : [a0, a0, b0 + p, b0 + q];
    if (k.at(x0, y, z0) === undefined || typeof k.at(x0, y, z0) === 'object') continue; // (a door's there)
    k.box(x0, x1, y, y + tall - 1, z0, z1, glass);
    if (frame) k.box(x0, x1, y + tall, y + tall, z0, z1, frame);
    if (box && out) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (k.free(x + out[0], y - 1, z + out[1])) k.put(x + out[0], y - 1, z + out[1], box);
  }
}

// A pointy roof over a0..a1, its ridge running ahead (b). ends: what fills its two ends. Hollow.
export function gable(k, a0, a1, b0, b1, y, roof, ends, { edge = roof, over = 1 } = {}) {
  const n = Math.floor((a1 - a0) / 2) + 2;
  for (let s = 0; s < n; s++) {
    const l = a0 - 1 + s, r = a1 + 1 - s;
    if (l > r) break;
    for (const a of new Set([l, r])) for (let b = b0 - over; b <= b1 + over; b++) k.put(a, y + s, b, b === b0 - over || b === b1 + over ? edge : roof);
    if (r - l > 1) for (const b of [b0, b1]) k.box(l + 1, r - 1, y + s, y + s, b, b, ends);
  }
  return y + n - 1;
}
// The same, its ridge running across (a).
export function gableAcross(k, a0, a1, b0, b1, y, roof, ends, { edge = roof, over = 1 } = {}) {
  const n = Math.floor((b1 - b0) / 2) + 2;
  for (let s = 0; s < n; s++) {
    const l = b0 - 1 + s, r = b1 + 1 - s;
    if (l > r) break;
    for (const b of new Set([l, r])) for (let a = a0 - over; a <= a1 + over; a++) k.put(a, y + s, b, a === a0 - over || a === a1 + over ? edge : roof);
    if (r - l > 1) for (const a of [a0, a1]) k.box(a, a, y + s, y + s, l + 1, r - 1, ends);
  }
  return y + n - 1;
}
