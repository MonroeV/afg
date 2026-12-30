// The heliport (since v1.37): a big landing pad for the Chinook, on the nearest open land to the
// town's helipad. The town's own land, so nobody builds under its rotors.
import { makeBlock, stack, SIGN } from './blocks.js';
import { HELIPAD } from './worldgen.js';

const B = { road: 22, sidewalk: 24, gardenLight: 47 };
const SIZE = 15, CLEAR = 24; // (how wide it is, and how high it has to be clear over it)

// Only on empty land where canUse(x, z) says so. Returns null if there's no room.
export function buildHeliport({ get, set, canUse }) {
  const CENTER = [HELIPAD.x + 5, HELIPAD.z + 5];
  const free = (x0, z0) => {
    for (let x = x0 - 2; x < x0 + SIZE + 2; x++)
      for (let z = z0 - 2; z < z0 + SIZE + 2; z++) {
        if (!canUse(x, z)) return false;
        for (let y = -1; y < CLEAR; y++) if (get(x, y, z)) return false;
      }
    return true;
  };
  const spots = [];
  for (let dx = -240; dx <= 240; dx += 3) for (let dz = -240; dz <= 240; dz += 3) spots.push([dx, dz]);
  spots.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const spot = spots.find(([dx, dz]) => free(CENTER[0] + dx - 7, CENTER[1] + dz - 7));
  if (!spot) return null;
  const x0 = CENTER[0] + spot[0] - 7, z0 = CENTER[1] + spot[1] - 7, last = SIZE - 1;
  for (let u = 0; u < SIZE; u++)
    for (let v = 0; v < SIZE; v++) {
      const edge = u === 0 || v === 0 || u === last || v === last;
      const h = v >= 3 && v <= 11 && (u === 4 || u === 10 || (v === 7 && u > 4 && u < 10));
      const corner = (u === 0 || u === last) && (v === 0 || v === last);
      set(x0 + u, 0, z0 + v, corner ? stack(B.gardenLight, B.sidewalk) : edge || h ? B.sidewalk : B.road);
    }
  const sign = [x0 + 2, 0, z0 + SIZE, '🚁 HELIPORT'];
  set(sign[0], 0, sign[2], makeBlock(SIGN, 0));
  const x = x0 + SIZE / 2, z = z0 + SIZE / 2, rect = [x0 - 1, z0 - 1, x0 + SIZE, z0 + SIZE];
  return {
    place: { x, y: 0, z, rect }, signs: [sign], area: rect,
    claim: { owner: 'BuildZone Heliport', key: 'heliport', x0: rect[0], z0: rect[1], x1: rect[2], z1: rect[3], createdAt: 0, permanent: true },
    car: { kind: 'chinook', x, y: 0, z, h: 0, color: '#5d6b3f', landmark: true },
  };
}
