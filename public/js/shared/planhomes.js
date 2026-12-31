// The homes the builders can build (buildplans.js), every one with a whole furnished inside: beds,
// TVs that work, kitchens, bathrooms, a fire to sit by. Drawn with plankit.js: across (0 in the
// middle), up, ahead (0 at the front). o: your choices: s (its size), floors, wall, trim, glow.
import {
  BLACK, BOUNCE, BRICK, CARPET, CEILING, CHAIR, CHANDELIER, COBBLE, CONCRETE, COUCH, DIRT, E, FALLS, FLOWERS, GOLD, GRASS, GREEN, LADDER, LAMP, LANTERN, LEAVES, LOG, MARBLE, METAL, MINT, N, NEON_BLUE,
  NEON_GREEN, NEON_PINK, ORANGE, PANE, PAVING, PICNIC, PINE, PINK, PLANKS, POT, PUMPKIN, PURPLE, RAINBOW, RED, S, SAND, SHELF, SKY, SLIDE, SNOW, STAIRS, STATUE, STONE, TABLE, TABLE_LAMP, TEDDY, TILES, TINTED, TORCH,
  UMBRELLA, W, WATER, WOOD, YELLOW, any, ball, brick, clamp, f, fourRooms, gable, gableAcross, lathe, limb, mix, spot, windows,
} from './plankit.js';

const H = 5; // a floor of a house: four blocks of room, and the floor over it

// A campfire you can sit round.
function campfire(k, a, b, y = 0) {
  k.put(a, y, b, LOG);
  for (const [da, db] of [N, S, E, W]) k.put(a + da, y, b + db, COBBLE);
  for (const [da, db] of [N, S, E, W]) k.put(a + da * 3, y, b + db * 3, f(COUCH, -da, -db));
}
// A swing (it swings).
function swing(k, a, b, y = 0) {
  for (const s of [0, 2]) k.box(a + s, a + s, y, y + 3, b, b, LOG);
  k.put(a + 1, y + 3, b, LOG);
}
const trampoline = (k, a, b, y = 0) => k.box(a, a + 2, y, y, b, b + 2, BOUNCE);
// A dance floor: it flashes, and G on it starts a party.
function dance(k, a, b, y = 0) {
  k.box(a - 1, a + 1, y, y, b - 1, b + 1, TILES);
  k.put(a, y, b, LAMP);
}
// A fence of hedges round a garden (open where the path goes), with lights on it.
function hedge(k, a0, a1, b0, b1, gapw = 1) {
  for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
    if (a !== a0 && a !== a1 && b !== b0 && b !== b1) continue;
    if ((b === b0 && Math.abs(a) <= gapw) || !k.free(a, 0, b)) continue;
    k.put(a, 0, b, LEAVES);
    if ((a === a0 || a === a1) && (b === b0 || b === b1)) k.put(a, 1, b, LANTERN);
  }
}
const flowerBed = (k, a0, a1, b0, b1, d = 0.7) => {
  for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) if (k.free(a, 0, b) && spot(a, 3, b) < d) k.put(a, 0, b, FLOWERS);
};

export const HOMES = {
  // A big family house: a porch with a balcony over it, a room for everything, a den up in the
  // roof, and (M and L) a garden at the back with a pool, a trampoline and swings.
  house(k, o) {
    const [w, d, b0] = [[7, 11, 4], [9, 14, 5], [12, 17, 7]][o.s], b1 = b0 + d, n = o.floors, top = n * H, mid = (b0 + b1) >> 1;
    const kinds = [['living', 'kitchen', 'dining', 'bath'], ['bedroom', 'kids', 'games', 'bath'], ['bedroom', 'cinema', 'office', 'library']];
    for (let i = 0; i < n; i++) {
      const y = i * H;
      k.walls(-w, w, y, y + 3, b0, b1, (a, u) => (u === 0 ? COBBLE : o.wall));
      k.box(-w, w, y + 4, y + 4, b0, b1, (a, u, b) => (a === -w || a === w || b === b0 || b === b1 ? o.trim : PLANKS));
      for (const a of [-w, w]) for (const b of [b0, b1]) k.box(a, a, y, y + 3, b, b, LOG);
    }
    for (let i = 0; i < n; i++) {
      const y = i * H, opt = { frame: o.trim, wide: o.s ? 3 : 2, gapw: 2 };
      k.gate(0, y, b0);
      if (!i) k.gate(0, y, b1);
      for (const [a0, a1] of [[-w, -2], [2, w]]) for (const [b, out] of [[b0, S], [b1, N]]) windows(k, a0, a1, b, b, y + 1, 2, { ...opt, box: i ? LEAVES : 0, out });
      for (const [a, out] of [[-w, W], [w, E]]) for (const [q0, q1] of [[b0, mid], [mid, b1]]) windows(k, a, a, q0, q1, y + 1, 2, { ...opt, out });
      fourRooms(k, { a0: -w, a1: w, b0, b1, y, h: H, kinds: kinds[i], wall: o.wall === PLANKS ? MARBLE : PLANKS, up: i < n - 1 || o.s > 0 });
    }
    // The roof, with a pointy window over the front door, and a den inside it.
    const ridge = gableAcross(k, -w, w, b0, b1, top, o.trim, o.wall, { edge: LOG });
    for (const a of [-w, w]) k.box(a, a, top + 1, top + 2, mid - 1, mid + 1, PANE);
    const g = o.s ? 4 : 3, peak = gable(k, -g, g, b0 - 1, mid - 2, top, o.trim, o.wall, { edge: LOG, over: 0 });
    k.clear(-g + 2, g - 2, top, top + 1, b0 + 1, mid);
    k.box(-1, 1, top + 1, top + 2, b0 - 1, b0 - 1, PANE);
    k.put(0, peak - 1, b0 - 2, LANTERN);
    if (o.s) {
      k.room('kids', -w + 1, -2, b0 + 4, b1 - 4, top, W, { h: 3 });
      k.room('games', 3, w - 1, b0 + 4, b1 - 4, top, E, { h: 3 });
      k.put(0, top + 3, mid, CEILING);
    }
    k.box(w - 3, w - 2, top, ridge + 2, b1 - 4, b1 - 4, BRICK); // the chimney
    k.put(w - 3, ridge + 3, b1 - 4, STONE);
    // The porch: posts, a lamp each side, somewhere to sit, and the balcony on top.
    const p = o.s ? 5 : 4;
    k.floor(-p, p, b0 - 3, b0 - 1, 0, WOOD);
    for (const a of [-p, p]) for (const b of [b0 - 3]) k.box(a, a, 0, 3, b, b, LOG);
    k.box(-p, p, 4, 4, b0 - 3, b0 - 1, o.trim);
    if (n > 1) k.rails(-p, p, 5, b0 - 3, b0 - 1, (a, b) => b === b0 - 1 && Math.abs(a) < p);
    k.put(-p + 1, 0, b0 - 1, f(COUCH, 0, -1));
    k.put(-p + 2, 0, b0 - 1, f(COUCH, 0, -1));
    k.put(p - 1, 0, b0 - 1, f(CHAIR, 0, -1));
    k.put(p - 2, 0, b0 - 1, POT);
    for (const a of [-2, 2]) k.put(a, 3, b0 - 2, LANTERN);
    k.floor(0, 0, 0, b0 - 4, 0, PAVING);
    flowerBed(k, -w, -1, b0 - 4, b0 - 4);
    flowerBed(k, 1, w, b0 - 4, b0 - 4);
    for (const s of [-1, 1]) for (let a = p + 1; a <= w; a++) k.put(s * a, 0, b0 - 1, a % 2 ? LEAVES : FLOWERS);
    if (!o.s) return;
    const e = b1 + (o.s > 1 ? 15 : 11);
    k.box(-w + 1, -1, 0, 0, b1 + 3, e - 2, PLANKS);
    k.box(-w + 2, -2, 0, 0, b1 + 4, e - 3, WATER);
    k.put(-w + 1, 1, b1 + 3, UMBRELLA);
    trampoline(k, w - 4, b1 + 3);
    swing(k, w - 4, b1 + 8);
    if (o.s > 1) {
      campfire(k, 4, e - 4);
      k.tree(w - 2, e - 3, 5, 2);
    }
    hedge(k, -w - 1, w + 1, b1 + 1, e, 0);
    for (let b = b1 + 1; b <= b1 + 2; b++) k.put(0, 0, b, PAVING);
  },

  // A villa all in glass: the upstairs hangs out over the pool, a waterfall drops off the roof into
  // it, and there's a party on top.
  villa(k, o) {
    const [w, d, b0] = [[8, 10, 7], [11, 13, 10], [16, 16, 14]][o.s], b1 = b0 + d, n = o.floors, over = o.s ? 4 : 2;
    const kinds = [['living', 'fire', 'dining', 'kitchen'], ['bedroom', 'bath', 'cinema', 'kids'], ['music', 'office', 'bedroom', 'games']];
    k.floor(-w, w, 0, b0 - 1, 0, WOOD); // the deck, and the pool in it
    k.box(-w + 1, w - 4, 0, 0, 1, b0 - 3, WATER);
    for (const [a, b] of [[-w, 0], [w - 3, 0], [-w, b0 - 2], [w - 3, b0 - 2]]) k.put(a, 0, b, o.glow);
    for (let b = 2; b < b0 - 3; b += 3) k.put(w - 1, 0, b, UMBRELLA), k.put(w - 2, 0, b, f(CHAIR, -1, 0));
    k.palm(w - 3, b0 - 1 > 8 ? 3 : 0, 6);
    k.clip = [-w, w, 0, b1 + 1];
    for (let i = 0; i < n; i++) {
      const y = i * H, f0 = i % 2 ? b0 - over : b0, r = i % 2 ? w : w - (o.s ? 1 : 0);
      // White walls at the sides, wood at the back, glass right across the front.
      k.walls(-r, r, y, y + 3, f0, b1, (a, u, b) => (b === b1 ? PLANKS : o.wall));
      k.box(-r + 1, r - 1, y, y + 3, f0, f0, (a, u) => (a % 4 === 0 && Math.abs(a) > 1 ? o.trim : u - y === 3 ? o.trim : TINTED));
      const lip = i % 2 ? 1 : 0;
      k.box(-w, w, y + 4, y + 4, f0 - 1 - lip, b1, (a, u, b) => (b <= f0 || Math.abs(a) === w ? o.trim : CONCRETE));
      k.box(-w, w, y + 4, y + 4, b0 - over - 1, b1, (a, u, b) => (b < f0 || Math.abs(a) >= w ? o.trim : CONCRETE));
      for (const a of [-r, r]) k.box(a, a, y + 1, y + 2, b0 + 3, b1 - 3, (q, u, b) => ((b - b0) % 4 ? TINTED : o.wall));
    }
    for (let i = 0; i < n; i++) {
      const y = i * H, f0 = i % 2 ? b0 - over : b0;
      if (i % 2 === 0) k.gate(0, y, f0);
      else k.gate(-3, y, f0) || 0;
      fourRooms(k, { a0: -w + (o.s && i % 2 === 0 ? 1 : 0), a1: w - (o.s && i % 2 === 0 ? 1 : 0), b0: f0, b1, y, h: H, kinds: kinds[i], wall: MARBLE, up: true, more: { glow: o.glow } });
      if (i % 2) k.floor(-3, -3, f0, f0, y, WOOD);
    }
    if (n > 1) for (const a of [-w, w]) k.box(a, a, 1, H - 1, b0 - over, b0 - over, o.trim); // (what holds it up)
    // Up on the roof: a glass bar by the top of the stairs, a little pool that spills over the edge, a dance floor, a fire.
    const y = n * H, e0 = b0 - over - 1;
    k.rails(-w, w, y, e0, b1, (a, b) => b === e0 && a >= -w + 1 && a <= -w + 4);
    k.box(-w + 1, -w + 4, y, y, e0 + 1, e0 + 4, (a, u, b) => (a === -w + 4 || b === e0 + 4 ? o.trim : WATER));
    k.box(-w + 1, -w + 3, 1, y, e0 - 1, e0 - 1, FALLS);
    dance(k, w - 3, e0 + 3, y);
    for (const b of [e0 + 6, e0 + 8]) if (b < b1 - 2) k.put(w - 1, y, b, f(COUCH, -1, 0));
    if (o.s > 1) campfire(k, -w + 5, e0 + 10, y);
    k.put(w - 1, y, b1 - 1, UMBRELLA);
    const px = o.s ? 6 : 4, pf = b1 - (o.s ? 8 : 6);
    k.walls(-px, px, y, y + 3, pf, b1, (a, u, b) => (Math.abs(a) === px && (b === pf || b === b1) ? o.trim : b === b1 ? PLANKS : TINTED));
    k.box(-px - 2, px + 2, y + 4, y + 4, pf - 2, b1, (a, u, b) => (Math.abs(a) > px || b < pf ? o.trim : o.wall));
    k.box(-px - 2, px + 2, y + 5, y + 5, pf - 2, pf - 2, o.glow);
    k.gate(0, y, pf);
    k.room('living', px > 4 ? 2 : 2, px - 1, pf + 1, b1 - 1, y, E, { h: 4, glow: o.glow });
    k.room('kitchen', -px + 1, -2, pf + 1, b1 - 1, y, W, { h: 4 });
    for (const a of [-w, w]) for (let b = b0 + 4; b < b1; b += 2) k.box(a, a, H, y - 2, b, b, o.trim); // (wooden fins down the sides)
    for (const a of [-w, w]) k.box(a, a, y, y, b1, b1, o.glow);
  },

  // The biggest house in town. A great hall two floors high with a pair of staircases, twelve grand
  // rooms, a glass dome, and gardens with a fountain.
  mansion(k, o) {
    const [w, d, b0, rooms] = [[16, 18, 12, 2], [20, 22, 16, 3]][o.s], b1 = b0 + d, h = H + 1, hall = 6;
    const quoin = (a, b) => (Math.abs(a) === w || Math.abs(a) === hall) && (b === b0 || b === b1);
    for (const y of [0, h]) {
      k.walls(-w, w, y, y + h - 2, b0, b1, (a, u, b) => (quoin(a, b) || u === 0 ? STONE : o.wall));
      k.box(-w, w, y + h - 1, y + h - 1, b0, b1, (a, u, b) => (Math.abs(a) === w || b === b0 || b === b1 ? o.trim : PLANKS));
      for (const s of [-1, 1]) k.box(s * hall, s * hall, y, y + h - 2, b0, b1, (a, u, b) => (quoin(a, b) ? STONE : MARBLE));
    }
    for (const y of [0, h]) for (const s of [-1, 1]) {
      const [a0, a1] = s < 0 ? [-w, -hall] : [hall, w];
      windows(k, a0, a1, b0, b0, y + 1, 3, { frame: 0, wide: 2, gapw: 1 });
      windows(k, a0, a1, b1, b1, y + 1, 3, { wide: 2, gapw: 1 });
      windows(k, s * w, s * w, b0, b1, y + 1, 3, { wide: 2, gapw: 2 });
      // The rooms down each wing, with a door from the hall and from one to the next.
      const kinds = y ? (s < 0 ? ['bedroom', 'bath', 'kids'] : ['bedroom', 'games', 'office']) : s < 0 ? ['library', 'dining', 'kitchen'] : ['living', 'cinema', 'spa'];
      if (!y && rooms < 3 && s < 0) kinds[1] = 'kitchen';
      for (const go of [0, 1]) for (let i = 0; i < rooms; i++) {
        const r0 = Math.round(mix(b0, b1, i / rooms)), r1 = Math.round(mix(b0, b1, (i + 1) / rooms)), in0 = s < 0 ? a0 + 1 : a0 + 1, in1 = a1 - 1;
        if (go) {
          k.room(kinds[i], in0, in1, r0 + 1, r1 - 1, y, s < 0 ? W : E, { h: h - 1, glow: o.glow });
          continue;
        }
        if (i) {
          k.box(in0, in1, y, y + h - 2, r0, r0, MARBLE);
          k.gap(s * (hall + 2), y, r0, N);
        }
        if (!y || r1 > b0 + 12) k.gap(s * hall, y, Math.max(r0 + 2, y ? b0 + 12 : 0), E, 3);
      }
    }
    // The hall: marble floor, a red carpet, stairs up both sides, open in the middle all the way up.
    k.floor(-hall + 1, hall - 1, b0 + 1, b1 - 1, 0, PAVING);
    k.clear(-hall + 1, hall - 1, h - 1, h - 1, b0 + 1, b0 + 10);
    for (const s of [-1, 1]) k.climb(s < 0 ? -hall + 1 : hall - 2, 0, b0 + 5, N, h, MARBLE, 2);
    for (let a = -hall + 3; a <= hall - 3; a++) k.rail(a, h, b0 + 11, S);
    k.box(-hall + 1, hall - 1, h - 1, h - 1, b0 + 11, b0 + 11, o.trim);
    k.floor(0, 0, b0 + 1, b1 - 4, 0, CARPET);
    k.floor(-hall + 1, hall - 1, b0 + 11, b1 - 1, h, CARPET);
    k.keep(-1, 1, 0, 2, b0 + 1, b0 + 9);
    k.room('fire', -3, 3, b1 - 6, b1 - 1, 0, N, { h: h - 1 });
    k.room('music', -hall + 1, hall - 1, b0 + 13, b1 - 1, h, N, { h: h - 1 });
    for (const a of [-2, 2]) for (const b of [b0 + 3, b0 + 8]) k.put(a, 0, b, f(STATUE, -Math.sign(a), 0));
    for (const [a, b] of [[0, b0 + 5], [-2, b0 + 7], [2, b0 + 7]]) k.put(a, a ? 2 * h - 3 : 2 * h - 2, b, CHANDELIER);
    k.gate(0, 0, b0);
    k.gate(-1, 0, b0);
    // The roof: slopes all round, chimneys, little windows, and the dome over the hall.
    const y = 2 * h, m = 5;
    for (let s = 0; s < m; s++) k.walls(-w - 1 + s, w + 1 - s, y + s, y + s, b0 - 1 + s, b1 + 1 - s, s ? o.trim : STONE);
    k.box(-w + m - 1, w - m + 1, y + m - 1, y + m - 1, b0 + m - 1, b1 - m + 1, o.trim);
    for (const s of [-1, 1]) for (const a of [hall + 3, w - 4]) {
      k.box(s * a - 1, s * a + 1, y + 1, y + 3, b0 + 1, b0 + 3, (q, u) => (q === s * a && u < y + 3 ? PANE : o.wall));
      k.box(s * a - 1, s * a + 1, y + 4, y + 4, b0, b0 + 3, o.trim);
    }
    for (const s of [-1, 1]) for (const b of [b0 + 6, b1 - 6]) k.box(s * (w - 5), s * (w - 5) + 1, y + 3, y + m + 3, b, b, BRICK);
    const cb = b0 + 6, dome = ball(0, y + m, cb, 5.4, 6, 5.4);
    k.clear(-4, 4, 2 * h - 1, y + m - 1, cb - 4, cb + 4);
    k.shape(dome, [-6, 6, y + m, y + m + 6, cb - 6, cb + 6], (a, u, b) => (a === 0 || b === cb || Math.abs(a) === Math.abs(b - cb) || u === y + m ? o.wall : PANE));
    k.put(0, y + m + 6, cb, GOLD);
    k.put(0, y + m + 7, cb, f(STATUE, 0, -1));
    // The porch: six tall columns, a pointy front with a gold sun, and steps.
    for (const a of [-5, -3, 3, 5]) k.box(a, a, 0, 2 * h - 2, b0 - 3, b0 - 3, MARBLE);
    k.box(-6, 6, 2 * h - 1, 2 * h - 1, b0 - 4, b0 - 1, o.wall);
    gable(k, -5, 5, b0 - 3, b0 + 2, 2 * h, o.trim, o.wall);
    k.box(0, 0, 2 * h + 1, 2 * h + 3, b0 - 3, b0 - 3, GOLD);
    k.box(-1, 1, 2 * h + 2, 2 * h + 2, b0 - 3, b0 - 3, GOLD);
    k.floor(-5, 5, b0 - 3, b0 - 1, 0, PAVING);
    // The gardens: a round pool with a fountain in it, hedges in patterns, round trees, lamps.
    const g = Math.floor((b0 - 4) / 2);
    k.floor(-1, 1, 0, b0 - 4, 0, PAVING);
    k.ring(0, g, 4, 0, 0, PAVING, true);
    k.ring(0, g, 3, 0, 0, STONE, true);
    k.ring(0, g, 2.2, 0, 0, WATER, true);
    k.box(0, 0, 0, 2, g, g, MARBLE);
    for (const [a, b] of [N, S, E, W]) k.put(a, 1, g + b, FALLS);
    k.box(-1, 1, 2, 2, g - 1, g + 1, MARBLE);
    k.put(0, 3, g, f(STATUE, 0, -1));
    for (const s of [-1, 1]) {
      for (let a = 6; a <= w; a++) for (let b = 1; b < b0 - 3; b++) {
        const q = Math.max(Math.abs(a - (w + 6) / 2), Math.abs(b - (b0 - 3) / 2));
        if (Math.round(q) % 2 === 0) k.put(s * a, 0, b, LEAVES);
        else if (spot(a, 5, b) < 0.6) k.put(s * a, 0, b, FLOWERS);
      }
      for (const a of [6, w]) for (const b of [1, b0 - 4]) {
        k.box(s * a, s * a, 0, 1, b, b, LOG);
        k.shape(ball(s * a, 3, b, 1.5), [s * a - 2, s * a + 2, 2, 5, b - 2, b + 2], LEAVES, true);
      }
      for (let b = 1; b < b0 - 4; b += 4) k.put(s * 2, 0, b, LANTERN);
    }
    hedge(k, -w - 1, w + 1, 0, b0 - 2, 2);
  },

  // A tower that twists as it goes up, every floor something else, with a garden on top.
  skyscraper(k, o) {
    const R = [7, 10, 14][o.s], n = o.floors, h = 4, c = Math.ceil(R * 1.2), q = Math.floor(R * 0.7), top = n * h;
    const at = u => {
      const g = clamp(u / top, 0, 1) * Math.PI * (n > 14 ? 0.75 : 0.5), [x, y] = [Math.cos(g), Math.sin(g)], r = R * (1 - 0.12 * (u / top));
      return (a, b) => ((a * x + (b - c) * y) ** 4 + (-a * y + (b - c) * x) ** 4) <= r ** 4;
    };
    const inside = (a, u, b) => at(Math.floor(u / h) * h)(a, b);
    for (let i = 0; i < n; i++) {
      const y = i * h, box = at(y), lit = i % 4 === 3;
      for (let a = -c; a <= c; a++) for (let b = 0; b <= 2 * c; b++) {
        if (!box(a, b)) continue;
        const rim = !(box(a + 1, b) && box(a - 1, b) && box(a, b + 1) && box(a, b - 1));
        const g = ((Math.atan2(b - c, a) - clamp(y / top, 0, 1) * Math.PI * (n > 14 ? 0.75 : 0.5)) / Math.PI) * 6 + 24;
        if (rim) k.box(a, a, y, y + 2, b, b, g % 1 < 0.28 ? o.wall : TINTED);
        k.put(a, y + 3, b, rim ? (lit ? o.glow : o.trim) : CONCRETE);
        if (!rim) k.floor(a, a, b, b, y, i % 3 === 1 ? CARPET : WOOD);
      }
    }
    // The middle: the elevator, with marble round it.
    const stops = Array.from({ length: n }, (_, i) => i * h);
    k.box(-1, 1, 0, top - 1, c + 1, c + 2, (a, u) => (u % h === 3 && a ? o.glow : MARBLE));
    k.lift(0, c + 1, S, stops, top);
    // (On the ground there's the way in: a glass front with a canopy.)
    const front = [...Array(c + 1).keys()].find(b => at(0)(0, b));
    k.box(-1, 1, 0, 2, front, front, o.wall);
    k.gate(0, 0, front);
    k.clear(-1, 1, 0, 1, front + 1, front + 1);
    k.floor(-1, 1, 0, front - 1, 0, CARPET);
    const themes = [['living', 'office'], ['kitchen', 'dining'], ['games', 'cinema'], ['office', 'office'], ['library', 'music'], ['bedroom', 'bath'], ['living', 'kids'], ['spa', 'lab'], ['bedroom', 'kitchen']];
    for (let i = 0; i < n; i++) {
      const y = i * h, [l, r] = i === n - 1 ? ['living', 'bedroom'] : themes[i % themes.length], m = { h: h - 1, glow: o.glow };
      k.keep(-1, 1, y, y + 1, c - 1, c);
      // (Nothing out past the glass, where the tower's twisted in from the rooms' corners.)
      const box = at(y);
      if (o.was !== 2) for (let a = -q; a <= q; a++) for (let b = c - q; b <= c + q; b++) if (!box(a, b)) k.outside(a, y, b, h - 1);
      if (o.s) {
        k.room(l, -q, -2, c - q, c, y, W, m);
        k.room(themes[(i + 4) % themes.length][0], -q, -2, c + 1, c + q, y, W, m);
        k.room(r, 2, q, c - q, c, y, E, m);
        k.room(themes[(i + 3) % themes.length][1], 2, q, c + 1, c + q, y, E, m);
      } else {
        k.room(l, -q, -2, c - q, c + q, y, W, m);
        k.room(r, 2, q, c - q, c + q, y, E, m);
      }
    }
    // The top: a garden with trees, a pool, a dance floor, a ring of light, and a tall mast.
    const roof = at(top);
    for (let a = -c; a <= c; a++) for (let b = 0; b <= 2 * c; b++) {
      if (!roof(a, b)) continue;
      const rim = !(roof(a + 1, b) && roof(a - 1, b) && roof(a, b + 1) && roof(a, b - 1));
      if (rim) k.box(a, a, top, top + 1, b, b, (x, u) => (u === top ? PANE : o.glow));
      else if (Math.abs(a) > 1 || b > c + 1) k.put(a, top - 1, b, GRASS);
    }
    dance(k, 0, c - 4, top);
    k.box(-q + 1, -3, top, top, c - 1, c + 2, WATER);
    k.tree(q - 1, c - 1, 3, 1, o.s ? PINK : LEAVES, top);
    if (o.s) for (const [a, b] of [[-q + 1, c - 4], [q - 1, c + 5], [-q + 1, c + 5]]) k.tree(a, b, 4, 2, LEAVES, top);
    k.box(-1, 1, top, top + 2, c + 2, c + 3, o.wall);
    k.box(0, 0, top + 3, top + 9, c + 3, c + 3, (a, u) => (u % 3 ? CONCRETE : o.glow));
    for (const a of [2, 3]) k.put(a, top, c - 3, f(COUCH, -1, 0));
    void inside;
  },

  // A fairy-tale castle: towers with tall pointy hats, a throne room, bedrooms for the whole royal
  // family, and (M and L) a wall and a moat round it all.
  castle(k, o) {
    const s = o.s, out = [-1, 8, 12][s], w = [6, 7, 9][s], c = out + w + 2, n = o.floors, h = H;
    const hat = (a, b, r, y, color = o.trim) => {
      const t = Math.round(r * 2.6) + 2;
      for (let i = 0; i <= t; i++) k.ring(a, b, (r + 0.9) * (1 - i / t) ** 0.85, y + i, y + i, color, i > t - 3);
      k.put(a, y + t + 1, b, GOLD);
      k.box(a, a, y + t + 2, y + t + 3, b, b, LOG);
      k.box(a + 1, a + 2, y + t + 3, y + t + 3, b, b, RED); // a flag
    };
    // (The keep's own corner towers stop at its walls: its rooms stay whole.)
    const inside = (a, y, b) => y < n * h + 1 && Math.abs(a) < w && Math.abs(b - c) < w;
    const tower = (a, b, r, y1, color) => {
      k.ring(a, b, r, 0, y1, (i, u, j) => (inside(i, u, j) ? k.at(i, u, j) || 0 : spot(i, u, j) < 0.12 ? COBBLE : o.wall));
      k.ring(a, b, r + 1, y1 + 1, y1 + 1, o.wall, true);
      k.ring(a, b, r + 1, y1 + 2, y1 + 2, (i, u, j) => ((i + j) % 2 ? o.wall : o.glow));
      for (let y = 6; y < y1 - 1; y += 5) for (const [da, db] of [N, S, E, W]) if (k.has(a + da * r, y, b + db * r) && !inside(a + da * r, y, b + db * r)) k.box(a + da * r, a + da * r, y, y + 1, b + db * r, b + db * r, PANE);
      hat(a, b, r, y1 + 3, color);
    };
    // The keep: the throne room at the bottom, then bedrooms, a library, a feast…
    const b0 = c - w, b1 = c + w, top = n * h + 1, kinds = [null, ['bedroom', 'living', 'kids', 'bath'], ['library', 'bedroom', 'games', 'kitchen'], ['cinema', 'bedroom', 'music', 'office'], ['treasure', 'bedroom', 'lab', 'library']];
    if (!s) kinds.splice(1, 4, ['bedroom', 'bath'], ['living', 'kids'], ['cinema', 'kitchen'], ['library', 'treasure']);
    for (let i = 0; i < n; i++) {
      const y = i ? i * h + 1 : 0, t = i ? h : h + 1;
      k.walls(-w, w, y, y + t - 2, b0, b1, (a, u, b) => (spot(a, u, b) < 0.12 ? COBBLE : o.wall));
      k.box(-w, w, y + t - 1, y + t - 1, b0, b1, (a, u, b) => (Math.abs(a) === w || b === b0 || b === b1 ? o.trim : PLANKS));
    }
    for (let i = 0; i < n; i++) {
      const y = i ? i * h + 1 : 0;
      for (const b of [b0, b1]) windows(k, -w, w, b, b, y + 1, i ? 2 : 3, { wide: 1, gapw: 2 });
      for (const a of [-w, w]) windows(k, a, a, b0, b1, y + 1, i ? 2 : 3, { wide: 1, gapw: 2 });
      if (!i) {
        k.gate(0, 0, b0);
        k.climb(w - 1, 0, b1 - h - 4, N, h + 1, o.wall);
        k.keep(w - 3, w - 1, 0, 1, b0 + 1, b1 - h - 5);
        k.keep(1, w - 1, 0, 1, b0 + 1, b0 + 2);
        k.room('throne', -w + 2, w - 2, b0 + 1, b1 - 1, 0, N, { h: h, light: CHANDELIER });
        for (const b of [c - 3, c, c + 3]) k.put(-w + 1, 0, b, f(STATUE, 1, 0));
      } else {
        fourRooms(k, { a0: -w, a1: w, b0, b1, y, h, kinds: kinds[i], wall: PLANKS, up: i < n - 1 || s > 0 });
        if (i === 1) {
          // (From the throne room's stairs, through to the hall.)
          for (let b = b1 - h - 5; b <= b1 - 1; b++) if (k.has(w - 1, y, b) && !k.has(w - 1, y - 1, b)) k.hole(w - 1, y, b);
          k.clear(w - 1, w - 1, y, y + 2, b1 - h - 4, b1 - 3);
          k.gap(w - 1, y, b1 - 3, N);
        }
      }
    }
    for (let i = -w; i <= w; i += 2) for (const [a, b] of [[i, b0], [i, b1], [-w, c + i], [w, c + i]]) k.put(a, top, b, o.wall);
    const r = [2, 2, 3][s], tw = s ? w : w - 1;
    for (const [a, b, up] of [[-tw, c - tw, 3], [tw, c - tw, 6], [-tw, c + tw, 9], [tw, c + tw, 5]]) tower(a, b, r, top + up, o.trim);
    // The tallest tower, right on top of it all.
    const t = r + 1;
    k.ring(-1, c + 2, t, top, top + 8 + s * 3, o.wall);
    k.ring(-1, c + 2, t + 1, top + 9 + s * 3, top + 9 + s * 3, o.glow, true);
    hat(-1, c + 2, t, top + 10 + s * 3);
    for (const u of [3, 6]) k.box(-2, 0, top + u, top + u + 1, c + 2 - t, c + 2 - t, (a, y) => (a === -1 ? PANE : k.at(a, y, c + 2 - t) || o.wall));
    if (s) k.gap(-1, top, c + 2 - t, N);
    k.put(-1, top, c + 3, f(TEDDY, 0, -1));
    if (!s) return;
    // The wall round it, the gatehouse, the moat, and the bridge over.
    const R = c - 3, wallTop = 5 + s;
    for (let a = -c; a <= c; a++) for (let b = 0; b <= 2 * c; b++) if (Math.max(Math.abs(a), Math.abs(b - c)) > R) k.put(a, 0, b, WATER);
    k.walls(-R, R, 0, wallTop - 1, c - R, c + R, (a, u, b) => (spot(a, u, b) < 0.15 ? COBBLE : o.wall));
    k.walls(-R + 1, R - 1, wallTop - 2, wallTop - 2, c - R + 1, c + R - 1, PLANKS); // (you can walk round the top)
    for (let i = -R; i <= R; i += 2) for (const [a, b] of [[i, c - R], [i, c + R], [-R, c + i], [R, c + i]]) k.put(a, wallTop, b, o.wall);
    for (const a of [-R, R]) for (const b of [c - R, c + R]) tower(a, b, 2, wallTop + 3 + (b > c ? 3 : 0));
    for (const a of [-3, 3]) tower(a, c - R, 1, wallTop + 3);
    k.clear(-1, 1, 0, 3, c - R - 1, c - R + 1);
    k.box(-1, 1, 4, 4, c - R, c - R, o.trim);
    k.box(-1, 1, 0, 0, 0, c - R - 1, PLANKS);
    k.climb(R - 1, 0, c - 3, N, wallTop - 1, COBBLE);
    // In the courtyard: a carpet to the door, a stable, a well, trees, torches.
    k.floor(0, 0, c - R, b0 - 1, 0, CARPET);
    for (const a of [-2, 2]) for (let b = c - R + 2; b < b0; b += 3) k.put(a, 0, b, TORCH);
    for (const [a, b] of [N, S, E, W]) k.put(-w - 1 + a, 0, c - w - 2 + b, COBBLE);
    k.put(-w - 1, 0, c - w - 2, WATER);
    for (const a of [-R + 2, R - 3]) k.tree(a, c + R - 3, 5, 2);
    flowerBed(k, -R + 1, R - 2, c - R + 1, b0 - 1, 0.18);
  },

  // A village in the treetops: huts in giant trees, a bridge from one to the next, and a slide down.
  treehouse(k, o) {
    const s = o.s, deckY = 8;
    if (!s) k.clip = [-8, 8, 0, 17];
    const trees = [[[0, 8]], [[-9, 9], [9, 17]], [[-13, 10], [13, 14], [-3, 32]]][s];
    const all = [['living', 'bedroom'], ['kitchen', 'kids'], ['library', 'bedroom']];
    trees.forEach(([ca, cb], i) => {
      const r = 1.6, y = deckY + i * 2, sees = s ? i : 0;
      // The trunk (with roots), and a round deck with a rail.
      k.shape(lathe(ca, cb, u => r + Math.max(0, 2.6 - u) * 0.75 + (u > y + 9 ? 0.7 : 0)), [ca - 5, ca + 5, 0, y + 13, cb - 5, cb + 5], (a, u, b) => (spot(a, u, b) < 0.1 ? PLANKS : LOG), true);
      k.ring(ca, cb, 7, y - 1, y - 1, PLANKS, true);
      k.ring(ca, cb, 5.6, y - 2, y - 2, LOG);
      for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) {
        const on = (x, z) => Math.hypot(x, z) <= 7.4;
        if (!on(a, b)) continue;
        const sides = [E, W, N, S].filter(([da, db]) => !on(a + da, b + db));
        if (sides.length && !(Math.abs(b) < 2 && a > 0)) k.rail(ca + a, y, cb + b, ...sides);
      }
      // The hut round it: two round floors, the top one out over a ring of branches, and a tall
      // thatched hat of a roof with the tree growing out through it.
      const wall = (a, u, b) => {
        const g = ((Math.atan2(b - cb, a - ca) / Math.PI) * 6 + 24.25) % 1;
        return g < 0.24 ? LOG : (u - y) % 5 === 1 || (u - y) % 5 === 2 ? (g > 0.4 && g < 0.85 ? PANE : o.wall) : o.wall;
      };
      for (const [u, e] of [[0, 5.2], [5, 5.8]]) {
        k.ring(ca, cb, e, y + u, y + u + 3, wall);
        k.ring(ca, cb, u ? 5.4 : 6, y + u + 4, y + u + 4, (a, q, b) => (Math.hypot(a - ca, b - cb) < 1.8 ? LOG : u ? o.trim : PLANKS), true);
      }
      for (let q = 0; q <= 7; q++) k.ring(ca, cb, 7.4 * (1 - q / 8) ** 0.85, y + 9 + q, y + 9 + q, (a, u, b) => (spot(a, u, b) < 0.12 ? LEAVES : o.trim), q > 5);
      k.shape(lathe(ca, cb, () => 1.5), [ca - 2, ca + 2, y, y + 18, cb - 2, cb + 2], LOG, true);
      k.gate(ca + 3, y, cb - 4);
      for (const [a, b] of [[2, -4], [4, -4]]) k.box(ca + a, ca + a, y, y + 1, cb + b, cb + b, LOG);
      k.box(ca + 2, ca + 4, y + 2, y + 2, cb - 4, cb - 4, LOG);
      k.climb(ca + 3, y, cb - 1, N, 5, 0);
      const [lo, hi] = all[sees], round = r1 => (a, b) => Math.hypot(a - ca, b - cb) <= r1;
      for (const [u, r1] of [[0, 4.6], [5, 5.2]]) for (let a = ca - 7; a <= ca + 7; a++) for (let b = cb - 7; b <= cb + 7; b++) if (!round(r1)(a, b)) k.outside(a, y + u, b, 3);
      k.keep(ca + 2, ca + 3, y, y + 1, cb - 3, cb - 1);
      k.room(lo, ca - 4, ca - 2, cb - 3, cb + 3, y, W, { h: 4, light: LANTERN });
      k.room(lo === 'kitchen' ? 'fire' : 'kitchen', ca - 1, ca + 1, cb + 2, cb + 4, y, N, { h: 4, light: LANTERN });
      k.room(hi, ca - 5, ca - 2, cb - 3, cb + 3, y + 5, W, { h: 4, light: LANTERN });
      k.room('living', ca - 1, ca + 4, cb - 4, cb - 2, y + 5, S, { h: 4, light: LANTERN });
      // The leaves: a great round crown, and clumps on branches all round.
      for (const [da, du, db, q] of [[0, 20, 0, 5.6], [-5, 17, 3, 3.6], [5, 17, -2, 3.8], [2, 17, 5, 3.6], [-3, 16, -5, 3.2], [6, 8, 4, 2.2], [-6, 5, 5, 2.2], [-7, 10, -2, 1.9]]) {
        k.shape((a, u, b) => Math.hypot(a - ca - da, (u - y - du) * 1.3, b - cb - db) + spot(a, u, b) * 1.1 <= q, [ca + da - 6, ca + da + 6, y + du - 6, y + du + 6, cb + db - 6, cb + db + 6], (a, u, b) => (k.has(a, u, b) ? k.at(a, u, b) : round(5.5)(a, b) && u < y + 9 ? 0 : LEAVES));
        if (du < 12) for (let t = 5; t <= Math.hypot(da, db); t++) k.put(ca + Math.round((da * t) / Math.hypot(da, db)), y + du - 1, cb + Math.round((db * t) / Math.hypot(da, db)), LOG);
      }
      for (const [a, b] of [[-6, 0], [0, 6], [0, -6]]) k.put(ca + a, y - 2, cb + b, LANTERN);
      // Up from the ground: stairs round the trunk of the first one.
      if (!i) k.spiral(ca, cb - 7, 0, y, { step: PLANKS, post: LOG, turn: 2 });
    });
    // The bridges, hanging from tree to tree.
    for (let i = 0; i + 1 < trees.length; i++) {
      const [p, q] = [trees[i], trees[i + 1]], y0 = deckY + i * 2 - 1, n = Math.round(Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])));
      for (let j = 0; j <= n; j++) {
        const t = j / n, a = Math.round(mix(p[0], q[0], t)), b = Math.round(mix(p[1], q[1], t));
        const near = Math.min(...trees.map(([x, z]) => Math.hypot(a - x, b - z)));
        if (near > 5.4) for (const [da, db] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (let u = y0 + 1; u < y0 + 5; u++) if (k.at(a + da, u, b + db)?.rails) k.hole(a + da, u, b + db);
        if (near <= 7) continue;
        const y = Math.round(mix(y0, y0 + 2, t));
        for (const [da, db] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (!k.has(a + da, y, b + db)) k.put(a + da, y, b + db, PLANKS);
        k.clear(a, a + 1, y + 1, y + 2, b, b + 1);
        if (j % 4 === 0) k.put(a, y - 1, b, LANTERN);
      }
    }
    // The slide: from the first deck down into a pond.
    const [ta, tb] = trees[0], y = deckY - 1;
    const sb = tb + (s ? 2 : 0), dir = s ? 1 : 0;
    if (dir) {
      k.hole(ta + 7, y + 1, sb);
    }
    const from = s ? [ta, tb + 8] : null;
    if (from) {
      k.clear(from[0] - 1, from[0] + 1, y + 1, y + 2, from[1] - 1, from[1] + 9);
      for (let i = 0; i <= y; i++) {
        k.put(from[0], y - i, from[1] + i, f(SLIDE, 0, 1));
        if (y - i > 0) k.put(from[0], y - i - 1, from[1] + i, o.trim);
      }
      k.ring(from[0], from[1] + y + 4, 3, 0, 0, SAND, true);
      k.ring(from[0], from[1] + y + 4, 2.2, 0, 0, WATER, true);
    }
    k.keep(-1, 1, 0, 1, 0, 2);
    for (const [a, b] of trees) for (let i = 0; i < 26; i++) {
      const g = i * 2.4, d = 5 + spot(i, 1, a) * 3, x = Math.round(a + Math.cos(g) * d), z = Math.round(b + Math.sin(g) * d);
      if (z >= 0 && k.free(x, 0, z)) k.put(x, 0, z, i % 5 ? FLOWERS : i % 2 ? LEAVES : PUMPKIN);
    }
    if (s) campfire(k, trees[1][0], trees[1][1] - 9 < 3 ? 4 : trees[1][1] - 10);
  },

  // A giant cat. It's a house! The TV room's in its tummy, the bedroom's in its head: look out
  // through its eyes.
  cat(k, o) {
    const q = [1, 1.45, 1.9][o.s], r = 7.4 * q, c = r + 1, B = [-r * 1.3, r * 1.3, 0, 40 * q, 0, r * 2.6];
    const hy = 17 * q, hr = 6.6 * q, hb = c - 0.6 * q;
    const body = any(ball(0, 5.4 * q, c + q, r, 9.4 * q, r * 0.95), ball(0, 11 * q, c, 5.4 * q, 5 * q, 5.2 * q));
    const head = ball(0, hy, hb, hr * 1.1, hr * 0.88, hr * 0.95);
    const ear = s => (a, u, b) => {
      const t = (u - hy - hr * 0.45) / (hr * 0.95), w = hr * 0.42 * (1 - t);
      return t >= 0 && t <= 1 && Math.abs(a - s * hr * 0.66) <= w && Math.abs(b - hb) <= Math.max(0.6, w * 0.55);
    };
    const tail = any(limb([r * 0.7, 1.4 * q, c + r * 0.6], [r * 1.12, 2 * q, c], 1.5 * q), limb([r * 1.12, 2 * q, c], [r * 0.95, 1.4 * q, c - r * 0.85], 1.5 * q, 1.2 * q));
    const paws = any(ball(-3 * q, 1 * q, c - r * 0.92, 2 * q, 1.7 * q, 2.4 * q), ball(3 * q, 1 * q, c - r * 0.92, 2 * q, 1.7 * q, 2.4 * q));
    const fur = (a, u, b) => {
      if (Math.abs(a) < 3.4 * q && u < 11.5 * q && u > 1 && b < c - r * 0.45) return o.trim; // a white tummy
      const stripe = Math.sin(u * 1.15 / q + Math.abs(a) * 0.35 / q) > 0.72 && (b > c - 2 * q || Math.abs(a) > 3.6 * q);
      return stripe ? o.trim === BLACK ? MARBLE : ORANGE === o.wall ? YELLOW : BLACK : o.wall;
    };
    k.shape(tail, B, (a, u, b) => (b < c - r * 0.55 ? o.trim : fur(a, u, b)), true);
    k.shape(any(body, head), B, fur);
    k.shape(paws, B, o.trim);
    for (const s of [-1, 1]) k.shape(ear(s), B, (a, u, b) => (b < hb - 0.5 && Math.abs(a - s * hr * 0.66) < hr * 0.2 ? PINK : o.wall), true);
    // Its face: big round eyes (windows!), a pink nose, whiskers, a collar with a gold bell.
    const skin = (a, u) => {
      for (let b = 0; b < hb; b++) if (head(a, u, b)) return b;
      return Math.floor(hb);
    };
    const er = 1.75 * q;
    for (const s of [-1, 1]) for (let a = -Math.ceil(er); a <= er; a++) for (let u = -Math.ceil(er); u <= er; u++) {
      if (Math.hypot(a, u) > er) continue;
      const x = Math.round(s * 2.8 * q) + a, y = Math.round(hy + 0.8 * q) + u;
      k.box(x, x, y, y, skin(x, y), skin(x, y), Math.abs(a) < 0.6 * q ? BLACK : o.glow);
      if (skin(x, y) + 1 < hb) k.hole(x, y, skin(x, y) + 1);
    }
    const ny = Math.round(hy - 1.6 * q);
    for (let a = -Math.round(0.7 * q); a <= Math.round(0.7 * q); a++) k.put(a, ny, skin(a, ny) - 1, PINK);
    for (const [a, u] of [[0, -1], [-1, -2], [1, -2], [-2, -2], [2, -2], [-3, -1], [3, -1]]) k.put(Math.round(a * q), ny + Math.round(u * q), skin(Math.round(a * q), ny + Math.round(u * q)), BLACK);
    for (const s of [-1, 1]) for (const u of [-1, 1]) for (let i = 0; i < 3.4 * q; i++) {
      const x = Math.round(s * (3.6 * q + i)), y = Math.round(ny + u * 0.9 * q + (u * i) / 5);
      k.put(x, y, Math.min(skin(clamp(x, -Math.floor(hr * 0.9), Math.floor(hr * 0.9)), y) - 1, Math.round(hb - hr * 0.55)), SNOW);
    }
    const cy = Math.round(12 * q), nr = 5.6 * q;
    for (let a = -Math.ceil(nr); a <= nr; a++) for (let b = -Math.ceil(nr); b <= nr; b++) {
      const d = Math.hypot(a, b);
      if (d <= nr + 0.3 && d > nr - 1) k.put(a, cy, Math.round(c) + b, RED);
    }
    k.shape(ball(0, cy - 1.3 * q, c - nr - 0.6, 1.2 * q), B, GOLD, true);
    // Inside: floors up through it, stairs round a scratching post, and rooms.
    const fl = [0, 5, 10, 15].map(v => Math.round((v * q) / 5) * 5).filter((v, i, l) => l.indexOf(v) === i), all = any(body, head), ci = Math.round(c);
    const ys = [];
    for (let y = 0; y < hy + hr * 0.35; y += H) ys.push(y);
    void fl;
    for (const y of ys.slice(1)) k.deck(all, y - 1, [-r, r, 0, 2 * c], PLANKS);
    const sb = ci + (o.s ? 2 : 1), last = ys[ys.length - 1];
    if (last) k.spiral(0, sb, 0, last, { step: PLANKS, post: LOG });
    k.gate(0, 0, Math.round(c - r * 0.93) + 0);
    const db = Math.round(c - r * 0.93);
    k.clear(0, 0, 0, 1, db + 1, sb - 3);
    k.clear(-0, 0, 0, 1, 0, db - 1);
    k.box(-1, 1, 2, 2, db, db, o.trim);
    for (const a of [-1, 1]) k.box(a, a, 0, 1, db, db, o.trim);
    k.keep(0, 0, 0, 1, 0, sb - 2);
    const kinds = [['living', 'kitchen'], ['kids', 'games'], ['library', 'bath'], ['bedroom', 'living'], ['bedroom', 'office'], ['bedroom', 'games'], ['bedroom', 'living']];
    ys.forEach((y, i) => {
      const last2 = i === ys.length - 1, m = last2 ? Math.floor(hr * 0.75) : Math.floor((i < 2 ? r * 0.78 : 4.4 * q));
      const [l, rr] = last2 ? ['bedroom', 'living'] : kinds[i];
      const b0 = ci - Math.floor(m * 0.65), b1 = ci + Math.floor(m * 0.8);
      const inside = (a, b) => all(a, y, b) && all(a, y + 1, b);
      for (let a = -Math.ceil(r); a <= r; a++) for (let b = 0; b <= 2 * c; b++) if (!inside(a, b)) k.outside(a, y, b, 2);
      k.room(l, -m, -2, b0, b1, y, W, { h: 4 });
      k.room(rr, 2, m, b0, b1, y, E, { h: 4 });
    });
    k.floor(-1, 1, 0, 1, 0, PAVING);
  },

  // A giant toadstool to live in, with little ones all round it and a garden for fairies.
  mushroom(k, o) {
    const q = [1, 1.4, 2][o.s], c = Math.round(8.4 * q), y1 = 5 * Math.round(2 * q), R = 8.3 * q, st = u => (4.7 + 1.5 * Math.max(0, 1 - u / 4) + 0.7 * Math.sin(u * 0.35)) * (0.55 + 0.45 * q) + (q > 1.5 ? 1 : 0);
    const stem = lathe(0, c, u => (u < y1 ? st(u) : 0)), B = [-R - 2, R + 2, 0, y1 + 14 * q, c - R - 2, c + R + 2];
    const cap = (a, u, b) => {
      const v = (u - y1 + 1) / (8.6 * q), d = Math.hypot(a, b - c) / R;
      return v >= -0.12 && (v < 0 ? d <= 1 && d > 0.8 : d * d + v * v <= 1);
    };
    const dots = [[0, 1.45], [0.8, 0.8], [2.1, 0.65], [3.3, 0.85], [4.5, 0.6], [5.6, 0.9], [1.4, 0.2], [2.8, 0.25], [4.1, 0.18], [5.2, 0.3], [0.2, 0.3]];
    k.shape(cap, B, (a, u, b) => {
      const g = Math.atan2(b - c, a), e = Math.atan2(u - y1 + 1, Math.hypot(a, b - c));
      return dots.some(([dg, de]) => Math.hypot(Math.atan2(Math.sin(g - dg), Math.cos(g - dg)) * Math.cos(e), e - de) < 0.21) ? o.trim : o.wall;
    });
    k.deck((a, u, b) => Math.hypot(a, b - c) <= R - 0.5, y1 - 1, [-R, R, c - R, c + R], (a, u, b) => (Math.hypot(a, b - c) > st(y1 - 1) && (Math.round(Math.atan2(b - c, a) * 14) & 1) ? SNOW : PLANKS));
    k.shape(stem, B, (a, u, b) => (spot(a, u, b) < 0.1 ? SNOW : MARBLE));
    for (let y = H; y < y1; y += H) k.deck(stem, y - 1, [-R, R, c - R, c + R], PLANKS);
    k.spiral(0, c, 0, y1, { post: LOG });
    const front = [...Array(c).keys()].find(b => stem(0, 0, b)), fr = [...Array(c).keys()].find(b => stem(0, 2, b));
    k.clear(0, 0, 0, 1, front, c - 3);
    k.gate(0, 0, fr);
    k.keep(0, 0, 0, 1, 0, c - 2);
    for (const a of [-1, 1]) k.box(a, a, 0, 2, front, fr, LOG);
    k.box(-1, 1, 2, 2, front, fr, LOG);
    k.put(0, 3, front, LANTERN);
    // Round windows, glowing gills, and rooms on every floor. Under the cap: the best one.
    for (let y = 1; y < y1; y += H) for (const g of [0.4, 1.57, 2.74, 3.7, 5.7]) {
      const r = st(y + 1), a = Math.round(Math.cos(g) * r), b = Math.round(c + Math.sin(g) * r);
      for (const [x, z] of [[a, b], [a + (Math.abs(Math.cos(g)) > 0.7 ? 0 : 1), b + (Math.abs(Math.cos(g)) > 0.7 ? 1 : 0)]]) for (const u of [y, y + 1]) if (typeof k.at(x, u, z) === 'number') k.put(x, u, z, PANE);
    }
    const lows = [['kitchen', 'living'], ['bath', 'library'], ['kids', 'games'], ['office', 'music']];
    for (let y = 0, i = 0; y < y1; y += H, i++) {
      const m = Math.floor(st(y + 2) * 0.82);
      for (let a = -Math.ceil(R); a <= R; a++) for (let b = 0; b <= 2 * c; b++) if (!stem(a, y + 1, b)) k.outside(a, y, b, 3);
      k.room(lows[i % 4][0], -m, -2, c - Math.floor(m * 0.6), c + Math.floor(m * 0.6), y, W, { h: 4 });
      k.room(lows[i % 4][1], 2, m, c - Math.floor(m * 0.6), c + Math.floor(m * 0.6), y, E, { h: 4 });
    }
    const m = Math.floor(R * 0.7);
    k.room('bedroom', -m, -2, c - Math.floor(m * 0.6), c + Math.floor(m * 0.6), y1, W, { h: 5 });
    k.room('living', 2, m, c - Math.floor(m * 0.6), c + Math.floor(m * 0.6), y1, E, { h: 5 });
    k.room('kids', -1, 1, c + 3, c + m, y1, N, { h: 5 });
    for (const [g, e] of [[-1.57, 0.32], [0, 0.32], [3.14, 0.32]]) { // (windows in the cap)
      const d = R * Math.cos(e), a = Math.round(Math.cos(g) * d), b = Math.round(c + Math.sin(g) * d), u = Math.round(y1 - 1 + 8.6 * q * Math.sin(e));
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 0; j++) for (const [x, z] of [[a + (Math.cos(g) ? 0 : i), b + (Math.cos(g) ? i : 0)]]) if (k.has(x, u + j, z)) k.put(x, u + j, z, PANE);
    }
    for (let i = 0; i < 12; i++) {
      const g = (i / 12) * Math.PI * 2 + 0.26, a = Math.round(Math.cos(g) * R * 0.86), b = Math.round(c + Math.sin(g) * R * 0.86);
      if (k.free(a, y1 - 2, b) || i % 2) k.put(a, y1 - 2, b, i % 2 ? o.glow : LANTERN);
    }
    // The little ones, a path, flowers.
    for (const [a, b, h, r, color] of [[-0.8, -0.62, 3, 2, PURPLE], [0.82, -0.66, 2, 1.5, ORANGE], [0.78, 0.76, 4, 2, SKY], [-0.8, 0.74, 2, 1.5, YELLOW]]) {
      const x = Math.round(a * R), z = Math.round(c + b * R);
      k.box(x, x, 0, h - 1, z, z, MARBLE);
      k.shape((i, u, j) => u >= h && Math.hypot(i - x, (u - h) * 1.4, j - z) <= r + 0.3, [x - 3, x + 3, h, h + 3, z - 3, z + 3], (i, u, j) => (spot(i, u, j) < 0.25 ? SNOW : color), true);
      k.put(x + (a > 0 ? -1 : 1), 0, z, LANTERN);
    }
    k.floor(0, 0, 0, front - 1, 0, PAVING);
    for (let a = -Math.floor(R); a <= R; a++) for (let b = 0; b <= 2 * c; b++) if (!stem(a, 0, b) && Math.hypot(a, b - c) < R && k.free(a, 0, b) && spot(a, 7, b) < 0.22) k.put(a, 0, b, FLOWERS);
  },

  // A gingerbread house: icing on the roof, candy canes, lollipop trees, an ice cream tower, a
  // river of chocolate.
  candy(k, o) {
    const [w, d, b0] = [[6, 10, 5], [8, 13, 8], [11, 16, 11]][o.s], b1 = b0 + d, cx = o.s ? 0 : 0, sweets = [RED, YELLOW, MINT, PINK, PURPLE, SKY, ORANGE], sweet = (a, b, u = 0) => sweets[Math.floor(spot(a, u, b) * 7)];
    const cane = (a, b, h, y = 0, dir = 1) => {
      for (let u = 0; u < h; u++) k.put(a, y + u, b, u % 2 ? RED : SNOW);
      k.put(a + dir, y + h, b, RED);
      k.put(a, y + h, b, SNOW);
      k.put(a + dir * 2, y + h, b, SNOW);
      k.put(a + dir * 2, y + h - 1, b, RED);
    };
    const lolly = (a, b, h, r, c1, c2) => {
      k.box(a, a, 0, h, b, b, SNOW);
      for (let i = -r; i <= r; i++) for (let u = -r; u <= r; u++) {
        const m = Math.hypot(i, u);
        if (m <= r + 0.3) k.put(a + i, h + r + u, b, Math.round(m + (Math.atan2(u, i) / Math.PI) * 2 + 8) % 2 ? c1 : c2);
      }
    };
    for (const y of [0, H]) {
      k.walls(-w, w, y, y + 3, b0, b1, (a, u, b) => (u === y || (Math.abs(a) === w && (b === b0 || b === b1)) ? SNOW : o.wall));
      k.box(-w, w, y + 4, y + 4, b0, b1, (a, u, b) => (Math.abs(a) === w || b === b0 || b === b1 ? sweet(a, b, y) : PLANKS));
      // Icing swirls and sweets on the walls.
      for (let a = -w + 1; a < w; a++) if (a % 3 === 0) k.put(a, y + 3, b0, SNOW);
      for (const [a0, a1, z0, z1] of [[-w, -1, b0, b0], [1, w, b0, b0], [-w, w, b1, b1], [-w, -w, b0, b1], [w, w, b0, b1]]) windows(k, a0, a1, z0, z1, y + 1, 2, { wide: 2, gapw: 2, frame: SNOW });
      if (!y) {
        k.gate(cx, 0, b0);
        for (const a of [-1, 1]) k.box(a, a, 0, 2, b0, b0, y ? SNOW : PINK);
        k.box(-1, 1, 2, 3, b0, b0, (a, u) => (u === 2 || !a ? PINK : SNOW));
      }
      fourRooms(k, { a0: -w, a1: w, b0, b1, y, h: H, kinds: y ? ['bedroom', 'kids', 'games', 'bath'] : ['living', 'kitchen', 'fire', 'dining'], wall: PINK, up: !y, hall: CARPET });
    }
    // The roof: gingerbread with dripping icing and rows of sweets.
    const y = 2 * H, n = w + 2;
    gable(k, -w, w, b0, b1, y, o.trim, o.wall, { edge: SNOW });
    for (let s = 0; s < n; s++) for (const a of new Set([-w - 1 + s, w + 1 - s])) for (let b = b0; b <= b1; b++) {
      if (s % 3 === 1 && (b - b0) % 3 === 1) k.put(a, y + s + 1, b, sweet(a, b, s));
      if (!s && b % 2) k.put(a, y - 1, b, SNOW);
    }
    k.box(-1, 1, y + 1, y + 2, b0, b0, PANE);
    k.put(0, y + 4, b0, RED); // (a big gumdrop heart over the door)
    for (const a of [-1, 1]) k.put(a, y + 5, b0, RED);
    // The ice cream cone, upside up: three scoops and a cherry.
    const ta = w - 2, tb = b1 - 3, ty = y + 2;
    for (let u = 0; u < 6; u++) k.ring(ta, tb, 0.6 + u * 0.42, ty + u, ty + u, (a, v, b) => ((a + b + v) % 2 ? o.wall : ORANGE), true);
    for (const [u, r, c] of [[8, 3, PINK], [11, 2.5, MINT], [14, 2, SNOW]]) k.shape(ball(ta, ty + u, tb, r + 0.2), [ta - 4, ta + 4, ty + 6, ty + 18, tb - 4, tb + 4], c);
    k.put(ta, ty + 17, tb, RED);
    // Outside: canes along the path, lollipops, gumdrops, the chocolate river with a wafer bridge.
    for (let b = 0; b < b0; b++) k.floor(-1, 1, b, b, 0, PAVING);
    for (let b = b0 - 2; b >= 1; b -= 3) for (const s of [-1, 1]) cane(s * 3, b, 3 + (b % 2), 0, -s);
    for (const s of [-1, 1]) lolly(s * (w - 1), b0 - 3, 3 + (s > 0 ? 1 : 0), o.s ? 2 : 1, s > 0 ? RED : PURPLE, s > 0 ? YELLOW : SNOW);
    if (o.s) {
      for (let a = -w - 4; a <= w + 4; a++) {
        const r0 = Math.round(2 + Math.sin(a * 0.45) * 1.2);
        k.box(a, a, 0, 0, r0, r0 + 1, Math.abs(a) < 2 ? PLANKS : DIRT);
      }
      for (const [a, b, c] of [[-w - 3, b0 + 2, MINT], [w + 3, b0 + 3, PURPLE], [-w - 3, b1 - 2, YELLOW], [w + 3, b1 - 3, RED]]) k.shape((i, u, j) => Math.hypot(i - a, u * 0.8, j - b) <= 1.7, [a - 2, a + 2, 0, 3, b - 2, b + 2], c, true);
      lolly(-w - 3, b0 + 7, 5, 2, MINT, SNOW);
      lolly(w + 3, b0 + 8, 6, 2, ORANGE, SNOW);
    }
    for (const a of [-w - 1, w + 1]) for (let b = b0; b <= b1; b += 2) if (k.free(a, 0, b)) k.put(a, 0, b, sweet(a, b));
  },

  // A spooky old house on a hill of graves: a crooked tower, bare trees, and green light in the
  // windows. (It's friendly inside. Mostly.)
  haunted(k, o) {
    const [w, d, b0] = [[7, 11, 5], [9, 14, 8], [12, 17, 12]][o.s], b1 = b0 + d, n = o.floors, top = n * H, dark = BLACK;
    const kinds = [['living', 'kitchen', 'fire', 'library'], ['bedroom', 'bath', 'kids', 'lab'], ['cinema', 'music', 'bedroom', 'games']];
    for (let i = 0; i < n; i++) {
      const y = i * H;
      k.walls(-w, w, y, y + 3, b0, b1, (a, u, b) => (spot(a, u, b) < 0.13 ? dark : u === 0 ? COBBLE : o.wall));
      k.box(-w, w, y + 4, y + 4, b0, b1, (a, u, b) => (Math.abs(a) === w || b === b0 || b === b1 ? dark : PLANKS));
      for (const a of [-w, w]) for (const b of [b0, b1]) k.box(a, a, y, y + 3, b, b, dark);
    }
    for (let i = 0; i < n; i++) {
      const y = i * H;
      if (!i) k.gate(0, 0, b0);
      for (const [a0, a1, z0, z1] of [[-w, -2, b0, b0], [2, w, b0, b0], [-w, w, b1, b1], [-w, -w, b0, b1], [w, w, b0, b1]]) windows(k, a0, a1, z0, z1, y + 1, 2, { wide: 1, gapw: 2, glass: i % 2 ? o.glow : TINTED, frame: dark });
      fourRooms(k, { a0: -w, a1: w, b0, b1, y, h: H, kinds: kinds[i], wall: o.wall === PLANKS ? STONE : PLANKS, up: i < n - 1, hall: CARPET, more: { glow: o.glow, color: PURPLE } });
    }
    // A steep curved roof with spikes along the top.
    let y = top, i = 0;
    for (; i < 7; i++) {
      const q = Math.round(6 * (1 - (1 - i / 7) ** 2)) - 1;
      if (b0 + q > b1 - q || -w + q > w - q) break;
      k.walls(-w + q, w - q, y, y + 1, b0 + q, b1 - q, o.trim);
      k.box(-w + q, w - q, y + 1, y + 1, b0 + q, b1 - q, o.trim);
      y += i < 4 ? 2 : 1;
      if (q > 4) break;
    }
    for (let a = -w + 5; a <= w - 5; a += 2) k.box(a, a, y, y + 1, (b0 + b1) >> 1, (b0 + b1) >> 1, dark);
    for (const a of [-4, 4]) { // the windows in the roof, like eyes
      k.box(a - 1, a + 1, top, top + 2, b0 - 1, b0 + 2, (q, u, b) => (q === a && u > top && b === b0 - 1 ? o.glow : o.wall));
      gable(k, a - 1, a + 1, b0 - 1, b0 + 2, top + 3, o.trim, o.wall, { over: 0 });
    }
    // The crooked tower: it leans, and it's fatter at the top. (It stops at the walls: the rooms behind it stay whole.)
    const ta = o.s ? w - 1 : w - 4, tb = b0 + 1, th = top + 15;
    for (let u = 0; u <= th; u++) {
      const lean = Math.round(Math.sin(u * 0.16) * 1.2), r = u > th - 5 ? 3 : 2.3;
      k.ring(ta + lean, tb, r, u, u, (a, v, b) => (v < top && Math.abs(a) < w && b > b0 && b < b1 ? k.at(a, v, b) || 0 : u % 6 === 5 || spot(a, v, b) < 0.15 ? dark : o.wall), u === th - 5 || u === th);
      if (u % 6 === 2 || u % 6 === 3) k.put(ta + lean, u, tb - Math.round(r), o.glow);
    }
    const lean = Math.round(Math.sin(th * 0.16) * 1.2);
    for (let u = 0; u <= 9; u++) k.ring(ta + lean + Math.round(u > 5 ? (u - 5) * 0.5 : 0), tb, 3.8 * (1 - u / 9) ** 0.9, th + 1 + u, th + 1 + u, o.trim, u > 5);
    // The porch, with a pumpkin on each side.
    k.box(-3, 3, 4, 4, b0 - 3, b0 - 1, dark);
    for (const a of [-3, 3]) k.box(a, a, 0, 3, b0 - 3, b0 - 3, LOG);
    k.floor(-3, 3, b0 - 3, b0 - 1, 0, WOOD);
    for (const a of [-2, 2]) k.put(a, 0, b0 - 1, PUMPKIN);
    k.put(0, 3, b0 - 2, LANTERN);
    // The yard: gravestones, bare trees, pumpkins, and a fence of iron spikes.
    const e = o.s ? w + 3 : w;
    for (let a = -e; a <= e; a++) if (Math.abs(a) > 1) k.box(a, a, 0, a % 2 ? 1 : 0, 0, 0, dark);
    for (const a of [-1, 1]) k.box(a * 2, a * 2, 0, 3, 0, 0, STONE) || k.put(a * 2, 4, 0, PUMPKIN);
    k.floor(0, 0, 0, b0 - 4, 0, PAVING);
    const bare = (a, b, h) => {
      k.box(a, a, 0, h, b, b, LOG);
      for (const [da, u, len] of [[1, h - 1, 3], [-1, h - 2, 3], [1, h - 4, 2], [-1, h, 2]]) for (let j = 1; j <= len; j++) k.put(a + da * j, u + (j > 1 ? j - 1 : 0), b, LOG);
    };
    for (let a = -e + 2; a <= e - 2; a += 3) for (let b = 2; b < b0 - 2; b += 3) {
      if (Math.abs(a) < 2 || (Math.abs(a) < 5 && b > b0 - 5) || (!o.s && a > w - 5)) continue;
      const t = spot(a, 2, b);
      if (t < 0.55) {
        k.box(a, a, 0, 1, b, b, t < 0.25 ? COBBLE : STONE);
        if (t < 0.15) k.put(a, 2, b, STONE);
        k.put(a, 0, b - 1, t < 0.3 ? FLOWERS : DIRT);
      } else if (t < 0.7) k.put(a, 0, b, PUMPKIN);
    }
    bare(-e + 2, Math.max(2, b0 - 4), 8);
    if (o.s) bare(e - 2, 3, 7);
  },

  // A Japanese tower with five curling roofs, in a garden of pink cherry trees, with a red bridge
  // over a pond of water lilies.
  dojo(k, o) {
    const s = o.s, n = o.floors, base = [6, 8, 10][s], gd = [1, 9, 14][s], c = gd + base + 2, h = H;
    const half = i => Math.max(4, base - i + (s === 2 ? 0 : 0));
    const kinds = ['living', 'bedroom', 'kids', 'library', 'treasure', 'music'];
    for (let i = 0; i < n; i++) {
      const y = i * h, q = half(i);
      k.walls(-q, q, y, y + 3, c - q, c + q, (a, u, b) => {
        const post = (Math.abs(a) === q && (Math.abs(b - c) === q || (b - c) % 3 === 0)) || (Math.abs(b - c) === q && a % 3 === 0);
        return post ? o.wall : u - y === 3 ? o.wall : SNOW;
      });
      // (Paper windows: they glow.)
      for (const [a, b] of [[-q, 0], [q, 0], [0, q], [0, -q]]) for (const t of [-2, -1, 1, 2]) {
        const [x, z] = a ? [a, c + t] : [t, c + b];
        if (Math.abs(t) < q - 1 && !(b === -q && !i && Math.abs(t) < 2)) k.box(x, x, y + 1, y + 2, z, z, PANE);
      }
      k.box(-q, q, y + 4, y + 4, c - q, c + q, PLANKS);
      // The roof round it: out, and curling up at the corners.
      for (let e = 0; e <= 3; e++) {
        const r = q + 2 - e, yy = y + 4 + (e > 0 ? 1 : 0) + (e > 1 ? 1 : 0);
        if (e > 1) break;
        k.walls(-r, r, yy, yy, c - r, c + r, o.trim);
      }
      const r = q + 2;
      for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
        k.put(sa * r, y + 5, c + sb * r, o.trim);
        k.put(sa * (r - 1), y + 5, c + sb * r, o.trim);
        k.put(sa * r, y + 5, c + sb * (r - 1), o.trim);
        k.put(sa * r, y + 6, c + sb * r, GOLD);
        k.put(sa * r, y + 3, c + sb * r, LANTERN);
      }
    }
    // The very top.
    const y = n * h, q = half(n - 1);
    for (let e = 0; e <= q + 1; e++) k.walls(-q - 1 + e, q + 1 - e, y + 1 + Math.floor(e * 0.9), y + 1 + Math.floor(e * 0.9), c - q - 1 + e, c + q + 1 - e, o.trim);
    for (let u = 0; u < 7; u++) k.put(0, y + q + 1 + u, c, u % 2 ? GOLD : o.wall);
    k.gate(0, 0, c - half(0));
    k.spiral(0, c + half(n - 1) - 2, 0, (n - 1) * h, { step: PLANKS, post: o.wall });
    for (let i = 0; i < n; i++) {
      const v = half(i) - 1, y0 = i * h, sb = c + half(n - 1) - 4;
      k.keep(-1, 1, y0, y0 + 1, c - 2, sb);
      if (v < 4) {
        k.room(kinds[i], -v, v, c - v, c, y0, S, { h: 4, light: CHANDELIER });
        k.room('bath', -v, -2, c + 1, c + v, y0, W, { h: 4 });
      } else {
        k.room(kinds[i], -v, -2, c - v, c + v, y0, W, { h: 4, light: LANTERN });
        k.room(['kitchen', 'games', 'bath', 'office', 'bedroom', 'lab'][i], 2, v, c - v, c + v, y0, E, { h: 4, light: LANTERN });
      }
    }
    // The garden.
    const g = half(0) + 3, front = c - g;
    k.floor(0, 0, 0, front + 2, 0, PAVING);
    for (const a of [-2, 2]) k.put(a, 0, c - half(0) - 1, STATUE);
    if (!s) return;
    const pz = Math.round(front / 2) + 1, pr = front / 2 - 1.2;
    for (let a = -g; a <= g; a++) for (let b = 1; b < front; b++) {
      const e = Math.hypot(a / (g - 1), (b - pz) / pr) + spot(a, 1, b) * 0.08;
      if (e < 0.85) k.put(a, 0, b, WATER);
      else if (e < 1) k.put(a, 0, b, spot(a, 4, b) < 0.3 ? COBBLE : SAND);
    }
    // The bridge: up and over.
    const b0 = Math.ceil(pz - pr), b1 = Math.floor(pz + pr), up = b => Math.round(Math.sin(((b - b0) / (b1 - b0)) * Math.PI) * 2);
    for (let b = b0; b <= b1; b++) {
      k.box(-1, 1, up(b), up(b), b, b, o.wall);
      if (up(b)) k.put(0, 0, b, WATER);
      for (const [a, side] of [[-1, W], [1, E]]) k.rail(a, up(b) + 1, b, side);
    }
    // A big red gate, cherry trees (with petals on the ground), stone lanterns.
    for (const a of [-3, 3]) k.box(a, a, 0, 5, 0, 0, RED);
    k.box(-4, 4, 4, 4, 0, 0, RED);
    k.box(-5, 5, 6, 6, 0, 0, BLACK);
    for (const a of [-5, 5]) k.put(a, 7, 0, BLACK);
    for (const [a, b, r] of [[-g + 1, 3, 2], [g - 1, 3, 2], [-g + 1, front + 1, 2], [g - 1, front, 2]]) {
      k.tree(a, b, 5, r, PINK);
      k.put(a + (a < 0 ? 2 : -2), 0, b + 1, TORCH);
    }
    for (const [a, b] of [[-4, pz], [4, pz + 1], [-6, pz - 2]]) if (k.at(a, 0, b) === WATER) k.put(a, 0, b, GREEN);
  },

  // The wizard's tower: it bends, it bulges, it shouldn't stand up at all. A bent hat for a roof,
  // rooms sticking out of the sides, and crystals that float.
  wizard(k, o) {
    const q = [1, 1.35, 1.75][o.s], c = Math.round(8.3 * q), n = o.floors, h = H, top = n * h;
    const bend = u => [Math.sin(u * 0.13) * 1.6 * q, Math.cos(u * 0.11) * 1.2 * q - 1.2 * q];
    const rad = u => q * (4.6 - 0.6 * Math.sin((u / top) * Math.PI) + (u < 3 ? (3 - u) * 0.35 : 0) + (u >= top - h ? 1 : 0));
    const inside = (a, u, b) => {
      const [x, z] = bend(u);
      return u < top && Math.hypot(a - x, b - c - z) <= rad(u);
    };
    const B = [-c, c, 0, top + 24 * q, 0, 2 * c];
    k.shape(inside, B, (a, u, b) => (u % h === 4 ? o.trim : spot(a, u, b) < 0.2 ? COBBLE : o.wall));
    for (let i = 1; i <= n; i++) k.deck(inside, i * h - 1, [-c, c, 0, 2 * c], PLANKS);
    // Little rooms sticking out, each with its own pointy roof and a glowing window.
    for (let i = 1; i < n; i++) {
      const g = i * 2.1 + 0.6, [x, z] = bend(i * h), d = rad(i * h) + 1, a = Math.round(x + Math.cos(g) * d), b = Math.round(c + z + Math.sin(g) * d), y = i * h;
      const pod = ball(a, y + 1.5, b, 2.3, 3, 2.3);
      k.shape((x1, u, z1) => pod(x1, u, z1) && !inside(x1, u, z1), B, (x1, u, z1) => (u === y || u === y + 1 || u === y + 2 ? ((x1 + z1 + u) % 3 ? o.wall : o.glow) : o.trim));
      for (let u = 0; u < 5; u++) k.ring(a, b, 2.4 * (1 - u / 4.4), y + 4 + u, y + 4 + u, (x1, u1, z1) => (inside(x1, u1, z1) ? 0 : o.trim), true);
    }
    // The hat: wide at the brim, and bent over at the tip.
    const [hx, hz] = bend(top), hh = Math.round(15 * q);
    for (let u = 0; u <= hh; u++) {
      const t = u / hh, x = hx + Math.max(0, t - 0.45) ** 1.6 * 13 * q, r = u < 1 ? rad(top - 1) + 2.4 * q : (rad(top - 1) + 0.6) * (1 - t) ** 0.8;
      k.ring(Math.round(x), Math.round(c + hz), Math.min(r, c - 0.5), top + u, top + u, (a, v, b) => (u === 1 || u === 2 ? GOLD : spot(a, v, b) < 0.07 ? YELLOW : o.trim), u < 1 || t > 0.7);
    }
    k.shape(ball(Math.round(hx + 0.55 ** 1.6 * 13 * q), top + hh, Math.round(c + hz), 1.3), B, GOLD, true);
    // Crystals floating round it.
    for (let i = 0; i < 7 + o.s * 3; i++) {
      const g = i * 2.4, u = 5 + i * (top / (7 + o.s * 3)), [x, z] = bend(u), d = Math.min(c - 1, rad(u) + 2.6 * q), a = Math.round(x + Math.cos(g) * d), b = Math.round(c + z + Math.sin(g) * d);
      if (k.free(a, Math.round(u), b) && Math.abs(a) < c && b > 0 && b < 2 * c) k.box(a, a, Math.round(u), Math.round(u) + 1, b, b, [o.glow, NEON_PINK, NEON_BLUE][i % 3]);
    }
    k.spiral(0, c, 0, top - h, { step: PLANKS, post: LOG });
    const front = [...Array(c).keys()].find(b => inside(0, 1, b)), f0 = [...Array(c).keys()].find(b => inside(0, 0, b));
    k.clear(0, 0, 0, 1, f0, c - 2);
    k.gate(0, 0, front);
    k.box(-1, 1, 2, 2, f0, front, LOG);
    for (const a of [-1, 1]) k.box(a, a, 0, 1, f0, front, LOG);
    k.keep(0, 0, 0, 1, 0, c - 2);
    const kinds = [['fire', 'kitchen'], ['library', 'lab'], ['bath', 'living'], ['kids', 'music'], ['games', 'office'], ['lab', 'living'], ['library', 'treasure']];
    for (let i = 0; i < n; i++) {
      const y = i * h, [x, z] = bend(y + 1).map(Math.round), m = Math.floor(rad(y + 1) * 0.86), mb = Math.floor(rad(y + 1) * 0.62);
      for (let a = -c; a <= c; a++) for (let b = 0; b <= 2 * c; b++) if (!inside(a, y, b) || !inside(a, y + 1, b)) k.outside(a, y, b, 3);
      const [l, r] = i === n - 1 ? ['bedroom', 'living'] : kinds[i % kinds.length];
      if (!o.s && i === n - 1) k.room(l, x - m, 0, c + z - m, c + z + m, y, W, { h: 4, glow: o.glow, color: PURPLE });
      else k.room(l, x - m, -2, c + z - mb, c + z + mb, y, W, { h: 4, glow: o.glow, color: PURPLE });
      k.room(r, 2, x + m, c + z - mb, c + z + mb, y, E, { h: 4, glow: o.glow, color: PURPLE });
      // (A window each way.)
      for (const g of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const [bx, bz] = bend(y + 1), a = Math.round(bx + Math.cos(g) * rad(y + 1) - Math.cos(g) * 0.4), b = Math.round(c + bz + Math.sin(g) * rad(y + 1) - Math.sin(g) * 0.4);
        if (i || g !== -Math.PI / 2) for (const u of [y + 1, y + 2]) if (typeof k.at(a, u, b) === 'number') k.put(a, u, b, PANE);
      }
    }
    // Round the bottom: a path, a cauldron on a fire, pumpkins, strange flowers.
    k.floor(0, 0, 0, f0 - 1, 0, PAVING);
    const e = Math.round(c * 0.72);
    k.box(-e - 1, -e + 1, 0, 1, c - e - 1, c - e + 1, (a, u, b) => (a === -e && b === c - e ? (u ? NEON_GREEN : LOG) : u ? BLACK : 0));
    for (let i = 0; i < 40; i++) {
      const g = i * 2.4, r = rad(0) + 2 + spot(i, 1, 1) * (c - rad(0) - 2), a = Math.round(Math.cos(g) * r), b = Math.round(c + Math.sin(g) * r);
      if (b >= 0 && Math.abs(a) <= c && k.free(a, 0, b)) k.put(a, 0, b, i % 7 === 0 ? PUMPKIN : i % 9 === 0 ? LANTERN : FLOWERS);
    }
  },
};
void [CHAIR, LADDER, MARBLE, METAL, PICNIC, PINE, RAINBOW, SHELF, STAIRS, TABLE, TABLE_LAMP, brick];
