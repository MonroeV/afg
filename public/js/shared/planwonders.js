// The wonders the builders can build (buildplans.js): giants, ships and flying things, each with
// rooms inside to live in and things that really work. Drawn with plankit.js, like planhomes.js.
import {
  BLACK, BLUE, BOUNCE, BRICK, CARPET, CHAIR, CHANDELIER, COBBLE, COMPUTER, CONCRETE, COUCH, DESK, DIRT, E, FALLS, FLOWERS, GOLD, GRASS, GREEN, LADDER, LAMP, LANTERN, LEAVES, LOG, MARBLE, METAL, N, NEON_BLUE,
  NEON_PINK, ORANGE, PANE, PAVING, PICNIC, PINK, PLANKS, POT, RAINBOW, RED, S, SAND, SKY, SLIDE, SNOW, STATUE, STONE, SWIVEL, TILES, TINTED, TORCH, UMBRELLA, W, WATER, WOOD, YELLOW,
  any, ball, brick, clamp, f, gable, lathe, limb, mix, spot,
} from './plankit.js';
import { HOMES } from './planhomes.js';

const H = 5;
const lava = (a, y, b) => [LAMP, ORANGE, ORANGE, RED, YELLOW][Math.floor(spot(a, y + 3, b) * 5)];
// Rooms inside a round (or any) shape: nothing goes where it isn't.
function roomsIn(k, inside, y, [a0, a1, b0, b1], list, more) {
  for (let a = a0 - 2; a <= a1 + 2; a++) for (let b = b0 - 2; b <= b1 + 2; b++) if (!inside(a, y, b) || !inside(a, y + 1, b)) k.outside(a, y, b);
  for (const [kind, x0, x1, z0, z1, back] of list) k.room(kind, x0, x1, z0, z1, y, back, { h: 4, ...more });
}

export const WONDERS = {
  // A dragon wound round and round a ruined tower, breathing fire, minding its treasure. (And yes,
  // there are bedrooms in the tower.)
  dragon(k, o) {
    const s0 = !o.s, q = [1, 1.6, 2.35][o.s], c = Math.round(9 * q), rt = 3.5 * q, n = [4, 5, 7][o.s], th = n * H, B = [-c, c, 0, th + 16 * q, 0, 2 * c];
    const ruin = (a, b) => th + 2 - Math.max(0, Math.sin(Math.atan2(b - c, a) * 2 + 1) * 4 * q * 0.6 + spot(a, 2, b) * 2);
    const tower = (a, u, b) => Math.hypot(a, b - c) <= rt + (u < 2 ? 0.8 : 0) && u <= ruin(a, b);
    k.shape(lathe(0, c, u => (u <= th + 3 ? rt + (u < 2 ? 0.8 : 0) : 0)), B, (a, u, b) => (u <= ruin(a, b) ? (spot(a, u, b) < 0.18 ? COBBLE : spot(a, u, b) > 0.93 ? LEAVES : STONE) : 0));
    for (let i = 1; i < n; i++) k.deck((a, u, b) => Math.hypot(a, b - c) <= rt, i * H - 1, [-rt, rt, c - rt, c + rt], PLANKS);
    // The dragon: its tail at the bottom, twice round, up over the top, and down to look at you.
    const pts = [], turns = 1.9, body = rt + 1.7 * q;
    for (let i = 0; i <= 150; i++) {
      const t = i / 150, g = -Math.PI / 2 + 0.7 - (1 - t) * turns * Math.PI * 2, r = Math.min(body + (1 - t) * 0.6 * q, c - 1.6 * q);
      pts.push([Math.cos(g) * r, 1.2 * q + t ** 1.1 * (th - 1), c + Math.sin(g) * r, (0.45 + 1.55 * Math.min(1, t * 1.8)) * q * (t > 0.8 ? 1 - (t - 0.8) * 1.4 : 1)]);
    }
    const p = pts[pts.length - 1], neck = [[p[0], p[1], p[2]], [p[0] * 0.5, th + 5 * q, c - rt * 0.2], [0, th + 8.6 * q, c - rt * 0.9], [0, th + 8 * q, c - rt - 2.2 * q]];
    for (let i = 1; i <= 40; i++) {
      const t = i / 40, m = 1 - t, w = [m ** 3, 3 * m * m * t, 3 * m * t * t, t ** 3];
      pts.push([0, 1, 2].map(j => neck.reduce((v, e, h) => v + e[j] * w[h], 0)).concat((1.45 - 0.35 * t) * q));
    }
    pts.forEach(([a, u, b, r], i) => {
      const [x, , z] = pts[Math.max(0, i - 2)], [x1, , z1] = pts[Math.min(pts.length - 1, i + 2)], l = Math.hypot(x1 - x, z1 - z) || 1, off = [(z1 - z) / l, -(x1 - x) / l];
      for (let i1 = Math.floor(a - r); i1 <= a + r + 1; i1++) for (let j = Math.max(0, Math.floor(u - r)); j <= u + r + 1; j++) for (let l1 = Math.floor(b - r); l1 <= b + r + 1; l1++) {
        const d = Math.hypot(i1 - a, j - u, l1 - b);
        if (d > r || (tower(i1, j, l1) && Math.hypot(i1, l1 - c) < rt - 0.5) || l1 < 0) continue;
        const under = (u - j) / r;
        k.put(i1, j, l1, under > 0.45 ? o.trim : spot(i1, j, l1) < 0.14 ? (o.wall === RED ? ORANGE : RED) : o.wall);
      }
      void off;
      if (i % Math.max(4, Math.round(4 / q)) === 0 && i > 8) for (let e = 0; e < (q > 1.3 ? 2 : 1); e++) k.put(Math.round(a), Math.round(u + r + e), Math.round(b), o.trim); // the spikes along it
    });
    // Claws holding on to the tower.
    for (const [t, da] of [[70, 0], [104, 0], [128, 0]]) {
      const [a, u, b] = pts[t], g = Math.atan2(b - c, a) + da;
      for (const e of [-0.35, 0, 0.35]) {
        const x = Math.cos(g + e + 0.3) * (rt + 0.6), z = c + Math.sin(g + e + 0.3) * (rt + 0.6);
        k.box(Math.round(x), Math.round(x), Math.round(u - 1.6 * q), Math.round(u - 0.6 * q), Math.round(z), Math.round(z), MARBLE);
      }
    }
    // Wings, spread wide behind it.
    const wy = th - 1 * q, span = c - 0.5;
    for (const s of [-1, 1]) for (let i = 0; i <= span; i++) {
      const t = i / span, y1 = wy + (Math.sin(t * 1.9) * 9 - t * 1.5) * q, long = (7.5 - 5 * t) * q * (0.75 + 0.25 * Math.abs(Math.cos(t * 9.4)));
      const z = Math.round(c + rt * 0.75 + t * 0.8 * q);
      for (let v = 0; v <= long; v++) k.put(s * i, Math.round(y1 - v), Math.min(2 * c, z + Math.round(v * 0.25)), v < 1.2 * q || i % Math.round(3 * q) === 0 ? o.wall : o.trim);
    }
    // The head: brow, snout, open jaws with teeth, horns, eyes that glow. And FIRE.
    const [ha, hy, hb] = pts[pts.length - 1], hc = [Math.round(ha), hy, hb];
    k.shape(any(ball(hc[0], hy + 0.3 * q, hb, 1.9 * q, 1.6 * q, 1.9 * q), limb([hc[0], hy + 0.4 * q, hb - 1 * q], [hc[0], hy - 0.1 * q, hb - 3.6 * q], 1.25 * q, 0.95 * q)), B, (a, u, b) => (spot(a, u, b) < 0.12 ? o.trim : o.wall), true);
    k.shape(limb([hc[0], hy - 1.4 * q, hb - 0.4 * q], [hc[0], hy - 2.5 * q, hb - 3 * q], 0.8 * q, 0.6 * q), B, o.trim, true);
    k.clip = [-c, c, 0, 2 * c];
    const e = Math.max(1, Math.round(1.5 * q)), ey = Math.round(hy + 0.9 * q), eb = Math.round(hb - 1 * q);
    for (const s of [-1, 1]) {
      k.box(s * e, s * e, ey, ey + (q > 1.3 ? 1 : 0), eb, eb, o.glow);
      k.shape(limb([s * 1.1 * q, hy + 1.4 * q, hb + 0.4 * q], [s * 1.9 * q, hy + 4 * q, hb + 2.6 * q], 0.62 * q, 0.5), B, MARBLE, true);
      for (let v = 1; v < 3.4 * q; v += 2) k.put(s * Math.max(1, Math.round(0.9 * q)), Math.round(hy - 1.1 * q), Math.round(hb - v), MARBLE);
    }
    const fb = hb - 3.4 * q, len = fb;
    for (let v = 0; v <= len; v++) {
      const r = Math.min(2.4 * q, 0.5 + v * 0.42), y = hy - 1.4 * q - v * 0.9;
      for (let a = -Math.ceil(r); a <= r; a++) for (let u = -Math.ceil(r); u <= r; u++) if (Math.hypot(a, u) <= r && spot(a, u, v) > 0.22 + 0.4 * (v / (len + 1))) k.put(a, Math.round(y + u), Math.round(fb - v), lava(a, u, v));
    }
    // Inside: stairs, a bed or two, and its treasure at the top, under the sky.
    if (s0) k.ladder(0, c + 1, 0, (n - 1) * H);
    else k.spiral(0, c, 0, (n - 1) * H, { step: PLANKS, post: LOG });
    const f0 = [...Array(c).keys()].find(b => Math.hypot(0, b - c) <= rt + 0.8);
    k.clear(-1, 1, 0, 2, 0, f0 - 1);
    k.clear(0, 0, 0, 2, f0, c - 2);
    k.gate(0, 0, f0);
    k.box(-1, 1, 2, 2, f0, f0 + 1, COBBLE);
    k.keep(0, 0, 0, 1, 0, c - 2);
    const m = Math.floor(rt * 0.85), mb = Math.floor(rt * 0.68), kinds = [['fire', 'kitchen'], ['living', 'library'], ['kids', 'bath'], ['bedroom', 'living'], ['games', 'office'], ['bedroom', 'music']];
    const inside = (a, u, b) => Math.hypot(a, b - c) <= rt - 0.6;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, [l, r] = last ? ['treasure', 'treasure'] : i === n - 2 ? ['bedroom', 'living'] : kinds[i];
      if (s0) roomsIn(k, inside, i * H, [-2, 2, c - 2, c + 2], [[last ? 'treasure' : ['fire', 'living', 'bedroom'][i], -2, last ? 2 : -1, c - 2, c + 1, W], [last ? 'treasure' : ['kitchen', 'living', 'kids'][i], 1, 2, c - 2, c + 1, E]], { light: 0 });
      else roomsIn(k, inside, i * H, [-m, m, c - mb, c + mb], [[l, -m, -2, c - mb, c + mb, W], [r, 2, m, c - mb, c + mb, E]], { light: last ? 0 : LANTERN });
      if (i && !last) for (const g of [0.3, 1.9, 3.5, 5]) {
        const a = Math.round(Math.cos(g) * rt), b = Math.round(c + Math.sin(g) * rt);
        if ([STONE, COBBLE, LEAVES].includes(k.at(a, i * H + 1, b))) k.box(a, a, i * H + 1, i * H + 2, b, b, PANE);
      }
    }
    // Gold that's spilled out all round, bones, scorched ground.
    for (let i = 0; i < 34 * q; i++) {
      const g = i * 2.4, r = rt + 2.5 * q + spot(i, 3, 3) * (c - rt - 3 * q), a = Math.round(Math.cos(g) * r), b = Math.round(c + Math.sin(g) * r);
      if (b >= 0 && k.free(a, 0, b)) k.put(a, 0, b, i % 11 === 0 ? STATUE : i % 5 === 0 ? MARBLE : GOLD);
    }
  },

  // A galleon in a storm of tentacles: sails full of wind, real cannons on deck, a crow's nest to
  // climb to, the captain's cabin, and bunks and treasure down below. The kraken's got it!
  pirate(k, o) {
    const s = o.s, L = [8, 15, 20][s], pad = s ? 3 : 0, bm = [3.4, 5.4, 7.4][s], D = [5, 6, 11][s], out = [4, 5, 7][s], c = Math.ceil(bm) + out + 1;
    const wide = a => {
      const t = a / L;
      return bm * (t > 0 ? Math.sqrt(Math.max(0, 1 - t ** 2.6)) : 1 - 0.28 * (-t) ** 3);
    };
    const sheer = a => D + Math.round(Math.max(0, Math.abs(a / L) - 0.45) ** 2 * (a > 0 ? 7 : 4));
    const hull = (a, u, b) => a >= -L && a <= L && u < D + 1 && Math.abs(b - c) <= wide(a * (1 + 0.1 * Math.max(0, 1 - u / D))) * (0.62 + 0.38 * Math.min(1, (u + 0.6) / (D * 0.6)));
    const B = [-L, L, 0, D + 4, 0, 2 * c];
    // The sea, with white tops to the waves.
    k.clip = [-L - pad, L + pad, 0, 2 * c - (s ? 0 : 1)];
    k.real = new Set();
    for (let a = -L - 3; a <= L + 3; a++) for (let b = 0; b <= 2 * c; b++) if (Math.hypot(a / (L + pad + 0.4), (b - c) / (c + 0.4)) <= 1) k.put(a, 0, b, WATER);
    k.shape(hull, B, (a, u) => (u === D - 1 ? o.trim : u % 3 === 2 ? LOG : o.wall));
    for (let u = 0; u < 1; u++) k.shape((a, y, b) => y === 0 && hull(a, 0, b), [-L, L, 0, 0, 0, 2 * c], PLANKS, true);
    const deck = (a, u, b) => hull(a, D - 0.5, b);
    for (let a = -L; a <= L; a++) for (let b = 0; b <= 2 * c; b++) if (deck(a, 0, b)) {
      const edge = [E, W, N, S].some(([x, z]) => !deck(a + x, 0, b + z));
      k.put(a, D, b, PLANKS);
      if (edge) k.box(a, a, D + 1, sheer(a) + 1, b, b, (x, u) => (u === sheer(a) + 1 ? o.trim : o.wall));
    }
    if (s > 1) k.deck((a, u, b) => hull(a, 5, b), 5, [-L, L, 0, 2 * c], PLANKS);
    // The captain's cabin at the back, its big window, and the wheel on the roof.
    const ca = -Math.round(L * 0.42), y = D + 1, cw = a => Math.floor(wide(a));
    for (let a = -L; a <= ca; a++) {
      const w = cw(a);
      for (const b of [c - w, c + w]) k.box(a, a, y, y + 3, b, b, (x, u) => (u > y && u < y + 3 && (a + 60) % 3 ? PANE : o.wall));
      k.box(a, a, y + 4, y + 4, c - w - (s ? 1 : 0), c + w + (s ? 1 : 0), (x, u, b) => (Math.abs(b - c) >= w ? o.trim : PLANKS));
      if (a === -L || a === ca) k.box(a, a, y, y + 3, c - w + 1, c + w - 1, (x, u, b) => (a === -L && u > y && u < y + 3 && (b - c) % 3 ? PANE : o.wall));
    }
    const w0 = cw(ca);
    k.gate(ca, y, c, W);
    for (let a = -L; a <= ca; a++) for (const sd of [-1, 1]) k.rail(a, y + 5, c + sd * cw(a), [0, sd]);
    for (let b = -cw(-L); b <= cw(-L); b++) k.rail(-L, y + 5, c + b, W);
    for (const sd of [-1, 1]) k.put(-L, y + 6, c + sd * cw(-L), LANTERN) && k.put(-L, y + 5, c + sd * cw(-L), LOG);
    for (let u = 0; u <= 4; u++) k.put(ca + 1, y + u, c + w0 - 1, f(LADDER, 1, 0));
    const wx = ca - 2, wy = y + 5; // the wheel
    k.put(wx, wy, c, LOG);
    for (const [db, u] of [[0, 1], [-1, 1], [1, 1], [0, 2]]) k.put(wx, wy + u, c + db, u === 1 && !db ? GOLD : LOG);
    k.room('bedroom', -L + 1, ca - 1, c - w0 + 1, c + w0 - 1, y, W, { h: 4, light: LANTERN });
    k.room(s ? 'treasure' : 'office', -L + 1, ca - 1, c - w0 + 1, c + w0 - 1, y, N, { h: 3, light: 0 });
    // Down below: a hatch and a ladder, bunks, the galley, the TV (pirates like cartoons), the gold.
    const ha = s ? Math.round(L * 0.08) : 0, floors = s > 1 ? [1, 6] : [1];
    k.clear(ha, ha, D, D, c, c);
    for (let u = 1; u <= D; u++) k.put(ha, u, c + 1, u < D ? LOG : PLANKS), k.put(ha, u, c, f(LADDER, 0, -1));
    k.keep(ha - 1, ha + 1, 1, 7, c - 2, c + 1);
    floors.forEach((u, i) => {
      const v = Math.floor(wide(0) * (u > 1 ? 0.95 : 0.72)) - 1, more = { light: LANTERN };
      const inside = (a, h, b) => hull(a, h, b) && hull(a + 1, h, b) && hull(a - 1, h, b) && hull(a, h, b + 1) && hull(a, h, b - 1);
      const q = Math.round(L * 0.45);
      roomsIn(k, inside, u, [-L + 1, L - 1, c - v, c + v], [
        [i ? 'kitchen' : 'kids', -L + 2, -q, c - v, c + v, W], ['living', -q + 1, ha - 2, c - v, c + v, W], [i ? 'bedroom' : 'kitchen', ha + 2, q, c - v, c + v, N], ['treasure', q + 1, L - 1, c - v, c + v, E],
      ], { ...more, h: s === 1 ? 4 : 4 });
    });
    // Masts, yards, and sails bulging in the wind.
    const masts = [[[1, 17, 5.5]], [[-3, 21, 7], [7, 18, 6]], [[-4, 24, 9], [6, 31, 10], [14, 22, 8]]][s];
    masts.forEach(([ma, mh, mw], i) => {
      const top = D + mh;
      k.box(ma, ma, D + 1, top, c, c, LOG);
      const tiers = s ? 3 : 2;
      for (let t = 0; t < tiers; t++) {
        const y0 = D + 4 + Math.round((t * (mh - 6)) / tiers), y1 = D + 2 + Math.round(((t + 1) * (mh - 6)) / tiers) + 1, w = Math.min(mw * (1 - t * 0.22), c - 0.5);
        const skew = z => Math.round(z * 0.45);
        for (let z = -Math.floor(w); z <= w; z++) {
          k.put(ma + skew(z), y1 + 1, c + z, LOG);
          for (let u = y0; u <= y1; u++) {
            const v = (u - y0) / Math.max(1, y1 - y0), bulge = Math.round(Math.sin(clamp(v, 0.05, 0.95) * Math.PI) * 1.9 * (1 - (z / (w + 1)) ** 2)) + 1;
            const skull = t === tiers - 2 && (i === (s > 1 ? 1 : 0)) && SKULL[Math.round((1 - v) * 6)]?.[z + 3] === '#';
            k.put(ma + skew(z) + bulge, u, c + z, skull ? BLACK : u % 4 === 1 && s ? mix2(o.sail, SNOW, z) : o.sail);
          }
        }
      }
      k.ring(ma, c, 1.6, top - 3, top - 3, PLANKS, true);
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) k.put(ma + x, top - 2, c + z, o.trim);
      for (let j = 1; j <= 3; j++) for (const u of [0, 1]) k.put(ma - j, top - 1 + u - (j > 2 ? 1 : 0), c, j === 2 && u ? MARBLE : BLACK);
      // (A ladder up the mast to the crow's nest, through the sails.)
      for (let u = D + 1; u <= top - 2; u++) k.put(ma - 1, u, c, f(LADDER, -1, 0));
    });
    // The bowsprit and the figurehead, the anchor, cannons (they work!) and lanterns.
    for (let i = 0; i < 4 + s * 2; i++) if (L + i <= L + 3) k.put(L + Math.min(3, i) - (i > 3 ? i - 3 : 0), sheer(L) + 1 + Math.floor(i / 2), c, LOG);
    k.put(L, D - 1, c, GOLD);
    k.put(L + 1, D, c, GOLD);
    for (let a = ca + 3; a < L * 0.62; a += 3) for (const sd of [-1, 1]) {
      const b = c + sd * (cw(a) - 1);
      if (!k.free(a, D + 1, b) || Math.abs(a - ha) < 2) continue;
      k.put(a, D + 1, b, METAL);
      k.real.add(`${a},${D + 1},${b}`);
      k.put(a, D + 2, b, BLACK);
      k.put(a, D - 2, c + sd * cw(a), BLACK);
    }
    // How you get aboard: a jetty, and a ladder up the side.
    const ja = ha + 2, jb = c - Math.floor(wide(ja)) - 1;
    k.keep(ja, ja, 1, D + 3, 0, jb + 2);
    k.box(ja, ja + 1, 0, 0, 0, jb, PLANKS);
    k.box(ja, ja, 1, D, jb + 1, jb + 1, o.trim);
    k.clear(ja, ja, D + 1, D + 4, jb, jb + 2);
    k.put(ja, D, jb + 1, PLANKS);
    for (let u = 1; u <= D; u++) k.put(ja, u, jb, f(LADDER, 0, -1));
    // The kraken: great curling arms out of the sea, with pink suckers.
    const arms = [[-0.55, -1, 0.3], [0.35, -1, -0.5], [0.8, 1, -0.4], [-0.2, 1, 0.5], [-0.85, 1, 0.2], [0.05, -1, 0.6]].slice(0, s ? 6 : 4);
    for (const [t, sd, tw] of arms) {
      const a0 = t * L, z0 = c + sd * (c - 1.8), tall = D + 5 + s * 3 + spot(t * 10, 1, 1) * 4, thick = 1.15 + s * 0.35;
      for (let i = 0; i <= 60; i++) {
        const v = i / 60, g = v * 5.2, curl = Math.max(0, v - 0.62) * 2.6, r = thick * (1 - v * 0.62);
        const a = a0 + Math.sin(g * 0.8) * tw * 5 + Math.cos(curl * 4) * curl * 1.5 * tw * 2, u = tall * Math.min(1, v * 1.45) - curl * 2 + Math.sin(curl * 4) * curl * 1.4, z = z0 - sd * (Math.max(0, v - 0.3) ** 1.4 * (out + 0.5) - curl * 0.8);
        for (let x = Math.floor(a - r); x <= a + r + 1; x++) for (let y1 = Math.max(0, Math.floor(u - r)); y1 <= u + r + 1; y1++) for (let z1 = Math.floor(z - r); z1 <= z + r + 1; z1++)
          if (Math.hypot(x - a, y1 - u, z1 - z) <= r + 0.15 && z1 >= 0 && z1 <= 2 * c && Math.abs(x) <= L + 3 && Math.abs(x - ja - 0.5) > 1.6 && !k.has(x, y1, z1) | (k.at(x, y1, z1) === WATER)) k.put(x, y1, z1, (z1 - z) * sd < -r * 0.45 && (i >> 1) % 2 ? PINK : o.beast);
      }
    }
    // Its eyes, watching from the water.
    if (s) for (const a of [-1, 1]) {
      k.shape(ball(a * 2.2 - L * 0.1, 0.5, 3, 1.9, 2, 1.9), [-L, L, 0, 4, 0, 7], o.beast, true);
      k.put(Math.round(a * 2.2 - L * 0.1), 1, 1, o.glow);
      k.put(Math.round(a * 2.2 - L * 0.1), 2, 1, o.glow);
    }
  },

  // An island that floats in the sky, waterfalls pouring off its edges, with a house on top. (Take
  // the elevator.) And a rainbow.
  island(k, o) {
    const s = o.s, R = [8.4, 14, 22][s], c = Math.ceil(R), Y = [16, 22, 28][s], deep = [9, 14, 20][s];
    const edge = (a, b) => {
      const g = Math.atan2(b - c, a);
      return R - 1.2 + Math.sin(g * 3 + 1) * 0.5 + Math.sin(g * 7) * 0.6;
    };
    const rock = (a, u, b) => {
      const d = Math.hypot(a, b - c), t = (Y - u) / deep;
      return t >= 0 && t <= 1 && d <= edge(a, b) * (1 - t) ** 0.75 + spot(a, 1, b) * 1.4 * t - (t > 0.2 ? spot(a, u, b) : 0);
    };
    k.shape(rock, [-c, c, Y - deep, Y, 0, 2 * c], (a, u, b) => (u === Y ? GRASS : u > Y - 3 ? DIRT : spot(a, u, b) < 0.05 ? o.glow : spot(a, u, b) < 0.3 ? COBBLE : o.wall));
    // Roots and crystals hanging down.
    for (let i = 0; i < 12 + s * 8; i++) {
      const g = i * 2.4, d = R * 0.75 * Math.sqrt(spot(i, 9, 9)), a = Math.round(Math.cos(g) * d), b = Math.round(c + Math.sin(g) * d);
      for (let u = Y - 1; u > 2; u--) if (!k.has(a, u, b) && k.has(a, u + 1, b) && !rock(a, u, b)) {
        const n = 1 + Math.floor(spot(i, 2, 2) * 3);
        for (let e = 0; e < n; e++) k.put(a, u - e, b, i % 3 ? LEAVES : o.glow);
        break;
      }
    }
    // Waterfalls into a pool far below, with spray and stepping stones.
    for (let a = -c; a <= c; a++) for (let b = 0; b <= 2 * c; b++) {
      const d = Math.hypot(a, b - c) + spot(a, 5, b) * 0.6;
      if (d < R * 0.86) k.put(a, 0, b, WATER);
      else if (d < R * 0.98) k.put(a, 0, b, spot(a, 6, b) < 0.3 ? COBBLE : spot(a, 6, b) < 0.5 ? FLOWERS : 0);
    }
    for (const g of s ? [-2.3, 0.15, 2.0, 3.5] : [-2.4, 0.2, 2.2]) {
      let a = 0, b = c;
      for (let d = 0; d < R + 2; d += 0.25) {
        const x = Math.round(Math.cos(g) * d), z = Math.round(c + Math.sin(g) * d);
        if (!rock(x, Y, z)) {
          [a, b] = [x, z];
          break;
        }
        if (d > R - 3.5) k.put(x, Y, z, WATER), k.has(x, Y - 1, z) || k.put(x, Y - 1, z, STONE);
      }
      for (const w of s ? [0, 1] : [0]) {
        const [x, z] = Math.abs(Math.cos(g)) > 0.7 ? [a, b + w] : [a + w, b];
        if (z >= 0 && z <= 2 * c && Math.abs(x) <= c && !k.has(x, Y, z)) k.box(x, x, 1, Y, z, z, (i, u, j) => (k.has(i, u, j) ? k.at(i, u, j) : FALLS));
      }
    }
    // The elevator: a glowing shaft from the front, up to the edge of the grass.
    const eb = [...Array(c).keys()].find(b => rock(0, Y, b) && rock(0, Y, b + 1)) + (s ? 1 : 0);
    k.clear(-1, 1, 1, Y - 1, eb - 1, eb);
    k.box(-1, 1, 0, 0, 0, eb - 1, STONE);
    k.lift(0, eb, S, [1], Y + 1);
    k.put(0, 0, eb, STONE);
    for (const a of [-1, 1]) k.box(a, a, 1, Y, eb, eb, (x, u) => (u % 4 === 0 ? o.glow : PANE));
    k.put(0, Y, eb - 1, PLANKS);
    for (const a of [-1, 1]) k.put(a, Y, eb - 1, PLANKS), k.put(a, Y, eb, PLANKS), k.rail(a, Y + 1, eb - 1, S, [a, 0]);
    k.hole(0, Y, eb);
    k.put(0, Y, eb, k.at(0, Y - 2, eb) || STONE);
    const top = Y + 1;
    const hb = eb + 1;
    if (!s) {
      // A snug little cottage: living room and kitchen, up to bed under the roof.
      const b0 = hb + 2, b1 = b0 + 8, w = 5;
      k.walls(-w, w, top, top + 3, b0, b1, (a, u, b) => (Math.abs(a) === w && (b === b0 || b === b1) ? LOG : o.house));
      k.box(-w, w, top + 4, top + 4, b0, b1, PLANKS);
      k.gate(0, top, b0);
      for (const a of [-w, w]) k.box(a, a, top + 1, top + 2, b0 + 3, b0 + 5, PANE);
      for (const a of [-3, 3]) k.box(a, a, top + 1, top + 2, b0, b0, PANE);
      gable(k, -w, w, b0, b1, top + 5, o.trim, o.house);
      k.climb(1, top, b1 - 6, N, H, 0);
      k.room('living', -w + 1, -1, b0 + 1, b1 - 1, top, W, { h: 4 });
      k.room('kitchen', 2, w - 1, b0 + 1, b1 - 1, top, E, { h: 4 });
      k.room('bedroom', -w + 2, w - 2, b0 + 1, b1 - 1, top + H, S, { h: 3 });
      k.box(0, 0, top + 6, top + 7, b0, b0, PANE);
    } else {
      // A whole house, from the house plan.
      const kk = k.fresh(), at = s > 1 ? hb + 6 : hb + 2;
      HOMES.house(kk, { s: 0, floors: 2, wall: o.house, trim: o.trim, glow: o.glow, extra: o.extra });
      for (const [a, u, b, v, g] of kk.done()) if (rock(a, Y, b + at)) k.cells.set(`${a},${u + top},${b + at}`, [a, u + top, b + at, v, ...(g ? [`h${g}`] : [])]);
      if (s > 1) {
        const [pa, pb] = [-14, c];
        k.ring(pa, pb, 3.2, Y, Y, SAND, true);
        k.ring(pa, pb, 2.4, Y, Y, WATER, true);
        k.box(14, 16, top, top, c - 1, c + 1, BOUNCE);
        k.put(14, top, c + 5, PICNIC);
        for (const [dx, dz] of [N, S, E, W]) k.put(13 + dx, top, c - 6 + dz, COBBLE);
        k.put(13, top, c - 6, LOG);
      }
    }
    // Trees, flowers, and the rainbow.
    for (let i = 0; i < 6 + s * 7; i++) {
      const g = i * 2.4 + 0.5, d = R * (0.72 + 0.12 * spot(i, 1, 4)), a = Math.round(Math.cos(g) * d), b = Math.round(c + Math.sin(g) * d);
      if (!rock(a, Y, b) || k.at(a, Y, b) !== GRASS || !k.free(a, top, b) || (Math.abs(a) < 3 && b < c) || [E, W, N, S].some(([x, z]) => k.has(a + x, top, b + z))) continue;
      if (s && i % 2) k.tree(a, b, 4, 1 + (i % 3 ? 1 : 0), i % 4 === 1 ? PINK : LEAVES, top);
      else k.put(a, top, b, LEAVES);
    }
    for (let a = -c; a <= c; a++) for (let b = 0; b <= 2 * c; b++) if (k.at(a, Y, b) === GRASS && k.free(a, top, b) && spot(a, 8, b) < 0.2 && !(Math.abs(a) < 2 && b < c)) k.put(a, top, b, FLOWERS);
    const ra = -Math.round(R * 0.62), rb = c + Math.round(R * 0.45);
    if (rock(ra, Y, rb)) {
      k.clear(ra, ra, top, top + 6, rb, rb);
      k.put(ra, Y, rb, SKY);
      k.put(ra, top, rb, RAINBOW);
    }
    // Little rocks floating by.
    for (const [g, u, r] of [[0.8, Y - 7, 1.4], [2.7, Y - 10, 1.8], [4, Y - 5, 1.2]]) {
      const a = Math.cos(g) * (c - 2), b = c + Math.sin(g) * (c - 2);
      k.shape((i, j, l) => !rock(i, j, l) && !k.has(i, j, l) && Math.hypot(i - a, (j - u) * (j > u ? 2 : 0.8), l - b) <= r, [-c, c, 2, Y, 0, 2 * c], (i, j) => (j >= u ? GRASS : STONE), true);
    }
  },

  // A rocket on its launch pad, with a tower beside it: ride the elevator up and walk across. Bunks,
  // a lab, a kitchen, and the cockpit at the top.
  rocket(k, o) {
    const s = o.s, r = [4, 5.4, 7.4][s], n = o.floors, y0 = 5, body = y0 + n * H, c = Math.ceil(r + 4), nose = Math.round(r * 2.1), gx = Math.ceil(r) + 3, B = [-c, c, 0, body + nose + 4, 0, 2 * c];
    const inside = lathe(0, c, u => (u < y0 ? (u >= 3 ? r - 0.8 : 0) : u < body ? r : r * (1 - ((u - body) / nose) ** 1.7)));
    // The pad, with the flames roaring out from under it.
    k.ring(0, c, c - 0.5, 0, 0, (a, u, b) => (Math.round(Math.hypot(a, b - c)) % 4 === 0 ? YELLOW : CONCRETE), true);
    for (let a = -c; a <= c; a++) for (let b = 0; b <= 2 * c; b++) {
      const d = Math.hypot(a, b - c), h = (r + 1.8 - d) * 0.9 + spot(a, 1, b) * 1.6;
      if (d < r + 1.6) for (let u = 1; u < Math.min(4, h); u++) k.put(a, u, b, lava(a, u, b));
      else if (d < r + 3.2 && spot(a, 2, b) < 0.4) k.put(a, 1, b, spot(a, 3, b) < 0.6 ? SNOW : LAMP);
    }
    k.shape(inside, B, (a, u, b) => {
      if (u >= body) return u < body + 2 || u > body + nose - 3 ? o.trim : o.wall;
      if (u < y0) return BLACK;
      const v = (u - y0) % H, g = Math.atan2(b - c, a);
      if (u - y0 === 1 || u === body - 2) return o.trim;
      if (Math.abs(g + Math.PI / 2) < 1.8 / r && u > y0 + 4 && u < body - 4) return (u >> 1) % 2 ? o.trim : o.wall; // (a check down the front)
      return v === 4 ? o.trim : o.wall;
    });
    for (let i = 0; i <= n; i++) k.deck(inside, y0 - 1 + i * H, [-c, c, 0, 2 * c], i ? PLANKS : METAL);
    // Round windows all the way up.
    for (let i = 0; i < n; i++) for (let g = 0; g < 6; g++) {
      const e = -Math.PI / 2 + (g + 0.5) * (Math.PI / 3), a = Math.round(Math.cos(e) * r), b = Math.round(c + Math.sin(e) * r);
      for (const u of [1, 2]) if (typeof k.at(a, y0 + i * H + u, b) === 'number') k.put(a, y0 + i * H + u, b, PANE);
    }
    for (let a = -2; a <= 2; a++) for (let u = body + 1; u < body + 4; u++) { // the cockpit's windscreen
      const b = [...Array(c).keys()].find(z => inside(a, u, z));
      if (b !== undefined && Math.abs(a) < r * 0.6) k.put(a, u, b, TINTED);
    }
    // Fins, and (M and L) a booster on each side.
    for (const [da, db] of [W, N, S, ...(s ? [] : [])]) for (let i = 0; i < 4; i++) for (let u = 1; u < 11 - i * 2.5; u++) k.put(Math.round(da * (r + i)), u + (i < 3 ? 1 : 0), Math.round(c + db * (r + i)), i === 3 || u > 9 - i * 2.5 ? o.trim : o.wall);
    if (s) for (const g of [-2.3, 2.3, -0.75]) {
      const a = Math.cos(g) * (r + 1.6), b = c + Math.sin(g) * (r + 1.6), h = 9 + s * 5;
      k.shape(lathe(Math.round(a), Math.round(b), u => (u < 2 ? 0 : u < h ? 1.5 : 1.5 * (1 - (u - h) / 4))), B, (i, u) => (u < 4 ? BLACK : u > h - 1 ? o.trim : MARBLE), true);
    }
    k.box(0, 0, body + nose, body + nose + 3, c, c, (a, u) => (u > body + nose + 2 ? o.glow : METAL));
    // Inside.
    k.spiral(0, c, y0, n * H, { step: METAL, post: METAL });
    const kinds = [['kids', 'games'], ['lab', 'office'], ['kitchen', 'bath'], ['living', 'library'], ['cinema', 'spa'], ['office', 'music']], m = Math.floor(r * 0.86), mb = Math.floor(r * 0.66);
    const room = (a, u, b) => Math.hypot(a, b - c) <= r - 0.7;
    for (let i = 0; i < n; i++) {
      const [l, rr] = i === n - 1 ? ['bedroom', 'living'] : kinds[i];
      const y = y0 + i * H;
      k.keep(Math.floor(r) - 1, Math.ceil(r) + 1, y, y + 1, c - 1, c + 1);
      k.keep(2, Math.ceil(r), y, y + 1, c, c);
      roomsIn(k, room, y, [-m, m, c - mb, c + mb], [[l, -m, -2, c - mb, c + mb, W], [rr, 2, m, c - mb, c - 1, S], [rr === 'living' ? 'living' : l, 2, m, c + 1, c + mb, N]], { glow: o.glow });
    }
    // The cockpit.
    const cy = body, cr = Math.floor(r * 0.75);
    for (const a of [-1, 1]) {
      const b = c - cr + (s ? 1 : 1);
      k.put(a, cy, b, f(DESK, 0, -1));
      k.put(a, cy + 1, b, f(COMPUTER, 0, 1));
      if (k.free(a, cy, b + 1) || s) k.put(a, cy, b + 1, f(SWIVEL, 0, -1));
    }
    // The tower: red girders, the elevator, and a bridge to every floor.
    const gt = body + 3;
    k.clear(gx - 1, gx + 1, 1, gt, c - 1, c + 1);
    for (const a of [gx - 1, gx + 1]) for (const b of [c - 2, c + 2]) k.box(a, a, 1, gt, b, b, o.tower);
    for (let u = 4; u <= gt; u += 1) for (const b of [c - 2, c + 2]) if (u % 4 === 0) k.box(gx - 1, gx + 1, u, u, b, b, o.tower);
      else if (u % 4 === 2) k.put(gx, u, b, o.tower);
    const stops = [1, ...Array.from({ length: n }, (_, i) => y0 + i * H)];
    k.lift(gx, c, W, stops, y0 + (n - 1) * H + 2);
    k.hole(gx - 1, y0 + (n - 1) * H + 2, c);
    k.box(gx, gx, y0 + (n - 1) * H + 2, gt, c, c, o.tower);
    for (let i = 0; i < n; i++) {
      const y = y0 + i * H;
      for (let a = Math.floor(r) - 1; a < gx; a++) {
        k.clear(a, a, y, y + 1, c, c);
        if (!k.has(a, y - 1, c)) k.put(a, y - 1, c, METAL);
        if (a > r) for (const b of [c - 1, c + 1]) k.put(a, y - 1, b, METAL), k.rail(a, y, b, [0, b - c]);
      }
      k.gate(Math.round(r), y, c, E);
    }
    k.box(gx, gx, gt + 1, gt + 3, c, c, (a, u) => (u === gt + 3 ? RED : METAL));
    k.clear(gx - 2, gx - 1, 1, 2, c - 1, c + 1);
    for (const b of [0, 2 * c]) for (const a of [-3, 3]) k.put(a, 1, b === 0 ? 1 : b - 1, TORCH);
  },

  // A robot as tall as a tower. The elevator goes up into its chest, where there's a home; the
  // cockpit's behind its eyes. It's got a sword made of light.
  mech(k, o) {
    const s = o.s, q = [1, 1.5, 2][s], n = [2, 3, 4][s], c = Math.round(7 * q), leg = Math.round(11 * q), chest = n * H + 1, tw = Math.round(5 * q), td = Math.round(4 * q), top = leg + chest, hw = Math.max(3, Math.round(2.9 * q)), Q = v => Math.round(v * q), edge = Math.round(8.4 * q);
    const plate = (a0, a1, y0, y1, b0, b1, v = o.wall, line = o.trim) => k.box(a0, a1, y0, y1, b0, b1, (a, u, b) => {
      const e = (a === a0 || a === a1) + (u === y0 || u === y1) + (b === b0 || b === b1);
      return e > 1 ? line : v;
    });
    for (const sd of [-1, 1]) {
      const x = (v, w) => (sd < 0 ? [-v - w, -v] : [v, v + w]);
      const [f0, f1] = x(Q(1.6), Q(3.4));
      plate(f0, f1, 0, Q(2), c - Q(4), c + Q(3)); // feet
      k.box(f0 + 1, f1 - 1, 0, Q(1), c - Q(4) - 1, c - Q(4) - 1, o.trim);
      const [l0, l1] = x(Q(2), Q(2.4));
      k.box(l0 + (s ? 1 : 0), l1 - (s ? 1 : 0), Q(2) + 1, leg - 1, c - Q(1), c + Q(1.4), METAL); // shins and thighs
      plate(l0, l1, Q(3), Q(5.6), c - Q(1.8), c + Q(1.8));
      plate(l0, l1, Q(7.6), leg - 1, c - Q(1.8), c + Q(1.8));
      k.shape(ball((l0 + l1) / 2, Q(6.6), c - Q(1), 1.5 * q), [l0 - 1, l1 + 1, 0, leg, 0, 2 * c], o.glow, true); // knees
    }
    // The chest: a home on every floor, with a big round heart of light, vents and stripes.
    const inside = brick(-tw, tw, leg, top - 1, c - td, c + td);
    k.shape(inside, [-tw, tw, leg, top, c - td, c + td], (a, u, b) => {
      const e = (Math.abs(a) === tw) + (u === leg || u === top - 1) + (Math.abs(b - c) === td);
      return e > 1 ? o.trim : Math.abs(a) === tw && (u - leg) % 3 === 0 ? BLACK : o.wall;
    });
    for (let i = 1; i < n; i++) k.deck(inside, leg + i * H, [-tw, tw, c - td, c + td], PLANKS);
    const hy = leg + Math.round(chest * 0.55), hr = 2 * q;
    for (let a = -tw + 1; a < tw; a++) for (let u = leg + 1; u < top - 1; u++) {
      const d = Math.hypot(a, u - hy);
      if (d <= hr) k.put(a, u, c - td, d <= hr * 0.6 ? o.glow : PANE);
      else if (d <= hr + 1) k.put(a, u, c - td, o.trim);
      else if (Math.abs(a) > tw - Q(1.6) && u > top - Q(4)) k.put(a, u, c - td, (u + Math.abs(a)) % 2 ? YELLOW : BLACK);
    }
    k.box(-Q(2.6), Q(2.6), leg - Q(1), leg - 1, c - Q(1.6), c + Q(1.6), METAL);
    for (const a of [-tw, tw]) for (let i = 0; i < n; i++) k.box(a, a, leg + 2 + i * H, leg + 3 + i * H, c - 1, c + 1, PANE);
    // Shoulders, arms: one up high with the sword, one with a cannon that works.
    const sy = top - Q(1.5);
    for (const sd of [-1, 1]) k.shape(ball(sd * (tw + Q(1.2)), sy, c, 2.3 * q), [-edge, edge, sy - 6 * q, sy + 6 * q, 0, 2 * c], (a, u) => (u === sy ? o.glow : spot(a, u, 3) < 0.1 ? o.trim : o.wall), true);
    const B = [-edge, edge, 0, top + 30 * q, 0, 2 * c], ax = tw + Q(1.8);
    k.shape(limb([-ax, sy, c], [-ax, sy - 4.5 * q, c - 1 * q], 1.2 * q), B, METAL, true);
    plate(-ax - Q(1.3), -ax + Q(1.3), sy - Q(9), sy - Q(4.6), c - Q(2.2), c + Q(0.8));
    k.box(-ax - Q(0.6), -ax + Q(0.6), sy - Q(8), sy - Q(6.4), Math.max(0, c - Q(5)), c - Q(2.3), BLACK);
    k.box(-ax - Q(0.6), -ax + Q(0.6), sy - Q(8), sy - Q(6.4), Math.max(0, c - Q(5)) - 0, Math.max(0, c - Q(5)), o.glow);
    k.shape(limb([ax, sy, c], [ax, sy + 5 * q, c - 1.4 * q], 1.2 * q), B, METAL, true);
    plate(ax - Q(1.2), ax + Q(1.2), sy + Q(4), sy + Q(7.6), c - Q(2.6), c + Q(0.4));
    const sb = c - Q(1.2), hy1 = sy + Q(8);
    k.box(ax - Q(1.4), ax + Math.min(Q(1.4), edge - ax), hy1, hy1 + Q(0.6), sb - Q(1), sb + Q(1), GOLD);
    for (let u = hy1 + 1; u < hy1 + Q(15); u++) {
      const w = u > hy1 + Q(13) ? 0 : Math.max(0, Q(0.9) - 0);
      k.box(ax - w, ax, u, u, sb, sb, (a, v) => (w && a === ax - w ? MARBLE : (v >> 1) % 6 ? o.glow : MARBLE));
    }
    // The head: a helmet with a visor you look out of, a crest, aerials.
    const ht = top + 1, hh = 6, h1 = hw + 1, hd = Math.max(3, Q(2.8));
    k.box(-Q(1.6), Q(1.6), top, top, c - Q(1.6), c + Q(1.6), METAL);
    k.shape(brick(-h1, h1, ht, ht + hh, c - hd, c + hd), [-h1, h1, ht, ht + hh, c - hd, c + hd], (a, u, b) => {
      if (b === c - hd && u >= ht + 2 && u <= ht + 3) return Math.abs(a) < h1 ? (Math.abs(a) < 1 ? BLACK : TINTED) : o.trim;
      if (b === c - hd && u < ht + 2 && Math.abs(a) < 2) return (a + u) % 2 ? BLACK : METAL;
      return (Math.abs(a) === h1) + (u === ht + hh || u === ht) + (Math.abs(b - c) === hd) > 1 ? o.trim : o.wall;
    });
    for (let i = 0; i < 4 + s * 2; i++) k.box(0, 0, ht + hh + 1, ht + hh + 1 + Math.round(Math.sin((i / (3 + s * 2)) * Math.PI) * 2 * q), c - hd + 1 + i, c - hd + 1 + i, o.crest);
    for (const sd of [-1, 1]) {
      k.box(sd * (h1 + 1), sd * (h1 + 1), ht + 2, ht + 4, c - 1, c + 1, o.trim);
      k.box(sd * (h1 + 1), sd * (h1 + 1), ht + 5, ht + 8 + s * 2, c, c, (a, u) => (u === ht + 8 + s * 2 ? o.glow : METAL));
    }
    // The elevator, from between its feet to its head.
    const lb = c + Math.min(td - 1, 2), stops = [0, ...Array.from({ length: n }, (_, i) => leg + 1 + i * H)];
    k.clear(-1, 1, 0, 2, 0, lb - 1);
    k.clear(0, 0, 0, leg, lb, lb);
    k.lift(0, lb, S, stops, ht + 1);
    for (let u = 3; u < leg; u++) for (const a of [-1, 1]) k.put(a, u, lb, u % 3 ? PANE : o.glow);
    for (const b of [lb - 1]) for (let i = 0; i < n; i++) if (!k.has(0, leg + i * H, b)) k.put(0, leg + i * H, b, PLANKS);
    k.clear(0, 0, ht + 1, ht + 3, lb - 1, lb);
    if (!k.has(0, ht, lb - 1)) k.put(0, ht, lb - 1, PLANKS);
    k.box(-h1 + 1, h1 - 1, ht, ht, c - hd + 1, c + hd - 1, (a, u, b) => (a === 0 && b === lb ? k.at(a, u, b) || METAL : PLANKS));
    const kinds = [['kitchen', 'bath'], ['living', 'kids'], ['bedroom', 'games'], ['cinema', 'library']];
    for (let i = 0; i < n; i++) {
      const y = leg + 1 + i * H, [l, r] = i === n - 1 ? ['bedroom', 'living'] : kinds[i];
      k.keep(-1, 1, y, y + 1, c - td + 1, lb - 1);
      k.room(l, -tw + 1, -2, c - td + 1, c + td - 1, y, W, { h: 4, glow: o.glow });
      k.room(r, 2, tw - 1, c - td + 1, c + td - 1, y, E, { h: 4, glow: o.glow });
    }
    for (const a of h1 > 4 ? [-3, -1, 1, 3] : [-2, 2]) {
      k.put(a, ht + 1, c - hd + 1, f(DESK, 0, -1));
      k.put(a, ht + 2, c - hd + 1, f(COMPUTER, 0, 1));
      k.put(a, ht + 1, c - hd + 2, f(SWIVEL, 0, -1));
    }
  },

  // A volcano with a skull for a door. It erupts when you right-click the top, rivers of lava run
  // down it, and inside's a villain's hideout.
  volcano(k, o) {
    const s = o.s, R = [8.4, 14.4, 22.4][s], c = Math.ceil(R), n = [2, 3, 5][s], top = n * H + (s ? 1 + s : 3), mouth = [2.6, 3.6, 5][s], B = [-c, c, 0, top + 3, 0, 2 * c];
    const rad = u => mouth + (R - 0.6 - mouth) * (1 - u / top) ** (s ? 1.35 : 0.8);
    const cone = (a, u, b) => u <= top && Math.hypot(a, b - c) + (spot(Math.round(a / 2), 0, Math.round(b / 2)) - 0.3) * (u < top - 1 ? 1.1 : 0) <= rad(u);
    const flows = [-0.75, 0.5, 2.1, 3.9, -2.45], wob = (g, q, u) => Math.abs(Math.atan2(Math.sin(g - q - Math.sin(u * 0.5) * 0.09), Math.cos(g - q - Math.sin(u * 0.5) * 0.09)));
    k.shape(cone, B, (a, u, b) => {
      const g = Math.atan2(b - c, a), w = 1.15 / Math.max(2, rad(u));
      if (flows.some((q, i) => wob(g, q, u) < w && u > (i % 2 ? top * 0.3 : -1))) return lava(a, u, b);
      return u > top - 2 ? (spot(a, u, b) < 0.4 ? lava(a, u, b) : BLACK) : spot(a, u, b) < 0.28 ? o.trim : spot(a, u, b) > 0.95 && u < top * 0.4 ? LEAVES : o.wall;
    });
    // The top: a lake of lava, and in it a cone that really erupts.
    k.ring(0, c, mouth, top - 1, top - 1, BLACK, true);
    k.clear(-1, 1, top, top + 4, c - 1, c + 1);
    for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) {
      const d = Math.hypot(a, b);
      if (Math.max(Math.abs(a), Math.abs(b)) < 2) k.put(a, top, c + b, a || b ? STONE : ORANGE);
      else if (d < mouth - 0.6) k.put(a, top, c + b, lava(a, 1, b));
    }
    // The skull: glowing eyes, and its mouth's the way in.
    const w = s ? 4 : 3, sf = u => [...Array(c).keys()].find(b => cone(0, u, b)) ?? c, z = Math.max(1, sf(3) - (s ? 1 : 0)), hy = s ? 9 : 7;
    for (let a = -w; a <= w; a++) for (let u = 0; u <= hy; u++) {
      const v = u > hy / 2 ? Math.hypot(a / (w + 0.3), (u - hy * 0.55) / (hy * 0.5)) <= 1 : Math.abs(a) <= w - 1;
      if (!v) continue;
      const back = Math.max(z, (() => {
        for (let b = 0; b < c; b++) if (cone(a, u, b)) return b;
        return z;
      })());
      k.box(a, a, u, u, z, back, MARBLE);
    }
    const ey = Math.round(hy * 0.6);
    for (const sd of [-1, 1]) {
      k.box(sd * (w - 2) - (s && sd < 0 ? 1 : 0), sd * (w - 2) + (s && sd > 0 ? 1 : 0), ey, ey + 1, z, z, o.glow);
      for (const a of [1, 2]) k.put(sd * a, 3, z, a % 2 ? BLACK : MARBLE);
    }
    k.put(0, ey - 1, z, BLACK);
    k.clear(-1, 1, 0, 2, 0, z);
    k.put(0, 2, z, MARBLE); // (a tooth)
    // Inside: the war room, the bedrooms, a pool of lava lamps… all round one big staircase.
    const room = (a, u, b) => Math.hypot(a, b - c) <= rad(u + 2) - 1.4;
    for (let i = 1; i < n; i++) k.deck(cone, i * H - 1, [-c, c, 0, 2 * c], (a, u, b) => (Math.hypot(a, b - c) < rad(u) ? METAL : 0));
    k.spiral(0, c, 0, (n - 1) * H, { step: METAL, post: BLACK });
    for (let b = z; b < c - 1; b++) k.clear(0, 0, 0, 1, b, b), k.keep(0, 0, 0, 1, b, b);
    k.gate(0, 0, z + 1);
    for (const a of [-1, 1]) k.box(a, a, 0, 2, z + 1, z + 1, BLACK);
    k.put(0, 2, z + 1, BLACK);
    const kinds = [['office', 'lab'], ['living', 'kitchen'], ['cinema', 'bath'], ['games', 'kids'], ['bedroom', 'living']];
    for (let i = 0; i < n; i++) {
      const y = i * H, m = Math.max(3, Math.floor((rad(y + 3) - 1.2) * 0.84)), mb = Math.max(2, Math.floor((rad(y + 3) - 1.2) * 0.6)), [l, r] = i === n - 1 ? ['bedroom', 'living'] : kinds[i];
      const list = [[l, -m, -2, c - mb, c + mb, W], [r, 2, m, c - mb, c + mb, E]];
      if (s && !i) list[0] = ['office', -m, -2, c - mb, c - 1, W], list[1] = ['lab', 2, m, c - mb, c - 1, E], list.push(['treasure', -m, -2, c + 1, c + mb, W], ['games', 2, m, c + 1, c + mb, E]);
      roomsIn(k, room, y, [-m, m, c - mb, c + mb], list, { glow: o.glow, light: LANTERN, h: 4 });
    }
    // Hot rocks, palms and torches round the bottom.
    for (const a of [-3, 3]) k.put(a, 0, Math.max(0, z - 1), TORCH);
    for (let i = 0; i < 20 + s * 20; i++) {
      const g = i * 2.4, r = R * (0.93 + 0.1 * spot(i, 1, 1)), a = Math.round(Math.cos(g) * r), b = Math.round(c + Math.sin(g) * r);
      if (Math.abs(a) <= c && b >= 0 && b <= 2 * c && k.free(a, 0, b)) k.put(a, 0, b, i % 4 ? COBBLE : ORANGE);
    }
    if (s) for (const [a, b] of [[-c + 3, 3], [c - 3, 3]]) k.palm(a, b, 6);
  },

  // A flying saucer that's just landed (or it's just leaving). Beam up in the elevator: there's a
  // whole crew's home inside, and a bridge under the glass dome.
  ufo(k, o) {
    const s = o.s, R = [8.4, 13.4, 20.4][s], c = Math.ceil(R), y0 = [7, 8, 11][s], th = [2, 3, 5][s], cap = 5, dr = R * 0.5, dome = Math.round(dr * 0.9), B = [-c, c, 0, y0 + 30, 0, 2 * c];
    const D = (a, b) => Math.hypot(a, b - c);
    const saucer = (a, u, b) => {
      const d = D(a, b) / R;
      return u < y0 ? d * d + ((y0 - u) / (th + 0.6)) ** 2 <= 1 : u <= y0 + cap && d <= 1 - 0.42 * ((u - y0) / cap) ** 1.6;
    };
    const lights = [o.glow, NEON_PINK, NEON_BLUE, YELLOW];
    k.shape(saucer, B, (a, u, b) => {
      const g = Math.round((Math.atan2(b - c, a) / Math.PI) * Math.round(R * 1.2)), d = D(a, b) / R;
      if ((u === y0 || u === y0 - 1) && d > 0.88) return g % 2 ? o.trim : lights[Math.abs(g >> 1) % 4];
      if (u < y0) return Math.round(D(a, b)) % 4 === 1 ? o.trim : o.wall;
      if (u === y0 + 2 && d > 0.8) return g % 3 ? TINTED : o.wall; // (portholes all round)
      return u === y0 + cap || g % 6 === 0 ? o.trim : o.wall;
    });
    k.deck(saucer, y0, [-c, c, 0, 2 * c], METAL);
    k.deck((a, u, b) => D(a, b) <= R * 0.62, y0 + cap, [-c, c, 0, 2 * c], METAL);
    // The dome, and an aerial on top of it.
    const yd = y0 + cap;
    k.shape((a, u, b) => u > yd && Math.hypot(D(a, b) / dr, (u - yd) / dome) <= 1, B, (a, u, b) => (Math.round((Math.atan2(b - c, a) / Math.PI) * 12) % 4 === 0 && D(a, b) > 1.5 ? o.trim : PANE));
    k.box(0, 0, yd + dome, yd + dome + 3, c, c, (a, u) => (u === yd + dome + 3 ? o.glow : METAL));
    // Three legs with round feet.
    for (const g of [Math.PI / 2, -Math.PI / 6 - 0.35, Math.PI * 7 / 6 + 0.35]) {
      const p = [Math.cos(g) * R * 0.5, y0 - th + 1, c + Math.sin(g) * R * 0.5], e = [Math.cos(g) * R * 0.78, 0, c + Math.sin(g) * R * 0.78];
      k.shape(limb(p, e, 0.75), B, (a, u, b) => (saucer(a, u, b) ? k.at(a, u, b) : METAL), true);
      k.ring(Math.round(e[0]), Math.round(e[2]), 1.3, 0, 0, o.trim, true);
    }
    // The beam: the elevator's in it. Rings of light on the ground, where the grass got flattened.
    const lb = c + 1, bot = y0 - th;
    for (let u = 1; u < bot; u++) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const d = Math.hypot(a, b);
      if (d > 1.5 && d <= 2.3 && (a + b + u) % 2 === 0 && !(b < 0 && u < 3)) k.put(a, u, lb - 0 + b, u % 2 ? PANE : o.glow);
    }
    for (let a = -c; a <= c; a++) for (let b = 0; b <= 2 * c; b++) {
      const d = D(a, b);
      if (k.free(a, 0, b) && d < R * 0.95 && d > 3 && (Math.round(d) % 5 === 0 || Math.abs(Math.hypot(Math.abs(a) - R * 0.5, b - c) - 2) < 0.5)) k.put(a, 0, b, spot(a, 1, b) < 0.7 ? HAYLIKE : FLOWERS);
    }
    k.clear(-1, 1, 0, 2, 0, lb - 1);
    k.lift(0, lb, S, [0, y0 + 1, yd + 1], yd + 3);
    k.hole(0, yd + 3, lb - 1);
    if (!k.has(0, y0, lb - 1)) k.put(0, y0, lb - 1, METAL);
    k.box(0, 0, bot + 1, y0, lb - 1, lb - 1, METAL);
    k.put(0, yd, lb - 1, METAL);
    k.put(0, yd + 3, lb, o.glow);
    // Living quarters all round, and the bridge upstairs.
    const y = y0 + 1, m = Math.floor(R * 0.74), mb = Math.floor(R * 0.56), room = (a, u, b) => D(a, b) <= R * 0.86 - 0.6;
    k.keep(-1, 1, y, y + 1, c - mb, c + mb);
    const g2 = { glow: o.glow, h: 4 };
    if (!s) roomsIn(k, room, y, [-m, m, c - mb, c + mb], [['living', -m, -2, c - mb, c + mb, W], ['bedroom', 2, m, c - 1, c + mb, N], ['kitchen', 2, m, c - mb, c - 2, E]], g2);
    else {
      k.keep(-m, m, y, y + 1, c, c);
      roomsIn(k, room, y, [-m, m, c - m, c + m], [['living', -m, -2, c - mb, c - 1, W], ['bedroom', -m, -2, c + 1, c + mb, W], ['kitchen', 2, m, c - mb, c - 1, E], ['kids', 2, m, c + 1, c + mb, E], ['lab', -4, 4, c + mb, c + m, N]], g2);
    }
    const v = yd + 1, e = Math.floor(dr * 0.62);
    for (let a = -e; a <= e; a += 2) {
      const b = Math.round(c - Math.sqrt(Math.max(1, (dr * 0.72) ** 2 - a * a)));
      if (!k.free(a, v, b)) continue;
      k.put(a, v, b, f(DESK, 0, -1));
      k.put(a, v + 1, b, f(COMPUTER, 0, 1));
      if (k.free(a, v, b + 1)) k.put(a, v, b + 1, f(SWIVEL, 0, -1));
    }
    if (s) k.room('games', -e, e, c + 3, c + e, v, N, { h: 3, glow: o.glow, light: 0 });
  },

  // A water park: twisting slides (go on, they work), a pool with a beach, a giant rubber duck,
  // waterfalls, a snack bar with a TV, and trampolines.
  waterpark(k, o) {
    const s = o.s, w = [8, 15, 23][s], d = [17, 28, 40][s], ty = [8, 11, 15][s], pz = s ? 11 : 6, B = [-w, w, 0, 40, 0, d];
    // The beach, and the pool with its wavy edge.
    const pool = (a, b) => ((a / (w - 1.4)) ** 4 + ((b - pz) / (pz - 1.2)) ** 4) + Math.sin(a * 0.9) * 0.06 <= 1;
    for (let a = -w; a <= w; a++) for (let b = 0; b <= d; b++) k.put(a, 0, b, pool(a, b) && b > 0 ? WATER : b <= pz * 2 + 1 ? SAND : (a + b) % 2 ? PAVING : PAVING);
    const ground = 0;
    // Slides, from a tower: down a step at a time, round the corners, into the pool.
    const run = (a, y, b, path, color) => {
      let [x, u, z] = [a, y, b], prev = null;
      const lay = (da, db) => {
        k.clear(x, x, u, u + 2, z, z);
        k.put(x, u, z, f(SLIDE, da, db));
        if (u > 1) k.put(x, u - 1, z, color);
        const [ra, rb] = [Math.abs(db), Math.abs(da)];
        for (const e of [-1, 1]) if (!k.has(x + ra * e, u, z + rb * e)) k.put(x + ra * e, u, z + rb * e, color);
        if (u > 2 && u % 5 === 0) for (let v = u - 2; v >= 1 && !k.has(x, v, z); v--) k.put(x, v, z, METAL);
        prev = [da, db];
      };
      for (const [da, db, n] of path) for (let i = 0; i < n && u > 0; i++) {
        lay(da, db);
        x += da;
        z += db;
        u--;
      }
      return [x, z, prev];
    };
    // The tower: floors with rails, stairs up inside, a stripy roof.
    const tz = d - 4, tower = (ta, h, roof) => {
      k.box(ta - 2, ta + 2, 0, 0, tz - 2, tz + 2, CONCRETE);
      for (const a of [-2, 2]) for (const b of [-2, 2]) k.box(ta + a, ta + a, 1, h + 3, tz + b, tz + b, o.wall);
      for (let y = h; y > 3; y -= 4) k.box(ta - 2, ta + 2, y - 1, y - 1, tz - 2, tz + 2, (a, u, b) => (Math.abs(a - ta) === 2 || Math.abs(b - tz) === 2 ? o.trim : PLANKS));
      k.spiral(ta, tz, 1, h - 1, { step: PLANKS, post: o.wall, turn: 2 });
      for (let e = 0; e < 4; e++) k.walls(ta - 3 + e, ta + 3 - e, h + 4 + e, h + 4 + e, tz - 3 + e, tz + 3 - e, e % 2 ? SNOW : roof);
      k.put(ta, h + 8, tz, o.glow);
    };
    const jobs = s === 0 ? [[-5, 8, RED], [5, 8, BLUE]] : s === 1 ? [[-11, ty, RED], [0, ty + 2, GREEN], [11, ty, BLUE]] : [[-19, ty, RED], [-8, ty + 4, YELLOW], [4, ty + 4, GREEN], [18, ty, BLUE]];
    for (const [ta, h, c] of jobs) tower(ta, h, c);
    // The duck. He's enormous.
    const q = [1, 1.6, 2.3][s], da = [3, 7, 12][s], db = [6, 9, 9][s];
    const lit = any(ball(da, 1.6 * q, db, 3 * q, 2.1 * q, 2.3 * q), ball(da - 1.7 * q, 4.9 * q, db, 1.75 * q), limb([da + 2.2 * q, 2.4 * q, db], [da + 3.5 * q, 3.8 * q, db], 1 * q, 0.5));
    k.shape(lit, B, YELLOW, true);
    k.shape(ball(da - 3.4 * q, 4.6 * q, db, 1.1 * q, 0.55 * q, 1 * q), B, ORANGE, true);
    for (const e of [-1, 1]) {
      k.put(Math.round(da - 2.5 * q), Math.round(5.5 * q), Math.round(db + e * 1.35 * q), BLACK);
      k.shape(ball(da + 0.6 * q, 2 * q, db + e * 2.2 * q, 1.7 * q, 0.9 * q, 0.7 * q), B, ORANGE, true);
    }
    // A mushroom fountain to stand under.
    const ma = [-4, -7, -13][s], mb = db;
    k.box(ma, ma, 0, 3 + s, mb, mb, MARBLE);
    k.ring(ma, mb, 2, 4 + s, 4 + s, (a, u, b) => (spot(a, u, b) < 0.3 ? SNOW : RED), true);
    for (const [x, z] of [[-2, 0], [2, 0], [0, 2], [0, -2]]) k.box(ma + x, ma + x, 1, 3 + s, mb + z, mb + z, FALLS);
    // Palms, umbrellas and chairs, the snack bar, and trampolines.
    k.palm(-w + 3, 3, 5);
    k.palm(w - 3, 3, 6);
    k.clip = [-w, w, 0, d];
    const by = pz * 2 + 1;
    for (let a = -w + 2; a <= w - 2; a += 4) if (k.free(a, 1, by) && k.free(a + 1, 1, by)) k.put(a, 1, by, UMBRELLA), k.put(a + 1, 1, by, f(CHAIR, 0, -1));
    if (s) {
      const bw = 3, z = d - (s > 1 ? 7 : 6), at = s > 1 ? -2 : 5.5;
      for (const [ba, kind] of s > 1 ? [[-14 + 0.5, 'kitchen'], [11, 'living']] : [[-5.5, 'kitchen'], [at, 'living']]) {
        const a0 = Math.round(ba - bw), a1 = Math.round(ba + bw);
        k.box(a0, a1, 0, 0, z, d, CONCRETE);
        for (const a of [a0, a1]) for (const b of [z, d]) k.box(a, a, 1, 4, b, b, LOG);
        k.box(a0, a1, 1, 4, d, d, o.wall);
        k.room(kind, a0 + 1, a1 - 1, z + 1, d - 1, 1, N, { h: 4, light: LANTERN });
        k.box(a0 - 1, a1 + 1, 5, 5, z - 1, d, (a, u, b) => ((a + b) % 2 ? SNOW : o.trim));
      }
    }
    if (s > 1) for (const a of [-3, 9]) k.box(a - 1, a + 1, 1, 1, by + 3, by + 5, BOUNCE);
    // The slides go in last: nothing's in their way (one goes right through the duck).
    jobs.forEach(([ta, h, color]) => {
      const z = tz - 3, left = z - (pz * 2 - 2), dir = ta < 0 ? 1 : ta > 0 ? -1 : 1, wig = Math.max(0, h - left);
      // (As many sideways bits as it takes to come down in the space there is.)
      const path = [], side = Math.min([3, 4, 7][s], Math.ceil(wig / 2)), half = Math.max(1, Math.floor(left / 3));
      path.push([0, -1, half]);
      if (side) path.push([dir, 0, side]);
      path.push([0, -1, half]);
      if (side) path.push([-dir, 0, side]);
      path.push([0, -1, 40]);
      run(ta, h - 1, z, path, color);
      k.clear(ta, ta, h, h + 1, tz - 2, tz - 2);
    });
    k.keep(-1, 1, ground, 2, 0, 0);
  },
};


const HAYLIKE = WOOD;
const mix2 = (a, b, z) => (Math.abs(z) % 2 ? a : b);
const SKULL = ['.#####.', '#######', '#..#..#', '#######', '.##.##.', '.#####.', '.#.#.#.'];
void [BRICK, CARPET, CHANDELIER, COUCH, POT, TILES, mix];
