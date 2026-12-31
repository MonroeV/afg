// 🧸 Toddler builds (since v1.18): in Little Kid Mode a left click builds a whole building all at
// once (a house, a castle, a tall tower, a barn, a lighthouse, a rainbow palace...) or, now and
// then, a little toy (a rainbow tower, a tree, a heart, a trampoline...), and (since v1.26) a
// right click on one of them pops it. Since v1.26 the buildings have real doors and furniture,
// and since v1.27 they're two or three times bigger, with much more inside (a two-floor house
// with stairs, a tower with a different room on every floor...). The server (game.js toy_build /
// toy_pop) only builds where there's room, on
// land the toddler may build on. On unclaimed land they're for now: they're never saved, and they
// go when the toddler leaves. On the toddler's own land they stay, like anything else built there.

const STONE = 3, COBBLE = 4, BRICK = 5, PLANKS = 6, LOG = 7, LEAVES = 8, GLASS = 9, MARBLE = 12,
  CONCRETE = 13, RED = 14, BLUE = 15, YELLOW = 16, ROOF = 26, RAINBOW = 28, PINK = 29, MINT = 30,
  SKY = 31, ORANGE = 32, PURPLE = 33, GREEN = 34, GOLD = 38, BOUNCE = 19, METAL = 11, BLACK = 17, SNOW = 87,
  ICE = 88, DIAMOND = 82;
// Furniture and doors (since v1.25): the buildings have a way in that's a real door, and things
// inside. (Facing ones are turned with the building: see f below.)
// (Since v1.27 more of it, and floors under it. Nothing from the shops, the ones that cost coins:
// a build on the toddler's own land stays, and nobody gets those for nothing.)
const DOOR = 21, TABLE_LAMP = 39, LANTERN = 45, CHAIR = 60, COUCH = 61, TABLE = 62, BOOKSHELF = 63, BED = 64,
  FLOWER_POT = 67, TEDDY = 68, DESK = 73, OFFICE_CHAIR = 74, PIANO = 79, HAY = 99, PICNIC = 102,
  LAMP = 18, WOOD_FLOOR = 25, CARPET = 35, FLOOR_LAMP = 40, CEILING_LIGHT = 41, CHANDELIER = 42, CANDLE = 43,
  PAINTING = 65, COMPUTER = 75, FILING = 76, WATER_COOLER = 77, FISH_TANK = 80, STATUE = 81, STAIRS = 149;
// (Things that can stand on a floor: the floor goes under them, in the same cell.)
const FLOORABLE = new Set([DOOR, TABLE_LAMP, LANTERN, CHAIR, COUCH, TABLE, BED, FLOWER_POT, TEDDY, DESK, OFFICE_CHAIR,
  PIANO, HAY, PICNIC, FLOOR_LAMP, CANDLE, COMPUTER, WATER_COOLER, FISH_TANK, STATUE]);
const DOOR_OPEN = 4, DOOR_TOP = 8, BED_FOOT = 4; // (meta bits: see blocks.js)
const faceDir = (dx, dz) => (dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3);
// A block that faces a way: (da, db) in the drawing's own across/ahead (db -1: toward the front,
// where the toddler is). m: other meta bits.
export const f = (id, da, db, m = 0) => ({ id, da, db, m });
const BRIGHT = [RED, ORANGE, YELLOW, GREEN, SKY, BLUE, PURPLE, PINK, MINT];
const RAINBOW_ROWS = [RED, ORANGE, YELLOW, GREEN, SKY, BLUE, PURPLE];

const pick = (list, r) => list[Math.floor(r() * list.length) % list.length];

// A little drawing kit. Cells are [across, up, ahead, block]: "across" runs sideways to the way
// the toddler's facing (0 in the middle), "ahead" away from them (0 is the front wall).
export function kit() {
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
  // A door, two blocks tall, in the front wall (or any wall across the way in). It's built standing
  // open, so a toddler (who can't open doors: their right click pops) just walks in. (g: the two
  // halves go in together or not at all: see designSpot in game.js.)
  let groups = 0;
  const door = (a, y, b) => {
    const g = ++groups;
    cells.set(`${a},${y},${b}`, [a, y, b, f(DOOR, 0, 1, DOOR_OPEN), g]);
    cells.set(`${a},${y + 1},${b}`, [a, y + 1, b, f(DOOR, 0, 1, DOOR_OPEN | DOOR_TOP), g]);
  };
  // A bed: its head at (a, b0), its foot at (a, b1).
  const bed = (a, y, b0, b1) => {
    const g = ++groups, db = Math.sign(b1 - b0);
    cells.set(`${a},${y},${b0}`, [a, y, b0, f(BED, 0, db), g]);
    cells.set(`${a},${y},${b1}`, [a, y, b1, f(BED, 0, db, BED_FOOT), g]);
  };
  // Stairs: n steps from (a, y, b), climbing along (da, db), with support blocks under them.
  const stairs = (a, y, b, da, db, n, support) => {
    for (let i = 0; i < n; i++) {
      const ca = a + da * i, cb = b + db * i;
      put(ca, y + i, cb, f(STAIRS, -da, -db));
      box(ca, ca, y, y + i - 1, cb, cb, support);
    }
  };
  // A picture on the wall: in the cell in front of the wall, facing (da, db) into the room.
  const pic = (a, y, b, da, db, design) => put(a, y, b, f(PAINTING, da, db, design << 2));
  // A floor (Wood Floor, Red Carpet: flat), laid under whatever stands there when it's done.
  const floors = new Map();
  const floor = (a0, a1, b0, b1, y, v) => {
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) floors.set(`${a},${y},${b}`, [a, y, b, v]);
  };
  const list = () => {
    for (const [key, [a, y, b, v]] of floors) {
      const c = cells.get(key);
      if (!c) cells.set(key, [a, y, b, v]);
      else if (FLOORABLE.has(typeof c[3] === 'object' ? c[3].id : c[3])) c[3] = { ...(typeof c[3] === 'object' ? c[3] : f(c[3], 0, 0)), floor: v };
    }
    return [...cells.values()];
  };
  return { cells, put, hole, box, walls, door, bed, stairs, pic, floor, list };
}

// (Since v1.27 they're all bigger, with more inside. Same order as before: the blueprints point
// at them by number.)
const DESIGNS = [
  // 0. A two-floor house with a pointy roof: downstairs a living room and a kitchen, stairs up to
  // a bedroom for two.
  r => {
    const k = kit(), wall = pick([BRICK, PLANKS, PINK, SKY, MINT, YELLOW, MARBLE], r);
    k.walls(-5, 5, 0, 7, 0, 9, wall);
    k.box(-5, 5, 4, 4, 0, 9, PLANKS); // (the upstairs floor)
    for (const y of [1, 5]) {
      for (const b of [2, 3, 6, 7]) for (const a of [-5, 5]) k.box(a, a, y, y + 1, b, b, GLASS); // side windows
      for (const a of [-4, -3, 3, 4]) k.box(a, a, y, y + 1, 0, 0, GLASS); // front windows
    }
    for (let s = 0; s < 6; s++) k.box(-6 + s, 6 - s, 8 + s, 8 + s, -1, 10, ROOF); // the roof
    for (const b of [0, 9]) {
      k.box(-5, 5, 8, 12, b, b, wall); // (the pointy ends)
      for (let s = 0; s < 5; s++) for (let a = -5; a <= 5; a++) if (Math.abs(a) > 4 - s) k.hole(a, 8 + s, b);
    }
    k.box(3, 3, 8, 14, 6, 6, BRICK); // a chimney
    k.door(0, 0, 0);
    k.floor(-4, 4, 1, 8, 0, WOOD_FLOOR);
    // The stairs up (the right-hand wall), and a gap in the upstairs floor over them.
    k.stairs(4, 0, 2, 0, 1, 4, PLANKS);
    for (let b = 1; b <= 5; b++) k.hole(4, 4, b);
    // The living room: a couch, a coffee table, a lamp, the fish tank, a picture.
    for (const a of [-3, -2, -1]) k.put(a, 0, 8, f(COUCH, 0, -1));
    k.put(-2, 0, 6, TABLE);
    k.put(-2, 1, 6, CANDLE);
    k.put(-4, 0, 8, FLOOR_LAMP);
    k.put(-4, 0, 5, FISH_TANK);
    k.pic(-2, 2, 8, 0, -1, 1);
    k.put(-2, 0, 1, FLOWER_POT);
    k.put(2, 0, 1, FLOWER_POT);
    // The kitchen: a table for four.
    k.put(2, 0, 7, TABLE);
    k.put(2, 1, 7, TABLE_LAMP);
    k.put(1, 0, 7, f(CHAIR, 1, 0));
    k.put(3, 0, 7, f(CHAIR, -1, 0));
    k.put(2, 0, 6, f(CHAIR, 0, 1));
    k.put(2, 0, 8, f(CHAIR, 0, -1));
    k.box(4, 4, 0, 1, 8, 8, BOOKSHELF);
    k.put(0, 3, 4, CEILING_LIGHT);
    // Upstairs: two beds and teddies, a desk, a bookshelf, a picture.
    k.bed(-4, 5, 8, 7);
    k.bed(-2, 5, 8, 7);
    k.put(-3, 5, 8, f(TEDDY, 0, -1));
    k.put(-1, 5, 8, TABLE_LAMP);
    k.put(1, 5, 8, f(DESK, 0, -1));
    k.put(1, 5, 7, f(OFFICE_CHAIR, 0, 1));
    k.box(-4, -4, 5, 6, 1, 1, BOOKSHELF);
    k.pic(2, 6, 8, 0, -1, 2);
    k.put(-1, 5, 2, f(TEDDY, 1, 0));
    k.put(0, 7, 5, CEILING_LIGHT);
    return k.list();
  },
  // 1. A castle: high walls with battlements, a tower in each corner, a big gate, and inside the
  // courtyard a red carpet up to the king's chair between two statues, and two feast tables.
  r => {
    const k = kit(), wall = r() < 0.5 ? STONE : COBBLE, flag = pick(BRIGHT, r);
    k.walls(-7, 7, 0, 5, 0, 14, wall);
    for (let a = -7; a <= 7; a += 2) for (const b of [0, 14]) k.put(a, 6, b, wall);
    for (let b = 0; b <= 14; b += 2) for (const a of [-7, 7]) k.put(a, 6, b, wall);
    for (const a of [-7, 5]) for (const b of [0, 12]) {
      k.box(a, a + 2, 0, 9, b, b + 2, wall);
      for (const [da, db] of [[0, 0], [2, 0], [0, 2], [2, 2]]) k.put(a + da, 10, b + db, wall);
      k.box(a + 1, a + 1, 10, 12, b + 1, b + 1, LOG); // (a flagpole on each tower...)
      k.box(a + 2, a + 3, 11, 12, b + 1, b + 1, flag); // (...and its flag)
    }
    for (let a = -1; a <= 1; a++) for (let y = 0; y <= 3; y++) k.hole(a, y, 0); // the gate
    for (let a = -2; a <= 2; a++) k.put(a, 4, 0, GOLD); // (gold over it)
    // Inside.
    k.floor(0, 0, 1, 12, 0, CARPET);
    k.put(0, 0, 13, f(CHAIR, 0, -1));
    for (const a of [-1, 1]) k.put(a, 0, 13, f(STATUE, 0, -1));
    for (const s of [-1, 1]) {
      k.box(4 * s, 4 * s, 0, 0, 4, 8, TABLE);
      for (let b = 4; b <= 8; b++) {
        k.put(4 * s - 1, 0, b, f(CHAIR, 1, 0));
        k.put(4 * s + 1, 0, b, f(CHAIR, -1, 0));
        if (b % 2 === 0) k.put(4 * s, 1, b, CANDLE);
      }
      for (const b of [3, 7, 11]) k.put(6 * s, 0, b, LANTERN);
      k.put(2 * s, 0, 1, FLOWER_POT);
    }
    return k.list();
  },
  // 2. A tall glass tower, a different room on every floor (stairs up from each to the next): the
  // hall, an office, a bedroom, a living room... and a rainbow on top.
  r => {
    const k = kit(), wall = pick([CONCRETE, MARBLE, BLUE, SKY], r), floors = 3 + Math.floor(r() * 3);
    for (let fl = 0; fl < floors; fl++) {
      const y = fl * 4; // (where this floor's things stand)
      k.walls(-3, 3, y, y + 2, 0, 6, (a, yy, b) => (yy === y || (Math.abs(a) === 3 && (b === 0 || b === 6)) ? wall : GLASS));
      k.box(-3, 3, y + 3, y + 3, 0, 6, wall); // (the floor above)
      if (fl < floors - 1) {
        k.stairs(2, y, 1, 0, 1, 3, wall);
        for (let b = 1; b <= 3; b++) k.hole(2, y + 3, b);
      }
      k.put(0, y + 2, 3, CEILING_LIGHT);
      const room = fl === 0 ? 0 : 1 + ((fl - 1) % 3);
      if (room === 0) { // the hall
        k.put(-1, y, 4, f(DESK, 0, -1));
        k.put(-1, y, 5, f(OFFICE_CHAIR, 0, -1));
        k.put(-2, y, 1, WATER_COOLER);
        k.put(1, y, 5, FLOWER_POT);
        k.put(-2, y, 5, FLOWER_POT);
      } else if (room === 1) { // an office
        for (const a of [-2, 0]) {
          k.put(a, y, 5, f(DESK, 0, -1));
          k.put(a, y + 1, 5, f(COMPUTER, 0, -1));
          k.put(a, y, 4, f(OFFICE_CHAIR, 0, 1));
        }
        k.put(-2, y, 1, FILING);
        k.put(0, y, 1, WATER_COOLER);
      } else if (room === 2) { // a bedroom
        k.bed(-2, y, 5, 4);
        k.put(-1, y, 5, TABLE_LAMP);
        k.put(0, y, 5, f(TEDDY, 0, -1));
        k.put(-2, y, 1, BOOKSHELF);
        k.put(0, y, 1, FLOWER_POT);
      } else { // a living room
        for (const b of [2, 3, 4]) k.put(-2, y, b, f(COUCH, 1, 0));
        k.put(0, y, 3, TABLE);
        k.put(0, y + 1, 3, CANDLE);
        k.put(1, y, 5, FISH_TANK);
        k.put(-2, y, 5, FLOOR_LAMP);
      }
    }
    const top = floors * 4;
    k.box(-3, 3, top - 1, top - 1, 0, 6, RAINBOW);
    k.box(0, 0, top, top + 2, 3, 3, GOLD);
    k.door(0, 0, 0);
    return k.list();
  },
  // 3. A big red barn with a hay loft (stairs up to it), hay bales, and a table for the farmer.
  () => {
    const k = kit();
    k.walls(-5, 5, 0, 5, 0, 10, RED);
    for (let s = 0; s < 6; s++) k.box(-6 + s, 6 - s, 6 + s, 6 + s, -1, 11, s === 5 ? PLANKS : ROOF);
    for (const b of [0, 10]) {
      k.box(-5, 5, 6, 10, b, b, RED);
      for (let s = 0; s < 5; s++) for (let a = -5; a <= 5; a++) if (Math.abs(a) > 4 - s) k.hole(a, 6 + s, b);
    }
    k.box(-2, 2, 4, 4, 0, 0, MARBLE); // (white trim over the door)
    for (const a of [-3, 3]) k.box(a, a, 2, 3, 0, 0, GLASS); // (and two little windows)
    for (let a = -1; a <= 1; a++) for (let y = 0; y <= 3; y++) k.hole(a, y, 0);
    // The hay loft, and the stairs up.
    k.box(-4, 4, 3, 3, 6, 9, PLANKS);
    k.stairs(4, 0, 3, 0, 1, 3, PLANKS);
    for (const [a, b] of [[-3, 8], [-2, 8], [-1, 8], [-3, 9], [-2, 9], [0, 9], [1, 9], [2, 8]]) k.put(a, 4, b, f(HAY, 0, -1));
    k.put(3, 4, 9, LANTERN);
    // Downstairs.
    for (const [a, b] of [[-4, 1], [-4, 2], [-3, 1], [-4, 5], [-4, 4], [4, 1]]) k.put(a, 0, b, f(HAY, 0, -1));
    k.put(-1, 0, 5, PICNIC);
    k.put(1, 0, 5, f(CHAIR, -1, 0));
    k.put(2, 0, 2, LANTERN);
    k.put(-2, 0, 2, LANTERN);
    return k.list();
  },
  // 4. A lighthouse: red and white stripes, a bedroom for the keeper at the bottom, a balcony and
  // a glass room with the big light at the top.
  () => {
    const k = kit();
    for (let y = 0; y < 15; y++) k.walls(-2, 2, y, y, 0, 4, Math.floor(y / 3) % 2 ? MARBLE : RED);
    for (const y of [5, 10]) k.put(0, y, 0, GLASS);
    k.box(-3, 3, 15, 15, -1, 5, MARBLE);
    for (let a = -3; a <= 3; a++) for (const b of [-1, 5]) k.put(a, 16, b, RED); // (a low wall round the balcony)
    for (let b = -1; b <= 5; b++) for (const a of [-3, 3]) k.put(a, 16, b, RED);
    k.walls(-2, 2, 16, 18, 0, 4, GLASS);
    k.put(0, 16, 2, LAMP);
    k.put(0, 17, 2, LAMP);
    k.box(-2, 2, 19, 19, 0, 4, RED);
    k.box(-1, 1, 20, 20, 1, 3, RED);
    k.put(0, 21, 2, GOLD);
    k.door(0, 0, 0);
    k.floor(-1, 1, 1, 3, 0, WOOD_FLOOR);
    k.bed(-1, 0, 3, 2);
    k.put(1, 0, 3, TABLE_LAMP);
    k.put(1, 0, 2, f(CHAIR, -1, 0));
    k.put(0, 0, 3, f(TEDDY, 0, -1));
    k.put(1, 0, 1, FLOWER_POT);
    return k.list();
  },
  // 5. A rainbow palace: every row a different color, a golden pointy roof and pink towers; inside
  // a ballroom with a chandelier, a red carpet up to the queen's chair, a piano, couches.
  () => {
    const k = kit();
    RAINBOW_ROWS.forEach((v, y) => k.walls(-6, 6, y, y, 0, 10, v));
    for (let s = 0; s < 6; s++) k.box(-6 + s, 6 - s, 7 + s, 7 + s, s, 10 - s, GOLD);
    for (const a of [-6, 6]) for (const b of [0, 10]) k.box(a, a, 7, 10, b, b, PINK);
    for (let a = -1; a <= 1; a++) for (let y = 0; y <= 2; y++) k.hole(a, y, 0);
    for (const a of [-4, -3, 3, 4]) k.box(a, a, 2, 4, 0, 0, GLASS);
    for (const b of [3, 7]) for (const a of [-6, 6]) k.box(a, a, 2, 4, b, b, GLASS);
    k.floor(0, 0, 1, 8, 0, CARPET);
    k.put(0, 0, 9, f(CHAIR, 0, -1));
    for (const a of [-1, 1]) k.put(a, 0, 9, f(STATUE, 0, -1));
    k.put(0, 6, 5, CHANDELIER);
    k.put(4, 0, 8, f(PIANO, -1, 0));
    for (let b = 3; b <= 6; b++) k.put(-5, 0, b, f(COUCH, 1, 0));
    k.put(-3, 0, 4, TABLE);
    k.put(-3, 1, 4, CANDLE);
    for (const a of [-5, 5]) k.box(a, a, 0, 1, 9, 9, BOOKSHELF);
    for (const a of [-3, 3]) k.put(a, 0, 9, f(TEDDY, 0, -1));
    k.pic(-5, 3, 5, 1, 0, 3);
    k.pic(5, 3, 5, -1, 0, 0);
    for (const a of [-2, 2]) k.put(a, 0, 1, FLOWER_POT);
    k.put(5, 0, 1, FISH_TANK);
    return k.list();
  },
  // 6. A café with a striped awning: four little tables with candles, a counter at the back with
  // flowers on it, bookshelves, lights.
  r => {
    const k = kit(), wall = pick([YELLOW, MINT, PINK, SKY], r), stripe = pick([RED, BLUE, GREEN, PURPLE], r);
    k.walls(-5, 5, 0, 4, 0, 8, wall);
    k.box(-4, 4, 1, 3, 0, 0, GLASS);
    for (const b of [3, 5]) for (const a of [-5, 5]) k.box(a, a, 1, 3, b, b, GLASS);
    k.box(-5, 5, 5, 5, 0, 8, wall);
    k.box(-5, 5, 4, 4, -1, -1, a => (a % 2 ? stripe : MARBLE)); // the awning
    k.box(-5, 5, 3, 3, -2, -2, a => (a % 2 ? stripe : MARBLE));
    k.box(-3, 3, 6, 6, 0, 0, stripe); // (the sign)
    k.door(0, 0, 0);
    k.floor(-4, 4, 1, 7, 0, WOOD_FLOOR);
    for (const a of [-3, 3]) for (const b of [2, 5]) {
      k.put(a, 0, b, TABLE);
      k.put(a, 1, b, CANDLE);
      k.put(a - 1, 0, b, f(CHAIR, 1, 0));
      k.put(a + 1, 0, b, f(CHAIR, -1, 0));
    }
    k.box(-2, 2, 0, 0, 7, 7, PLANKS); // (the counter)
    k.put(-1, 1, 7, FLOWER_POT);
    k.put(1, 1, 7, TABLE_LAMP);
    for (const a of [-4, 4]) k.box(a, a, 0, 1, 7, 7, BOOKSHELF);
    for (const a of [-2, 2]) k.put(a, 4, 4, CEILING_LIGHT);
    k.pic(0, 2, 7, 0, -1, 1);
    return k.list();
  },
  // 7. A treehouse: stairs up the side to a platform, and a little house in the leaves with two
  // beds, a teddy, a bookshelf and a lamp. (And a bouncy pad down below.)
  () => {
    const k = kit();
    k.box(0, 0, 0, 7, 4, 4, LOG);
    for (const a of [-4, 4]) for (const b of [0, 8]) k.box(a, a, 0, 7, b, b, LOG);
    k.box(-4, 4, 8, 8, 0, 8, PLANKS);
    k.put(5, 8, 8, PLANKS);
    k.stairs(5, 0, 0, 0, 1, 8, LOG); // (up the side, toward the back)
    k.walls(-3, 3, 9, 11, 1, 7, PLANKS);
    for (const a of [-1, 0, 1]) k.put(a, 10, 1, GLASS);
    for (const b of [3, 4, 5]) for (const a of [-3, 3]) k.put(a, 10, b, GLASS);
    k.box(-5, 5, 12, 13, -1, 9, LEAVES);
    k.box(-4, 4, 14, 14, 0, 8, LEAVES);
    k.box(-2, 2, 15, 15, 2, 6, LEAVES);
    k.door(0, 9, 7); // (round the back: the stairs come up there)
    k.bed(-2, 9, 2, 3);
    k.bed(2, 9, 2, 3);
    k.put(0, 9, 2, f(TEDDY, 0, 1));
    k.put(2, 9, 6, BOOKSHELF);
    k.put(-2, 9, 6, TABLE_LAMP);
    k.put(-2, 9, 5, FLOWER_POT);
    k.box(-2, -1, 0, 0, -2, -1, BOUNCE);
    return k.list();
  },
  // 8. A big igloo, with a tunnel in, ice windows, and inside a bed, a table with a candle,
  // lanterns and a teddy keeping warm.
  () => {
    const k = kit();
    for (let a = -5; a <= 5; a++) for (let y = 0; y <= 5; y++) for (let b = 0; b <= 10; b++) {
      const d = Math.hypot(a, y * 1.15, b - 5);
      if (d <= 4.7 && d >= 3.7) k.put(a, y, b, SNOW);
    }
    for (let b = -2; b <= 1; b++) {
      for (const a of [-1, 1]) k.box(a, a, 0, 1, b, b, SNOW);
      k.put(0, 2, b, SNOW);
      for (let y = 0; y <= 1; y++) k.hole(0, y, b);
    }
    for (const [a, b] of [[4, 5], [-4, 5], [0, 9]]) k.put(a, 1, b, ICE);
    k.bed(2, 0, 7, 6);
    k.put(-2, 0, 7, TABLE);
    k.put(-2, 1, 7, CANDLE);
    k.put(-1, 0, 7, f(CHAIR, -1, 0));
    k.put(-3, 0, 5, f(TEDDY, 1, 0));
    for (const a of [-2, 2]) k.put(a, 0, 3, LANTERN);
    return k.list();
  },
  // 9. A windmill: a brick tower, a pointy roof and big sails; inside, the miller's table and
  // chair, a bed, hay and a lantern.
  () => {
    const k = kit();
    k.walls(-2, 2, 0, 9, 0, 4, BRICK);
    for (const y of [3, 6]) k.put(0, y, 0, GLASS);
    for (const y of [2, 5]) for (const a of [-2, 2]) k.put(a, y, 2, GLASS);
    k.box(-2, 2, 10, 10, 0, 4, ROOF);
    k.box(-1, 1, 11, 11, 1, 3, ROOF);
    k.put(0, 12, 2, ROOF);
    k.put(0, 8, -1, LOG);
    for (let i = 1; i <= 7; i++) for (const [a, y] of [[0, 8 + i], [0, 8 - i], [i, 8], [-i, 8]]) if (y >= 3) k.put(a, y, -1, MARBLE); // (not down in front of the door)
    k.door(0, 0, 0);
    k.floor(-1, 1, 1, 3, 0, WOOD_FLOOR);
    k.bed(-1, 0, 3, 2);
    k.put(1, 0, 3, TABLE);
    k.put(1, 1, 3, CANDLE);
    k.put(1, 0, 2, f(CHAIR, 0, 1));
    k.put(-1, 0, 1, f(HAY, 0, -1));
    k.put(1, 0, 1, LANTERN);
    return k.list();
  },
  // 10. A big rocket, ready for blast-off: walk in, and there are two seats at the controls.
  () => {
    const k = kit();
    for (let y = 0; y < 16; y++) for (let a = -2; a <= 2; a++) for (let b = 0; b <= 4; b++) {
      const d = Math.hypot(a, b - 2);
      if (d <= 2.3 && d > 1.45) k.put(a, y, b, y === 4 || y === 11 ? RED : MARBLE);
    }
    for (const y of [3, 9, 13]) k.put(0, y, 0, GLASS);
    k.box(-1, 1, 16, 16, 1, 3, RED);
    k.box(-2, 2, 15, 15, 1, 3, RED);
    k.box(-1, 1, 15, 15, 0, 4, RED);
    k.box(0, 0, 17, 18, 2, 2, RED);
    k.put(0, 19, 2, GOLD);
    for (const [a, b] of [[-3, 2], [3, 2], [0, 5]]) k.box(a, a, 0, 3, b, b, RED);
    for (const [a, b] of [[-4, 2], [4, 2], [0, 6]]) k.box(a, a, 0, 1, b, b, RED);
    k.door(0, 0, 0);
    for (const a of [-1, 1]) k.put(a, 0, 2, f(OFFICE_CHAIR, 0, 1));
    k.put(0, 0, 3, f(COMPUTER, 0, -1));
    k.put(0, 5, 2, CEILING_LIGHT);
    return k.list();
  },
  // 11. A pirate ship: two masts with big sails, cannons, the captain's chair on deck, and a cabin
  // at the back with a bed and the treasure.
  () => {
    const k = kit();
    k.box(-1, 1, 0, 0, 2, 14, PLANKS); // (the keel)
    k.box(-2, 2, 1, 1, 1, 15, PLANKS); // (the deck)
    for (let b = 1; b <= 15; b++) for (const a of [-3, 3]) k.box(a, a, 1, 2, b, b, PLANKS);
    k.box(-2, 2, 1, 3, 0, 0, PLANKS); // (the bow)
    k.box(-1, 1, 2, 4, -1, -1, PLANKS);
    k.box(-3, 3, 1, 3, 16, 16, PLANKS);
    for (const b of [5, 9]) for (const a of [-3, 3]) k.put(a, 2, b, BLACK); // (cannons)
    // The cabin at the back.
    k.walls(-2, 2, 2, 4, 12, 15, PLANKS);
    k.box(-3, 3, 5, 5, 11, 16, PLANKS);
    for (let a = -3; a <= 3; a++) k.put(a, 6, 11, PLANKS);
    k.put(0, 3, 15, GLASS);
    k.door(0, 2, 12);
    k.bed(-1, 2, 14, 13);
    k.put(1, 2, 14, GOLD);
    k.put(1, 3, 14, GOLD);
    k.put(1, 2, 13, LANTERN);
    // The masts, sails and flag.
    for (const b of [4, 8]) {
      k.box(0, 0, 2, 13, b, b, LOG);
      k.box(-3, 3, 6, 11, b, b, a => (a === 0 ? LOG : MARBLE));
    }
    k.box(1, 3, 12, 13, 4, 4, BLACK);
    k.put(0, 2, 10, f(CHAIR, 0, -1));
    k.put(1, 2, 2, LANTERN);
    k.put(-1, 2, 2, LANTERN);
    return k.list();
  },
  // 12. A pagoda: four red floors, green roofs, a golden top; inside, two low tables with
  // cushions round them, lanterns, pictures and flowers.
  () => {
    const k = kit();
    for (let t = 0; t < 4; t++) {
      const s = 5 - t, y = t * 4;
      k.walls(-s, s, y, y + 2, 5 - s, 5 + s, RED);
      k.box(-s - 1, s + 1, y + 3, y + 3, 4 - s, 6 + s, GREEN);
      for (const a of [-s - 1, s + 1]) for (const b of [4 - s, 6 + s]) k.put(a, y + 4, b, GOLD);
    }
    k.box(0, 0, 16, 18, 5, 5, GOLD);
    for (const a of [-3, 3]) k.box(a, a, 1, 1, 0, 0, GLASS);
    k.door(0, 0, 0);
    k.floor(-4, 4, 1, 9, 0, WOOD_FLOOR);
    for (const s of [-1, 1]) {
      const a = 2 * s;
      k.put(a, 0, 6, TABLE);
      k.put(a, 1, 6, CANDLE);
      k.put(a, 0, 5, f(CHAIR, 0, 1));
      k.put(a, 0, 7, f(CHAIR, 0, -1));
      k.put(a + s, 0, 6, f(CHAIR, -s, 0));
      for (const b of [1, 9]) k.put(4 * s, 0, b, LANTERN);
      k.pic(4 * s, 1, 5, -s, 0, 2);
      k.put(s, 0, 9, FLOWER_POT);
    }
    k.put(0, 0, 9, BOOKSHELF);
    return k.list();
  },
  // 13. A giant robot (bigger).
  () => {
    const k = kit();
    for (const a of [-3, 2]) k.box(a, a + 1, 0, 5, 1, 3, METAL);
    for (const a of [-3, 2]) k.box(a, a + 1, 0, 0, 0, 0, METAL); // (toes)
    k.box(-3, 3, 6, 12, 0, 4, METAL);
    k.box(-1, 1, 9, 10, 0, 0, SKY);
    k.put(0, 8, 0, RED);
    for (const s of [-1, 1]) {
      k.box(4 * s, 4 * s, 7, 12, 1, 3, METAL);
      k.box(4 * s, 4 * s, 5, 6, 2, 2, BLUE); // (hands)
    }
    k.box(-2, 2, 13, 16, 0, 4, METAL);
    k.put(-1, 15, 0, DIAMOND);
    k.put(1, 15, 0, DIAMOND);
    k.box(-1, 1, 14, 14, 0, 0, RED);
    k.box(0, 0, 17, 18, 2, 2, METAL);
    k.put(0, 19, 2, RED);
    return k.list();
  },
  // 14. A big wheel, in every color, with seats round it.
  () => {
    const k = kit(), R = 8, C = 10;
    for (let y = 0; y <= C; y++) {
      const a = Math.round(4 - (4 * y) / C);
      for (const s of [-1, 1]) for (const b of [0, 2]) k.put(s * a, y, b, METAL);
    }
    for (let i = 0; i < 96; i++) {
      const ang = (i / 96) * Math.PI * 2, a = Math.round(Math.cos(ang) * R), y = C + Math.round(Math.sin(ang) * R);
      k.put(a, y, 1, RAINBOW_ROWS[Math.floor((i / 96) * RAINBOW_ROWS.length)]);
    }
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      for (let r = 1; r < R; r++) k.put(Math.round(Math.cos(ang) * r), C + Math.round(Math.sin(ang) * r), 1, METAL);
      const a = Math.round(Math.cos(ang) * (R + 1)), y = C + Math.round(Math.sin(ang) * (R + 1));
      if (y >= 0 && !k.cells.has(`${a},${y},1`)) k.put(a, y, 1, f(CHAIR, 0, -1));
    }
    k.put(0, C, 1, GOLD);
    return k.list();
  },
];

// Blueprints (since v1.19): buildings you can buy (Architect Archie, at the Build Park) and build
// with a click, as many times as you like. id -> [design, name, icon, price].
export const BLUEPRINTS = {
  house: [0, 'Cottage', '🏠', 60],
  igloo: [8, 'Igloo', '⛄', 70],
  shop: [6, 'Corner Shop', '🏪', 90],
  barn: [3, 'Red Barn', '🐄', 110],
  treehouse: [7, 'Treehouse', '🌳', 130],
  windmill: [9, 'Windmill', '🌬️', 150],
  lighthouse: [4, 'Lighthouse', '🗼', 170],
  tower: [2, 'Glass Tower', '🏢', 200],
  pagoda: [12, 'Pagoda', '🏯', 230],
  rocket: [10, 'Rocket', '🚀', 260],
  robot: [13, 'Giant Robot', '🤖', 280],
  pirate: [11, 'Pirate Ship', '🏴‍☠️', 300],
  castle: [1, 'Castle', '🏰', 350],
  palace: [5, 'Rainbow Palace', '🌈', 400],
  wheel: [14, 'Big Wheel', '🎡', 450],
};
export const blueprintItem = id => `bp_${id}`;

// How big a design is (for the outline that shows where it'll go): its across, up and ahead
// ranges, [a0, a1, y0, y1, b0, b1].
const SIZES = new Map();
export function designSize(design) {
  if (!SIZES.has(design)) {
    const cells = DESIGNS[design % DESIGNS.length](() => 0.5);
    const r = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
    for (const [a, y, b] of cells) {
      r[0] = Math.min(r[0], a); r[1] = Math.max(r[1], a);
      r[2] = Math.min(r[2], y); r[3] = Math.max(r[3], y);
      r[4] = Math.min(r[4], b); r[5] = Math.max(r[5], b);
    }
    SIZES.set(design, r);
  }
  return SIZES.get(design);
}

// Which way "across" and "ahead" go in the world, facing along yaw: [sx, sz, ax, az].
export function designAxes(yaw) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const alongZ = Math.abs(fz) >= Math.abs(fx);
  return alongZ ? [1, 0, 0, Math.sign(fz) || 1] : [0, 1, Math.sign(fx) || 1, 0];
}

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
  // A picnic: a table, with flowers by it.
  () => {
    const k = kit();
    k.put(0, 0, 1, f(PICNIC, 0, -1));
    for (const a of [-1, 1]) k.put(a, 0, 1, FLOWER_POT);
    return k.list();
  },
];

export const TOY_DESIGNS = DESIGNS.length, LITTLE_TOYS = TOYS.length;
export const MAX_TOYS = 12; // buildings for now (on unclaimed land): the oldest pops first
export const TOY_REACH = 12; // how far from the toddler a building can start

// The cells of one building (or, little, a toy): [[x, y, z, block], ...], its front middle at (x, y, z), facing the
// way yaw looks (its front toward the toddler).
export function toyCells(design, x, y, z, yaw, r = Math.random, little = false) {
  const list = little ? TOYS : DESIGNS;
  return turnCells(list[design % list.length](r), x, y, z, yaw);
}
// One of the buildings as it's drawn (not turned any way yet).
export const drawDesign = (design, r = () => 0.5) => DESIGNS[design % DESIGNS.length](r);
// Cells as they're drawn, put in the world: their front middle at (x, y, z), facing the way yaw looks.
export function turnCells(cells, x, y, z, yaw) {
  const [sx, sz, ax, az] = designAxes(yaw);
  // (A facing block turns with the building; g: its group, for a door's two halves or a bed.)
  const block = v => {
    if (typeof v !== 'object') return v;
    // (A railing: along which sides of its cell. In blocks.js the bits go -z, +x, +z, -x.)
    if (v.rails) return v.id | (v.rails.reduce((m, [da, db]) => m | [4, 2, 1, 8][faceDir(da * sx + db * ax, da * sz + db * az)], 0) << 8);
    const facing = v.da || v.db ? faceDir(v.da * sx + v.db * ax, v.da * sz + v.db * az) : 0, item = v.id | ((facing | v.m) << 8);
    return v.floor ? item + v.floor * 65536 : item; // (stack: see blocks.js)
  };
  return cells.filter(c => c[3]).map(([a, up, b, v, g]) => {
    const cell = [x + a * sx + b * ax, y + up, z + a * sz + b * az, block(v)];
    if (g) cell.push(g);
    return cell;
  });
}
