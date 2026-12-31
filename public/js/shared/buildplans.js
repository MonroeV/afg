// What the builders for hire can build (since v1.44; builders.js runs them, builderui.js is where
// you pick). Each plan draws itself from your choices: its size, how many floors, what the walls
// and the trim are made of, the color of its lights, and whether it's furnished. The same choices
// always draw just the same thing (a half-built one carries on after the server restarts).
//
// Drawn like the toy builds (toys.js kit): across, up, ahead, with the front at ahead 0.
import { BLUEPRINTS, drawDesign, f, kit, turnCells } from './toys.js';
import { BLOCKS } from './blocks.js';

const STONE = 3, COBBLE = 4, PLANKS = 6, LOG = 7, LEAVES = 8, GLASS = 9, SAND = 10, METAL = 11, MARBLE = 12, CONCRETE = 13, RED = 14, YELLOW = 16, BLACK = 17,
  LAMP = 18, DOOR = 21, WOOD = 25, ROOF = 26, FLOWERS = 27, RAINBOW = 28, ORANGE = 32, CARPET = 35, WATER = 36, GOLD = 38, FLOOR_LAMP = 40, CEILING = 41,
  CHANDELIER = 42, LANTERN = 45, TORCH = 48, PINK_NEON = 50, BLUE_NEON = 51, GREEN_NEON = 52, LADDER = 53, TINTED = 59, CHAIR = 60, COUCH = 61, TABLE = 62, SHELF = 63,
  POT = 67, TEDDY = 68, DESK = 73, SWIVEL = 74, COMPUTER = 75, FILING = 76, COOLER = 77, PIANO = 79, FISH = 80, STATUE = 81, LIFT = 103, STAIRS = 149, PICNIC = 102, TABLE_LAMP = 39;
const DOOR_TOP = 8;

// What the walls and the trim (roofs, edges, stripes) can be made of.
export const MATERIALS = [5, 6, 3, 12, 13, 7, 14, 32, 16, 34, 30, 31, 15, 33, 29, 17, 87, 26, 28, 38, 9];
export const GLOWS = [LAMP, PINK_NEON, BLUE_NEON, GREEN_NEON];
export const SIZE_NAMES = ['S', 'M', 'L'];

// ---------- Bits of buildings ----------

const H = 4; // a floor of a building: three blocks of room, and the slab over it

// (The same "random" number for the same spot, always.)
const spot = (a, y, b) => {
  const n = Math.sin(a * 127.1 + y * 311.7 + b * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

// A front door (shut), two blocks tall.
function door(k, a, y, b) {
  const g = `d${a},${y},${b}`;
  k.cells.set(`${a},${y},${b}`, [a, y, b, f(DOOR, 0, 1), g]);
  k.cells.set(`${a},${y + 1},${b}`, [a, y + 1, b, f(DOOR, 0, 1, DOOR_TOP), g]);
}

// Windows round a floor's four walls: `wide` of glass, then one of wall.
function windows(k, a0, a1, b0, b1, y, tall, glass, wide = 2) {
  const on = (i, lo, hi) => i > lo + 1 && i < hi - 1 && (i - lo) % (wide + 1) !== 1;
  for (let a = a0; a <= a1; a++) if (on(a, a0, a1)) for (const b of [b0, b1]) k.box(a, a, y, y + tall - 1, b, b, glass);
  for (let b = b0; b <= b1; b++) if (on(b, b0, b1)) for (const a of [a0, a1]) k.box(a, a, y, y + tall - 1, b, b, glass);
}

// A pointy roof along b (its ends filled in with `end`), hollow inside.
function gable(k, a0, a1, b0, b1, y, roof, end) {
  const n = Math.floor((a1 - a0) / 2) + 2;
  for (let s = 0; s < n; s++) {
    const l = a0 - 1 + s, r = a1 + 1 - s;
    if (l > r) break;
    for (const a of new Set([l, r])) k.box(a, a, y + s, y + s, b0 - 1, b1 + 1, roof);
    if (r - l > 1) for (const b of [b0, b1]) k.box(l + 1, r - 1, y + s, y + s, b, b, end);
  }
  return y + n;
}

// A roof sloping up from all four sides, up to `most` steps, then flat on top.
function hip(k, a0, a1, b0, b1, y, roof, most = 99) {
  let s = 0;
  for (; s < most && a0 + s <= a1 - s && b0 + s <= b1 - s; s++) k.walls(a0 + s, a1 - s, y + s, y + s, b0 + s, b1 - s, roof);
  if (a0 + s <= a1 - s && b0 + s <= b1 - s) k.box(a0 + s, a1 - s, y + s - 1, y + s - 1, b0 + s, b1 - s, roof);
}

// Up to the next floor, along +b from (a, b): open stairs through the slab.
function climb(k, a, y, b) {
  for (let i = 0; i < 4; i++) k.put(a, y + i, b + i, f(STAIRS, 0, -1));
  for (const i of [1, 2]) k.hole(a, y + 3, b + i);
}

// Furniture against the back wall, five across, round (a, b): b is the row by the wall.
const ROOMS = {
  living(k, a, y, b) {
    for (const d of [-1, 0, 1]) k.put(a + d, y, b, f(COUCH, 0, -1));
    k.put(a, y, b - 2, TABLE);
    k.put(a - 2, y, b, FLOOR_LAMP);
    k.put(a + 2, y, b, FISH);
    k.pic(a, y + 2, b, 0, -1, 1);
  },
  bedroom(k, a, y, b) {
    k.bed(a, y, b, b - 1);
    k.put(a + 1, y, b, TABLE);
    k.put(a + 1, y + 1, b, TABLE_LAMP);
    k.put(a - 1, y, b, SHELF);
    k.put(a + 2, y, b, TEDDY);
    k.pic(a, y + 2, b, 0, -1, 3);
  },
  kitchen(k, a, y, b) {
    k.put(a, y, b - 1, TABLE);
    k.put(a, y + 1, b - 1, TABLE_LAMP);
    k.put(a - 1, y, b - 1, f(CHAIR, 1, 0));
    k.put(a + 1, y, b - 1, f(CHAIR, -1, 0));
    k.put(a - 2, y, b, COOLER);
    k.put(a + 2, y, b, POT);
  },
  office(k, a, y, b) {
    for (const d of [-1, 1]) {
      k.put(a + d, y, b - 1, f(DESK, 0, -1));
      k.put(a + d, y + 1, b - 1, f(COMPUTER, 0, 1));
      k.put(a + d, y, b, f(SWIVEL, 0, -1));
    }
    k.put(a + 2, y, b, FILING);
    k.put(a - 2, y, b, COOLER);
  },
  library(k, a, y, b) {
    k.box(a - 2, a + 2, y, y + 1, b, b, SHELF);
    k.put(a - 1, y, b - 2, f(CHAIR, 0, 1));
    k.put(a + 1, y, b - 2, FLOOR_LAMP);
  },
  music(k, a, y, b) {
    k.put(a, y, b - 1, f(PIANO, 0, -1));
    k.put(a - 2, y, b, f(STATUE, 0, -1));
    k.put(a + 2, y, b, POT);
    k.pic(a, y + 2, b, 0, -1, 0);
  },
};

// A row of rooms along the back wall, from a0 to a1 (inside).
function furnish(k, a0, a1, y, b, kinds, start = 0) {
  const n = Math.floor((a1 - a0 + 1) / 5), gap = (a1 - a0 + 1) / Math.max(1, n);
  for (let i = 0; i < n; i++) ROOMS[kinds[(start + i) % kinds.length]](k, Math.floor(a0 + gap * i + gap / 2), y, b);
}

// A whole building: floors, windows, stairs up the right-hand side, a door, lights and furniture.
function building(k, o, { a0, a1, b0, b1, floors, kinds, glass = GLASS, wide = 2, y = 0, floor = WOOD, stairs = true }) {
  for (let i = 0; i < floors; i++) {
    const at = y + i * H;
    k.walls(a0, a1, at, at + 3, b0, b1, o.wall);
    k.box(a0 + 1, a1 - 1, at + 3, at + 3, b0 + 1, b1 - 1, i === floors - 1 ? o.trim : PLANKS);
    windows(k, a0, a1, b0, b1, at + 1, 2, glass, wide);
    k.floor(a0 + 1, a1 - 1, b0 + 1, b1 - 1, at, i % 2 ? CARPET : floor);
  }
  for (let i = 0; i < floors; i++) {
    const at = y + i * H, up = stairs && i < floors - 1;
    if (up) climb(k, a1 - 1, at, b0 + 2);
    for (let a = a0 + 3; a < a1 - 2; a += 5) k.put(a, at + 2, Math.floor((b0 + b1) / 2), CEILING);
    if (o.extra) furnish(k, a0 + 1, a1 - 1, at, b1 - 1, kinds, i * 2);
  }
  door(k, 0, y, b0);
}

const tree = (k, a, b, h = 4, leaf = LEAVES) => {
  for (let da = -2; da <= 2; da++) for (let db = -2; db <= 2; db++) for (let y = h - 1; y <= h + 1; y++)
    if (Math.abs(da) + Math.abs(db) + (y > h ? 1 : 0) <= 2) k.put(a + da, y, b + db, leaf);
  k.box(a, a, 0, h - 1, b, b, LOG);
};

// A solid ball (or egg), for the giant animals.
function ball(k, a, y, b, ra, ry, rb, v) {
  for (let i = Math.ceil(a - ra); i <= a + ra; i++)
    for (let j = Math.max(0, Math.ceil(y - ry)); j <= y + ry; j++)
      for (let l = Math.ceil(b - rb); l <= b + rb; l++)
        if (((i - a) / ra) ** 2 + ((j - y) / ry) ** 2 + ((l - b) / rb) ** 2 <= 1.05) k.put(i, j, l, v);
}
// Takes out all the blocks nobody would ever see (inside a giant animal).
function hollow(k) {
  const inside = [];
  for (const [a, y, b] of k.cells.values())
    if (y > 0 && [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(([i, j, l]) => k.cells.has(`${a + i},${y + j},${b + l}`))) inside.push([a, y, b]);
  for (const c of inside) k.hole(...c);
}

// A round wall, or a filled-in circle.
function ring(k, a, b, r, y0, y1, v, filled = false) {
  for (let i = -Math.ceil(r); i <= r + 1; i++) for (let j = -Math.ceil(r); j <= r + 1; j++) {
    const d = Math.hypot(i, j);
    if (d <= r + 0.4 && (filled || d > r - 0.7)) k.box(a + i, a + i, y0, y1, b + j, b + j, v);
  }
}

// ---------- The plans ----------

// s: 0, 1 or 2 (S, M, L). o: { s, floors, wall, trim, glow, extra }.
const at = (o, ...sizes) => sizes[o.s];

const DRAW = {
  house(k, o) {
    const w = at(o, 5, 6, 8), d = at(o, 9, 11, 14), top = o.floors * H, b0 = 3;
    building(k, o, { a0: -w, a1: w, b0, b1: b0 + d, floors: o.floors, kinds: ['living', 'kitchen', 'bedroom', 'library'] });
    gable(k, -w, w, b0, b0 + d, top, o.trim, o.wall);
    k.box(w - 2, w - 2, top, top + w + 1, b0 + d - 3, b0 + d - 3, 5); // the chimney
    k.box(0, 0, 0, 0, 0, b0 - 1, 24); // the path
    for (const a of [-1, 1]) k.put(a, 0, b0 - 1, LANTERN);
    for (let a = -w; a <= w; a++) if (Math.abs(a) > 1) k.put(a, 0, b0 - 1, a % 2 ? FLOWERS : LEAVES);
  },
  cabin(k, o) {
    const w = at(o, 5, 6, 8), d = at(o, 8, 10, 13), b0 = 3;
    building(k, o, { a0: -w, a1: w, b0, b1: b0 + d, floors: o.floors, kinds: ['living', 'bedroom', 'kitchen'], wide: 1 });
    const top = o.floors * H;
    gable(k, -w, w, b0, b0 + d, top, o.trim, o.wall);
    k.floor(-w, w, 0, b0 - 1, 0, WOOD); // the porch
    for (const a of [-w, -2, 2, w]) k.box(a, a, 0, 2, 0, 0, LOG);
    k.box(-w - 1, w + 1, 3, 3, -1, b0 - 1, o.trim);
    k.put(-w + 1, 0, 1, f(CHAIR, 0, -1));
    k.put(w - 1, 0, 1, f(CHAIR, 0, -1));
    k.box(-w - 1, -w - 1, 0, top + w, b0 + 4, b0 + 5, COBBLE); // a stone chimney up the side
  },
  villa(k, o) {
    const w = at(o, 7, 9, 13), d = at(o, 7, 9, 12), b0 = at(o, 8, 9, 13);
    building(k, o, { a0: -w, a1: w, b0, b1: b0 + d, floors: o.floors, kinds: ['living', 'kitchen', 'bedroom', 'music', 'library'], glass: TINTED, wide: 4 });
    const top = o.floors * H;
    for (let i = 1; i <= o.floors; i++) k.box(-w, w, i * H - 1, i * H - 1, b0 - 2, b0 - 1, o.trim); // balconies
    for (const a of [-w, w]) k.box(a, a, 0, top - 2, b0 - 2, b0 - 2, o.trim);
    k.walls(-w, w, top, top, b0, b0 + d, GLASS); // the roof terrace
    for (const a of [-w + 2, w - 2]) k.put(a, top, b0 + 2, POT);
    // The pool: lights along the edge, a deck round it.
    k.box(-w, w, 0, 0, 0, b0 - 3, WOOD);
    k.box(-w + 2, w - 2, 0, 0, 1, b0 - 4, WATER);
    for (let a = -w; a <= w; a += w) if (a) for (const b of [0, b0 - 3]) k.put(a, 0, b, o.glow);
    for (const b of [2, 4]) k.put(w, 0, b, f(CHAIR, -1, 0));
  },
  mansion(k, o) {
    const w = at(o, 8, 12, 19), d = at(o, 9, 13, 19), b0 = at(o, 7, 9, 13), top = o.floors * H;
    building(k, o, { a0: -w, a1: w, b0, b1: b0 + d, floors: o.floors, kinds: ['library', 'living', 'music', 'bedroom', 'kitchen', 'office'] });
    hip(k, -w, w, b0, b0 + d, top, o.trim, at(o, 4, 5, 7));
    // Two wings, coming forward, each with its own roof.
    if (o.s) for (const s of [-1, 1]) {
      const a0 = s < 0 ? -w : w - 5, a1 = a0 + 5;
      k.walls(a0, a1, 0, top - 1, b0 - 4, b0, o.wall);
      windows(k, a0, a1, b0 - 4, b0, 1, 2, GLASS, 1);
      if (o.floors > 1) windows(k, a0, a1, b0 - 4, b0, 5, 2, GLASS, 1);
      k.box(a0 + 1, a1 - 1, 0, 1, b0, b0, 0); // (open into the house)
      hip(k, a0, a1, b0 - 4, b0, top, o.trim);
      k.floor(a0 + 1, a1 - 1, b0 - 3, b0, 0, CARPET);
      if (o.extra) k.put(a0 + 2, 0, b0 - 2, f(STATUE, 0, 1));
    }
    // The grand porch: tall columns, a balcony on top, and a chandelier inside the door.
    for (const a of [-3, -1, 1, 3]) k.box(a, a, 0, top - 2, b0 - 2, b0 - 2, MARBLE);
    k.box(-3, 3, top - 1, top - 1, b0 - 2, b0 - 1, o.trim);
    k.put(0, 2, b0 + 2, CHANDELIER);
    // The front garden: a path round a fountain, hedges and lights.
    const c = Math.floor((b0 - 3) / 2);
    k.floor(-1, 1, 0, b0 - 1, 0, 24);
    ring(k, 0, c, 1.6, 0, 0, MARBLE, true);
    k.box(-1, 1, 0, 0, c, c, WATER);
    k.box(0, 0, 0, 2, c, c, MARBLE);
    k.put(0, 3, c, o.glow);
    for (const s of [-1, 1]) {
      k.box(s * w, s * w, 0, 0, 0, b0 - 6, LEAVES);
      for (let a = 3; a <= w; a++) k.put(s * a, 0, 0, a % 3 ? LEAVES : LANTERN);
    }
  },
  skyscraper(k, o) {
    const w = at(o, 5, 7, 10), d = w * 2, n = o.floors, set = Math.floor(n * 0.7);
    // Taller ones step in partway up.
    const inset = i => (n >= 10 && i >= set ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const y = i * H, s = inset(i), a0 = -w + s, a1 = w - s, b0 = s, b1 = d - s;
      k.walls(a0, a1, y, y + 2, b0, b1, (a, yy, b) => ((a - a0) % 4 === 0 && (b === b0 || b === b1)) || ((b - b0) % 4 === 0 && (a === a0 || a === a1)) ? o.wall : TINTED);
      k.walls(a0, a1, y + 3, y + 3, b0, b1, i % 5 === 4 ? o.glow : o.trim);
      k.box(a0 + 1, a1 - 1, y + 3, y + 3, b0 + 1, b1 - 1, CONCRETE);
      k.floor(a0 + 1, a1 - 1, b0 + 1, b1 - 1, y, i % 2 ? WOOD : CARPET);
      for (const a of [-3, 3]) k.put(a, y + 2, w, CEILING);
      if (o.extra) {
        const kinds = i === 0 ? ['living'] : i === n - 1 ? ['music', 'living'] : ['office', 'library', 'kitchen', 'office'];
        // (Desks along the sides: the lift's in the middle of the back.)
        ROOMS[kinds[i % kinds.length]](k, a0 + 3, y, b1 - 1);
        ROOMS[kinds[(i + 1) % kinds.length]](k, a1 - 3, y, b1 - 1);
      }
    }
    if (inset(n - 1)) {
      k.walls(-w, w, set * H - 1, set * H - 1, 0, d, o.glow);
    }
    // The elevator, up the back, out onto the roof.
    const top = n * H, s = inset(n - 1), lb = d - 2;
    for (let y = 0; y < top; y++) k.put(0, y, lb, f(LIFT, 0, -1, (y % H === 0 ? 1 : y % H === 1 ? 2 : 0) << 2));
    for (let i = 0; i < n; i++) for (const y of [0, 1]) k.hole(0, i * H + y, lb - 1);
    k.floor(0, 0, lb - 1, lb - 1, 0, CARPET);
    door(k, 0, 0, 0);
    // The roof: a rail of light, a helipad, and a mast.
    k.walls(-w + s, w - s, top, top, s, d - s, GLASS);
    ring(k, 0, w - 1, 3, top - 1, top - 1, o.glow);
    k.box(w - s - 1, w - s - 1, top, top + 7, d - s - 1, d - s - 1, METAL);
    k.put(w - s - 1, top + 8, d - s - 1, PINK_NEON);
  },
  castle(k, o) {
    const R = at(o, 6, 10, 16), r = at(o, 2, 3, 4), h = at(o, 5, 7, 9), c = R + r;
    k.walls(-R, R, 0, h - 1, c - R, c + R, o.wall);
    for (let i = -R; i <= R; i += 2) for (const e of [c - R, c + R]) k.put(i, h, e, o.wall);
    for (let i = -R; i <= R; i += 2) for (const e of [-R, R]) k.put(e, h, c + i, o.wall);
    // The round towers, with pointy hats and a light on each.
    for (const a of [-R, R]) for (const b of [c - R, c + R]) {
      ring(k, a, b, r, 0, h + 2, o.wall);
      for (let y = 0; y <= r + 2; y++) ring(k, a, b, Math.max(0, r + 0.6 - y * (r / (r + 2))), h + 3 + y, h + 3 + y, o.trim, y > r);
      k.put(a, h + r + 6, b, o.glow);
      k.box(a, a, h, h + 1, b - r, b - r, GLASS);
    }
    k.box(-1, 1, 0, 2, c - R, c - R, 0); // the gate
    k.box(-2, 2, 3, 3, c - R, c - R, o.trim);
    for (const a of [-2, 2]) k.put(a, 1, c - R - 1, 0);
    for (const a of [-3, 3]) k.put(a, 0, c - R - 1, TORCH);
    // The keep, in the middle.
    const w = at(o, 3, 5, 8), fl = o.floors;
    building(k, o, { a0: -w, a1: w, b0: c - w + 1, b1: c + w + 1, floors: fl, kinds: ['library', 'bedroom', 'living', 'music'], wide: 1, stairs: w > 3 || true });
    for (let i = -w; i <= w; i += 2) for (const e of [c - w + 1, c + w + 1]) k.put(i, fl * H, e, o.trim);
    for (const e of [-w, w]) for (let i = -w; i <= w; i += 2) k.put(e, fl * H, c + 1 + i, o.trim);
    k.floor(-1, 1, 0, c - w, 0, 24);
  },
  garage(k, o) {
    const bays = at(o, 2, 3, 5), w = Math.floor((bays * 6) / 2), d = at(o, 9, 11, 14);
    k.walls(-w, w, 0, 5, 1, d, o.wall);
    k.box(-w, w, 6, 6, 1, d, o.trim);
    k.box(-w + 1, w - 1, 5, 5, 1, 1, o.glow);
    for (let i = 0; i < bays; i++) {
      const a = -w + 1 + i * 6;
      k.box(a, a + 4, 0, 3, 1, 1, 0); // (wide open: drive right in)
      k.floor(a, a + 4, 0, d - 1, 0, 22);
      k.put(a + 2, 5, Math.floor(d / 2), CEILING);
      if (o.extra) {
        k.put(a, 0, d - 1, FILING);
        k.put(a + 1, 0, d - 1, TABLE);
        k.put(a + 1, 1, d - 1, LANTERN);
        k.pic(a + 3, 2, d - 1, 0, -1, 0);
      }
    }
    for (let a = -w + 2; a < w - 1; a += 3) k.box(a, a + 1, 2, 3, d, d, GLASS);
    // A helipad on the roof, with a ladder up the side.
    const c = Math.floor((d + 1) / 2);
    ring(k, 0, c, 3.4, 6, 6, YELLOW);
    k.box(-1, -1, 6, 6, c - 1, c + 1, MARBLE);
    k.box(1, 1, 6, 6, c - 1, c + 1, MARBLE);
    k.put(0, 6, c, MARBLE);
    for (let y = 0; y <= 6; y++) k.put(w + 1, y, c, f(LADDER, 1, 0));
    for (const a of [-w, w]) for (const b of [1, d]) k.put(a, 7, b, o.glow);
  },
  temple(k, o) {
    const w = at(o, 8, 11, 17), d = at(o, 15, 21, 31), h = at(o, 6, 8, 11);
    for (let s = 0; s < 2; s++) k.box(-w + s, w - s, s, s, s, d - s, s ? o.wall : STONE);
    for (let a = -2; a <= 2; a++) for (let s = 0; s < 2; s++) k.put(a, s, s, f(STAIRS, 0, -1));
    const top = h + 2;
    for (let a = -w + 2; a <= w - 2; a++) for (let b = 2; b <= d - 2; b++) {
      const edge = a === -w + 2 || a === w - 2 || b === 2 || b === d - 2;
      if (edge && ((a + w - 2) % 3 === 0 && (b === 2 || b === d - 2) || ((b - 2) % 3 === 0 && Math.abs(a) === w - 2)) && !(b === 2 && Math.abs(a) < 2)) k.box(a, a, 2, h + 1, b, b, o.wall);
    }
    k.box(-w + 1, w - 1, top, top, 1, d - 1, o.trim);
    gable(k, -w + 2, w - 2, 2, d - 2, top + 1, o.trim, o.wall);
    // Inside: a giant gold treasure, statues, and light.
    const c = d - 5;
    k.box(-1, 1, 2, 2, c, c + 1, GOLD);
    k.put(0, 3, c, f(STATUE, 0, -1));
    k.floor(0, 0, 3, c - 1, 2, CARPET);
    for (let b = 5; b < c; b += 4) for (const a of [-3, 3]) k.put(a, 2, b, b % 8 === 5 ? TORCH : f(STATUE, -Math.sign(a), 0));
    for (const a of [-2, 2]) k.put(a, 2, c, o.glow);
  },
  pyramid(k, o) {
    const R = at(o, 8, 13, 21);
    for (let y = 0; y <= R; y++) {
      const r = R - y;
      if (r <= 1) k.box(-r, r, y, y, R - r, R + r, o.glow);
      else k.walls(-r, r, y, y, R - r, R + r, y % 4 === 3 ? o.trim : o.wall);
    }
    // The way in: a tall doorway with torches.
    k.box(-2, 2, 0, 3, 0, 3, (a, y, b) => (Math.abs(a) === 2 || y === 3 ? o.trim : 0));
    for (const a of [-3, 3]) k.put(a, 0, 0, TORCH);
    // The treasure room.
    k.floor(-R + 3, R - 3, 4, 2 * R - 3, 0, 25);
    k.box(-2, 2, 0, 0, R - 1, R + 3, GOLD);
    k.box(-1, 1, 1, 1, R, R + 2, GOLD);
    k.put(0, 2, R + 1, f(STATUE, 0, -1));
    for (const a of [-4, 4]) for (let b = 5; b < 2 * R - 3; b += 4) if (Math.abs(b - R) + 4 < R - 2) k.put(a, 0, b, b % 8 === 1 ? TORCH : f(STATUE, -Math.sign(a), 0));
    for (const b of [R - 3, R + 5]) k.put(0, 0, b, o.glow);
  },
  eiffel(k, o) {
    const R = at(o, 8, 12, 18), top = at(o, 32, 48, 72), leg = at(o, 2, 3, 4);
    for (let y = 0; y < top; y++) {
      const wide = v => Math.max(1, Math.round(R * (1 - v / top) ** 2.1));
      // (A leg's at least wide enough to reach the next bit of it up.)
      const t = y / top, w = wide(y), l = Math.min(w, Math.max(1, Math.round(leg * (1 - t * 1.4)), w - wide(y + 1) + 1));
      for (const a of [-1, 1]) for (const b of [-1, 1])
        for (let i = 0; i < l; i++) for (let j = 0; j < l; j++) {
          if (l > 3 && i && j && i < l - 1 && j < l - 1) continue;
          if (l > 2 && i && j && (i + j + y) % 2) continue; // (the lattice)
          k.put(a * (w - i), y, R + b * (w - j), y % 8 === 7 && !i && !j ? o.glow : o.wall);
        }
    }
    // The platforms: big square balconies with lights along them.
    for (const t of [0.17, 0.42]) {
      const y = Math.round(top * t), w = Math.round(R * (1 - t) ** 2.1) + 1;
      k.walls(-w, w, y, y, R - w, R + w, o.trim);
      k.walls(-w + 1, w - 1, y, y, R - w + 1, R + w - 1, o.trim);
      k.walls(-w, w, y + 1, y + 1, R - w, R + w, (a, yy, b) => ((a + b) % 4 === 0 ? o.glow : GLASS));
    }
    k.box(-1, 1, top, top, R - 1, R + 1, o.trim);
    k.box(0, 0, top + 1, top + 5, R, R, METAL);
    k.put(0, top + 6, R, o.glow);
  },
  volcano(k, o) {
    const R = at(o, 8, 12, 19), top = Math.round(R * 1.1), mouth = at(o, 2, 3, 5);
    const lava = (a, y, b) => (spot(a, y, b) < 0.35 ? LAMP : spot(a, y, b) < 0.75 ? ORANGE : RED);
    for (let y = 0; y <= top; y++) {
      const r = mouth + (R - mouth) * (1 - y / top) ** 1.25;
      for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
        const d = Math.hypot(a, b) + spot(a, 0, b) * 0.7;
        if (d > r + 0.5 || d < r - 1.7) continue;
        // Rivers of lava down the sides.
        const g = Math.atan2(b, a), flow = [0.6, 2.4, 4.1, 5.3].some(q => Math.abs(Math.atan2(Math.sin(g - q), Math.cos(g - q))) < 0.13 + 0.1 * (y / top));
        k.put(a, y, R + b, flow && y > top * 0.15 ? lava(a, y, b) : spot(a, y, b) < 0.3 ? o.trim : o.wall);
      }
    }
    ring(k, 0, R, mouth + 0.5, top - 2, top - 2, lava, true); // the lake of lava in the top
    // The secret lair inside!
    k.box(-2, 2, 0, 3, 0, 4, (a, y) => (Math.abs(a) === 2 || y === 3 ? BLACK : 0));
    door(k, 0, 0, 2);
    for (const a of [-1, 1]) k.box(a, a, 0, 2, 2, 2, BLACK);
    k.put(0, 2, 2, BLACK);
    const q = R - 4;
    ring(k, 0, R, q, 0, 0, WOOD, true);
    if (o.extra) {
      for (const a of [-1, 0, 1]) {
        k.put(a, 0, R + q - 2, f(DESK, 0, -1));
        k.put(a, 1, R + q - 2, f(COMPUTER, 0, -1));
        k.put(a, 0, R + q - 3, f(SWIVEL, 0, 1));
      }
    }
    for (const a of [-q + 2, q - 2]) k.put(a, 0, R, o.glow);
  },
  dragon(k, o) {
    const s = at(o, 1, 1.5, 2.4), L = Math.round(17 * s), wing = Math.round(8 * s);
    // From the tip of its tail (at the back), along its body, up its neck.
    let head = null;
    for (let i = 0; i <= 90; i++) {
      const t = i / 90;
      const b = L - 1 - t * (L - 5 * s), a = Math.sin(t * Math.PI * 2.2) * (1 - t) * 3.2 * s;
      const body = Math.exp(-(((t - 0.52) / 0.17) ** 2)), neck = Math.max(0, (t - 0.68) / 0.32);
      const r = (0.55 + 1.9 * body + 0.65 * Math.min(1, t * 1.6)) * s, y = (1 + 2.6 * Math.min(1, t * 2.2)) * s + neck ** 1.3 * 5.5 * s;
      ball(k, a, y, b, r, r, r, o.wall);
      if (i % Math.max(3, Math.round(6 / s)) === 0) k.box(Math.round(a), Math.round(a), Math.round(y + r), Math.round(y + r) + (s > 1.2 ? 1 : 0), Math.round(b), Math.round(b), o.trim); // the spikes down its back
      head = [a, y, b];
    }
    const [, hy, hb] = head, by = Math.round(3.6 * s), bb = Math.round(L - 1 - 0.52 * (L - 5 * s));
    // Legs, with claws.
    for (const a of [-1, 1]) for (const b of [-1.6, 1.8]) {
      ball(k, a * 2 * s, 1.6 * s, bb + b * s, 0.8 * s, 2 * s, 0.9 * s, o.wall);
      k.put(Math.round(a * 2 * s), 0, Math.round(bb + b * s - 1.2 * s), MARBLE);
    }
    // Great big wings.
    for (const side of [-1, 1]) for (let i = 1; i <= wing; i++) {
      const t = i / wing, y = Math.round(by + 1.6 * s + Math.sin(t * 1.9) * 5 * s), back = Math.round((1 - t * 0.75) * 4.5 * s + (i % Math.max(2, Math.round(3 * s)) ? 0 : s));
      const b0 = Math.round(bb - 2 * s + t * 2.5 * s);
      for (let b = b0; b <= b0 + back; b++) k.put(side * i, y, b, b === b0 ? o.wall : o.trim);
      k.put(side * i, y + 1, b0, o.wall);
      if (i > 1) k.put(side * i, y - 1, b0, o.wall);
    }
    hollow(k);
    // The head: a snout, horns, glowing eyes, and FIRE.
    ball(k, 0, hy + s, hb - 0.6 * s, 1.5 * s, 1.3 * s, 1.7 * s, o.wall);
    ball(k, 0, hy + 0.9 * s, hb - 2.3 * s, 1.0 * s, 0.7 * s, 1.5 * s, o.wall);
    const e = Math.max(1, Math.round(1.3 * s)), ey = Math.round(hy + 1.7 * s), eb = Math.round(hb - 1.3 * s);
    for (const a of [-e, e]) {
      k.put(a, ey, eb, o.glow);
      k.box(a, a, ey + 1, ey + Math.round(2 * s), Math.round(hb + 0.6 * s), Math.round(hb + 0.6 * s), MARBLE);
    }
    const mouth = Math.round(hb - 3.8 * s), fy = Math.round(hy + 0.3 * s);
    for (let i = 0; mouth - i >= 0; i++) {
      const r = Math.min(2.2 * s, 0.4 + i * 0.45);
      for (let a = -Math.floor(r); a <= r; a++) for (let y = -Math.floor(r); y <= r; y++)
        if (Math.hypot(a, y) <= r && spot(a, y, i) > 0.25) k.put(a, fy + y - Math.floor(i / 2), mouth - i, [YELLOW, LAMP, ORANGE, RED][Math.floor(spot(a, y + 9, i) * 4)]);
    }
  },
  trex(k, o) {
    const s = at(o, 1, 1.5, 2.3), v = o.wall, c = 9 * s;
    for (let i = 0; i <= 30; i++) { // the tail
      const t = i / 30, r = (0.5 + 1.9 * t) * s;
      ball(k, Math.sin(t * 3) * s * (1 - t), (4.6 + (1 - t) * 1.2 + 1.2 * t) * s, c + (7.5 - 6.5 * t) * s, r, r, r, v);
    }
    ball(k, 0, 6.6 * s, c, 2.5 * s, 2.8 * s, 3 * s, v);
    ball(k, 0, 8.6 * s, c - 2.2 * s, 1.9 * s, 2.4 * s, 1.9 * s, v);
    for (const a of [-1, 1]) {
      ball(k, a * 1.9 * s, 4.6 * s, c + 0.4 * s, 1.1 * s, 2.4 * s, 1.5 * s, v);
      ball(k, a * 1.9 * s, 1.8 * s, c + 0.9 * s, 0.75 * s, 2 * s, 0.8 * s, v);
      ball(k, a * 1.9 * s, 0.3 * s, c - 0.3 * s, 0.95 * s, 0.8 * s, 1.7 * s, v);
      ball(k, a * 1.9 * s, 7.4 * s, c - 3.8 * s, 0.5 * s, 0.5 * s, 1.3 * s, v); // teeny arms
    }
    ball(k, 0, 11.6 * s, c - 3.6 * s, 1.8 * s, 1.7 * s, 2 * s, v);
    hollow(k);
    // Open jaws, full of teeth.
    const hw = Math.round(1.4 * s), b0 = Math.round(c - 8 * s), b1 = Math.round(c - 4.4 * s), up = Math.round(11.8 * s), low = Math.round(9.7 * s);
    k.box(-hw, hw, up, up + Math.round(s), b0, b1, v);
    k.box(-hw, hw, low, low + Math.round(0.4 * s), b0 + 1, b1, v);
    k.box(-hw + 1, hw - 1, low + Math.round(0.4 * s), low + Math.round(0.4 * s), b0 + 2, b1, RED);
    for (let b = b0; b < b1; b += 2) for (const a of [-hw, hw]) {
      k.put(a, up - 1, b, MARBLE);
      k.put(a, low + Math.round(0.4 * s) + 1, b + 1, MARBLE);
    }
    const e = Math.round(1.7 * s), ey = Math.round(12.8 * s);
    for (const a of [-e, e]) k.put(a, ey, Math.round(c - 4 * s), o.glow);
    for (let i = 0; i < 9; i++) { // stripes down its back
      const b = Math.round(c - 1 * s + i * 0.9 * s);
      for (let y = Math.round(12 * s); y > 3 * s; y--) if (k.cells.has(`0,${y},${b}`)) {
        k.box(-Math.round(s / 2), Math.round(s / 2), y, y, b, b, o.trim);
        break;
      }
    }
  },
  ufo(k, o) {
    const R = at(o, 8, 11, 17), y0 = at(o, 5, 6, 8), th = at(o, 2, 3, 4), dome = Math.round(R * 0.5);
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
      const d = Math.hypot(a, b) / (R + 0.3);
      if (d > 1) continue;
      const h = Math.max(0, Math.round(th * Math.sqrt(1 - d * d)));
      k.put(a, y0 - h, R + b, d > 0.93 && (a + b) % 2 ? o.glow : o.wall); // the underneath
      if (d > 0.48) k.put(a, y0 + h, R + b, d > 0.93 && (a + b) % 2 ? o.glow : (Math.round(d * 10) % 3 ? o.wall : o.trim));
      else k.put(a, y0, R + b, METAL); // the deck
    }
    // The glass dome on top (there's room to stand all over the deck).
    for (let a = -dome; a <= dome; a++) for (let b = -dome; b <= dome; b++) for (let y = 1; y <= dome; y++) {
      const d = Math.hypot(a, b, y);
      if (d <= dome + 0.4 && d > dome - 0.7) k.put(a, y0 + y, R + b, o.glass);
    }
    k.put(0, y0 + dome + 1, R, o.glow);
    // Its legs, and the ladder up through the hatch.
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(Math.round(a * R * 0.55), Math.round(a * R * 0.55), 0, y0 - th, R + Math.round(b * R * 0.55), R + Math.round(b * R * 0.55), METAL);
    k.box(0, 0, 0, y0, R + 1, R + 1, METAL);
    for (let y = 0; y <= y0; y++) k.put(0, y, R, f(LADDER, 0, -1));
    if (o.extra) {
      for (const a of [-1, 1]) {
        k.put(a, y0 + 1, R + 2, f(DESK, 0, 1));
        k.put(a, y0 + 2, R + 2, f(COMPUTER, 0, -1));
        k.put(a, y0 + 1, R - 2, f(SWIVEL, 0, 1));
      }
    }
  },
  dome(k, o) {
    const R = at(o, 8, 12, 19);
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let y = 0; y <= R; y++) {
      const d = Math.hypot(a, y, b);
      if (d > R + 0.4 || d <= R - 0.7) continue;
      k.put(a, y, R + b, y === 0 || y % 5 === 4 || a % 5 === 0 && b % 5 === 0 || Math.abs(a) === Math.abs(b) ? o.wall : GLASS);
    }
    k.box(-1, 1, 0, 2, 0, 1, (a, y) => (a || y === 2 ? o.trim : 0));
    door(k, 0, 0, 0);
    // Inside: a path to a pond, trees, flowers, and somewhere for a picnic.
    k.floor(0, 0, 1, R - 3, 0, 24);
    ring(k, 0, R + 1, at(o, 2, 3, 5), 0, 0, WATER, true);
    ring(k, 0, R + 1, at(o, 3, 4, 6), 0, 0, SAND);
    const t = Math.round(R * 0.55);
    for (const [a, b] of [[-t, -t + 1], [t, -t + 1], [-t, t], [t, t]]) tree(k, a, R + b, Math.max(3, Math.round(R * 0.35)), a > 0 ? LEAVES : 89);
    for (let a = -R + 2; a <= R - 2; a++) for (let b = 2; b <= 2 * R - 2; b++)
      if (Math.hypot(a, b - R) < R - 2 && spot(a, 1, b) < 0.16 && !k.cells.has(`${a},0,${b}`)) k.put(a, 0, b, FLOWERS);
    k.put(3, 0, R - 4, PICNIC);
    for (const a of [-2, 2]) k.put(a, 0, 3, o.glow);
  },
  maze(k, o) {
    // A hedge maze: dug out from the middle, always the same for each size.
    const n = at(o, 7, 11, 17), W = n * 2 + 1, w = n, tall = 3, open = new Set();
    let seed = 7 + o.s;
    const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const stack = [[1, 1]];
    open.add('1,1');
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const ways = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([i, j]) => x + i > 0 && y + j > 0 && x + i < W - 1 && y + j < W - 1 && !open.has(`${x + i},${y + j}`));
      if (!ways.length) {
        stack.pop();
        continue;
      }
      const [i, j] = ways[Math.floor(rand() * ways.length)];
      open.add(`${x + i / 2},${y + j / 2}`);
      open.add(`${x + i},${y + j}`);
      stack.push([x + i, y + j]);
    }
    const m = n % 2 ? n : n + 1; // (the middle)
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) open.add(`${m + i},${m + j}`);
    open.add('1,0');
    for (let x = 0; x < W; x++) for (let y = 0; y < W; y++) {
      const a = x - w;
      if (!open.has(`${x},${y}`)) {
        k.box(a, a, 0, tall - 1, y, y, o.wall);
        if (x % 4 === 0 && y % 4 === 0) k.put(a, tall, y, o.glow);
      } else k.floor(a, a, y, y, 0, 24);
    }
    for (const a of [-w, -w + 2]) k.box(a, a, 0, tall + 1, 0, 0, o.trim);
    k.put(-w + 1, tall + 1, 0, o.trim);
    k.put(m - w, 0, m, GOLD);
    k.put(m - w, 1, m, f(STATUE, 0, -1));
  },
  cake(k, o) {
    const R = at(o, 8, 11, 16), tiers = Math.min(o.floors, 4), h = 5;
    for (let t = 0; t < tiers; t++) {
      const r = R - t * Math.max(2, Math.floor(R / tiers)), y = t * h;
      if (r < 1.5) break;
      ring(k, 0, R, r, y, y + h - 1, (a, yy) => (yy === y + 1 ? o.trim : o.wall));
      ring(k, 0, R, r, y + h - 1, y + h - 1, o.trim, true); // icing on top
      for (let i = 0; i < 40; i++) { // icing dripping down, and a ring of sweets
        const g = (i / 40) * Math.PI * 2, a = Math.round(Math.cos(g) * r), b = Math.round(R + Math.sin(g) * r);
        if (i % 3) k.put(a, y + h - 2, b, o.trim);
        if (i % 5 === 0) k.put(Math.round(Math.cos(g) * (r - 1)), y + h, Math.round(R + Math.sin(g) * (r - 1)), [RED, YELLOW, 34, 31, 33][(i / 5) % 5]);
      }
      if (t === tiers - 1 || r - Math.max(2, Math.floor(R / tiers)) < 1.5) {
        for (let i = 0; i < 6; i++) { // the candles
          const g = (i / 6) * Math.PI * 2, a = Math.round(Math.cos(g) * (r - 1.5)), b = Math.round(R + Math.sin(g) * (r - 1.5));
          k.box(a, a, y + h, y + h + 2, b, b, i % 2 ? RAINBOW : MARBLE);
          k.put(a, y + h + 3, b, LAMP);
        }
      }
    }
    door(k, 0, 0, 0);
    // A party inside.
    ring(k, 0, R, R - 1.5, 0, 0, CARPET, true);
    if (o.extra) {
      for (let a = -2; a <= 2; a++) k.put(a, 0, R, TABLE);
      for (const a of [-2, 0, 2]) {
        k.put(a, 0, R - 1, f(CHAIR, 0, 1));
        k.put(a, 0, R + 1, f(CHAIR, 0, -1));
        k.put(a, 1, R, a ? TEDDY : TABLE_LAMP);
      }
    }
    for (const a of [-3, 3]) k.put(a, 3, R, CEILING);
  },
  disco(k, o) {
    const w = at(o, 7, 10, 15), d = at(o, 14, 19, 27), h = at(o, 5, 6, 8);
    k.walls(-w, w, 0, h - 1, 1, d, o.wall);
    k.box(-w, w, h, h, 1, d, o.trim);
    // Neon stripes all over it, and a big heart-stopping front.
    for (let y = 1; y < h; y += 2) k.walls(-w, w, y, y, 1, d, (a, yy, b) => (Math.floor((a + b + yy) / 3) % 2 ? o.glow : o.wall));
    for (let a = -w; a <= w; a++) k.box(a, a, h + 1, h + 1 + Math.round(Math.abs(Math.sin(a * 0.7)) * 3), 1, 1, [PINK_NEON, BLUE_NEON, GREEN_NEON][(a + 60) % 3]);
    k.box(-1, 1, 0, 2, 1, 1, o.trim);
    door(k, 0, 0, 1);
    // The dance floor: lit-up squares, set in the ground floor... and the stage.
    k.box(-w + 1, w - 1, 0, 0, 5, d - 5, (a, y, b) => [PINK_NEON, BLACK, BLUE_NEON, BLACK, GREEN_NEON, BLACK][(Math.floor((a + 60) / 2) + Math.floor(b / 2) * 3) % 6]);
    k.box(-w + 1, w - 1, 0, 0, d - 4, d - 1, PLANKS);
    k.put(0, 1, d - 3, f(PIANO, 0, -1));
    for (const a of [-w + 2, w - 2]) k.box(a, a, 1, 3, d - 2, d - 2, BLACK);
    for (let a = -w + 3; a <= w - 3; a += 4) for (let b = 6; b < d - 4; b += 5) k.put(a, h - 1, b, 49);
    if (o.extra) for (const s of [-1, 1]) for (let i = 2; i < 5; i++) k.put(s * (w - 1), 0, i, f(COUCH, -s, 0));
    k.floor(-w + 2, w - 2, 2, 4, 0, CARPET);
  },
};

// id -> what it is and what you can choose. sizes: how many (S; S M; S M L). floors: [least, most,
// to start with, step]. wall, trim, glow: to start with. extra: furniture can be left out.
export const PLANS = {
  house: { name: 'House', icon: '🏠', sizes: 3, floors: [1, 3, 2], wall: 5, trim: ROOF, extra: true },
  cabin: { name: 'Log Cabin', icon: '🪵', sizes: 3, floors: [1, 2, 1], wall: 7, trim: PLANKS, extra: true },
  villa: { name: 'Pool Villa', icon: '🏖️', sizes: 3, floors: [1, 4, 2], wall: MARBLE, trim: CONCRETE, glow: BLUE_NEON, extra: true },
  mansion: { name: 'Mansion', icon: '🏛️', sizes: 3, floors: [2, 4, 2], wall: MARBLE, trim: ROOF, glow: LAMP, extra: true },
  skyscraper: { name: 'Skyscraper', icon: '🏙️', sizes: 3, floors: [6, 28, 12, 2], wall: CONCRETE, trim: METAL, glow: BLUE_NEON, extra: true },
  castle: { name: 'Castle', icon: '🏰', sizes: 3, floors: [2, 5, 3], wall: STONE, trim: 33, glow: LAMP, extra: true },
  garage: { name: 'Super Garage', icon: '🚗', sizes: 3, wall: CONCRETE, trim: BLACK, glow: LAMP, extra: true },
  disco: { name: 'Disco', icon: '🪩', sizes: 3, wall: BLACK, trim: 33, glow: PINK_NEON, extra: true },
  dragon: { name: 'Giant Dragon', icon: '🐉', sizes: 3, wall: 34, trim: ORANGE, glow: PINK_NEON },
  trex: { name: 'Giant T-Rex', icon: '🦖', sizes: 3, wall: 34, trim: 14, glow: LAMP },
  volcano: { name: 'Volcano Lair', icon: '🌋', sizes: 3, wall: STONE, trim: BLACK, glow: GREEN_NEON, extra: true },
  ufo: { name: 'UFO', icon: '🛸', sizes: 3, wall: METAL, trim: BLACK, glow: GREEN_NEON, extra: true },
  pyramid: { name: 'Pyramid', icon: '🔺', sizes: 3, wall: SAND, trim: GOLD, glow: LAMP },
  temple: { name: 'Temple', icon: '⛩️', sizes: 3, wall: MARBLE, trim: ROOF, glow: LAMP },
  eiffel: { name: 'Iron Tower', icon: '🗼', sizes: 3, wall: METAL, trim: 17, glow: LAMP },
  dome: { name: 'Jungle Dome', icon: '🌴', sizes: 3, wall: MARBLE, trim: 34, glow: GREEN_NEON },
  maze: { name: 'Maze', icon: '🌀', sizes: 3, wall: LEAVES, trim: STONE, glow: LAMP },
  cake: { name: 'Giant Cake', icon: '🎂', sizes: 3, floors: [2, 4, 3], wall: 29, trim: MARBLE, extra: true },
  // (The blueprints' buildings too: only their colors to choose. wall 0: as they are.)
  ...Object.fromEntries(['rocket', 'robot', 'pirate', 'wheel', 'palace', 'pagoda', 'lighthouse', 'windmill', 'treehouse', 'barn', 'shop', 'igloo'].map(id => [`bp_${id}`, { name: BLUEPRINTS[id][1], icon: BLUEPRINTS[id][2], sizes: 1, design: BLUEPRINTS[id][0], wall: 0, trim: 0 }])),
};

// Somebody's choices, checked over (anything odd: what it starts with).
export function cleanPlan(id, o) {
  const p = Object.hasOwn(PLANS, id) ? PLANS[id] : null;
  if (!p) return null;
  o = o && typeof o === 'object' ? o : {};
  const mat = (v, d) => (MATERIALS.includes(v) || (v === 0 && !d) ? v : d);
  const out = { s: Number.isInteger(o.s) && o.s >= 0 && o.s < p.sizes ? o.s : 0, wall: mat(o.wall, p.wall), trim: mat(o.trim, p.trim) };
  if (p.floors) {
    const [lo, hi, d, step = 1] = p.floors;
    out.floors = Number.isInteger(o.floors) && o.floors >= lo && o.floors <= hi && (o.floors - lo) % step === 0 ? o.floors : d;
  }
  if (p.glow) out.glow = GLOWS.includes(o.glow) ? o.glow : p.glow;
  if (p.extra) out.extra = o.extra !== false;
  return out;
}

// A plan drawn: { cells, size: [a0, a1, b0, b1, y1] } (the last one drawn is kept: it's asked for a few times over).
let last = { sig: '' };
export function drawPlan(id, choices) {
  const o = cleanPlan(id, choices), sig = JSON.stringify([id, o]);
  if (!o) return null;
  if (last.sig === sig) return last.plan;
  const p = PLANS[id];
  let cells;
  // (Diamond Blocks cost coins: a robot from the builders gets lamps for eyes.)
  if (p.design !== undefined) cells = recolor(drawDesign(p.design).map(c => (c[3] === 82 ? [c[0], c[1], c[2], LAMP, ...c.slice(4)] : c)), o);
  else {
    const k = kit();
    DRAW[id](k, { ...o, glass: GLASS });
    cells = k.list();
  }
  cells = cells.filter(c => c[3] && c[1] >= 0);
  const size = [Infinity, -Infinity, Infinity, -Infinity, 0];
  for (const [a, y, b] of cells) {
    size[0] = Math.min(size[0], a);
    size[1] = Math.max(size[1], a);
    size[2] = Math.min(size[2], b);
    size[3] = Math.max(size[3], b);
    size[4] = Math.max(size[4], y);
  }
  // (The front row at ahead 0, always.)
  if (size[2]) {
    cells = cells.map(([a, y, b, ...rest]) => [a, y, b - size[2], ...rest]);
    size[3] -= size[2];
    size[2] = 0;
  }
  last = { sig, plan: { cells, size } };
  return last.plan;
}

// A blueprint's building in other colors: what most of it's made of, and what the next most is.
function recolor(cells, { wall, trim }) {
  if (!wall && !trim) return cells;
  const count = new Map();
  for (const c of cells) if (typeof c[3] === 'number' && MATERIALS.includes(c[3])) count.set(c[3], (count.get(c[3]) || 0) + 1);
  const [first, second] = [...count].sort((a, b) => b[1] - a[1]).map(([v]) => v);
  return cells.map(c => (wall && c[3] === first ? [...c.slice(0, 3), wall, ...c.slice(4)] : trim && c[3] === second ? [...c.slice(0, 3), trim, ...c.slice(4)] : c));
}

// A plan in the world, its front middle at (x, 0, z), facing the way yaw looks: [[x, y, z, block, group?], …].
export const planCells = (id, choices, x, z, yaw) => turnCells(drawPlan(id, choices).cells, x, 0, z, yaw);

// Things that lean on (or stand in) something else go in after everything solid on their level.
export const goesLast = v => {
  const def = BLOCKS[v & 255];
  return !!def?.shape;
};
