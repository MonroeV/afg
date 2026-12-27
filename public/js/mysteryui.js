// 🔍 Inspector Ivy's cases on your screen (since v1.30; the stories are in shared/mysteries.js).
// - The clue you're after: a big, glowing thing on the spot (tiny footprints, a trail of glitter,
//   a bucket with a fish in it...) under a bobbing ❓ and a beam of light, so it's easy to see.
// - Scenes, a bit like a movie: when the case starts, at each clue, when everybody gathers to say
//   who did it, and when they own up. The town's own people act them out, with their voices
//   (VoiceStudio) and music (ACE-Step), bars at the top and bottom, and the words at the bottom.
//   A click (or Space) goes on to the next line; ⏭ (or Esc) skips the scene.
// - The cards to say who did it, with the case notebook (the clues so far).
// The scenes are just for you: nobody else sees them. Cheap: the people, props and lights are
// only made for a scene, and dropped after it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Avatar } from './avatars.js';
import { buildPet, animatePet } from './character.js';
import { CASE, CAST, CASE_MUSIC, caseLines, townPerson } from './shared/mysteries.js';
import { asset } from './assets.js';

// ---------- The clues: little models made of boxes (each one mesh, one draw call) ----------

const tmpColor = new THREE.Color();
// A box: size, middle, color, turned (x, y, z).
function B(w, h, d, x, y, z, color, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return paint(g, color);
}
function paint(g, color) {
  tmpColor.set(color);
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([tmpColor.r, tmpColor.g, tmpColor.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function ball(r, x, y, z, color) {
  return paint(new THREE.IcosahedronGeometry(r, 1).toNonIndexed().translate(x, y, z), color);
}
// Things along a path, from `from` to the clue (x, z), every so often.
function along(n, [x0, z0], [x1, z1], make) {
  const out = [], a = Math.atan2(x1 - x0, z1 - z0);
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1);
    out.push(...make(i, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, a));
  }
  return out;
}
const RAINBOW = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb', '#ffffff'];
const pick = (list, i) => list[i % list.length];
const flat = list => list.map(g => (g.index ? g.toNonIndexed() : g));

const PROPS = {
  pizzaboxes: () => {
    const out = [];
    [[-0.5, 0.2, 5], [0.3, -0.25, 7], [0.95, 0.35, 3]].forEach(([x, z, n]) => {
      for (let i = 0; i < n; i++) out.push(B(0.62, 0.09, 0.62, x, 0.05 + i * 0.1, z, i % 2 ? '#d7a86e' : '#c8955a', 0, (i * 0.37) % 0.5 - 0.25));
      out.push(B(0.3, 0.012, 0.3, x, 0.1 + (n - 1) * 0.1 + 0.05, z, '#e53935'));
    });
    out.push(B(0.32, 0.03, 0.2, -0.1, 0.02, 0.75, '#fdd835', 0, 0.4), B(0.07, 0.035, 0.07, -0.12, 0.03, 0.74, '#c62828'));
    return { solid: out };
  },
  tinyprints: () => ({
    solid: along(10, [-3.4, -2.6], [0, 0], (i, x, z, a) => {
      const side = i % 2 ? 0.1 : -0.1, sx = x + Math.cos(a) * side, sz = z - Math.sin(a) * side;
      return [B(0.09, 0.02, 0.16, sx, 0.01, sz, '#5d4037', 0, a), B(0.07, 0.02, 0.06, sx + Math.sin(a) * 0.12, 0.01, sz + Math.cos(a) * 0.12, '#5d4037', 0, a)];
    }),
    bright: along(10, [-3.3, -2.5], [0.1, 0.1], (i, x, z) => [B(0.04, 0.02, 0.04, x + 0.12, 0.02, z - 0.08, '#ffd740')]),
  }),
  glitter: () => ({
    solid: [B(1.3, 0.03, 0.08, 0.6, 0.02, 0.5, '#fdd835', 0, 0.5), ...[0, 1, 2, 3, 4, 5].map(i => B(0.015, 0.035, 0.09, 0.25 + i * 0.13, 0.03, 0.3 + i * 0.07, '#212121', 0, 0.5))],
    bright: [
      ...along(40, [-4, -3], [0, 0], (i, x, z) => [B(0.06, 0.03, 0.06, x + Math.sin(i * 2.3) * 0.35, 0.02, z + Math.cos(i * 1.7) * 0.35, pick(RAINBOW, i))]),
      ...Array.from({ length: 30 }, (_, i) => B(0.08, 0.08, 0.08, Math.sin(i * 1.3) * 0.3 * (1 - i / 30), 0.04 + (i / 30) * 0.4, Math.cos(i * 1.3) * 0.3 * (1 - i / 30), pick(RAINBOW, i))),
    ],
  }),
  fishbucket: () => ({
    solid: [
      B(0.5, 0.05, 0.5, 0, 0.03, 0, '#1565c0'), B(0.5, 0.45, 0.05, 0, 0.25, 0.23, '#1e88e5'), B(0.5, 0.45, 0.05, 0, 0.25, -0.23, '#1e88e5'),
      B(0.05, 0.45, 0.5, 0.23, 0.25, 0, '#1e88e5'), B(0.05, 0.45, 0.5, -0.23, 0.25, 0, '#1e88e5'), B(0.44, 0.04, 0.44, 0, 0.4, 0, '#4fc3f7'),
      B(0.12, 0.2, 0.08, 0.02, 0.5, 0, '#ff9800', 0, 0, 0.3), B(0.12, 0.08, 0.04, 0.06, 0.64, 0, '#ff7043', 0, 0, 0.3), B(0.03, 0.03, 0.03, -0.01, 0.55, 0.045, '#111111'),
      B(0.04, 2.2, 0.04, 0.55, 1.0, -0.3, '#795548', 0, 0, -0.45), B(0.01, 0.9, 0.01, 1.05, 1.35, -0.3, '#eeeeee'),
      B(0.35, 0.02, 0.25, -0.6, 0.01, 0.4, '#8d6e63', 0, 0.5),
    ],
  }),
  pawprints: () => ({
    solid: [
      B(1.2, 0.015, 0.9, -3.3, 0.008, -2.6, '#4e342e', 0, 0.6),
      ...along(9, [-2.8, -2.2], [0, 0], (i, x, z, a) => {
        const side = i % 2 ? 0.13 : -0.13, sx = x + Math.cos(a) * side, sz = z - Math.sin(a) * side;
        const toe = (dx, dz) => B(0.05, 0.02, 0.05, sx + Math.cos(a) * dx + Math.sin(a) * dz, 0.012, sz - Math.sin(a) * dx + Math.cos(a) * dz, '#5d4037');
        return [B(0.13, 0.02, 0.11, sx, 0.012, sz, '#5d4037', 0, a), toe(-0.07, 0.09), toe(-0.025, 0.12), toe(0.025, 0.12), toe(0.07, 0.09)];
      }),
    ],
  }),
  bubbles: () => ({
    solid: [B(0.04, 0.6, 0.04, 0.5, 0.3, 0.3, '#ec407a', 0.3), B(0.3, 0.03, 0.03, 0.5, 0.7, 0.42, '#ec407a', 0.3), B(0.3, 0.03, 0.03, 0.5, 0.95, 0.5, '#ec407a', 0.3),
      B(0.03, 0.27, 0.03, 0.36, 0.83, 0.46, '#ec407a', 0.3), B(0.03, 0.27, 0.03, 0.64, 0.83, 0.46, '#ec407a', 0.3),
      ...[-0.5, -0.2, 0.15].map((x, i) => B(0.12, 0.02, 0.1, x, 0.01, -0.3 + i * 0.2, '#5d4037'))],
    clear: Array.from({ length: 14 }, (_, i) => ball(0.12 + (i % 4) * 0.07, Math.sin(i * 2.4) * 0.9, 0.25 + (i % 5) * 0.32, Math.cos(i * 2.4) * 0.9, i % 2 ? '#b3e5fc' : '#f8bbd0')),
  }),
  oranges: () => {
    const out = [B(0.9, 0.05, 0.7, 0, 0.03, 0, '#8d6e63')];
    for (const z of [-0.33, 0.33]) out.push(B(0.9, 0.35, 0.05, 0, 0.2, z, '#a1887f'));
    for (const x of [-0.43, 0.43]) out.push(B(0.05, 0.35, 0.7, x, 0.2, 0, '#a1887f'));
    for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 4 - layer; i++) for (let j = 0; j < 3 - layer; j++) out.push(B(0.18, 0.18, 0.18, -0.27 + i * 0.18 + layer * 0.09, 0.45 + layer * 0.17, -0.18 + j * 0.18 + layer * 0.09, '#fb8c00'));
    out.push(B(0.18, 0.18, 0.18, 0.8, 0.09, 0.5, '#fb8c00', 0, 0.4), B(0.18, 0.18, 0.18, -0.9, 0.09, 0.3, '#fb8c00', 0, 0.9));
    return { solid: out };
  },
  tiretracks: () => {
    const out = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      for (const r of [1.5, 2.1]) out.push(B(0.22, 0.015, 0.4, Math.cos(a) * r, 0.008, Math.sin(a) * r, '#37474f', 0, -a));
    }
    out.push(B(0.05, 1.6, 0.05, 0, 0.8, 0, '#9e9e9e'));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) out.push(B(0.15, 0.15, 0.02, 0.1 + i * 0.15, 1.45 - j * 0.15, 0, (i + j) % 2 ? '#111111' : '#ffffff'));
    return { solid: out };
  },
  wheeltracks: () => ({
    solid: [
      ...along(16, [-4.2, -2.4], [0, 0], (i, x, z, a) => [-0.32, -0.18, 0.18, 0.32].map(o => B(0.03, 0.012, 0.32, x + Math.cos(a) * o, 0.008, z - Math.sin(a) * o, '#424242', 0, a))),
      B(0.2, 0.2, 0.2, 0.4, 0.1, 0.35, '#ffd600'), B(0.03, 0.08, 0.03, 0.4, 0.24, 0.35, '#5d4037'), B(0.08, 0.02, 0.05, 0.45, 0.26, 0.35, '#43a047'),
      B(0.2, 0.012, 0.2, -0.4, 0.008, 0.3, '#00e676', 0, 0.3), B(0.08, 0.014, 0.08, -0.4, 0.01, 0.3, '#ffffff', 0, 1.1),
    ],
  }),
  chalkboard: () => ({
    solid: [
      B(0.06, 1.8, 0.06, -0.55, 0.85, 0.15, '#6d4c41', -0.15), B(0.06, 1.8, 0.06, 0.55, 0.85, 0.15, '#6d4c41', -0.15), B(0.06, 1.8, 0.06, 0, 0.85, -0.3, '#6d4c41', 0.3),
      B(1.4, 1.0, 0.06, 0, 1.15, 0.1, '#1b5e20', -0.15), B(1.5, 0.06, 0.12, 0, 0.62, 0.2, '#6d4c41'),
      ...[[0, 1.42, 0.2, 0.2], [0, 1.18, 0.05, 0.3], [-0.22, 1.25, 0.4, 0.05], [0.22, 1.25, 0.4, 0.05], [-0.42, 1.35, 0.12, 0.18], [0.42, 1.35, 0.12, 0.18], [-0.08, 0.95, 0.05, 0.2], [0.08, 0.95, 0.05, 0.2]]
        .map(([x, y, w, h]) => B(w, h, 0.02, x, y, 0.16, '#ffffff', -0.15)),
      B(0.08, 0.03, 0.03, 0.3, 0.67, 0.22, '#ffffff'),
    ],
  }),
  podium: () => ({
    solid: [
      B(0.7, 1.0, 0.5, 0, 0.5, 0, '#6d4c41'), B(0.8, 0.06, 0.6, 0, 1.05, 0.03, '#8d6e63', 0.25), B(0.5, 0.12, 0.05, 0, 0.75, 0.26, '#fdd835'),
      ...[0, 1, 2].map(i => B(0.22, 0.01, 0.3, -0.12 + i * 0.12, 1.1 + i * 0.01, 0.05, '#ffffff', 0.25, (i - 1) * 0.2)),
      ...[0, 1, 2, 3].map(i => B(0.22, 0.01, 0.3, 0.6 + Math.sin(i * 2) * 0.4, 0.01, 0.5 + Math.cos(i * 2) * 0.3, '#fafafa', 0, i)),
      B(0.02, 0.4, 0.02, 0.22, 1.25, 0, '#757575', 0.3), B(0.07, 0.07, 0.07, 0.22, 1.45, 0.06, '#212121'),
    ],
  }),
  popcorn: () => {
    const out = [];
    for (let i = 0; i < 8; i++) out.push(B(0.06, 0.5, 0.1, -0.35 + Math.cos((i / 8) * Math.PI * 2) * 0.17, 0.12, 0.1 + Math.sin((i / 8) * Math.PI * 2) * 0.17, i % 2 ? '#ffffff' : '#e53935', 0, 0, 1.45));
    out.push(...along(30, [-4.2, -2.8], [-0.4, 0.1], (i, x, z) => [B(0.08, 0.07, 0.08, x + Math.sin(i * 1.9) * 0.2, 0.04, z + Math.cos(i * 2.7) * 0.2, i % 3 ? '#fff8e1' : '#ffe082', 0, i)]));
    out.push(B(0.12, 0.015, 0.36, 0.35, 0.01, 0.25, '#2e7d32', 0, 0.3), B(0.06, 0.016, 0.06, 0.35, 0.012, 0.25, '#ffd600', 0, 0.3), B(0.03, 0.015, 0.18, 0.4, 0.01, 0.5, '#c62828', 0, 0.6));
    return { solid: out };
  },
  shovel: () => ({
    solid: [
      B(2.2, 0.9, 1.4, 0, 0.45, -0.4, '#f5f5f5'), B(1.6, 0.5, 1.1, 0.1, 1.1, -0.45, '#eeeeee'), B(0.7, 0.75, 0.1, 0, 0.38, 0.32, '#263238'),
      B(0.05, 1.3, 0.05, 1.05, 0.7, 0.5, '#8d6e63', 0, 0, -0.35), B(0.3, 0.35, 0.04, 1.3, 0.15, 0.5, '#90a4ae', 0, 0, -0.35),
      B(0.5, 0.2, 0.4, -1.2, 0.1, 0.6, '#ffffff'), B(0.4, 0.15, 0.3, 1.5, 0.08, -0.2, '#ffffff'),
    ],
  }),
  clipboard: () => ({
    solid: [
      B(0.6, 0.6, 0.6, 0, 0.3, 0, '#8d6e63'), B(0.36, 0.02, 0.46, 0, 0.62, 0, '#6d4c41'), B(0.3, 0.015, 0.38, 0, 0.635, 0.02, '#ffffff'), B(0.14, 0.03, 0.05, 0, 0.64, -0.2, '#9e9e9e'),
      ...[0, 1, 2, 3].map(i => B(0.2, 0.016, 0.02, 0, 0.64, -0.1 + i * 0.08, '#1565c0')),
      B(0.06, 2.4, 0.06, 1.0, 1.2, -0.4, '#9e9e9e'),
      ...[0, 1, 2].map(i => B(0.32, 0.28 - i * 0.05, 0.28 - i * 0.05, 1.17 + i * 0.3, 2.25, -0.4, i % 2 ? '#ffffff' : '#ff6d00')),
    ],
  }),
  yarn: () => ({
    solid: [
      ...along(18, [-4, -2.6], [0, 0], (i, x, z, a) => [B(0.03, 0.03, 0.34, x + Math.sin(i * 1.2) * 0.25, 0.02, z, '#f06292', 0, a + Math.sin(i * 1.2) * 0.8)]),
      B(0.03, 0.6, 0.03, 0.35, 0.3, 0.2, '#b0bec5', 0, 0, 0.5), B(0.03, 0.6, 0.03, 0.45, 0.3, 0.2, '#b0bec5', 0, 0, -0.5),
      ...[[-1.2, -0.6], [-2.2, -1.6], [0.7, -0.5]].flatMap(([x, z]) => [B(0.04, 0.5, 0.04, x, 0.25, z, '#43a047'), B(0.22, 0.12, 0.22, x, 0.55, z, '#ffeb3b'), B(0.3, 0.025, 0.3, x, 0.35, z, '#f06292', 0, 0.6)]),
    ],
    round: [ball(0.24, 0, 0.24, 0, '#ec407a'), ball(0.12, -0.9, 0.12, -0.7, '#f48fb1')],
  }),
  // The things found at the end.
  crown: () => ({
    solid: [B(0.8, 0.16, 0.8, -0.35, 0.08, 0, '#6a1b9a'), B(0.8, 0.16, 0.8, 0.55, 0.08, 0.1, '#ad1457', 0, 0.3)],
    bright: [[-0.35, 0, '#ffd600', '#e53935'], [0.55, 0.1, '#f8bbd0', '#e040fb']].flatMap(([cx, cz, gold, gem]) => [
      ...Array.from({ length: 8 }, (_, i) => B(0.13, 0.16, 0.04, cx + Math.cos((i / 8) * Math.PI * 2) * 0.2, 0.26, cz + Math.sin((i / 8) * Math.PI * 2) * 0.2, gold, 0, -(i / 8) * Math.PI * 2 + Math.PI / 2)),
      ...Array.from({ length: 4 }, (_, i) => B(0.06, 0.12, 0.06, cx + Math.cos((i / 4) * Math.PI * 2) * 0.2, 0.4, cz + Math.sin((i / 4) * Math.PI * 2) * 0.2, gold)),
      B(0.07, 0.07, 0.07, cx, 0.27, cz + 0.22, gem),
    ]),
  }),
  apples: () => {
    const out = [B(1.0, 0.4, 0.8, 0, 0.2, 0, '#8d6e63'), B(1.04, 0.06, 0.84, 0, 0.42, 0, '#6d4c41')];
    for (let i = 0; i < 14; i++) out.push(B(0.18, 0.18, 0.18, Math.sin(i * 2.1) * 0.35, 0.5 + (i % 3) * 0.12, Math.cos(i * 2.1) * 0.25, '#ffd600', 0, i));
    return { solid: out };
  },
  book: () => ({
    solid: [B(0.9, 0.2, 0.65, 0, 0.1, 0, '#2e7d32'), B(0.84, 0.16, 0.6, 0.03, 0.1, 0, '#fff8e1'), B(0.9, 0.02, 0.65, 0, 0.205, 0, '#2e7d32'),
      B(0.5, 0.021, 0.08, 0, 0.215, -0.2, '#ffd600'), B(0.2, 0.021, 0.14, -0.1, 0.215, 0.05, '#c62828'), B(0.1, 0.021, 0.1, 0.08, 0.215, 0.1, '#c62828'), B(0.06, 0.021, 0.2, 0.18, 0.215, 0.12, '#c62828', 0, 0.6)],
  }),
  egg: () => ({
    solid: [B(1.0, 0.02, 0.9, 0, 0.01, 0, '#f48fb1'), ...[0.25, 0.5, 0.75, 1].map(t => B(0.06, 0.04, 0.06, -0.4 + t * 0.8, 0.03, -0.35, '#ec407a'))],
    round: [
      paint(new THREE.SphereGeometry(0.32, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).toNonIndexed().translate(-0.45, 0.32, 0.2), '#fffde7'),
      paint(new THREE.SphereGeometry(0.3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.4).toNonIndexed().rotateZ(2.2).translate(0.55, 0.12, -0.25), '#fffde7'),
    ],
  }),
};

const solidMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const brightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const clearMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false });
// (A prop's parts that are lit, glow, or can be seen through: at most three meshes.)
function buildProp(kind) {
  const parts = PROPS[kind]?.() || {};
  const g = new THREE.Group();
  for (const [key, mat] of [['solid', solidMat], ['round', solidMat], ['bright', brightMat], ['clear', clearMat]]) {
    if (!parts[key]?.length) continue;
    const geos = flat(parts[key]);
    for (const geo of geos) {
      geo.deleteAttribute('uv');
      if (!geo.attributes.normal) geo.computeVertexNormals();
    }
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    geos.forEach(x => x.dispose());
    mesh.castShadow = key !== 'clear';
    if (key === 'clear') mesh.userData.bob = true;
    g.add(mesh);
  }
  g.dispose = () => g.traverse(o => o.geometry?.dispose());
  return g;
}

// The ❓ over the clue, and the glowing ring round it and the beam of light up from it.
function questionSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(64, 60, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('❓', 64, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
  s.renderOrder = 12;
  s.scale.setScalar(1.3);
  return s;
}

// ---------- The sounds: voices and music, loaded when a case starts ----------

class CaseSound {
  constructor(sounds) {
    this.sounds = sounds;
    this.buffers = new Map(); // file -> AudioBuffer (or 'loading')
    this.voice = null;
    this.music = null; // { src, gain, file }
    this.want = null; // the music the scene wants (it starts when it comes, if it's still on its way)
  }

  load(story) {
    const ctx = this.sounds.ensure();
    if (!ctx) return;
    const files = [...caseLines(story).map(l => `mystery/${l.id}.m4a`), ...Object.values(CASE_MUSIC)];
    for (const f of files) {
      if (this.buffers.has(f)) continue;
      this.buffers.set(f, 'loading');
      fetch(asset(`sounds/${f}`)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
        .then(b => ctx.decodeAudioData(b)).then(buf => {
          this.buffers.set(f, buf);
          if (f === this.want && this.music?.file !== f) this.play(f);
        }).catch(() => this.buffers.delete(f));
    }
  }

  // (Its recording is still on its way.)
  loading(line) {
    return this.buffers.get(`mystery/${line.id}.m4a`) === 'loading';
  }

  buffer(f) {
    const b = this.buffers.get(f);
    return b && b !== 'loading' ? b : null;
  }

  // A line's recording: how long it is (0: none, yet).
  say(line) {
    this.hush();
    const buf = this.buffer(`mystery/${line.id}.m4a`), ctx = this.sounds.ctx;
    if (!buf || !ctx || !this.sounds.master) return 0;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.sounds.master);
    src.start();
    this.voice = src;
    return buf.duration;
  }

  hush() {
    try {
      this.voice?.stop();
    } catch { /* already over */ }
    this.voice = null;
  }

  // The music under a scene (it carries on across scenes that share it; null: fade out).
  play(file) {
    this.want = file || null;
    const ctx = this.sounds.ensure();
    if (!ctx || !this.sounds.master || this.music?.file === file) return;
    if (this.music) {
      const { src, gain } = this.music;
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
      setTimeout(() => {
        try {
          src.stop();
        } catch { /* already over */ }
      }, 2000);
      this.music = null;
    }
    const buf = file && this.buffer(file);
    if (!buf) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.3, ctx.currentTime, 0.4);
    src.connect(gain).connect(this.sounds.master);
    src.start();
    this.music = { src, gain, file };
  }
}

// ---------- A scene: where everybody stands, and the camera ----------

const UP = new THREE.Vector3(0, 1, 0);
const NONE = [];
// Where people stand, across (a) and ahead (b, toward where the camera mostly is) of the clue.
const SPOTS = {
  you: [-1.15, 1.9], ivy: [1.15, 1.9], witness: [0, -1.8], victim: [-2.6, -0.4],
  suspects: [[-2.1, -2.3], [0, -2.7], [2.1, -2.3]], prize: [0.9, -0.9],
};

class Stage {
  constructor(ui, x, y, z, facing) {
    Object.assign(this, { ui, x, y, z, facing });
    this.actors = new Map(); // who -> { av, pet, at: Vector3, yaw, hop }
    this.hidden = []; // the town's real ones (their ids), not drawn while their stand-ins act
    this.props = [];
    this.f = new THREE.Vector3(Math.sin(facing), 0, Math.cos(facing)); // toward the camera side
    this.r = new THREE.Vector3(Math.cos(facing), 0, -Math.sin(facing)); // across
  }

  // A spot on the stage, on whatever ground is there.
  spot(a, b) {
    const p = new THREE.Vector3(this.x, this.y, this.z).addScaledVector(this.r, a).addScaledVector(this.f, b);
    p.y = this.ui.groundAt(p.x, p.z, this.y);
    return p;
  }

  person(who, a, b, look) {
    if (this.actors.has(who)) return this.actors.get(who);
    const at = this.spot(a, b);
    const av = new Avatar(this.ui.scene, { id: -9000 - this.actors.size, name: '', look: look || townPerson(who)?.look }, { tag: false });
    av.setState(at.x, at.y, at.z, 0, 0);
    av.pos.copy(at);
    const actor = { av, at, yaw: 0, hop: 0, who };
    this.actors.set(who, actor);
    const id = townPerson(who)?.id;
    if (id !== undefined) this.hidden.push(id);
    return actor;
  }

  pet(key, kind, color, a, b) {
    const at = this.spot(a, b);
    const pet = buildPet(kind, color);
    pet.group.position.copy(at);
    this.ui.scene.add(pet.group);
    this.actors.set(key, { pet, at, yaw: 0, hop: 0, who: key });
  }

  prop(kind, a = 0, b = 0) {
    const p = buildProp(kind);
    p.position.copy(this.spot(a, b));
    p.rotation.y = this.facing;
    this.ui.scene.add(p);
    this.props.push(p);
  }

  // Everybody looks at whoever's talking (or at the middle).
  faceAll(speaker, dt) {
    const s = speaker && this.actors.get(speaker);
    const mid = this.spot(0, 0);
    for (const act of this.actors.values()) {
      const to = s && s !== act ? s.at : act === s ? this.ui.camera.position : mid;
      const want = Math.atan2(-(to.x - act.at.x), -(to.z - act.at.z));
      let d = want - act.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      act.yaw += d * Math.min(1, dt * 5);
      act.hop = Math.max(0, act.hop - dt);
      const y = act.at.y + Math.sin(Math.min(1, act.hop / 0.5) * Math.PI) * 0.45;
      if (act.av) act.av.setState(act.at.x, y, act.at.z, act.yaw, 0);
      if (act.pet) {
        act.pet.group.position.set(act.at.x, y, act.at.z);
        act.pet.group.rotation.y = act.yaw + Math.PI;
      }
    }
  }

  update(dt, time) {
    for (const act of this.actors.values()) {
      if (act.av) act.av.update(dt, time);
      if (act.pet) animatePet(act.pet, 0, time);
    }
    for (const p of this.props) for (const m of p.children) if (m.userData.bob) m.position.y = Math.sin(time * 1.6) * 0.08;
  }

  dispose() {
    for (const act of this.actors.values()) {
      act.av?.dispose();
      if (act.pet) {
        this.ui.scene.remove(act.pet.group);
        act.pet.dispose?.();
      }
    }
    for (const p of this.props) {
      this.ui.scene.remove(p);
      p.dispose();
    }
    this.actors.clear();
    this.props = [];
  }
}

// ---------- The whole thing ----------

export class MysteryUI {
  // game: { scene, camera, world, sounds, effects, send(msg), myLook(), onBusy(on) (a scene
  //         started, or everything's over), coins(msg) (after the last scene of a solved case) }
  constructor(game) {
    this.g = game;
    this.sound = new CaseSound(game.sounds);
    this.hunt = null; // the job: { case, x, z, found, accuse }
    this.stage = null;
    this.run = null; // the scene playing: { lines, i, t, dur, done, shot, title }
    this.picking = false;
    this.marker = null;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.tmp = new THREE.Vector3();
    this.makeScreen();
  }

  get scene() {
    return this.g.scene;
  }

  get camera() {
    return this.g.camera;
  }

  get world() {
    return this.g.world;
  }

  get effects() {
    return this.g.effects;
  }

  send(msg) {
    this.g.send(msg);
  }

  myLook() {
    return this.g.myLook();
  }

  get busy() {
    return !!(this.run || this.picking);
  }

  // People to hide while their stand-ins act (the town's real ones, standing about).
  get hiddenIds() {
    return this.stage?.hidden || NONE;
  }

  makeScreen() {
    const el = document.createElement('div');
    el.id = 'cutscene';
    el.className = 'hidden';
    el.innerHTML = '<div class="cs-bar cs-top"></div><div class="cs-bar cs-bottom"><div class="cs-line"><span class="cs-who"></span><span class="cs-text"></span></div></div>'
      + '<div class="cs-title"></div><button class="cs-skip" title="Skip">⏭</button>';
    document.body.append(el);
    el.querySelector('.cs-skip').addEventListener('click', e => {
      e.stopPropagation();
      this.skip();
    });
    el.addEventListener('pointerdown', e => {
      if (!e.target.closest('.cs-skip')) this.next();
    });
    this.el = el;
    const pick = document.createElement('div');
    pick.id = 'case-pick';
    pick.className = 'hidden';
    pick.innerHTML = '<div class="pick-panel"><h2>🔍 Who did it?</h2><div class="pick-cards"></div><div class="pick-notes"></div></div>';
    document.body.append(pick);
    pick.addEventListener('click', e => {
      const card = e.target.closest('.pick-card');
      if (card) this.guess(card.dataset.who);
    });
    this.pickEl = pick;
  }

  // ---- The job (from main.js's job messages) ----

  // A new case: the story starts, there by Inspector Ivy.
  start(msg, player) {
    const story = CASE[msg.case];
    if (!story) return;
    this.track(msg);
    this.sound.load(story);
    // (Ivy and the one who needs help in front of you, the camera behind you.)
    this.stageAt(player.pos.x, player.pos.z, player.pos.y, player.yaw);
    this.stage.person('Ivy', 0.8, -1.3);
    this.stage.person(story.victim, -0.8, -1.3);
    this.stage.person('you', -2, 0.5, this.myLook());
    this.play(story.intro, { music: CASE_MUSIC.intro, title: `${story.icon} ${story.title}`, then: () => this.endScene() });
  }

  // Carrying on with one (back from somewhere: no scene).
  resume(msg) {
    const story = CASE[msg.case];
    if (!story) return;
    this.track(msg);
    this.sound.load(story);
  }

  track(msg) {
    this.hunt = { case: msg.case, x: msg.x, z: msg.z, found: msg.found || 0, accuse: !!msg.accuse };
    this.placeMarker();
  }

  // Found a clue: its scene (and after the last, everybody gathers).
  found(msg, player) {
    const story = CASE[msg.case];
    const clue = story?.clues[(msg.found || 1) - 1];
    if (!clue) return;
    const at = this.hunt ? [this.hunt.x, this.hunt.z] : [player.pos.x, player.pos.z];
    this.removeMarker();
    this.track(msg); // (and the next clue's marker, over there)
    this.sound.load(story);
    this.stageAt(at[0], at[1], player.pos.y, this.openSide(at[0], at[1], player.pos.y));
    this.stage.prop(clue.prop);
    this.stage.person('Ivy', ...SPOTS.ivy);
    this.stage.person('you', ...SPOTS.you, this.myLook());
    this.stage.person(clue.witness, ...SPOTS.witness);
    this.play(clue.lines, {
      music: CASE_MUSIC.clue, title: `${clue.icon} Clue ${msg.found} of ${story.clues.length}!`, establish: true,
      then: () => (msg.accuse ? this.lineup(story) : this.endScene()),
    });
  }

  // Everybody's here: who did it?
  lineup(story = CASE[this.hunt?.case], player = null) {
    if (!story) return;
    if (!this.stage) {
      const p = player.pos;
      this.stageAt(p.x, p.z, p.y, this.openSide(p.x, p.z, p.y));
      this.stage.prop(story.clues[story.clues.length - 1].prop);
      this.stage.person('Ivy', ...SPOTS.ivy);
      this.stage.person('you', ...SPOTS.you, this.myLook());
    }
    for (const a of this.stage.actors.keys()) if (story.clues.some(c => c.witness === a)) this.drop(a);
    story.suspects.forEach((s, i) => this.stage.person(s.who, ...SPOTS.suspects[i]));
    this.stage.person(story.victim, ...SPOTS.victim);
    this.play(story.lineup, { music: CASE_MUSIC.lineup, wide: true, then: () => this.showPick(story) });
  }

  drop(who) {
    const act = this.stage.actors.get(who);
    act?.av?.dispose();
    this.stage.actors.delete(who);
    this.stage.hidden = this.stage.hidden.filter(id => id !== townPerson(who)?.id);
  }

  showPick(story) {
    this.run = null;
    this.picking = true;
    this.heldShot = this.wideShot();
    document.exitPointerLock?.(); // (a pointer, to pick with)
    this.el.classList.remove('hidden');
    this.el.querySelector('.cs-line').classList.add('hidden');
    const cards = this.pickEl.querySelector('.pick-cards');
    cards.textContent = '';
    story.suspects.forEach((s, i) => {
      const b = document.createElement('button');
      b.className = 'pick-card';
      b.dataset.who = s.who;
      b.innerHTML = `<span class="pick-face">${CAST[s.who]?.emoji || '🙂'}</span><b></b><span class="pick-trait">${s.trait}</span><small></small><kbd>${i + 1}</kbd>`;
      b.querySelector('b').textContent = CAST[s.who]?.name || s.who;
      b.querySelector('small').textContent = s.about;
      cards.append(b);
    });
    const notes = this.pickEl.querySelector('.pick-notes');
    notes.innerHTML = '<div class="pick-notes-title">📓 Your clues</div>';
    for (const c of story.clues) {
      const row = document.createElement('div');
      row.className = 'pick-note';
      row.textContent = `${c.icon} ${c.note}`;
      notes.append(row);
    }
    this.pickEl.classList.remove('hidden');
    this.busyChanged();
  }

  hidePick() {
    this.picking = false;
    this.pickEl.classList.add('hidden');
    this.el.querySelector('.cs-line').classList.remove('hidden');
  }

  guess(who) {
    if (!this.picking || this.guessed) return;
    this.guessed = true;
    setTimeout(() => (this.guessed = false), 900);
    this.send({ t: 'case_guess', who });
  }

  // Not them! They say why.
  wrong(msg) {
    const story = CASE[msg.case], line = story?.wrong[msg.who];
    if (!line || !this.stage) return;
    this.hidePick();
    this.play([line], { music: CASE_MUSIC.lineup, wide: false, then: () => this.showPick(story) });
  }

  // Got it! They own up, and there's the missing thing.
  solved(msg, player) {
    const story = CASE[msg.case];
    this.hunt = null;
    this.removeMarker();
    if (!story) return this.endScene();
    this.hidePick();
    if (!this.stage) {
      const p = player.pos;
      this.stageAt(p.x, p.z, p.y, this.openSide(p.x, p.z, p.y));
      this.stage.person('Ivy', ...SPOTS.ivy);
      this.stage.person('you', ...SPOTS.you, this.myLook());
      this.stage.person(story.culprit, ...SPOTS.suspects[1]);
      this.stage.person(story.victim, ...SPOTS.victim);
    }
    if (story.prize === 'puppy') this.stage.pet('biscuit', 'dog', '#e8c28a', ...SPOTS.prize);
    else if (story.prize === 'egg') {
      this.stage.prop('egg', ...SPOTS.prize);
      this.stage.pet('dragon', 'dragon', '#81c784', SPOTS.prize[0] + 0.5, SPOTS.prize[1] + 0.6);
    } else this.stage.prop(story.prize, ...SPOTS.prize);
    const at = this.stage.spot(...SPOTS.prize);
    this.effects.sparkle(at.x, at.y + 0.5, at.z, 16);
    this.play(story.reveal, {
      music: CASE_MUSIC.reveal, title: '🎉 Case closed!', establish: SPOTS.prize, then: () => {
        this.endScene();
        this.g.coins?.(msg);
      },
    });
  }

  // Given up, or gone.
  quit() {
    this.hunt = null;
    this.removeMarker();
    this.hidePick();
    this.endScene();
  }

  // ---- Playing a scene ----

  stageAt(x, z, y, facing) {
    if (this.stage) this.stage.dispose();
    this.stage = new Stage(this, Math.floor(x) + 0.5, Math.round(y), Math.floor(z) + 0.5, facing);
  }

  // The way with the most open space (for the camera to stand in).
  openSide(x, z, y) {
    let best = 0, bestOpen = -1;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      let open = 0;
      for (let d = 1; d <= 7; d++) {
        const cx = Math.floor(x + Math.sin(a) * d), cz = Math.floor(z + Math.cos(a) * d);
        if (this.world.isSolid(cx, Math.floor(y) + 1, cz) || this.world.isSolid(cx, Math.floor(y) + 2, cz)) break;
        open = d;
      }
      if (open > bestOpen) [best, bestOpen] = [a, open];
    }
    return best;
  }

  // The ground under (x, z), near height y: the top of the first solid block, with room above.
  groundAt(x, z, y) {
    const cx = Math.floor(x), cz = Math.floor(z), base = Math.round(y);
    for (const dy of [0, 1, -1, 2, -2, 3]) {
      const fy = base + dy;
      if (!this.world.isSolid(cx, fy, cz) && !this.world.isSolid(cx, fy + 1, cz) && (fy <= 0 || this.world.isSolid(cx, fy - 1, cz))) return fy;
    }
    return base;
  }

  play(lines, opts) {
    this.hidePick();
    this.run = { lines, i: -1, t: 0, dur: 0, ...opts, titleT: opts.title ? 2.6 : 0, establishT: opts.establish ? 2.6 : 0 };
    this.sound.play(opts.music);
    this.el.classList.remove('hidden');
    const title = this.el.querySelector('.cs-title');
    title.textContent = opts.title || '';
    title.classList.toggle('show', !!opts.title);
    this.el.querySelector('.cs-who').textContent = '';
    this.el.querySelector('.cs-text').textContent = '';
    if (!opts.establish) this.nextLine();
    this.busyChanged();
  }

  nextLine() {
    const run = this.run;
    if (!run) return;
    run.i++;
    run.t = 0;
    this.sound.hush();
    const line = run.lines[run.i];
    if (!line) return this.finish();
    const heard = this.sound.say(line);
    run.dur = (heard || line.dur || Math.max(2.4, line.text.length * 0.065)) + 0.45;
    run.late = !heard && this.sound.loading(line) ? 0 : -1; // (its voice still on its way: up to 2 s, then on without it)
    const who = CAST[line.who];
    this.el.querySelector('.cs-who').textContent = `${who?.emoji || ''} ${who?.name || line.who}`;
    this.el.querySelector('.cs-text').textContent = line.text;
    const act = this.stage?.actors.get(line.who);
    if (act?.av && (line.act === 'wave' || line.act === 'dance')) act.av.emote(line.act);
    if (act && line.act === 'jump') act.hop = 0.5;
    this.chooseShot(line.who);
  }

  // A click, a tap or Space: on to the next line (or past the title).
  next() {
    const run = this.run;
    if (!run) return false;
    if (run.establishT > 0) {
      run.establishT = 0;
      run.titleT = 0;
      this.el.querySelector('.cs-title').classList.remove('show');
      this.nextLine();
    } else if (run.t > 0.35) this.nextLine();
    return true;
  }

  // ⏭ or Esc: the rest of this scene.
  skip() {
    if (!this.run) return false;
    this.sound.hush();
    this.finish();
    return true;
  }

  finish() {
    const then = this.run?.then;
    this.run = null;
    this.el.querySelector('.cs-title').classList.remove('show');
    if (then) then();
    else this.endScene();
  }

  endScene() {
    this.run = null;
    this.sound.hush();
    this.sound.play(null);
    this.stage?.dispose();
    this.stage = null;
    if (!this.picking) this.el.classList.add('hidden');
    this.busyChanged();
  }

  busyChanged() {
    const busy = this.busy;
    if (busy === this.wasBusy) return;
    this.wasBusy = busy;
    this.g.onBusy?.(busy);
  }

  // Keys while a scene is on: true if it's dealt with.
  key(e) {
    if (!this.busy) return false;
    if (this.picking && /^Digit[1-3]$/.test(e.code)) {
      const s = CASE[this.hunt?.case]?.suspects[Number(e.code.slice(5)) - 1];
      if (s) this.guess(s.who);
    } else if (e.code === 'Escape') this.skip();
    else if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) this.next();
    e.preventDefault();
    return true;
  }

  // ---- The camera ----

  // Everybody, from out in front.
  wideShot() {
    const st = this.stage;
    if (!st) return null;
    const to = st.spot(0, -1.2).add(this.tmp.set(0, 1.1, 0));
    return { from: this.clear(to, st.spot(0, 6.2).add(this.tmp.set(0, 2.6, 0))), to, push: 0.6 };
  }

  chooseShot(who) {
    const st = this.stage, run = this.run;
    if (!st || !run) return;
    const act = st.actors.get(who);
    if (run.wide || !act) run.shot = this.wideShot();
    else {
      // In front of whoever's talking (from the front of the stage for the ones at the back, and
      // the other way round), a little to one side, looking at their face.
      const back = act.at.clone().sub(this.tmp.set(st.x, act.at.y, st.z)).dot(st.f) < 0;
      const toMid = new THREE.Vector3(st.x - act.at.x, 0, st.z - act.at.z);
      if (toMid.lengthSq() > 0.01) toMid.normalize();
      const out = st.f.clone().multiplyScalar(back ? 1 : -1).addScaledVector(toMid, 0.35).normalize();
      const side = new THREE.Vector3().crossVectors(UP, out).multiplyScalar(run.i % 2 ? 0.8 : -0.8);
      const face = act.at.clone().add(this.tmp.set(0, 1.45, 0));
      const from = face.clone().addScaledVector(out, 2.8).add(side).add(this.tmp.set(0, 0.3, 0));
      run.shot = { from: this.clear(face, from), to: face, push: 0.5 };
    }
  }

  // The camera mustn't be inside something: come closer until it isn't.
  clear(look, from) {
    const dir = from.clone().sub(look), len = dir.length();
    dir.normalize();
    let ok = len;
    for (let d = 0.5; d <= len; d += 0.25) {
      const p = look.clone().addScaledVector(dir, d);
      if (this.world.isSolid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) {
        ok = d - 0.3;
        break;
      }
    }
    return look.clone().addScaledVector(dir, Math.max(1.2, ok));
  }

  // Every frame: true if it's set the camera (a scene is on).
  view(camera, dt) {
    const st = this.stage, run = this.run;
    if (!st || (!run && !this.picking)) return false;
    if (run?.establishT > 0) {
      // Round the clue, looking down at it, while its title's up.
      const k = 1 - run.establishT / 2.6, a = st.facing - 0.9 + k * 0.9;
      const mid = Array.isArray(run.establish) ? st.spot(...run.establish) : st.spot(0, 0);
      // (High enough to see over everybody's heads: the found thing at the end, a little lower.)
      const prize = Array.isArray(run.establish), r = prize ? 3.4 : 4.2;
      this.camPos.set(mid.x + Math.sin(a) * r, mid.y + (prize ? 3.4 : 5.2) - k * 0.6, mid.z + Math.cos(a) * r);
      this.camPos.copy(this.clear(mid.clone().add(this.tmp.set(0, 0.6, 0)), this.camPos));
      this.camLook.copy(mid).add(this.tmp.set(0, 0.4, 0));
    } else {
      const shot = run?.shot || this.heldShot;
      if (!shot) return false;
      this.heldShot = shot;
      const k = run ? Math.min(1, run.t / Math.max(1, run.dur)) : 1;
      // (A slow push in.)
      this.camPos.copy(shot.from).lerp(shot.to, k * shot.push * 0.18);
      this.camLook.copy(shot.to);
    }
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
    return true;
  }

  // ---- The clue to find (while you're looking for it) ----

  placeMarker() {
    this.removeMarker();
    const h = this.hunt, story = CASE[h?.case];
    if (!story || h.accuse) return;
    const clue = story.clues[h.found];
    if (!clue) return;
    const g = new THREE.Group();
    const y = this.groundAt(h.x, h.z, 0);
    g.position.set(h.x, y, h.z);
    const prop = buildProp(clue.prop);
    g.add(prop);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.9, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd740, transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
    ring.position.y = 0.03;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 40, 12, 1, true).translate(0, 20, 0),
      new THREE.MeshBasicMaterial({ color: 0xb388ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const q = questionSprite();
    g.add(ring, beam, q);
    this.scene.add(g);
    this.marker = { g, prop, ring, beam, q, sparkleT: 0 };
  }

  removeMarker() {
    const m = this.marker;
    if (!m) return;
    this.scene.remove(m.g);
    m.prop.dispose();
    m.ring.geometry.dispose();
    m.ring.material.dispose();
    m.beam.geometry.dispose();
    m.beam.material.dispose();
    m.q.material.map.dispose();
    m.q.material.dispose();
    this.marker = null;
  }

  update(dt, time, player) {
    const m = this.marker;
    if (m) {
      m.q.position.y = 2.6 + Math.sin(time * 2.5) * 0.25;
      m.ring.material.opacity = 0.4 + Math.sin(time * 4) * 0.2;
      const d = Math.hypot(player.pos.x - m.g.position.x, player.pos.z - m.g.position.z);
      m.beam.visible = d > 6;
      m.g.visible = d < 160;
      for (const c of m.prop.children) if (c.userData.bob) c.position.y = Math.sin(time * 1.6) * 0.08;
      if (d < 40 && (m.sparkleT -= dt) <= 0) {
        m.sparkleT = 0.7;
        this.effects.sparkle(m.g.position.x, m.g.position.y + 0.3, m.g.position.z, 5);
      }
    }
    const st = this.stage, run = this.run;
    if (!st) return;
    if (run) {
      if (run.titleT > 0 && (run.titleT -= dt) <= 0) this.el.querySelector('.cs-title').classList.remove('show');
      if (run.establishT > 0) {
        if ((run.establishT -= dt) <= 0) this.nextLine();
      } else {
        if (run.late >= 0) {
          const line = run.lines[run.i], heard = this.sound.say(line);
          if (heard) Object.assign(run, { t: 0, dur: heard + 0.45, late: -1 });
          else if ((run.late += dt) > 2 || !this.sound.loading(line)) run.late = -1;
        }
        if ((run.t += dt) >= run.dur) this.nextLine();
      }
    }
    const line = this.run?.lines[this.run.i];
    st.faceAll(line?.who, dt);
    st.update(dt, time);
  }
}
