// The airliners in the sky (since v1.50): every flight to Paradise Island (or home) is really up
// there for everyone to see. It taxis from the gate to the runway, takes off, goes right round the
// town (a lap and a half on the way out, nearly two coming home), and heads out over the sea, once
// round the island, and in to land. It's on the map too.
//
// Where it is only depends on how long ago it left (flightPath, at), so everybody sees it in the
// same place, and the server only has to say it's gone. (The people aboard are in their cabin,
// somewhere else altogether: airlineui.js.)
import * as THREE from 'three';
import { FLIGHT, LIFTOFF, ROLL, TOUCH } from './shared/airline.js';
import { ISLE } from './shared/blocks.js';
import { PLANE } from './shared/isle.js';

const TOWN_R = 150, TOWN_Y = 78, ISLE_R = 125, ISLE_Y = 65; // (over the town's roofs)
const HEAR = 280, SEE = 800;

// The runway a terminal's flights use: [near end, far end] (the near end's the one they line up at).
function runwayOf(p, main, airport) {
  const from = gateOf(p, 48), r = airport?.runway;
  const ends = !main ? [[ISLE.cx - 72, p.rect[3] + 9.5], [ISLE.cx + 72, p.rect[3] + 9.5]]
    : r ? [[r[0], r[1]], [r[2], r[3]]] : [from, [from[0] + p.along[0] * 120, from[1] + p.along[1] * 120]];
  const far = e => Math.hypot(e[0] - from[0], e[1] - from[1]);
  return far(ends[0]) <= far(ends[1]) ? ends : [ends[1], ends[0]];
}

const gateOf = (p, on = 0) => [p.origin[0] + p.along[0] * (PLANE[0] + on) + p.away[0] * PLANE[1], p.origin[1] + p.along[1] * (PLANE[0] + on) + p.away[1] * PLANE[1]];

// The way a flight goes: [seconds, x, y, z], smoothly from each to the next.
export function flightPath(from, to, outbound, airport) {
  const path = [], add = (t, x, y, z) => path.push([t, x, y, z]);
  // Out from the gate, and lined up on the runway.
  const [near, far] = runwayOf(from, outbound, airport), len = Math.hypot(far[0] - near[0], far[1] - near[1]) || 1;
  const dx = (far[0] - near[0]) / len, dz = (far[1] - near[1]) / len, gate = gateOf(from), out = gateOf(from, 48);
  if (Math.hypot(out[0] - near[0], out[1] - near[1]) < 260) {
    add(0, gate[0], 0, gate[1]);
    add(3.4, out[0], 0, out[1]);
    add(ROLL - 2, near[0] - dx * 22, 0, near[1] - dz * 22);
  } else add(0, near[0] - dx * 4, 0, near[1] - dz * 4);
  add(ROLL, near[0], 0, near[1]);
  add(LIFTOFF, far[0], 1, far[1]);
  add(LIFTOFF + 3, far[0] + dx * 130, 32, far[1] + dz * 130);
  // Round the town, and round the island: eighths of a circle, from an angle (0 is east, a quarter
  // on is south), that many eighths.
  const lap = (cx, cz, r, y, first, count, t0, t1) => {
    for (let i = 0; i <= count; i++) {
      const a = (first + i) * Math.PI / 4;
      add(t0 + (t1 - t0) * i / count, cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
    }
  };
  if (outbound) {
    lap(0, 0, TOWN_R, TOWN_Y, 2, 12, 22, 52); // (from the south, round to the north again)
    add(59, 560, 90, -110);
    lap(ISLE.cx, ISLE.cz, ISLE_R, ISLE_Y, 6, 8, 68, 82);
  } else {
    add(23, 780, 90, 120);
    lap(0, 0, TOWN_R, TOWN_Y, 2, 14, 36, 71);
  }
  // Down onto the runway at the other end, the same way as they take off from it.
  const [a, b] = runwayOf(to, !outbound, airport), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ex = (b[0] - a[0]) / l, ez = (b[1] - a[1]) / l;
  const [mx, mz] = outbound ? [ISLE.cx, ISLE.cz] : [0, 0], side = Math.sign((mx - a[0]) * -ez + (mz - a[1]) * ex) || 1;
  const [back, base, wide] = outbound ? [75, 95, 75] : [130, 190, 90];
  add(outbound ? 86.5 : 84, a[0] - ex * base - ez * side * wide, outbound ? 44 : 50, a[1] - ez * base + ex * side * wide);
  add(outbound ? 91 : 90, a[0] - ex * back, outbound ? 20 : 26, a[1] - ez * back);
  add(TOUCH, a[0] + ex * 10, 0, a[1] + ez * 10);
  add(TOUCH + 2, a[0] + ex * l * 0.55, 0, a[1] + ez * l * 0.55);
  add(FLIGHT, a[0] + ex * l * 0.85, 0, a[1] + ez * l * 0.85);
  return path;
}

// Where it is t seconds in: out = [x, y, z] (a curve through the points, at a steady pace).
export function at(path, t, out) {
  const n = path.length - 1;
  let i = 0;
  while (i < n - 1 && t > path[i + 1][0]) i++;
  const p = path[i], q = path[i + 1], before = path[Math.max(0, i - 1)], after = path[Math.min(n, i + 2)];
  const h = q[0] - p[0], k = Math.max(0, Math.min(1, (t - p[0]) / h)), k2 = k * k, k3 = k2 * k;
  for (let j = 1; j <= 3; j++) {
    const v0 = i ? (q[j] - before[j]) / (q[0] - before[0]) : 0, v1 = i < n - 1 ? (after[j] - p[j]) / (after[0] - p[0]) : 0;
    out[j - 1] = (2 * k3 - 3 * k2 + 1) * p[j] + (k3 - 2 * k2 + k) * h * v0 + (3 * k2 - 2 * k3) * q[j] + (k3 - k2) * h * v1;
  }
  out[1] = Math.max(0, out[1]);
  return out;
}

const turnOf = a => Math.atan2(Math.sin(a), Math.cos(a));
const A = [0, 0, 0], C = [0, 0, 0], D = [0, 0, 0]; // (used over and over)

export class Airliners {
  constructor({ scene, sounds }) {
    Object.assign(this, { scene, sounds });
    this.flights = new Map();
    this.marks = []; // (for the map)
    this.humT = 0;
    // (Not lost in the haze as soon as other things: you can see it from right across town.)
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide });
    this.material.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('fogColor, fogFactor', 'fogColor, fogFactor * 0.45'));
    };
    // Red and green on its wings and white on its tail, blinking, so you can find it at night.
    this.lights = new THREE.BufferGeometry();
    this.lights.setAttribute('position', new THREE.Float32BufferAttribute([-5.5, 2.9, 15.5, -5.5, 2.9, -15.5, -21, 12, 0], 3));
    this.lights.setAttribute('color', new THREE.Float32BufferAttribute([0.2, 1, 0.3, 1, 0.15, 0.1, 1, 1, 1], 3));
    this.lightMaterial = new THREE.PointsMaterial({ size: 6, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true });
  }

  // parked: the airliners standing at the two gates (theirs is the model these are drawn with).
  setPlaces(places, parked, airport) {
    for (const f of this.flights.values()) this.scene.remove(f.mesh);
    this.flights.clear();
    this.marks.length = 0;
    this.places = places;
    this.parked = parked;
    this.airport = airport;
  }

  // One's just left (or it was on its way when we got here).
  add({ id, to, since }) {
    if (!this.places || this.flights.has(id)) return;
    const outbound = to === 'isle', [main, isle] = this.places, mesh = new THREE.Mesh(this.parked[outbound ? 0 : 1].geometry, this.material);
    mesh.rotation.order = 'YZX';
    mesh.frustumCulled = false; // (so farcull.js leaves it be)
    const lights = new THREE.Points(this.lights, this.lightMaterial);
    lights.frustumCulled = false;
    mesh.add(lights);
    this.scene.add(mesh);
    this.flights.set(id, {
      id, outbound, mesh, start: performance.now() / 1000 - since, yaw: null, mark: { x: 0, z: 0, icon: '✈️', near: true },
      path: flightPath(outbound ? main : isle, outbound ? isle : main, outbound, this.airport),
    });
  }

  // Every frame. eye: the camera; aboard: the id of the flight we're on, if we are.
  update(dt, eye, aboard) {
    if (!this.flights.size) return;
    const now = performance.now() / 1000;
    let loud = 0, gone = 0;
    this.marks.length = 0;
    this.lightMaterial.opacity = now % 1 < 0.6 ? 1 : 0.1;
    for (const f of this.flights.values()) {
      const t = now - f.start, m = f.mesh;
      if (t >= FLIGHT) {
        this.scene.remove(m);
        this.flights.delete(f.id);
        continue;
      }
      if (t < 55) gone |= f.outbound ? 1 : 2;
      at(f.path, t, A);
      at(f.path, t - 0.25, C);
      at(f.path, t + 0.25, D);
      const vx = D[0] - C[0], vy = D[1] - C[1], vz = D[2] - C[2], flat = Math.hypot(vx, vz);
      // Nose the way it's going (up a little in a climb), leaning into its turns.
      const yaw = flat > 0.05 ? Math.atan2(-vz, vx) : f.yaw ?? m.rotation.y, turn = f.yaw === null || dt <= 0 ? 0 : turnOf(yaw - f.yaw) / dt;
      f.yaw = yaw;
      m.position.set(A[0], A[1], A[2]);
      m.rotation.y = yaw;
      m.rotation.z = Math.max(-0.25, Math.min(0.4, Math.atan2(vy, Math.max(flat, 1))));
      const lean = A[1] > 4 ? Math.max(-0.55, Math.min(0.55, -turn * 1.6)) : 0;
      m.rotation.x += (lean - m.rotation.x) * Math.min(1, dt * 2);
      const d = Math.hypot(A[0] - eye.x, A[1] - eye.y, A[2] - eye.z);
      m.visible = aboard === undefined && d < SEE;
      loud = Math.max(loud, (1 - d / HEAR) * (t > ROLL && t < LIFTOFF + 4 ? 1.6 : 1));
      f.mark.x = A[0];
      f.mark.z = A[2];
      if (f.id !== aboard) this.marks.push(f.mark);
    }
    // (The next one pulls in at the gate a while after.)
    this.parked.forEach((p, i) => (p.visible = !(gone & (1 << i))));
    if ((this.humT -= dt) <= 0 && aboard === undefined && loud > 0) {
      this.humT = 0.35;
      this.sounds.noiseHit(190, 0.6, loud * 0.4, 'lowpass');
    }
  }

  // Where the flight we're on is (for our own map): something with x and z, and which way (0 is
  // north, clockwise). Or null.
  where(id) {
    const f = this.flights.get(id);
    return f ? { at: f.mark, angle: Math.PI / 2 - (f.yaw ?? 0) } : null;
  }
}
