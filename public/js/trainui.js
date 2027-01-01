// The Loop Express, as you see it and ride it (see shared/train.js): two tracks under the
// Outer Loop (a subway since v1.4: in tunnels, drawn here), four trains on each, running to the
// timetable. At each station a train slows in,
// stops, slides its doors open (on the platform side), waits, shuts them and pulls away. No
// tickets: walk in through the open doors, and walk out at whichever station you like.
//
// The cars are solid while they're stopped (walk in and out through the doorways). Once you're
// aboard you ride along with your car: you walk about inside it as if it were standing still
// (the game works out your steps in the car's own space, then puts you where the car is now).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  TRACKS, lineRange, TRACK_Y, FLOOR_Y, trainsOn, CARS, CAR_LENGTH, CAR_WIDTH, CAR_HEIGHT, DOOR_AT, DOOR_WIDTH, PLATFORM_Y,
  carBack, trackPoint, timetables, trainAt, nextTrain, TUBE, stationSpans, layout,
} from './shared/train.js';
import { SubwayFun } from './subwayfun.js';

const SEG = 2; // (track pieces, blocks long)
const TUBE_SEG = 3; // (tunnel pieces)
const L = CAR_LENGTH, W = CAR_WIDTH, T = 0.1; // (a car's length, width, and its walls' thickness)
const ROOF = FLOOR_Y + CAR_HEIGHT; // (the underside of the roof, above TRACK_Y)
const RECTS = new WeakMap(); // (each subway station's land)
const SEE = 260; // (trains farther away than this aren't drawn)
const NO_WORLD = { cellBoxes() {}, get: () => 0, isSolid: () => false, deepWater: () => false }; // (no water in a car: down in the subway you're below the water line) // (inside a moving car: just the car)

// The benches along each side of a car (x0, x1 across; z0, z1 along), in its own space.
const BENCHES = [-1, 1].flatMap(sx => [[-1, 1], [L / 2 - 0.85, L / 2 - T], [-L / 2 + T, -L / 2 + 0.85]].map(([z0, z1]) => ({ sx, x0: sx > 0 ? W / 2 - 0.75 : -W / 2 + T, x1: sx > 0 ? W / 2 - T : -W / 2 + 0.75, z0, z1 })));
const SEAT_TOP = TRACK_Y + FLOOR_Y + 0.45;

// A car's solid parts, in its own space (x across, z along: -z is the way it goes; y up from
// the ground): the floor, the roof, the ends, the sides round the doorways, the benches, and the
// doors themselves (shut: `open` is which side's doors are open, -1 or 1, or 0 for none).
function carBoxes(open) {
  const y0 = TRACK_Y + FLOOR_Y, y1 = TRACK_Y + ROOF, out = [];
  out.push([-W / 2, TRACK_Y + 0.15, -L / 2, W / 2, y0, L / 2]);
  out.push([-W / 2, y1, -L / 2, W / 2, y1 + 0.2, L / 2]);
  out.push([-W / 2, y0, L / 2 - T, W / 2, y1, L / 2], [-W / 2, y0, -L / 2, W / 2, y1, -L / 2 + T]);
  for (const sx of [-1, 1]) {
    const x0 = sx > 0 ? W / 2 - T : -W / 2, x1 = sx > 0 ? W / 2 : -W / 2 + T;
    // (The wall in pieces, between the doorways; and the doors, unless they're open.)
    const cuts = [-L / 2, ...DOOR_AT.flatMap(d => [d - DOOR_WIDTH / 2, d + DOOR_WIDTH / 2]), L / 2];
    for (let i = 0; i < cuts.length; i += 2) out.push([x0, y0, cuts[i], x1, y1, cuts[i + 1]]);
    if (open !== sx) for (const d of DOOR_AT) out.push([x0, y0, d - DOOR_WIDTH / 2, x1, y1, d + DOOR_WIDTH / 2]);
  }
  // Benches along the sides: in the middle, and at the ends.
  for (const b of BENCHES) out.push([b.x0, y0, b.z0, b.x1, SEAT_TOP, b.z1]);
  return out;
}
const BOXES = { [-1]: carBoxes(-1), 0: carBoxes(0), 1: carBoxes(1) };

// From a car's own space to the world, and back (cx, cz: the car's middle; yaw: its heading).
const toWorld = (lx, lz, cx, cz, yaw) => [cx + lx * Math.cos(yaw) + lz * Math.sin(yaw), cz - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
const toLocal = (wx, wz, cx, cz, yaw) => {
  const dx = wx - cx, dz = wz - cz;
  return [dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw)];
};
// A box in a car's space, as a box in the world (exact when the car's square to the world, as it
// always is at a station).
function worldBox(b, cx, cz, yaw) {
  const [ax, az] = toWorld(b[0], b[2], cx, cz, yaw), [bx, bz] = toWorld(b[3], b[5], cx, cz, yaw);
  return [Math.min(ax, bx), b[1], Math.min(az, bz), Math.max(ax, bx), b[4], Math.max(az, bz)];
}

// Where a ray (from o, along d) goes in and out of a box in a car's space: [in, out], or null.
function rayCarBox(car, o, d, b) {
  const [ox, oz] = toLocal(o.x, o.z, car.x, car.z, car.yaw), [dx, dz] = toLocal(d.x, d.z, 0, 0, car.yaw);
  let t0 = -Infinity, t1 = Infinity;
  for (const [p, v, lo, hi] of [[ox, dx, b[0], b[3]], [o.y, d.y, b[1], b[4]], [oz, dz, b[2], b[5]]]) {
    if (Math.abs(v) < 1e-9) {
      if (p < lo || p > hi) return null;
      continue;
    }
    const a = (lo - p) / v, c = (hi - p) / v;
    t0 = Math.max(t0, Math.min(a, c));
    t1 = Math.min(t1, Math.max(a, c));
  }
  return t0 <= t1 ? [t0, t1] : null;
}
const SHELL = [-W / 2, TRACK_Y + 0.15, -L / 2, W / 2, TRACK_Y + ROOF + 0.2, L / 2]; // (a whole car, outside to outside)

export class LoopExpress {
  constructor({ scene, sounds, hud }) {
    Object.assign(this, { scene, sounds, hud });
    this.stations = [];
    this.tables = timetables([]);
    this.aboard = null; // { track, k, c, prev: [x, z, yaw] } while we're in a car
    this.cars = []; // every car, with where it is now: { track, k, c, x, z, yaw, v, doors, side, open }
    this.t = null;
    this.buildTracks();
    this.buildTubes();
    this.buildScreenDoors();
    for (let ti = 0; ti < TRACKS.length; ti++) for (let k = 0; k < trainsOn(TRACKS[ti]); k++) for (let c = 0; c < CARS; c++) this.cars.push({ track: ti, k, c });
    this.draw = carMeshes(scene, this.cars.length);
    // (The stations' decorations, the snack stands, the cars' screens and riders: subwayfun.js.)
    this.fun = new SubwayFun(scene);
    this.fun.makeScreens(this.cars.length);
    this.clock = 0;
  }

  setStations(stations) {
    this.stations = Array.isArray(stations) ? stations : [];
    this.tables = timetables(this.stations);
    this.t = null;
    // (The City Line's tracks only once it has its stations, and only as far as its trains go.)
    TRACKS.forEach((track, ti) => {
      if (!track.shuttle) return;
      const range = this.tables[ti].legs.length > 0 && lineRange(this.stations, ti);
      if (range) this.layTrack(ti, ...range);
      this.trackShown[ti] = !!range;
    });
    this.layTubes();
    this.layScreenDoors();
    this.fun.setStations(this.stations);
    this.below = undefined; // (update redoes which bits show)
  }

  // Screen doors (since v1.5, like the subways in Korea): a glass wall all along each side of a
  // platform, so nobody can walk (or fall) onto the tracks, with sliding glass doors right where
  // the train's doors stop. They open with the train's. Two instanced meshes for every station
  // (glass, and the frames), drawn only when you're underground.
  buildScreenDoors() {
    const n = 1600, box = new THREE.BoxGeometry(1, 1, 1);
    this.sdGlass = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: 0xbfe6f5, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.3, depthWrite: false }), n);
    this.sdFrame = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.4 }), n);
    for (const mesh of [this.sdGlass, this.sdFrame]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.scene.add(mesh);
    }
    this.sides = []; // a platform side: { st, ti, x, z, gaps: [{ lo, hi, glass, frame, open }], walls, shut }
  }

  layScreenDoors() {
    const m = new THREE.Matrix4(), c = new THREE.Color(), [silver, dark, yellow] = [0x9aa3ad, 0x2b2f35, 0xffc928];
    const FLOOR = PLATFORM_Y + 1, TOP = TUBE.y1, DOOR = FLOOR + 2.3, HEAD = DOOR + 0.4, TH = 0.08;
    let g = 0, f = 0;
    this.sides = [];
    const put = (mesh, i, color, a0, a1, y0, y1, cm, ax) => {
      const [la, lc] = [a1 - a0, TH], [ma, mc] = [(a0 + a1) / 2, cm];
      m.makeScale(ax ? la : lc, y1 - y0, ax ? lc : la).setPosition(ax ? ma : mc, (y0 + y1) / 2, ax ? mc : ma);
      if (i >= mesh.instanceMatrix.count) return i;
      mesh.setMatrixAt(i, m);
      if (color !== null) mesh.setColorAt(i, c.set(color));
      return i + 1;
    };
    for (const st of this.stations) {
      if (!st.under) continue;
      const { room, cell } = layout(st), ax = !!st.ax, lo = room[0], hi = room[1] + 1;
      TRACKS.forEach((track, ti) => {
        const leg = this.tables[ti].legs.find(l => l.station === st.id);
        if (!leg) return;
        // (Which side of the island this track's on: the wall goes just inside the platform's edge.)
        const p = trackPoint(leg.s0, track), across = ax ? p.z : p.x;
        const cm = across < st.across ? st.across + 0.1 : st.across + 2.9;
        const doors = [];
        for (let k = 0; k < CARS; k++)
          for (const dz of DOOR_AT) {
            const q = trackPoint(leg.s0 - carBack(k) + dz, track), a = ax ? q.x : q.z;
            if (a - DOOR_WIDTH / 2 > lo && a + DOOR_WIDTH / 2 < hi) doors.push(a);
          }
        doors.sort((a, b) => a - b);
        const side = { st, ti, gaps: [], walls: [], shut: true, open: -1 };
        // The fixed glass between the doors, a frame round each door, a band over them all, and
        // glass on up to the ceiling.
        let from = lo;
        const wallBox = (a0, a1, y1) => {
          const [x0, z0] = ax ? [a0, cm - 0.1] : [cm - 0.1, a0], [x1, z1] = ax ? [a1, cm + 0.1] : [cm + 0.1, a1];
          return [x0, FLOOR, z0, x1, y1, z1];
        };
        for (const a of [...doors, Infinity]) {
          const g0 = Math.min(a - DOOR_WIDTH / 2, hi), g1 = a + DOOR_WIDTH / 2;
          if (g0 > from) {
            g = put(this.sdGlass, g, null, from, g0, FLOOR, DOOR, cm, ax);
            side.walls.push(wallBox(from, g0, TOP));
          }
          if (a === Infinity) break;
          for (const e of [g0, g1]) f = put(this.sdFrame, f, silver, e - 0.06, e + 0.06, FLOOR, DOOR, cm, ax);
          side.walls.push(wallBox(g0, g1, TOP).map((v, i) => (i === 1 ? DOOR : v))); // (over the door)
          side.gaps.push({ a, glass: g, frame: f, box: wallBox(g0, g1, DOOR) });
          g += 2; // (the two doors: placed by moveScreenDoors)
          f += 2;
          from = g1;
        }
        f = put(this.sdFrame, f, dark, lo, hi, DOOR, HEAD, cm, ax);
        f = put(this.sdFrame, f, yellow, lo, hi, FLOOR, FLOOR + 0.06, cm, ax); // (a yellow line along the bottom)
        g = put(this.sdGlass, g, null, lo, hi, HEAD, TOP, cm, ax);
        Object.assign(side, { cm, ax, x: cell(st.a0 + 13, st.across)[0], z: cell(st.a0 + 13, st.across)[1] });
        this.sides.push(side);
      });
    }
    this.sdGlass.count = Math.min(g, this.sdGlass.instanceMatrix.count);
    this.sdFrame.count = Math.min(f, this.sdFrame.instanceMatrix.count);
    for (const side of this.sides) this.moveScreenDoors(side, 0);
    this.sdFrame.instanceColor && (this.sdFrame.instanceColor.needsUpdate = true);
  }

  // A side's doors, open (0 shut to 1 open): each slides away from the middle of its doorway.
  moveScreenDoors(side, open) {
    if (side.open === open) return;
    side.open = open;
    side.shut = open < 0.75;
    const m = this.m2 ??= new THREE.Matrix4(), c = this.c2 ??= new THREE.Color(0xd8463c);
    const FLOOR = PLATFORM_Y + 1, H = 2.3, half = DOOR_WIDTH / 2, { cm, ax } = side;
    for (const gap of side.gaps) {
      if (gap.glass + 1 >= this.sdGlass.instanceMatrix.count || gap.frame + 1 >= this.sdFrame.instanceMatrix.count) continue;
      [-1, 1].forEach((s, j) => {
        const mid = gap.a + s * (half / 2 + open * half * 0.95);
        m.makeScale(ax ? half : 0.06, H, ax ? 0.06 : half).setPosition(ax ? mid : cm, FLOOR + H / 2, ax ? cm : mid);
        this.sdGlass.setMatrixAt(gap.glass + j, m);
        // (A red edge where the two doors meet, so you can see where they are.)
        const edge = gap.a + s * (0.05 + open * half * 0.95);
        m.makeScale(ax ? 0.1 : 0.1, H, ax ? 0.1 : 0.1).setPosition(ax ? edge : cm, FLOOR + H / 2, ax ? cm : edge);
        this.sdFrame.setMatrixAt(gap.frame + j, m);
        this.sdFrame.setColorAt(gap.frame + j, c);
      });
    }
    this.sdGlass.instanceMatrix.needsUpdate = this.sdFrame.instanceMatrix.needsUpdate = true;
    if (this.sdFrame.instanceColor) this.sdFrame.instanceColor.needsUpdate = true;
  }

  // The tunnels (since v1.4): a long tube round each track (open at the ends of each piece, so
  // you see along it), grey walls with a light along the top. Not inside the stations (they're
  // dug out: see ground.js). One instanced mesh for them all.
  buildTubes() {
    const { half, y0, y1 } = TUBE, h = y1 - y0;
    const wall = 0x4a4d52, top = 0x5c6066, floor = 0x2c2e31, lamp = 0xffe9b0;
    const part = (geo, color) => {
      const c = new THREE.Color(color), n = geo.attributes.position.count, cols = [];
      for (let i = 0; i < n; i++) cols.push(c.r, c.g, c.b);
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.deleteAttribute('uv');
      return geo;
    };
    const geo = mergeGeometries([
      part(new THREE.PlaneGeometry(half * 2, 1).rotateX(-Math.PI / 2).translate(0, y0 + 0.01, 0), floor),
      part(new THREE.PlaneGeometry(half * 2, 1).rotateX(Math.PI / 2).translate(0, y1, 0), top),
      part(new THREE.PlaneGeometry(1, h).rotateY(Math.PI / 2).translate(-half, y0 + h / 2, 0), wall),
      part(new THREE.PlaneGeometry(1, h).rotateY(-Math.PI / 2).translate(half, y0 + h / 2, 0), wall),
      part(new THREE.PlaneGeometry(0.35, 0.25).rotateX(Math.PI / 2).translate(0, y1 - 0.02, 0), lamp),
    ]);
    const n = TRACKS.reduce((t, track) => t + Math.ceil(track.length / TUBE_SEG) + 64, 0);
    this.tube = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }), n);
    this.tube.count = 0;
    this.tube.frustumCulled = false;
    this.tube.visible = false;
    this.scene.add(this.tube);
  }

  layTubes() {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), scale = new THREE.Vector3(1, 1, 1);
    let i = 0;
    TRACKS.forEach((track, ti) => {
      if (!this.trackShown[ti]) return;
      const range = track.shuttle ? lineRange(this.stations, ti) : [0, track.length];
      if (!range) return;
      // (The bits between the stations.)
      const gaps = [];
      let from = range[0];
      for (const [lo, hi] of stationSpans(this.stations, ti)) {
        if (lo > from) gaps.push([from, Math.min(lo, range[1])]);
        from = Math.max(from, hi);
      }
      if (from < range[1]) gaps.push([from, range[1]]);
      for (const [a, b] of gaps)
        for (let s = a; s < b - 0.01 && i < this.tube.instanceMatrix.count; s += TUBE_SEG) {
          const len = Math.min(TUBE_SEG, b - s), p = trackPoint(s + len / 2, track);
          q.setFromAxisAngle(up, p.yaw);
          scale.z = len + 0.04;
          m.compose(at.set(p.x, 0, p.z), q, scale);
          this.tube.setMatrixAt(i++, m);
        }
    });
    this.tube.count = i;
    this.tube.instanceMatrix.needsUpdate = true;
  }

  // The tracks: a concrete beam with two rails on top, in short straight pieces (one instanced
  // mesh each).
  buildTracks() {
    const beamMat = new THREE.MeshStandardMaterial({ color: 0xcfd2d6, roughness: 0.8 }), railMat = new THREE.MeshStandardMaterial({ color: 0x5d6168, metalness: 0.6, roughness: 0.4 });
    this.trackMeshes = [];
    this.trackShown = TRACKS.map(track => !track.shuttle);
    for (const track of TRACKS) {
      const n = Math.ceil(track.length / SEG);
      const beam = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.6, SEG + 0.05), beamMat, n);
      const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.12, SEG + 0.05).translate(0, 0.36, 0), railMat, n);
      this.trackMeshes.push([beam, rails]);
      this.layTrack(this.trackMeshes.length - 1, 0, track.length);
      for (const mesh of [beam, rails]) {
        mesh.visible = false; // (update shows them when you're underground)
        mesh.frustumCulled = false;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
      }
    }
  }

  // Track pieces along a track, from `from` to `to` (the last piece ends right at `to`).
  layTrack(ti, from, to) {
    const track = TRACKS[ti], [beam, rails] = this.trackMeshes[ti], n = Math.min(beam.instanceMatrix.count, Math.ceil((to - from) / SEG));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const p = trackPoint(track.shuttle ? Math.min(from + i * SEG + SEG / 2, to - SEG / 2) : i * SEG + SEG / 2, track);
      q.setFromAxisAngle(up, p.yaw);
      m.compose(new THREE.Vector3(p.x, TRACK_Y - 0.3, p.z), q, one);
      beam.setMatrixAt(i, m);
      rails.setMatrixAt(i, m);
    }
    for (const mesh of [beam, rails]) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // Where every car is at game time t (once per frame), and which side its doors are open on.
  place(t) {
    if (this.t === t) return;
    this.t = t;
    const trains = (this.trains ??= TRACKS.map(track => Array(trainsOn(track))));
    TRACKS.forEach((track, ti) => {
      for (let k = 0; k < trains[ti].length; k++) trains[ti][k] = trainAt(this.tables[ti], k, t);
    });
    for (const car of this.cars) {
      const tr = trains[car.track][car.k], track = TRACKS[car.track];
      if (track.shuttle && !this.tables[car.track].legs.length) {
        // (No City Line here: its trains are kept far away, out of sight.)
        Object.assign(car, { x: 1e5, z: 1e5, yaw: 0, v: 1, doors: 0, station: null, train: tr, side: 0, open: 0 });
        continue;
      }
      const p = trackPoint(tr.s - carBack(car.c), track);
      Object.assign(car, { x: p.x, z: p.z, yaw: p.yaw, v: tr.v, doors: tr.doors, station: tr.station, train: tr });
      // (Its doors open on the platform's side.)
      const st = tr.station !== null && this.stations.find(o => o.id === tr.station);
      car.side = st ? Math.sign((st.x - p.x) * Math.cos(p.yaw) - (st.z - p.z) * Math.sin(p.yaw)) || 1 : 0;
      car.open = car.side && tr.doors > 0.75 ? car.side : 0;
    }
  }

  // Every frame (drawing): the cars where they are, their doors sliding, and the chimes and
  // horns of trains near you.
  update(dt, t, viewer) {
    this.place(t);
    // (The tracks and tunnels are under the ground: only drawn when you're down there too.)
    const below = viewer.y < 0.5 || !!this.aboard;
    if (below !== this.below) {
      this.below = below;
      this.tube.visible = this.sdGlass.visible = this.sdFrame.visible = below;
      this.fun.show(below);
      this.trackMeshes.forEach((meshes, ti) => meshes.forEach(mesh => (mesh.visible = below && this.trackShown[ti])));
    }
    // (The screen doors of the platforms near you open and shut with their trains.)
    if (below)
      for (const side of this.sides) {
        if (Math.abs(side.x - viewer.x) > 40 || Math.abs(side.z - viewer.z) > 40) continue;
        let open = 0;
        for (const tr of this.trains[side.ti]) if (tr.station === side.st.id) open = tr.doors;
        this.moveScreenDoors(side, open);
      }
    // (All the cars are drawn together: one batch of bodies, one of windows, of doors, of noses.)
    const { body, glass, lamp, doors, noses } = this.draw, m = this.m ??= new THREE.Matrix4(), d = this.d ??= new THREE.Matrix4();
    const q = this.q ??= new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(0, 0, 0);
    let nose = 0;
    this.cars.forEach((car, i) => {
      const near = Math.hypot(car.x - viewer.x, car.z - viewer.z), show = near < SEE;
      q.setFromAxisAngle(up, car.yaw);
      m.compose(new THREE.Vector3(car.x, TRACK_Y, car.z), q, show ? one : none);
      for (const mesh of [body, glass, lamp, this.fun.screens]) mesh.setMatrixAt(i, m);
      // The doors slide along the outside of the car (toward its nearer end), on the open side.
      let j = 0;
      for (const side of [-1, 1])
        for (const z of DOOR_AT) {
          const open = car.side === side ? car.doors : 0;
          d.makeTranslation(side * (W / 2 + 0.04), FLOOR_Y + 1.08, z + Math.sign(z) * open * DOOR_WIDTH * 0.95);
          doors.setMatrixAt(i * 4 + j++, d.premultiply(m));
        }
      // A nose at each end of the train.
      for (const [end, on] of [[-1, car.c === 0], [1, car.c === CARS - 1]]) {
        if (!on) continue;
        d.makeRotationY(end > 0 ? Math.PI : 0).setPosition(0, 0, end * (L / 2));
        noses.setMatrixAt(nose++, d.premultiply(m));
      }
    });
    for (const mesh of [body, glass, lamp, doors, noses, this.fun.screens]) mesh.instanceMatrix.needsUpdate = true;
    this.clock += dt;
    if (below) this.fun.update(dt, this.clock, viewer, this, t);
    for (const car of this.cars) {
      const near = Math.hypot(car.x - viewer.x, car.z - viewer.z);
      // (Sounds: the middle car of a train near you.)
      if (car.c !== 1 || near > 70) continue;
      const vol = Math.max(0, 1 - near / 70);
      if (car.doors > 0 && car.lastDoors === 0) {
        this.sounds.tone(660, 660, 0.25, 0.12 * vol, 'sine');
        this.sounds.tone(523, 523, 0.35, 0.12 * vol, 'sine', 0.25); // (ding-dong: doors opening)
      }
      if (car.lastDoors > 0 && car.doors === 0) this.sounds.tone(880, 880, 0.12, 0.08 * vol, 'square'); // (beep: doors shut)
      if (car.lastV === 0 && car.v > 0) this.sounds.horn(0.5 * vol, 1.2, 'air');
      car.lastDoors = car.doors;
      car.lastV = car.v;
    }
  }

  // ---------- Walking on and off, and riding ----------

  get riding() {
    return !!this.aboard;
  }

  get sitting() {
    return !!this.aboard?.seat;
  }

  // The bench you're looking at (on your train, within reach): where you'd sit on it.
  pickSeat(o, d, reach = 3.5) {
    if (!this.aboard || this.aboard.seat) return null;
    const car = this.carOf(this.aboard);
    let best = null;
    for (const b of BENCHES) {
      const r = rayCarBox(car, o, d, [b.x0, SEAT_TOP - 0.45, b.z0, b.x1, SEAT_TOP, b.z1]);
      if (!r || r[0] < 0 || r[0] > reach || (best && r[0] > best.t)) continue;
      const [, hz] = toLocal(o.x + d.x * r[0], o.z + d.z * r[0], car.x, car.z, car.yaw);
      const half = Math.min(0.3, (b.z1 - b.z0) / 2);
      best = { t: r[0], lx: b.sx * (W / 2 - 0.42), lz: Math.max(b.z0 + half, Math.min(b.z1 - half, hz)) };
    }
    return best;
  }

  // Sit down on a bench (facing across the car).
  sit(seat, player) {
    const car = this.carOf(this.aboard);
    this.aboard.seat = seat;
    this.aboard.prev = [car.x, car.z, car.yaw];
    player.vel.set(0, 0, 0);
    player.flying = false;
    player.yaw = car.yaw + (seat.lx > 0 ? Math.PI / 2 : -Math.PI / 2);
    player.pitch = Math.max(player.pitch, -0.3);
    this.sounds.tone(300, 260, 0.12, 0.08, 'sine');
    this.hud.toast('💺 Move to get up');
  }

  // How far you can reach along a ray before a train's wall is in the way (on board: to the
  // inside of your car; outside: to the outside of a car). Nothing past it can be touched.
  wallDistance(o, d) {
    let best = Infinity;
    for (const car of this.cars) {
      if (car.x === undefined || Math.abs(car.x - o.x) > 15 || Math.abs(car.z - o.z) > 15) continue;
      const r = rayCarBox(car, o, d, SHELL);
      if (!r || r[1] < 0) continue;
      best = Math.min(best, r[0] < 0 ? r[1] : r[0]);
    }
    return best;
  }

  carOf(a) {
    return this.cars.find(c => c.track === a.track && c.k === a.k && c.c === a.c);
  }

  // Is the player (feet at p) inside this car?
  inside(car, p) {
    const [lx, lz] = toLocal(p.x, p.z, car.x, car.z, car.yaw), y = p.y - TRACK_Y;
    return Math.abs(lx) < W / 2 - 0.05 && Math.abs(lz) < L / 2 - 0.05 && y > FLOOR_Y - 0.4 && y < FLOOR_Y + 1.6;
  }

  // Before the player moves, every frame. Gets you aboard when you walk into a car (or off when
  // you walk out), and while your car's moving, moves you with it (and does your walking about
  // in it): returns true then, so the game doesn't move you itself.
  step(dt, t, player, keys) {
    this.place(t);
    const p = player.pos;
    if (this.aboard?.seat) {
      // Sitting on a bench: carried along on it (turning with the car), till you move.
      const car = this.carOf(this.aboard), seat = this.aboard.seat;
      const stick = player.stick && (player.stick.x || player.stick.y);
      if (!stick && !['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].some(k => keys.has(k))) {
        const [wx, wz] = toWorld(seat.lx, seat.lz, car.x, car.z, car.yaw);
        player.pos.set(wx, SEAT_TOP - 0.72, wz);
        player.vel.set(0, 0, 0);
        player.yaw += car.yaw - this.aboard.prev[2];
        this.aboard.prev = [car.x, car.z, car.yaw];
        return true;
      }
      // Up you get, into the aisle.
      const [wx, wz] = toWorld(0, seat.lz, car.x, car.z, car.yaw);
      player.pos.set(wx, TRACK_Y + FLOOR_Y + 0.01, wz);
      this.aboard.seat = null;
      this.aboard.prev = [car.x, car.z, car.yaw];
    }
    if (this.aboard) {
      const car = this.carOf(this.aboard);
      // (Where we are in the car: from where the car was a moment ago.)
      const [px, pz, pyaw] = this.aboard.prev;
      const [lx, lz] = toLocal(p.x, p.z, px, pz, pyaw), ly = p.y - TRACK_Y;
      const off = Math.abs(lx) > W / 2 + 0.6 || Math.abs(lz) > L / 2 + 0.6 || ly < FLOOR_Y - 1.5 || ly > ROOF + 1;
      // (Carried along with the car, exactly: even the last little roll as it stops.)
      if (!off && car.v === 0) {
        const [wx, wz] = toWorld(lx, lz, car.x, car.z, car.yaw);
        p.set(wx, p.y, wz);
      }
      if (off || (car.v === 0 && !this.inside(car, p))) {
        // Walked out onto the platform (or got somewhere else, like a respawn).
        this.aboard = null;
      } else if (car.v > 0) {
        // Riding: walk about the car as if it were still, then go where it's got to.
        const [vx, vz] = toLocal(player.vel.x, player.vel.z, 0, 0, pyaw);
        const world = player.world, extra = player.extraBoxes, open = car.open;
        player.world = NO_WORLD;
        player.extraBoxes = () => BOXES[open];
        player.pos.set(lx, p.y, lz);
        player.vel.set(vx, player.vel.y, vz);
        player.yaw -= pyaw;
        try {
          player.update(dt, keys);
        } finally {
          // (Back into the world, whatever happened: never left at the car's own spot, which is
          // out by the town square.)
          player.world = world;
          player.extraBoxes = extra;
          player.yaw += car.yaw;
          const [wx, wz] = toWorld(player.pos.x, player.pos.z, car.x, car.z, car.yaw), [wvx, wvz] = toWorld(player.vel.x, player.vel.z, 0, 0, car.yaw);
          player.pos.set(wx, player.pos.y, wz);
          player.vel.set(wvx, player.vel.y, wvz);
        }
        this.aboard.prev = [car.x, car.z, car.yaw];
        return true;
      } else this.aboard.prev = [car.x, car.z, car.yaw];
    }
    if (!this.aboard) {
      // Walked in through a stopped train's doors? Aboard!
      for (const car of this.cars) {
        if (car.v > 0 || Math.abs(car.x - p.x) > 8 || Math.abs(car.z - p.z) > 8 || !this.inside(car, p)) continue;
        this.aboard = { track: car.track, k: car.k, c: car.c, prev: [car.x, car.z, car.yaw] };
        this.hud.toast(`🚆 Next stop: ${this.nextStop(car)?.icon || ''} ${this.nextStop(car)?.name || ''}`);
        break;
      }
    }
    // Doors about to shut on someone in the doorway: in (or out) you go.
    for (const car of this.cars) {
      if (car.v > 0 || !car.side || car.doors >= 0.95 || Math.abs(car.x - p.x) > 8 || Math.abs(car.z - p.z) > 8) continue;
      const [lx, lz] = toLocal(p.x, p.z, car.x, car.z, car.yaw), y = p.y - TRACK_Y;
      if (y < FLOOR_Y - 0.4 || y > ROOF || !DOOR_AT.some(d => Math.abs(lz - d) < DOOR_WIDTH / 2 + 0.3) || Math.abs(lx) < W / 2 - 0.45 || Math.abs(lx) > W / 2 + 0.35) continue;
      const mine = this.aboard && this.carOf(this.aboard) === car, nx = Math.sign(lx) * (mine ? W / 2 - 0.45 : W / 2 + 0.36);
      const [wx, wz] = toWorld(nx, lz, car.x, car.z, car.yaw);
      p.set(wx, p.y, wz);
    }
    return false;
  }

  // The solid parts of the trains stopped near the player (walk in through their doors), for
  // the game's collisions.
  boxes(p) {
    const out = [];
    if (!p) return out;
    for (const car of this.cars) {
      if (car.v > 0 || car.x === undefined || Math.abs(car.x - p.x) > 10 || Math.abs(car.z - p.z) > 10) continue;
      for (const b of BOXES[car.open]) out.push(worldBox(b, car.x, car.z, car.yaw));
    }
    // (The platforms' screen doors: the glass walls, and the doorways while they're shut.)
    for (const side of this.sides) {
      if (Math.abs(side.x - p.x) > 24 || Math.abs(side.z - p.z) > 24 || p.y > 0) continue;
      out.push(...side.walls);
      for (const gap of side.gaps) if (side.shut) out.push(gap.box);
    }
    if (p.y < 0) this.fun.boxes(p, out); // (the snack stands)
    return out;
  }

  // The next station a car's train stops at (the one it's at, while its doors are still open).
  nextStop(car) {
    const table = this.tables[car.track];
    if (!table.legs.length) return null;
    if (car.station !== null) return this.stations.find(s => s.id === car.station); // (stopped at one)
    if (car.train.next !== undefined) return this.stations.find(st => st.id === car.train.next);
    const s = car.train.s, len = TRACKS[car.track].length;
    const leg = table.legs.map(l => ({ l, d: (((l.s0 - s) % len) + len) % len })).sort((a, b) => a.d - b.d)[0].l;
    return this.stations.find(st => st.id === leg.station);
  }

  // The station whose platform (or stairs, or ticket machine) is near (x, z).
  stationNear(x, z, r = 30) {
    let best = null, bd = r;
    for (const st of this.stations) {
      const d = Math.hypot(st.x - x, st.z - z);
      if (d < bd) [best, bd] = [st, d];
    }
    return best;
  }

  // When the next trains come to a station, each way: "🚆 25 · 🚆 70".
  times(st, t) {
    return this.tables.map(table => nextTrain(table, st.id, t)).filter(w => w !== null).map(w => `🚆 ${w < 1 ? '🚪' : `${Math.ceil(w)}s`}`).join(' · ');
  }

  // A hint for the bottom of the screen: on a platform, when the trains come; aboard, the next stop.
  hint(player, t, eye, dir) {
    if (this.aboard) {
      const car = this.carOf(this.aboard), next = this.nextStop(car);
      if (this.aboard.seat) return `💺 ${next?.icon || ''} ${next?.name || ''} · Move to get up`;
      if (eye && this.pickSeat(eye, dir)) return `💺 Right-click to sit · Next stop: ${next?.icon || ''} ${next?.name || ''}`;
      return car.v === 0 && car.doors > 0 ? `🚆 ${next?.icon || ''} ${next?.name || ''} · 🚪 Walk out to get off` : `🚆 Next stop: ${next?.icon || ''} ${next?.name || ''}`;
    }
    const p = player.pos;
    // (A subway station: anywhere in it, down the stairs, or at its entrance up in the street.)
    if (p.y > PLATFORM_Y + 0.5 && p.y < 3)
      for (const st of this.stations) {
        if (!st.under) continue;
        let r = RECTS.get(st);
        if (!r) RECTS.set(st, (r = layout(st).rect)); // (kept aside: the station's own record is the server's in single player)
        if (p.x > r[0] - 4 && p.x < r[2] + 5 && p.z > r[1] - 4 && p.z < r[3] + 5) return `🚇 ${st.icon} ${st.name} · ${this.times(st, t)}`;
      }
    if (p.y < PLATFORM_Y + 0.5 || p.y > PLATFORM_Y + 3) return '';
    const st = this.stationNear(p.x, p.z, 16);
    return st ? `🚉 ${st.icon} ${st.name} · ${this.times(st, t)}` : '';
  }
}

// ---------- The cars ----------

// Every car's meshes, drawn in batches (instanced: one draw for all the cars' bodies, one for
// their windows, and so on). A hollow car (so riders see out): white with a red stripe and a band
// of windows, a grey roof and floor, blue benches, an underframe with wheels, a light along the
// ceiling; red doors that slide; and a nose (with a headlight) at each end of a train.
function carMeshes(scene, n) {
  const colored = [], glassGeos = [], lampGeos = [];
  const add = (list, color, w, h, d, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    if (color !== null) {
      const c = new THREE.Color(color), k = g.attributes.position.count;
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(k * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    }
    list.push(g);
  };
  const [white, red, grey, dark, seat] = [0xf5f5f5, 0xe53935, 0x9aa0a6, 0x2b2f35, 0x1565c0];
  const y0 = FLOOR_Y, H = CAR_HEIGHT;
  add(colored, grey, W, 0.25, L, 0, y0 - 0.125, 0); // (the floor)
  add(colored, dark, W - 0.3, 0.3, L - 1, 0, 0.12, 0); // (the underframe)
  for (const z of [-L / 2 + 1.2, L / 2 - 1.2]) for (const x of [-0.75, 0.75]) add(colored, dark, 0.2, 0.5, 0.5, x, 0.15, z); // (wheels)
  add(colored, grey, W + 0.1, 0.2, L + 0.1, 0, y0 + H + 0.1, 0); // (the roof)
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - T / 2);
    const cuts = [-L / 2, ...DOOR_AT.flatMap(d => [d - DOOR_WIDTH / 2, d + DOOR_WIDTH / 2]), L / 2];
    for (let i = 0; i < cuts.length; i += 2) {
      const len = cuts[i + 1] - cuts[i], z = (cuts[i] + cuts[i + 1]) / 2;
      add(colored, white, T, 1.0, len, x, y0 + 0.5, z);
      add(colored, red, T + 0.02, 0.2, len, x, y0 + 1.1, z);
      add(glassGeos, null, T, 0.8, len, x, y0 + 1.6, z);
      add(colored, white, T, H - 2.0, len, x, y0 + 2.0 + (H - 2.0) / 2, z);
    }
    // Benches (blue cushions), as in carBoxes; and over each doorway, a band of white.
    for (const [z0, z1] of [[-1, 1], [L / 2 - 0.85, L / 2 - T], [-L / 2 + T, -L / 2 + 0.85]]) add(colored, seat, 0.65, 0.45, z1 - z0, sx * (W / 2 - 0.42), y0 + 0.225, (z0 + z1) / 2);
    for (const d of DOOR_AT) add(colored, white, T, H - 2.2, DOOR_WIDTH, x, y0 + 2.2 + (H - 2.2) / 2, d);
  }
  for (const sz of [-1, 1]) {
    add(colored, white, W, 1.2, T, 0, y0 + 0.6, sz * (L / 2 - T / 2));
    add(glassGeos, null, W, H - 1.2, T, 0, y0 + 1.2 + (H - 1.2) / 2, sz * (L / 2 - T / 2));
  }
  add(lampGeos, null, 0.3, 0.04, L - 1.5, 0, y0 + H - 0.03, 0); // (the light along the ceiling)
  // The nose (pointing out from the end of the car at z = 0, toward -z), with its headlight.
  const noseGeo = new THREE.CylinderGeometry(0.25, 1.3, 1.8, 4, 1).rotateX(-Math.PI / 2).rotateZ(Math.PI / 4).scale(1, 0.95, 1).translate(0, y0 + 0.9, -0.9);
  const nc = new THREE.Color(white);
  noseGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(noseGeo.attributes.position.count * 3).map((_, i) => [nc.r, nc.g, nc.b][i % 3]), 3));
  const headlight = [];
  add(headlight, 0xfff6c0, 1.1, 0.18, 0.05, 0, y0 + 0.5, -0.03);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide });
  // A door: red, with a window in its top half (a pale blue pane, framed in red).
  const doorParts = [], DH = 2.15, DW = DOOR_WIDTH;
  add(doorParts, red, 0.06, DH * 0.5, DW, 0, -DH * 0.25, 0);
  add(doorParts, red, 0.06, 0.12, DW, 0, DH / 2 - 0.06, 0);
  for (const z of [-1, 1]) add(doorParts, red, 0.06, DH * 0.5 - 0.12, 0.15, 0, DH / 4 - 0.06, z * (DW / 2 - 0.075));
  add(doorParts, 0x9cc7e6, 0.04, DH * 0.5 - 0.12, DW - 0.3, 0, DH / 4 - 0.06, 0);
  const doorGeo = mergeGeometries(doorParts);
  const make = (geo, material, count, shadow) => {
    const mesh = new THREE.InstancedMesh(geo, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    scene.add(mesh);
    return mesh;
  };
  const ends = TRACKS.reduce((n, track) => n + trainsOn(track) * 2, 0);
  return {
    body: make(mergeGeometries(colored), mat, n, true),
    glass: make(mergeGeometries(glassGeos), new THREE.MeshStandardMaterial({ color: 0x1e3a5f, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.5, side: THREE.DoubleSide, depthWrite: false }), n, false),
    lamp: make(mergeGeometries(lampGeos), new THREE.MeshBasicMaterial({ color: 0xfff6c0 }), n, false),
    doors: make(doorGeo, mat, n * 4, true),
    noses: make(mergeGeometries([noseGeo, ...headlight]), mat, ends, true),
  };
}
