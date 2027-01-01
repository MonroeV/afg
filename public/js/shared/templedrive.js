// The way to the Salt Lake Temple by car (since v1.65): a road from the nearest one, another from the side
// (since v1.67), and a parking lot laid out like the Washington D.C. Temple's (from its plan on
// OpenStreetMap, and photographs from the air): an oval with a drive all round it, split down the middle
// by a garden with a walk on each side, straight at the temple's front door; a round fountain at the
// temple's end of that; rows of spaces either side, the first two aisles joined at the garden and the last
// one right across it; a three-cornered island where the road comes in; and woods all round.
//
// It goes in front of the temple's steps. Here u goes out from the foot of them (0 is the first spot off
// the temple's land) and v across (0 is the middle of the steps). It only ever fills empty spots: a wild
// tree that's there already stays, in the garden, an island, or a parking space that's left as grass.
import { WORLD, SIGN, SNOW_LINE, makeBlock, blockId, itemOf } from './blocks.js';

const B = { log: 7, leaves: 8, marble: 12, black: 17, road: 22, line: 23, sidewalk: 24, flowers: 27, water: 36, pine: 89, streetLamp: 46, gardenLight: 47, lineX: 55, parkingLine: 56, parkingLineX: 57, lantern: 45 };
const WILD = new Set([7, 8, 10, 27, 87, 89]); // (trees, sand, flowers and snow)
const ROADS = new Set([22, 23, 55]), DRIVEN = new Set([22, 23, 55, 56, 57]), PAVED = new Set([...ROADS, 24]);

const WEST = 4, EAST = 70, ACROSS = 46, RING = 5; // (the oval: from u to u, and how far out in v; how wide the drive round it is)
const MID = (WEST + EAST) / 2, ALONG = (EAST - WEST) / 2;
const AISLES = [23, 38, 53], DEEP = 5, WIDE = 3; // (where each aisle starts, five wide; a space is five by three)
const FOUNTAIN = 17; // (the middle of it)
const ISLAND = [EAST + 1, EAST + 8], ROAD_FROM = EAST + 9; // (where the road in splits in two; where it's one road)
const FARTHEST = 150, ASIDE = 30; // (how far off a road can be, and how far the way to it can bend aside)
export const RECT = [0, -ACROSS - 2, EAST + 2, ACROSS + 2]; // (the lot's own land)
const MOST_BUILT = 12; // (spots somebody's built on that it'll go round; any more, and it isn't built there)

// Inside the oval, m blocks in from its edge (or out, if it's less than nothing).
const inside = (u, v, m) => ((u - MID) / (ALONG + 0.5 - m)) ** 2 + (v / (ACROSS + 0.5 - m)) ** 2 <= 1;
// The same every time, but all mixed up.
const mix = (u, v) => ((Math.imul(u + 311, 73856093) ^ Math.imul(v + 177, 19349663)) >>> 4) % 1000;

// What goes on the ground at each spot: 'u,v' -> a flat block. And the parking spaces. gap: which side
// (1 or -1 in v) a second road comes in at, or 0.
function layout(free, gap) {
  const at = new Map(), spaces = [], put = (u, v, b) => at.set(`${u},${v}`, b);
  for (let u = 0; u < ROAD_FROM; u++)
    for (let v = RECT[1]; v <= RECT[3]; v++) {
      const w = Math.abs(v), near = Math.hypot(u - FOUNTAIN, v);
      // The road in: one leg each side of the island.
      const inner = ((ISLAND[1] - u) * 5) / 8, outer = 2.5 + ((ISLAND[1] + 1 - u) * 7) / 8;
      if (inside(u, v, 0)) {
        if (!inside(u, v, RING)) put(u, v, u < MID && w <= 4 ? B.parkingLine : B.road); // (the drive round, and a crossing to the steps)
        else if (near <= 7.3) put(u, v, B.sidewalk);
        else if (u >= AISLES[2] && u < AISLES[2] + DEEP) put(u, v, w === 3 || w === 4 ? B.parkingLine : B.road); // (the aisle right across)
        else if (w >= 6 && AISLES.some(a => u >= a && u < a + DEEP)) put(u, v, B.road);
        else if (w >= 6 && w <= 10 && u >= AISLES[0] && u < AISLES[1] + DEEP) put(u, v, B.road); // (the first two joined up)
        else if (u > FOUNTAIN && (w === 3 || w === 4)) put(u, v, B.sidewalk); // (the walks)
      } else if (v * gap > 0 && Math.abs(u - MID) <= 2) put(u, v, B.road);
      else if (u >= ISLAND[0] - 2 && w >= inner && w <= outer) put(u, v, B.road);
      else if ((inside(u, v, -1.6) && u < ISLAND[0]) || (u >= ISLAND[0] - 2 && w > outer && w <= outer + 1.4)) put(u, v, B.sidewalk);
      else if (u < 20 && w <= 12) put(u, v, B.sidewalk); // (in front of the steps)
    }
  // The spaces: nose in, on both sides of each aisle. One with something standing in it is left as grass.
  for (const [i, aisle] of AISLES.entries())
    for (const nose of [-1, 1])
      for (const side of [-1, 1]) {
        const u0 = nose < 0 ? aisle - DEEP : aisle + DEEP, from = i < 2 ? 13 : 8;
        let last = false;
        for (let w = from; w < ACROSS; w += WIDE) {
          let fits = true;
          for (let d = 0; d < DEEP; d++) for (let c = 0; c <= WIDE; c++) fits &&= inside(u0 + d, side * (w + c), RING + 1);
          const open = fits && Array.from({ length: DEEP * WIDE }, (_, k) => free(u0 + (k % DEEP), side * (w + Math.floor(k / DEEP)))).every(Boolean);
          for (let d = 0; d < DEEP; d++) {
            if (open || last) put(u0 + d, side * w, B.parkingLineX);
            if (open) for (let c = 1; c < WIDE; c++) put(u0 + d, side * (w + c), B.road);
          }
          if (open) spaces.push({ u: u0 + DEEP / 2, v: side > 0 ? w + 2 : -w - 1, nose });
          last = open;
        }
      }
  return { at, spaces };
}

// The way out to the nearest road that way: straight on, or bending gently aside first if there's
// something in the way (as little as it can). Returns [[along, aside]...], every half block along the
// middle of it, or null. at(along, aside): where that is; fits(x, z): could this spot be part of a road?
function wayOut(at, get, fits) {
  const step = 0.5, spot = (d, s) => at(d, s).map(Math.floor);
  for (let n = 0; n <= ASIDE * 2; n++) {
    const aside = Math.ceil(n / 2) * (n % 2 ? -1 : 1), far = Math.abs(aside), side = Math.sign(aside);
    for (const R of aside ? [14, 10, 8, 6] : [0]) {
      // (Two arcs, one each way, with a straight bit between them if it's going a long way.)
      const turn = aside ? Math.acos(Math.max(0, 1 - far / (2 * R))) : 0, arc = R * turn, gap = Math.max(0, far - 2 * R), pts = [], bend = 2 * R * Math.sin(turn);
      for (let d = 0; d < arc; d += step) pts.push([R * Math.sin(d / R), side * R * (1 - Math.cos(d / R))]);
      for (let d = 0; d < gap; d += step) pts.push([R, side * (R + d)]);
      for (let d = arc; d > 0; d -= step) pts.push([bend - R * Math.sin(d / R), aside - side * R * (1 - Math.cos(d / R))]);
      let there = false;
      for (let d = bend; d < FARTHEST && !there; d += step) {
        const [x, z] = spot(d, aside);
        pts.push([d, aside]);
        there = ROADS.has(blockId(get(x, 0, z)));
      }
      if (!there) break;
      if (pts.every(([d, s]) => wide(...at(d, s), 2.5).every(([x, z]) => fits(x, z)))) return pts;
    }
  }
  return null;
}
// The spots within r of (x, z).
function wide(x, z, r) {
  const out = [];
  for (let a = Math.floor(x - r); a <= x + r; a++) for (let b = Math.floor(z - r); b <= z + r; b++) if (Math.hypot(a + 0.5 - x, b + 0.5 - z) <= r) out.push([a, b]);
  return out;
}

// place: the temple's (see temple.js). canPave: land that's nobody's. canUse: and with no hole in it, or
// anything parked near. second: false for just the one road, as in v1.65. Returns what it made, or null
// if there's no room (or no road to join).
export function buildTempleDrive({ place, get, set, remove, canPave, canUse, second = true }) {
  const [gx, gz] = place.gate, X = u => gx + u, Z = v => gz + v;
  const free = (u, v) => !get(X(u), 0, Z(v)) && !get(X(u), 1, Z(v));
  let built = 0;
  for (let u = RECT[0]; u <= RECT[2]; u++)
    for (let v = RECT[1]; v <= RECT[3]; v++) {
      const x = X(u), z = Z(v);
      if (x < WORLD.min + 2 || x > WORLD.max - 2 || z < WORLD.min + 2 || z > WORLD.max - 2 || !canPave(x, z)) return null;
      for (let y = 0; y < 4; y++) {
        const b = get(x, y, z);
        if (b && !WILD.has(blockId(itemOf(b))) && !(y === 0 && PAVED.has(blockId(b))) && ++built > MOST_BUILT) return null;
      }
    }
  const fits = (x, z) => {
    const b = blockId(get(x, 0, z));
    return canPave(x, z) && (!b || PAVED.has(b)) && !get(x, -1, z) && !get(x, 1, z) && !get(x, 2, z);
  };
  // at(along, aside): where that is, on the road; along(x, z): how far along it a spot is.
  const east = { at: (d, s) => [X(ROAD_FROM) + d, Z(0) + 0.5 + s], along: x => x - X(ROAD_FROM), way: [1, 0] };
  const ends = [1, -1].map(k => ({ side: k, at: (d, s) => [X(MID) + 0.5 + s, Z(0) + 0.5 + k * (RECT[3] + 0.5 + d)], along: (x, z) => k * (z - Z(0)) - RECT[3] - 1, way: [0, k] }));
  east.pts = wayOut(east.at, get, fits);
  if (!east.pts) return null;
  const other = second && ends.find(r => (r.pts = wayOut(r.at, get, fits))), roads = other ? [east, other] : [east];

  const { at, spaces } = layout(free, other ? other.side : 0);
  // (Not over a hole somebody's put something in; and nothing to drive on goes under a low branch: a
  // bus would hit it.)
  const flat = (x, z, b) => !get(x, 0, z) && !get(x, -1, z) && canPave(x, z) && (b === B.sidewalk || (!get(x, 1, z) && !get(x, 2, z))) && set(x, 0, z, b);
  for (const [k, b] of at) {
    const [u, v] = k.split(',').map(Number);
    flat(X(u), Z(v), b);
  }
  // Something that stands up: only where it's clear all the way, and with nobody parked by it.
  const clear = (x, z, tall, r = 0) => {
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) for (let y = r ? 1 : 0; y < tall; y++) if (get(x + dx, y, z + dz)) return false;
    return canUse(x, z);
  };
  const lamp = (x, z) => { // (on the sidewalk: its post takes the place of that one bit of it)
    if (blockId(get(x, 0, z)) !== B.sidewalk || get(x, 1, z) || get(x, 2, z) || get(x, 3, z) || !canUse(x, z)) return;
    remove(x, 0, z);
    for (let y = 0; y < 3; y++) set(x, y, z, B.black);
    set(x, 3, z, B.streetLamp);
  };
  // (A green tree; or up in the snow, a pine. No branches low over anything to drive on.)
  const tree = (x, z) => {
    if (get(x, 0, z) || !canPave(x - 2, z - 2) || !canPave(x + 2, z + 2) || !clear(x, z, 9, 2)) return;
    const snowy = z < SNOW_LINE, h = (snowy ? 6 : 5) + (mix(x, z) % 2);
    for (let y = 0; y < h; y++) set(x, y, z, B.log);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let y = 2; y <= h + 1; y++) {
      if ((!dx && !dz && y < h) || (y <= 3 && DRIVEN.has(blockId(get(x + dx, 0, z + dz))))) continue;
      const r = Math.min(2, (h + 2 - y) * 0.5);
      if (snowy ? dx * dx + dz * dz <= r * r + 0.3 : y >= h - 2 && Math.abs(dx) + Math.abs(dz) + Math.max(0, y - h) * 2 <= 3 && mix(x + dx * 7, z + dz * 5 + y) > 70) set(x + dx, y, z + dz, snowy ? B.pine : B.leaves);
    }
  };

  // The fountain: a round pool with a rim, and a drum in the middle that it spouts from (see structures.js).
  for (let u = FOUNTAIN - 5; u <= FOUNTAIN + 5; u++)
    for (let v = -5; v <= 5; v++) {
      const r = Math.hypot(u - FOUNTAIN, v), x = X(u), z = Z(v);
      if (r > 5.3 || get(x, 1, z) || blockId(get(x, 0, z)) !== B.sidewalk || !canUse(x, z)) continue;
      remove(x, 0, z);
      set(x, 0, z, r > 4.3 || r < 1.6 ? B.marble : B.water);
      if (r < 1.1) set(x, 1, z, r ? B.marble : B.water);
    }

  // The roads in: two lanes with a line between, sidewalks, lamps, and trees on each side.
  for (const { pts, at: on, along, way } of roads) {
    const [last, aside] = pts.at(-1), start = Math.floor(pts.find(([, s]) => s === aside)[0]), end = Math.floor(last) - 2, long = end - start > 60;
    const spot = (d, s = 0) => on(d + 0.5, aside + s).map(Math.floor);
    for (let d = start + 1; d < end - 1; d++) if ((d - start) % 5 < 3) flat(...spot(d), way[0] ? B.lineX : B.line);
    for (const [r, b] of [[2.5, B.road], [3.6, B.sidewalk]])
      for (const [d, s] of pts) for (const [x, z] of wide(...on(d, s), r)) if (along(x, z) >= 0 && along(x, z) <= end + 1) flat(x, z, b);
    for (let d = start + 3, n = 0; d < end - 3; d += long ? 16 : 9, n++) lamp(...spot(d, n % 2 ? 3 : -3));
    for (let d = start; d < end - 5; d += long ? 14 : 7) for (const k of [-6, 6]) tree(...spot(d, k));
    // Where it leaves the other road: a stone post with a lantern on each side.
    for (const k of [-5, 5]) {
      const [x, z] = spot(end - 2, k);
      if (![0, 1, 2].every(y => !get(x, y, z)) || !canUse(x, z)) continue;
      for (let y = 0; y < 2; y++) set(x, y, z, B.marble);
      set(x, 2, z, B.lantern);
    }
  }

  // Lamps round the drive and down the walks, and little lights round the fountain.
  for (let n = 0; n < 18; n++) {
    const a = ((n + 0.5) / 18) * 2 * Math.PI;
    lamp(X(Math.round(MID + Math.cos(a) * (ALONG + 1.5))), Z(Math.round(Math.sin(a) * (ACROSS + 1.5))));
  }
  for (const u of [29, 43, 62]) for (const v of [-4, 4]) lamp(X(u), Z(v));
  const light = (u, v) => free(u, v) && canUse(X(u), Z(v)) && set(X(u), 0, Z(v), B.gardenLight);

  // The garden down the middle: flowers along its edges, little lights, and trees along the walks.
  for (let u = FOUNTAIN + 7; u < EAST - RING; u++) {
    if (u >= AISLES[2] - 1 && u <= AISLES[2] + DEEP) continue;
    for (let v = -2; v <= 2; v++) {
      if (!free(u, v) || !canUse(X(u), Z(v)) || !inside(u, v, RING + 1)) continue;
      if (!v && u % 6 === 3) light(u, v);
      else if (Math.abs(v) === 2 || (!v && u % 6 === 0)) set(X(u), 0, Z(v), B.flowers);
    }
    if (u % 8 === 1) for (const v of [-5, 5]) tree(X(u), Z(v));
  }
  // Islands at the ends of the rows, with a tree in each; flowers and trees wherever else is left over.
  for (const u of [33, 48, 20]) for (const v of [-11, 11]) tree(X(u), Z(v));
  for (let u = RECT[0]; u <= RECT[2]; u++)
    for (let v = RECT[1]; v <= RECT[3]; v++) {
      if (!free(u, v) || !canUse(X(u), Z(v))) continue;
      if (inside(u, v, RING + 1)) {
        if (Math.abs(v) > 10 && mix(u, v) < 45) tree(X(u), Z(v));
        else if (Math.abs(v) > 5 && mix(v, u) < 170) set(X(u), 0, Z(v), B.flowers);
      } else if (!inside(u, v, -4) && (Math.abs(v) > 15 || u < EAST - 6) && (u + 3 * Math.floor(v / 7)) % 7 === 3 && ((v % 7) + 7) % 7 === mix(u, 5) % 3) tree(X(u), Z(v)); // (the woods)
    }
  // The island where the road comes in: flowers round the sign.
  const signs = [], su = ISLAND[1] - 2;
  for (let u = ISLAND[0]; u < su; u++) for (let v = -2; v <= 2; v++) if (free(u, v) && canUse(X(u), Z(v)) && (u + v) % 2 === 0) set(X(u), 0, Z(v), B.flowers);
  if (free(su, 0) && canUse(X(su), Z(0))) {
    set(X(su), 0, Z(0), B.log);
    set(X(su), 1, Z(0), makeBlock(SIGN, 1));
    signs.push([X(su), 1, Z(0), '🏛️ Salt Lake Temple\n🅿️ ⬅️ ➡️']);
  }

  // A couple of cars, nose in, as people park. (Only two: each is as much to draw as half the lot.)
  const cars = [];
  for (const n of [9, 44]) {
    const s = spaces[n % spaces.length];
    if (!s) break;
    const x = X(0) + s.u, z = Z(0) + s.v;
    if (canUse(Math.floor(x), Math.floor(z))) cars.push({ kind: 'car', x, y: 0, z, h: Math.atan2(-s.nose, 0), landmark: true });
  }
  const rect = [X(RECT[0]), Z(RECT[1]), X(RECT[2]), Z(RECT[3])];
  return {
    claim: { owner: 'Salt Lake Temple', key: 'temple_lot', x0: rect[0], z0: rect[1], x1: rect[2], z1: rect[3], createdAt: 0, permanent: true },
    signs, cars, rect, roads: roads.map(r => ({ way: r.way, long: Math.round(r.pts.at(-1)[0]), aside: r.pts.at(-1)[1] })), spaces: spaces.length,
  };
}
