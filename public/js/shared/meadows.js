// Out in the open land between the town and the Outer Loop (since v0.95, now there's a map to
// find them on): five places, one in each empty patch.
//  - 🌿 The Great Hedge Maze (south-west): hedges taller than you, and a golden trophy in the
//    middle. Find it and you get coins (once a day: see MAZE_COINS).
//  - ⛄ Igloo Village (snowy north-west): snow igloos with lanterns inside, snowmen, pine trees,
//    and a frozen pond with fishing holes (sit on a stool and cast!).
//  - ❄️ Snowball Fort (snowy north-east): two snow forts facing each other, with towers and
//    ladders, for snowball fights.
//  - 🍎 Apple Orchard (south-east): rows of fruit trees, a pumpkin patch, a farm stand, and
//    picnic tables.
//  - 🏊 Splash Pool (east): a big pool on a sandy beach, with a diving board, a lifeguard tower,
//    beach umbrellas, hot tubs and rubber ducks.
// Each has its own land (nobody can build on it), a sign, and a spot on the map. Built by
// generateWorld, and for saved worlds by upgradeTo54: only where the land is empty and
// unclaimed (findOpenSite), so nothing anyone built is touched.
import { makeBlock, SIGN, WORLD } from './blocks.js';
import { rng } from './frontier.js';

const B = {
  grass: 1, log: 7, leaves: 8, sand: 10, planks: 6, roof: 26, flowers: 27, water: 36, lantern: 45, streetLamp: 46, gardenLight: 47,
  tiki: 48, ladder: 53, railing: 54, sidewalk: 24, gold: 38, snow: 87, ice: 88, pine: 89, snowman: 91, hotTub: 93, stool: 95,
  umbrella: 98, hay: 99, pumpkin: 100, picnic: 102, trophy: 85, sunflower: 116, roses: 117, fountain: 120, duck: 121,
  beachBall: 122, red: 14, pumpkins: 134, fruitStand: 135, strawberries: 132, chair: 60, stairs: 149,
};
export const MAZE_COINS = 5; // (for finding the trophy in the middle of the maze: once a day)
const faceDir = (dx, dz) => (dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3);

// The empty, free spot (W across x, D across z, `margin` clear all round) nearest `near`, within
// `reach` of it: [x0, z0], or null. One pass over the area makes a map of busy columns, then each
// spot is checked in no time (a summed-area table).
export function findOpenSite({ W, D, near, get, canUse, margin = 4, tall = 8, reach = 140 }) {
  const wx0 = Math.max(WORLD.min + 2, Math.floor(near[0] - reach - W / 2 - margin)), wz0 = Math.max(WORLD.min + 2, Math.floor(near[1] - reach - D / 2 - margin));
  const wx1 = Math.min(WORLD.max - 2, Math.ceil(near[0] + reach + W / 2 + margin)), wz1 = Math.min(WORLD.max - 2, Math.ceil(near[1] + reach + D / 2 + margin));
  const NX = wx1 - wx0 + 1, NZ = wz1 - wz0 + 1, S = NX + 1;
  if (NX < W + 2 * margin || NZ < D + 2 * margin) return null;
  const sum = new Int32Array(S * (NZ + 1));
  for (let j = 0; j < NZ; j++) {
    let row = 0;
    for (let i = 0; i < NX; i++) {
      const x = wx0 + i, z = wz0 + j;
      let busy = 0;
      if (get.lowBusy) busy = get.lowBusy(x, z, tall) ? 1 : 0;
      else for (let y = 0; y < Math.min(tall, 6) && !busy; y++) if (get(x, y, z)) busy = 1;
      if (!busy && !canUse(x, z)) busy = 1;
      row += busy;
      sum[(j + 1) * S + i + 1] = sum[j * S + i + 1] + row;
    }
  }
  const busyIn = (i0, j0, i1, j1) => sum[(j1 + 1) * S + i1 + 1] - sum[j0 * S + i1 + 1] - sum[(j1 + 1) * S + i0] + sum[j0 * S + i0];
  let best = null, bestD = Infinity;
  for (let j = 0; j + D + 2 * margin <= NZ; j += 2)
    for (let i = 0; i + W + 2 * margin <= NX; i += 2) {
      const x0 = wx0 + i + margin, z0 = wz0 + j + margin;
      const d = Math.hypot(x0 + W / 2 - near[0], z0 + D / 2 - near[1]);
      if (d >= bestD || d > reach) continue;
      if (busyIn(i, j, i + W + 2 * margin - 1, j + D + 2 * margin - 1)) continue;
      [best, bestD] = [[x0, z0], d];
    }
  return best;
}

// A site: its corner, size, and which side faces the town (the way in).
function makeSpot(x0, z0, W, D, set) {
  const cx = x0 + W / 2, cz = z0 + D / 2;
  // (The side facing the middle of town: 'n' (-z), 's' (+z), 'w' (-x) or 'e' (+x).)
  const front = Math.abs(cx) > Math.abs(cz) ? (cx > 0 ? 'w' : 'e') : cz > 0 ? 'n' : 's';
  const signs = [];
  const put = (x, y, z, b) => set(x0 + x, y, z0 + z, b);
  const sign = (x, y, z, facing, text) => {
    put(x, y, z, makeBlock(SIGN, facing));
    signs.push([x0 + x, y, z0 + z, text]);
  };
  // The middle of the front edge (just outside), the way facing out, and its direction inward.
  const gate = { n: [Math.floor(W / 2), -1, faceDir(0, -1)], s: [Math.floor(W / 2), D, faceDir(0, 1)], w: [-1, Math.floor(D / 2), faceDir(-1, 0)], e: [W, Math.floor(D / 2), faceDir(1, 0)] }[front];
  return { x0, z0, W, D, cx, cz, front, put, sign, signs, gate };
}

function result(s, key, owner, place, extra = {}) {
  return {
    claim: { owner, key, x0: s.x0, z0: s.z0, x1: s.x0 + s.W - 1, z1: s.z0 + s.D - 1, createdAt: 0, permanent: true },
    signs: s.signs, place: { x: Math.round(s.cx), z: Math.round(s.cz), rect: [s.x0, s.z0, s.x0 + s.W - 1, s.z0 + s.D - 1], ...place },
    area: [s.x0 - 1, s.z0 - 1, s.x0 + s.W, s.z0 + s.D], key, cars: [], ...extra,
  };
}

// A front sign on a post, just outside the way in.
function frontSign(s, text) {
  const [gx, gz, out] = s.gate;
  const [sx, sz] = s.front === 'n' || s.front === 's' ? [gx + 3, gz] : [gx, gz + 3];
  s.put(sx, 0, sz, B.log);
  s.sign(sx, 1, sz, out, text);
}

// ---------- 🌿 The Great Hedge Maze ----------
const MAZE_N = 19; // cells each way (walls between them: 2 * N + 1 blocks across)
export function buildMaze({ get, set, canUse, near = [-280, 270] }) {
  const W = 2 * MAZE_N + 1, at = findOpenSite({ W, D: W, near, get, canUse });
  if (!at) return null;
  const s = makeSpot(at[0], at[1], W, W, set), rand = rng(at[0] * 31 + at[1] * 17 + 5);
  // Carve the maze (a random walk that backs up when stuck: every cell reachable, one way through).
  const wall = Array.from({ length: W }, () => new Uint8Array(W).fill(1));
  const seen = Array.from({ length: MAZE_N }, () => new Uint8Array(MAZE_N));
  const stack0 = [[0, 0]];
  seen[0][0] = 1;
  wall[1][1] = 0;
  while (stack0.length) {
    const [ci, cj] = stack0.at(-1);
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => seen[ci + di]?.[cj + dj] === 0);
    if (!next.length) {
      stack0.pop();
      continue;
    }
    const [di, dj] = next[Math.floor(rand() * next.length)];
    seen[ci + di][cj + dj] = 1;
    wall[2 * ci + 1 + di][2 * cj + 1 + dj] = 0;
    wall[2 * (ci + di) + 1][2 * (cj + dj) + 1] = 0;
    stack0.push([ci + di, cj + dj]);
  }
  // The way in: the middle of the front edge.
  const mid = Math.floor(W / 2) | 1; // (an odd row: a path, not a wall)
  const [gi, gj] = { n: [mid, 0], s: [mid, W - 1], w: [0, mid], e: [W - 1, mid] }[s.front];
  wall[gi][gj] = 0;
  for (let i = 0; i < W; i++)
    for (let j = 0; j < W; j++) {
      if (!wall[i][j]) continue;
      for (let y = 0; y < 3; y++) s.put(i, y, j, B.leaves);
    }
  // The middle: a little garden with the trophy (and lights, for finding it at night).
  const c = MAZE_N | 1; // (the middle cell's block)
  for (const [di, dj] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (!wall[c + di][c + dj]) s.put(c + di, 0, c + dj, B.flowers);
  s.put(c, 0, c, B.trophy);
  for (let i = 1; i < W; i += 8) for (let j = 1; j < W; j += 8) if (!wall[i][j] && (i !== c || j !== c)) s.put(i, 0, j, B.gardenLight);
  frontSign(s, '🌿 THE GREAT HEDGE MAZE · Find the 🏆 in the middle!');
  return result(s, 'maze', 'The Hedge Maze', { goal: [s.x0 + c + 0.5, s.z0 + c + 0.5] });
}

// ---------- ⛄ Igloo Village ----------
export function buildIgloos({ get, set, canUse, near = [-270, -280] }) {
  const W = 46, D = 40, at = findOpenSite({ W, D, near, get, canUse });
  if (!at) return null;
  const s = makeSpot(at[0], at[1], W, D, set), put = s.put;
  // A dome of snow (radius 3), with a doorway toward the middle of the village and a lantern inside.
  const igloo = (cx, cz) => {
    const dx0 = Math.sign(W / 2 - cx), dz0 = Math.abs(W / 2 - cx) > Math.abs(D / 2 - cz) ? 0 : Math.sign(D / 2 - cz);
    const [ddx, ddz] = dz0 ? [0, dz0] : [dx0 || 1, 0];
    for (let x = -4; x <= 4; x++)
      for (let z = -4; z <= 4; z++)
        for (let y = 0; y <= 3; y++) {
          const d = Math.hypot(x, z, y * 1.1);
          if (d < 2.7 || d > 3.7) continue;
          if (y <= 1 && (ddx ? z === 0 && Math.sign(x) === ddx : x === 0 && Math.sign(z) === ddz)) continue; // (the doorway)
          put(cx + x, y, cz + z, B.snow);
        }
    put(cx, 0, cz, B.lantern);
  };
  for (const [x, z] of [[8, 8], [W - 9, 8], [8, D - 9], [W - 9, D - 9], [8, Math.floor(D / 2)], [W - 9, Math.floor(D / 2)]]) igloo(x, z);
  // The frozen pond in the middle, with fishing holes and stools beside them.
  const px = Math.floor(W / 2), pz = Math.floor(D / 2);
  for (let x = -7; x <= 7; x++) for (let z = -5; z <= 5; z++) if ((x / 7.5) ** 2 + (z / 5.5) ** 2 <= 1) put(px + x, 0, pz + z, B.ice);
  for (const [hx, hz, sx, sz] of [[-3, 0, -5, 0], [3, 0, 5, 0], [0, -2, 0, -4], [0, 2, 0, 4]]) {
    put(px + hx, 0, pz + hz, B.water);
    put(px + sx, 0, pz + sz, makeBlock(B.stool, faceDir(hx - sx, hz - sz)));
  }
  // Snowmen, pine trees round the edge, and lamps.
  for (const [x, z] of [[16, 4], [W - 17, 4], [16, D - 5], [W - 17, D - 5], [px - 9, pz], [px + 9, pz]]) put(x, 0, z, makeBlock(B.snowman, faceDir(px - x, pz - z)));
  const tree = (x, z) => {
    for (let y = 0; y < 2; y++) put(x, y, z, B.log);
    for (let y = 2; y < 6; y++) {
      const r = y < 4 ? 1 : 0;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) if (dx || dz || y >= 2) put(x + dx, y, z + dz, B.pine);
    }
  };
  for (let x = 2; x < W - 2; x += 7) for (const z of [1, D - 2]) if (Math.abs(x - s.gate[0]) > 4 || (s.front !== 'n' && s.front !== 's')) tree(x, z);
  for (const [x, z] of [[px - 4, pz - 7], [px + 4, pz - 7], [px - 4, pz + 7], [px + 4, pz + 7]]) put(x, 0, z, B.streetLamp);
  frontSign(s, '⛄ IGLOO VILLAGE · Ice fishing on the pond! 🎣');
  return result(s, 'igloos', 'Igloo Village', {});
}

// ---------- ❄️ Snowball Fort ----------
export function buildSnowFort({ get, set, canUse, near = [260, -270] }) {
  const W = 50, D = 36, at = findOpenSite({ W, D, near, get, canUse });
  if (!at) return null;
  const s = makeSpot(at[0], at[1], W, D, set), put = s.put;
  // Two forts, one at each end (along x), facing each other: walls 3 high with gaps along the
  // top to throw through, a doorway at the back, and a tower with a ladder at each front corner.
  const fort = (x0, dir) => {
    const x1 = x0 + 11 * dir, z0 = 8, z1 = D - 9, xs = [Math.min(x0, x1), Math.max(x0, x1)];
    for (let x = xs[0]; x <= xs[1]; x++)
      for (let z = z0; z <= z1; z++) {
        const edge = x === xs[0] || x === xs[1] || z === z0 || z === z1;
        if (!edge) continue;
        const back = x === x0, door = back && Math.abs(z - (z0 + z1) / 2) < 1.5;
        for (let y = 0; y < 3; y++) if (!(door && y < 2)) put(x, y, z, B.snow);
        if ((x + z) % 2 === 0) put(x, 3, z, B.snow); // (the gaps along the top)
      }
    // (Each tower: the wall beside it is a ladder up to the top.)
    for (const z of [z0, z1]) {
      const dz = z === z0 ? 1 : -1;
      for (let y = 3; y < 6; y++) put(x1, y, z, B.snow);
      put(x1, 6, z, B.ice);
      for (let y = 0; y < 7; y++) put(x1, y, z + dz, makeBlock(B.ladder, faceDir(0, dz)));
    }
    put(x0 + 4 * dir, 0, Math.floor((z0 + z1) / 2), makeBlock(B.snowman, faceDir(dir, 0)));
  };
  fort(2, 1);
  fort(W - 3, -1);
  // Snowmen in the middle (to hide behind), and lamps.
  for (const [x, z] of [[W / 2 - 4, 12], [W / 2 + 3, D - 13], [W / 2, D / 2]]) put(Math.floor(x), 0, Math.floor(z), makeBlock(B.snowman, faceDir(1, 0)));
  for (const [x, z] of [[W / 2, 3], [W / 2, D - 4]]) put(Math.floor(x), 0, z, B.streetLamp);
  frontSign(s, '❄️ SNOWBALL FORT · Red side vs blue side! Throw snowballs! ☃️');
  return result(s, 'snowfort', 'Snowball Fort', {});
}

// ---------- 🍎 Apple Orchard ----------
export function buildOrchard({ get, set, canUse, near = [290, 260] }) {
  const W = 56, D = 44, at = findOpenSite({ W, D, near, get, canUse });
  if (!at) return null;
  const s = makeSpot(at[0], at[1], W, D, set), put = s.put;
  // A fence all round (railings), open at the way in.
  const [gx, gz] = s.gate;
  for (let x = 0; x < W; x++)
    for (const [z, dz] of [[0, 1], [D - 1, -1]]) {
      if ((s.front === 'n' && z === 0 || s.front === 's' && z === D - 1) && Math.abs(x - gx) <= 2) continue;
      put(x, 0, z, makeBlock(B.railing, dz > 0 ? 1 : 4));
    }
  for (let z = 1; z < D - 1; z++)
    for (const [x, dx] of [[0, 1], [W - 1, -1]]) {
      if ((s.front === 'w' && x === 0 || s.front === 'e' && x === W - 1) && Math.abs(z - gz) <= 2) continue;
      put(x, 0, z, makeBlock(B.railing, dx > 0 ? 8 : 2));
    }
  // Rows of fruit trees in one half, the pumpkin patch and strawberries in the other.
  const tree = (x, z) => {
    for (let y = 0; y < 3; y++) put(x, y, z, B.log);
    for (let y = 2; y < 5; y++)
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = -2; dz <= 2; dz++) {
          if (Math.abs(dx) + Math.abs(dz) > (y === 4 ? 1 : 3) || (!dx && !dz && y < 3)) continue;
          put(x + dx, y, z + dz, y === 3 && Math.abs(dx) + Math.abs(dz) === 3 && (dx + 2 * dz + 9) % 4 === 0 ? B.red : B.leaves); // (a few red apples, on the outside)
        }
  };
  const half = Math.floor(W / 2);
  const fx = Math.min(W - 8, Math.max(2, gx - 3)), fz = Math.min(D - 7, Math.max(2, gz - 2)); // (the farm stand)
  for (let x = 5; x < half - 2; x += 6)
    for (let z = 5; z < D - 4; z += 6) if (x + 2 < fx - 1 || x - 2 > fx + 7 || z + 2 < fz - 1 || z - 2 > fz + 5) tree(x, z);
  for (let x = half + 3; x < W - 3; x++)
    for (let z = 4; z < D - 4; z++) {
      if (z % 4 === 2) continue; // (paths between the rows)
      put(x, 0, z, x < half + 15 ? ((x + z) % 3 ? B.pumpkins : B.pumpkin) : B.strawberries);
    }
  // The farm stand by the way in: a little shed with fruit stands, hay bales and picnic tables.
  for (let x = fx; x < fx + 6; x++) for (let z = fz; z < fz + 4; z++) {
    put(x, 3, z, B.roof);
    if ((x === fx || x === fx + 5) && (z === fz || z === fz + 3)) for (let y = 0; y < 3; y++) put(x, y, z, B.log);
  }
  for (let x = fx + 1; x < fx + 5; x++) put(x, 0, fz + 1, makeBlock(B.fruitStand, 0));
  for (const [x, z] of [[fx - 1, fz], [fx + 6, fz + 3]]) put(x, 0, z, B.hay);
  for (const [x, z] of [[half - 1, 6], [half - 1, D - 8], [half + 1, D / 2]]) put(x, 0, Math.floor(z), makeBlock(B.picnic, 1));
  for (let z = 2; z < D - 2; z += 5) put(half, 0, z, B.sunflower);
  frontSign(s, '🍎 APPLE ORCHARD & PUMPKIN PATCH 🎃');
  return result(s, 'orchard', 'Apple Orchard', {});
}

// ---------- 🏊 Splash Pool ----------
// The pool itself, inside the site (46 by 34): the water, and a stone edge round it.
const POOL = { W: 46, D: 34, px0: 10, px1: 46 - 11, pz0: 8, pz1: 34 - 9 };
// Every cell of the pool and its edge: [x, z, block], from the site's corner.
function poolCells() {
  const { px0, px1, pz0, pz1 } = POOL, out = [];
  for (let x = px0 - 1; x <= px1 + 1; x++)
    for (let z = pz0 - 1; z <= pz1 + 1; z++) out.push([x, z, x < px0 || x > px1 || z < pz0 || z > pz1 ? B.sidewalk : B.water]);
  return out;
}
export const POOL_SAND = B.sand;

export function buildPool({ get, set, canUse, near = [300, 90] }) {
  const { W, D } = POOL, at = findOpenSite({ W, D, near, get, canUse });
  if (!at) return null;
  const s = makeSpot(at[0], at[1], W, D, set);
  layPool(s.put);
  frontSign(s, '🏊 SPLASH POOL · Jump off the diving board! 💦');
  return result(s, 'pool', 'Splash Pool', {});
}

// Everything at the Splash Pool, put(x, y, z, block) from the site's corner. (Also how a saved
// world's pool is mended: see upgradeTo63 in game.js.)
export function layPool(put) {
  const { W, D } = POOL;
  // A sandy beach all round, with the pool in the middle (a deep end with a diving board). (The
  // water and its edge go down first, and the sand only round them: before v1.25 the sand went
  // everywhere first, and a saved world, which only fills empty spots, got a pool full of sand.)
  const { px0, px1, pz0, pz1 } = POOL;
  for (const [x, z, b] of poolCells()) put(x, 0, z, b);
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) if (x < px0 - 1 || x > px1 + 1 || z < pz0 - 1 || z > pz1 + 1) put(x, 0, z, B.sand);
  // The diving board, at one end.
  const bz = Math.floor((pz0 + pz1) / 2);
  for (let y = 0; y < 2; y++) put(px0 - 2, y, bz, B.log);
  for (let x = px0 - 2; x <= px0 + 2; x++) put(x, 2, bz, B.planks);
  for (let y = 0; y < 2; y++) put(px0 - 3, y, bz, makeBlock(B.ladder, faceDir(-1, 0)));
  // A lifeguard tower: a chair up high, with a ladder.
  const lx = px1 + 3, lz = pz0;
  for (let y = 0; y < 3; y++) put(lx, y, lz, B.log);
  put(lx, 3, lz, makeBlock(B.chair, faceDir(-1, 0)));
  put(lx, 4, lz, B.umbrella);
  for (let y = 0; y < 3; y++) put(lx + 1, y, lz, makeBlock(B.ladder, faceDir(1, 0)));
  // Umbrellas with picnic tables, hot tubs, ducks and beach balls, and tiki torches.
  for (let x = 4; x < W - 4; x += 8) for (const z of [3, D - 4]) {
    put(x, 0, z, B.umbrella);
    put(x + 1, 0, z, makeBlock(B.picnic, 0));
  }
  for (const [x, z] of [[3, 10], [3, D - 11], [W - 4, D - 11]]) put(x, 0, z, B.hotTub);
  for (const [x, z] of [[px0 + 6, pz0 + 2], [px1 - 5, pz1 - 3], [px0 + 12, pz1 - 1]]) put(x, 1, z, B.duck);
  for (const [x, z] of [[6, 6], [W - 7, D - 7]]) put(x, 1, z, B.beachBall);
  for (const [x, z] of [[0, 0], [W - 1, 0], [0, D - 1], [W - 1, D - 1]]) put(x, 0, z, B.tiki);
}

// All five (in this order: the same in a new world and an upgraded one).
export const MEADOW_BUILDERS = [buildMaze, buildIgloos, buildSnowFort, buildOrchard, buildPool];

// Paths (since v0.96): a sidewalk from each place's way in to the nearest road or sidewalk, over
// empty land nobody owns (round anything in the way, with as few turns as it can). Two wide where
// there's room. Safe to run again: a place whose path is there already just finds it at once.
export const MEADOW_KEYS = ['maze', 'igloos', 'snowfort', 'orchard', 'pool'];
const PAVED = new Set([22, 23, 24]); // (road, road line, sidewalk)
const REACH = 180;
export function buildMeadowPaths({ get, set, canUse, places }) {
  let laid = 0;
  for (const key of MEADOW_KEYS) {
    const rect = places?.[key]?.rect;
    if (!Array.isArray(rect)) continue;
    laid += pavePath(gateOf(rect), get, set, canUse);
  }
  return laid;
}

// A sidewalk from (gate) to the nearest road or sidewalk (two wide where there's room): how many
// blocks it laid. (Nothing if there's none near, or it's joined up already.) own: the place's own
// land, if it's paved right up to the gate: that isn't a road, and the path keeps off it.
export function pavePath(gate, get, set, canUse, own = null) {
  if (own) {
    const at = get, free = canUse, mine = (x, z) => x >= own[0] && x <= own[2] && z >= own[1] && z <= own[3];
    get = (x, y, z) => (mine(x, z) ? 0 : at(x, y, z));
    canUse = (x, z) => !mine(x, z) && free(x, z);
  }
  const path = findPath(gate, get, canUse);
  let laid = 0;
  if (!path) return 0;
  for (let i = 0; i < path.length; i++) {
    const [x, z] = path[i], [nx, nz] = path[Math.min(path.length - 1, i + 1)], [px, pz] = path[Math.max(0, i - 1)];
    // (The second row: to the right of the way out.)
    const dx = Math.sign(nx - px), dz = Math.sign(nz - pz), side = [[x, z], [x - dz, z + dx]];
    for (const [sx, sz] of i === 0 ? side.slice(0, 1) : side)
      if (canUse(sx, sz) && !get(sx, 0, sz) && !get(sx, 1, sz)) {
        set(sx, 0, sz, B.sidewalk);
        laid++;
      }
  }
  return laid;
}

// The cell just outside the middle of a place's front (the side facing the middle of town, as
// makeSpot chose it).
function gateOf([x0, z0, x1, z1]) {
  const W = x1 - x0 + 1, D = z1 - z0 + 1, cx = x0 + W / 2, cz = z0 + D / 2;
  const front = Math.abs(cx) > Math.abs(cz) ? (cx > 0 ? 'w' : 'e') : cz > 0 ? 'n' : 's';
  return { n: [x0 + Math.floor(W / 2), z0 - 1], s: [x0 + Math.floor(W / 2), z1 + 1], w: [x0 - 1, z0 + Math.floor(D / 2)], e: [x1 + 1, z0 + Math.floor(D / 2)] }[front];
}

// The way from (sx, sz) to the nearest paved cell: the cells to pave, or null (none near, or it's
// there already). Steps cost 2, turns 3 more (so it goes straight where it can): a search over
// (cell, way) with a queue of buckets (the costs are small whole numbers).
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
function findPath([sx, sz], get, canUse) {
  const N = REACH * 2 + 1, at = (x, z) => (z - sz + REACH) * N + (x - sx + REACH);
  const open = (x, z) => Math.abs(x - sx) <= REACH && Math.abs(z - sz) <= REACH && x > WORLD.min + 1 && x < WORLD.max - 1 && z > WORLD.min + 1 && z < WORLD.max - 1;
  const paved = (x, z) => PAVED.has(get(x, 0, z) & 255);
  if (!open(sx, sz) || paved(sx, sz) || !canUse(sx, sz) || get(sx, 0, sz) || get(sx, 1, sz)) return null;
  const cost = new Uint16Array(N * N * 4).fill(65535), from = new Int32Array(N * N * 4).fill(-1);
  const pass = new Int8Array(N * N); // (0: not looked at yet, 1: can walk, 2: can't, 3: paved: the end)
  const kind = (x, z) => {
    const i = at(x, z);
    if (!pass[i]) pass[i] = paved(x, z) ? 3 : canUse(x, z) && !get(x, 0, z) && !get(x, 1, z) && !get(x, 2, z) ? 1 : 2;
    return pass[i];
  };
  const buckets = [[]];
  for (let d = 0; d < 4; d++) {
    cost[at(sx, sz) * 4 + d] = 0;
    buckets[0].push(at(sx, sz) * 4 + d);
  }
  for (let c = 0; c < buckets.length; c++) {
    for (const s of buckets[c] || []) {
      if (cost[s] !== c) continue;
      const cell = s >> 2, d = s & 3, x = (cell % N) - REACH + sx, z = Math.floor(cell / N) - REACH + sz;
      for (let nd = 0; nd < 4; nd++) {
        const nx = x + DIRS[nd][0], nz = z + DIRS[nd][1];
        if (!open(nx, nz)) continue;
        const k = kind(nx, nz);
        if (k === 2) continue;
        if (k === 3) {
          // Here: back along the way it came.
          const out = [];
          for (let t = s; t >= 0; t = from[t]) out.push([((t >> 2) % N) - REACH + sx, Math.floor((t >> 2) / N) - REACH + sz]);
          return out.reverse();
        }
        const ns = at(nx, nz) * 4 + nd, nc = c + 2 + (nd === d || c === 0 ? 0 : 3);
        if (nc >= cost[ns] || nc > 2000) continue;
        cost[ns] = nc;
        from[ns] = s;
        (buckets[nc] ||= []).push(ns);
      }
    }
    buckets[c] = null;
  }
  return null;
}
