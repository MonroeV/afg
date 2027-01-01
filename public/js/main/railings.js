// Railings and ladders (part of main.js: see SPLIT-PLAN.md).
import { floorOf, inBounds, isReplaceable, itemOf, makeBlock, nearestRailEdge, railBoxes, railMask, shapeOf, stack } from '../shared/blocks.js';
import { LADDER } from '../items.js';
import { RAILING } from '../world.js';
import { g } from './g.js';

// Where a railing would go: click near an edge on top of a block (or the ground, or a
// sidewalk) to put one along that edge, or click the side of a block to put one along
// its top edge on that side. Clicking again adds more sides to the same spot.
export function railSpot() {
  if (!g.hit) return null;
  const [bx, by, bz] = g.hit.block;
  const v = g.hit.value || 0, shape = shapeOf(v), n = g.hit.normal;
  // Where the look ray meets the floor of a cell (or the hit point, if it doesn't).
  const floorPoint = y => {
    const t = g.lookDir.y < -0.01 ? (y - g.eye.y) / g.lookDir.y : -1;
    return t > 0 && t < g.REACH + 2 ? g.eye.clone().addScaledVector(g.lookDir, t) : g.hit.point;
  };
  const edgeAt = (p, cx, cz) => nearestRailEdge(Math.min(1, Math.max(0, p.x - cx)), Math.min(1, Math.max(0, p.z - cz)));
  if (g.hit.ground) return { cell: [bx, 0, bz], edge: edgeAt(g.hit.point, bx, bz) };
  if (['rail', 'flat', 'plant', 'model'].includes(shape)) return { cell: [bx, by, bz], edge: edgeAt(floorPoint(by), bx, bz) };
  if (shape !== 'cube') return null;
  if (n[1] === 1) return { cell: [bx, by + 1, bz], edge: edgeAt(g.hit.point, bx, bz) };
  if (n[1] === 0) {
    // The side of a wall: the railing goes along the top of the wall, on this side.
    let top = by;
    while (top < by + 8 && shapeOf(g.world.get(bx, top + 1, bz)) === 'cube' && g.world.get(bx, top + 1, bz)) top++;
    return { cell: [bx, top + 1, bz], edge: n[0] === 1 ? 2 : n[0] === -1 ? 8 : n[2] === 1 ? 4 : 1 };
  }
  return null;
}

// The block a railing spot would become (or null if a railing can't go there).
export function withRail(spot) {
  const [x, y, z] = spot.cell;
  if (!inBounds(x, y, z)) return null;
  const v = g.world.get(x, y, z), shape = shapeOf(v);
  if (!v || shape === 'plant') return makeBlock(RAILING, spot.edge);
  if (railMask(v) & spot.edge) return null;
  if (shape === 'rail' || shape === 'flat') return v | (spot.edge << 8);
  // A torch (or lamp) gets railings around it: they go in the floor part of the spot.
  if (shape === 'model') return stack(itemOf(v), floorOf(v) ? floorOf(v) | (spot.edge << 8) : makeBlock(RAILING, spot.edge));
  return null;
}

export function placeRail() {
  const spot = railSpot();
  const b = spot && withRail(spot);
  if (!b) {
    const there = spot && railMask(g.world.get(...spot.cell)) & spot.edge;
    g.hud.toast(there ? '🚧 There\'s already a railing there.' : spot ? '🚧 There\'s no room for a railing there.' : '🚧 Click near the edge of a floor, or the side of a block, to put a railing there.');
    return;
  }
  const [x, y, z] = spot.cell;
  if (!g.canBuildAt(x, z)) {
    g.notifyLand(x, z);
    return;
  }
  // Don't trap anyone inside the new railing.
  const [r] = railBoxes(spot.edge, 1);
  const box = [x + r[0], y + r[1], z + r[2], x + r[3], y + r[4], z + r[5]];
  const people = [g.player.pos, ...[...g.avatars.list.values()].map(a => a.pos)];
  if (people.some(p => box[0] < p.x + 0.3 && box[3] > p.x - 0.3 && box[1] < p.y + 1.8 && box[4] > p.y && box[2] < p.z + 0.3 && box[5] > p.z - 0.3)) {
    g.hud.toast('🚧 Step back a little first: you\'re standing where the railing goes.');
    return;
  }
  if (g.setBlock(x, y, z, b)) g.sounds.place();
}

// A ladder goes on the side of a wall and reaches from the bottom of the wall to the top.
export function placeLadder() {
  if (!g.hit || g.hit.ground || g.hit.normal[1] !== 0 || shapeOf(g.hit.value) !== 'cube') {
    g.hud.toast('🪜 Ladders go on the side of a wall. Point at a wall and click!');
    return;
  }
  const [bx, by, bz] = g.hit.block, [nx, , nz] = g.hit.normal;
  const lx = bx + nx, lz = bz + nz;
  if (!g.canBuildAt(lx, lz)) {
    g.notifyLand(lx, lz);
    return;
  }
  const facing = nz === 1 ? 0 : nx === 1 ? 1 : nz === -1 ? 2 : 3; // the ladder leans on the wall behind it
  const free = y => {
    const v = g.world.get(lx, y, lz);
    return inBounds(lx, y, lz) && (!v || isReplaceable(v));
  };
  const wall = y => {
    const v = g.world.get(bx, y, bz);
    return y >= 0 && v !== 0 && shapeOf(v) === 'cube';
  };
  if (!free(by)) return;
  let lo = by, hi = by;
  while (lo > 0 && wall(lo - 1) && free(lo - 1)) lo--;
  while (wall(hi + 1) && free(hi + 1)) hi++;
  for (let y = lo; y <= hi; y++) g.setBlock(lx, y, lz, makeBlock(LADDER, facing));
  g.sounds.place();
  if (hi > lo) g.hud.toast(`🪜 ${hi - lo + 1} blocks tall! Walk into it and hold W or Space to climb.`);
}
