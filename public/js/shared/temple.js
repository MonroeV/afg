// The Salt Lake Temple (since v1.63), on a small hill of its own: as near to the real one as blocks
// allow. One block is two feet, so it's 94 long, 59 wide and 112 high, with the angel on top.
// It faces east, as it does in Salt Lake City. Its sizes (put right in v1.64) are from:
//   - James E. Talmage, The House of the Lord (1912), chapter 7 and the architect's own description:
//     186.5 by 118.5 feet, 99 across the body, 210 feet to the top of the east center spire and six
//     less on the west; nine buttresses a side, with eight bays of windows between them; courts 16
//     feet deep to the doors, which are 8 by 16.5; how many of each carved stone there are, and where;
//   - the 1971 survey photograph of its east front (HABS UT-2), and photographs of its other sides.
//
// The walls, towers and roof are blocks (here). Everything finer than a block (the arched and oval
// windows, sun, moon, earth and star stones, turrets, pinnacles, spires, the angel) is one model the
// browser lays over them (templeview.js), from the same sizes (T, towers()). So if they change, the
// temples in saved worlds have to be taken down and built again (see game.js upgradeTo74).
// It's closed: a temple is a quiet, special place, so you look at it from outside.
//
// A new world and a saved one get the same hill and temple (game.js raiseTemple). Only on land nobody
// owns, and it only ever fills empty spots: wild trees stay (see `hides`).
import { WORLD, SIGN, SNOW_LINE, makeBlock, blockId, itemOf } from './blocks.js';
import { RECT as LOT } from './templedrive.js';

export const GRANITE = 160, STEPS = 161;
const B = { grass: 1, dirt: 2, log: 7, leaves: 8, pine: 89, sidewalk: 24, flowers: 27, water: 36, gardenLight: 47, snow: 87, stairs: STEPS, granite: GRANITE };
const NATURAL = new Set([7, 8, 10, 27, 87, 89]); // (trees, sand, flowers and snow: the hill can go round them)

// The temple: u goes east along it (0 to 93), v south across it (0 to 58), y up from the top of the hill.
export const T = {
  L: 94, W: 59,
  plinth: 5, course1: 25, course2: 34, course3: 46, // (the bands of stone round it)
  wall: [5, 53], end: [8, 85], // (the side walls' v; the end walls' u, at the back of the doors' courts)
  first: 14, bays: 8, bay: 6, pier: 2, // (along each side from u = 14: a buttress, a bay of windows, … a buttress: nine and eight. The first and last start a block in, against the towers)
  cornice: 45, parapet: 50, roof: 46,
  gaps: [[14, 21], [37, 44]], // (v: the end walls between the towers, with the doors)
  door: [4, 13], // (the doors' bottom and top)
  rows: { basement: [0, 3], arch: [[6, 13], [26, 33]], oval: [20, 40] }, // (the windows along the walls: bottom and top, or an oval's middle)
  niche: [6, 11], // (an empty place for a statue, beside each door)
};
// The six towers. half: half its width; panel: half the width of the part with the windows; top: its
// main cornice; then two smaller stages, each [half its width, its top], and the spire: [half its
// width at the bottom, its bottom, its top].
export function towers() {
  const list = [];
  for (const east of [false, true]) {
    const drop = east ? 0 : 3, u = east ? T.L - 8.5 : 8.5; // (the west ones are six feet lower)
    for (const v of [7.5, 29.5, 51.5]) {
      const center = v === 29.5;
      list.push(center
        ? { east, center, u, v, half: 8.5, panel: 3.5, top: 65 - drop, stage2: [5.5, 78 - drop], stage3: [4.5, 86 - drop], spire: [3.2, 86 - drop, 103.2 - drop] }
        : { east, center, u, v, half: 7.5, panel: 2.5, top: 60 - drop, stage2: [4.5, 72 - drop], stage3: [3.5, 79 - drop], spire: [2.4, 79 - drop, 90.6 - drop] });
    }
  }
  return list;
}
// The windows up a corner tower's sides, and the center ones' fronts: [bottom, top]. topWindow: one more
// at the top, only on the fronts of the two east corner towers (and on a center tower, the panel with
// the writing or the Big Dipper).
export const TOWER_WINDOWS = { corner: [[6, 13], [15, 23], [26, 33], [35, 43]], center: [[5, 22], [26, 43]] };
export const topWindow = t => (t.center ? [49, t.top - 5] : [48, t.top - 4]);

// ---------- The hill ----------

const H = 8; // (how high)
const SITE = { W: 131, D: 91, west: 13, north: 16 }; // (its land, and where on it the temple's corner is)
const FLAT = { x0: 11, x1: 116, z0: 13, z1: 77 }; // (the flat top)
const WAY = [41, 49]; // (the way up from the east: z)
const smooth = t => t * t * (3 - 2 * t);

// How high the hill is at a spot on its land. Never more than a block up or down to the next one, so
// you can walk up it anywhere (the low spots are filled in till it is).
function shapeAt(x, z) {
  const dx = x < FLAT.x0 ? (FLAT.x0 - x) / FLAT.x0 : x > FLAT.x1 ? (x - FLAT.x1) / (SITE.W - 1 - FLAT.x1) : 0;
  const dz = z < FLAT.z0 ? (FLAT.z0 - z) / FLAT.z0 : z > FLAT.z1 ? (z - FLAT.z1) / (SITE.D - 1 - FLAT.z1) : 0;
  const d = Math.hypot(dx, dz);
  if (!d) return H;
  if (d >= 1) return 0;
  return Math.max(0, Math.min(H, Math.round(H * (1 - smooth(d)) + (Math.sin(x * 0.13 + 1) * Math.cos(z * 0.11) * 1.1 + Math.sin(x * 0.31 + z * 0.27) * 0.4) * Math.min(1, 4 * d * (1 - d)))));
}
const hill = new Int8Array(SITE.W * SITE.D);
for (let i = 0; i < hill.length; i++) hill[i] = shapeAt(i % SITE.W, Math.floor(i / SITE.W));
for (const way of [1, -1]) // (there and back again)
  for (let n = 0; n < hill.length; n++) {
    const i = way > 0 ? n : hill.length - 1 - n, x = i % SITE.W, z = Math.floor(i / SITE.W);
    if (x - way >= 0 && x - way < SITE.W) hill[i] = Math.max(hill[i], hill[i - way] - 1);
    if (z - way >= 0 && z - way < SITE.D) hill[i] = Math.max(hill[i], hill[i - way * SITE.W] - 1);
  }
const hillAt = (x, z) => hill[z * SITE.W + x];

// How tall a wild tree at a spot on the hill can be: under the flat top's skin, or any height right inside
// the temple's walls (they're both hollow: it stays, and nobody sees it), or on the slopes (it grows out
// of them), but not by the way up.
const INSIDE = { x0: SITE.west + T.end[0] + 2, x1: SITE.west + T.end[1] - 2, z0: SITE.north + T.wall[0] + 2, z1: SITE.north + T.wall[1] - 2 };
const isPool = (x, z) => x >= 110 && x <= 113 && ((z >= 19 && z <= 37) || (z >= 53 && z <= 71)); // (two long reflecting pools: two blocks deep, with their bottoms)
const hides = new Uint8Array(SITE.W * SITE.D);
for (let z = 0; z < SITE.D; z++)
  for (let x = 0; x < SITE.W; x++) {
    const at = (a, b) => (a < 0 || b < 0 || a >= SITE.W || b >= SITE.D ? 0 : hillAt(a, b)), h = at(x, z);
    const flat = x >= FLAT.x0 && x <= FLAT.x1 && z >= FLAT.z0 && z <= FLAT.z1, way = x > FLAT.x1 && z >= WAY[0] - 2 && z <= WAY[1] + 2;
    hides[z * SITE.W + x] = way ? 0 : !flat || (x >= INSIDE.x0 && x <= INSIDE.x1 && z >= INSIDE.z0 && z <= INSIDE.z1) ? 99 : Math.max(0, Math.min(h - (isPool(x, z) ? 2 : 1), at(x - 1, z), at(x + 1, z), at(x, z - 1), at(x, z + 1)));
  }

// The nearest spot to `near` with room: nothing there but wild trees and flowers, and none of those where
// they'd be in the way. Somewhere with room for its parking lot too, if it can.
function findSite({ get, canUse, near, reach }) {
  const { W, D } = SITE, x0 = Math.max(WORLD.min + 2, near[0] - reach), z0 = Math.max(WORLD.min + 2, near[1] - reach);
  const NX = Math.min(WORLD.max - 2, near[0] + reach) - x0 + 1, NZ = Math.min(WORLD.max - 2, near[1] + reach) - z0 + 1, S = NX + 1;
  const hard = new Int32Array(S * (NZ + 1)), tall = new Uint8Array(NX * NZ), wild = [];
  for (let j = 0; j < NZ; j++) {
    let b = 0;
    for (let i = 0; i < NX; i++) {
      const x = x0 + i, z = z0 + j;
      let any = !canUse(x, z) ? 2 : 0;
      const empty = get.lowBusy && !get.lowBusy(x, z, 6); // (the new world's get can tell at once)
      for (let y = -1; y < 6 && any < 2 && !empty; y++) {
        const v = get(x, y, z);
        if (v) any = NATURAL.has(blockId(itemOf(v))) ? 1 : 2;
      }
      if (any === 1) wild.push([i, j]);
      b += any === 2 ? 1 : 0;
      hard[(j + 1) * S + i + 1] = hard[j * S + i + 1] + b;
    }
  }
  // (How tall the wild things are: a tree's top can be wider than what's under it.)
  for (const [i, j] of wild)
    for (let q = Math.max(0, j - 2); q <= Math.min(NZ - 1, j + 2); q++)
      for (let p = Math.max(0, i - 2); p <= Math.min(NX - 1, i + 2); p++) {
        if (tall[q * NX + p]) continue;
        let top = 1;
        for (let y = 0; y < 20; y++) if (get(x0 + p, y, z0 + q)) top = y + 2;
        tall[q * NX + p] = top; // (1: nothing there)
      }
  const within = (s, i0, j0, i1, j1) => s[(j1 + 1) * S + i1 + 1] - s[j0 * S + i1 + 1] - s[(j1 + 1) * S + i0] + s[j0 * S + i0];
  const spots = [];
  for (let j = 1; j + D < NZ; j += 2)
    for (let i = 1; i + W < NX; i += 2) {
      if (within(hard, i - 1, j - 1, i + W, j + D)) continue;
      const a = i + W + LOT[0], b = j + (WAY[0] + WAY[1]) / 2 + LOT[1], c = i + W + LOT[2], d = b + LOT[3] - LOT[1];
      const lot = b >= 0 && c < NX && d < NZ && within(hard, a, b, c, d) <= 3; // (templedrive.js goes round a little)
      spots.push([Math.hypot(x0 + i + W / 2 - near[0], z0 + j + D / 2 - near[1]) + (lot ? 0 : 1000), i, j]);
    }
  spots.sort((a, b) => a[0] - b[0]);
  next: for (const [, i, j] of spots) {
    for (let z = 0; z < D; z++)
      for (let x = 0; x < W; x++) {
        const top = tall[(j + z) * NX + i + x];
        if (top && top - 1 > hides[z * W + x]) continue next;
      }
    return [x0 + i, z0 + j];
  }
  return null;
}

// Where it stands: by itself in the middle of the snowy plain northwest of town, over fifty blocks from
// any road or building. (Until v1.67 it was by the lake, close to the road and the campground.)
const HOME = [-319, -188];

export function buildTemple({ get, set, canUse, near = HOME }) {
  // (If there's no room near there, anywhere.)
  const at = findSite({ get, canUse, near, reach: 230 }) || findSite({ get, canUse, near: [0, 0], reach: WORLD.max });
  if (!at) return null;
  const [x0, z0] = at;
  layTemple(at, set);

  // (The sign at the foot of the steps: see layTemple.)
  const sx = SITE.W - 2, sz = WAY[0] - 2, rect = [x0, z0, x0 + SITE.W - 1, z0 + SITE.D - 1];
  const midZ = z0 + (WAY[0] + WAY[1]) / 2;
  return {
    key: 'temple',
    claim: { owner: 'Salt Lake Temple', key: 'temple', x0: rect[0], z0: rect[1], x1: rect[2], z1: rect[3], createdAt: 0, permanent: true },
    signs: [[x0 + sx, 1, z0 + sz, '🏛️ SALT LAKE TEMPLE · 1893']],
    // x, z: the foot of the steps (where the map points and people wait); base: the temple's corner.
    place: { x: rect[2] - 1, z: midZ, rect, base: [x0 + SITE.west, H, z0 + SITE.north], gate: [rect[2] + 1, midZ] },
    area: [rect[0] - 1, rect[1] - 1, rect[2] + 1, rect[3] + 1],
  };
}

// The hill and everything on it, with its corner at [x0, z0].
export function layTemple([x0, z0], set) {
  const snowy = z0 + SITE.D / 2 < SNOW_LINE, put = (x, y, z, b) => set(x0 + x, y, z0 + z, b);
  const inTemple = (x, z) => x >= SITE.west && x < SITE.west + T.L && z >= SITE.north && z < SITE.north + T.W;
  const onWay = (x, z) => z >= WAY[0] && z <= WAY[1] && x > FLAT.x1;

  // The way up: granite steps, with a landing halfway. Each x has a height to walk at.
  const wayAt = x => {
    const k = x - FLAT.x1; // (1 is the first one down from the top)
    return k <= 5 ? H - k : k <= 8 ? H - 5 : Math.max(0, H - 5 - (k - 8));
  };
  const stepDown = x => wayAt(x) < wayAt(x - 1);

  // ---------- The hill: just its skin (it's hollow, which nobody can see) ----------
  const high = (x, z) => (x < 0 || z < 0 || x >= SITE.W || z >= SITE.D ? 0 : onWay(x, z) ? wayAt(x) : hillAt(x, z));
  const pool = isPool;
  const rim = (x, z) => !pool(x, z) && (pool(x - 1, z) || pool(x + 1, z) || pool(x, z - 1) || pool(x, z + 1));
  const toDoor = z => T.gaps.some(([a, b]) => z >= SITE.north + a && z <= SITE.north + b);
  const paved = (x, z) => x >= FLAT.x0 + 1 && x <= FLAT.x1 && z >= FLAT.z0 + 1 && z <= FLAT.z1 - 1;
  for (let x = 0; x < SITE.W; x++)
    for (let z = 0; z < SITE.D; z++) {
      const h = high(x, z), way = onWay(x, z);
      if (way) put(x, h, z, stepDown(x) ? makeBlock(B.stairs, 1) : B.sidewalk);
      if (!h) continue;
      const low = Math.min(high(x - 1, z), high(x + 1, z), high(x, z - 1), high(x, z + 1));
      const bed = ((x <= 12 && !toDoor(z)) || z <= 14 || z >= 76) && (x + z) % 9 > 1;
      for (let y = Math.max(0, Math.min(h - 1, low)); y < h; y++) put(x, y, z, y < h - 1 ? (way ? B.granite : B.dirt) : way || rim(x, z) ? B.granite : pool(x, z) ? B.water : snowy ? B.snow : B.grass);
      if (pool(x, z)) put(x, h - 2, z, B.granite);
      else if (paved(x, z) && !inTemple(x, z)) put(x, H, z, bed ? B.flowers : B.sidewalk);
    }
  templeWalls((u, y, v, b = B.granite) => put(SITE.west + u, H + y, SITE.north + v, b));

  put(SITE.W - 2, 0, WAY[0] - 2, B.log); // (the sign's post)
  put(SITE.W - 2, 1, WAY[0] - 2, makeBlock(SIGN, 1));

  // Lamps by the way up, and trees on the slopes: round green ones, or pines in the snow.
  for (const [x, z] of [[118, 40], [118, 50], [123, 40], [123, 50], [128, 40], [128, 50]]) put(x, high(x, z), z, B.gardenLight);
  for (const [x, z] of [[6, 20], [6, 45], [6, 70], [32, 7], [60, 7], [88, 7], [32, 83], [60, 83], [88, 83], [122, 20], [122, 70], [124, 32], [124, 58]]) {
    const h = high(x, z);
    for (let y = 0; y < 4; y++) put(x, h + y, z, B.log);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = snowy ? 2 : 3; dy <= 6; dy++)
      if (snowy ? (dx || dz || dy > 3) && dx * dx + dz * dz <= Math.min(2, (6.5 - dy) * 0.6) ** 2 + 0.3 : Math.hypot(dx, (dy - 4.3) * 1.1, dz) < 2.35 && (dx || dz || dy > 3)) put(x + dx, h + dy, z + dz, snowy ? B.pine : B.leaves);
  }
}

// ---------- The temple's blocks ----------

function templeWalls(put) {
  const cells = new Set(); // (`u,y,v`: each once, and windows cut out before any go in)
  const add = (u, y, v) => cells.add(`${u},${y},${v}`), cut = (u, y, v) => cells.delete(`${u},${y},${v}`);

  // The windows: cut in, with a wall behind (the glass is in front of it).
  const { basement, arch, oval } = T.rows, ovals = oval.map(y => [y - 2, y + 2]);

  // The side walls. (Their nine buttresses only stand out half a block: they're in the model.)
  const step = T.bay + T.pier, side = T.bays * step + T.pier;
  for (const v of T.wall) {
    const out = v === T.wall[0] ? -1 : 1;
    for (let i = 0; i < side; i++) {
      const u = T.first + i, k = (i % step) - T.pier;
      for (let y = 0; y < T.parapet; y++) add(u, y, v);
      if (k >= 1 && k <= T.bay - 2)
        for (const [a, b] of [basement, ...arch, ...ovals])
          for (let y = a; y < b; y++) {
            cut(u, y, v);
            add(u, y, v - out);
          }
    }
  }
  // The end walls, at the back of a court between each two towers: a door, an oval, an arch and an
  // oval; and the steps up to it from the front.
  for (const u of T.end)
    for (const [v0, v1] of T.gaps) {
      const out = u === T.end[0] ? -1 : 1, floor = T.door[0];
      for (let v = v0; v <= v1; v++) {
        for (let y = 0; y < T.parapet; y++) add(u, y, v);
        for (let k = 1; k <= 8; k++) {
          for (let y = 0; y < Math.min(floor, 8 - k); y++) add(u + out * k, y, v);
          if (k > 4) put(u + out * k, 8 - k, v, makeBlock(B.stairs, out > 0 ? 1 : 3));
        }
        const edge = Math.min(v - v0, v1 - v);
        for (const [a, b] of edge < 1 ? [] : edge < 2 ? [T.door] : [T.door, arch[1], ...ovals])
          for (let y = a; y < b; y++) {
            cut(u, y, v);
            add(u - out, y, v);
          }
      }
    }
  // The roof, a little higher along the middle.
  for (let u = T.end[0] + 1; u < T.end[1]; u++)
    for (let v = T.wall[0] + 1; v < T.wall[1]; v++) {
      const mid = Math.abs(v - 29), y = T.roof + (mid < 8 ? 2 : mid < 16 ? 1 : 0);
      add(u, y, v);
    }

  // The towers.
  for (const t of towers()) {
    const u0 = t.u - t.half, v0 = t.v - t.half, n = 2 * t.half;
    const wall = (half, y0, y1) => { // (four walls, half out from the middle)
      const a = t.u - half, b = t.v - half, m = 2 * half;
      for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) if (i === 0 || j === 0 || i === m - 1 || j === m - 1) for (let y = y0; y < y1; y++) add(a + i, y, b + j);
    };
    const lid = (half, y) => {
      for (let i = 0; i < 2 * half; i++) for (let j = 0; j < 2 * half; j++) add(t.u - half + i, y, t.v - half + j);
    };
    // (Inside the temple's own walls, below the roof, nobody sees it: it isn't built.)
    const seen = (u, y, v) => y >= T.roof || u <= T.end[0] || u >= T.end[1] || v <= T.wall[0] || v >= T.wall[1];
    const shell = (u, y, v) => seen(u, y, v) && add(u, y, v);
    for (let i = 1; i < n - 1; i++)
      for (let j = 1; j < n - 1; j++)
        if (i === 1 || j === 1 || i === n - 2 || j === n - 2) for (let y = 0; y < t.top + 3; y++) shell(u0 + i, y, v0 + j);
    // The buttresses' tops, either side of the windows.
    const p = t.half - t.panel - 2;
    for (const i of [p, p + 1, n - 2 - p, n - 1 - p]) for (const j of [1, n - 2]) for (let y = t.top + 3; y < t.top + 5; y++) {
      add(u0 + i, y, v0 + j);
      add(u0 + j, y, v0 + i);
    }
    lid(t.half - 2, t.top);
    wall(t.stage2[0], t.top + 1, t.stage2[1]);
    lid(t.stage2[0] - 1, t.stage2[1] - 1);
    wall(t.stage3[0], t.stage2[1], t.stage3[1]);
    lid(t.stage3[0] - 1, t.stage3[1] - 1);
    // The middle of the spire (inside the model of it).
    const [sh, sy0, sy1] = t.spire;
    for (let y = sy0; y < sy1; y++) {
      const r = (sh * (1 - (y + 1 - sy0) / (sy1 - sy0)) + 0.4) * 0.8;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if ((!i && !j) || Math.abs(i) + Math.abs(j) + 1 <= r * 1.2) add(t.u - 0.5 + i, y, t.v - 0.5 + j);
    }
    // Its windows, cut a block in.
    const windows = (list, faces, w) => {
      for (const [a, b] of list) for (let y = a; y < b; y++) for (let i = -w; i <= w; i++) for (const [fu, fv] of faces) {
        const d = t.half - 1.5, at = k => [t.u - 0.5 + fu * k + fv * i, y, t.v - 0.5 + fv * k + fu * i];
        cut(...at(d));
        add(...at(d - 1));
      }
    };
    const front = [t.east ? 1 : -1, 0];
    if (t.center) {
      windows(TOWER_WINDOWS.center, [front], 2);
      // (The empty niches by the doors, in its sides.)
      for (const fv of [-1, 1]) for (let i = 1; i <= 3; i++) for (let y = T.niche[0]; y < T.niche[1]; y++) {
        const u = t.u - 0.5 + front[0] * i, v = t.v - 0.5 + fv * (t.half - 1.5);
        cut(u, y, v);
        add(u, y, v - fv);
      }
    } else {
      windows(TOWER_WINDOWS.corner, [front, [0, t.v < 20 ? -1 : 1]], 1);
      if (t.east) windows([topWindow(t)], [front], 1);
    }
  }
  for (const k of cells) put(...k.split(',').map(Number));
}
