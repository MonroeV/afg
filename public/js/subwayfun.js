// Making the subway fun (since v1.11), like the real ones in Washington DC and Seoul:
// - the stations: a DC-style coffered ceiling over the platform, a band in the line's color
//   along the walls, lit-up posters for the town's places, and boards hanging over the platform
//   with the station's name and when the next trains come;
// - two stations have a snack stand at the quiet end of the platform (Min-ji and Jay sell
//   there: shared/npcs.js; where: shared/train.js stallAt);
// - the trains: a screen at each end of every car (the next stop, ads, a little cartoon), and
//   riders aboard your car: one dancing in the middle (a spin when the train's going), two
//   sitting at the ends. Different people each time you get on.
//
// Nothing underground is a block (the world keeps none below the street), so all of it is drawn
// here: one mesh for the stations' shapes, one for their posters, one for the boards, one for the
// cars' screens (instanced, with the cars), all only while you're down there. The riders are
// three bodies, only while you're aboard.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Avatar } from './avatars.js';
import { randomLook } from './shared/avatar.js';
import { layout, stallStations, stallAt, PLATFORM_Y, TRACK_Y, FLOOR_Y, CAR_LENGTH, CAR_WIDTH, CAR_HEIGHT } from './shared/train.js';

const PLATFORM = 26; // (as in shared/train.js)
const TOP = PLATFORM_Y + 1; // (the platform's floor: y -7)
const CEIL = -1; // (the station's ceiling)
const POSTERS = [
  ['🎢', 'Fun Land', '#ec407a'], ['📚', 'Library', '#5c6bc0'], ['🎬', 'Cinema', '#3949ab'], ['🦒', 'Zoo', '#43a047'],
  ['🚀', 'Space!', '#283593'], ['🍕', 'Pizza', '#ef6c00'], ['⚽', 'Stadium', '#00897b'], ['🍙', 'Snacks', '#1e88e5'],
];
const SNACKS = 7; // (the snack stand's own poster)
const ADS = [['🍦', 'Ice cream!', '#f06292'], ['🧸', 'Toy sale!', '#ab47bc'], ['🏖️', 'Beach day', '#29b6f6'], ['🎮', 'Play!', '#7e57c2'], ['🐶', 'Pet shop', '#8d6e63'], ['🌮', 'Tacos!', '#ff7043']];
const CARTOON = ['🐱', '🐭', '🧀'];
const SEAT_DROP = 0.72; // (sitting: how far below the seat a body's feet are, as in main.js)
const SEAT_TOP = TRACK_Y + FLOOR_Y + 0.45;
const L = CAR_LENGTH, W = CAR_WIDTH;
// The riders, in a car's own space: [x, z, yaw (in the car), sitting].
const RIDERS = [[0, 0, 0, false], [W / 2 - 0.42, L / 2 - 0.47, Math.PI / 2, true], [-W / 2 + 0.42, -L / 2 + 0.47, -Math.PI / 2, true]];

// A box (w along x, h, d along z) at (x, y, z), in one color.
function box(list, color, w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  paint(g, color);
  list.push(g);
}
function paint(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}
// A flat picture (w by h), facing the way (nx, nz), its middle at (x, y, z); uv: [u0, v0, u1, v1].
function quad(list, w, h, x, y, z, nx, nz, uv = [0, 0, 1, 1]) {
  const g = new THREE.PlaneGeometry(w, h);
  const t = g.attributes.uv;
  for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) ? uv[2] : uv[0], t.getY(i) ? uv[3] : uv[1]);
  g.rotateY(Math.atan2(nx, nz)).translate(x, y, z);
  list.push(g);
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", system-ui, sans-serif';

export class SubwayFun {
  constructor(scene) {
    this.scene = scene;
    this.stalls = []; // collision boxes: [x0, y0, z0, x1, y1, z1]
    this.boardsAt = []; // [station, x, z]
    this.shown = false;
    // The posters: one picture (4 by 2 of them).
    const pc = canvas(1024, 512), g = pc.getContext('2d');
    POSTERS.forEach(([icon, word, color], i) => {
      const x = (i % 4) * 256, y = Math.floor(i / 4) * 256;
      g.fillStyle = color;
      g.fillRect(x + 4, y + 4, 248, 248);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(x + 4, y + 4, 248, 80);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `120px ${FONT}`;
      g.fillText(icon, x + 128, y + 110);
      g.fillStyle = '#fff';
      g.font = `bold 40px ${FONT}`;
      g.fillText(word, x + 128, y + 205);
    });
    this.posterTex = new THREE.CanvasTexture(pc);
    this.posterTex.colorSpace = THREE.SRGBColorSpace;
    // The boards over the platforms, and the cars' screens: drawn as things change.
    this.boardCanvas = canvas(256, 128);
    this.boardTex = new THREE.CanvasTexture(this.boardCanvas);
    this.boardTex.colorSpace = THREE.SRGBColorSpace;
    this.screenCanvas = canvas(256, 128);
    this.screenTex = new THREE.CanvasTexture(this.screenCanvas);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    this.boardAt = 0;
    this.screenAt = 0;
    this.slide = 0;
    this.riders = null;
  }

  // Where a poster is in the picture.
  posterUV(i) {
    const u = (i % 4) / 4, v = 1 - (Math.floor(i / 4) + 1) / 2;
    return [u + 4 / 1024, v + 4 / 512, u + 252 / 1024, v + 252 / 512];
  }

  // The cars' screens (n cars): one instanced mesh, moved with the cars (trainui.js).
  makeScreens(n) {
    const parts = [];
    const y = FLOOR_Y + CAR_HEIGHT - 0.45;
    for (const s of [-1, 1]) quad(parts, 1.1, 0.55, 0, y, s * (L / 2 - 0.13), 0, -s);
    const mesh = new THREE.InstancedMesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false }), n);
    mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    this.scene.add(mesh);
    this.screens = mesh;
    return mesh;
  }

  // Every station's decorations (when the stations are known, or change).
  setStations(stations) {
    for (const mesh of [this.decor, this.posters, this.boards]) {
      if (!mesh) continue;
      this.scene.remove(mesh);
      mesh.geometry.dispose();
    }
    const shapes = [], posters = [], boards = [];
    this.stalls = [];
    this.boardsAt = [];
    const stalls = new Set(stallStations(stations));
    for (const st of stations) {
      if (!st?.under) continue;
      const { island } = layout(st), across = island[0];
      // (Positions along the platform (a) and across it (c), as world x and z.)
      const P = (a, c) => (st.ax ? [a, c] : [c, a]);
      const at = (list, color, sa, h, sc, a, y, c) => {
        const [x, z] = P(a, c), [w, d] = st.ax ? [sa, sc] : [sc, sa];
        box(list, color, w, h, d, x, y, z);
      };
      const face = (dirA, dirC) => (st.ax ? [dirA, dirC] : [dirC, dirA]);
      const a0 = st.a0, a1 = st.a0 + PLATFORM, c0 = across - 3, c1 = across + 6;
      const line = st.line === 'city' ? 0x8e24aa : 0x43a047;
      // A coffered ceiling, as in Washington's Metro: a pale ceiling, with a grid of deep ribs.
      at(shapes, 0xd9d0c1, a1 - a0, 0.06, c1 - c0, (a0 + a1) / 2, CEIL - 0.03, (c0 + c1) / 2);
      for (let k = 0; k <= 6; k++) at(shapes, 0xb3a796, a1 - a0, 0.32, 0.18, (a0 + a1) / 2, CEIL - 0.22, c0 + k * 1.5);
      for (let a = a0; a <= a1 + 0.01; a += 1.625) at(shapes, 0xb3a796, 0.18, 0.32, c1 - c0, a, CEIL - 0.22, (c0 + c1) / 2);
      // The walls past the tracks: the line's color band, and posters in dark frames.
      for (const [c, out] of [[c0, 1], [c1, -1]]) {
        at(shapes, line, a1 - a0 + 4, 0.3, 0.04, (a0 + a1) / 2, TOP + 2.35, c + out * 0.03);
        for (let k = 0; k < 4; k++) {
          const a = a0 + 3.5 + k * 6.3, pick = (st.id * 3 + k * 5 + (out > 0 ? 0 : 2)) % (POSTERS.length - 1);
          at(shapes, 0x263238, 2.6, 1.7, 0.08, a, TOP + 1.2, c + out * 0.05);
          const [x, z] = P(a, c + out * 0.1), [nx, nz] = face(0, out);
          quad(posters, 2.4, 1.5, x, TOP + 1.2, z, nx, nz, this.posterUV(pick));
        }
      }
      // Boards hanging over the middle of the platform (both ways): the name, and the trains.
      for (const a of [a0 + 7, a0 + 18]) { // (between the lamps)
        const mid = across + 1.5;
        at(shapes, 0x1c2331, 0.12, 0.9, 2.0, a, CEIL - 2.6, mid);
        for (const dc of [-0.6, 0.6]) at(shapes, 0x90a4ae, 0.05, 1.7, 0.05, a, CEIL - 1.3, mid + dc);
        for (const s of [-1, 1]) {
          const [x, z] = P(a + s * 0.065, mid), [nx, nz] = face(s, 0);
          quad(boards, 1.9, 0.8, x, CEIL - 2.6, z, nx, nz);
        }
        const [x, z] = P(a, mid);
        this.boardsAt.push([st, x, z]);
      }
      // The snack stand.
      if (stalls.has(st)) {
        const { back, front, out } = stallAt(st), s = out[0] + out[1], mid = across + 1.5;
        const fa = front + 0.5, ba = back + 0.5;
        at(shapes, 0x1e88e5, 0.8, 1.05, 3, fa, TOP + 0.525, mid); // (the counter)
        at(shapes, 0xffffff, 0.9, 0.06, 3.1, fa, TOP + 1.08, mid);
        const [px, pz] = P(fa + s * 0.41, mid), [nx, nz] = face(s, 0);
        quad(posters, 1.0, 0.9, px, TOP + 0.5, pz, nx, nz, this.posterUV(SNACKS));
        for (let k = 0; k < 6; k++) at(shapes, k % 2 ? 0xffffff : 0xe53935, 2.1, 0.12, 0.5, (back + front + 1) / 2, TOP + 2.7, across + 0.25 + k * 0.5); // (the awning)
        for (const dc of [0.1, 2.9]) at(shapes, 0xcfd8dc, 0.08, 2.7, 0.08, front + 0.5 + s * 0.4, TOP + 1.35, across + dc);
        at(shapes, 0xf5f5f5, 0.7, 1.9, 0.8, ba - s * 0.1, TOP + 0.95, across + 0.45); // (the fridge)
        at(shapes, 0x81d4fa, 0.04, 1.5, 0.6, ba - s * 0.1 + s * 0.36, TOP + 1.05, across + 0.45);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) at(shapes, [0xfdd835, 0xff7043, 0x66bb6a][(r + k) % 3], 0.1, 0.26, 0.14, ba - s * 0.1 + s * 0.3, TOP + 0.55 + r * 0.45, across + 0.25 + k * 0.2);
        at(shapes, 0x8d6e63, 0.5, 1.6, 0.8, ba - s * 0.2, TOP + 0.8, across + 2.55); // (the shelves, full of snacks)
        for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) at(shapes, [0xe53935, 0xffffff, 0x1e88e5, 0xfdd835][(r * 3 + k) % 4], 0.14, 0.3, 0.2, ba - s * 0.2 + s * 0.28, TOP + 0.35 + r * 0.5, across + 2.3 + k * 0.25);
        for (const [a, c, w] of [[front, across, 3], [back, across, 1], [back, across + 2, 1]]) {
          const [x0, z0] = P(a, c), [x1, z1] = P(a + 1, c + w);
          this.stalls.push([Math.min(x0, x1), TOP, Math.min(z0, z1), Math.max(x0, x1), TOP + 1.1, Math.max(z0, z1)]);
        }
      }
    }
    const make = (parts, material) => {
      if (!parts.length) return null;
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.matrixAutoUpdate = false;
      mesh.visible = this.shown;
      this.scene.add(mesh);
      return mesh;
    };
    this.decor = make(shapes, (this.decorMat ??= new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.posters = make(posters, (this.posterMat ??= new THREE.MeshBasicMaterial({ map: this.posterTex, toneMapped: false })));
    this.boards = make(boards, (this.boardMat ??= new THREE.MeshBasicMaterial({ map: this.boardTex, toneMapped: false })));
    for (const parts of [shapes, posters, boards]) for (const g of parts) g.dispose();
  }

  show(on) {
    this.shown = on;
    for (const mesh of [this.decor, this.posters, this.boards, this.screens]) if (mesh) mesh.visible = on;
  }

  // The snack stands' counters, fridges and shelves (to bump into) near p.
  boxes(p, out) {
    for (const b of this.stalls) if (Math.abs(b[0] - p.x) < 8 && Math.abs(b[2] - p.z) < 8) out.push(b);
  }

  // Every frame, while you're underground. express: the trains (trainui.js); t: the game's time.
  update(dt, time, viewer, express, t) {
    // The boards: the nearest station's name and trains (twice a second).
    if (time > this.boardAt && this.boards) {
      this.boardAt = time + 0.5;
      let best = null, bd = 60;
      for (const [st, x, z] of this.boardsAt) {
        const d = Math.hypot(x - viewer.x, z - viewer.z);
        if (d < bd) [best, bd] = [st, d];
      }
      if (best) this.drawBoard(best, express.times(best, t));
    }
    // The cars' screens: the next stop, an ad, a cartoon, by turns (and moving along while you
    // ride: a few times a second; otherwise now and then).
    const car = express.aboard ? express.carOf(express.aboard) : null;
    if (time > this.screenAt) {
      this.screenAt = time + (car ? 0.15 : 3);
      this.drawScreen(time, car ? express.nextStop(car) : null);
    }
    this.updateRiders(dt, time, car);
  }

  drawBoard(st, times) {
    const g = this.boardCanvas.getContext('2d');
    g.fillStyle = '#10151f';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = st.line === 'city' ? '#8e24aa' : '#43a047';
    g.fillRect(0, 0, 256, 44);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 26px ${FONT}`;
    g.fillText(`${st.icon} ${st.name}`.slice(0, 22), 128, 23, 244);
    g.fillStyle = '#ffd54f';
    g.font = `bold 30px ${FONT}`;
    g.fillText(times || '🚇', 128, 88, 244);
    this.boardTex.needsUpdate = true;
  }

  drawScreen(time, next) {
    const g = this.screenCanvas.getContext('2d');
    const slide = Math.floor(time / 6) % 3;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (slide === 0 && next) {
      g.fillStyle = '#0d47a1';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#fff';
      g.font = `bold 40px ${FONT}`;
      g.fillText(`⏭️ ${next.icon}`, 128, 44, 240);
      g.font = `bold 26px ${FONT}`;
      g.fillText(next.name.slice(0, 18), 128, 96, 240);
    } else if (slide === 1 || !next) {
      const [icon, word, color] = ADS[Math.floor(time / 18) % ADS.length];
      g.fillStyle = color;
      g.fillRect(0, 0, 256, 128);
      g.font = `64px ${FONT}`;
      g.fillText(icon, 70, 64);
      g.fillStyle = '#fff';
      g.font = `bold 32px ${FONT}`;
      g.fillText(word, 172, 64, 160);
    } else {
      // A little cartoon: the cat chasing the mouse chasing the cheese, round and round.
      g.fillStyle = '#fff59d';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#aed581';
      g.fillRect(0, 96, 256, 32);
      g.font = `40px ${FONT}`;
      const run = (time * 90) % 400 - 60;
      CARTOON.forEach((icon, i) => g.fillText(icon, run + i * 60, 74 - Math.abs(Math.sin(time * 8 + i)) * 16));
    }
    g.strokeStyle = '#111';
    g.lineWidth = 8;
    g.strokeRect(0, 0, 256, 128);
    this.screenTex.needsUpdate = true;
  }

  // The riders in your car (new ones each time you get on).
  updateRiders(dt, time, car) {
    if (!car) {
      if (this.riders?.on) {
        this.riders.on = false;
        for (const a of this.riders.list) a.root.visible = false;
      }
      return;
    }
    if (!this.riders) this.riders = { on: false, list: RIDERS.map((r, i) => new Avatar(this.scene, { id: -990 - i, name: '', look: randomLook() }, { tag: false })), spin: 0 };
    const riders = this.riders;
    if (!riders.on) {
      riders.on = true;
      riders.list.forEach((a, i) => {
        a.setLook(randomLook());
        a.root.visible = true;
        a.snap = true;
        a.sitting = RIDERS[i][3];
      });
    }
    riders.spin += car.v > 0 ? dt * 2.5 : 0;
    const cos = Math.cos(car.yaw), sin = Math.sin(car.yaw);
    riders.list.forEach((a, i) => {
      const [lx, lz, yaw, sit] = RIDERS[i];
      a.target.set(car.x + lx * cos + lz * sin, sit ? SEAT_TOP - SEAT_DROP : TRACK_Y + FLOOR_Y, car.z - lx * sin + lz * cos);
      a.targetYaw = car.yaw + yaw + (i === 0 ? riders.spin : 0);
      if (i === 0) {
        // (Dancing while the train goes; a wave at the stations.)
        if (car.v > 0) a.dance = 1;
        else if (a.wave <= 0 && Math.random() < dt * 0.3) a.wave = 2;
      }
      a.update(dt, time);
    });
  }
}
