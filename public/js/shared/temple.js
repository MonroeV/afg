// The Salt Lake Temple (since v1.63), on a small hill of its own: as near to the real one as blocks
// allow. One block is two feet, so it's 93 long, 59 wide and 112 high, with the angel on top.
// Measured from the 1971 survey photograph of its east front (HABS UT-2) and the known sizes
// (118.5 feet across the towers, 99 across the body, 210 feet to the top of the east center spire,
// the west towers six feet lower), and it faces east, as it does in Salt Lake City.
//
// The walls, towers and roof are blocks (here). Everything finer than a block (the arched and oval
// windows, sun, moon, earth and star stones, turrets, pinnacles, spires, the angel) is one model the
// browser lays over them (templeview.js), from the same sizes (T, towers()).
// It's closed: a temple is a quiet, special place, so you look at it from outside.
//
// A new world and a saved one get the same hill and temple (game.js upgradeTo71). Only on land
// nobody owns, and it only ever fills empty spots: a wild tree at the foot of the hill stays.
import { WORLD, SIGN, SNOW_LINE, makeBlock, blockId, itemOf } from './blocks.js';

export const GRANITE = 160;
const B = { grass: 1, dirt: 2, log: 7, leaves: 8, sidewalk: 24, flowers: 27, water: 36, gardenLight: 47, snow: 87, stairs: 161, granite: GRANITE };
const NATURAL = new Set([7, 8, 27, 87, 89]); // (trees, flowers and snow: the foot of the hill can go round them)

// The temple: u goes east along it (0 to 92), v south across it (0 to 58), y up from the top of the hill.
export const T = {
  L: 93, W: 59,
  plinth: 5, course1: 25, course2: 34, course3: 46, // (the bands of stone round it)
  wall: [5, 53], end: [5, 87], // (the side walls' v, the end walls' u)
  bays: 8, bay: 5, pier: 3, first: 16, // (along each side from u = 16: a bay of windows, a buttress, a bay…)
  cornice: 45, parapet: 50, roof: 46,
  gaps: [[15, 20], [38, 43]], // (v: the end walls between the towers, with the doors)
  door: [4, 13], // (the doors' bottom and top)
};
// The six towers. half: half its width; panel: half the width of the part with the windows; top: its
// main cornice; then two smaller stages, each [half its width, its top], and the spire: [half its
// width at the bottom, its bottom, its top].
export function towers() {
  const list = [];
  for (const east of [false, true]) {
    const drop = east ? 0 : 3, u = east ? 84.5 : 8.5; // (the west ones are six feet lower)
    for (const v of [7.5, 29.5, 51.5]) {
      const center = v === 29.5;
      list.push(center
        ? { east, center, u, v, half: 8.5, panel: 3.5, top: 65 - drop, stage2: [5.5, 78 - drop], stage3: [3.5, 86 - drop], spire: [3.2, 86 - drop, 103.2 - drop] }
        : { east, center, u, v, half: 7.5, panel: 2.5, top: 60 - drop, stage2: [4.5, 72 - drop], stage3: [3.5, 79 - drop], spire: [2.6, 79 - drop, 90.6 - drop] });
    }
  }
  return list;
}
// The windows up a corner tower's sides, and the center ones' fronts: [bottom, top].
export const TOWER_WINDOWS = { corner: [[6, 13], [15, 23], [26, 33], [35, 43]], center: [[6, 22], [26, 43]] };
export const topWindow = t => (t.center ? [49, t.top - 5] : [48, t.top - 4]);

// ---------- The hill ----------

const H = 8; // (how high)
const SITE = { W: 131, D: 91, west: 14, north: 16 }; // (its land, and where on it the temple's corner is)
const FLAT = { x0: 11, x1: 116, z0: 13, z1: 77 }; // (the flat top)
const WAY = [41, 49]; // (the way up from the east: z)
const smooth = t => t * t * (3 - 2 * t);

// How high the hill is at a spot on its land.
function hillAt(x, z) {
  const dx = x < FLAT.x0 ? (FLAT.x0 - x) / FLAT.x0 : x > FLAT.x1 ? (x - FLAT.x1) / (SITE.W - 1 - FLAT.x1) : 0;
  const dz = z < FLAT.z0 ? (FLAT.z0 - z) / FLAT.z0 : z > FLAT.z1 ? (z - FLAT.z1) / (SITE.D - 1 - FLAT.z1) : 0;
  const d = Math.hypot(dx, dz);
  if (!d) return H;
  if (d >= 1) return 0;
  return Math.max(0, Math.min(H, Math.round(H * (1 - smooth(d)) + (Math.sin(x * 0.13 + 1) * Math.cos(z * 0.11) * 1.1 + Math.sin(x * 0.31 + z * 0.27) * 0.4) * Math.min(1, 4 * d * (1 - d)))));
}

// The nearest spot to `near` with room: nothing at all where the temple and the flat top go, and
// round the foot of the hill (up to two blocks high) nothing but a few wild trees and flowers.
function findSite({ get, canUse, near, reach }) {
  const { W, D } = SITE, x0 = Math.max(WORLD.min + 2, near[0] - reach), z0 = Math.max(WORLD.min + 2, near[1] - reach);
  const NX = Math.min(WORLD.max - 2, near[0] + reach) - x0 + 1, NZ = Math.min(WORLD.max - 2, near[1] + reach) - z0 + 1, S = NX + 1;
  const full = new Int32Array(S * (NZ + 1)), hard = new Int32Array(S * (NZ + 1)), busy = new Uint8Array(NX * NZ);
  for (let j = 0; j < NZ; j++) {
    let a = 0, b = 0;
    for (let i = 0; i < NX; i++) {
      const x = x0 + i, z = z0 + j;
      let any = !canUse(x, z) ? 2 : 0;
      const empty = get.lowBusy && !get.lowBusy(x, z, 6); // (the new world's get can tell at once)
      for (let y = -1; y < 6 && any < 2 && !empty; y++) {
        const v = get(x, y, z);
        if (v) any = NATURAL.has(blockId(itemOf(v))) ? 1 : 2;
      }
      busy[j * NX + i] = any;
      a += any ? 1 : 0;
      b += any === 2 ? 1 : 0;
      full[(j + 1) * S + i + 1] = full[j * S + i + 1] + a;
      hard[(j + 1) * S + i + 1] = hard[j * S + i + 1] + b;
    }
  }
  const within = (s, i0, j0, i1, j1) => s[(j1 + 1) * S + i1 + 1] - s[j0 * S + i1 + 1] - s[(j1 + 1) * S + i0] + s[j0 * S + i0];
  const spots = [];
  for (let j = 1; j + D < NZ; j += 2)
    for (let i = 1; i + W < NX; i += 2) {
      if (within(hard, i - 1, j - 1, i + W, j + D) || within(full, i + FLAT.x0, j + FLAT.z0, i + FLAT.x1, j + FLAT.z1)) continue;
      spots.push([Math.hypot(x0 + i + W / 2 - near[0], z0 + j + D / 2 - near[1]), i, j]);
    }
  spots.sort((a, b) => a[0] - b[0]);
  next: for (const [, i, j] of spots) {
    if (within(full, i, j, i + W - 1, j + D - 1))
      for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (busy[(j + z) * NX + i + x] && (hillAt(x, z) > 2 || (z >= WAY[0] - 2 && z <= WAY[1] + 2 && x > FLAT.x1))) continue next;
    return [x0 + i, z0 + j];
  }
  return null;
}

export function buildTemple({ get, set, canUse, near = [-150, 220] }) {
  // (Near town, in the green country; and if there's no room there, anywhere.)
  const at = findSite({ get, canUse, near, reach: 230 }) || findSite({ get, canUse, near: [0, 0], reach: WORLD.max });
  if (!at) return null;
  const [x0, z0] = at, snowy = z0 + SITE.D / 2 < SNOW_LINE;
  const put = (x, y, z, b) => set(x0 + x, y, z0 + z, b);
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
  const pool = (x, z) => x >= 110 && x <= 113 && ((z >= 19 && z <= 37) || (z >= 53 && z <= 71)); // (two long reflecting pools)
  const rim = (x, z) => !pool(x, z) && (pool(x - 1, z) || pool(x + 1, z) || pool(x, z - 1) || pool(x, z + 1));
  const paved = (x, z) => x >= FLAT.x0 + 1 && x <= FLAT.x1 && z >= FLAT.z0 + 1 && z <= FLAT.z1 - 1;
  for (let x = 0; x < SITE.W; x++)
    for (let z = 0; z < SITE.D; z++) {
      const h = high(x, z), way = onWay(x, z);
      if (way) put(x, h, z, stepDown(x) ? makeBlock(B.stairs, 1) : B.sidewalk);
      if (!h) continue;
      const low = Math.min(high(x - 1, z), high(x + 1, z), high(x, z - 1), high(x, z + 1));
      const bed = paved(x, z) && !inTemple(x, z) && (x <= 12 || z <= 14 || z >= 76) && (x + z) % 9 > 1;
      for (let y = Math.max(0, Math.min(h - 1, low)); y < h; y++) put(x, y, z, y < h - 1 ? (way ? B.granite : B.dirt) : way || rim(x, z) ? B.granite : pool(x, z) ? B.water : snowy ? B.snow : B.grass);
      if (pool(x, z)) put(x, h - 2, z, B.granite);
      else if (paved(x, z) && !inTemple(x, z)) put(x, H, z, bed ? B.flowers : B.sidewalk);
    }
  // Lamps by the way up and round the top, and round green trees on the slopes.
  for (const [x, z] of [[118, 40], [118, 50], [123, 40], [123, 50], [128, 40], [128, 50]]) put(x, high(x, z), z, B.gardenLight);
  for (const [x, z] of [[6, 20], [6, 45], [6, 70], [32, 7], [60, 7], [88, 7], [32, 83], [60, 83], [88, 83], [122, 20], [122, 70], [124, 32], [124, 58]]) {
    const h = high(x, z);
    for (let y = 0; y < 4; y++) put(x, h + y, z, B.log);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = 3; dy <= 6; dy++)
      if (Math.hypot(dx, (dy - 4.3) * 1.1, dz) < 2.35 && (dx || dz || dy > 3)) put(x + dx, h + dy, z + dz, B.leaves);
  }

  templeWalls((u, y, v, b = B.granite) => put(SITE.west + u, H + y, SITE.north + v, b));

  // The sign at the foot of the steps.
  const sx = SITE.W - 2, sz = WAY[0] - 2, rect = [x0, z0, x0 + SITE.W - 1, z0 + SITE.D - 1];
  put(sx, 0, sz, B.log);
  put(sx, 1, sz, makeBlock(SIGN, 1));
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

// ---------- The temple's blocks ----------

function templeWalls(put) {
  const cells = new Set(); // (`u,y,v`: each once, and windows cut out before any go in)
  const add = (u, y, v) => cells.add(`${u},${y},${v}`), cut = (u, y, v) => cells.delete(`${u},${y},${v}`);

  // The side walls, with a buttress between each two bays.
  const side = T.bays * T.bay + (T.bays - 1) * T.pier, step = T.bay + T.pier;
  for (const v of T.wall) {
    const out = v === T.wall[0] ? -1 : 1;
    for (let i = 0; i < side; i++) {
      const u = T.first + i, k = i % step, buttress = k >= T.bay;
      for (let y = 0; y < T.parapet; y++) {
        add(u, y, v);
        if (buttress) add(u, y, v + out);
      }
      if (buttress) for (let y = T.parapet; y < T.parapet + 3; y++) for (const w of [v, v + out]) add(u, y, w);
      // The windows: cut in, with a wall behind (the glass is in front of it).
      if (k >= 1 && k <= 3)
        for (const [a, b] of [[0, 3], [6, 14], [18, 22], [26, 34], [38, 42]])
          for (let y = a; y < b; y++) {
            cut(u, y, v);
            add(u, y, v - out);
          }
    }
  }
  // The end walls between the towers: a door, an oval, an arch and an oval, and the steps up.
  for (const u of T.end)
    for (const [v0, v1] of T.gaps) {
      const out = u === T.end[0] ? -1 : 1;
      for (let v = v0; v <= v1; v++) {
        for (let y = 0; y < T.parapet; y++) add(u, y, v);
        for (let k = 1; k <= 4; k++) {
          for (let y = 0; y < T.door[0] - k; y++) add(u + out * k, y, v);
          put(u + out * k, T.door[0] - k, v, makeBlock(B.stairs, out > 0 ? 1 : 3));
        }
        if (v > v0 && v < v1)
          for (const [a, b] of [T.door, [18, 22], [26, 34], [38, 42]])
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
    // The round turrets on its corners (the model goes round these), up past the top.
    for (const i of [0, n - 3]) for (const j of [0, n - 3])
      for (const [a, b] of [[1, 0], [0, 1], [2, 1], [1, 2], [1, 1]])
        for (let y = a === 1 && b === 1 ? t.top : 0; y < t.top + 7; y++) shell(u0 + i + a, y, v0 + j + b);
    // The buttresses' tops, either side of the windows.
    const p = t.half - t.panel - 2;
    for (const i of [p, p + 1, n - 2 - p, n - 1 - p]) for (const j of [1, n - 2]) for (let y = t.top + 3; y < t.top + 6; y++) {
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
    if (t.center) windows(TOWER_WINDOWS.center, [front], 2);
    else {
      const faces = [front, [0, t.v < 20 ? -1 : 1]];
      windows(TOWER_WINDOWS.corner, faces, 1);
      windows([topWindow(t)], faces, 1);
    }
  }
  for (const k of cells) put(...k.split(',').map(Number));
}
