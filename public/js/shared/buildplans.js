// What the builders for hire can build (since v1.44, all new in v1.45; builders.js runs them,
// builderui.js is where you pick). Each plan draws itself from your choices: its size, how many
// floors, what the walls and the trim are made of, the color of its lights, and whether it's
// furnished. The same choices always draw just the same thing (a half-built one carries on after
// the server restarts): so once a version's out, a plan that changes gets a new id (and the old
// one goes in oldplans.js).
//
// The homes are drawn in planhomes.js, the wonders in planwonders.js, with the tools in plankit.js.
import { turnCells } from './toys.js';
import { BLOCKS } from './blocks.js';
import { pen } from './plankit.js';
import { HOMES } from './planhomes.js';
import { WONDERS } from './planwonders.js';
import { OLD_PLANS, drawOld } from './oldplans.js';

const STONE = 3, BRICK = 5, PLANKS = 6, LOG = 7, METAL = 11, MARBLE = 12, RED = 14, BLUE = 15, YELLOW = 16, BLACK = 17, LAMP = 18, ROOF = 26, PINK = 29, SKY = 31, ORANGE = 32, PURPLE = 33, GREEN = 34,
  NEON_PINK = 50, NEON_BLUE = 51, NEON_GREEN = 52, SNOW = 87;

// What the walls and the trim (roofs, edges, stripes) can be made of.
export const MATERIALS = [5, 6, 3, 12, 13, 7, 14, 32, 16, 34, 30, 31, 15, 33, 29, 17, 87, 26, 28, 38, 9];
export const GLOWS = [LAMP, NEON_PINK, NEON_BLUE, NEON_GREEN];
export const SIZE_NAMES = ['S', 'M', 'L'];
const DRAW = { ...HOMES, ...WONDERS };

// id -> what it is and what you can choose. sizes: how many (3: S M L; from: the smallest one's
// name; skip: it's drawn that many sizes up). floors: [least, most, to start with]. wall, trim, glow: to start with. more: the colors
// that are always the same.
export const PLANS = {
  house: { name: 'Family House', icon: '🏠', sizes: 3, floors: [1, 3, 2], wall: MARBLE, trim: BLUE, glow: LAMP },
  villa: { name: 'Pool Villa', icon: '🏖️', sizes: 3, floors: [2, 3, 2], wall: MARBLE, trim: LOG, glow: NEON_BLUE },
  mansion: { name: 'Mega Mansion', icon: '🏛️', sizes: 2, from: 1, wall: MARBLE, trim: ROOF, glow: LAMP },
  castle: { name: 'Royal Castle', icon: '🏰', sizes: 3, floors: [2, 5, 3], wall: MARBLE, trim: BLUE, glow: LAMP },
  skyscraper: { name: 'Twisty Tower', icon: '🏙️', sizes: 3, floors: [6, 27, 14], wall: MARBLE, trim: METAL, glow: NEON_BLUE },
  treehouse: { name: 'Treetop Village', icon: '🌳', sizes: 3, wall: PLANKS, trim: ROOF, glow: LAMP },
  cat: { name: 'Giant Cat House', icon: '🐱', sizes: 3, wall: ORANGE, trim: SNOW, glow: NEON_GREEN },
  mushroom: { name: 'Toadstool House', icon: '🍄', sizes: 3, wall: RED, trim: SNOW, glow: LAMP },
  candy: { name: 'Candy House', icon: '🍭', sizes: 3, wall: PLANKS, trim: PINK, glow: LAMP },
  haunted: { name: 'Haunted Mansion', icon: '👻', sizes: 3, floors: [2, 3, 2], wall: PURPLE, trim: BLACK, glow: NEON_GREEN },
  dojo: { name: 'Cherry Blossom Tower', icon: '🌸', sizes: 3, floors: [3, 6, 5], wall: RED, trim: GREEN, glow: LAMP },
  wizard: { name: "Wizard's Tower", icon: '🧙', sizes: 3, floors: [4, 9, 5], wall: STONE, trim: PURPLE, glow: NEON_BLUE },
  dragon: { name: "Dragon's Tower", icon: '🐉', sizes: 3, wall: RED, trim: YELLOW, glow: NEON_GREEN },
  pirate: { name: 'Pirates vs Kraken', icon: '🏴‍☠️', sizes: 2, from: 1, skip: 1, wall: PLANKS, trim: LOG, glow: LAMP, more: { sail: SNOW, beast: PURPLE } },
  island: { name: 'Sky Island', icon: '🏝️', sizes: 3, wall: STONE, trim: ROOF, glow: NEON_BLUE, more: { house: BRICK } },
  rocket: { name: 'Space Rocket', icon: '🚀', sizes: 3, floors: [3, 6, 5], wall: MARBLE, trim: RED, glow: NEON_BLUE, more: { tower: ORANGE } },
  mech: { name: 'Mega Robot', icon: '🤖', sizes: 3, wall: BLUE, trim: MARBLE, glow: NEON_PINK, more: { crest: RED } },
  volcano: { name: 'Volcano Lair', icon: '🌋', sizes: 2, from: 1, skip: 1, wall: STONE, trim: BLACK, glow: NEON_GREEN },
  ufo: { name: 'UFO', icon: '🛸', sizes: 3, wall: METAL, trim: MARBLE, glow: NEON_GREEN },
  waterpark: { name: 'Water Park', icon: '🌊', sizes: 3, wall: SKY, trim: YELLOW, glow: NEON_PINK },
  ...Object.fromEntries(Object.entries(OLD_PLANS).map(([id, p]) => [`old_${id}`, { ...p, old: id }])),
};

// Somebody's choices, checked over (anything odd: what it starts with).
export function cleanPlan(id, o) {
  const p = Object.hasOwn(PLANS, id) ? PLANS[id] : null;
  if (!p) return null;
  o = o && typeof o === 'object' ? o : {};
  const mat = (v, d) => (MATERIALS.includes(v) || (v === 0 && !d) ? v : d);
  const out = { s: Number.isInteger(o.s) && o.s >= 0 && o.s < p.sizes ? o.s : 0, wall: mat(o.wall, p.wall), trim: mat(o.trim, p.trim) };
  if (p.floors) {
    const [lo, hi, d, step = 1] = p.floors;
    out.floors = Number.isInteger(o.floors) && o.floors >= lo && o.floors <= hi && (o.floors - lo) % step === 0 ? o.floors : d;
  }
  if (p.glow) out.glow = GLOWS.includes(o.glow) ? o.glow : p.glow;
  if (p.extra || !p.old) out.extra = o.extra !== false;
  if (o.was === 2) out.was = 2; // (started in v1.45: drawn just as it was then)
  return out;
}

// A plan drawn: { cells, size: [a0, a1, b0, b1, y1] } (the last one drawn is kept: it's asked for a few times over).
let last = { sig: '' };
export function drawPlan(id, choices) {
  const o = cleanPlan(id, choices), sig = JSON.stringify([id, o]);
  if (!o) return null;
  if (last.sig === sig) return last.plan;
  const p = PLANS[id];
  let cells;
  if (p.old) cells = drawOld(p.old, o, MATERIALS);
  else {
    const k = pen(o.extra);
    DRAW[id](k, { ...o, ...p.more, s: o.s + (p.skip || 0) });
    cells = k.done();
  }
  cells = cells.filter(c => c[3] && c[1] >= 0);
  const size = [Infinity, -Infinity, Infinity, -Infinity, 0];
  for (const [a, y, b] of cells) {
    size[0] = Math.min(size[0], a);
    size[1] = Math.max(size[1], a);
    size[2] = Math.min(size[2], b);
    size[3] = Math.max(size[3], b);
    size[4] = Math.max(size[4], y);
  }
  // (The front row at ahead 0, always.)
  if (size[2]) {
    cells = cells.map(([a, y, b, ...rest]) => [a, y, b - size[2], ...rest]);
    size[3] -= size[2];
    size[2] = 0;
  }
  last = { sig, plan: { cells, size } };
  return last.plan;
}

// A plan in the world, its front middle at (x, 0, z), facing the way yaw looks: [[x, y, z, block, group?], …].
export const planCells = (id, choices, x, z, yaw) => turnCells(drawPlan(id, choices).cells, x, 0, z, yaw);

// Things that lean on (or stand in) something else go in after everything solid on their level.
export const goesLast = v => {
  const def = BLOCKS[v & 255];
  return !!def?.shape;
};
