// Finding the way across town (since v1.10), for the town's people out and about (outings.js):
// on foot, or in a car. The town is looked at in little 2×2 squares: a square is open to walk
// through if (nearly) all of it is clear ground (no walls, no deep water), and a car needs a
// whole 6×6 patch of clear ground round it. Other people's land costs a lot to walk across (so
// they go round houses, not through them) and cars don't go on it at all. Then a search (A*)
// for the cheapest way, and the corners cut wherever there's a clear straight line.
//
// What each square is like is remembered for a couple of minutes (building changes it). It's all
// kept in flat arrays (one number per square), so a search across town is quick even on the Pi.
import { itemOf, isSolidBlock, shapeOf, isDeepWaterValue, WORLD } from './blocks.js';
import { claimAt } from './claims.js';

const C = 2; // (a square: C×C blocks)
const MIN = Math.floor(WORLD.min / C), N = Math.ceil((WORLD.max + 1) / C) - MIN; // (squares across the world)
const KEEP = 120; // (seconds: how long what a square is like is remembered)
const MAX_STEPS = 40000; // (a search gives up after looking at this many squares)
const LAND_COST = 8; // (walking across somebody else's land: that many times as far)
const GREEDY = 1.3; // (a little keener to head straight for the goal: much quicker, nearly as short)
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
// What a square is like (bits): looked at, open to walk, all clear, and (for cars) clear all round.
const SEEN = 1, OPEN = 2, CLEAR = 4, CAR_SEEN = 8, CAR_OK = 16;

export class TownPaths {
  // room: the GameRoom (get, claims); mayGo(x, z): somewhere they're let in at all (npcs.js).
  constructor(room, mayGo = () => true) {
    this.room = room;
    this.mayGo = mayGo;
    this.info = new Uint8Array(N * N);
    this.when = new Uint32Array(N * N); // (when each was looked at: seconds)
    this.land = new Int32Array(N * N); // (whose land it's on: an index into lands, +1; 0: nobody's)
    this.lands = [];
    this.landIds = new Map();
    // (For searching.)
    this.g = new Float32Array(N * N);
    this.came = new Int32Array(N * N);
    this.stamp = new Uint32Array(N * N);
    this.done = new Uint32Array(N * N); // (looked all round from it already, this search)
    this.search = 0;
    this.t0 = Date.now();
  }

  // One block column: clear to walk through (nothing solid at the feet or head, and no deep
  // water)? Doors count as open (people open them; whose they are is the land's business).
  clearAt(x, z) {
    const v0 = this.room.get(x, 0, z), v1 = this.room.get(x, 1, z);
    if (isDeepWaterValue(v0)) return false;
    const solid = v => !!v && isSolidBlock(itemOf(v)) && shapeOf(itemOf(v)) !== 'door';
    return !solid(v0) && !solid(v1);
  }

  // A square's number (or -1: off the edge of the world).
  index(sx, sz) {
    const ix = sx - MIN, iz = sz - MIN;
    return ix < 0 || iz < 0 || ix >= N || iz >= N ? -1 : ix * N + iz;
  }

  // What the square at i (sx, sz) is like, looked at if it's not been (lately).
  look(i, sx, sz) {
    const now = this.now;
    if (this.info[i] & SEEN && now - this.when[i] < KEEP) return this.info[i];
    let n = 0;
    const x0 = sx * C, z0 = sz * C;
    for (let dx = 0; dx < C; dx++) for (let dz = 0; dz < C; dz++) if (this.clearAt(x0 + dx, z0 + dz) && this.mayGo(x0 + dx, z0 + dz)) n++;
    const claim = claimAt(this.room.claims || [], x0, z0);
    let land = 0;
    if (claim && !claim.permanent) land = this.landFor(claim.key);
    this.land[i] = land;
    this.when[i] = now;
    return (this.info[i] = SEEN | (n >= C * C - 1 ? OPEN : 0) | (n === C * C ? CLEAR : 0));
  }

  // The cost of stepping onto a square (Infinity: can't). home: the land id that's theirs.
  cost(sx, sz, car, home) {
    const i = this.index(sx, sz);
    if (i < 0) return Infinity;
    if (car) {
      // (A car: clear all round, and on nobody's land but theirs.)
      let f = this.look(i, sx, sz);
      if (!(f & CAR_SEEN)) {
        let ok = true;
        for (let dx = -1; dx <= 1 && ok; dx++)
          for (let dz = -1; dz <= 1 && ok; dz++) {
            const j = this.index(sx + dx, sz + dz);
            if (j < 0 || !(this.look(j, sx + dx, sz + dz) & CLEAR) || (this.land[j] && this.land[j] !== home)) ok = false;
          }
        f = this.info[i] = f | CAR_SEEN | (ok ? CAR_OK : 0);
      }
      return f & CAR_OK ? 1 : Infinity;
    }
    const f = this.look(i, sx, sz);
    if (!(f & OPEN)) return Infinity;
    return this.land[i] && this.land[i] !== home ? LAND_COST : 1;
  }

  // The way from `from` to `to` ([x, z]): a list of [x, z] points to head for, one after the
  // other (the last one is `to`), or null if there isn't one. car: a way for a car. home: the
  // land of whoever's going (theirs to cross). near: for a car, stopping anywhere this near `to`
  // will do (where it can park).
  find(from, to, { car = false, home = null, near = 0 } = {}) {
    this.now = Math.floor((Date.now() - this.t0) / 1000) + KEEP + 1;
    const homeId = home ? this.landFor(home) : -1;
    const sq = p => [Math.floor(p[0] / C), Math.floor(p[1] / C)];
    const [ax, az] = sq(from), [bx, bz] = sq(to);
    const start = this.index(ax, az), target = this.index(bx, bz);
    if (start < 0 || target < 0) return null;
    const search = ++this.search;
    const { g, came, stamp } = this;
    const seen = i => stamp[i] === search;
    const goal = (sx, sz) => (near > 0 ? Math.hypot((sx + 0.5) * C - to[0], (sz + 0.5) * C - to[1]) <= near : sx === bx && sz === bz);
    const h = (sx, sz) => Math.hypot(sx - bx, sz - bz) * GREEDY;
    stamp[start] = search;
    g[start] = 0;
    came[start] = -1;
    const open = new Heap();
    open.push(h(ax, az), start);
    let steps = 0, end = -1;
    while (open.size && steps++ < MAX_STEPS) {
      const i = open.pop(), sx = Math.floor(i / N) + MIN, sz = (i % N) + MIN;
      if (this.done[i] === search) continue; // (an older, dearer way here, still in the heap)
      this.done[i] = search;
      if (goal(sx, sz)) {
        end = i;
        break;
      }
      const gs = g[i];
      for (const [dx, dz, len] of DIRS) {
        const nx = sx + dx, nz = sz + dz;
        // (No cutting a corner past a wall.)
        if (dx && dz && (this.cost(sx + dx, sz, car, homeId) === Infinity || this.cost(sx, sz + dz, car, homeId) === Infinity)) continue;
        // (The very end may be in a doorway or a corner: it's where they're going.)
        const c = nx === bx && nz === bz && !car ? 1 : this.cost(nx, nz, car, homeId);
        if (c === Infinity) continue;
        const j = this.index(nx, nz), ng = gs + len * c;
        if (seen(j) && ng >= g[j]) continue;
        stamp[j] = search;
        g[j] = ng;
        came[j] = i;
        open.push(ng + h(nx, nz), j);
      }
    }
    if (end < 0) return null;
    // Back from the end: the squares on the way.
    const cells = [];
    for (let i = end; i >= 0; i = came[i]) cells.push([Math.floor(i / N) + MIN, (i % N) + MIN]);
    cells.reverse();
    // Cut the corners: from each point, on to the farthest one in a clear straight line.
    const mid = ([sx, sz]) => [(sx + 0.5) * C, (sz + 0.5) * C];
    const pts = [from.slice()];
    let i = 0;
    while (i < cells.length - 1) {
      let j = Math.min(cells.length - 1, i + 40);
      while (j > i + 1 && !this.straight(cells[i], cells[j], car, homeId)) j--;
      pts.push(mid(cells[j]));
      i = j;
    }
    if (near > 0 && car) return pts.length > 1 ? pts : [from.slice(), mid(cells[cells.length - 1])];
    if (pts.length > 1) pts[pts.length - 1] = to.slice();
    else pts.push(to.slice());
    return pts;
  }

  // (Whose land a claim key is, as a number.)
  landFor(key) {
    if (!this.landIds.has(key)) {
      this.lands.push(key);
      this.landIds.set(key, this.lands.length);
    }
    return this.landIds.get(key);
  }

  // A clear straight line from one square to another (every square it crosses as cheap as can be)?
  straight(a, b, car, home) {
    const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 2);
    for (let i = 1; i < n; i++) {
      const t = i / n, sx = Math.round(a[0] + (b[0] - a[0]) * t), sz = Math.round(a[1] + (b[1] - a[1]) * t);
      if (this.cost(sx, sz, car, home) !== 1) return false;
    }
    return true;
  }
}

// A small heap of square numbers: the cheapest first.
class Heap {
  constructor() {
    this.f = [];
    this.i = [];
  }

  get size() {
    return this.f.length;
  }

  push(f, i) {
    const F = this.f, I = this.i;
    let k = F.length;
    F.push(f);
    I.push(i);
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (F[p] <= f) break;
      F[k] = F[p];
      I[k] = I[p];
      k = p;
    }
    F[k] = f;
    I[k] = i;
  }

  pop() {
    const F = this.f, I = this.i, top = I[0];
    const f = F.pop(), i = I.pop();
    const n = F.length;
    if (n) {
      let k = 0;
      for (;;) {
        const l = k * 2 + 1, r = l + 1;
        let m = -1, mf = f;
        if (l < n && F[l] < mf) [m, mf] = [l, F[l]];
        if (r < n && F[r] < mf) [m, mf] = [r, F[r]];
        if (m < 0) break;
        F[k] = F[m];
        I[k] = I[m];
        k = m;
      }
      F[k] = f;
      I[k] = i;
    }
    return top;
  }
}
