// Where a gas truck parks at its gas station (since v1.83): a drive-through bay beside the station,
// with a white line down each side of the spot, two big storage tanks behind it, and the filler pipe the
// truck's hose goes on. gastrucks.js does the driving.
//
// It goes on empty land next door, at whichever end of the station there's room. With no room at
// either end (somebody lives there), nothing's built: the truck uses the lane behind the pumps.
import { WORLD, SIGN, makeBlock } from './blocks.js';
import { STATION } from './fuel.js';

const B = { road: 22, sidewalk: 24, line: 56, lineTurned: 57, white: 12, red: 14, metal: 11, gardenLight: 47 };
const faceDir = (dx, dz) => (dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3);
const LONG = 13, DEEP = 11, CLEAR = 7; // (how long a bay is, how far back, and how high the air over it has to be clear)
const LANE = 4; // (how far back from the road the truck parks: the middle of it)
const PIPE = 8; // (and the filler pipe)

// Which way a station lies: at(u, v) is a block, pos(u, v) an exact spot; u along the road, v away
// from it (as in makeSite in worldgen.js, but from a station that's already there).
function stationFrame({ x0, z0, x1, z1 }, place) {
  const alongX = x1 - x0 > z1 - z0;
  const from = alongX ? z0 : x0, to = alongX ? z1 : x1, p = Math.floor(alongX ? place.z : place.x);
  const side = p - from <= to - p ? 1 : -1; // (the pumps are nearer the road than the back)
  const turn = (u, v) => (alongX ? [u, v] : [v, u]), start = alongX ? x0 : z0;
  return {
    alongX,
    at: (u, v) => turn(start + u, side > 0 ? from + v : to - v),
    pos: (u, v) => turn(start + u, side > 0 ? from + v : to + 1 - v),
    back: turn(0, side), // (away from the road)
  };
}

// The spot, how you drive in and out of it, and where the hose goes. Driving from `a` to `b`
// along the road (u), `v` back from it.
function bayAt(frame, a, mid, b, v, fill) {
  const [inX, inZ] = frame.pos(a, v), [x, z] = frame.pos(mid, v), [outX, outZ] = frame.pos(b, v);
  return { in: [inX, inZ], x, z, out: [outX, outZ], h: Math.atan2(inX - outX, inZ - outZ), fill };
}

// The lane behind the pumps: always there.
export function laneBay(claim, place) {
  const f = stationFrame(claim, place), [x, z] = f.pos(7.5, 11.1);
  return bayAt(f, 12, 7, 2, 10, [x, 0.3, z]);
}

// Builds a station's bay. station: { claim, place }. Returns { bay, claim (null: nothing was built), signs }.
export function buildGasBay({ get, set, canUse, station: { claim, place } }) {
  const f = stationFrame(claim, place);
  for (const end of [1, -1]) {
    // (i: blocks out from the end of the station.)
    const u = i => (end > 0 ? STATION.L + i : -1 - i), edge = i => (end > 0 ? STATION.L + i : -i);
    if (!roomFor(f, u, get, canUse)) continue;
    const put = (i, y, v, b) => {
      const [x, z] = f.at(u(i), v);
      set(x, y, z, b);
    };
    const line = f.alongX ? B.lineTurned : B.line, toRoad = faceDir(-f.back[0], -f.back[1]);
    for (let i = 0; i < LONG; i++) for (let v = 0; v < DEEP; v++) {
      put(i, 0, v, v >= PIPE ? B.sidewalk : (v === LANE - 2 || v === LANE + 1) && i > 1 && i < LONG - 2 ? line : B.road);
    }
    // The two tanks, lying down: white with a red band round each end.
    for (const from of [1, 7]) for (let i = from; i < from + 5; i++) for (let y = 0; y < 2; y++) put(i, y, DEEP - 1, i === from || i === from + 4 ? B.red : B.white);
    // The filler pipe, out in front of them, and the signs either side of it.
    put(6, 0, PIPE, B.metal);
    put(6, 1, PIPE, B.red);
    const signs = [];
    for (const i of [3, 9]) {
      const [x, z] = f.at(u(i), DEEP - 2);
      set(x, 1, z, makeBlock(SIGN, toRoad));
      signs.push([x, 1, z, '⛽ Gas truck parking. Please keep it clear!']);
    }
    for (const i of [0, LONG - 1]) {
      put(i, 0, DEEP - 1, B.white);
      put(i, 1, DEEP - 1, B.gardenLight);
    }
    const [ax, az] = f.at(u(0), 0), [bx, bz] = f.at(u(LONG - 1), DEEP - 1);
    // (The hose goes on the front of the pipe.)
    const [px, pz] = f.pos(edge(6) + end / 2, PIPE - 0.05);
    return {
      bay: bayAt(f, edge(LONG - 1), edge(6), edge(0), LANE, [px, 0.6, pz]),
      claim: { owner: 'Gas Station', key: claim.key.replace('station', 'bay'), x0: Math.min(ax, bx), z0: Math.min(az, bz), x1: Math.max(ax, bx), z1: Math.max(az, bz), createdAt: 0, permanent: true },
      signs,
    };
  }
  return { bay: laneBay(claim, place), claim: null, signs: [] };
}

function roomFor(f, u, get, canUse) {
  for (let i = 0; i < LONG; i++) for (let v = 0; v < DEEP; v++) {
    const [x, z] = f.at(u(i), v);
    if (x < WORLD.min + 2 || x > WORLD.max - 2 || z < WORLD.min + 2 || z > WORLD.max - 2 || !canUse(x, z)) return false;
    for (let y = 0; y < CLEAR; y++) if (get(x, y, z)) return false;
  }
  return true;
}
