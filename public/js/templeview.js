// The Salt Lake Temple's carving (since v1.63): everything on it finer than a block, laid over the
// blocks that shared/temple.js builds. The arched and oval windows, the doors, the bands of stone,
// the earth, moon, sun, star and cloud stones, the battlements, turrets, pinnacles and spires, the
// writing on the east tower and the Big Dipper on the west one, and the angel Moroni on top.
//
// It's all one shape for the stone (and another for its smallest carving, drawn only close to), one
// for the glass, one for the gold and one for the gold writing: five things to draw, however much
// there is of it. Made the first time you come near.
// After dark the temple is lit up, as the real one is: its stone glows softly (no real lights).
//
// Inside, x is u (east), z is v (south) and y is up from the top of the hill, as in temple.js.
import * as THREE from 'three';
import { T, GRANITE, TOWER_WINDOWS, topWindow, towers } from './shared/temple.js';
import { lampLit } from './lightpools.js';

const NEAR = 330; // (made when you're this close: further than the haze)
const FINE = 70; // (its smallest carving is drawn when you're this close to its land)
const STONE = [1, 1, 1], LIGHT = [1.25, 1.25, 1.23], SHADE = [0.5, 0.5, 0.52], DEEP = [0.28, 0.28, 0.3], LINE = [0.58, 0.58, 0.6], BACK = [0.74, 0.74, 0.75];
const BRIGHT = 1.3; // (the lightest a color can be)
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
// radius. Returns the arch's own line, at `depth`.
function opening(s, [w, y0, y1], r, depth, color = STONE) {
  const ys = y1 - 0.2 - r, angles = over(w, y1 - ys), inner = arch(0, y0 + 0.15, ys, r, angles);
  s.between(boxed(0, y0, ys, w, y1 - ys, angles), inner, 0, color);
  s.flat([[-w, y0], [w, y0], [r, y0 + 0.15], [-r, y0 + 0.15]], 0, color);
  s.sides(inner, 0, -depth, SHADE, true);
  return { ys, angles, inner, y0: y0 + 0.15, r };
}

// The stone hood over an arch, with its keystone.
function hood(s, { ys, angles }, r, key = true, width = 0.3) {
  const drop = 0.7;
  s.ring(arch(0, ys - drop, ys, r, angles), arch(0, ys - drop, ys, r + width, angles), 0, 0.24, LIGHT);
  for (const k of [-1, 1]) s.box(Math.min(k * r, k * (r + width + 0.3)), Math.max(k * r, k * (r + width + 0.3)), ys - drop - 0.25, ys - drop, 0, 0.24, LIGHT);
  if (!key) return;
  const top = ys + r;
  s.raised([[-0.26, top - 0.25], [0.26, top - 0.25], [0.4, top + 0.75], [-0.4, top + 0.75]], 0, 0.42, LIGHT);
  s.box(-0.55, 0.55, top + 0.75, top + 1, 0, 0.52, LIGHT);
}

// The tower windows: a narrow light deep inside two stepped arches.
function lancet(s, glass, [y0, y1]) {
  const o = opening(s, [1.5, y0, y1], 1.2, 0.3), { ys, angles } = o;
  const second = arch(0, o.y0 + 0.25, ys, 0.88, angles), slit = arch(0, o.y0 + 0.5, ys - 0.1, 0.4, angles);
  const sill = (A, C, d) => s.flat([A[0], A[A.length - 1], C[C.length - 1], C[0]], d, LIGHT);
  s.between(o.inner, second, -0.3, STONE);
  sill(o.inner, second, -0.3);
  s.sides(second, -0.3, -0.52, SHADE, true);
  s.between(second, slit, -0.52, LIGHT);
  sill(second, slit, -0.52);
  s.sides(slit, -0.52, -0.9, DEEP, true);
  s.moved(0, 0, glass).flat(slit, -0.88, GLASS);
  for (const k of [-1, 1]) s.fine.box(k * 0.64 - 0.06, k * 0.64 + 0.06, o.y0 + 0.3, ys, -0.52, -0.42, LIGHT); // (the little columns)
  s.box(-1.45, 1.45, y0 - 0.25, y0 + 0.1, 0, 0.2, LIGHT);
  hood(s, o, 1.42);
}

// The big arched windows along the walls, with their sashes.
function bigArch(s, glass, w, y0, y1) {
  const r = w - 0.28, o = opening(s, [w, y0, y1], r, 0.62), { ys, angles } = o, k = r - 0.17;
  s.ring(arch(0, o.y0, ys, k, angles), o.inner, -0.62, -0.5, SASH, false, true);
  s.moved(0, 0, glass).flat(o.inner, -0.6, GLASS);
  for (const y of [o.y0 + 0.1, (o.y0 + ys) / 2, ys]) s.box(-r, r, y - 0.09, y + 0.09, -0.62, -0.5, SASH, true);
  s.box(-r - 0.3, r + 0.3, y0 - 0.2, y0 + 0.15, 0, 0.22, LIGHT);
  hood(s, o, r + 0.2);
}

function basement(s, glass) {
  const o = opening(s, [1.5, 0, 3], 1.25, 0.6), { ys, angles } = o;
  s.moved(0, 0, glass).flat(o.inner, -0.58, GLASS);
  s.ring(arch(0, 0, ys, 1.25, angles), arch(0, 0, ys, 1.85, angles), 0, 0.12, LIGHT);
  s.box(-0.07, 0.07, 0, ys + 1.25, -0.6, -0.5, SASH, true);
}

function oval(s, glass, w, y) {
  const rx = w - 0.3, ry = 1.72, angles = [];
  for (let i = 0; i < 16; i++) angles.push((i / 16) * 2 * PI);
  const c = Math.atan2(2, w);
  angles.push(c, PI - c, PI + c, 2 * PI - c);
  angles.sort((p, q) => p - q);
  const ring = (x, h) => angles.map(t => [Math.cos(t) * x, y + Math.sin(t) * h]);
  const box = angles.map(t => {
    const ca = Math.cos(t), sa = Math.sin(t), k = Math.min(Math.abs(ca) > 1e-6 ? w / Math.abs(ca) : 99, Math.abs(sa) > 1e-6 ? 2 / Math.abs(sa) : 99);
    return [ca * k, y + sa * k];
  });
  const hole = ring(rx, ry), pane = ring(rx - 0.25, ry - 0.25);
  s.between(box, hole, 0, STONE, true);
  s.sides(hole, 0, -0.6, SHADE, true);
  s.ring(pane, hole, -0.6, -0.45, LIGHT, true);
  s.moved(0, 0, glass).flat(hole, -0.58, GLASS);
  s.ring(ring(rx + 0.15, ry + 0.15), ring(rx + 0.48, ry + 0.48), 0, 0.2, LIGHT, true);
}

// The great windows in the middle towers: a tall light with fluted stone beside it, and a carving in
// the arch (the all-seeing eye above, clasped hands below).
function greatWindow(s, glass, [y0, y1], carving) {
  const o = opening(s, [2.5, y0, y1], 2.15, 0.35), { ys, angles } = o;
  const inner = arch(0, o.y0 + 0.4, ys, 1.75, angles);
  s.between(o.inner, inner, -0.35, STONE);
  s.flat([o.inner[0], o.inner[o.inner.length - 1], inner[inner.length - 1], inner[0]], -0.35, LIGHT);
  s.sides(inner, -0.35, -0.6, SHADE, true);
  const top = ys - 0.3, bottom = o.y0 + 0.4;
  for (const k of [-1, 1]) {
    s.box(k > 0 ? 0.62 : -1.75, k > 0 ? 1.75 : -0.62, bottom, top, -0.95, -0.6, LIGHT);
    for (const a of [0.78, 1.1, 1.42]) s.fine.box(k * a - 0.07, k * a + 0.07, bottom, top, -0.6, -0.5, LIGHT);
    s.box(k > 0 ? 0.62 : -1.75, k > 0 ? 1.75 : -0.62, top - 0.35, top, -0.6, -0.46, LIGHT);
  }
  s.flat([[-1.75, top], ...inner.slice(1, -1), [1.75, top]], -0.6, LINE, true);
  s.moved(0, 0, glass).flat([[-0.62, bottom], [0.62, bottom], [0.62, top], [-0.62, top]], -0.9, GLASS);
  for (let i = 1; i < 3; i++) s.box(-0.62, 0.62, bottom + ((top - bottom) * i) / 3 - 0.14, bottom + ((top - bottom) * i) / 3 + 0.14, -0.92, -0.7, LIGHT);
  const face = s.moved(0, -0.6, s.shape.fine), cy = ys + 0.65;
  if (carving === 'eye') {
    face.ring(round(0, cy, 0.62, 0.32), round(0, cy, 0.8, 0.5), 0, 0.14, LIGHT, true);
    face.raised(round(0, cy, 0.24, 0.24, 10), 0, 0.18, LIGHT);
    for (let i = 0; i <= 8; i++) { // (rays of light round it)
      const t = (i / 8) * PI, c = Math.cos(t), n = Math.sin(t);
      face.raised([[c * 0.95 - n * 0.05, cy + n * 0.65 + c * 0.05], [c * 0.95 + n * 0.05, cy + n * 0.65 - c * 0.05], [c * 1.35, cy + n * 0.95]], 0, 0.1, LIGHT);
    }
  } else {
    // Two cuffs, a hand from each side, and the fingers and thumb of one folded over the other.
    for (const k of [-1, 1]) {
      face.raised([[k * 0.85, cy - 0.36], [k * 1.3, cy - 0.44], [k * 1.3, cy + 0.36], [k * 0.85, cy + 0.28]], 0, 0.2, LIGHT);
      face.raised([[k * 0.8, cy - 0.27], [k * 0.3, cy - 0.38], [0, cy - 0.34], [0, cy + 0.3], [k * 0.35, cy + 0.32], [k * 0.8, cy + 0.2]], 0, 0.13, LIGHT);
    }
    for (let i = 0; i < 4; i++) {
      const y = cy - 0.36 + i * 0.145;
      face.raised([[-0.42 + i * 0.03, y], [0.3, y + 0.05], [0.3, y + 0.16], [-0.42 + i * 0.03, y + 0.11]], 0.13, 0.22, i % 2 ? LIGHT : STONE);
    }
    face.raised([[-0.3, cy + 0.26], [0.28, cy + 0.2], [0.36, cy + 0.36], [-0.2, cy + 0.44]], 0.1, 0.24, LIGHT);
  }
  s.box(-2.45, 2.45, y0 - 0.25, y0 + 0.15, 0, 0.25, LIGHT);
  hood(s, o, 2.35, true, 0.34);
}

// The doors: two tall leaves of carved wood with round panels, and a light over them.
function door(s, glass) {
  const [y0, y1] = T.door, o = opening(s, [2, y0, y1], 1.7, 0.75), { ys } = o;
  s.flat([[-1.7, y0], [1.7, y0], [1.7, ys], [-1.7, ys]], -0.75, WOOD_DARK, true);
  s.moved(0, 0, glass).flat(o.inner.slice(1, -1), -0.74, GLASS);
  for (const k of [-0.8, 0, 0.8]) s.box(k - 0.06, k + 0.06, ys, ys + Math.sqrt(1.7 * 1.7 - k * k), -0.75, -0.64, WOOD, true);
  s.box(-1.7, 1.7, ys - 0.15, ys + 0.15, -0.75, -0.6, WOOD, true);
  for (const k of [-1, 1]) {
    const a0 = k > 0 ? 0.04 : -1.66, a1 = k > 0 ? 1.66 : -0.04, mid = (a0 + a1) / 2, tall = (ys - 0.15 - y0) / 4;
    s.box(a0, a1, y0, ys - 0.15, -0.75, -0.66, WOOD, true);
    for (let i = 0; i < 4; i++) {
      const y = y0 + tall * (i + 0.5);
      if (i) s.fine.ring(round(mid, y, 0.44), round(mid, y, 0.6), -0.66, -0.56, WOOD_DARK, true, true);
      if (i) s.fine.raised(round(mid, y, 0.26, 0.26, 10), -0.66, -0.6, WOOD_DARK, true);
      else s.fine.ring([[a0 + 0.35, y - 0.4], [a1 - 0.35, y - 0.4], [a1 - 0.35, y + 0.4], [a0 + 0.35, y + 0.4]], [[a0 + 0.2, y - 0.55], [a1 - 0.2, y - 0.55], [a1 - 0.2, y + 0.55], [a0 + 0.2, y + 0.55]], -0.66, -0.58, WOOD_DARK, true, true);
    }
  }
  hood(s, o, 1.9);
}

// ---------- The stones ----------

// The block of stone each one is carved on.
const plate = (s, y, r) => s.box(-r - 0.12, r + 0.12, y - r - 0.15, y + r + 0.15, 0, 0.1, BACK);

function earthStone(s, y, r) {
  plate(s, y, r);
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
  s = s.fine;
  s.ring(round(0, y, r * 0.84), round(0, y, r), 0.1, 0.2, LIGHT, true);
  s.flat(round(0, y, r * 0.84), 0.11, SHADE);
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

function starStone(s, a, y, r, d = 0.16) {
  for (let i = 0; i < 10; i++) {
    const p = k => [a + Math.sin((k / 10) * 2 * PI) * (k % 2 ? r * 0.4 : r), y + Math.cos((k / 10) * 2 * PI) * (k % 2 ? r * 0.4 : r)];
    s.shape.face([s.at(a, y, d), s.at(...p(i), 0.02), s.at(...p(i + 1), 0.02)], LIGHT, s.out, true);
  }
}

// Clouds with rays of light breaking through them.
function cloudStone(s, y) {
  s.box(-0.98, 0.98, y - 1.3, y + 1.2, 0, 0.06, LINE, true);
  s = s.fine;
  for (const [a, dy, r] of [[-0.55, 0.5, 0.38], [0, 0.7, 0.46], [0.55, 0.5, 0.38], [-0.28, 0.2, 0.36], [0.3, 0.2, 0.36]]) {
    s.raised(round(a, y + dy, r, r * 0.8, 10), 0, 0.28 + r * 0.3, LIGHT);
  }
  for (let i = -2; i <= 2; i++) s.raised([[i * 0.2 - 0.07, y], [i * 0.2 + 0.07, y], [i * 0.38 + 0.1, y - 1.2], [i * 0.38 - 0.1, y - 1.2]], 0, 0.16, LIGHT);
}

// ---------- Battlements and pinnacles ----------

// Battlements along the top of a wall one block thick.
function merlons(s, half, y, n, h, w, back = -1) {
  const step = (2 * half) / n;
  for (let i = 0; i < n; i++) {
    const a = -half + step * (i + 0.5);
    s.box(a - w / 2, a + w / 2, y, y + h - 0.3, back + 0.1, 0.06, STONE, false, true);
    s.box(a - w / 2 - 0.09, a + w / 2 + 0.09, y + h - 0.3, y + h, back, 0.16, LIGHT, false, true);
  }
}

// A rounded stone top, for the buttresses.
function roundTop(s, a, half, y, d0, d1) {
  s.box(a - half - 0.14, a + half + 0.14, y - 0.35, y, d0 - 0.14, d1 + 0.14, LIGHT, false, true);
  const top = Array.from({ length: 9 }, (_, i) => [a - Math.cos((i / 8) * PI) * half, y + Math.sin((i / 8) * PI) * 0.85]);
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
  // The round turrets on the corners: wider below the first band, as the real ones are, and up past
  // the top to a little crown and a pointed cap.
  const bandAt = (y, r, out, next) => [[r, y - 0.15], [out, y + 0.15], [out, y + 0.5], [next, y + 1.05]];
  const turret = [
    [2.05, 0], [2.05, T.plinth], [1.82, T.plinth + 0.9], ...bandAt(T.course1, 1.82, 2.15, 1.72), ...bandAt(T.course2, 1.72, 1.84, 1.7),
    ...bandAt(T.course3, 1.7, 1.95, 1.64), ...bandAt(top, 1.64, 1.95, 1.58), [1.58, top + 5.9], [1.95, top + 6.7], [1.95, top + 7.5], [1.25, top + 7.5],
    [1.1, top + 8], [0.13, top + 12.6],
  ];
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const x = t.u + i * (half - 1.5), z = t.v + j * (half - 1.5);
    stone.lathe(x, z, turret, 8, STONE, { square: true });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * PI;
      new Side(stone, x, z, Math.cos(a), Math.sin(a)).box(-0.36, 0.36, top + 7.5, top + 8.3, 1.45, 1.97, LIGHT, false, true);
    }
    bud(stone, x, z, top + 12.5);
  }

  for (const [nx, nz] of TURN) {
    const s = new Side(stone, t.u + nx * (half - 1), t.v + nz * (half - 1), nx, nz);
    const isFront = nx === front, outer = !t.center && nz !== 0 && nz === (t.v < 20 ? -1 : 1), whole = isFront || outer;
    // (Below the roof, only the outer buttress of the sides toward the middle can be seen.)
    for (const k of [-1, 1]) {
      const b = s.moved(k * (panel + 1)), toEdge = !t.center && nx === -front && Math.sign(s.at(k, 0, 0)[2] - t.v) === (t.v < 20 ? -1 : 1);
      const from = whole || toEdge ? 0 : T.roof, D = 0.55;
      b.box(-1, 1, from, top + 5.6, 0, D);
      const f = b.moved(0, D);
      if (!from) {
        b.box(-1.1, 1.1, 0, T.plinth, 0, D + 0.25);
        f.band(-1.1, 1.1, T.plinth - 0.1, 1, 0.32);
        earthStone(b.moved(0, D + 0.25), 2.6, 0.82);
        f.band(-1, 1, T.course1, 1, 0.4);
        moonStone(f, T.course1 - 1.35, 0.78, (Math.round(t.u + t.v) + (k > 0 ? 3 : 0) + nx * 2 + 8) % 8);
        f.band(-1, 1, T.course2, 0.55, 0.2);
        sunStone(f, T.course3 - 1.35, 0.84);
        f.band(-1, 1, T.course3, 0.9, 0.34);
      }
      f.band(-1, 1, top, 0.9, 0.34);
      f.fine.ring(round(0, top - 1, 0.3, 0.3, 10), round(0, top - 1, 0.48, 0.48, 10), 0, 0.1, LIGHT, true);
      roundTop(s, k * (panel + 1), 1, top + 6, -1, D);
      if (t.center && t.east && isFront) cloudStone(f, top + 3.6);
    }
    // Between the buttresses: the bands, the row of rings under the top, the battlements.
    if (whole) {
      s.band(-panel, panel, T.plinth - 0.1, 0.9, 0.4);
      s.band(-panel, panel, T.course1, 1, 0.4);
      if (!t.center) s.band(-panel, panel, T.course2, 0.55, 0.2);
      if (!t.center) s.band(-panel, panel, 14, 0.4, 0.16);
      s.band(-panel, panel, T.course3, 0.9, 0.34);
    }
    s.band(-panel, panel, top, 0.9, 0.4);
    s.band(-panel, panel, top - 2, 0.3, 0.14);
    const rings = t.center ? 7 : 5;
    for (let i = 0; i < rings; i++) {
      const a = -panel + ((i + 0.5) * 2 * panel) / rings;
      s.fine.ring(round(a, top - 0.9, 0.27, 0.27, 10), round(a, top - 0.9, 0.44, 0.44, 10), 0, 0.12, LIGHT, true);
    }
    const stars = t.center ? 5 : 3;
    if (t.east) for (let i = 0; i < stars; i++) starStone(s, -panel + ((i + 0.5) * 2 * panel) / stars, top + 1.95, 0.6);
    merlons(s, panel, top + 3, t.center ? 5 : 4, 1.8, 0.82);

    if (whole) for (const w of t.center ? [] : TOWER_WINDOWS.corner) lancet(s, glass, w);
    if (whole && !t.center) lancet(s, glass, topWindow(t));
    if (isFront && t.center) {
      const [low, high] = TOWER_WINDOWS.center;
      greatWindow(s, glass, low, 'hands');
      greatWindow(s, glass, high, 'eye');
    }
    if (t.center && nz) { // (a round window in its sides, over the roof)
      const o = s.moved(0), y = top - 8;
      o.ring(round(0, y, 1, 1.25, 20), round(0, y, 1.35, 1.6, 20), 0, 0.22, LIGHT, true);
      o.moved(0, 0, glass).flat(round(0, y, 1, 1.25, 20), 0.03, GLASS);
    }

    // The two smaller stages.
    for (const [[h, yTop], y0] of [[t.stage2, top], [t.stage3, t.stage2[1]]]) {
      const c = new Side(stone, t.u + nx * h, t.v + nz * h, nx, nz), flatHalf = h - 1.05;
      c.band(-flatHalf, flatHalf, yTop - 0.75, 0.75, 0.3);
      const n = Math.round(flatHalf * 2.4);
      for (let i = 0; i < n; i++) { // (a row of little hanging points under the band)
        const a = -flatHalf + ((i + 0.5) * 2 * flatHalf) / n, w = (flatHalf / n) * 0.72;
        c.fine.raised([[a - w, yTop - 0.75], [a - w, yTop - 1.2], [a, yTop - 1.6], [a + w, yTop - 1.2], [a + w, yTop - 0.75]], 0, 0.2, LIGHT);
      }
      c.band(-flatHalf, flatHalf, Math.max(y0 + 2, yTop - 2.1), 0.25, 0.12);
      merlons(c, flatHalf, yTop, Math.max(3, Math.round(flatHalf * 1.1)), 1.5, 0.78);
    }
  }
  for (const [h, yTop, y0, out] of [[...t.stage2, top, t.center ? 0.35 : 0.3], [...t.stage3, t.stage2[1], t.center ? 0.4 : 0.05]])
    for (const i of [-1, 1]) for (const j of [-1, 1]) pinnacle(stone, t.u + i * (h + out - 0.75), t.v + j * (h + out - 0.75), y0, yTop + 1.5, 0.75);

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
  const r = t.center && t.east ? 1.05 : t.center ? 1 : 0.9, yb = y1 + 0.2 + r;
  stone.ball(t.u, yb, t.v, r, LIGHT, { plain: true }, 20);
  if (!(t.center && t.east)) finial(stone, t.u, t.v, yb + r - 0.08);
}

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
  const C = [1, 1, 1], o = { plain: true }, n = 20;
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
  const mouth = [x + 0.4, y + 5.38, z], end = [x + 3, y + 5.62, z], bell = [x + 3.5, y + 5.67, z];
  gold.bar(mouth, end, 0.05, 0.08, C, 10);
  gold.bar(end, bell, 0.08, 0.32, C, 12);
}

// ---------- The walls ----------

function walls(stone, glass) {
  const step = T.bay + T.pier;
  for (const v of T.wall) {
    const nz = v === T.wall[0] ? -1 : 1, z = nz < 0 ? v : v + 1;
    for (let i = 0; i < T.bays; i++) {
      const s = new Side(stone, T.first + i * step + T.bay / 2, z, 0, nz), w = T.bay / 2;
      basement(s, glass);
      bigArch(s, glass, 1.5, 6, 14);
      oval(s, glass, 1.5, 20);
      bigArch(s, glass, 1.5, 26, 34);
      oval(s, glass, 1.5, 40);
      s.band(-w, w, T.plinth - 0.1, 0.9, 0.35);
      s.band(-w, w, 16.2, 0.45, 0.18);
      s.band(-w, w, T.course1, 0.85, 0.34);
      s.band(-w, w, 36.2, 0.45, 0.18);
      s.band(-w, w, T.cornice, 0.9, 0.38);
      merlons(s, w, T.parapet, 2, 1.9, 1.3);
      if (i === T.bays - 1) continue;
      const b = s.moved(nz * (T.bay + T.pier) / 2, 1);
      b.box(-1.6, 1.6, 0, T.plinth, -0.9, 0.3);
      b.band(-1.6, 1.6, T.plinth - 0.1, 1, 0.4);
      earthStone(b.moved(0, 0.3), 2.6, 1);
      b.band(-1.5, 1.5, T.course1, 0.95, 0.36);
      moonStone(b, T.course1 - 1.5, 0.95, (i + (nz > 0 ? 0 : 4)) % 8);
      sunStone(b, T.cornice - 1.5, 1);
      b.band(-1.5, 1.5, T.cornice, 0.9, 0.38);
      // (The bands go round the buttress's sides too.)
      for (const k of [-1, 1]) {
        const e = new Side(stone, b.ox + k * 1.5, z + nz * 0.5, k, 0);
        for (const [y, h, p] of [[T.course1, 0.95, 0.3], [T.cornice, 0.9, 0.3]]) e.band(-0.5, 0.5, y, h, p);
      }
      roundTop(b, 0, 1.5, T.parapet + 3, -2, 0);
    }
  }
  for (const u of T.end) for (const [v0, v1] of T.gaps) {
    const nx = u === T.end[0] ? -1 : 1, s = new Side(stone, nx < 0 ? u : u + 1, (v0 + v1 + 1) / 2, nx, 0), w = (v1 - v0 + 1) / 2;
    door(s, glass);
    oval(s, glass, 2, 20);
    bigArch(s, glass, 2, 26, 34);
    oval(s, glass, 2, 40);
    for (const [y, h, p] of [[16.2, 0.45, 0.18], [T.course1, 0.85, 0.34], [36.2, 0.45, 0.18], [T.cornice, 0.9, 0.38]]) s.band(-w, w, y, h, p);
    merlons(s, w, T.parapet, 3, 1.9, 1.2);
  }
}

// ---------- The writing and the Big Dipper ----------

function inscription() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 1152;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  const lines = [['HOLINESS', 46], ['TO THE', 34], ['LORD', 84], ['THE', 34], ['HOUSE', 66], ['OF THE', 34], ['LORD', 84], ['BUILT BY THE', 38], ['CHURCH OF', 46], ['JESUS CHRIST', 46], ['OF LATTER-DAY', 40], ['SAINTS', 60], ['COMMENCED', 42], ['APRIL 6, 1853', 42], ['COMPLETED', 42], ['APRIL 6, 1893', 42]];
  const total = lines.reduce((n, [, h]) => n + h * 1.24, 0);
  let y = 120;
  const k = (1152 - 140) / total;
  for (const [text, h] of lines) {
    g.font = `bold ${h}px Georgia, 'Times New Roman', serif`;
    g.fillText(text, 192, y + h * 0.5 * k, 350);
    y += h * 1.24 * k;
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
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
    s.flat(edge, 0.03, LIGHT, true);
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
    if (this.group) {
      this.scene.remove(this.group);
      this.group.traverse(o => o.geometry?.dispose());
      this.group = null;
    }
    this.place = place?.base ? place : null;
    if (!this.place || this.blocks) return;
    // (The temple's blocks and its carving are lit up together after dark.)
    this.blocks = this.getMaterials()[GRANITE];
    this.blocks.emissive = new THREE.Color(0xfff0d6);
    this.blocks.emissiveMap = this.blocks.map;
    this.blocks.emissiveIntensity = 0;
    this.blocks.needsUpdate = true;
    this.lit.push(this.blocks);
  }

  build() {
    const stone = new Shape(), fine = new Shape(), glass = new Shape(), gold = new Shape(), list = towers();
    stone.fine = fine;
    fine.smooth = true;
    walls(stone, glass);
    for (const t of list) tower(stone, glass, t);
    panels(stone, list);
    const east = list.find(t => t.center && t.east), ballTop = east.spire[2] + 0.2 + 2.1;
    angel(gold, east.u, east.v, ballTop - 0.06);
    if (!this.materials) {
      const { map, normalMap } = this.blocks;
      const of = new THREE.MeshStandardMaterial({ map, normalMap, vertexColors: true, color: new THREE.Color(BRIGHT, BRIGHT, BRIGHT), roughness: 0.88, emissive: 0xfff0d6, emissiveMap: map, emissiveIntensity: 0 });
      of.onBeforeCompile = lampLit;
      this.lit.push(of);
      this.materials = {
        stone: of,
        glass: new THREE.MeshStandardMaterial({ color: 0x1c2630, roughness: 0.18, metalness: 0.1, emissive: 0xffc47a, emissiveIntensity: 0 }),
        gold: new THREE.MeshStandardMaterial({ color: 0xf2a516, roughness: 0.3, metalness: 0.85, emissive: 0xffa820, emissiveIntensity: 0.12 }),
        words: new THREE.MeshStandardMaterial({ color: 0xc8932a, roughness: 0.4, metalness: 0.5, alphaMap: inscription(), alphaTest: 0.35, emissive: 0xffb02e, emissiveIntensity: 0.1 }),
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
    const [y0, y1] = topWindow(east), words = new THREE.Mesh(new THREE.PlaneGeometry(3.35, y1 - y0 - 0.5), this.materials.words);
    words.rotation.y = PI / 2;
    words.position.set(east.u + east.half - 1 + 0.07, (y0 + y1) / 2 - 0.05, east.v);
    group.add(words);
    group.position.set(...this.place.base);
    group.traverse(o => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    this.night = -1;
    this.scene.add(group);
  }

  // viewer: where you're looking from; dayK: 1 by day, 0 at night.
  update(viewer, dayK) {
    if (!this.place) return;
    const [x0, z0, x1, z1] = this.place.rect;
    if (!this.group) {
      if (Math.hypot(viewer.x - (x0 + x1) / 2, viewer.z - (z0 + z1) / 2) > NEAR) return;
      this.build();
    }
    const dx = Math.max(x0 - viewer.x, 0, viewer.x - x1), dz = Math.max(z0 - viewer.z, 0, viewer.z - z1);
    this.fine.visible = dx * dx + dz * dz < FINE * FINE;
    const night = Math.round((1 - dayK) * 50) / 50;
    if (night === this.night) return;
    this.night = night;
    for (const m of this.lit) m.emissiveIntensity = night * 0.75;
    this.materials.glass.emissiveIntensity = night * 0.55;
    this.materials.gold.emissiveIntensity = 0.12 + night * 0.45;
    this.materials.words.emissiveIntensity = 0.1 + night * 0.5;
  }
}
