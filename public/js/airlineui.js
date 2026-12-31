// Flying to Paradise Island, as you see it (the rules and the flights: shared/airline.js; the
// buildings: shared/isle.js). Round the airport: what's next, along the top of the screen and
// bouncing over whoever you need to see; your passport and its stamps; your bag going through the
// x-ray; and the airliner standing at the gate. Then in the cabin: your seat, the sky going by
// outside, the movie (airmovie.js) on the screen in front of you, and the flight attendants coming
// down the aisle with the food.
//
// The cabin is really there, high up over the sea (cabinAt), built when you board and taken away
// when you land. It's a handful of meshes: the whole inside is one.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Avatar } from './avatars.js';
import { drawFace } from './character.js';
import { BARRIER, HALL, PLANE, terminalUV } from './shared/isle.js';
import { FIRST_ROW, FLIGHT, LANDING, MEAL, MEALS, MOVIE, ROW, ROWS, SCAN, SEAT_X, TOUCH, LIFTOFF, ROLL, cabinAt, seatAt, sideOf } from './shared/airline.js';
import { Airliners } from './airliners.js';
import { drawMovie, LENGTH, MovieSound } from './airmovie.js';

const CABIN_L = FIRST_ROW + ROWS * ROW + 1.6, HALF_W = 2.3, HIGH = 2.35;
const STEPS = [['checkin', '🎫'], ['passport', '🛂'], ['security', '🎒'], ['gate', '✈️']];
const SEAT_DROP = 0.42; // (sitting down, your eyes are lower)
const CREW = [
  { id: -291, name: 'Poppy', look: { face: 'grin', hair: 'topbun', skin: '#f1c9a5', hairColor: '#8d3b1b', shirt: 'jacket', shirtColor: '#0d47a1', shirtColor2: '#ffd54f', pants: 'jeans', pantsColor: '#102027' } },
  { id: -292, name: 'Marco', look: { face: 'smile', hair: 'short', skin: '#8d5524', hairColor: '#1b1209', shirt: 'jacket', shirtColor: '#0d47a1', shirtColor2: '#ffd54f', pants: 'jeans', pantsColor: '#102027' } },
];

const el = (cls, parent = document.body) => {
  const e = document.createElement('div');
  e.className = cls;
  parent.append(e);
  return e;
};

// Boxes (and other shapes) in one geometry, each its own color; lighter on top, darker below, so
// it looks right with no lights on it at all.
class Parts {
  constructor(shade = false) {
    this.list = [];
    this.shade = shade;
  }

  add(geo, color) {
    const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.normal, c = new THREE.Color(color), out = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) {
      const k = this.shade ? 0.8 + n.getY(i) * 0.16 + Math.abs(n.getX(i)) * 0.06 : 1;
      out.set([c.r * k, c.g * k, c.b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3));
    this.list.push(g);
    return this;
  }

  box(w, h, d, x, y, z, color, rx = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), color);
  }

  mesh(material) {
    return new THREE.Mesh(mergeGeometries(this.list), material);
  }
}

// The airliner at the gate: 42 long, its nose toward +x. One mesh.
function airlinerModel(tail) {
  const p = new Parts(), R = 2.6, Y = 3.9, white = '#f7f9fb', blue = '#0d47a1';
  p.add(new THREE.CylinderGeometry(R, R, 30, 20).rotateZ(Math.PI / 2).translate(1, Y, 0), white);
  p.add(new THREE.SphereGeometry(R, 20, 12).scale(1.9, 1, 1).translate(16, Y, 0), white);
  p.add(new THREE.CylinderGeometry(R, 0.7, 8, 20).rotateZ(-Math.PI / 2).translate(-18, Y + 0.2, 0), white);
  for (const s of [-1, 1]) {
    p.box(29, 0.32, 0.06, 1, Y - 0.35, s * (R - 0.02), blue);
    for (let x = -12; x <= 14; x += 1.3) p.box(0.5, 0.62, 0.08, x, Y + 0.5, s * (R - 0.09), '#26323a');
    // Wings swept back, with an engine under each.
    const wing = new THREE.Shape([[4, 0], [-2, 0], [-9, 15.5], [-6.6, 15.5]].map(([a, b]) => new THREE.Vector2(a, b)));
    p.add(new THREE.ExtrudeGeometry(wing, { depth: 0.35, bevelEnabled: false }).rotateX(s * Math.PI / 2).translate(2, Y - 1.2 + (s < 0 ? 0 : 0.35), 0), '#cfd8dc');
    p.add(new THREE.CylinderGeometry(1, 0.8, 3.4, 16).rotateZ(Math.PI / 2).translate(1, Y - 2.4, s * 6), blue);
    p.add(new THREE.CylinderGeometry(0.8, 0.8, 0.1, 16).rotateZ(Math.PI / 2).translate(2.75, Y - 2.4, s * 6), '#263238');
    const fin = new THREE.Shape([[0, 0], [-3, 0], [-4.6, 5.5], [-3.4, 5.5]].map(([a, b]) => new THREE.Vector2(a, b)));
    p.add(new THREE.ExtrudeGeometry(fin, { depth: 0.25, bevelEnabled: false }).rotateX(s * Math.PI / 2).translate(-16.5, Y + 0.9, 0), '#cfd8dc');
    p.add(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 14).rotateX(Math.PI / 2).translate(-2, 0.75, s * 1.8), '#1b1b1b');
  }
  const up = new THREE.Shape([[0, 0], [-4, 0], [-7, 6.5], [-4.6, 6.5]].map(([a, b]) => new THREE.Vector2(a, b)));
  p.add(new THREE.ExtrudeGeometry(up, { depth: 0.35, bevelEnabled: false }).translate(-14.5, Y + 1.6, -0.17), tail);
  p.add(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 14).rotateX(Math.PI / 2).translate(14.5, 0.6, 0), '#1b1b1b');
  p.box(0.25, 2.4, 0.25, 14.5, 1.7, 0, '#90a4ae').box(0.3, 1.8, 3.4, -2, 1.6, 0, '#90a4ae');
  p.box(1.6, 0.75, 3, 19.05, Y + 0.95, 0, '#26323a'); // (the cockpit's windows)
  const m = p.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide }));
  m.castShadow = true;
  return m;
}

// What's outside the windows: the airport at the bottom, then clouds, then blue sky. (Drawn once:
// flying is just sliding it along, and up and down.)
function outside() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, '#2f86d6');
  g.addColorStop(0.55, '#8fd0f5');
  g.addColorStop(0.8, '#d5eefc');
  x.fillStyle = g;
  x.fillRect(0, 0, 1024, 1024);
  const puff = (cx, cy, s) => {
    x.fillStyle = 'rgba(255,255,255,0.92)';
    for (const wrap of [-1024, 0, 1024]) for (const [dx, dy, r] of [[-0.7, 0.1, 0.4], [-0.2, -0.15, 0.55], [0.35, -0.05, 0.45], [0.75, 0.15, 0.3], [0, 0.2, 0.5]]) {
      x.beginPath();
      x.arc(cx + dx * s + wrap, cy + dy * s, r * s, 0, Math.PI * 2);
      x.fill();
    }
  };
  for (let i = 0; i < 9; i++) puff((i * 379) % 1024, 60 + ((i * 137) % 330), 24 + (i * 17) % 40);
  for (let i = 0; i < 14; i++) puff((i * 211) % 1024, 420 + ((i * 71) % 150), 40 + (i * 23) % 60);
  // The town, from up above: grass and roads, and houses and towers with their roofs.
  x.fillStyle = '#86c97c';
  x.fillRect(0, 742, 1024, 110);
  x.fillStyle = '#6b7278';
  x.fillRect(0, 792, 1024, 11);
  for (let i = 0; i < 8; i++) x.fillRect(i * 128 + 40, 742, 9, 110);
  for (let i = 0; i < 44; i++) {
    const row = i % 3, tall = i % 7 === 0, bx = (i * 151) % 1000, by = [758, 788, 836][row], w = 20 + (i * 5) % 16, h = tall ? 46 + (i * 11) % 26 : 15 + (i * 3) % 8;
    x.fillStyle = ['#f6efe0', '#ffd9b0', '#cfe8f5', '#f7c6d0'][i % 4];
    x.fillRect(bx, by - h, w, h);
    x.fillStyle = tall ? '#90a4ae' : ['#d84343', '#3f6fb5', '#a0623a'][i % 3];
    x.fillRect(bx - 2, by - h - (tall ? 3 : 8), w + 4, tall ? 4 : 9);
    x.fillStyle = '#5d7f94';
    for (let y = by - h + 6; y < by - 5; y += 9) for (let k = 4; k < w - 4; k += 8) x.fillRect(bx + k, y, 4, 4);
  }
  // Down on the ground: hills, trees, a strip of runway.
  x.fillStyle = '#7cb87a';
  x.fillRect(0, 850, 1024, 60);
  for (let i = 0; i < 26; i++) {
    x.fillStyle = i % 2 ? '#3f8f46' : '#55a35a';
    x.beginPath();
    x.arc((i * 157) % 1024, 868, 14 + (i * 7) % 14, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = '#6aab5f';
  x.fillRect(0, 872, 1024, 152);
  x.fillStyle = '#5c6268';
  x.fillRect(0, 940, 1024, 84);
  x.fillStyle = '#fff';
  for (let i = 0; i < 8; i++) x.fillRect(i * 128, 976, 70, 8);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

const SHOWN = 0.13; // (how much of that picture a window shows, top to bottom)

function cabinModel(screen, sky) {
  const g = new THREE.Group(), p = new Parts(true), L = CABIN_L, wall = '#eef2f5', trim = '#c9d3da';
  // The shell: floor (a blue carpet down the aisle), walls with a gap for each window, the ceiling,
  // the bins over the seats, and the walls at each end.
  p.box(HALF_W * 2, 0.1, L, 0, -0.05, L / 2, '#78909c').box(0.95, 0.02, L, 0, 0.01, L / 2, '#1a4a9c');
  p.box(HALF_W * 2, 0.1, L, 0, HIGH + 0.05, L / 2, '#fafcfd').box(0.5, 0.03, L - 1, 0, HIGH - 0.02, L / 2, '#fffde7');
  const windows = [], rows = [...Array(ROWS + 1).keys()].map(r => FIRST_ROW - ROW * 0.45 + (r - 0.5) * ROW + ROW / 2).filter(z => z < L - 0.6);
  for (const s of [-1, 1]) {
    const x = s * HALF_W;
    p.box(0.1, 0.95, L, x, 0.475, L / 2, wall).box(0.1, HIGH - 1.5, L, x, (HIGH + 1.5) / 2, L / 2, wall).box(0.12, 0.07, L, x - s * 0.02, 0.9, L / 2, trim);
    let from = 0;
    for (const z of [...rows, null]) {
      const to = z === null ? L : z - 0.21;
      p.box(0.1, 0.56, to - from, x, 1.225, (from + to) / 2, wall);
      if (z === null) break;
      from = z + 0.21;
      const w = new THREE.PlaneGeometry(0.42, 0.56).rotateY(-s * Math.PI / 2).translate(x + s * 0.03, 1.225, z), uv = w.attributes.uv;
      // (Each window shows its own bit of the picture. It goes by toward the tail on both sides.)
      for (let i = 0; i < uv.count; i++) uv.setXY(i, s * (z + (uv.getX(i) - 0.5) * 0.42 * s) * 0.09, uv.getY(i) * SHOWN);
      windows.push(w);
    }
    p.box(0.75, 0.42, L - 2, s * (HALF_W - 0.42), HIGH - 0.24, L / 2 + 0.4, '#dfe6ea').box(0.05, 0.05, L - 2, s * (HALF_W - 0.8), HIGH - 0.42, L / 2 + 0.4, trim);
  }
  p.box(HALF_W * 2, HIGH, 0.1, 0, HIGH / 2, -0.05, '#dbe5ec').box(HALF_W * 2, HIGH, 0.1, 0, HIGH / 2, L + 0.05, '#dbe5ec');
  p.box(0.9, 1.95, 0.04, 0, 0.98, L - 0.02, '#90a4ae');
  // The seats, and a screen on the back of each.
  const screens = [new THREE.PlaneGeometry(2.6, 1.46).translate(0, 1.42, 0.03)];
  p.box(2.72, 1.58, 0.03, 0, 1.42, 0.01, '#111111');
  for (let r = 0; r < ROWS; r++) for (const x of SEAT_X) {
    const z = FIRST_ROW + r * ROW, c = r % 2 ? '#1565c0' : '#1976d2';
    p.box(0.66, 0.16, 0.6, x, 0.42, z, c).box(0.6, 0.34, 0.5, x, 0.17, z, '#546e7a');
    p.box(0.66, 0.85, 0.14, x, 0.88, z + 0.34, c, 0.1).box(0.42, 0.24, 0.13, x, 1.36, z + 0.4, '#e3f2fd', 0.1);
    for (const s of [-1, 1]) p.box(0.07, 0.07, 0.5, x + s * 0.35, 0.66, z, '#37474f');
    if (r < ROWS - 1) {
      p.box(0.66, 0.39, 0.03, x, 1.08, z + 0.45, '#111111', 0.1);
      screens.push(new THREE.PlaneGeometry(0.62, 0.349).rotateX(0.1).translate(x, 1.08, z + 0.47));
    }
  }
  g.add(p.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false })));
  const view = new THREE.Mesh(mergeGeometries(windows), new THREE.MeshBasicMaterial({ map: sky, fog: false, toneMapped: false }));
  g.add(view, new THREE.Mesh(mergeGeometries(screens), new THREE.MeshBasicMaterial({ map: screen, fog: false, toneMapped: false })));
  // The food cart.
  const cart = new Parts(true).box(0.5, 0.85, 0.75, 0, 0.5, 0, '#b0bec5').box(0.54, 0.05, 0.8, 0, 0.94, 0, '#0d47a1')
    .box(0.2, 0.12, 0.2, -0.1, 1.02, -0.2, '#e53935').box(0.2, 0.08, 0.2, 0.1, 1, 0.05, '#ffca28').box(0.1, 0.24, 0.1, -0.13, 1.08, 0.22, '#4fc3f7').box(0.1, 0.24, 0.1, 0.02, 1.08, 0.26, '#ff8a65')
    .mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  g.add(cart);
  return { group: g, cart, view };
}

function bouncer() {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
  s.renderOrder = 10;
  s.visible = false;
  return {
    sprite: s,
    set(text) {
      if (this.text === text) return;
      this.text = text;
      const g = c.getContext('2d');
      g.clearRect(0, 0, 96, 96);
      g.fillStyle = 'rgba(255,255,255,0.94)';
      g.beginPath();
      g.arc(48, 44, 38, 0, Math.PI * 2);
      g.moveTo(34, 76);
      g.lineTo(62, 76);
      g.lineTo(48, 95);
      g.fill();
      g.font = '48px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 48, 47);
      tex.needsUpdate = true;
    },
  };
}

const smooth = k => (k = Math.max(0, Math.min(1, k)), k * k * (3 - 2 * k));

export class AirlineUI {
  // me(): { name, look }. arrived(at): put the player there.
  constructor({ scene, sounds, effects, hud, net, me, arrived }) {
    Object.assign(this, { scene, sounds, effects, hud, net, me, arrived });
    this.places = null;
    this.planes = [];
    this.sky = new Airliners({ scene, sounds }); // (every flight that's in the air)
    this.step = 0;
    this.stamps = null;
    this.flight = null; // the flight we're on: { slot, seat, to, phase, start }
    this.strip = el('air-strip hidden');
    this.steps = STEPS.map(([, icon]) => {
      const s = el('air-step', this.strip);
      s.textContent = icon;
      return s;
    });
    this.card = el('air-passport hidden');
    this.menu = el('air-menu hidden');
    this.fade = el('air-fade');
    this.xray = el('air-xray hidden');
    this.xcanvas = document.createElement('canvas');
    this.xcanvas.width = 480;
    this.xcanvas.height = 240;
    this.xray.append(this.xcanvas);
    this.marker = bouncer();
    this.tray = bouncer();
    scene.add(this.marker.sprite, this.tray.sprite);
    this.pick = 0;
    MEALS.forEach(([, icon], i) => {
      const b = el('air-meal', this.menu);
      b.innerHTML = `<b>${icon}</b><i>${i + 1}</i>`;
      b.addEventListener('pointerdown', e => {
        e.stopPropagation();
        this.choose(i);
      });
    });
    // Choosing your meal: 1 to 6, or the arrows (or the mouse wheel) and a click, Enter or Space.
    const grab = e => {
      e.stopImmediatePropagation();
      e.preventDefault();
    };
    window.addEventListener('keydown', e => {
      if (!this.choosing || document.activeElement?.tagName === 'INPUT') return;
      const n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
      if (n) this.choose(n[1] - 1);
      else if (['Enter', 'Space', 'KeyE'].includes(e.code)) this.choose(this.pick);
      else if (['ArrowRight', 'KeyD'].includes(e.code)) this.move(1);
      else if (['ArrowLeft', 'KeyA'].includes(e.code)) this.move(-1);
      else return;
      grab(e);
    }, true);
    window.addEventListener('wheel', e => {
      if (!this.choosing) return;
      e.stopImmediatePropagation();
      this.move(Math.sign(e.deltaY));
    }, { capture: true, passive: true });
    window.addEventListener('mousedown', e => {
      if (!this.choosing || !document.pointerLockElement) return;
      grab(e);
      this.choose(this.pick);
    }, true);
  }

  setPlace(places, airport) {
    this.sky.setPlaces(null, []);
    for (const m of this.planes) {
      this.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    this.planes = [];
    if (this.flight) this.endFlight();
    this.step = 0;
    this.places = Array.isArray(places) && places.every(p => p?.spots) ? places : null;
    if (!this.places) return;
    this.places.forEach((p, i) => {
      const m = airlinerModel(i ? '#00897b' : '#e53935'), [u, v] = PLANE;
      m.position.set(p.origin[0] + p.along[0] * u + p.away[0] * v, 0, p.origin[1] + p.along[1] * u + p.away[1] * v);
      m.rotation.y = Math.atan2(-p.along[1], p.along[0]);
      m.updateMatrixWorld();
      m.matrixAutoUpdate = false;
      this.scene.add(m);
      this.planes.push(m);
    });
    this.sky.setPlaces(this.places, this.planes, airport);
  }

  get riding() {
    return !!this.flight;
  }

  // ---------- Round the airport ----------

  trip({ step, stamps, show, side, coins }) {
    const more = step > this.step;
    this.step = step;
    if (stamps) this.stamps = stamps;
    if (show === 'stamp' || step) this.justLanded = false;
    if (more) this.sounds.coin();
    if (show) this.showPassport(show, side);
    if (coins) this.hud.toast(`🪙 +${coins}`);
    this.showSteps();
  }

  showSteps() {
    this.steps.forEach((s, i) => {
      s.classList.toggle('done', i < this.step);
      s.classList.toggle('next', i === this.step);
    });
  }

  // Your passport: a blue book with your face in it, and your stamps.
  showPassport(show, side) {
    const { name, look } = this.me(), st = this.stamps || { main: 0, isle: 0 }, c = document.createElement('canvas');
    c.width = 64;
    c.height = 76;
    const g = c.getContext('2d');
    g.fillStyle = '#bfe3f7';
    g.fillRect(0, 0, 64, 76);
    g.translate(8, 14);
    g.scale(0.75, 0.75);
    drawFace(g, look);
    g.fillStyle = look.hairColor || '#4e342e';
    if (look.hair !== 'none') {
      g.fillRect(-3, -8, 70, 16);
      g.fillRect(-5, -4, 8, 34);
      g.fillRect(61, -4, 8, 34);
    }
    g.fillStyle = look.shirtColor || '#1e88e5';
    g.fillRect(-10, 64, 90, 30);
    this.card.textContent = '';
    const book = el('air-book', this.card), page = el('air-page', book), stamps = el('air-page', book);
    page.append(c);
    el('air-name', page).textContent = name;
    el('air-id', page).textContent = show === 'pass' || show === 'new' ? '📘 🎫 ✈️' : '📘';
    for (const [k, icon, label] of [['isle', '🏝️', 'PARADISE'], ['main', '🏠', 'BUILDZONE']]) {
      const s = el(`air-stamp ${st[k] ? k : 'empty'}`, stamps);
      s.innerHTML = `<b>${icon}</b><span>${label}</span>`;
      if (st[k] > 1) el('air-count', s).textContent = `×${st[k]}`;
      if (show === 'stamp' && k === side) s.classList.add('new');
    }
    this.card.classList.remove('hidden');
    this.cardT = show === 'new' || show === 'stamp' ? 5 : 3.2;
    if (show === 'stamp') {
      this.sounds.noiseHit(180, 0.18, 0.9, 'lowpass', 0.5);
      this.sounds.tone(660, 990, 0.3, 0.12, 'triangle', 0.65);
    }
  }

  // Your bag, through the x-ray. (Then the server hears it's been.)
  scan() {
    this.scanT = 0;
    this.cardT = 0;
    this.card.classList.add('hidden');
    this.xray.classList.remove('hidden');
    this.bag = ['🔨', '🧸', '🍌', '🎾', '📷', '🥪', '🔑', '🩴', '🎧', '🦖', '🕶️', '🪥'].sort(() => Math.random() - 0.5).slice(0, 5);
    this.sounds.noiseHit(300, SCAN, 0.15, 'lowpass');
  }

  drawScan(dt) {
    const t = this.scanT += dt, g = this.xcanvas.getContext('2d'), W = 480, H = 240, x = -130 + (W + 200) * Math.min(1, t / SCAN) * 0.62;
    g.fillStyle = '#04222b';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#0b4454';
    g.fillRect(0, 196, W, 10);
    for (let i = 0; i < 16; i++) g.fillRect(((i * 34 + t * 90) % 544) - 34, 206, 6, 14);
    // The bag, see-through, and what's in it.
    g.fillStyle = 'rgba(79,195,247,0.28)';
    g.strokeStyle = '#4fc3f7';
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(x, 66, 200, 130, 22);
    g.fill();
    g.stroke();
    g.beginPath();
    g.roundRect(x + 65, 42, 70, 34, 14);
    g.stroke();
    this.ghost ??= document.createElement('canvas');
    this.ghost.width = this.ghost.height = 64;
    const k = this.ghost.getContext('2d');
    this.bag.forEach((icon, i) => {
      k.globalCompositeOperation = 'source-over';
      k.clearRect(0, 0, 64, 64);
      k.font = '46px sans-serif';
      k.textAlign = 'center';
      k.textBaseline = 'middle';
      k.fillText(icon, 32, 36);
      k.globalCompositeOperation = 'source-atop';
      k.fillStyle = ['rgba(255,152,0,0.72)', 'rgba(105,240,174,0.72)', 'rgba(64,196,255,0.72)'][i % 3];
      k.fillRect(0, 0, 64, 64);
      g.drawImage(this.ghost, x + 14 + (i % 3) * 58, 72 + Math.floor(i / 3) * 58 + (i % 2) * 6);
    });
    g.fillStyle = 'rgba(120,255,200,0.5)';
    g.fillRect((t * 260) % W, 0, 4, H);
    if (t > SCAN * 0.85) {
      g.font = '84px sans-serif';
      g.textAlign = 'center';
      g.fillText('✅', W - 70, 90);
    }
    if (t >= SCAN && !this.scanned) {
      this.scanned = true;
      this.sounds.beep(true);
      this.net.send({ t: 'air_scanned' });
    }
    if (t >= SCAN + 0.8) {
      this.scanT = null;
      this.scanned = false;
      this.xray.classList.add('hidden');
    }
  }

  // Every frame, on foot: what's next, and nobody past security without their bag checked.
  airport(dt, time, player) {
    const p = this.places?.find(q => sideOf(q.x) === sideOf(player.pos.x) && Math.hypot(player.pos.x - q.x, player.pos.z - q.z) < 60);
    const on = !!p && !this.flight && (this.step > 0 || player.pos.x >= p.rect[0] - 4 && player.pos.x <= p.rect[2] + 4 && player.pos.z >= p.rect[1] - 4 && player.pos.z <= p.rect[3] + 4);
    if (on !== this.stripOn) {
      this.stripOn = on;
      this.showSteps();
    }
    this.strip.classList.toggle('hidden', !on || !!this.justLanded);
    const m = this.marker.sprite;
    m.visible = on;
    if (!on) return;
    // (Just landed: Arrivals first, for the stamp.)
    const job = this.justLanded ? 'arrive' : STEPS[this.step]?.[0] || 'gate', [x, z] = p.spots[job];
    this.marker.set(this.justLanded ? '📘' : STEPS[this.step]?.[1] || '✈️');
    m.position.set(x, 2.9 + Math.sin(time * 3.5) * 0.15, z);
    m.scale.setScalar(Math.max(0.9, player.pos.distanceTo(m.position) * 0.055));
    const [u, v] = terminalUV(p, player.pos.x, player.pos.z), hall = u > HALL[0] && u < HALL[2] + 1 && v > HALL[1] && v < HALL[3] && player.pos.y < 7;
    if (hall && v > BARRIER + 0.7 && this.step < 3) {
      const back = BARRIER - 0.8 - v;
      player.pos.x += p.away[0] * back;
      player.pos.z += p.away[1] * back;
      player.vel.set(0, 0, 0);
      if (!(this.buzzT > time)) {
        this.buzzT = time + 1.5;
        this.sounds.tone(180, 150, 0.35, 0.2, 'square');
        this.hud.toast(`🚨 ${STEPS[this.step][1]} 👈`);
      }
    }
  }

  // Is this block one of the gates to the airliner? (Then it isn't a ride's.)
  gateAt(x, z) {
    return !!this.places?.some(p => Math.hypot(x - p.gate[0], z - p.gate[1]) < 4);
  }

  boardGate() {
    if (this.step < 3) return this.hud.toast(`🚪 ${STEPS[this.step][1]} 👈`);
    this.net.send({ t: 'air_board' });
  }

  // An airliner's taken off (everyone hears, wherever they are).
  tookOff(msg) {
    this.sky.add(msg);
    if (msg.who && msg.id !== this.flight?.id) this.hud.toast(`✈️ ${msg.who} ➡️ ${msg.to === 'isle' ? '🏝️' : '🏠'} 👀☁️`);
  }

  // ---------- Aboard ----------

  setFlight({ id, slot, seat, to, phase, since }) {
    const now = performance.now() / 1000;
    if (this.flight?.id !== id) {
      if (this.flight) this.endFlight();
      this.flight = { id, slot, seat, to };
      this.build(slot);
      this.blink();
      this.fed = null;
      this.step = 0;
      this.said = {};
      this.turn = true;
      this.sounds.tone(988, 988, 0.5, 0.12, 'sine');
      this.sounds.tone(784, 784, 0.7, 0.12, 'sine', 0.35);
    }
    Object.assign(this.flight, { phase, start: now - since });
  }

  build(slot) {
    this.screen = document.createElement('canvas');
    this.screen.width = 384;
    this.screen.height = 216;
    this.screenTex = new THREE.CanvasTexture(this.screen);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    this.view = outside();
    this.cabin = cabinModel(this.screenTex, this.view);
    const [x, y, z] = cabinAt(slot);
    this.cabin.group.position.set(x, y, z);
    this.scene.add(this.cabin.group);
    this.crew = CREW.map((c, i) => new Avatar(this.scene, { ...c, pos: [x + (i ? 0.9 : -0.9), y, z + 0.9], rot: [Math.PI, 0] }, { tag: false }));
    this.movie = new MovieSound(this.sounds);
    this.drawT = this.humT = 0;
    this.tilt = 0;
  }

  endFlight() {
    this.flight = null;
    this.choosing = false;
    this.menu.classList.add('hidden');
    this.tray.sprite.visible = false;
    this.scene.remove(this.cabin.group);
    this.cabin.group.traverse(o => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    this.screenTex.dispose();
    this.view.dispose();
    for (const a of this.crew) a.dispose();
    this.cabin = this.crew = null;
  }

  // (The screen goes dark for a moment: getting on, and getting off.)
  blink() {
    this.fade.classList.remove('go');
    void this.fade.offsetWidth; // (start it again)
    this.fade.classList.add('go');
  }

  land({ at, side }) {
    if (this.flight) this.endFlight();
    this.blink();
    this.justLanded = true;
    this.arrived(at);
    this.sounds.party();
    this.hud.toast(side === 'isle' ? '🏝️✨ 👷🏗️⚡  🚩➡️🏡' : '🏠💖');
  }

  move(d) {
    this.pick = (this.pick + d + MEALS.length) % MEALS.length;
    this.sounds.click();
    this.showPick();
  }

  showPick() {
    [...this.menu.children].forEach((b, i) => b.classList.toggle('on', i === this.pick));
  }

  choose(i) {
    if (!this.choosing) return;
    this.choosing = false;
    this.menu.classList.add('hidden');
    this.net.send({ t: 'air_meal', i });
  }

  ate({ icon }) {
    this.choosing = false;
    this.menu.classList.add('hidden');
    this.fed = { icon, at: performance.now() / 1000 };
    this.sounds.munch();
    this.hud.toast(`${icon} 😋 🍗💯`);
    this.crew?.[0].say(`${icon} 😊`, 3);
  }

  // If we're on a flight: in our seat (returns true while we are).
  updateRide(dt, player) {
    const f = this.flight;
    if (!f) return false;
    const [x, y, z] = seatAt(f.slot, f.seat), t = this.time();
    // Rumbling along the runway, and a bump as the wheels touch down.
    const shake = (t > ROLL && t < LIFTOFF) || (t > TOUCH && t < FLIGHT - 1) ? 0.018 : 0.003;
    player.pos.set(x, y - SEAT_DROP + (Math.random() - 0.5) * shake, z);
    player.vel.set(0, 0, 0);
    if (this.turn) {
      this.turn = false;
      player.yaw = 0;
      player.pitch = -0.12;
    }
    return true;
  }

  // Seconds since the doors shut (negative: they're still open).
  time() {
    const f = this.flight;
    return f.phase === 'flight' ? performance.now() / 1000 - f.start : -1;
  }

  once(key, fn) {
    if (this.said[key]) return;
    this.said[key] = true;
    fn();
  }

  update(dt, time, player, eye, dayK = 1) {
    if (this.cardT > 0 && (this.cardT -= dt) <= 0) this.card.classList.add('hidden');
    if (this.scanT !== null && this.scanT !== undefined) this.drawScan(dt);
    this.airport(dt, time, player);
    this.sky.update(dt, eye, this.flight?.id);
    const f = this.flight;
    if (!f) return;
    const t = this.time(), [cx, cy, cz] = cabinAt(f.slot), row = Math.floor(f.seat / 4);
    const say = (i, text, s = 3.5) => this.crew[i].say(text, s);
    if (t < 0) this.once('hi', () => say(0, `👋😊 ✈️ ${f.to === 'isle' ? '🏝️' : '🏠'}`));
    if (t > 0.3) this.once('belt', () => {
      say(1, '💺🔒');
      this.sounds.tone(784, 784, 0.6, 0.12, 'sine');
    });
    if (t > ROLL - 1) this.once('go', () => this.hud.toast('🛫 3️⃣ 2️⃣ 1️⃣'));
    if (t > LANDING) this.once('down', () => {
      say(0, `💺🔒 🛬 ${f.to === 'isle' ? '🏝️' : '🏠'}`);
      this.sounds.tone(784, 784, 0.6, 0.12, 'sine');
    });
    if (t > TOUCH) this.once('touch', () => this.sounds.noiseHit(120, 0.7, 1, 'lowpass'));
    // The windows: along the runway, up, the town going by below (just after we've left it, or
    // before we land there), the clouds over the sea, and down again.
    const up = smooth((t - LIFTOFF) / 5) * smooth((TOUCH - t) / 6), high = f.to === 'isle' ? smooth((t - 52) / 7) * smooth((TOUCH - 3 - t) / 8) : smooth((t - LIFTOFF - 2) / 6) * (1 - smooth((t - 29) / 7));
    const speed = t < 0.5 ? 0 : t < ROLL ? 0.2 : t < LIFTOFF ? 0.2 + 0.8 * (t - ROLL) / (LIFTOFF - ROLL) : t > TOUCH ? Math.max(0, (FLIGHT - 0.6 - t) / 4.4) : 1;
    this.view.offset.x = (this.view.offset.x + dt * speed * (0.35 - 0.24 * up - 0.07 * high)) % 1;
    this.view.offset.y = 0.055 + up * 0.117 + high * 0.253 + Math.sin(time * 0.17) * 0.05 * high;
    this.cabin.view.material.color.setScalar(0.16 + 0.84 * dayK);
    // Engines.
    if ((this.humT -= dt) <= 0) {
      this.humT = 0.4;
      this.sounds.noiseHit(t > ROLL && t < 22 ? 170 : 110, 0.6, 0.07 + (t > ROLL && t < 22 ? 0.16 : 0.05) * speed, 'lowpass');
    }
    // The crew: up front, then down the aisle with the cart (one pulling, one pushing), a row at a
    // time, and back.
    const start = 0.95, end = FIRST_ROW + (ROWS - 1) * ROW + 0.2, k = t < MEAL[0] - 2 ? 0 : t < MEAL[1] - 4 ? (t - MEAL[0] + 2) / (MEAL[1] - MEAL[0] - 2) : Math.max(0, 1 - (t - MEAL[1] + 4) / 8);
    const cart = start + 0.9 + (end - start - 0.9) * k, moving = k > 0 && k < 1, back = t > MEAL[1] - 4;
    this.cabin.cart.position.set(k > 0 ? 0 : 1.6, 0, k > 0 ? cart : 0.55);
    this.crew.forEach((a, i) => {
      const az = k > 0 ? cart + (i ? 0.85 : -0.85) : 0.9;
      const near = k > 0 && !back && Math.abs(cart - FIRST_ROW - row * ROW) < 1.2;
      const yaw = near && !i ? (SEAT_X[f.seat % 4] < 0 ? Math.PI / 2 + 0.5 : -Math.PI / 2 - 0.5) : k > 0 && i ? 0 : Math.PI;
      a.target.set(cx + (k > 0 ? 0 : i ? 0.95 : -0.95), cy, cz + (k > 0 ? az : 0.9));
      if (!moving) a.pos.copy(a.target);
      a.targetYaw = yaw;
      a.update(dt, time);
    });
    const first = MEAL[0] + (row / ROWS) * (MEAL[1] - MEAL[0]) * 0.75;
    if (t > first && t < MEAL[1] && !this.fed) this.once('meal', () => {
      say(0, '🍝🍔🍣❓', 6);
      this.choosing = true;
      this.menu.classList.remove('hidden');
      this.showPick();
      this.sounds.tone(880, 1175, 0.25, 0.12, 'sine');
    });
    // Your meal, in front of you, getting smaller as you eat.
    const s = this.tray.sprite, eaten = this.fed ? time && (performance.now() / 1000 - this.fed.at) / 7 : 1;
    s.visible = eaten < 1;
    if (s.visible) {
      this.tray.set(this.fed.icon);
      const [sx, sy, sz] = seatAt(f.slot, f.seat);
      s.position.set(sx, sy + 0.86, sz - 0.62);
      s.scale.setScalar(0.3 * (1 - eaten * 0.6));
      if (Math.floor(eaten * 7) !== this.bite && eaten > 0.2) {
        this.bite = Math.floor(eaten * 7);
        this.sounds.noiseHit(1300, 0.07, 0.3, 'bandpass');
      }
    }
    // The movie (and before and after it, where we're going).
    const m = t - MOVIE[0];
    this.movie.update(m < LENGTH ? m : -1);
    if ((this.drawT -= dt) > 0) return;
    this.drawT = 1 / 12;
    const g = this.screen.getContext('2d'), W = this.screen.width, H = this.screen.height;
    if (m >= 0 && m < LENGTH) drawMovie(g, W, H, m);
    else {
      g.fillStyle = '#0d2b55';
      g.fillRect(0, 0, W, H);
      g.textAlign = 'center';
      g.font = '54px sans-serif';
      g.fillText('🏠', 60, 150);
      g.fillText('🏝️', W - 60, 150);
      g.strokeStyle = '#90caf9';
      g.lineWidth = 4;
      g.setLineDash([8, 8]);
      g.beginPath();
      g.moveTo(90, 125);
      g.quadraticCurveTo(W / 2, 20, W - 90, 125);
      g.stroke();
      g.setLineDash([]);
      let q = Math.max(0, Math.min(1, t / FLIGHT));
      if (f.to !== 'isle') q = 1 - q;
      g.save();
      g.translate(90 + (W - 180) * q, 125 - 210 * q * (1 - q));
      if (f.to !== 'isle') g.scale(-1, 1);
      g.font = '40px sans-serif';
      g.fillText('✈️', 0, 12);
      g.restore();
    }
    this.screenTex.needsUpdate = true;
  }
}
