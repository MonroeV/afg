// Misty Mountain (since v1.1): a big round mountain out in the open land, with a snowy top you
// can climb to (its slopes go up a block at a time), a waterfall pouring down a cliff on the side
// facing town into a pool you can swim in, and a wooden boardwalk across the pool to the
// waterfall. Walk right through the falling water (Waterfall blocks aren't solid) and there's a
// cave behind it: a tunnel into a lantern-lit room with glowing crystals, gold, a ✨ secret spot,
// and a sign with a riddle (the first clue to the teeny-weeny secret code).
//
// Built on empty land nobody owns, like the meadow places (findOpenSite), with its own land so
// nobody digs it away. A new world and a saved one get the same mountain (game.js upgradeTo57).
import { SIGN, SNOW_LINE, makeBlock } from './blocks.js';
import { findOpenSite } from './meadows.js';

const B = { grass: 1, dirt: 2, stone: 3, cobble: 4, log: 7, sidewalk: 24, floor: 25, water: 36, gold: 38, lantern: 45, neonBlue: 51, diamond: 82, snow: 87, pine: 89, waterfall: 152 };
const R = 32, H = 24; // its radius and height
const VC = 9; // the cliff: the waterfall falls just in front of it, this far out from the middle
const faceDir = (dx, dz) => (dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3);

export const CAVE_RIDDLE = "🐜 Shh! Want to be teeny? The library keeps the secret: read the book about the tiny ant.";

// Gentle bumps, the same every time.
const bumps = (u, v) => Math.sin(u * 0.31 + 1.3) * Math.cos(v * 0.27 - 0.7) * 0.6 + Math.sin((u + v) * 0.17) * 0.4;

export function buildMountain({ get, set, canUse, near = [-60, -400] }) {
  const size = 2 * R + 1;
  const at = findOpenSite({ W: size, D: size, near, get, canUse, margin: 4, tall: 8, reach: 100 });
  if (!at) return null;
  const [x0, z0] = at, cx = x0 + R, cz = z0 + R;
  // Which way is town: the front (the waterfall side) faces it. u runs across the front, v out
  // of it (toward town).
  const [fx, fz] = Math.abs(cx) > Math.abs(cz) ? [-Math.sign(cx), 0] : [0, -Math.sign(cz)];
  const [rx, rz] = [-fz, fx];
  const snowy = cz < SNOW_LINE; // (up in the snowy north: snow all over)
  const W = (u, v) => [cx + u * rx + v * fx, cz + u * rz + v * fz];
  const put = (u, y, v, b) => {
    const [x, z] = W(u, v);
    set(x, y, z, b);
  };
  const facing = (du, dv) => faceDir(du * rx + dv * fx, du * rz + dv * fz);

  // The cave (air): a tunnel straight in behind the waterfall, then a room.
  const tunnel = (u, v) => Math.abs(u) <= 1 && v <= VC - 1 && v >= VC - 9;
  const room = (u, v) => Math.abs(u) <= 6 && v <= VC - 10 && v >= VC - 20;
  const caveTop = (u, v) => (tunnel(u, v) ? 2 : room(u, v) ? (Math.abs(u) <= 4 ? 4 : 3) : -1);
  // The notch in front of the cliff (flat, for the pool).
  const notch = (u, v) => v >= VC && Math.abs(u) <= 7;
  const height = (u, v) => {
    const d = Math.hypot(u, v);
    if (d >= R || notch(u, v)) return 0;
    return Math.max(0, Math.round(H * (1 - d / R) + bumps(u, v) * Math.min(1, d / 6)));
  };

  for (let u = -R; u <= R; u++)
    for (let v = -R; v <= R; v++) {
      const h = height(u, v), top = caveTop(u, v);
      for (let y = 0; y < h; y++) {
        if (y <= top) continue;
        const surface = y === h - 1;
        put(u, y, v, surface ? (h >= 20 || snowy ? B.snow : h > 8 ? B.stone : B.grass) : y > h - 3 && h <= 8 ? B.dirt : B.stone);
      }
      if (top >= 0) put(u, 0, v, B.sidewalk); // (a stony floor in the cave)
    }

  // The waterfall: a sheet of falling water in front of the cliff, from its top to the ground.
  let fallTop = 0;
  for (let u = -2; u <= 2; u++) {
    const h = height(u, VC - 1);
    fallTop = Math.max(fallTop, h);
    for (let y = 0; y < h; y++) put(u, y, VC, B.waterfall);
    // The stream that feeds it, along the top.
    for (let v = VC - 1; v >= VC - 7; v--) if (Math.abs(u) <= 1) put(u, height(u, v), v, B.water);
  }
  // The pool below (deep: swim in it), with a boardwalk across it to the waterfall.
  for (let u = -6; u <= 6; u++)
    for (let v = VC + 1; v <= VC + 8; v++) put(u, 0, v, Math.abs(u) <= 1 ? B.floor : B.water);
  for (const u of [-2, 2]) put(u, 0, VC + 9, B.lantern);
  // A path out to the edge of its land (and paths.js joins it up to the nearest road).
  for (let v = VC + 9; v <= R; v++) for (const u of [0, 1]) put(u, 0, v, B.sidewalk);

  // Inside the cave: lanterns, glowing crystals, gold and diamonds in the walls.
  for (const [u, v] of [[-1, VC - 1], [1, VC - 1]]) put(u, 2, v, B.lantern);
  for (const [u, v] of [[-5, VC - 11], [5, VC - 11], [-5, VC - 19], [5, VC - 19]]) put(u, 0, v, B.lantern);
  for (const [u, y, v] of [[-7, 1, VC - 13], [-7, 2, VC - 16], [7, 1, VC - 14], [7, 2, VC - 17], [-3, 5, VC - 15], [3, 5, VC - 13]]) put(u, y, v, B.neonBlue);
  for (const [u, y, v] of [[-7, 0, VC - 18], [7, 0, VC - 12], [0, 5, VC - 18]]) put(u, y, v, B.gold);
  for (const [u, y, v] of [[-2, 0, VC - 21], [2, 0, VC - 21], [6, 2, VC - 20]]) put(u, y, v, B.diamond);

  // Signs: the name by the boardwalk, and the riddle on the cave's back wall.
  const signs = [];
  const sign = (u, y, v, du, dv, text) => {
    put(u, y, v, makeBlock(SIGN, facing(du, dv)));
    const [x, z] = W(u, v);
    signs.push([x, y, z, text]);
  };
  put(3, 0, VC + 10, B.log);
  sign(3, 1, VC + 10, 0, 1, '⛰️💧 MISTY MOUNTAIN · Climb to the top! What\'s behind the waterfall? 🤔');
  sign(0, 2, VC - 20, 0, 1, CAVE_RIDDLE);

  const [px, pz] = W(0, 0), [kx, kz] = W(0, VC - 15), [gx, gz] = W(0, R + 1);
  return {
    key: 'mountain',
    claim: { owner: 'Misty Mountain', key: 'mountain', x0, z0, x1: x0 + size - 1, z1: z0 + size - 1, createdAt: 0, permanent: true },
    signs,
    // peak and cave: the ✨ secret spots (secrets.js); gate: just outside its land, where its
    // path to the road starts (meadows.js pavePath).
    place: { x: cx, z: cz, rect: [x0, z0, x0 + size - 1, z0 + size - 1], peak: [px, height(0, 0), pz], cave: [kx, 0, kz], gate: [gx, gz], fall: fallTop },
    area: [x0 - 1, z0 - 1, x0 + size, z0 + size],
  };
}
