// Secret spots (since v1.0): little sparkly ✨ secrets all over the world, easy enough to find
// if you go exploring: on top of some of the big buildings (climb, fly or jetpack up), at the
// far corner of the world, at the top of Misty Mountain and in the cave behind its waterfall,
// and in the library's reading nook. Walk up to one: coins, and how many you've found. All of
// them: a big bonus. Each player finds each one once.
//
// Nothing is built for them: they're worked out from the world (the highest spot you can stand
// on, on top of each building), so they work in saved worlds as they are. The server checks
// who's standing by one every second (GameRoom.updateSecrets); the browser shows a ✨ over each
// one you haven't found (secretsui.js).
import { WORLD, itemOf, isSolidBlock } from './blocks.js';

export const SECRET_COINS = 8; // for each one
export const ALL_SECRETS_COINS = 40; // for finding them all
export const SECRET_REACH = 2.5;

// On top of the town's big buildings: [place, emoji].
const ROOFTOPS = [['castle', '🏰'], ['stadium', '🏟️'], ['school', '🏫'], ['cinema', '🎬'], ['firestation', '🚒'], ['mall', '🛍️']];

// The secrets in this world: [{ id, x, y, z, icon }] (x, z: the middle of the block; y: its
// feet height).
export function findSecrets(get, places) {
  const out = [];
  const solid = v => !!v && isSolidBlock(itemOf(v));
  const air = (x, y, z) => !get(x, y, z) && !get(x, y + 1, z);
  for (const [key, icon] of ROOFTOPS) {
    const r = places?.[key]?.rect;
    if (!Array.isArray(r)) continue;
    let best = null;
    // (Every other column, and no higher than 40: a roof is wide, and it's quick.)
    for (let x = r[0] + 1; x <= r[2]; x += 2)
      for (let z = r[1] + 1; z <= r[3]; z += 2) {
        for (let y = 40; y >= (best ? best[1] : 1); y--) {
          const v = get(x, y, z);
          if (!v) continue;
          if (solid(v) && air(x, y + 1, z) && (!best || y + 1 > best[1])) best = [x, y + 1, z];
          break;
        }
      }
    if (best) out.push({ id: key, x: best[0] + 0.5, y: best[1], z: best[2] + 0.5, icon });
  }
  // The far north-east corner of the world (in the snow).
  const cx = WORLD.max - 4, cz = WORLD.min + 4;
  if (air(cx, 0, cz)) out.push({ id: 'corner', x: cx + 0.5, y: 0, z: cz + 0.5, icon: '🧭' });
  // Places with a secret of their own: [x, y, z] spots in their place data.
  for (const [key, field, id, icon] of [['mountain', 'peak', 'peak', '⛰️'], ['mountain', 'cave', 'cave', '💧'], ['library', 'nook', 'nook', '📚']]) {
    const s = places?.[key]?.[field];
    if (Array.isArray(s) && s.every(Number.isFinite)) out.push({ id, x: s[0] + 0.5, y: s[1], z: s[2] + 0.5, icon });
  }
  return out;
}

