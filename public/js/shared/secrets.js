// Secret spots (since v1.0): little sparkly ✨ secrets all over the world, easy enough to find
// if you go exploring: on top of some of the big buildings (climb, fly or jetpack up), at the
// far corner of the world, at the top of Misty Mountain and in the cave behind its waterfall,
// and in the library's reading nook. Walk up to one: coins, and how many you've found. All of
// them: a big bonus. Each player finds each one once.
//
// Since v1.12, more spots (the Sky Tower's top, the hospital's and the space center's roofs) and
// secret MOMENTS: no ✨ gives them away, you find them by doing something at the right place
// (and the town's people drop hints in their chatter):
//   🌙 dance on the town square at midnight (Mayor Maple's hint);
//   👻 be in the library at night (Ms. Page: someone reads there at night...);
//   🚇 ride the subway through five stations without going up to the street (Min-ji, Jay);
//   🗝️ say "open sesame" by the waterfall cave (Digger Dot);
//   🌌 go higher than the clouds, y 120 (Captain Sky).
// They count with the spots toward finding them all.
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
const ROOFTOPS = [['castle', '🏰'], ['stadium', '🏟️'], ['school', '🏫'], ['cinema', '🎬'], ['firestation', '🚒'], ['mall', '🛍️'], ['hospital', '🏥'], ['space', '🚀']];

// The secret moments (no spot: see above), checked by GameRoom.
export const MOMENTS = [
  { id: 'midnight', icon: '🌙' },
  { id: 'ghost', icon: '👻' },
  { id: 'subway5', icon: '🚇' },
  { id: 'sesame', icon: '🗝️' },
  { id: 'sky', icon: '🌌' },
];
export const SKY_HIGH = 120;
export const SUBWAY_STOPS = 5;
export const SESAME = /open\s*sesame/i;

// The secrets in this world: [{ id, x, y, z, icon }] (x, z: the middle of the block; y: its
// feet height).
export function findSecrets(get, places) {
  const out = [];
  const solid = v => !!v && isSolidBlock(itemOf(v));
  const air = (x, y, z) => !get(x, y, z) && !get(x, y + 1, z);
  const roofs = [...ROOFTOPS.map(([key, icon]) => [key, icon, places?.[key]?.rect, 40])];
  // (The Sky Tower: the tallest of the outer towers.)
  const tower = (places?.skytowers?.towers || []).filter(t => Array.isArray(t.rect)).sort((a, b) => (b.top || 0) - (a.top || 0))[0];
  if (tower) roofs.push(['skytower', '🏙️', tower.rect, Math.min(WORLD.maxY - 2, (tower.top || 100) + 4)]);
  for (const [key, icon, r, top] of roofs) {
    if (!Array.isArray(r)) continue;
    let best = null;
    // (Every other column, and no higher than `top`: a roof is wide, and it's quick.)
    for (let x = r[0] + 1; x <= r[2]; x += 2)
      for (let z = r[1] + 1; z <= r[3]; z += 2) {
        for (let y = top; y >= (best ? best[1] : 1); y--) {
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
  for (const m of MOMENTS) out.push({ ...m, moment: true });
  return out;
}

