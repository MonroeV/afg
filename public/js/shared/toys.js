// 🧸 Toddler builds (since v1.18): in Little Kid Mode a left click builds a whole building all at
// once (a house, a castle, a tall tower, a barn, a lighthouse, a rainbow palace...), a right click
// a little toy (a rainbow tower, a tree, a heart, a trampoline...), and clicking one of them again
// pops it. The server (game.js toy_build / toy_pop) only builds where there's room, on
// land the toddler may build on. On unclaimed land they're for now: they're never saved, and they
// go when the toddler leaves. On the toddler's own land they stay, like anything else built there.

const STONE = 3, COBBLE = 4, BRICK = 5, PLANKS = 6, LOG = 7, LEAVES = 8, GLASS = 9, MARBLE = 12,
  CONCRETE = 13, RED = 14, BLUE = 15, YELLOW = 16, ROOF = 26, RAINBOW = 28, PINK = 29, MINT = 30,
  SKY = 31, ORANGE = 32, PURPLE = 33, GREEN = 34, GOLD = 38, BOUNCE = 19;
const BRIGHT = [RED, ORANGE, YELLOW, GREEN, SKY, BLUE, PURPLE, PINK, MINT];
const RAINBOW_ROWS = [RED, ORANGE, YELLOW, GREEN, SKY, BLUE, PURPLE];

const pick = (list, r) => list[Math.floor(r() * list.length) % list.length];

// A little drawing kit. Cells are [across, up, ahead, block]: "across" runs sideways to the way
// the toddler's facing (0 in the middle), "ahead" away from them (0 is the front wall).
function kit() {
  const cells = new Map();
  const put = (a, y, b, v) => cells.set(`${a},${y},${b}`, [a, y, b, v]);
  const hole = (a, y, b) => cells.delete(`${a},${y},${b}`);
  const box = (a0, a1, y0, y1, b0, b1, v) => {
    for (let a = a0; a <= a1; a++) for (let y = y0; y <= y1; y++) for (let b = b0; b <= b1; b++) put(a, y, b, typeof v === 'function' ? v(a, y, b) : v);
  };
  // Four walls (hollow inside).
  const walls = (a0, a1, y0, y1, b0, b1, v) => {
    box(a0, a1, y0, y1, b0, b0, v);
    box(a0, a1, y0, y1, b1, b1, v);
    box(a0, a0, y0, y1, b0, b1, v);
    box(a1, a1, y0, y1, b0, b1, v);
  };
  return { cells, put, hole, box, walls, list: () => [...cells.values()] };
}

const DESIGNS = [
  // A house with a pointy roof, windows and a way in.
  r => {
    const k = kit(), wall = pick([BRICK, PLANKS, PINK, SKY, MINT, YELLOW, MARBLE], r);
    k.walls(-3, 3, 0, 3, 0, 6, wall);
    for (const b of [2, 4]) for (const a of [-3, 3]) k.box(a, a, 1, 2, b, b, GLASS); // side windows
    for (const a of [-2, 2]) k.box(a, a, 1, 2, 0, 0, GLASS); // front windows
    k.box(-3, 3, 4, 4, 0, 6, (a, y, b) => (b === 0 || b === 6 ? wall : ROOF));
    for (let s = 0; s < 4; s++) k.box(-4 + s, 4 - s, 4 + s, 4 + s, -1, 7, ROOF); // the roof
    k.box(-3, 3, 4, 7, 0, 0, wall); // (the front's pointy top)
    for (let s = 0; s < 4; s++) for (let a = -4; a <= 4; a++) if (Math.abs(a) > 3 - s) k.hole(a, 4 + s, 0);
    k.hole(0, 0, 0);
    k.hole(0, 1, 0); // the door
    k.box(2, 2, 6, 8, 4, 4, BRICK); // a chimney
    return k.list();
  },
  // A castle: walls with battlements, a tower in each corner, a big gate.
  r => {
    const k = kit(), wall = r() < 0.5 ? STONE : COBBLE, flag = pick(BRIGHT, r);
    k.walls(-4, 4, 0, 4, 0, 8, wall);
    for (let a = -4; a <= 4; a += 2) {
      k.put(a, 5, 0, wall);
      k.put(a, 5, 8, wall);
    }
    for (let b = 0; b <= 8; b += 2) {
      k.put(-4, 5, b, wall);
      k.put(4, 5, b, wall);
    }
    for (const a of [-4, 3]) for (const b of [0, 7]) {
      k.box(a, a + 1, 0, 7, b, b + 1, wall);
      k.box(a, a + 1, 8, 8, b, b + 1, flag); // (tower tops)
    }
    for (let a = -1; a <= 1; a++) for (let y = 0; y <= 2; y++) k.hole(a, y, 0); // the gate
    k.box(0, 0, 9, 11, 4, 4, LOG); // the flagpole...
    k.box(1, 2, 10, 11, 4, 4, flag); // ...and its flag
    return k.list();
  },
  // A tall tower: floor after floor of windows, and a rainbow on top.
  r => {
    const k = kit(), wall = pick([CONCRETE, MARBLE, BLUE, SKY], r), floors = 3 + Math.floor(r() * 3);
    for (let f = 0; f < floors; f++) {
      k.walls(-2, 2, f * 3, f * 3, 0, 4, wall);
      k.walls(-2, 2, f * 3 + 1, f * 3 + 2, 0, 4, (a, y, b) => (Math.abs(a) === 2 && (b === 0 || b === 4) ? wall : GLASS));
    }
    k.box(-2, 2, floors * 3, floors * 3, 0, 4, RAINBOW);
    k.box(0, 0, floors * 3 + 1, floors * 3 + 2, 2, 2, GOLD);
    k.hole(0, 0, 0);
    k.hole(0, 1, 0);
    return k.list();
  },
  // A red barn with a big door.
  () => {
    const k = kit();
    k.walls(-4, 4, 0, 3, 0, 7, RED);
    for (let s = 0; s < 5; s++) k.box(-5 + s, 5 - s, 4 + s, 4 + s, -1, 8, s === 4 ? PLANKS : ROOF);
    k.box(-4, 4, 4, 7, 0, 0, RED);
    for (let s = 0; s < 4; s++) for (let a = -4; a <= 4; a++) if (Math.abs(a) > 4 - s) k.hole(a, 4 + s, 0);
    k.box(-1, 1, 3, 3, 0, 0, MARBLE); // (white trim over the door)
    for (let a = -1; a <= 1; a++) for (let y = 0; y <= 2; y++) k.hole(a, y, 0);
    return k.list();
  },
  // A lighthouse: red and white stripes, a glass room at the top.
  () => {
    const k = kit();
    for (let y = 0; y < 10; y++) k.walls(-1, 1, y, y, 0, 2, Math.floor(y / 2) % 2 ? MARBLE : RED);
    k.box(-2, 2, 10, 10, -1, 3, MARBLE);
    k.walls(-1, 1, 11, 12, 0, 2, GLASS);
    k.put(0, 11, 1, YELLOW);
    k.box(-1, 1, 13, 13, 0, 2, RED);
    k.put(0, 14, 1, GOLD);
    k.hole(0, 0, 0);
    k.hole(0, 1, 0);
    return k.list();
  },
  // A rainbow palace: every row a different color, a golden pointy roof.
  () => {
    const k = kit();
    RAINBOW_ROWS.forEach((v, y) => k.walls(-3, 3, y, y, 0, 6, v));
    for (let s = 0; s < 4; s++) k.box(-3 + s, 3 - s, 7 + s, 7 + s, s, 6 - s, GOLD);
    for (const a of [-3, 3]) for (const b of [0, 6]) k.box(a, a, 7, 8, b, b, PINK);
    for (let a = -1; a <= 1; a++) for (let y = 0; y <= 2; y++) k.hole(a, y, 0);
    for (const a of [-2, 2]) k.box(a, a, 3, 4, 0, 0, GLASS);
    return k.list();
  },
  // A shop with a striped awning.
  r => {
    const k = kit(), wall = pick([YELLOW, MINT, PINK, SKY], r), stripe = pick([RED, BLUE, GREEN, PURPLE], r);
    k.walls(-3, 3, 0, 3, 0, 5, wall);
    k.box(-2, 2, 1, 2, 0, 0, GLASS);
    k.box(-3, 3, 4, 4, 0, 5, wall);
    k.box(-3, 3, 3, 3, -1, -1, (a) => (a % 2 ? stripe : MARBLE)); // the awning
    k.box(-3, 3, 5, 5, 0, 0, stripe); // (the sign)
    k.hole(0, 0, 0);
    k.hole(0, 1, 0);
    k.hole(0, 2, 0);
    return k.list();
  },
  // A treehouse, with a ladder of logs and a bouncy pad to land on.
  () => {
    const k = kit();
    k.box(0, 0, 0, 8, 3, 3, LOG);
    k.box(-3, 3, 9, 11, 0, 6, LEAVES);
    k.box(-2, 2, 12, 12, 1, 5, LEAVES);
    k.box(-2, 2, 4, 4, 1, 5, PLANKS);
    k.walls(-2, 2, 5, 6, 1, 5, PLANKS);
    k.box(-1, 1, 6, 6, 1, 1, GLASS);
    for (let y = 5; y <= 6; y++) k.hole(0, y, 1);
    k.box(-1, 1, 0, 0, -2, 0, BOUNCE);
    return k.list();
  },
];

// The little toys (a right click).
const TOYS = [
  // A rainbow tower.
  r => {
    const start = Math.floor(r() * BRIGHT.length), h = 4 + Math.floor(r() * 3);
    return Array.from({ length: h }, (_, y) => [0, y, 1, BRIGHT[(start + y) % BRIGHT.length]]);
  },
  // A tree.
  () => {
    const k = kit();
    k.box(0, 0, 0, 2, 1, 1, LOG);
    k.box(-1, 1, 3, 3, 0, 2, LEAVES);
    k.box(0, 0, 4, 4, 0, 2, LEAVES);
    k.box(-1, 1, 4, 4, 1, 1, LEAVES);
    return k.list();
  },
  // A rainbow arch.
  r => {
    const k = kit(), c = pick(BRIGHT, r);
    for (const a of [-2, 2]) k.box(a, a, 0, 1, 0, 0, c);
    k.box(-2, 2, 2, 2, 0, 0, RAINBOW);
    return k.list();
  },
  // A heart.
  r => {
    const c = r() < 0.5 ? RED : PINK, out = [];
    ['..X..', '.XXX.', 'XXXXX', 'XXXXX', '.X.X.'].forEach((row, y) => [...row].forEach((ch, i) => ch === 'X' && out.push([i - 2, y, 0, c])));
    return out;
  },
  // A little golden pyramid.
  r => {
    const k = kit();
    k.box(-1, 1, 0, 0, 0, 2, pick([YELLOW, ORANGE, PINK], r));
    k.put(0, 1, 1, GOLD);
    return k.list();
  },
  // A bouncy trampoline.
  () => {
    const k = kit();
    k.box(-1, 1, 0, 0, 0, 2, BOUNCE);
    return k.list();
  },
];

export const TOY_DESIGNS = DESIGNS.length, LITTLE_TOYS = TOYS.length;
export const MAX_TOYS = 12; // buildings for now (on unclaimed land): the oldest pops first
export const TOY_REACH = 12; // how far from the toddler a building can start

// The cells of one building (or, little, a toy): [[x, y, z, block], ...], its front middle at (x, y, z), facing the
// way yaw looks (its front toward the toddler).
export function toyCells(design, x, y, z, yaw, r = Math.random, little = false) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const alongZ = Math.abs(fz) >= Math.abs(fx); // (facing along z: "across" runs along x)
  const ax = alongZ ? 0 : Math.sign(fx) || 1, az = alongZ ? Math.sign(fz) || 1 : 0; // "ahead"
  const sx = alongZ ? 1 : 0, sz = alongZ ? 0 : 1; // "across"
  const list = little ? TOYS : DESIGNS;
  return list[design % list.length](r).filter(c => c[3]).map(([a, up, b, v]) => [x + a * sx + b * ax, y + up, z + a * sz + b * az, v]);
}
