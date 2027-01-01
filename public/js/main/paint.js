// Painting blocks, a side at a time, and picking the block you're pointing at (part of main.js: see
// SPLIT-PLAN.md).
import * as THREE from 'three';
import { BLOCKS, DOOR_OPEN, PAINT_COLORS, blockKey, blockMeta, faceIndex, floorOf, hexToRgb, itemOf, paintOf, shapeOf, stack, withPaint } from '../shared/blocks.js';
import { BRUSH, makeIcon } from '../items.js';
import { g } from './g.js';

const paintMaterials = {};
export function choosePaint(i) {
  g.settings.paint = i;
  g.icons[BRUSH] = makeIcon(BRUSH, g.textures, g.paintHex());
  g.view.setPaint(g.paintHex());
  g.hud.refreshIcon(BRUSH);
  g.hud.takeItem(BRUSH);
  g.saveSettings();
}

// Which side of the thing you're pointing at the crosshair is on (0-5: +x, -x, +y, -y,
// +z, -z). Doors count their sides as they're turned, so the paint swings open with them.
function hitSide(h, part) {
  const n = h.normal.some(c => c) ? h.normal : [0, 1, 0];
  if (shapeOf(part) !== 'door') return faceIndex(n);
  const meta = blockMeta(part);
  const swung = meta & DOOR_OPEN && g.world.doorRole(...h.block).kind !== 'garage';
  const a = (meta & 3) * Math.PI / 2 + (swung ? Math.PI / 2 : 0), c = Math.cos(a), s = Math.sin(a);
  return faceIndex([Math.round(n[0] * c - n[2] * s), n[1], Math.round(n[0] * s + n[2] * c)]);
}

// The paint on the side you're pointing at (-1 if none).
export function sidePaint(h) {
  const floor = h.part === 'floor', part = floor ? floorOf(h.value) : itemOf(h.value);
  const faces = g.world.facePaint(blockKey(...h.block) + (floor ? '|f' : ''));
  const side = faces?.[hitSide(h, part)] ?? -1;
  return side >= 0 ? side : paintOf(part) ? hexToRgb(PAINT_COLORS[paintOf(part)]) : -1;
}

// Paints the side of the block you're looking at, and only that side (color null = scrape
// that side back to its own colors). A door's whole side is painted at once, and so is a
// whole garage door or ladder.
export function paintBlock(color) {
  if (!g.hit || g.hit.ground) {
    g.sounds.swing();
    return;
  }
  const [x, y, z] = g.hit.block;
  if (!g.canBuildAt(x, z)) {
    g.notifyLand(x, z);
    return;
  }
  const floor = g.hit.part === 'floor';
  const part = floor ? floorOf(g.hit.value) : itemOf(g.hit.value);
  const side = hitSide(g.hit, part);
  const cells = floor ? [[x, y, z]]
    : shapeOf(part) === 'door' && g.world.doorRole(x, y, z).kind === 'garage' ? g.world.doorGroup(x, y, z) : g.blockGroup(x, y, z, g.hit.value);
  let changed = false;
  for (const [cx, cy, cz] of cells) changed = paintSide(cx, cy, cz, floor, side, color) || changed;
  if (!changed) {
    if (!color) g.hud.toast("🧽 That side isn't painted.");
    return;
  }
  const shown = color || '#dddddd';
  paintMaterials[shown] ??= new THREE.MeshStandardMaterial({ color: shown, roughness: 0.6 });
  const p = g.hit.point;
  g.particles.burst(p.x - 0.5 + g.hit.normal[0] * 0.2, p.y - 0.5 + g.hit.normal[1] * 0.2, p.z - 0.5 + g.hit.normal[2] * 0.2, paintMaterials[shown], 6);
  g.sounds.paint();
}

function paintSide(x, y, z, floor, side, color) {
  const v = g.world.get(x, y, z);
  const part = floor ? floorOf(v) : itemOf(v);
  const key = blockKey(x, y, z) + (floor ? '|f' : '');
  let faces = (g.world.facePaint(key) || Array(6).fill(-1)).slice();
  // Painted all over the old way? Put that color on every side first (and take the
  // all-over paint off), so painting one side leaves the others as they were.
  const all = paintOf(part);
  if (all) {
    faces = faces.map(c => (c >= 0 ? c : hexToRgb(PAINT_COLORS[all])));
    g.setBlock(x, y, z, floor ? stack(itemOf(v), withPaint(part, 0)) : withPaint(v, 0));
  }
  const want = color ? hexToRgb(color) : -1;
  if (faces[side] === want && !all) return false;
  faces[side] = want;
  g.world.setPaint(key, faces);
  g.net.send({ t: 'paint', x, y, z, floor, faces: faces.every(c => c < 0) ? null : faces });
  return true;
}

// Middle click: the block you're pointing at, in your hand (another style of it in the hotbar
// changes to this one).
export function pickBlock() {
  if (g.toddler.on) return;
  if (!g.hit?.id) return;
  let id = g.hit.id;
  if (BLOCKS[id].hidden) id = BLOCKS[id].turns ?? null; // (a road line turned the other way)
  if (!id) return;
  g.hud.takeItem(id);
  g.saveSettings();
}
