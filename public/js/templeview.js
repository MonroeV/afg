// The Salt Lake Temple's carving (since v1.63): everything on it finer than a block, laid over the
// blocks that shared/temple.js builds. The arched and oval windows, the doors, the bands of stone,
// the earth, moon, sun, star and cloud stones, the battlements, turrets, pinnacles and spires, the
// writing on the east tower and the Big Dipper on the west one, and the angel Moroni on top.
//
// It's all one shape for the stone (and another for its smallest carving, drawn only close to), one
// for the glass, one for the gold and one for the gold writing: five things to draw, however much
// there is of it. Made while the game's loading (the haze hides it from far off: farcull.js).
// After dark the temple is lit up, as the real one is: its stone glows softly (no real lights).
//
// Inside, x is u (east), z is v (south) and y is up from the top of the hill, as in temple.js.
import * as THREE from 'three';
import { T, GRANITE, STEPS, TOWER_WINDOWS, topWindow, towers } from './shared/temple.js';
import { lampLit } from './lightpools.js';

const FINE = 70; // (its smallest carving is drawn when you're this close to its land)
const STONE = [1, 1, 1], LIGHT = [1.25, 1.25, 1.23], SHADE = [0.5, 0.5, 0.52], DEEP = [0.28, 0.28, 0.3], LINE = [0.58, 0.58, 0.6], BACK = [0.74, 0.74, 0.75];
const PIER = [1.13, 1.13, 1.12], PLATE = [0.9, 0.9, 0.91]; // (the buttresses catch the light a little more; the stones the sun, moon and earth are cut from)
const BRIGHT = 1.3; // (the lightest a color can be)
const OOLITE = [1.3, 1.24, 1.08], CREAM = [0.98, 0.93, 0.8], GILT = [1.25, 1.04, 0.72], BRASS = [0.8, 0.52, 0.16]; // (the windows' creamy frames; the gilded stone behind the writing)
const WOOD = [0.36, 0.17, 0.06], WOOD_DARK = [0.2, 0.09, 0.03], BRONZE = [0.1, 0.17, 0.14], SASH = [0.8, 0.76, 0.68];
const GLASS = [1, 1, 1];
const PI = Math.PI;

// Collects triangles. Stone is given its place in the blocks' picture, so its courses carry on
// from the blocks' own; plain things (wood, bronze) aren't.
class Shape {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.index = [];
    this.fine = null; // (for stone: another shape, for carving too small to see from far off)
    this.smooth = false; // (that one: carved from single stones, with no joints)
  }

  // A flat piece with any number of corners (in order round it; it must bulge everywhere), facing `to`.
  face(pts, color, to, plain = false) {
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < pts.length; i++) { // (Newell's way: right even if some corners are the same)
      const [ax, ay, az] = pts[i], [bx, by, bz] = pts[(i + 1) % pts.length];
      nx += (ay - by) * (az + bz);
      ny += (az - bz) * (ax + bx);
      nz += (ax - bx) * (ay + by);
    }
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-7) return;
    const flip = nx * to[0] + ny * to[1] + nz * to[2] < 0 ? -1 : 1;
    nx *= flip / len;
    ny *= flip / len;
    nz *= flip / len;
    const at = this.pos.length / 3, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    for (const [x, y, z] of pts) {
      this.pos.push(x, y, z);
      this.nor.push(nx, ny, nz);
      if (plain || this.smooth) this.uv.push(0.3, 0.3);
      else if (ay > ax && ay > az) this.uv.push(x, -z);
      else if (ax > az) this.uv.push(nx > 0 ? -z : z, y);
      else this.uv.push(nz > 0 ? x : -x, y);
      this.col.push(color[0], color[1], color[2], BRIGHT);
    }
    for (let i = 1; i < pts.length - 1; i++) {
      if (flip > 0) this.index.push(at, at + i, at + i + 1);
      else this.index.push(at, at + i + 1, at + i);
    }
  }

  // Something round about an upright line: profile is [[radius, y], …] from the bottom up. square:
  // flat sides (8: an eight-sided turret, 4: a square pinnacle), its radius measured to the sides.
  lathe(cx, cz, profile, n, color, { plain = false, square = false, smooth = false } = {}) {
    const k = square ? 1 / Math.cos(PI / n) : 1, turn = square ? PI / n : 0;
    const P = (r, y, i) => [cx + Math.cos(turn + (i / n) * 2 * PI) * r * k, y, cz + Math.sin(turn + (i / n) * 2 * PI) * r * k];
    for (let j = 0; j < profile.length - 1; j++) {
      const [r0, y0] = profile[j], [r1, y1] = profile[j + 1];
      if (r0 < 1e-4 && r1 < 1e-4) continue;
      for (let i = 0; i < n; i++) {
        const a = turn + ((i + 0.5) / n) * 2 * PI, from = this.nor.length, out = y1 - y0, up = r0 - r1;
        this.face([P(r0, y0, i), P(r0, y0, i + 1), P(r1, y1, i + 1), P(r1, y1, i)], color, [Math.cos(a) * out, up, Math.sin(a) * out], plain);
        if (!smooth) continue;
        // (Round things: each corner leans its own way.)
        const s = Math.hypot(out, up) || 1;
        for (let q = from; q < this.nor.length; q += 3) {
          const dx = this.pos[q] - cx, dz = this.pos[q + 2] - cz, d = Math.hypot(dx, dz);
          if (d > 1e-4) [this.nor[q], this.nor[q + 1], this.nor[q + 2]] = [(dx / d) * (out / s), up / s, (dz / d) * (out / s)];
        }
      }
    }
  }

  ball(cx, cy, cz, r, color, opts = {}, n = 16) {
    const rows = Math.max(4, n / 2);
    this.lathe(cx, cz, Array.from({ length: rows + 1 }, (_, i) => [Math.sin((i / rows) * PI) * r, cy - Math.cos((i / rows) * PI) * r]), n, color, { smooth: true, ...opts });
  }

  // A round bar from one point to another.
  bar(p, q, r0, r1, color, n = 8, plain = true) {
    const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
    const s = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), t = new THREE.Vector3().crossVectors(d, s);
    const P = (c, r, i) => {
      const a = (i / n) * 2 * PI, x = Math.cos(a) * r, y = Math.sin(a) * r;
      return [c[0] + s.x * x + t.x * y, c[1] + s.y * x + t.y * y, c[2] + s.z * x + t.z * y];
    };
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * 2 * PI, x = Math.cos(a), y = Math.sin(a);
      this.face([P(p, r0, i), P(p, r0, i + 1), P(q, r1, i + 1), P(q, r1, i)], color, [s.x * x + t.x * y, s.y * x + t.y * y, s.z * x + t.z * y], plain);
    }
    this.face(Array.from({ length: n }, (_, i) => P(q, r1, i)), color, [d.x, d.y, d.z], plain);
  }

  geometry() {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    const nor = new Int8Array(n * 4); // (in fours, and the colors too: graphics chips like them lined up)
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nor[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127);
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(this.col, v => Math.round(Math.min(1, v / BRIGHT) * 255)), 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), 1));
    g.computeBoundingSphere();
    return g;
  }
}

// One side of something, to carve on: (ox, oz) is the middle of it, (nx, nz) the way it faces. a runs
// to the right as you look at it, y up, and d out from it toward you.
class Side {
  constructor(shape, ox, oz, nx, nz) {
    Object.assign(this, { shape, ox, oz, nx, nz });
    this.out = [nx, 0, nz];
  }

  at(a, y, d) {
    return [this.ox + this.nz * a + this.nx * d, y, this.oz - this.nx * a + this.nz * d];
  }

  way(a, y, d) {
    return [this.nz * a + this.nx * d, y, -this.nx * a + this.nz * d];
  }

  moved(a, d = 0, shape = this.shape) {
    const [x, , z] = this.at(a, 0, d);
    return new Side(shape, x, z, this.nx, this.nz);
  }

  // The same side, for carving you only see close to.
  get fine() {
    return this.moved(0, 0, this.shape.fine);
  }

  flat(pts, d, color, plain) {
    this.shape.face(pts.map(([a, y]) => this.at(a, y, d)), color, this.out, plain);
  }

  box(a0, a1, y0, y1, d0, d1, color = STONE, plain = false, back = false) {
    const f = (pts, to) => this.shape.face(pts.map(p => this.at(...p)), color, this.way(...to), plain);
    f([[a0, y0, d1], [a1, y0, d1], [a1, y1, d1], [a0, y1, d1]], [0, 0, 1]);
    f([[a0, y0, d0], [a0, y0, d1], [a0, y1, d1], [a0, y1, d0]], [-1, 0, 0]);
    f([[a1, y0, d0], [a1, y0, d1], [a1, y1, d1], [a1, y1, d0]], [1, 0, 0]);
    f([[a0, y1, d0], [a1, y1, d0], [a1, y1, d1], [a0, y1, d1]], [0, 1, 0]);
    f([[a0, y0, d0], [a1, y0, d0], [a1, y0, d1], [a0, y0, d1]], [0, -1, 0]);
    if (back) f([[a0, y0, d0], [a1, y0, d0], [a1, y1, d0], [a0, y1, d0]], [0, 0, -1]);
  }

  // A band of stone along it, sticking out by p, its top sloping to shed the rain.
  band(a0, a1, y, h, p, color = LIGHT) {
    const cut = [[0, y], [p, y + h * 0.15], [p, y + h * 0.5], [0, y + h]];
    for (let i = 0; i < 3; i++) {
      const [d0, y0] = cut[i], [d1, y1] = cut[i + 1];
      this.shape.face([this.at(a0, y0, d0), this.at(a1, y0, d0), this.at(a1, y1, d1), this.at(a0, y1, d1)], color, this.way(0, d0 - d1, y1 - y0 + (i === 0 ? 0.1 : 0)));
    }
    if (p > 0.15) this.flat([[a0, y - p * 0.8], [a1, y - p * 0.8], [a1, y], [a0, y]], 0.05, LINE); // (the shadow under it)
    for (const [a, s] of [[a0, -1], [a1, 1]]) this.shape.face(cut.map(([d, yy]) => this.at(a, yy, d)), color, this.way(s, 0, 0));
  }

  // The same round the front and sides of a buttress: half its width, d how far it stands out.
  course(half, y, h, p, d) {
    const a = half + p * 0.6, top = y + h;
    this.box(-a, a, y, y + h * 0.5, 0, d + p, LIGHT);
    this.shape.face([this.at(-a, y + h * 0.5, d + p), this.at(a, y + h * 0.5, d + p), this.at(half, top, d), this.at(-half, top, d)], LIGHT, this.way(0, p, h * 0.5));
    for (const k of [-1, 1]) this.shape.face([this.at(k * a, y + h * 0.5, 0), this.at(k * a, y + h * 0.5, d + p), this.at(k * half, top, d), this.at(k * half, top, 0)], LIGHT, this.way(k * h * 0.5, p * 0.6, 0));
  }

  // The strip between two lines with the same number of points (closed: joined up end to end).
  between(A, Bs, d, color, closed = false, plain = false) {
    for (let i = 0; i < A.length - (closed ? 0 : 1); i++) {
      const j = (i + 1) % A.length;
      this.flat([A[i], A[j], Bs[j], Bs[i]], d, color, plain);
    }
  }

  // The sides of a hole (or, turned out, of something raised), from d0 to d1.
  sides(P, d0, d1, color, closed, outward = false, plain = false) {
    const mid = P.reduce((m, p) => [m[0] + p[0] / P.length, m[1] + p[1] / P.length], [0, 0]);
    for (let i = 0; i < P.length - (closed ? 0 : 1); i++) {
      const p = P[i], q = P[(i + 1) % P.length];
      let na = q[1] - p[1], ny = p[0] - q[0];
      const s = (na * ((p[0] + q[0]) / 2 - mid[0]) + ny * ((p[1] + q[1]) / 2 - mid[1]) > 0) === outward ? 1 : -1;
      na *= s;
      ny *= s;
      this.shape.face([this.at(...p, d0), this.at(...q, d0), this.at(...q, d1), this.at(...p, d1)], color, this.way(na, ny, 0), plain);
    }
  }

  // Something raised: a flat front with edges.
  raised(P, d0, d1, color, plain) {
    this.flat(P, d1, color, plain);
    this.sides(P, d0, d1, color, true, true, plain);
  }

  ring(A, Bs, d0, d1, color, closed = false, plain = false) {
    this.between(A, Bs, d1, color, closed, plain);
    this.sides(A, d0, d1, color, closed, false, plain);
    this.sides(Bs, d0, d1, color, closed, true, plain);
  }
}

// ---------- Outlines ----------

const round = (a, y, rx, ry = rx, n = 16, turn = 0) => Array.from({ length: n }, (_, i) => [a + Math.cos(turn + (i / n) * 2 * PI) * rx, y + Math.sin(turn + (i / n) * 2 * PI) * ry]);
// The angles round an arch (left to right over the top), with the corners of a box w by h round it.
const over = (w, h, n = 8) => [...Array.from({ length: n + 1 }, (_, i) => PI - (i / n) * PI), Math.atan2(h, w), PI - Math.atan2(h, w)].sort((p, q) => q - p);
// An arch: up one side from y0, over the top (middle at ys, radius r) and down the other.
const arch = (a, y0, ys, r, angles) => [[a - r, y0], ...angles.map(t => [a + Math.cos(t) * r, ys + Math.sin(t) * r]), [a + r, y0]];
// A box round it, with the same number of points.
const boxed = (a, y0, ys, w, h, angles) => [[a - w, y0], ...angles.map(t => {
  const c = Math.cos(t), s = Math.sin(t), k = Math.min(Math.abs(c) > 1e-6 ? w / Math.abs(c) : 99, s > 1e-6 ? h / s : 99);
  return [a + c * k, ys + s * k];
}), [a + w, y0]];

// ---------- Windows and doors ----------

// An arched opening cut into the wall: cut = [half its width, bottom, top] in blocks, r the arch's
// radius, top the top of it. Returns the arch's own line, at `depth`.
function opening(s, [w, y0, y1], r, depth, top = y1 - 0.2) {
  const ys = top - r, angles = over(w, y1 - ys), inner = arch(0, y0 + 0.15, ys, r, angles);
  s.between(boxed(0, y0, ys, w, y1 - ys, angles), inner, 0, STONE);
  s.flat([[-w, y0], [w, y0], [r, y0 + 0.15], [-r, y0 + 0.15]], 0, STONE);
  s.sides(inner, 0, -depth, SHADE, true);
  return { ys, angles, inner, y0: y0 + 0.15, r };
}

// A step in round an arch, from one line to a smaller one: the ledge at depth d, then on in to d1.
function stepIn(s, A, C, d, d1, color = STONE) {
  const plain = color === OOLITE;
  s.between(A, C, d, color, false, plain);
  s.flat([A[0], A[A.length - 1], C[C.length - 1], C[0]], d, color, plain);
  s.sides(C, d, d1, SHADE, true, false, plain);
}

// The stone hood over an arch, with its keystone (and the star on that).
function hood(s, { ys, angles }, r, key = true, width = 0.3) {
  const drop = 0.5;
  s.ring(arch(0, ys - drop, ys, r, angles), arch(0, ys - drop, ys, r + width, angles), 0, 0.24, LIGHT);
  for (const k of [-1, 1]) s.box(Math.min(k * r, k * (r + width + 0.25)), Math.max(k * r, k * (r + width + 0.25)), ys - drop - 0.22, ys - drop, 0, 0.24, LIGHT);
  if (!key) return;
  const top = ys + r;
  s.raised([[-0.26, top - 0.3], [0.26, top - 0.3], [0.4, top + 0.65], [-0.4, top + 0.65]], 0, 0.42, LIGHT);
  s.box(-0.55, 0.55, top + 0.65, top + 0.88, 0, 0.52, LIGHT);
  if (key !== 'plain') starStone(s.fine, 0, top + 0.26, 0.24, 0.5, 0.42);
}

// The tower windows: a narrow light deep inside two stepped arches.
function lancet(s, glass, [y0, y1]) {
  const o = opening(s, [1.5, y0, y1], 1.25, 0.3), { ys, angles } = o;
  const second = arch(0, o.y0 + 0.2, ys, 0.95, angles), slit = arch(0, o.y0 + 0.5, ys - 0.1, 0.38, angles);
  stepIn(s, o.inner, second, -0.3, -0.52);
  stepIn(s, second, slit, -0.52, -0.9, OOLITE);
  s.moved(0, 0, glass).flat(slit, -0.88, GLASS);
  for (const k of [-1, 1]) s.fine.box(k * 0.66 - 0.06, k * 0.66 + 0.06, o.y0 + 0.3, ys, -0.52, -0.42, OOLITE); // (the little columns)
  s.box(-1.5, 1.5, y0 - 0.2, y0 + 0.15, 0, 0.2, LIGHT);
  hood(s, o, 1.42);
}

// The big arched windows along the walls, set deep, with their sashes.
function bigArch(s, glass, y0, y1) {
  const o = opening(s, [2, y0, y1], 1.7, 0.35), { ys, angles } = o, at = r => arch(0, o.y0 + 0.1, ys, r, angles);
  stepIn(s, o.inner, at(1.36), -0.35, -0.86);
  s.fine.ring(at(1.16), at(1.36), -0.86, -0.74, SASH, false, true);
  s.moved(0, 0, glass).flat(at(1.22), -0.82, GLASS);
  s.between(at(1.22), at(1.36), -0.84, SASH, false, true);
  for (const y of [o.y0 + 0.2, ys]) s.box(-1.2, 1.2, y - 0.09, y + 0.09, -0.86, -0.74, SASH, true);
  s.box(-1.9, 1.9, y0 - 0.18, y0 + 0.15, 0, 0.22, LIGHT);
  hood(s, o, 1.75);
}

function basement(s, glass, [y0, y1]) {
  const o = opening(s, [2, y0, y1], 1.2, 0.75), { ys, angles } = o;
  s.moved(0, 0, glass).flat(o.inner, -0.73, GLASS);
  s.ring(arch(0, 0, ys, 1.22, angles), arch(0, 0, ys, 1.6, angles), 0, 0.12, LIGHT);
  s.box(-0.07, 0.07, o.y0, ys + 1.2, -0.75, -0.65, SASH, true);
}

// The ovals, taller than they're wide, under a hood that comes halfway down.
function oval(s, glass, y) {
  const c = PI / 4, angles = Array.from({ length: 16 }, (_, i) => (i / 16) * 2 * PI);
  angles.push(c, PI - c, PI + c, 2 * PI - c);
  const turn = [...new Set(angles)].sort((p, q) => p - q), ring = (x, h) => turn.map(t => [Math.cos(t) * x, y + Math.sin(t) * h]);
  const box = turn.map(t => {
    const k = 2 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)));
    return [Math.cos(t) * k, y + Math.sin(t) * k];
  });
  const hole = ring(1.62, 1.9), inner = ring(1.28, 1.64);
  s.between(box, hole, 0, STONE, true);
  s.sides(hole, 0, -0.35, SHADE, true);
  s.between(hole, inner, -0.35, STONE, true);
  s.sides(inner, -0.35, -0.86, SHADE, true);
  s.fine.ring(ring(1.1, 1.46), inner, -0.86, -0.74, SASH, true, true);
  s.moved(0, 0, glass).flat(ring(1.15, 1.51), -0.82, GLASS);
  s.between(ring(1.15, 1.51), inner, -0.84, SASH, true, true);
  const over = (x, h) => Array.from({ length: 13 }, (_, i) => [-Math.cos((i / 12) * PI) * x, y + Math.sin((i / 12) * PI) * h]);
  s.ring(over(1.74, 2.04), over(2.02, 2.34), 0, 0.22, LIGHT);
  for (const k of [-1, 1]) s.box(Math.min(k * 1.7, k * 2.25), Math.max(k * 1.7, k * 2.25), y - 0.2, y, 0, 0.24, LIGHT);
}

// The great windows in the middle towers: a tall light with fluted stone beside it. In the arch over
// it, an oval with rays of light all round and a row of four scallops under it: clasped hands in the
// lower one, the all-seeing eye in the upper.
function greatWindow(s, glass, [y0, y1], carving) {
  const o = opening(s, [2.5, y0, y1], 2.15, 0.35), { ys, angles } = o;
  const inner = arch(0, o.y0 + 0.3, ys, 1.78, angles), top = ys - 0.3, bottom = o.y0 + 0.3;
  stepIn(s, o.inner, inner, -0.35, -0.6);
  for (const k of [-1, 1]) {
    s.box(k > 0 ? 0.62 : -1.78, k > 0 ? 1.78 : -0.62, bottom, top, -0.95, -0.6, CREAM, true);
    for (const a of [0.78, 1.1, 1.42]) s.fine.box(k * a - 0.07, k * a + 0.07, bottom, top, -0.6, -0.5, OOLITE);
  }
  s.box(-1.78, 1.78, top - 0.16, top + 0.1, -0.6, -0.42, OOLITE, true);
  s.flat([[-1.78, top], ...inner.slice(1, -1), [1.78, top]], -0.6, CREAM, true);
  s.moved(0, 0, glass).flat([[-0.62, bottom], [0.62, bottom], [0.62, top], [-0.62, top]], -0.9, GLASS);
  for (let i = 1; i < 3; i++) s.box(-0.62, 0.62, bottom + ((top - bottom) * i) / 3 - 0.14, bottom + ((top - bottom) * i) / 3 + 0.14, -0.92, -0.7, OOLITE, true);

  const face = s.moved(0, -0.6, s.shape.fine), cy = ys + 0.98;
  for (let i = 0; i < 4; i++) {
    const fan = r => Array.from({ length: 9 }, (_, j) => [-1.29 + i * 0.86 - Math.cos((j / 8) * PI) * r, top + 0.1 + Math.sin((j / 8) * PI) * r]);
    face.ring(fan(0.31), fan(0.42), 0, 0.12, OOLITE);
  }
  face.flat(round(0, cy, 0.58, 0.26), 0.02, SHADE);
  face.ring(round(0, cy, 0.58, 0.26), round(0, cy, 0.68, 0.34), 0, 0.16, OOLITE, true);
  for (let i = 0; i < 24; i++) { // (rays of light round it)
    const t = (i / 24) * 2 * PI, c = Math.cos(t), n = Math.sin(t), far = i % 2 ? 0.88 : 1;
    face.raised([[c * 0.72 - n * 0.035, cy + n * 0.38 + c * 0.035], [c * 0.72 + n * 0.035, cy + n * 0.38 - c * 0.035], [c * far, cy + n * 0.64 * far]], 0, 0.08, OOLITE);
  }
  if (carving === 'eye') {
    face.raised([[-0.42, cy], [0, cy - 0.17], [0.42, cy], [0, cy + 0.17]], 0.02, 0.12, OOLITE);
    face.raised(round(0, cy, 0.13, 0.13, 10), 0.12, 0.2, LINE);
    face.raised([[-0.44, cy + 0.06], [0, cy + 0.24], [0.44, cy + 0.06], [0, cy + 0.17]], 0.02, 0.16, OOLITE); // (its lid)
  } else {
    // A cuff and a hand from each side, and the fingers and thumb of one folded over the other.
    for (const k of [-1, 1]) {
      face.raised([[k * 0.34, cy - 0.13], [k * 0.54, cy - 0.12], [k * 0.54, cy + 0.12], [k * 0.34, cy + 0.11]], 0.02, 0.16, OOLITE);
      face.raised([[k * 0.34, cy - 0.1], [k * 0.12, cy - 0.15], [0, cy - 0.14], [0, cy + 0.13], [k * 0.14, cy + 0.13], [k * 0.34, cy + 0.08]], 0.02, 0.12, OOLITE);
    }
    for (let i = 0; i < 4; i++) {
      const y = cy - 0.15 + i * 0.06;
      face.raised([[-0.18 + i * 0.01, y], [0.13, y + 0.02], [0.13, y + 0.065], [-0.18 + i * 0.01, y + 0.045]], 0.12, 0.17, i % 2 ? OOLITE : STONE);
    }
    face.raised([[-0.13, cy + 0.11], [0.12, cy + 0.08], [0.15, cy + 0.15], [-0.08, cy + 0.185]], 0.1, 0.18, OOLITE);
  }
  s.box(-2.45, 2.45, y0 - 0.2, y0 + 0.15, 0, 0.3, LIGHT);
  hood(s, o, 2.28, carving === 'eye' ? true : 'plain', 0.34); // (the lower one's keystone has writing on it)
}

// A little arched window low down in the foot of each middle tower's front.
function footWindow(s, glass) {
  const turn = over(2, 2), at = r => arch(0, 0, 0.85, r, turn);
  s.ring(at(1.05), at(1.45), 0, 0.14, LIGHT);
  s.moved(0, 0, glass).flat(at(1.05), 0.06, GLASS);
  s.box(-0.07, 0.07, 0, 1.85, 0, 0.1, SASH, true);
}

// An empty niche for a statue, with a little pointed canopy (beside each of the doors).
function niche(s, [y0, y1]) {
  const o = opening(s, [1.5, y0, y1], 0.95, 0.85, y1 - 0.5);
  s.flat(o.inner, -0.84, BACK);
  s.box(-1.25, 1.25, y0 - 0.25, y0 + 0.15, 0, 0.4, LIGHT);
  hood(s, o, 0.98, false, 0.2);
  for (const k of [-1, 1]) s.raised([[k * 1.3, o.ys + 0.3], [k * 1.3, o.ys + 0.6], [0, o.ys + 2], [0, o.ys + 1.65]], 0, 0.3, LIGHT);
}

// The doors, eight feet wide: two tall leaves of oak, each with two round bronze grilles over a plain
// panel, and an arched light over them.
function door(s, glass) {
  const [y0, y1] = T.door, r = 2, o = opening(s, [3, y0, y1], r, 0.8, y0 + 8.25), { ys } = o;
  s.flat([[-r, y0], [r, y0], [r, ys], [-r, ys]], -0.8, WOOD_DARK, true);
  s.moved(0, 0, glass).flat(o.inner.slice(1, -1), -0.78, GLASS);
  for (const k of [-1, 0, 1]) s.box(k - 0.06, k + 0.06, ys, ys + Math.sqrt(r * r - k * k) - 0.05, -0.8, -0.68, WOOD, true);
  s.box(-r, r, ys - 0.15, ys + 0.18, -0.8, -0.6, WOOD, true);
  const tall = (ys - 0.15 - y0 - 0.15) / 3;
  for (const k of [-1, 1]) {
    const a0 = k > 0 ? 0.04 : -r + 0.04, a1 = k > 0 ? r - 0.04 : -0.04, mid = (a0 + a1) / 2;
    s.box(a0, a1, y0 + 0.15, ys - 0.15, -0.8, -0.7, WOOD, true);
    for (let i = 0; i < 3; i++) {
      const y = y0 + 0.15 + tall * (i + 0.5), f = s.fine;
      if (!i) {
        f.ring([[a0 + 0.38, y - 0.6], [a1 - 0.38, y - 0.6], [a1 - 0.38, y + 0.6], [a0 + 0.38, y + 0.6]], [[a0 + 0.22, y - 0.76], [a1 - 0.22, y - 0.76], [a1 - 0.22, y + 0.76], [a0 + 0.22, y + 0.76]], -0.7, -0.62, WOOD_DARK, true, true);
        continue;
      }
      f.ring(round(mid, y, 0.62), round(mid, y, 0.8), -0.7, -0.6, WOOD_DARK, true, true);
      f.flat(round(mid, y, 0.62), -0.68, BRONZE, true);
      f.raised(round(mid, y, 0.2, 0.26, 10), -0.68, -0.6, BRASS, true); // (the beehive in the middle of it)
      for (let j = 0; j < 8; j++) {
        const t = (j / 8) * 2 * PI, c = Math.cos(t), n = Math.sin(t);
        f.raised([[mid + c * 0.24 - n * 0.03, y + n * 0.24 + c * 0.03], [mid + c * 0.24 + n * 0.03, y + n * 0.24 - c * 0.03], [mid + c * 0.62, y + n * 0.62]], -0.68, -0.63, WOOD_DARK, true);
      }
    }
    s.fine.raised(round(k * 0.2, y0 + 0.15 + tall * 1.15, 0.09, 0.09, 8), -0.7, -0.58, BRASS, true); // (its knob)
  }
  hood(s, o, 2.05);
}

// ---------- The stones ----------

// The block of stone each one is carved on.
const plate = (s, y, r) => s.box(-r - 0.12, r + 0.12, y - r - 0.15, y + r + 0.15, 0, 0.1, PLATE);
// (And how each looks from too far off to see its carving: just the round of it.)
const far = (s, y, r, color) => s.flat(round(0, y, r, r, 10), 0.16, color, true);

function earthStone(s, y, r) {
  plate(s, y, r);
  far(s, y, r * 0.9, LIGHT);
  s = s.fine;
  // A globe, half out of the stone, with its lines.
  const n = 16, rows = 3, P = (j, i, k = 1) => {
    const t = (j / rows) * PI / 2, a = (i / n) * 2 * PI;
    return s.at(Math.cos(a) * Math.cos(t) * r * k, y + Math.sin(a) * Math.cos(t) * r * k, 0.1 + Math.sin(t) * r * 0.55 * k);
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * 2 * PI, t = ((j + 0.5) / rows) * PI / 2;
    s.shape.face([P(j, i), P(j, i + 1), P(j + 1, i + 1), P(j + 1, i)], (j + (i >> 1)) % 2 ? LIGHT : [0.86, 0.86, 0.86], s.way(Math.cos(a) * Math.cos(t), Math.sin(a) * Math.cos(t), Math.sin(t)), true);
  }
}

// phase: 0 new, 1 crescent, 2 half, 3 nearly full, 4 full, and back down again to 7.
function moonStone(s, y, r, phase) {
  plate(s, y, r);
  s.flat(round(0, y, r * 0.84, r * 0.84, 12), 0.13, BACK, true);
  s = s.fine;
  s.ring(round(0, y, r * 0.84), round(0, y, r), 0.1, 0.2, LIGHT, true);
  s.flat(round(0, y, r * 0.84), 0.16, SHADE);
  if (!phase) return;
  const lit = phase <= 4 ? phase / 4 : 2 - phase / 4, k = phase <= 4 ? 1 : -1, q = r * 0.76, edge = [], n = 10;
  for (let i = 0; i <= n; i++) {
    const t = PI / 2 - (i / n) * PI;
    edge.push([[k * Math.cos(t) * q, y + Math.sin(t) * q], [k * Math.cos(t) * q * (1 - 2 * lit), y + Math.sin(t) * q]]);
  }
  for (let i = 0; i < n; i++) s.flat([edge[i][0], edge[i + 1][0], edge[i + 1][1], edge[i][1]], 0.2, LIGHT);
  s.sides(edge.map(e => e[1]), 0.1, 0.2, LIGHT, false, lit > 0.5);
}

function sunStone(s, y, r) {
  plate(s, y, r);
  far(s, y, r * 0.7, LIGHT);
  s = s.fine;
  // Rays all round, and the sun's round face.
  const rays = 20, tips = [];
  for (let i = 0; i < rays * 2; i++) {
    const t = (i / rays) * PI, q = i % 2 ? r * 0.72 : r;
    tips.push([Math.cos(t) * q, y + Math.sin(t) * q]);
  }
  s.between(tips, round(0, y, r * 0.62, r * 0.62, rays * 2), 0.2, LIGHT, true);
  s.sides(tips, 0.1, 0.2, DEEP, true, true);
  const disc = k => round(0, y, r * k, r * k, 12);
  s.sides(disc(0.62), 0.2, 0.3, LIGHT, true, true);
  const A = disc(0.62), C = disc(0.35);
  for (let i = 0; i < 12; i++) {
    const j = (i + 1) % 12;
    s.shape.face([s.at(...A[i], 0.3), s.at(...A[j], 0.3), s.at(...C[j], 0.42), s.at(...C[i], 0.42)], LIGHT, s.out);
  }
  s.flat(C, 0.42, LIGHT);
}

function starStone(s, a, y, r, d = 0.16, from = 0) {
  for (let i = 0; i < 10; i++) {
    const p = k => [a + Math.sin((k / 10) * 2 * PI) * (k % 2 ? r * 0.4 : r), y + Math.cos((k / 10) * 2 * PI) * (k % 2 ? r * 0.4 : r)];
    s.shape.face([s.at(a, y, d), s.at(...p(i), from + 0.03), s.at(...p(i + 1), from + 0.03)], LIGHT, s.out, true);
  }
}

// Clouds with rays of light breaking through them.
function cloudStone(s, y) {
  s.box(-0.95, 0.95, y - 1.3, y + 1.2, 0, 0.08, BACK, true);
  for (const [a, dy, r] of [[-0.55, 0.5, 0.38], [0, 0.7, 0.46], [0.55, 0.5, 0.38], [-0.28, 0.2, 0.36], [0.3, 0.2, 0.36]]) {
    s.raised(round(a, y + dy, r, r * 0.8, 10), 0, 0.28 + r * 0.3, LIGHT);
  }
  for (let i = -2; i <= 2; i++) s.raised([[i * 0.2 - 0.07, y], [i * 0.2 + 0.07, y], [i * 0.38 + 0.1, y - 1.2], [i * 0.38 - 0.1, y - 1.2]], 0, 0.16, LIGHT);
}

// ---------- Battlements and pinnacles ----------

// Battlements along the top of a wall one block thick: n whole ones, and half a one at each end
// (ends = false: none), with a gap between each two.
function merlons(s, half, y, n, h, gap, { back = -1, ends = true } = {}) {
  const step = (2 * half) / (ends ? n + 1 : n), w = step - gap;
  const one = (a0, a1) => {
    s.box(a0, a1, y, y + h - 0.3, back + 0.1, 0.06, STONE, false, true);
    s.box(a0 - 0.08, a1 + 0.08, y + h - 0.3, y + h, back, 0.16, LIGHT, false, true);
  };
  for (let i = 0; i < n; i++) {
    const a = -half + step * (ends ? i + 1 : i + 0.5);
    one(a - w / 2, a + w / 2);
  }
  if (ends) for (const k of [-1, 1]) one(Math.min(k * half, k * (half - w / 2)), Math.max(k * half, k * (half - w / 2)));
}

// The top of a buttress: a cope, a block with a slot in it, another cope and a rounded top.
// k: how tall (1 is 2.4 blocks).
function pierTop(s, half, y, d0, d1, k = 1) {
  const a = y + 0.4 * k, b = y + 1.5 * k, c = y + 1.7 * k;
  s.box(-half - 0.16, half + 0.16, y, a, d0 - 0.16, d1 + 0.16, LIGHT, false, true);
  s.box(-half + 0.02, half - 0.02, a, b, d0 + 0.02, d1 - 0.02, STONE, false, true);
  s.fine.box(-0.17, 0.17, a + 0.3 * k, a + 0.72 * k, d1 - 0.02, d1 + 0.01, DEEP, true);
  s.box(-half - 0.1, half + 0.1, b, c, d0 - 0.1, d1 + 0.1, LIGHT, false, true);
  const top = Array.from({ length: 9 }, (_, i) => [-Math.cos((i / 8) * PI) * half, c + Math.sin((i / 8) * PI) * 0.7 * k]);
  s.flat(top, d1, STONE);
  s.sides(top, d0, d1, LIGHT, false, true);
  s.shape.face(top.map(p => s.at(...p, d0)), STONE, s.way(0, 0, -1));
}

// The leafy bud on the tip of a pinnacle.
const bud = (shape, x, z, y, k = 1) => shape.fine.lathe(x, z, [[0.1 * k, y], [0.3 * k, y + 0.16 * k], [0.34 * k, y + 0.38 * k], [0.16 * k, y + 0.55 * k], [0.24 * k, y + 0.7 * k], [0.02, y + 1.05 * k]], 6, SHADE);

function pinnacle(shape, x, z, y0, y1, half) {
  const box = new Side(shape, x, z, 0, 1);
  box.box(-half, half, y0, y1, -half, half, STONE, false, true);
  box.box(-half - 0.13, half + 0.13, y1, y1 + 0.28, -half - 0.13, half + 0.13, LIGHT, false, true);
  shape.lathe(x, z, [[half * 0.95, y1 + 0.28], [half * 0.95, y1 + 0.75], [half * 1.12, y1 + 0.85], [half * 0.72, y1 + 1], [0.09, y1 + 3.6]], 4, STONE, { square: true });
  bud(shape, x, z, y1 + 3.5, 0.8);
}

// ---------- The towers ----------

const TURN = [[1, 0], [0, 1], [-1, 0], [0, -1]];

function tower(stone, glass, t) {
  const { half, panel, top } = t, front = t.east ? 1 : -1;
  // The eight-sided turrets on the corners: five feet across at the bottom, four, then three and a
  // bit, and up past the top to a little crown and a pointed cap.
  const bandAt = (y, r, out, next) => [[r, y - 0.15], [out, y + 0.15], [out, y + 0.5], [next, y + 1.05]];
  const turret = [
    [1.45, 0], [1.45, T.plinth], [1.2, T.plinth + 0.8], ...bandAt(T.course1, 1.2, 1.46, 1.06), ...bandAt(T.course2, 1.06, 1.16, 1.04),
    ...bandAt(T.course3, 1.04, 1.28, 0.98), ...bandAt(top, 0.98, 1.3, 0.86), [0.86, top + 5.4], [1.16, top + 6.1], [1.16, top + 7], [0.76, top + 7],
    [0.72, top + 7.6], [0.12, top + 11],
  ];
  const corner = half - 1.25;
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const x = t.u + i * corner, z = t.v + j * corner;
    stone.lathe(x, z, turret, 8, PIER, { square: true });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * PI;
      new Side(stone, x, z, Math.cos(a), Math.sin(a)).box(-0.27, 0.27, top + 7, top + 7.65, 0.82, 1.18, LIGHT, false, true);
    }
    bud(stone, x, z, top + 10.9);
  }

  const edge = corner - 0.95; // (where the turrets start)
  for (const [nx, nz] of TURN) {
    const s = new Side(stone, t.u + nx * (half - 1), t.v + nz * (half - 1), nx, nz), D = 0.55, north = t.v < 20 ? -1 : 1;
    const isFront = nx === front, whole = isFront || (!t.center && nz === north);
    // (Below the roof, the other sides only show as far in as the walls that come up to them: on the
    // side `way` of their middle, out from `lim`. One buttress each, in the doors' courts and at the
    // ends of the side walls.)
    const way = whole ? 0 : nz ? front * nz : t.center ? 0 : -nx * north;
    const lim = nz ? (t.center ? 0.5 : -0.5) : 2.5;
    const low = (a0, a1) => { // (the bands between the buttresses)
      if (a1 - a0 < 0.05) return;
      s.box(a0, a1, 0, T.plinth, 0, 0.25);
      s.band(a0, a1, T.plinth - 0.05, 0.8, 0.4);
      s.band(a0, a1, T.course1, 1, 0.4);
      if (!t.center || !isFront) for (const y of [14, T.course2]) s.band(a0, a1, y, 0.4, 0.16);
      s.band(a0, a1, T.course3, 0.9, 0.34);
    };
    for (const k of [-1, 1]) {
      const b = s.moved(k * (panel + 1)), from = whole || way === k ? 0 : T.roof, f = b.moved(0, D);
      b.box(-1, 1, from, top + 5, 0, D, PIER);
      if (!from) {
        b.box(-1.2, 1.2, 0, T.plinth, 0, D + 0.3);
        b.course(1, T.plinth - 0.05, 0.9, 0.3, D);
        // (A globe on the foot of each, but for the ones next to the rest of the building.)
        if (whole) earthStone(b.moved(0, D + 0.3), 2.5, 0.95);
        b.course(1, T.course1, 1, 0.3, D);
        moonStone(f, T.course1 - 1.2, 0.8, (Math.round(t.u + t.v) + (k > 0 ? 3 : 0) + nx * 2 + 8) % 8);
        b.course(1, T.course2, 0.5, 0.14, D);
        sunStone(f, T.course3 - 1.2, 0.84);
        b.course(1, T.course3, 0.9, 0.28, D);
        low(Math.min(k * (panel + 2), k * edge), Math.max(k * (panel + 2), k * edge));
        if (way) low(Math.min(k * lim, k * panel), Math.max(k * lim, k * panel));
      }
      b.course(1, top, 0.9, 0.28, D);
      pierTop(b, 1, top + 5, -1, D);
      if (t.center && t.east && isFront) cloudStone(f, top + 3.3);
      // Between it and the turret: a ring, and a bit of battlement.
      const r0 = Math.min(k * (panel + 2), k * edge), r1 = Math.max(k * (panel + 2), k * edge), mid = (r0 + r1) / 2;
      s.band(r0, r1, top, 0.9, 0.34);
      s.band(r0, r1, top - 2, 0.3, 0.14);
      s.fine.ring(round(mid, top - 0.9, 0.17, 0.25, 10), round(mid, top - 0.9, 0.3, 0.42, 10), 0, 0.12, LIGHT, true);
      s.box(Math.min(k * (panel + 2), k * (panel + 2.4)), Math.max(k * (panel + 2), k * (panel + 2.4)), top + 3, top + 4.8, -0.9, 0.06, STONE, false, true);
    }
    // Between the buttresses: the bands, the row of rings under the top, the battlements.
    if (isFront && t.center) {
      // (The lower window comes right down to the plinth.)
      s.box(-panel, panel, 0, T.plinth - 0.2, 0, 0.25);
      for (const k of [-1, 1]) s.band(Math.min(k * panel, k * 2.5), Math.max(k * panel, k * 2.5), T.plinth - 0.05, 0.8, 0.4);
      s.band(-panel, panel, T.course1, 1, 0.4);
      s.band(-panel, panel, T.course3, 0.9, 0.34);
      footWindow(s.moved(0, 0.25), glass);
    } else if (whole) low(-panel, panel);
    s.band(-panel, panel, top, 0.9, 0.4);
    s.band(-panel, panel, top - 2, 0.3, 0.14);
    const rings = t.center ? 7 : 5;
    for (let i = 0; i < rings; i++) {
      const a = -panel + ((i + 0.5) * 2 * panel) / rings;
      s.fine.ring(round(a, top - 0.9, 0.27, 0.27, 10), round(a, top - 0.9, 0.44, 0.44, 10), 0, 0.12, LIGHT, true);
    }
    const stars = t.center ? 4 : 3;
    if (t.east) for (let i = 0; i < stars; i++) starStone(s, -panel + ((i + 0.5) * 2 * panel) / stars, top + 1.95, 0.6);
    merlons(s, panel, top + 3, stars, 1.8, 0.4);

    if (whole && !t.center) for (const w of TOWER_WINDOWS.corner) lancet(s, glass, w);
    if (isFront && t.east && !t.center) lancet(s, glass, topWindow(t));
    if (isFront && t.center) {
      const [low1, high] = TOWER_WINDOWS.center;
      greatWindow(s, glass, low1, 'hands');
      greatWindow(s, glass, high, 'eye');
    }
    if (t.center && nz) { // (a niche by the door, and a round window over the roof)
      niche(s.moved(way * 2), T.niche);
      const y = top - 8;
      s.ring(round(0, y, 1, 1.25, 20), round(0, y, 1.35, 1.6, 20), 0, 0.22, LIGHT, true);
      s.moved(0, 0, glass).flat(round(0, y, 1, 1.25, 20), 0.1, GLASS);
    }

    // The two smaller stages.
    for (const [[h, yTop], y0, n] of [[t.stage2, top, t.center ? 7 : 5], [t.stage3, t.stage2[1], t.center ? 5 : 4]]) {
      const c = new Side(stone, t.u + nx * h, t.v + nz * h, nx, nz), flatHalf = h - 0.95;
      c.band(-flatHalf, flatHalf, yTop - 0.75, 0.75, 0.3);
      const points = Math.round(flatHalf * 3.6);
      for (let i = 0; i < points; i++) { // (a row of little hanging points under the band)
        const a = -flatHalf + ((i + 0.5) * 2 * flatHalf) / points, w = (flatHalf / points) * 0.72;
        c.fine.raised([[a - w, yTop - 0.75], [a - w, yTop - 1.2], [a, yTop - 1.6], [a + w, yTop - 1.2], [a + w, yTop - 0.75]], 0, 0.2, LIGHT);
      }
      c.band(-flatHalf, flatHalf, Math.max(y0 + 2, yTop - 2.1), 0.25, 0.12);
      merlons(c, flatHalf, yTop, n, 1.4, 0.36);
    }
  }
  for (const [h, yTop, y0, out] of [[...t.stage2, top, t.center ? 0.6 : 0.4], [...t.stage3, t.stage2[1], 0.1]])
    for (const i of [-1, 1]) for (const j of [-1, 1]) pinnacle(stone, t.u + i * (h + out - 0.7), t.v + j * (h + out - 0.7), y0, yTop + 1.5, 0.7);

  // The spire: four-sided, with a long notch up each corner that closes near the top.
  const [sh, y0, y1] = t.spire, tip = 0.56, yN = y0 + (y1 - y0) * 0.84;
  const ringAt = (y, notch) => {
    const h = sh + ((tip - sh) * (y - y0)) / (y1 - y0), c = h - notch;
    return [[h, -c], [h, c], [c, c], [c, h], [-c, h], [-c, c], [-h, c], [-h, -c], [-c, -c], [-c, -h], [c, -h], [c, -c]].map(([x, z]) => [t.u + x, y, t.v + z]);
  };
  const levels = [ringAt(y0, sh * 0.3), ringAt(yN, 0.001), ringAt(y1, 0.001)];
  const outs = [[1, 0], [0, 1], [1, 0], [0, 1], [-1, 0], [0, 1], [-1, 0], [0, -1], [-1, 0], [0, -1], [1, 0], [0, -1]];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 12; i++) {
    const a = levels[j], b = levels[j + 1], k = (i + 1) % 12, notch = i % 3 !== 0;
    stone.face([a[i], a[k], b[k], b[i]], notch ? SHADE : STONE, [outs[i][0], 0.2, outs[i][1]]);
  }
  const cap = new Side(stone, t.u, t.v, 0, 1);
  cap.box(-tip - 0.2, tip + 0.2, y1 - 0.05, y1 + 0.3, -tip - 0.2, tip + 0.2, LIGHT, false, true);
  const r = ballOf(t), yb = y1 + 0.2 + r;
  stone.ball(t.u, yb, t.v, r, LIGHT, { plain: true }, 20);
  if (!(t.center && t.east)) finial(stone, t.u, t.v, yb + r - 0.08);
}

// The round stone on top of a spire: three feet across, and eight inches more on the middle ones.
const ballOf = t => (t.center ? 0.92 : 0.77);

// The bronze finial on the other five spires.
function finial(stone, x, z, y) {
  const o = { plain: true };
  stone.lathe(x, z, [[0.4, y], [0.42, y + 0.15], [0.16, y + 0.35], [0.14, y + 0.9], [0.34, y + 1.15], [0.36, y + 1.5], [0.12, y + 1.8], [0.1, y + 3.9], [0.24, y + 4.05], [0.24, y + 4.25], [0.07, y + 4.4], [0.01, y + 5.4]], 8, BRONZE, o);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * PI, c = Math.cos(a), n = Math.sin(a);
    stone.bar([x + c * 0.2, y + 1.3, z + n * 0.2], [x + c * 0.72, y + 1.55, z + n * 0.72], 0.05, 0.04, BRONZE, 4);
    stone.ball(x + c * 0.76, y + 1.58, z + n * 0.76, 0.1, BRONZE, o, 6);
    stone.bar([x + c * 0.12, y + 2.1, z + n * 0.12], [x + c * 0.45, y + 2.6, z + n * 0.45], 0.05, 0.02, BRONZE, 4);
  }
}

// The angel Moroni: twelve and a half feet of gold, facing east, a trumpet to his lips in his right hand.
function angel(gold, x, z, y) {
  const C = [1, 1, 1], o = { plain: true }, n = 42;
  // The robe, with folds in it: wider from side to side than front to back.
  const rows = [[0, 0.5], [0.12, 0.62], [0.7, 0.58], [1.5, 0.55], [2.3, 0.56], [2.95, 0.5], [3.3, 0.45], [3.8, 0.55], [4.35, 0.64], [4.72, 0.56], [4.92, 0.26], [5.15, 0.17]];
  const P = ([h, r], i) => {
    const a = (i / n) * 2 * PI, fold = h < 3.2 ? 1 + 0.1 * Math.sin(a * 7 + h * 0.5) * (1 - h / 4) : 1, lean = h < 2 ? (2 - h) * 0.06 : 0;
    return [x + Math.cos(a) * r * fold * 0.74 - lean, y + h, z + Math.sin(a) * r * fold];
  };
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * 2 * PI;
    gold.face([P(rows[j], i), P(rows[j], i + 1), P(rows[j + 1], i + 1), P(rows[j + 1], i)], C, [Math.cos(a), (rows[j][1] - rows[j + 1][1]) * 0.8, Math.sin(a)], true);
  }
  gold.lathe(x, z, [[0.56, y + 3.2], [0.6, y + 3.28], [0.52, y + 3.42]], 14, C, o); // (his belt)
  gold.ball(x + 0.06, y + 5.48, z, 0.36, C, o, 14);
  gold.ball(x - 0.08, y + 5.56, z, 0.38, C, o, 12); // (his hair)
  gold.ball(x - 0.16, y + 5.28, z, 0.3, C, o, 10);
  // His right arm (south: on his right as he looks east) up to the trumpet; his left down by his side.
  gold.bar([x, y + 4.6, z + 0.52], [x + 0.55, y + 4.25, z + 0.86], 0.21, 0.17, C, 10);
  gold.ball(x + 0.55, y + 4.25, z + 0.86, 0.18, C, o, 8);
  gold.bar([x + 0.55, y + 4.25, z + 0.86], [x + 1.2, y + 5.18, z + 0.18], 0.17, 0.1, C, 10);
  gold.ball(x + 1.22, y + 5.24, z + 0.1, 0.15, C, o, 8);
  gold.bar([x, y + 4.6, z - 0.52], [x - 0.12, y + 3.6, z - 0.84], 0.21, 0.16, C, 10);
  gold.bar([x - 0.12, y + 3.6, z - 0.84], [x + 0.22, y + 2.75, z - 0.78], 0.16, 0.1, C, 10);
  gold.ball(x + 0.24, y + 2.66, z - 0.78, 0.14, C, o, 8);
  // The trumpet.
  const mouth = [x + 0.4, y + 5.38, z + 0.04], end = [x + 2.8, y + 5.95, z + 0.72], bell = [x + 3.27, y + 6.06, z + 0.85];
  gold.bar(mouth, end, 0.05, 0.08, C, 10);
  gold.bar(end, bell, 0.08, 0.32, C, 12);
}

// ---------- The walls ----------

function walls(stone, glass) {
  const step = T.bay + T.pier, { basement: foot, arch, oval: ovals } = T.rows, D = 0.5, P = 0.9; // (P: half a buttress)
  const BANDS = [[13.55, 0.4, 0.16], [17.2, 0.4, 0.2], [T.course1, 0.85, 0.34], [33.55, 0.4, 0.16], [37.2, 0.4, 0.2], [T.cornice, 0.9, 0.38]];
  for (const v of T.wall) {
    const nz = v === T.wall[0] ? -1 : 1, z = nz < 0 ? v : v + 1, w = T.bay / 2;
    for (let i = 0; i < T.bays; i++) {
      const s = new Side(stone, T.first + T.pier + i * step + w, z, 0, nz);
      basement(s, glass, foot);
      for (const [a, b] of arch) bigArch(s, glass, a, b);
      for (const y of ovals) oval(s, glass, y);
      for (const [y, h, p] of [[T.plinth - 0.1, 0.9, 0.35], ...BANDS]) s.band(-w, w, y, h, p);
      s.box(-w, w, T.parapet, T.parapet + 0.18, -1.08, 0.12, LIGHT, false, true);
      merlons(s, w, T.parapet, 1, 1.9, 1.4);
    }
    // The nine buttresses, each with its earth, moon and sun (but no earth on the two by the towers).
    for (let i = 0; i <= T.bays; i++) {
      // (The end ones stand clear of the towers.)
      const clear = i === 0 ? P : i === T.bays ? -P : 0;
      const b = new Side(stone, T.first + T.pier / 2 + i * step + clear, z, 0, nz), f = b.moved(0, D), y = T.parapet + 2;
      b.box(-P, P, 0, T.parapet, 0, D, PIER);
      b.box(-P, P, T.parapet, y, -1, D, PIER, false, true);
      b.box(-P - 0.18, P + 0.18, 0, T.plinth, 0, D + 0.3);
      b.course(P, T.plinth - 0.05, 0.9, 0.3, D);
      if (i && i < T.bays) earthStone(b.moved(0, D + 0.3), 2.5, 0.95);
      b.course(P, T.course1, 0.95, 0.28, D);
      moonStone(f, T.course1 - 1.2, 0.77, (i + (nz > 0 ? 0 : 4)) % 8);
      sunStone(f, T.cornice - 1.2, 0.77);
      b.course(P, T.cornice, 0.9, 0.28, D);
      pierTop(b, P, y, -1, D, 0.77);
    }
  }
  for (const u of T.end) for (const [v0, v1] of T.gaps) {
    const nx = u === T.end[0] ? -1 : 1, s = new Side(stone, nx < 0 ? u : u + 1, (v0 + v1 + 1) / 2, nx, 0), w = (v1 - v0 + 1) / 2;
    door(s, glass);
    bigArch(s, glass, ...arch[1]);
    for (const y of ovals) oval(s, glass, y);
    for (const [y, h, p] of BANDS) s.band(-w, w, y, h, p);
    s.box(-w, w, T.parapet, T.parapet + 0.18, -1.08, 0.12, LIGHT, false, true);
    merlons(s, w, T.parapet, 3, 1.9, 1.2, { ends: false });
  }
}

// ---------- The writing and the Big Dipper ----------

const TALL = 1152, SCROLL = 128; // (the canvas: the inscription, and under it the keystones' few words)
function inscription() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = TALL + SCROLL;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  const lines = [['HOLINESS', 46], ['TO THE', 34], ['LORD', 84], ['THE', 34], ['HOUSE', 66], ['OF THE', 34], ['LORD', 84], ['BUILT BY THE', 38], ['CHURCH OF', 46], ['JESUS CHRIST', 46], ['OF LATTER-DAY', 40], ['SAINTS', 60], ['COMMENCED', 42], ['APRIL 6, 1853', 42], ['COMPLETED', 42], ['APRIL 6, 1893', 42]];
  const total = lines.reduce((n, [, h]) => n + h * 1.24, 0);
  let y = 120;
  const k = (TALL - 140) / total;
  for (const [text, h] of lines) {
    g.font = `bold ${h}px Georgia, 'Times New Roman', serif`;
    g.fillText(text, 192, y + h * 0.5 * k, 350);
    y += h * 1.24 * k;
  }
  g.font = "bold 38px Georgia, 'Times New Roman', serif";
  for (const [i, text] of ['I AM', 'ALPHA', '& OMEGA'].entries()) g.fillText(text, 80, TALL + 24 + i * 40, 156);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

// Where the writing goes: on the east tower's panel, and on the keystones of the lower great windows.
function words(list) {
  const pos = [], nor = [], uv = [], index = [], foot = SCROLL / (TALL + SCROLL);
  const sign = (s, w, y0, y1, d, [u1, v0, v1]) => {
    const n = pos.length / 3;
    for (const [a, y, u, v] of [[-w, y0, 0, v0], [w, y0, u1, v0], [w, y1, u1, v1], [-w, y1, 0, v1]]) {
      pos.push(...s.at(a, y, d));
      nor.push(...s.out);
      uv.push(u, v);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const t of list.filter(c => c.center)) {
    const nx = t.east ? 1 : -1, s = new Side(null, t.u + nx * (t.half - 1), t.v, nx, 0), [y0, y1] = topWindow(t), key = TOWER_WINDOWS.center[0][1];
    if (t.east) sign(s, 1.68, y0 + 0.2, y1 - 0.3, 0.13, [1, foot, 1]);
    sign(s, 0.3, key - 0.28, key + 0.5, 0.47, [0.42, 0, foot]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

const DIPPER = [[0, 0], [0.1, -1.05], [-1.5, -1.4], [-1.9, -0.35], [-2.85, -0.1], [-3.65, 0.05], [-4.7, -0.65]]; // (Dubhe, Merak, Phecda, Megrez, Alioth, Mizar, Alkaid)

function panels(stone, list) {
  for (const t of list.filter(c => c.center)) {
    const nx = t.east ? 1 : -1, s = new Side(stone, t.u + nx * (t.half - 1), t.v, nx, 0), [y0, y1] = topWindow(t);
    if (!t.east) {
      // The Big Dipper, its two pointers pointing up and to the north (on your left), to the North Star.
      const c = Math.cos(0.2), n = Math.sin(0.2);
      for (const [x, y] of DIPPER) starStone(s, 2.75 + (x * c - y * n) * 1.22, (y0 + y1) / 2 + 2 + (x * n + y * c) * 1.22, 0.52, 0.2);
      continue;
    }
    const ys = y1 - 1.9, angles = over(2, 2), edge = arch(0, y0, ys, 1.75, angles);
    s.ring(edge, arch(0, y0 - 0.25, ys, 2, angles), 0, 0.2, LIGHT, true);
    s.flat(edge, 0.08, GILT, true);
  }
}

// ---------- On the screen ----------

export class TempleView {
  constructor({ scene, materials }) {
    this.scene = scene;
    this.place = null;
    this.group = null;
    this.night = -1;
    this.getMaterials = materials; // (the blocks' materials: made after this is)
    this.lit = [];
  }

  setPlace(place) {
    if (this.group && place?.base?.join() === this.place.base.join()) return; // (back after being cut off)
    if (this.group) {
      this.scene.remove(this.group);
      this.group.traverse(o => o.geometry?.dispose());
      this.group = null;
    }
    this.place = place?.base ? place : null;
    if (!this.place || this.blocks) return;
    // (The temple's blocks and its carving are lit up together after dark.)
    this.blocks = this.getMaterials()[GRANITE];
    for (const m of [this.blocks, this.getMaterials()[STEPS]]) {
      if (!m) continue;
      m.emissive = new THREE.Color(0xfff0d6);
      m.emissiveMap = m.map;
      m.emissiveIntensity = 0;
      m.needsUpdate = true;
      this.lit.push(m);
    }
  }

  build() {
    if (!this.place || this.group) return;
    const stone = new Shape(), fine = new Shape(), glass = new Shape(), gold = new Shape(), list = towers();
    stone.fine = fine;
    fine.smooth = true;
    walls(stone, glass);
    for (const t of list) tower(stone, glass, t);
    panels(stone, list);
    const east = list.find(t => t.center && t.east), ballTop = east.spire[2] + 0.2 + 2 * ballOf(east);
    angel(gold, east.u, east.v, ballTop - 0.06);
    if (!this.materials) {
      const { map, normalMap } = this.blocks;
      const of = new THREE.MeshStandardMaterial({ map, normalMap, vertexColors: true, color: new THREE.Color(BRIGHT, BRIGHT, BRIGHT), roughness: 0.88, emissive: 0xfff0d6, emissiveMap: map, emissiveIntensity: 0 });
      of.onBeforeCompile = (shader, renderer) => {
        lampLit(shader, renderer);
        // (Lit up after dark in its own colors too: the doors and the bronze don't shine like stone.)
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb * ${BRIGHT.toFixed(2)};`);
      };
      this.lit.push(of);
      this.materials = {
        stone: of,
        glass: new THREE.MeshStandardMaterial({ color: 0x1c2630, roughness: 0.18, metalness: 0.1, emissive: 0xffc47a, emissiveIntensity: 0 }),
        gold: new THREE.MeshStandardMaterial({ color: 0xf2a516, roughness: 0.3, metalness: 0.85, emissive: 0xffa820, emissiveIntensity: 0.12 }),
        words: new THREE.MeshStandardMaterial({ color: 0xb9801c, roughness: 0.4, metalness: 0.5, alphaMap: inscription(), alphaTest: 0.35, emissive: 0xffb02e, emissiveIntensity: 0.1 }),
      };
    }
    const group = (this.group = new THREE.Group());
    for (const [name, shape] of Object.entries({ stone, fine, glass, gold })) {
      const mesh = new THREE.Mesh(shape.geometry(), this.materials[name] || this.materials.stone);
      mesh.castShadow = name === 'stone' || name === 'gold';
      mesh.receiveShadow = name === 'stone' || name === 'fine';
      if (name === 'fine') this.fine = mesh;
      group.add(mesh);
    }
    group.add(new THREE.Mesh(words(list), this.materials.words));
    group.position.set(...this.place.base);
    group.traverse(o => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    this.night = -1;
    this.scene.add(group);
  }

  // viewer: where you're looking from; dayK: 1 by day, 0 at night; things: how far off small things
  // are drawn (less on slow computers).
  update(viewer, dayK, things = Infinity) {
    if (!this.place) return;
    const [x0, z0, x1, z1] = this.place.rect;
    if (!this.group) this.build();
    const dx = Math.max(x0 - viewer.x, 0, viewer.x - x1), dz = Math.max(z0 - viewer.z, 0, viewer.z - z1);
    this.fine.visible = Math.hypot(dx, dz) < Math.min(FINE, things * 0.4);
    const night = Math.round((1 - dayK) * 50) / 50;
    if (night === this.night) return;
    this.night = night;
    for (const m of this.lit) m.emissiveIntensity = night * 0.75;
    this.materials.glass.emissiveIntensity = night * 0.55;
    this.materials.gold.emissiveIntensity = 0.12 + night * 0.45;
    this.materials.words.emissiveIntensity = 0.1 + night * 0.12;
  }
}
