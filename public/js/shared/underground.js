// Under the ground. The ground itself (y = -1) can be dug out by anyone: a hole, which the grass
// grows back over after a while, unless something's been put in it. Below that is solid earth,
// down to the bedrock: only Tunnel Diggers (the ⛏️ club's badge) can dig into it, to make secret
// tunnels and rooms. Nobody else even knows they're there: the server only tells Tunnel
// Diggers about them, so to everyone else the bottom of a hole is solid as ever.
import { WATER_DEPTH, isDeepWaterValue } from './blocks.js';

export const TUNNEL_TOP = -2; // the highest underground cell (just under the ground layer)
export const TUNNEL_BOTTOM = -9; // the lowest one: under it is the bedrock
export const MAX_TUNNELS = 80000; // dug-out underground cells in the whole world

export const isTunnelY = y => Number.isInteger(y) && y <= TUNNEL_TOP && y >= TUNNEL_BOTTOM;
export const tunnelKey = (x, y, z) => `${x},${y},${z}`;

// The subway's stations (since v1.4): open underground for everyone, worked out from where the
// stations are (subwayCells in train.js; set by the server and by everyone's game). "x,y,z",
// the ground layer (y -1: the tops of the stairs) too. PORTALS: where the trains' tunnels carry
// on out of a station (solid, but not drawn as earth: the tunnel's there).
// HANGAR (since v1.37): the ones that are the secret hangar's (hangarCells in secretbase.js). It's
// in SUBWAY too, and only drawn differently.
export const SUBWAY = new Set(), SUBWAY_PORTALS = new Set(), HANGAR = new Set();
export function setSubway({ cells, portals }, hangar = []) {
  SUBWAY.clear();
  SUBWAY_PORTALS.clear();
  for (const k of cells) SUBWAY.add(k);
  for (const k of portals) SUBWAY_PORTALS.add(k);
  HANGAR.clear();
  for (const k of hangar) {
    HANGAR.add(k);
    SUBWAY.add(k);
  }
}

// Is the underground cell (x, y, z) open (dug out)? holes: "x,z" of dug-out ground; tunnels:
// "x,y,z" of dug-out cells underground. (The subway's stations always are.)
export function openBelow(holes, tunnels, x, y, z) {
  if (SUBWAY.size && SUBWAY.has(tunnelKey(x, y, z))) return true;
  if (y === -1) return holes.has(`${x},${z}`);
  return isTunnelY(y) && tunnels.has(tunnelKey(x, y, z));
}

// What the walls of a tunnel are made of: earth up top, rock further down.
export const earthAt = y => (y >= -4 ? 'dirt' : 'stone');

// ---------- The Tunnel Borer (since v0.90) ----------
// A digging machine for Tunnel Diggers: it bores its own tunnel as it goes, level (➡️), sloping
// down (⬇️) or up (⬆️). It can dig out the ground (y -1) and the earth under it, on land that's
// nobody else's, but never: anything above the ground, the bedrock, anything built (or put in a
// tunnel), up under a road, a building or anything else on the ground, or under deep water.
export const BORE_SLOPE = 0.5; // its ramps: one block down (or up) for every two along
export const BORE_REACH = 5; // how far from the borer it can dig (the server checks)

// get(x, y, z): the block there. (Not whether it's dug out already, or whose land it is.)
export function borable(get, x, y, z) {
  if (y !== -1 && !isTunnelY(y)) return false;
  const top = get(x, 0, z);
  if (y === -1 && top) return false;
  if (y >= -WATER_DEPTH && isDeepWaterValue(top)) return false;
  return !get(x, y, z);
}
