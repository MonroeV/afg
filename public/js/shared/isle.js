// Flying away on holiday (since v1.49): BuildZone International, the airport terminal the airline
// flies from (on the Outer Loop), and Paradise Island, where it flies to. Both have the same
// terminal, built here: check-in, passport control, security, the gate, and arrivals. (How the
// flights work: airline.js. What everyone's game draws, like the airliner: airlineui.js.)
//
// The island starts out empty but for its airport: the city builders do the rest (citycrew.js).
// It's laid out in lots with roads between them.
import { ISLE, WORLD, offMap, blockKey, makeBlock, stack, SIGN, DOOR_TOP } from './blocks.js';
import { makeSite } from './worldgen.js';
import { findBigSite } from './airport.js';

const B = {
  black: 17, white: 12, concrete: 13, metal: 11, clear: 112, road: 22, line: 23, lineX: 55, sidewalk: 24, floor: 25, carpet: 35, door: 21, desk: 73, computer: 75,
  chair: 60, plant: 67, light: 41, lantern: 45, gardenLight: 47, streetLamp: 46, green: 52, blue: 51, gate: 148, flowers: 27, leaves: 8, log: 7, planks: 6, hay: 99,
};
const faceDir = (dx, dz) => (dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3);

// ---------- The terminal ----------
// Its own space: u along the road (0 to L - 1), v away from it. The building's at v 7 to 31, with
// a glass wall across it (v 19) that only the security arch goes through; the airliner stands
// behind, side on, with the jet bridge at its front door.
export const TERMINAL = { L: 58, D: 68 };
const { L, D } = TERMINAL;
export const BARRIER = 19, ARCH = [28, 29], GATE = [38, 29], PLANE = [24, 50];
export const HALL = [2, 7, 55, 31]; // (the building: u0, v0, u1, v1)
// Where everyone who works there stands, and which way you go round.
const STAFF = { checkin: [11, 14], passport: [22, 14], security: [31, 17], gate: [42, 28], arrive: [45, 14] };
const ARRIVE = [48.5, 17]; // (where you come out of the airliner)

// (The two of them: the one in town, and the island's.)
const AWAY = { prefix: 'air', key: 'intlair', owner: 'BuildZone International', title: '🛫 BUILDZONE INTERNATIONAL 🌍', to: '🏝️ Paradise Island' };
const HERE = { prefix: 'isle', key: 'isleair', owner: 'Paradise Island Airport', title: '🏝️ WELCOME TO PARADISE ISLAND 🌺', to: '🏠 BuildZone' };

export function buildIntlTerminal({ get, set, canUse, near }) {
  let site = findBigSite({ L, D, tall: 14, near, get, canUse });
  if (!site) {
    // (No room along the Outer Loop: anywhere there's room, then.)
    const free = (x0, z0) => {
      for (let x = x0 - 1; x <= x0 + L; x += 1) for (let z = z0 - 1; z <= z0 + D; z += 1) {
        if (x < WORLD.min + 2 || z < WORLD.min + 2 || x > WORLD.max - 2 || z > WORLD.max - 2 || !canUse(x, z)) return false;
        for (let y = 0; y < 8; y++) if (get(x, y, z)) return false;
      }
      return true;
    };
    let best = null, bestD = Infinity;
    for (let x = WORLD.min + 4; x < WORLD.max - L; x += 8) for (let z = WORLD.min + 4; z < WORLD.max - D; z += 8) {
      const d = Math.hypot(x - near[0], z - near[1]);
      if (d < bestD && free(x, z)) [best, bestD] = [[x, z], d];
    }
    if (best) site = makeSite({ axis: 'x', c: best[1] - 4 }, 1, best[0]);
  }
  return site && terminalAt(site, set, AWAY);
}

function terminalAt(site, set, { prefix, key, owner, title, to }) {
  const put = (u, y, v, b) => {
    const [x, z] = site.at(u, v);
    set(x, y, z, b);
  };
  const [fx, fz] = site.dirV, [ux, uz] = site.dirU, axisX = site.road.axis === 'x';
  const front = faceDir(-fx, -fz), back = faceDir(fx, fz);
  const along = axisX ? B.lineX : B.line, across = axisX ? B.line : B.lineX;
  const signs = [];
  const sign = (u, y, v, facing, text) => {
    put(u, y, v, makeBlock(SIGN, facing));
    const [x, z] = site.at(u, v);
    signs.push([x, y, z, text]);
  };
  const door = (u, v) => {
    put(u, 0, v, makeBlock(B.door, axisX ? 0 : 1));
    put(u, 1, v, makeBlock(B.door, (axisX ? 0 : 1) | DOOR_TOP));
    put(u, 2, v, B.clear);
  };

  // Out front: a drop-off road, sidewalk, lamps and flowers.
  for (let u = 2; u <= 55; u++) for (let v = 0; v <= 6; v++) put(u, 0, v, v >= 1 && v <= 3 ? B.road : B.sidewalk);
  for (const u of [6, 18, 36, 52]) put(u, 0, 5, stack(B.lantern, B.sidewalk));
  for (const u of [10, 14, 22, 24, 33, 40, 44]) put(u, 0, 6, stack(B.plant, B.sidewalk));

  // The building: glass front and back, a flat roof, bright inside.
  const [u0, v0, u1, v1] = HALL, H = 7;
  for (let u = u0; u <= u1; u++) for (let v = v0; v <= v1; v++) {
    const edge = u === u0 || u === u1 || v === v0 || v === v1;
    put(u, H, v, edge ? B.blue : B.white);
    if (!edge) put(u, 0, v, B.floor);
    else for (let y = 0; y < H; y++) put(u, y, v, (v === v0 || v === v1) && y >= 1 && y <= 5 && u % 6 !== 1 && u > u0 && u < u1 ? B.clear : B.white);
  }
  for (const u of [28, 29, 48, 49]) door(u, v0);
  for (let u = 6; u <= 52; u += 8) for (const v of [11, 16, 23, 28]) put(u, H - 1, v, B.light);

  // The red carpet shows the way: in, to check-in, passports, the arch, and on to the gate.
  const carpet = (a0, b0, a1, b1) => {
    for (let u = a0; u <= a1; u++) for (let v = b0; v <= b1; v++) put(u, 0, v, B.carpet);
  };
  carpet(9, 11, 29, 11);
  carpet(28, 8, 29, 26);
  carpet(28, 26, 39, 27);

  // Check-in, passport control and arrivals: desks with computers.
  for (const [a, b, v] of [[8, 14, 13], [20, 24, 13], [43, 47, 13]]) for (let u = a; u <= b; u++) {
    put(u, 0, v, stack(makeBlock(B.desk, back), B.floor));
    if (u % 3 === 0) put(u, 1, v, makeBlock(B.computer, back));
  }
  // Security: a glass wall right across, an arch to walk through (you can't get by without one),
  // and the machine your bag goes in.
  for (let u = u0 + 1; u < u1; u++) for (let y = 0; y < 5; y++) if (!ARCH.includes(u)) put(u, y, BARRIER, B.clear);
  for (const u of [ARCH[0] - 1, ARCH[1] + 1]) for (let y = 0; y < 3; y++) put(u, y, BARRIER, B.metal);
  for (let u = ARCH[0] - 1; u <= ARCH[1] + 1; u++) {
    put(u, 3, BARRIER, B.green);
    put(u, 4, BARRIER, B.clear);
  }
  for (let v = 16; v <= 22; v++) for (let u = 33; u <= 34; u++) {
    put(u, 0, v, B.black);
    if (v >= 18 && v <= 20) put(u, 1, v, B.metal);
  }
  // The gate: seats looking out at the airliner, and the gate itself by the jet bridge.
  for (const v of [23, 25]) for (const u of [6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19]) put(u, 0, v, stack(makeBlock(B.chair, back), B.floor));
  for (const u of [4, 21, 53]) put(u, 0, 29, stack(B.plant, B.floor));
  put(GATE[0], 0, GATE[1], makeBlock(B.gate, front));
  // Signs over it all.
  sign(28, 4, v0 - 1, front, title);
  sign(11, 2, 18, front, '1 🎫 Check-in');
  sign(22, 2, 18, front, '2 🛂 Passports');
  sign(26, 2, 18, front, '3 🎒 Security');
  sign(37, 3, v1 - 1, front, `4 🚪 ✈️ ${to}`);
  sign(45, 2, 18, front, '🛬 Arrivals');
  sign(48, 3, v0 + 1, back, '👋 Way out');

  // Behind: the jet bridge, and the apron the airliner stands on.
  for (let u = 2; u <= 55; u++) for (let v = v1 + 1; v < D - 1; v++) put(u, 0, v, v === PLANE[1] ? along : u === 24 && v > 58 ? across : B.road);
  for (let v = v1 + 1; v <= 46; v++) for (let u = 39; u <= 41; u++) {
    put(u, 1, v, B.concrete);
    put(u, 4, v, B.white);
    if (u !== 40) for (let y = 2; y < 4; y++) put(u, y, v, B.clear);
  }
  for (const v of [35, 45]) for (const u of [39, 41]) put(u, 0, v, B.metal);
  for (let u = 4; u <= 54; u += 10) put(u, 0, D - 2, stack(B.gardenLight, B.sidewalk));

  const at = ([u, v]) => site.pos(u + 0.5, v + 0.5);
  const [x0, z0] = site.at(0, 0), [x1, z1] = site.at(L - 1, D - 1);
  const rect = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
  const [gx, gz] = at([29, 10]), out = Math.atan2(fx, fz), places = {};
  const spots = {};
  for (const [job, spot] of Object.entries(STAFF)) {
    const [x, z] = at(spot);
    spots[job] = [x, z];
    places[`${prefix}_${job}`] = { x, y: 0, z, face: out, area: [Math.floor(x), Math.floor(z), Math.floor(x), Math.floor(z)] };
  }
  const [ax, az] = site.pos(...ARRIVE);
  places[prefix === 'air' ? 'intlair' : 'isle_air'] = {
    x: gx, y: 0, z: gz, rect, origin: site.pos(0, 0), along: [ux, uz], away: [fx, fz], spots,
    gate: at(GATE), arrive: [ax, 0.05, az, out],
  };
  return { signs, places, area: [rect[0] - 1, rect[1] - 1, rect[2] + 1, rect[3] + 1], claim: { owner, key, x0: rect[0], z0: rect[1], x1: rect[2], z1: rect[3], createdAt: 0, permanent: true } };
}

// What belongs where in a terminal that's already there (place: its entry in the world's places).
// It's built in layers (walls, then the doors in them; the floor, then the carpet and desks on it):
// first is the bottom layer of each spot and last what should be there. Two maps, "x,y,z" -> block.
export function terminalLayers(place, isle) {
  const first = new Map(), last = new Map(), { origin, along, away } = place;
  const pos = (u, v) => [origin[0] + along[0] * u + away[0] * v, origin[1] + along[1] * u + away[1] * v];
  const site = { road: { axis: along[0] ? 'x' : 'z' }, dirU: along, dirV: away, pos, at: (u, v) => pos(u + 0.5, v + 0.5).map(Math.floor) };
  terminalAt(site, (x, y, z, b) => {
    const k = blockKey(x, y, z);
    if (!first.has(k)) first.set(k, b);
    last.set(k, b);
  }, isle ? HERE : AWAY);
  return { first, last };
}

// Where (x, z) is in a terminal's own space: [u, v].
export function terminalUV(p, x, z) {
  const dx = x - p.origin[0], dz = z - p.origin[1];
  return [dx * p.along[0] + dz * p.along[1], dx * p.away[0] + dz * p.away[1]];
}

// ---------- Paradise Market (since v1.52) ----------
// Three little beach huts along the road by the airport, each a store of the island's own (see
// STORES in blocks.js): a thatched roof, an open front, the counter, and somebody behind it.
// They're the town's (nobody can build there). places: shop_tiki, shop_coconut, shop_cityhall.
const HUT = { w: 11, d: 9 };
const HUTS = [
  ['tiki', '🗿 TIKI TREASURES', 32, [[154, 0], [157, 0], [155, 0], [158, 0]]],
  ['coconut', '🥥 THE COCONUT HUT', 30, [[135, 0], [98, 0], [135, 0], [48, 0]]],
  ['cityhall', "🏗️ CITY BUILDERS' OFFICE", 16, [[78, 0], [101, 0], [75, 0], [76, 0]]],
];
export function buildMarket({ get, set, canUse }) {
  const made = { signs: [], places: {}, claims: [] }, z0 = TERMINAL_ROAD + 5, half = L / 2;
  const free = x0 => {
    for (let x = x0 - 1; x <= x0 + HUT.w; x++) for (let z = z0 - 1; z <= z0 + HUT.d; z++) {
      if (offMap(x, z) || !canUse(x, z)) return false;
      for (let y = 0; y < 8; y++) if (get(x, y, z)) return false;
    }
    return true;
  };
  // (Beside the airport, on either side, as near as there's room.)
  const spots = [];
  for (let k = 0; k < 46; k++) spots.push(Math.ceil(ISLE.cx + half + 4 + k * 2), Math.floor(ISLE.cx - half - 4 - HUT.w - k * 2));
  for (const [store, title, trim, goods] of HUTS) {
    const x0 = spots.find(x => !made.claims.some(c => x <= c.x1 + 3 && x + HUT.w >= c.x0 - 2) && free(x));
    if (x0 === undefined) continue;
    const plan = new Map(), put = (u, y, v, b) => plan.set(`${u},${y},${v}`, b), { w, d } = HUT;
    for (let u = 0; u < w; u++) for (let v = 0; v < d; v++) put(u, 0, v, B.floor);
    // Posts, a back wall, half walls at the sides, and the thatch (three steps up).
    for (const u of [0, w - 1]) {
      for (const v of [0, d - 1]) for (let y = 0; y < 4; y++) put(u, y, v, B.log);
      for (let v = 1; v < d - 1; v++) put(u, 0, v, B.planks);
    }
    for (let u = 1; u < w - 1; u++) for (let y = 0; y < 4; y++) put(u, y, d - 1, y === 2 && u % 3 !== 2 ? trim : B.planks);
    for (let i = 0; i < 3; i++) for (let u = i; u < w - i; u++) for (let v = i; v < d - i; v++) if (i === 2 || u < i + 2 || u > w - 3 - i || v < i + 2 || v > d - 3 - i) put(u, 4 + i, v, B.hay);
    for (let u = 0; u < w; u++) put(u, 4, 0, trim);
    // The counter, what they sell along the back, lights, and torches out front.
    for (let u = 2; u < w - 2; u++) put(u, 0, 4, u === 2 || u === w - 3 ? B.log : B.planks);
    put(w - 4, 1, 4, makeBlock(86, 2));
    goods.forEach(([b], i) => put(1 + i * 2 + (i > 1 ? 2 : 0), 0, d - 2, stack(makeBlock(b, 2), B.floor)));
    for (const u of [3, w - 4]) put(u, 3, 2, B.light);
    for (const u of [2, w - 3]) put(u, 3, 6, B.light);
    for (const u of [0, w - 1]) put(u, 0, 0, B.log);
    const mid = (w - 1) / 2;
    put(mid, 3, 0, trim);
    for (const [k, b] of plan) {
      const [u, y, v] = k.split(',').map(Number);
      set(x0 + u, y, z0 + v, b);
    }
    set(x0 + mid, 3, z0 - 1, makeBlock(SIGN, 2));
    made.signs.push([x0 + mid, 3, z0 - 1, title]);
    for (const u of [1, w - 2]) set(x0 + u, 0, z0 - 1, 48);
    const x = x0 + mid + 0.5, z = z0 + 5.5;
    made.places[`shop_${store}`] = { x, y: 0, z, face: Math.PI, area: [x0 + mid - 1, z0 + 5, x0 + mid + 1, z0 + 5] };
    made.claims.push({ owner: 'Paradise Market', key: `isle_${store}`, x0, z0: z0 - 1, x1: x0 + w - 1, z1: z0 + d - 1, createdAt: 0, permanent: true });
  }
  return made;
}

// ---------- The island ----------
// Lots 36 blocks across, with a road 7 wide between each. (i, j) from the north west.
export const LOT = 36, PITCH = 43, COLS = 6, ROWS = 4;
export const CITY = { x: ISLE.cx - 129, z: ISLE.cz - 122 };
const TERMINAL_ROAD = CITY.z + ROWS * PITCH - 4; // (the middle of the road past the last row)

export const lotRect = (i, j) => [CITY.x + i * PITCH, CITY.z + j * PITCH, CITY.x + i * PITCH + LOT - 1, CITY.z + j * PITCH + LOT - 1];

// Which lot is (x, z) in: its number, or -1 (a road, the airport, the beach).
export function lotAt(x, z) {
  const u = x - CITY.x, v = z - CITY.z, i = Math.floor(u / PITCH), j = Math.floor(v / PITCH);
  if (i < 0 || j < 0 || i >= COLS || j >= ROWS || u - i * PITCH >= LOT || v - j * PITCH >= LOT) return -1;
  return j * COLS + i;
}

// What the road is at (x, z), or 0 for none there. (No road round the outside, but for the one
// along the front of the airport.)
export function roadAt(x, z) {
  const u = x - CITY.x, v = z - CITY.z;
  if (u < 0 || v < 0 || u >= COLS * PITCH - (PITCH - LOT) || v >= ROWS * PITCH) return 0;
  const a = (u % PITCH) - LOT, b = (v % PITCH) - LOT; // (across the road going north, and the one going east: 0 to 6)
  if (a < 0 && b < 0) return 0;
  if (a >= 0 && b >= 0) return (a === 0 || a === 6) && (b === 0 || b === 6) ? B.sidewalk : B.road;
  const o = a >= 0 ? a : b, k = a >= 0 ? v : u;
  if (o === 0 || o === 6) return k % PITCH === 17 && o === 0 ? stack(B.lantern, B.sidewalk) : B.sidewalk;
  return o === 3 && k % 4 < 2 ? (a >= 0 ? B.line : B.lineX) : B.road;
}

// The island as it starts: its airport, the runway, palm trees along the beach, and a few things
// to ride round town on.
export function buildIsle({ set }) {
  const put = (x, y, z, b) => !offMap(x, z) && set(x, y, z, b);
  const site = makeSite({ axis: 'x', c: TERMINAL_ROAD }, 1, ISLE.cx - L / 2);
  const t = terminalAt(site, put, HERE);
  const z0 = t.claim.z1 + 5;
  for (let x = ISLE.cx - 75; x <= ISLE.cx + 75; x++) for (let z = z0; z < z0 + 9; z++) {
    const end = Math.abs(x - ISLE.cx) > 68, mid = z === z0 + 4;
    put(x, 0, z, (mid && !end && ((x % 6) + 6) % 6 < 3) || (end && !mid && (z - z0) % 2) ? B.lineX : B.road);
  }
  // Palms: a tall thin trunk and a star of leaves, all round the shore.
  for (let n = 0; n < 44; n++) {
    const a = (n / 44) * Math.PI * 2 + Math.sin(n * 7) * 0.04;
    let r = 215;
    const spot = () => [Math.floor(ISLE.cx + Math.cos(a) * r), Math.floor(ISLE.cz + Math.sin(a) * r)];
    while (r > 100 && offMap(...spot())) r--;
    r -= 5;
    const [x, z] = spot(), h = 5 + (n % 3);
    if (lotAt(x, z) >= 0 || roadAt(x, z) || (z >= z0 - 3 && Math.abs(x - ISLE.cx) < 80)) continue;
    for (let y = 0; y < h; y++) put(x, y, z, B.log);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      put(x + dx, h, z + dz, B.leaves);
      put(x + dx * 2, h, z + dz * 2, B.leaves);
      put(x + dx * 3, h - 1, z + dz * 3, B.leaves);
    }
    put(x, h, z, B.leaves);
  }
  const cars = [['bmx', '#ff7043'], ['bmx', '#26c6da'], ['bmx', '#ab47bc'], ['car', '#ffca28'], ['car', '#ec407a'], ['sports', '#00bcd4']].map(([kind, color], i) => {
    const [x, z] = site.pos(5 + i * 9, 2.5);
    return { kind, color, x, y: 0, z, h: -Math.PI / 2 };
  });
  return { ...t, cars };
}
