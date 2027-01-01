// Little 3D models for lamps and furniture. Each model is built from simple shapes in
// up to four parts: the body, the part that glows, an accent and a trim (each part has its
// own color). Positions are inside a 1 x 1 x 1 block whose corner is at (0, 0, 0).
// Furniture's front is the +z side (it's turned to face you when you put it down).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt, rb, h, x, y, z, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
const ball = (r, x, y, z) => new THREE.SphereGeometry(r, 8, 6).translate(x, y, z);
const cone = (r, h, x, y, z, seg = 8) => new THREE.ConeGeometry(r, h, seg).rotateY(seg === 4 ? Math.PI / 4 : 0).translate(x, y, z);

// For each model: the shapes in each part, and the colors of the parts.
// glow is the color of the lit-up part; glowColors lets each glowing bulb be different.
export const MODELS = {
  tableLamp: {
    body: [cyl(0.17, 0.19, 0.06, 0.5, 0.03, 0.5), cyl(0.025, 0.025, 0.4, 0.5, 0.26, 0.5)],
    glow: [cyl(0.15, 0.25, 0.26, 0.5, 0.55, 0.5, 18)],
    colors: { body: 0x8d6e63, glow: 0xfff0d8, metal: 0.2 },
  },
  floorLamp: {
    body: [cyl(0.2, 0.22, 0.05, 0.5, 0.025, 0.5), cyl(0.022, 0.022, 0.8, 0.5, 0.45, 0.5)],
    glow: [cyl(0.16, 0.24, 0.22, 0.5, 0.88, 0.5, 18)],
    colors: { body: 0x2f3237, glow: 0xfff0d8, metal: 0.7 },
  },
  ceilingLight: {
    body: [cyl(0.3, 0.3, 0.04, 0.5, 0.98, 0.5, 20)],
    glow: [cyl(0.27, 0.2, 0.1, 0.5, 0.91, 0.5, 20)],
    colors: { body: 0xe8e8e8, glow: 0xfff8ee, metal: 0.3 },
  },
  chandelier: {
    body: [
      cyl(0.015, 0.015, 0.32, 0.5, 0.84, 0.5),
      new THREE.TorusGeometry(0.3, 0.025, 4, 16).rotateX(Math.PI / 2).translate(0.5, 0.6, 0.5),
      box(0.62, 0.02, 0.02, 0.5, 0.65, 0.5), box(0.02, 0.02, 0.62, 0.5, 0.65, 0.5),
      ball(0.06, 0.5, 0.62, 0.5),
    ],
    accent: [0, 1, 2, 3, 4, 5].map(i => cyl(0.025, 0.025, 0.09, 0.5 + Math.cos(i * Math.PI / 3) * 0.3, 0.665, 0.5 + Math.sin(i * Math.PI / 3) * 0.3, 8)),
    glow: [0, 1, 2, 3, 4, 5].map(i => cone(0.022, 0.06, 0.5 + Math.cos(i * Math.PI / 3) * 0.3, 0.74, 0.5 + Math.sin(i * Math.PI / 3) * 0.3, 6)),
    colors: { body: 0xd4a537, glow: 0xffc060, accent: 0xfaf3e0, metal: 0.9 },
  },
  candle: {
    body: [cyl(0.12, 0.13, 0.03, 0.5, 0.015, 0.5)],
    accent: [cyl(0.065, 0.07, 0.22, 0.5, 0.14, 0.5)],
    glow: [cone(0.03, 0.09, 0.5, 0.3, 0.5, 8)],
    colors: { body: 0xc9a227, glow: 0xffa53a, accent: 0xfaf3e0, metal: 0.8 },
  },
  lavaLamp: {
    body: [cyl(0.1, 0.16, 0.14, 0.5, 0.07, 0.5), cyl(0.06, 0.1, 0.08, 0.5, 0.64, 0.5)],
    glow: [cyl(0.1, 0.1, 0.46, 0.5, 0.37, 0.5, 16)],
    accent: [ball(0.05, 0.47, 0.25, 0.47), ball(0.04, 0.53, 0.45, 0.52), ball(0.035, 0.48, 0.55, 0.5)],
    colors: { body: 0x7e57c2, glow: 0xff4fd8, accent: 0xffd54f, metal: 0.6 },
  },
  lantern: {
    body: [
      box(0.42, 0.05, 0.42, 0.5, 0.025, 0.5),
      cone(0.3, 0.16, 0.5, 0.6, 0.5, 4),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => box(0.04, 0.46, 0.04, 0.5 + x * 0.17, 0.27, 0.5 + z * 0.17)),
      new THREE.TorusGeometry(0.06, 0.012, 4, 8).translate(0.5, 0.72, 0.5),
    ],
    glow: [box(0.3, 0.4, 0.3, 0.5, 0.27, 0.5)],
    colors: { body: 0x1f2124, glow: 0xffb35c, metal: 0.7 },
  },
  streetLamp: {
    body: [
      box(0.28, 0.1, 0.28, 0.5, 0.05, 0.5),
      box(0.5, 0.06, 0.5, 0.5, 0.66, 0.5),
      cone(0.42, 0.24, 0.5, 0.81, 0.5, 4),
      ball(0.05, 0.5, 0.95, 0.5),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => box(0.04, 0.56, 0.04, 0.5 + x * 0.21, 0.38, 0.5 + z * 0.21)),
    ],
    glow: [box(0.4, 0.5, 0.4, 0.5, 0.37, 0.5)],
    colors: { body: 0x1f2124, glow: 0xffe2b8, metal: 0.7 },
  },
  gardenLight: {
    body: [cyl(0.1, 0.11, 0.45, 0.5, 0.225, 0.5), cyl(0.14, 0.12, 0.05, 0.5, 0.625, 0.5)],
    glow: [cyl(0.095, 0.095, 0.13, 0.5, 0.53, 0.5)],
    colors: { body: 0x3a3d42, glow: 0xfff4dc, metal: 0.6 },
  },
  tikiTorch: {
    body: [cyl(0.04, 0.045, 0.86, 0.5, 0.43, 0.5, 8)],
    accent: [cyl(0.11, 0.07, 0.14, 0.5, 0.92, 0.5, 8), cyl(0.05, 0.05, 0.04, 0.5, 0.3, 0.5, 8), cyl(0.05, 0.05, 0.04, 0.5, 0.6, 0.5, 8)],
    glow: [cone(0.08, 0.2, 0.5, 1.07, 0.5, 8)],
    colors: { body: 0xc8a165, glow: 0xff8a30, accent: 0x6d4c2f, metal: 0 },
  },
  partyLights: {
    body: [box(1, 0.02, 0.02, 0.5, 0.95, 0.5), ...[0.1, 0.3, 0.5, 0.7, 0.9].map(x => box(0.01, 0.06, 0.01, x, 0.91, 0.5))],
    glow: [0.1, 0.3, 0.5, 0.7, 0.9].map((x, i) => ball(0.045, x, 0.86 - (i % 2) * 0.03, 0.5)),
    glowColors: [0xff4d4d, 0xffd84a, 0x4dd2ff, 0x7dff6a, 0xff7af0],
    colors: { body: 0x222222, glow: 0xffffff, metal: 0.2 },
  },
  // ---------- Furniture ----------
  chair: {
    body: [
      ...[[0.22, 0.24], [0.78, 0.24], [0.22, 0.8], [0.78, 0.8]].map(([x, z]) => box(0.06, 0.48, 0.06, x, 0.24, z)),
      box(0.64, 0.05, 0.64, 0.5, 0.48, 0.52),
      box(0.06, 0.62, 0.06, 0.22, 0.79, 0.21), box(0.06, 0.62, 0.06, 0.78, 0.79, 0.21),
      box(0.62, 0.08, 0.05, 0.5, 1.06, 0.21),
    ],
    accent: [box(0.58, 0.06, 0.58, 0.5, 0.535, 0.53), box(0.5, 0.36, 0.04, 0.5, 0.82, 0.24)],
    colors: { body: 0x8d5a34, accent: 0xd84f4f, metal: 0 },
  },
  table: {
    body: [
      box(1, 0.07, 1, 0.5, 0.965, 0.5),
      ...[[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]].map(([x, z]) => box(0.08, 0.93, 0.08, x, 0.465, z)),
      box(0.84, 0.08, 0.04, 0.5, 0.88, 0.1), box(0.84, 0.08, 0.04, 0.5, 0.88, 0.9),
    ],
    colors: { body: 0xa0703c, metal: 0 },
  },
  flowerPot: {
    body: [cyl(0.15, 0.11, 0.26, 0.5, 0.13, 0.5), cyl(0.17, 0.17, 0.04, 0.5, 0.26, 0.5)],
    accent: [
      cyl(0.012, 0.012, 0.28, 0.5, 0.4, 0.5), cyl(0.012, 0.012, 0.22, 0.42, 0.36, 0.46), cyl(0.012, 0.012, 0.24, 0.58, 0.37, 0.55),
      box(0.12, 0.02, 0.05, 0.44, 0.34, 0.5), box(0.12, 0.02, 0.05, 0.57, 0.31, 0.47),
    ],
    trim: [ball(0.06, 0.5, 0.56, 0.5), ball(0.05, 0.42, 0.48, 0.46), ball(0.05, 0.58, 0.5, 0.55)],
    colors: { body: 0xc8693c, accent: 0x3f9a3a, trim: 0xff6fa8, metal: 0 },
  },
  teddy: {
    body: [
      ball(0.15, 0.5, 0.22, 0.5).scale(1, 1.1, 0.9).translate(0, -0.02, 0.05), // body
      ball(0.12, 0.5, 0.48, 0.52), // head
      ball(0.045, 0.41, 0.57, 0.52), ball(0.045, 0.59, 0.57, 0.52), // ears
      box(0.08, 0.2, 0.08, 0.34, 0.26, 0.55), box(0.08, 0.2, 0.08, 0.66, 0.26, 0.55), // arms
      box(0.09, 0.09, 0.18, 0.42, 0.05, 0.6), box(0.09, 0.09, 0.18, 0.58, 0.05, 0.6), // legs
    ],
    accent: [ball(0.09, 0.5, 0.2, 0.6).scale(1, 1, 0.5).translate(0, 0, 0.32), ball(0.05, 0.5, 0.45, 0.63).scale(1, 0.8, 0.8).translate(0, 0.09, 0.13)],
    trim: [ball(0.018, 0.455, 0.51, 0.63), ball(0.018, 0.545, 0.51, 0.63), ball(0.02, 0.5, 0.465, 0.66)],
    colors: { body: 0xa8703f, accent: 0xe8c9a0, trim: 0x1d1410, metal: 0 },
  },
  // ---------- Office ----------
  desk: {
    body: [
      box(1, 0.07, 1, 0.5, 0.965, 0.5),
      box(0.36, 0.86, 0.86, 0.79, 0.47, 0.5), // drawers
      box(0.06, 0.93, 0.06, 0.06, 0.465, 0.12), box(0.06, 0.93, 0.06, 0.06, 0.465, 0.88),
      box(0.62, 0.5, 0.04, 0.32, 0.68, 0.07), // modesty panel at the back
    ],
    trim: [0.25, 0.5, 0.75].map(y => box(0.12, 0.03, 0.02, 0.79, y + 0.05, 0.935)),
    colors: { body: 0x6d4c33, trim: 0xc9ccd1, metal: 0 },
  },
  officeChair: {
    body: [
      // A five-legged star on the floor.
      ...[0, 1, 2, 3, 4].map(i => new THREE.BoxGeometry(0.05, 0.04, 0.3).translate(0, 0.03, 0.15).rotateY(i * Math.PI * 0.4).translate(0.5, 0, 0.5)),
      cyl(0.03, 0.03, 0.34, 0.5, 0.22, 0.5),
    ],
    accent: [box(0.56, 0.1, 0.54, 0.5, 0.48, 0.52), box(0.5, 0.5, 0.08, 0.5, 0.82, 0.22)],
    trim: [box(0.06, 0.04, 0.4, 0.2, 0.62, 0.5), box(0.06, 0.04, 0.4, 0.8, 0.62, 0.5), box(0.04, 0.12, 0.04, 0.2, 0.56, 0.5), box(0.04, 0.12, 0.04, 0.8, 0.56, 0.5)],
    colors: { body: 0x2b2f36, accent: 0x2f3e5c, trim: 0x1d1f24, metal: 0 },
  },
  computer: {
    body: [box(0.66, 0.44, 0.05, 0.5, 0.42, 0.37), box(0.08, 0.2, 0.06, 0.5, 0.12, 0.34), box(0.32, 0.03, 0.2, 0.5, 0.015, 0.34)],
    glow: [box(0.6, 0.38, 0.02, 0.5, 0.42, 0.4)],
    accent: [box(0.5, 0.03, 0.16, 0.5, 0.015, 0.68)],
    trim: [box(0.07, 0.03, 0.1, 0.83, 0.015, 0.68)],
    colors: { body: 0x23262b, glow: 0x7fd0ff, accent: 0xe8e8e8, trim: 0x9aa0a6, metal: 0 },
  },
  waterCooler: {
    body: [box(0.42, 0.56, 0.42, 0.5, 0.28, 0.5)],
    glow: [cyl(0.15, 0.15, 0.36, 0.5, 0.76, 0.5), cyl(0.06, 0.12, 0.06, 0.5, 0.59, 0.5)],
    trim: [box(0.05, 0.05, 0.05, 0.42, 0.42, 0.72), box(0.05, 0.05, 0.05, 0.58, 0.42, 0.72), box(0.3, 0.02, 0.1, 0.5, 0.3, 0.74)],
    colors: { body: 0xf2f2f0, glow: 0x9fd8ff, trim: 0x4a90d9, metal: 0 },
  },
  // ---------- Elevators ----------
  // A plain bit of the shaft (brushed steel, with the guide rails showing), the doors at a floor
  // it stops at (with the call button), and the top of the doors (with the floor light).
  elevator: {
    body: [box(1, 1, 1, 0.5, 0.5, 0.5)],
    trim: [box(0.05, 1, 0.012, 0.15, 0.5, 1.004), box(0.05, 1, 0.012, 0.85, 0.5, 1.004)],
    colors: { body: 0x9aa3ad, glow: 0xffc24d, accent: 0xc9ced4, trim: 0x3b4048, metal: 0.6 },
  },
  elevatorDoor: {
    body: [box(1, 1, 0.92, 0.5, 0.5, 0.46), box(0.1, 1, 0.08, 0.05, 0.5, 0.96), box(0.1, 1, 0.08, 0.95, 0.5, 0.96)],
    accent: [box(0.4, 1, 0.04, 0.3, 0.5, 0.95), box(0.4, 1, 0.04, 0.7, 0.5, 0.95)],
    trim: [box(0.012, 1, 0.046, 0.5, 0.5, 0.952), box(0.8, 0.02, 0.07, 0.5, 0.01, 0.965)],
    glow: [box(0.05, 0.1, 0.02, 0.95, 0.55, 1.006)],
    colors: { body: 0x9aa3ad, glow: 0xffc24d, accent: 0xc9ced4, trim: 0x3b4048, metal: 0.6 },
  },
  elevatorDoorTop: {
    body: [box(1, 1, 0.92, 0.5, 0.5, 0.46), box(0.1, 1, 0.08, 0.05, 0.5, 0.96), box(0.1, 1, 0.08, 0.95, 0.5, 0.96), box(0.8, 0.3, 0.08, 0.5, 0.85, 0.96)],
    accent: [box(0.4, 0.7, 0.04, 0.3, 0.35, 0.95), box(0.4, 0.7, 0.04, 0.7, 0.35, 0.95)],
    trim: [box(0.012, 0.7, 0.046, 0.5, 0.35, 0.952)],
    glow: [box(0.34, 0.09, 0.02, 0.5, 0.86, 1.006)],
    colors: { body: 0x9aa3ad, glow: 0xffc24d, accent: 0xc9ced4, trim: 0x3b4048, metal: 0.6 },
  },
  // The doors slid open (while someone gets in or out): you can see into the cab.
  elevatorDoorOpen: {
    body: [box(1, 1, 0.04, 0.5, 0.5, 0.02), box(0.04, 1, 1, 0.02, 0.5, 0.5), box(0.04, 1, 1, 0.98, 0.5, 0.5), box(0.1, 1, 0.08, 0.05, 0.5, 0.96), box(0.1, 1, 0.08, 0.95, 0.5, 0.96)],
    accent: [box(0.08, 1, 0.04, 0.14, 0.5, 0.95), box(0.08, 1, 0.04, 0.86, 0.5, 0.95)],
    trim: [box(0.8, 0.02, 0.07, 0.5, 0.01, 0.965)],
    glow: [box(0.05, 0.1, 0.02, 0.95, 0.55, 1.006)],
    colors: { body: 0x9aa3ad, glow: 0xffc24d, accent: 0xc9ced4, trim: 0x3b4048, metal: 0.6 },
  },
  elevatorDoorTopOpen: {
    body: [box(1, 1, 0.04, 0.5, 0.5, 0.02), box(0.04, 1, 1, 0.02, 0.5, 0.5), box(0.04, 1, 1, 0.98, 0.5, 0.5), box(0.1, 1, 0.08, 0.05, 0.5, 0.96), box(0.1, 1, 0.08, 0.95, 0.5, 0.96), box(1, 0.3, 1, 0.5, 0.85, 0.5)],
    accent: [box(0.08, 0.7, 0.04, 0.14, 0.35, 0.95), box(0.08, 0.7, 0.04, 0.86, 0.35, 0.95)],
    glow: [box(0.34, 0.09, 0.02, 0.5, 0.86, 1.006)],
    colors: { body: 0x9aa3ad, glow: 0xffc24d, accent: 0xc9ced4, trim: 0x3b4048, metal: 0.6 },
  },
  // ---------- The Secret Agency ----------
  // A TOP SECRET folder on a little stand (find all three!).
  secretFile: {
    body: [cyl(0.2, 0.25, 0.5, 0.5, 0.25, 0.5, 14)],
    accent: [box(0.42, 0.32, 0.04, 0.5, 0.67, 0.5), box(0.12, 0.04, 0.04, 0.36, 0.85, 0.5)],
    trim: [box(0.3, 0.07, 0.046, 0.5, 0.69, 0.5)],
    glow: [cyl(0.22, 0.22, 0.02, 0.5, 0.505, 0.5, 14)],
    colors: { body: 0x37474f, glow: 0xffd54f, accent: 0xe8c77a, trim: 0xd32f2f, metal: 0.5 },
  },
  // A desk with three screens: the spy cameras.
  spyConsole: {
    body: [box(1, 0.06, 0.62, 0.5, 0.72, 0.48), box(0.06, 0.72, 0.62, 0.04, 0.36, 0.48), box(0.06, 0.72, 0.62, 0.96, 0.36, 0.48)],
    accent: [
      ...[0.18, 0.5, 0.82].map(x => box(0.31, 0.24, 0.03, x, 0.98, 0.27)),
      ...[0.18, 0.5, 0.82].map(x => box(0.04, 0.12, 0.04, x, 0.81, 0.27)),
      box(0.4, 0.02, 0.14, 0.5, 0.76, 0.62),
    ],
    glow: [0.18, 0.5, 0.82].map(x => box(0.27, 0.2, 0.012, x, 0.98, 0.29)),
    glowColors: [0x66ffa6, 0x40c4ff, 0xff8a80],
    trim: [box(0.05, 0.03, 0.05, 0.86, 0.765, 0.62)],
    colors: { body: 0x263238, glow: 0x66ffa6, accent: 0x111316, trim: 0xff1744, metal: 0.3 },
  },
  // A launch pad with a little white quadcopter on it.
  dronePad: {
    body: [box(0.9, 0.06, 0.9, 0.5, 0.03, 0.5)],
    trim: [box(0.7, 0.012, 0.06, 0.5, 0.066, 0.5), box(0.06, 0.012, 0.7, 0.5, 0.066, 0.5), new THREE.TorusGeometry(0.33, 0.02, 4, 24).rotateX(Math.PI / 2).translate(0.5, 0.066, 0.5)],
    accent: [
      box(0.2, 0.07, 0.2, 0.5, 0.17, 0.5),
      new THREE.BoxGeometry(0.56, 0.025, 0.04).rotateY(Math.PI / 4).translate(0.5, 0.19, 0.5),
      new THREE.BoxGeometry(0.56, 0.025, 0.04).rotateY(-Math.PI / 4).translate(0.5, 0.19, 0.5),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => cyl(0.085, 0.085, 0.012, 0.5 + a * 0.2, 0.215, 0.5 + b * 0.2, 12)),
      ...[[-1, -1], [1, 1]].map(([a, b]) => box(0.02, 0.08, 0.2, 0.5 + a * 0.08, 0.1, 0.5)),
    ],
    glow: [ball(0.025, 0.5, 0.215, 0.6)],
    colors: { body: 0x2b2f36, glow: 0x00e676, accent: 0xeceff1, trim: 0xffca28, metal: 0.2 },
  },
  // DO NOT PRESS.
  redButton: {
    body: [box(0.36, 0.8, 0.36, 0.5, 0.4, 0.5)],
    trim: [box(0.46, 0.05, 0.46, 0.5, 0.825, 0.5)],
    glow: [cyl(0.12, 0.15, 0.09, 0.5, 0.895, 0.5, 16)],
    accent: [box(0.28, 0.09, 0.012, 0.5, 0.6, 0.686)],
    colors: { body: 0x546e7a, glow: 0xff1744, accent: 0x212121, trim: 0xffca28, metal: 0.4 },
  },
  // A big screen on the wall, with a map and a blinking REC light.
  spyScreen: {
    body: [box(1, 0.96, 0.08, 0.5, 0.5, 0.04)],
    glow: [box(0.88, 0.8, 0.012, 0.5, 0.5, 0.086)],
    accent: [
      ...[0.3, 0.5, 0.7].map(y => box(0.88, 0.012, 0.014, 0.5, y, 0.093)),
      ...[0.3, 0.5, 0.7].map(x => box(0.012, 0.8, 0.014, x, 0.5, 0.093)),
    ],
    trim: [box(0.05, 0.05, 0.016, 0.86, 0.84, 0.094)],
    colors: { body: 0x1c1f24, glow: 0x2ee67a, accent: 0x0d4d26, trim: 0xff1744, metal: 0.2 },
  },
  // A round table with a glowing map of BuildZone on top.
  radarTable: {
    body: [cyl(0.12, 0.2, 0.7, 0.5, 0.35, 0.5), cyl(0.46, 0.46, 0.08, 0.5, 0.74, 0.5, 24)],
    glow: [cyl(0.42, 0.42, 0.02, 0.5, 0.79, 0.5, 24)],
    accent: [
      new THREE.TorusGeometry(0.28, 0.008, 4, 28).rotateX(Math.PI / 2).translate(0.5, 0.803, 0.5),
      new THREE.TorusGeometry(0.14, 0.008, 4, 20).rotateX(Math.PI / 2).translate(0.5, 0.803, 0.5),
      box(0.4, 0.006, 0.014, 0.7, 0.804, 0.5),
    ],
    trim: [ball(0.025, 0.62, 0.81, 0.4), ball(0.025, 0.36, 0.81, 0.62), ball(0.025, 0.55, 0.81, 0.7)],
    colors: { body: 0x263238, glow: 0x40c4ff, accent: 0x01579b, trim: 0xffeb3b, metal: 0.5 },
  },
  // A shelf of gadgets, with night-vision goggles on it.
  gogglesRack: {
    body: [box(0.04, 1, 0.4, 0.06, 0.5, 0.5), box(0.04, 1, 0.4, 0.94, 0.5, 0.5), ...[0.02, 0.45, 0.86].map(y => box(0.9, 0.03, 0.4, 0.5, y, 0.5))],
    accent: [0.3, 0.7].flatMap(x => [box(0.26, 0.05, 0.03, x, 0.53, 0.56), box(0.26, 0.05, 0.03, x, 0.94, 0.56)]),
    glow: [0.3, 0.7].flatMap(x => [0.53, 0.94].flatMap(y => [-1, 1].map(s => new THREE.CylinderGeometry(0.045, 0.045, 0.035, 10).rotateX(Math.PI / 2).translate(x + s * 0.065, y, 0.58)))),
    trim: [box(0.22, 0.16, 0.22, 0.5, 0.12, 0.5)],
    colors: { body: 0x455a64, glow: 0x76ff03, accent: 0x212121, trim: 0xffa000, metal: 0.4 },
  },
  // A radar dish (on the base's roof).
  radarDish: {
    body: [cyl(0.05, 0.08, 0.6, 0.5, 0.3, 0.5)],
    accent: [new THREE.CylinderGeometry(0.46, 0.1, 0.14, 18).rotateX(-0.7).translate(0.5, 0.76, 0.55)],
    trim: [new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6).rotateX(-0.7).translate(0.5, 0.9, 0.67)],
    glow: [ball(0.035, 0.5, 1.04, 0.8)],
    colors: { body: 0x90a4ae, glow: 0xff1744, accent: 0xeceff1, trim: 0x607d8b, metal: 0.6 },
  },
  // ---------- Fancy things ----------
  piano: {
    body: [
      box(0.92, 0.3, 0.78, 0.5, 0.66, 0.44),
      new THREE.BoxGeometry(0.88, 0.02, 0.74).rotateX(-0.65).translate(0.5, 0.97, 0.3), // the lid, propped open
      box(0.02, 0.4, 0.02, 0.15, 1.0, 0.42),
      ...[[0.1, 0.12], [0.9, 0.12], [0.5, 0.82]].map(([x, z]) => cyl(0.04, 0.03, 0.52, x, 0.26, z)),
      box(0.9, 0.08, 0.16, 0.5, 0.55, 0.9),
    ],
    accent: [box(0.84, 0.04, 0.13, 0.5, 0.61, 0.9)],
    trim: Array.from({ length: 9 }, (_, i) => box(0.035, 0.03, 0.07, 0.14 + i * 0.09, 0.64, 0.87)),
    colors: { body: 0x0d0d0f, accent: 0xf7f6f0, trim: 0x0d0d0f, metal: 0.25 },
  },
  fishTank: {
    body: [
      box(0.9, 0.34, 0.7, 0.5, 0.17, 0.5),
      ...[[0.06, 0.17], [0.94, 0.17], [0.06, 0.83], [0.94, 0.83]].map(([x, z]) => box(0.03, 0.5, 0.03, x, 0.6, z)),
      box(0.92, 0.04, 0.72, 0.5, 0.87, 0.5),
    ],
    glow: [box(0.86, 0.44, 0.64, 0.5, 0.58, 0.5)],
    accent: [box(0.03, 0.18, 0.005, 0.25, 0.44, 0.823), box(0.03, 0.24, 0.005, 0.3, 0.47, 0.823), box(0.03, 0.14, 0.005, 0.78, 0.42, 0.823)],
    trim: [box(0.1, 0.05, 0.005, 0.45, 0.62, 0.824), box(0.04, 0.06, 0.005, 0.39, 0.62, 0.824), box(0.08, 0.04, 0.005, 0.66, 0.52, 0.824), box(0.03, 0.05, 0.005, 0.71, 0.52, 0.824), box(0.07, 0.04, 0.005, 0.58, 0.72, 0.824)],
    colors: { body: 0x2a2018, glow: 0x3aa0e8, accent: 0x3fae4a, trim: 0xff8a1f, metal: 0 },
  },
  statue: {
    body: [box(0.5, 0.36, 0.5, 0.5, 0.18, 0.5), box(0.56, 0.05, 0.56, 0.5, 0.385, 0.5)],
    accent: [
      box(0.18, 0.3, 0.12, 0.5, 0.62, 0.5), ball(0.08, 0.5, 0.86, 0.5),
      box(0.05, 0.26, 0.05, 0.62, 0.86, 0.5), box(0.05, 0.22, 0.05, 0.38, 0.6, 0.5),
      box(0.07, 0.22, 0.08, 0.45, 0.33, 0.5).translate(0, 0.14, 0), box(0.07, 0.22, 0.08, 0.55, 0.33, 0.5).translate(0, 0.14, 0),
      cone(0.05, 0.1, 0.62, 1.03, 0.5, 5),
    ],
    colors: { body: 0xefeae0, accent: 0xffc83d, metal: 0, accentMetal: 0.9 },
  },
  // ---------- From the Luxe Store ----------
  throne: {
    body: [
      ...[[0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]].map(([x, z]) => box(0.08, 0.4, 0.08, x, 0.2, z)),
      box(0.78, 0.08, 0.74, 0.5, 0.42, 0.5),
      box(0.78, 0.95, 0.1, 0.5, 0.9, 0.12),
      box(0.1, 0.24, 0.62, 0.12, 0.58, 0.5), box(0.1, 0.24, 0.62, 0.88, 0.58, 0.5),
      ...[0.18, 0.5, 0.82].map(x => ball(0.06, x, 1.4, 0.12)),
    ],
    accent: [box(0.64, 0.1, 0.6, 0.5, 0.5, 0.53), box(0.6, 0.7, 0.05, 0.5, 0.88, 0.18)],
    trim: [ball(0.045, 0.5, 1.15, 0.19)],
    colors: { body: 0xffc83d, accent: 0xa3122f, trim: 0x37d0ff, metal: 0.85 },
  },
  discoBall: {
    body: [cyl(0.012, 0.012, 0.3, 0.5, 0.85, 0.5), ball(0.22, 0.5, 0.52, 0.5)],
    glow: [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(([x, z], i) => ball(0.035, 0.5 + x * 0.205, 0.52 + ((i % 3) - 1) * 0.08, 0.5 + z * 0.205)),
    glowColors: [0xff4fd8, 0x4fd2ff, 0xffe04f, 0x7dff6a],
    colors: { body: 0xd8dde4, glow: 0xffffff, metal: 1 },
  },
  trophy: {
    body: [box(0.32, 0.12, 0.32, 0.5, 0.06, 0.5), box(0.24, 0.06, 0.24, 0.5, 0.15, 0.5)],
    accent: [
      cyl(0.03, 0.06, 0.2, 0.5, 0.28, 0.5), cyl(0.17, 0.07, 0.26, 0.5, 0.51, 0.5),
      new THREE.TorusGeometry(0.07, 0.015, 4, 10).translate(0.32, 0.55, 0.5), new THREE.TorusGeometry(0.07, 0.015, 4, 10).translate(0.68, 0.55, 0.5),
    ],
    trim: [ball(0.04, 0.5, 0.42, 0.66)],
    colors: { body: 0x1d1f24, accent: 0xffc83d, trim: 0xe53935, metal: 0, accentMetal: 0.9 },
  },
  register: {
    body: [box(0.66, 0.24, 0.5, 0.5, 0.12, 0.5), box(0.5, 0.12, 0.3, 0.5, 0.3, 0.42).rotateX(0)],
    glow: [box(0.3, 0.12, 0.02, 0.5, 0.42, 0.28)],
    accent: [box(0.06, 0.18, 0.06, 0.5, 0.33, 0.3)],
    trim: Array.from({ length: 9 }, (_, i) => box(0.06, 0.02, 0.06, 0.4 + (i % 3) * 0.1, 0.37, 0.48 + Math.floor(i / 3) * 0.08)),
    colors: { body: 0x5b6470, glow: 0x7dff9a, accent: 0x3b414a, trim: 0xf2f2f2, metal: 0 },
  },
  // A ski lift's chair, waiting at its station (right-click it to ride up the cable).
  skiLift: {
    body: [box(0.96, 0.06, 0.96, 0.5, 0.03, 0.5), box(0.12, 0.06, 0.96, 0.06, 0.09, 0.5), box(0.12, 0.06, 0.96, 0.94, 0.09, 0.5)],
    accent: [box(0.8, 0.07, 0.4, 0.5, 0.42, 0.56), box(0.8, 0.36, 0.07, 0.5, 0.62, 0.36)],
    trim: [
      box(0.04, 0.6, 0.04, 0.12, 0.72, 0.4), box(0.04, 0.6, 0.04, 0.88, 0.72, 0.4), box(0.8, 0.04, 0.04, 0.5, 1.02, 0.4),
      box(0.04, 0.3, 0.04, 0.5, 1.18, 0.4), box(0.8, 0.03, 0.03, 0.5, 0.5, 0.82),
    ],
    colors: { body: 0x3b414a, accent: 0xe53935, trim: 0xc9d0d8, metal: 0.3, accentMetal: 0.2 },
  },
  snowman: {
    body: [ball(0.3, 0.5, 0.28, 0.5), ball(0.22, 0.5, 0.68, 0.5), ball(0.16, 0.5, 0.98, 0.5)],
    accent: [
      cyl(0.11, 0.11, 0.16, 0.5, 1.2, 0.5), cyl(0.17, 0.17, 0.02, 0.5, 1.12, 0.5),
      ball(0.025, 0.44, 1.02, 0.64), ball(0.025, 0.56, 1.02, 0.64),
      ball(0.03, 0.5, 0.74, 0.71), ball(0.03, 0.5, 0.62, 0.72), ball(0.03, 0.5, 0.4, 0.79),
    ],
    trim: [new THREE.ConeGeometry(0.035, 0.18, 6).rotateX(Math.PI / 2).translate(0.5, 0.96, 0.74)],
    colors: { body: 0xf4f8fc, accent: 0x1d1f24, trim: 0xff7a1a, metal: 0 },
  },
  pizzaOven: {
    body: [box(0.96, 0.4, 0.9, 0.5, 0.2, 0.5), new THREE.SphereGeometry(0.44, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1).translate(0.5, 0.4, 0.45)],
    glow: [box(0.34, 0.2, 0.06, 0.5, 0.5, 0.88)],
    accent: [cyl(0.07, 0.07, 0.35, 0.5, 0.95, 0.3), box(0.5, 0.04, 0.16, 0.5, 0.42, 0.97)],
    trim: [cyl(0.13, 0.13, 0.02, 0.5, 0.45, 0.98, 14)],
    colors: { body: 0xb5502e, glow: 0xffa040, accent: 0x3a2a22, trim: 0xf2c14e, metal: 0 },
  },
  // A three-legged stool with a fishing rod in its holder and a little tackle box.
  fishingStool: {
    body: [
      cyl(0.24, 0.24, 0.05, 0.5, 0.4, 0.5, 14),
      ...[0, 1, 2].map(i => cyl(0.025, 0.03, 0.4, 0.5 + Math.sin(i * 2.094) * 0.16, 0.2, 0.5 + Math.cos(i * 2.094) * 0.16, 6)),
      cyl(0.03, 0.03, 0.16, 0.82, 0.16, 0.16, 6),
    ],
    accent: [new THREE.CylinderGeometry(0.009, 0.016, 1.15, 6).rotateX(0.35).translate(0.82, 0.62, 0.32), cyl(0.035, 0.035, 0.05, 0.82, 0.34, 0.2, 8)],
    trim: [box(0.22, 0.12, 0.15, 0.22, 0.06, 0.24), box(0.22, 0.03, 0.15, 0.22, 0.135, 0.24)],
    colors: { body: 0x9c6b3f, accent: 0x2f3237, trim: 0x2e9e4f, metal: 0 },
  },
  // Skis standing in a wooden rack (red, blue and red pairs).
  skiRack: {
    body: [
      box(0.92, 0.06, 0.32, 0.5, 0.05, 0.5), box(0.92, 0.06, 0.06, 0.5, 0.76, 0.4),
      box(0.06, 0.82, 0.06, 0.06, 0.41, 0.4), box(0.06, 0.82, 0.06, 0.94, 0.41, 0.4),
    ],
    accent: [0.24, 0.76].flatMap(x => [box(0.06, 0.96, 0.025, x - 0.045, 0.56, 0.47), box(0.06, 0.96, 0.025, x + 0.045, 0.56, 0.47)]),
    trim: [box(0.06, 0.96, 0.025, 0.455, 0.56, 0.47), box(0.06, 0.96, 0.025, 0.545, 0.56, 0.47)],
    colors: { body: 0x8d5a34, accent: 0xe53935, trim: 0x1e88e5, metal: 0 },
  },
  // A pup tent: orange canvas, a dark door flap on the front, a ridge pole and pegs.
  tent: {
    body: [new THREE.CylinderGeometry(0.62, 0.62, 0.86, 3).rotateX(-Math.PI / 2).scale(0.82, 1, 1).translate(0.5, 0.31, 0.5)],
    accent: [new THREE.CylinderGeometry(0.3, 0.3, 0.02, 3).rotateX(-Math.PI / 2).scale(0.82, 1, 1).translate(0.5, 0.16, 0.935)],
    trim: [new THREE.CylinderGeometry(0.02, 0.02, 0.96, 6).rotateX(Math.PI / 2).translate(0.5, 0.93, 0.5), ...[[0.06, 0.06], [0.94, 0.06], [0.06, 0.94], [0.94, 0.94]].map(([x, z]) => cyl(0.015, 0.015, 0.1, x, 0.05, z, 4))],
    colors: { body: 0xff8a3d, accent: 0x6d3a1c, trim: 0x5d4037, metal: 0 },
  },
  // A beach umbrella: a red canopy on a white pole.
  beachUmbrella: {
    body: [cyl(0.025, 0.025, 1.45, 0.5, 0.725, 0.5, 8)],
    accent: [new THREE.ConeGeometry(0.78, 0.32, 10, 1, true).translate(0.5, 1.4, 0.5)],
    trim: [ball(0.05, 0.5, 1.58, 0.5), new THREE.ConeGeometry(0.4, 0.17, 10, 1, true).translate(0.5, 1.48, 0.5)],
    colors: { body: 0xf5f5f5, accent: 0xe53935, trim: 0xfafafa, metal: 0 },
  },
  // A round hay bale lying on its side, tied with twine.
  hayBale: {
    body: [new THREE.CylinderGeometry(0.37, 0.37, 0.86, 14).rotateZ(Math.PI / 2).translate(0.5, 0.37, 0.5)],
    accent: [-0.22, 0.22].map(x => new THREE.CylinderGeometry(0.375, 0.375, 0.04, 14).rotateZ(Math.PI / 2).translate(0.5 + x, 0.37, 0.5)),
    colors: { body: 0xe3c565, accent: 0xa1782a, metal: 0 },
  },
  // A big orange pumpkin with a stem and a leaf.
  pumpkin: {
    body: [0, 1, 2, 3].map(i => new THREE.SphereGeometry(0.2, 10, 8).scale(0.75, 0.9, 1.2).rotateY(i * Math.PI / 4).translate(0.5, 0.23, 0.5)),
    accent: [cyl(0.03, 0.04, 0.12, 0.5, 0.48, 0.5, 6)],
    trim: [box(0.16, 0.02, 0.1, 0.6, 0.44, 0.5)],
    colors: { body: 0xf57c00, accent: 0x6d4c22, trim: 0x43a047, metal: 0 },
  },
  // A gas pump: a red cabinet with a glowing screen, a nozzle hanging on the side and its hose.
  gasPump: {
    body: [box(0.56, 0.08, 0.42, 0.5, 0.04, 0.5), box(0.5, 0.86, 0.36, 0.5, 0.5, 0.5), box(0.56, 0.08, 0.42, 0.5, 0.97, 0.5)],
    glow: [box(0.34, 0.2, 0.012, 0.5, 0.74, 0.684)],
    accent: [box(0.42, 0.1, 0.012, 0.5, 0.48, 0.684), box(0.08, 0.16, 0.06, 0.78, 0.58, 0.5), box(0.03, 0.1, 0.03, 0.78, 0.47, 0.54)],
    trim: [
      new THREE.TorusGeometry(0.16, 0.018, 5, 12, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0.8, 0.42, 0.5),
      box(0.5, 0.05, 0.37, 0.5, 0.88, 0.5),
    ],
    colors: { body: 0xe53935, glow: 0xb9f6ca, accent: 0x263238, trim: 0x1c1c1c, metal: 0.3 },
  },
  // (Your own at home, homePump, is the same in blue and white: see below.)
  // A car wash brush: a fat, fluffy blue roller on an arm, hanging from the roof.
  washBrush: {
    body: [box(0.08, 0.3, 0.08, 0.5, 0.85, 0.5)],
    accent: [new THREE.CylinderGeometry(0.24, 0.24, 0.98, 12).rotateZ(Math.PI / 2).translate(0.5, 0.55, 0.5)],
    trim: [new THREE.CylinderGeometry(0.05, 0.05, 1.0, 8).rotateZ(Math.PI / 2).translate(0.5, 0.55, 0.5)],
    colors: { body: 0x90a4ae, accent: 0x29b6f6, trim: 0xeceff1, metal: 0 },
  },
  // ---------- From the Green Thumb Garden Center ----------
  sunflower: {
    body: [cyl(0.03, 0.035, 0.75, 0.5, 0.375, 0.5, 6), box(0.18, 0.02, 0.08, 0.42, 0.35, 0.5), box(0.18, 0.02, 0.08, 0.58, 0.5, 0.5)],
    accent: [...Array(10)].map((_, i) => box(0.09, 0.05, 0.02, 0.5 + Math.cos(i * Math.PI / 5) * 0.14, 0.8 + Math.sin(i * Math.PI / 5) * 0.14, 0.53)),
    trim: [new THREE.CylinderGeometry(0.1, 0.1, 0.04, 14).rotateX(Math.PI / 2).translate(0.5, 0.8, 0.55)],
    colors: { body: 0x4caf50, accent: 0xffd600, trim: 0x5d4037, metal: 0 },
  },
  roseBush: {
    body: [ball(0.3, 0.5, 0.3, 0.5), ball(0.22, 0.32, 0.42, 0.45), ball(0.22, 0.66, 0.42, 0.56), ball(0.2, 0.5, 0.55, 0.5)],
    accent: [[0.3, 0.55, 0.3], [0.7, 0.5, 0.35], [0.5, 0.72, 0.5], [0.4, 0.45, 0.75], [0.68, 0.6, 0.7], [0.25, 0.35, 0.6], [0.75, 0.3, 0.5]].map(([x, y, z]) => ball(0.07, x, y, z)),
    colors: { body: 0x2e7d32, accent: 0xe91e63, metal: 0 },
  },
  gnome: {
    body: [cyl(0.16, 0.2, 0.32, 0.5, 0.16, 0.5, 12)],
    accent: [cone(0.15, 0.32, 0.5, 0.62, 0.5, 12)],
    trim: [ball(0.1, 0.5, 0.36, 0.6), new THREE.ConeGeometry(0.09, 0.16, 8).rotateX(Math.PI).translate(0.5, 0.25, 0.63)],
    glow: [ball(0.04, 0.5, 0.42, 0.66)],
    colors: { body: 0x1e88e5, accent: 0xe53935, trim: 0xfafafa, glow: 0xffb4a0, metal: 0 },
  },
  // ---------- From Tiki Treasures, on Paradise Island ----------
  tikiStatue: {
    body: [box(0.5, 0.1, 0.5, 0.5, 0.05, 0.5), cyl(0.21, 0.24, 0.8, 0.5, 0.5, 0.48, 8), box(0.1, 0.24, 0.1, 0.5, 0.52, 0.72)],
    accent: [box(0.42, 0.07, 0.12, 0.5, 0.74, 0.68), cone(0.26, 0.14, 0.5, 0.95, 0.48, 6), box(0.05, 0.3, 0.16, 0.27, 0.55, 0.5), box(0.05, 0.3, 0.16, 0.73, 0.55, 0.5)],
    trim: [box(0.3, 0.12, 0.05, 0.5, 0.27, 0.71), box(0.1, 0.07, 0.04, 0.39, 0.65, 0.71), box(0.1, 0.07, 0.04, 0.61, 0.65, 0.71)],
    colors: { body: 0x8d5a34, accent: 0x5d3a1f, trim: 0xfff3e0, metal: 0 },
  },
  surfboard: {
    body: [new THREE.SphereGeometry(0.5, 14, 10).scale(0.42, 1, 0.09).rotateX(-0.08).translate(0.5, 0.5, 0.5)],
    accent: [new THREE.SphereGeometry(0.5, 10, 10).scale(0.1, 0.97, 0.1).rotateX(-0.08).translate(0.5, 0.5, 0.505)],
    trim: [box(0.34, 0.06, 0.3, 0.5, 0.03, 0.5), ball(0.07, 0.5, 0.62, 0.55)],
    colors: { body: 0x26c6da, accent: 0xffeb3b, trim: 0xff7043, metal: 0 },
  },
  sandcastle: {
    body: [box(0.76, 0.2, 0.76, 0.5, 0.1, 0.5), cyl(0.17, 0.2, 0.34, 0.5, 0.36, 0.5, 10), ...[[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]].map(([x, z]) => cyl(0.1, 0.12, 0.38, x, 0.19, z, 8))],
    accent: [cone(0.19, 0.2, 0.5, 0.63, 0.5, 10), ...[[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]].map(([x, z]) => cone(0.12, 0.14, x, 0.45, z, 8)), box(0.16, 0.14, 0.02, 0.5, 0.08, 0.885)],
    trim: [cyl(0.008, 0.008, 0.16, 0.5, 0.78, 0.5, 4), box(0.1, 0.06, 0.01, 0.555, 0.83, 0.5)],
    colors: { body: 0xf0d9a0, accent: 0xd8b874, trim: 0xe53935, metal: 0 },
  },
  flamingo: {
    body: [new THREE.SphereGeometry(0.17, 10, 8).scale(0.85, 0.85, 1.35).translate(0.5, 0.52, 0.45), new THREE.CylinderGeometry(0.035, 0.05, 0.36, 8).rotateX(0.3).translate(0.5, 0.7, 0.67), ball(0.075, 0.5, 0.88, 0.72), cone(0.1, 0.18, 0.5, 0.58, 0.2, 6)],
    accent: [cyl(0.018, 0.018, 0.4, 0.46, 0.2, 0.47, 6), box(0.12, 0.02, 0.14, 0.46, 0.01, 0.5), new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6).rotateX(0.9).translate(0.55, 0.34, 0.52)],
    trim: [new THREE.ConeGeometry(0.035, 0.13, 6).rotateX(2.2).translate(0.5, 0.84, 0.82), ball(0.013, 0.445, 0.9, 0.76), ball(0.013, 0.555, 0.9, 0.76)],
    colors: { body: 0xff80ab, accent: 0xec407a, trim: 0x263238, metal: 0 },
  },
  treasureChest: {
    body: [box(0.78, 0.36, 0.5, 0.5, 0.18, 0.5), new THREE.CylinderGeometry(0.25, 0.25, 0.78, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-0.9).translate(0.5, 0.48, 0.3)],
    accent: [...[0.18, 0.82].map(x => box(0.06, 0.38, 0.53, x, 0.19, 0.5)), box(0.8, 0.05, 0.53, 0.5, 0.35, 0.5), box(0.12, 0.13, 0.05, 0.5, 0.28, 0.76)],
    glow: [new THREE.SphereGeometry(0.3, 10, 6).scale(1.15, 0.4, 0.7).translate(0.5, 0.38, 0.52), ...[[0.3, 0.56], [0.5, 0.62], [0.68, 0.55]].map(([x, z]) => cyl(0.05, 0.05, 0.02, x, 0.5, z, 8))],
    colors: { body: 0x6d4020, accent: 0xb08d2f, glow: 0xffd54f, metal: 0.3 },
  },
  miniVolcano: {
    body: [cyl(0.15, 0.44, 0.62, 0.5, 0.31, 0.5, 9)],
    accent: [cyl(0.36, 0.45, 0.12, 0.5, 0.06, 0.5, 9)],
    glow: [cyl(0.12, 0.12, 0.04, 0.5, 0.62, 0.5, 9), ...[0.4, 2.5, 4.6].map(a => new THREE.CylinderGeometry(0.03, 0.05, 0.5, 5).rotateX(0.44).translate(0, 0.38, 0.27).rotateY(a).translate(0.5, 0, 0.5)), ball(0.05, 0.47, 0.74, 0.5), ball(0.035, 0.56, 0.83, 0.52)],
    colors: { body: 0x5d4037, accent: 0x558b2f, glow: 0xff5722, metal: 0 },
  },
  birdbath: {
    body: [cyl(0.14, 0.18, 0.08, 0.5, 0.04, 0.5, 12), cyl(0.06, 0.08, 0.6, 0.5, 0.38, 0.5, 10), cyl(0.34, 0.22, 0.12, 0.5, 0.72, 0.5, 18)],
    accent: [cyl(0.29, 0.29, 0.02, 0.5, 0.78, 0.5, 18)],
    trim: [ball(0.05, 0.3, 0.84, 0.5), cone(0.03, 0.06, 0.25, 0.84, 0.5, 4)],
    colors: { body: 0xbdbdbd, accent: 0x4fc3f7, trim: 0x8d6e63, metal: 0 },
  },
  fountain: {
    body: [new THREE.CylinderGeometry(0.5, 0.5, 0.4, 20, 1, true).translate(0.5, 0.2, 0.5), cyl(0.44, 0.44, 0.06, 0.5, 0.03, 0.5, 20), cyl(0.07, 0.09, 0.55, 0.5, 0.45, 0.5, 10), cyl(0.18, 0.1, 0.08, 0.5, 0.72, 0.5, 14)],
    accent: [cyl(0.45, 0.45, 0.02, 0.5, 0.34, 0.5, 20)],
    glow: [cyl(0.03, 0.05, 0.25, 0.5, 0.88, 0.5, 8), ball(0.06, 0.5, 1.0, 0.5)],
    colors: { body: 0xe0e0e0, accent: 0x29b6f6, glow: 0xb3ecff, metal: 0.1 },
  },
  // ---------- From the Toy Box ----------
  rubberDuck: {
    body: [ball(0.16, 0.5, 0.14, 0.5).scale(1, 0.8, 1.2).translate(0, 0.03, -0.1), ball(0.1, 0.5, 0.32, 0.58)],
    accent: [box(0.1, 0.04, 0.08, 0.5, 0.3, 0.7)],
    trim: [ball(0.02, 0.44, 0.35, 0.66), ball(0.02, 0.56, 0.35, 0.66)],
    colors: { body: 0xffeb3b, accent: 0xff9800, trim: 0x111111, metal: 0 },
  },
  beachBall: {
    body: [ball(0.28, 0.5, 0.3, 0.5)],
    accent: [new THREE.TorusGeometry(0.28, 0.035, 6, 20).translate(0.5, 0.3, 0.5), new THREE.TorusGeometry(0.28, 0.035, 6, 20).rotateY(Math.PI / 2).translate(0.5, 0.3, 0.5)],
    trim: [ball(0.06, 0.5, 0.57, 0.5)],
    colors: { body: 0xff5252, accent: 0xffffff, trim: 0x2979ff, metal: 0 },
  },
  toyRobot: {
    body: [box(0.34, 0.36, 0.24, 0.5, 0.38, 0.5), box(0.26, 0.2, 0.22, 0.5, 0.68, 0.5), box(0.1, 0.2, 0.1, 0.4, 0.1, 0.5), box(0.1, 0.2, 0.1, 0.6, 0.1, 0.5), box(0.07, 0.26, 0.07, 0.29, 0.42, 0.5), box(0.07, 0.26, 0.07, 0.71, 0.42, 0.5)],
    glow: [box(0.06, 0.04, 0.01, 0.44, 0.7, 0.615), box(0.06, 0.04, 0.01, 0.56, 0.7, 0.615), box(0.14, 0.08, 0.01, 0.5, 0.42, 0.625)],
    accent: [cyl(0.012, 0.012, 0.1, 0.5, 0.83, 0.5, 6), ball(0.035, 0.5, 0.9, 0.5)],
    colors: { body: 0xb0bec5, glow: 0x40e0ff, accent: 0xff1744, metal: 0.6 },
  },
  toyTrain: {
    body: [box(0.44, 0.22, 0.3, 0.36, 0.2, 0.5), box(0.2, 0.18, 0.3, 0.68, 0.36, 0.5)],
    accent: [...[0.22, 0.42, 0.66].flatMap(x => [0.33, 0.67].map(z => new THREE.CylinderGeometry(0.07, 0.07, 0.04, 12).rotateX(Math.PI / 2).translate(x, 0.08, z)))],
    trim: [cyl(0.04, 0.05, 0.14, 0.25, 0.38, 0.5, 8), box(0.24, 0.03, 0.34, 0.68, 0.46, 0.5)],
    colors: { body: 0xe53935, accent: 0x212121, trim: 0xfdd835, metal: 0.2 },
  },
  rockingHorse: {
    body: [box(0.18, 0.18, 0.5, 0.5, 0.42, 0.5), box(0.14, 0.24, 0.14, 0.5, 0.58, 0.78), box(0.12, 0.1, 0.18, 0.5, 0.66, 0.9), ...[[0.43, 0.32], [0.57, 0.32], [0.43, 0.68], [0.57, 0.68]].map(([x, z]) => box(0.05, 0.24, 0.05, x, 0.22, z))],
    accent: [-1, 1].map(s => new THREE.TorusGeometry(0.6, 0.025, 4, 16, Math.PI * 0.42).rotateZ(Math.PI * 1.29).rotateY(Math.PI / 2).translate(0.5 + s * 0.08, 0.68, 0.5)),
    trim: [box(0.04, 0.2, 0.12, 0.5, 0.62, 0.7), box(0.04, 0.1, 0.16, 0.5, 0.44, 0.22)],
    colors: { body: 0xfafafa, accent: 0xc62828, trim: 0x6d4c41, metal: 0 },
  },
  // ---------- From Happy Paws Pet Shop ----------
  petBowl: {
    body: [cyl(0.2, 0.15, 0.1, 0.5, 0.05, 0.5, 16)],
    accent: [cyl(0.17, 0.17, 0.02, 0.5, 0.09, 0.5, 16)],
    colors: { body: 0xe53935, accent: 0x8d6e63, metal: 0.3 },
  },
  petBed: {
    body: [new THREE.TorusGeometry(0.36, 0.09, 8, 20).rotateX(Math.PI / 2).translate(0.5, 0.1, 0.5)],
    accent: [cyl(0.34, 0.36, 0.08, 0.5, 0.05, 0.5, 20)],
    colors: { body: 0x7e57c2, accent: 0xd1c4e9, metal: 0 },
  },
  fishBowl: {
    body: [cyl(0.16, 0.16, 0.04, 0.5, 0.02, 0.5, 14)],
    glow: [ball(0.26, 0.5, 0.3, 0.5).scale(1, 0.95, 1)],
    accent: [box(0.08, 0.05, 0.02, 0.48, 0.3, 0.5), cone(0.03, 0.05, 0.54, 0.3, 0.5, 4).rotateZ(Math.PI / 2).translate(0.84, -0.24, 0)],
    colors: { body: 0x8d6e63, glow: 0x9fe8ff, accent: 0xff8f00, metal: 0 },
  },
  catTree: {
    body: [cyl(0.05, 0.05, 1, 0.3, 0.5, 0.3, 8), cyl(0.05, 0.05, 0.7, 0.7, 0.35, 0.7, 8), box(0.8, 0.06, 0.8, 0.5, 0.03, 0.5)],
    accent: [box(0.36, 0.05, 0.36, 0.3, 0.98, 0.3), box(0.36, 0.05, 0.36, 0.7, 0.7, 0.7), box(0.3, 0.2, 0.3, 0.3, 0.55, 0.3)],
    trim: [ball(0.04, 0.55, 0.6, 0.55)],
    colors: { body: 0xd7ccc8, accent: 0x8e24aa, trim: 0xffeb3b, metal: 0 },
  },
  dogHouse: {
    body: [box(0.9, 0.6, 0.9, 0.5, 0.3, 0.5)],
    accent: [new THREE.BoxGeometry(0.7, 0.06, 1).rotateZ(Math.PI / 4).translate(0.25, 0.82, 0.5), new THREE.BoxGeometry(0.7, 0.06, 1).rotateZ(-Math.PI / 4).translate(0.75, 0.82, 0.5)],
    trim: [box(0.34, 0.42, 0.02, 0.5, 0.21, 0.955), box(0.3, 0.08, 0.02, 0.5, 0.52, 0.96)],
    colors: { body: 0xd84315, accent: 0x5d4037, trim: 0x1b1209, metal: 0 },
  },
  // An orange traffic cone with a white stripe.
  trafficCone: {
    body: [box(0.42, 0.04, 0.42, 0.5, 0.02, 0.5), cone(0.17, 0.62, 0.5, 0.35, 0.5, 12)],
    accent: [new THREE.CylinderGeometry(0.098, 0.124, 0.1, 12).translate(0.5, 0.38, 0.5)],
    colors: { body: 0xff6d00, accent: 0xfafafa, metal: 0 },
  },
  // A wooden picnic table with a bench on each side.
  picnicTable: {
    body: [
      box(0.98, 0.06, 0.5, 0.5, 0.73, 0.5),
      ...[-1, 1].map(z => box(0.98, 0.05, 0.2, 0.5, 0.43, 0.5 + z * 0.37)),
      ...[0.12, 0.88].flatMap(x => [box(0.06, 0.74, 0.06, x, 0.37, 0.36), box(0.06, 0.74, 0.06, x, 0.37, 0.64), box(0.06, 0.05, 0.86, x, 0.2, 0.5)]),
    ],
    colors: { body: 0xa9763f, metal: 0 },
  },
  hotTub: {
    body: [box(1, 0.55, 0.1, 0.5, 0.275, 0.05), box(1, 0.55, 0.1, 0.5, 0.275, 0.95), box(0.1, 0.55, 0.8, 0.05, 0.275, 0.5), box(0.1, 0.55, 0.8, 0.95, 0.275, 0.5), box(0.8, 0.1, 0.8, 0.5, 0.05, 0.5)],
    glow: [box(0.8, 0.38, 0.8, 0.5, 0.29, 0.5)],
    accent: [box(1.02, 0.04, 0.12, 0.5, 0.57, 0.05), box(1.02, 0.04, 0.12, 0.5, 0.57, 0.95), box(0.12, 0.04, 0.8, 0.05, 0.57, 0.5), box(0.12, 0.04, 0.8, 0.95, 0.57, 0.5)],
    trim: [0.3, 0.5, 0.7].map(x => ball(0.03, x, 0.48, 0.5)),
    colors: { body: 0x8a5a33, glow: 0x4fd2ff, accent: 0xf3f1ea, trim: 0xffffff, metal: 0 },
  },
};

// A couch piece. Side by side, couches join up into one long couch: the arms only go on
// the ends. `arms` says which ends get one: 'a' (the -x side) and/or 'b' (the +x side).
function couch(arms) {
  const x0 = arms.includes('a') ? 0.14 : 0, x1 = arms.includes('b') ? 0.86 : 1;
  const w = x1 - x0, cx = (x0 + x1) / 2;
  const out = {
    body: [[0.06, 0.15], [0.94, 0.15], [0.06, 0.9], [0.94, 0.9]].map(([x, z]) => box(0.06, 0.08, 0.06, x, 0.04, z)),
    accent: [box(1, 0.28, 0.82, 0.5, 0.22, 0.54), box(1, 0.56, 0.2, 0.5, 0.62, 0.2)],
    trim: [box(w - 0.02, 0.1, 0.6, cx, 0.41, 0.6), box(w - 0.02, 0.3, 0.08, cx, 0.6, 0.34)],
    colors: { body: 0x3e2a22, accent: 0x4f6fae, trim: 0x6d8cc8, metal: 0 },
  };
  for (const [side, x] of [['a', 0.07], ['b', 0.93]]) if (arms.includes(side)) out.accent.push(box(0.14, 0.5, 0.82, x, 0.4, 0.54));
  return out;
}
for (const arms of ['ab', 'a', 'b', '']) MODELS[`couch${arms}`] = couch(arms);

// A bed, two cells long: the head end (headboard and pillow) and the foot end.
function bed(foot) {
  return {
    body: [
      box(1, 0.2, 1, 0.5, 0.17, 0.5),
      ...[0.04, 0.96].map(x => box(0.07, 0.07, 0.07, x, 0.035, foot ? 0.96 : 0.04)),
      foot ? box(1, 0.5, 0.06, 0.5, 0.25, 0.97) : box(1, 0.95, 0.07, 0.5, 0.475, 0.035),
    ],
    accent: [box(0.98, 0.13, foot ? 0.93 : 0.58, 0.5, 0.39, foot ? 0.465 : 0.69)],
    trim: foot ? [box(0.94, 0.1, 0.96, 0.5, 0.33, 0.5)] : [box(0.94, 0.1, 0.94, 0.5, 0.33, 0.53), box(0.62, 0.12, 0.26, 0.5, 0.44, 0.22)],
    colors: { body: 0x7b4b2a, accent: 0x4fa3e0, trim: 0xf4f1ea, metal: 0 },
  };
}
MODELS.homePump = { ...MODELS.gasPump, colors: { body: 0x1e88e5, glow: 0xb9f6ca, accent: 0x263238, trim: 0xf5f5f5, metal: 0.3 } };
MODELS.bed = bed(false);
MODELS.bedFoot = bed(true);

const cache = {};

// The grocery store's fruit stand: tilted wooden crates piled with apples, oranges and limes.
MODELS.fruitStand = {
  body: [box(0.9, 0.35, 0.9, 0.5, 0.175, 0.5), box(0.9, 0.08, 0.42, 0.5, 0.4, 0.3), box(0.9, 0.08, 0.42, 0.5, 0.52, 0.72)],
  accent: [...Array(8)].map((_, i) => ball(0.07, 0.15 + (i % 4) * 0.23, 0.5, 0.2 + Math.floor(i / 4) * 0.15)),
  trim: [...Array(8)].map((_, i) => ball(0.07, 0.15 + (i % 4) * 0.23, 0.62, 0.64 + Math.floor(i / 4) * 0.15)),
  glow: [ball(0.05, 0.3, 0.6, 0.45), ball(0.05, 0.7, 0.6, 0.45)],
  colors: { body: 0x9c6b3c, accent: 0xe53935, trim: 0xff9800, glow: 0x9ccc65, metal: 0 },
};
// A grocery shelf: three shelves of boxes, cans and jars.
MODELS.groceryShelf = {
  body: [box(0.96, 0.04, 0.5, 0.5, 0.02, 0.5), box(0.96, 0.03, 0.5, 0.5, 0.35, 0.5), box(0.96, 0.03, 0.5, 0.5, 0.68, 0.5), box(0.96, 1, 0.04, 0.5, 0.5, 0.27), box(0.04, 1, 0.5, 0.04, 0.5, 0.5), box(0.04, 1, 0.5, 0.96, 0.5, 0.5)],
  accent: [0.15, 0.4, 0.65].flatMap(x => [box(0.16, 0.24, 0.12, x, 0.16, 0.55), box(0.16, 0.22, 0.12, x + 0.12, 0.8, 0.55)]),
  trim: [0.2, 0.36, 0.52, 0.68, 0.84].map(x => cyl(0.05, 0.05, 0.13, x, 0.43, 0.6, 10)),
  glow: [0.25, 0.75].map(x => box(0.3, 0.2, 0.1, x, 0.47, 0.42)),
  colors: { body: 0xeeeeee, accent: 0xe53935, trim: 0x1e88e5, glow: 0xffd54f, metal: 0.2 },
};

// ---------- Casa Fiesta and Snip & Style ----------
// Papel picado: a string of bright paper flags across the ceiling (they flutter: see the glow).
const flag = (x, i) => box(0.15, 0.17, 0.008, x, 0.83 - (i % 2) * 0.01, 0.5);
MODELS.papelPicado = {
  body: [box(1, 0.012, 0.012, 0.5, 0.93, 0.5)],
  accent: [0.1, 0.5, 0.9].map((x, i) => flag(x, i)),
  trim: [0.3, 0.7].map((x, i) => flag(x, i + 1)),
  glow: [box(0.04, 0.04, 0.012, 0.2, 0.92, 0.5), box(0.04, 0.04, 0.012, 0.6, 0.92, 0.5)],
  colors: { body: 0xffffff, accent: 0xec407a, trim: 0x26c6da, glow: 0xffd54f, metal: 0 },
};
// A star piñata hanging from the ceiling: a round middle with five bright points and tassels.
MODELS.pinata = {
  body: [ball(0.16, 0.5, 0.55, 0.5)],
  accent: [0, 1, 2, 3, 4].map(i => new THREE.ConeGeometry(0.07, 0.22, 8).translate(0, 0.2, 0).rotateZ((i / 5) * Math.PI * 2).translate(0.5, 0.55, 0.5)),
  trim: [0, 1, 2, 3, 4].map(i => box(0.03, 0.12, 0.03, 0.5 + Math.sin((i / 5) * Math.PI * 2) * 0.33, 0.55 - Math.cos((i / 5) * Math.PI * 2) * 0.33 - 0.04, 0.5)),
  glow: [cyl(0.006, 0.006, 0.3, 0.5, 0.85, 0.5, 4)],
  colors: { body: 0xff4081, accent: 0xffd54f, trim: 0x26c6da, glow: 0xffffff, metal: 0 },
};
// A cactus in a clay pot, with a pink flower on top.
MODELS.cactusPot = {
  body: [cyl(0.2, 0.15, 0.28, 0.5, 0.14, 0.5, 12), cyl(0.22, 0.22, 0.05, 0.5, 0.3, 0.5, 12)],
  accent: [cyl(0.09, 0.09, 0.5, 0.5, 0.55, 0.5, 8), ball(0.09, 0.5, 0.8, 0.5), cyl(0.05, 0.05, 0.16, 0.36, 0.55, 0.5, 8), cyl(0.05, 0.05, 0.14, 0.31, 0.66, 0.5, 8), cyl(0.05, 0.05, 0.14, 0.64, 0.5, 0.5, 8), cyl(0.05, 0.05, 0.12, 0.69, 0.6, 0.5, 8)],
  trim: [cyl(0.2, 0.2, 0.02, 0.5, 0.32, 0.5, 12)],
  glow: [ball(0.05, 0.5, 0.9, 0.5)],
  colors: { body: 0xc1693c, accent: 0x43a047, trim: 0x6d4c33, glow: 0xff80ab, metal: 0 },
};
// A salon chair: a shiny pump base, a comfy pink seat, a tall back and armrests (it faces +z,
// like the chair).
MODELS.salonChair = {
  body: [box(0.6, 0.12, 0.6, 0.5, 0.44, 0.5), box(0.6, 0.6, 0.1, 0.5, 0.78, 0.18), box(0.08, 0.1, 0.5, 0.17, 0.62, 0.5), box(0.08, 0.1, 0.5, 0.83, 0.62, 0.5)],
  trim: [cyl(0.3, 0.3, 0.04, 0.5, 0.02, 0.5, 16), cyl(0.06, 0.06, 0.36, 0.5, 0.2, 0.5, 10), box(0.5, 0.04, 0.12, 0.5, 0.1, 0.8)],
  accent: [box(0.08, 0.2, 0.08, 0.17, 0.5, 0.7), box(0.08, 0.2, 0.08, 0.83, 0.5, 0.7), box(0.3, 0.12, 0.06, 0.5, 1.14, 0.16)],
  colors: { body: 0xf06292, trim: 0xcfd8dc, accent: 0xb0bec5, metal: 0.6 },
};

// ---------- Fun Land ----------
// A ride's gate: a little turnstile with a striped post and a flag on top.
MODELS.rideGate = {
  body: [box(0.12, 1.0, 0.12, 0.15, 0.5, 0.5), box(0.12, 1.0, 0.12, 0.85, 0.5, 0.5)],
  accent: [box(0.7, 0.08, 0.06, 0.5, 0.75, 0.5), box(0.7, 0.08, 0.06, 0.5, 0.45, 0.5)],
  trim: [cyl(0.015, 0.015, 0.5, 0.15, 1.25, 0.5, 5)],
  glow: [box(0.25, 0.16, 0.01, 0.28, 1.4, 0.5)],
  colors: { body: 0xe53935, accent: 0xfdd835, trim: 0x9e9e9e, glow: 0xffeb3b, metal: 0.3 },
};

// ---------- The Loop Express ----------
// A ticket machine: a blue post with a big glowing screen and a red button (catch the train!).
MODELS.trainStop = {
  body: [box(0.4, 1.3, 0.3, 0.5, 0.65, 0.5), box(0.6, 0.5, 0.36, 0.5, 1.45, 0.5)],
  glow: [box(0.5, 0.36, 0.02, 0.5, 1.47, 0.68), box(0.5, 0.36, 0.02, 0.5, 1.47, 0.32)],
  accent: [new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10).rotateX(Math.PI / 2).translate(0.5, 1.0, 0.66)],
  trim: [box(0.5, 0.06, 0.4, 0.5, 0.03, 0.5)],
  colors: { body: 0x1565c0, glow: 0xbbe6ff, accent: 0xe53935, trim: 0x9e9e9e, metal: 0.3 },
};

// A lever (for a drawbridge): a stone base, a wooden handle with a red knob, tipped back.
MODELS.lever = {
  body: [box(0.4, 0.14, 0.4, 0.5, 0.07, 0.5)],
  trim: [new THREE.CylinderGeometry(0.035, 0.035, 0.75, 8).translate(0, 0.37, 0).rotateX(-0.45).translate(0.5, 0.12, 0.5)],
  accent: [new THREE.SphereGeometry(0.08, 10, 8).translate(0, 0.75, 0).rotateX(-0.45).translate(0.5, 0.12, 0.5)],
  colors: { body: 0x8a8f96, trim: 0x8d6e63, accent: 0xe53935, metal: 0.2 },
};

// Stairs: four steps rising toward -z (the low step at the front, +z), with a yellow edge on
// each step so you can see them.
MODELS.stairs = {
  body: [0, 1, 2, 3].map(i => box(1, 0.25, 1 - i * 0.25, 0.5, i * 0.25 + 0.125, (1 - i * 0.25) / 2)),
  accent: [0, 1, 2, 3].map(i => box(1, 0.02, 0.06, 0.5, (i + 1) * 0.25 + 0.005, 1 - i * 0.25 - 0.03)),
  colors: { body: 0xb0b4b8, accent: 0xfdd835, metal: 0 },
};
// The Salt Lake Temple's steps: the same, in its pale stone (and no yellow edges).
MODELS.graniteSteps = {
  body: [0, 1, 2, 3].map(i => box(1, 0.25, 1 - i * 0.25, 0.5, i * 0.25 + 0.125, (1 - i * 0.25) / 2)),
  accent: [0, 1, 2, 3].map(i => box(1, 0.02, 0.06, 0.5, (i + 1) * 0.25 + 0.005, 1 - i * 0.25 - 0.03)),
  colors: { body: 0xaaa9a3, accent: 0x77766f, metal: 0 },
};

// ---------- The slide ----------
// A shiny chute sloping down toward +z (from the top of its block at the back to the bottom at
// the front), with low sides. Lined up in a staircase, they make one long slide.
MODELS.slide = {
  body: [new THREE.BoxGeometry(0.8, 0.05, 1.42).rotateX(Math.PI / 4).translate(0.5, 0.5, 0.5)],
  accent: [-0.42, 0.42].map(x => new THREE.BoxGeometry(0.06, 0.2, 1.42).rotateX(Math.PI / 4).translate(0.5 + x, 0.58, 0.58)),
  colors: { body: 0xffca28, accent: 0xe53935, metal: 0.3 },
};

// ---------- The church ----------
// A pew: a long wooden bench with a tall back (it faces +z), sides at the ends. Pews side by side
// make a long row.
MODELS.pew = {
  body: [box(1, 0.07, 0.5, 0.5, 0.42, 0.5), box(1, 0.5, 0.06, 0.5, 0.72, 0.22), box(1, 0.05, 0.1, 0.5, 0.98, 0.21), box(1, 0.3, 0.04, 0.5, 0.2, 0.3)],
  accent: [box(1, 0.04, 0.42, 0.5, 0.47, 0.52)], // (a soft cushion)
  colors: { body: 0x8d5a34, accent: 0x6a1b9a, metal: 0 },
};
// The pulpit: a wooden stand with a sloping top, and a little microphone.
MODELS.pulpit = {
  body: [box(0.66, 1, 0.5, 0.5, 0.5, 0.45), box(0.74, 0.06, 0.4, 0.5, 1.03, 0.6)],
  trim: [box(0.74, 0.05, 0.56, 0.5, 0.03, 0.45), box(0.5, 0.04, 0.02, 0.5, 0.7, 0.71)],
  accent: [cyl(0.008, 0.008, 0.3, 0.5, 1.22, 0.45, 5), ball(0.03, 0.5, 1.37, 0.47)],
  colors: { body: 0x8d5a34, trim: 0x5d3a1f, accent: 0x37474f, metal: 0.3 },
};
// The organ: a wooden console with two keyboards, and tall shiny pipes behind it.
MODELS.organ = {
  body: [box(0.96, 0.75, 0.55, 0.5, 0.375, 0.68), box(0.96, 0.4, 0.12, 0.5, 0.95, 0.9)],
  accent: [box(0.84, 0.03, 0.14, 0.5, 0.76, 0.4), box(0.84, 0.03, 0.12, 0.5, 0.84, 0.47)], // (the keys)
  trim: [...Array(7)].map((_, i) => {
    const h = 1.7 - Math.abs(3 - i) * 0.15; // (tallest in the middle)
    return cyl(0.045, 0.045, h, 0.14 + i * 0.12, 0.75 + h / 2, 0.92, 10);
  }),
  glow: [box(0.84, 0.012, 0.13, 0.5, 0.78, 0.4)],
  colors: { body: 0x6d4c33, accent: 0xfafafa, trim: 0xd4af37, glow: 0x222222, metal: 0.55 },
};
// The sacrament table: a table with a white cloth over it.
MODELS.sacramentTable = {
  body: [...[[0.08, 0.2], [0.92, 0.2], [0.08, 0.8], [0.92, 0.8]].map(([x, z]) => box(0.06, 0.74, 0.06, x, 0.37, z))],
  accent: [box(1, 0.04, 0.72, 0.5, 0.76, 0.5), box(1, 0.4, 0.02, 0.5, 0.58, 0.14), box(1, 0.4, 0.02, 0.5, 0.58, 0.86)],
  colors: { body: 0x6d4c33, accent: 0xffffff, metal: 0 },
};
// The steeple's spire: tall, white and slender, standing on a 2 x 2 tower (it's centered on the
// corner of its block, so it covers all four).
MODELS.spire = {
  body: [box(1.6, 1, 1.6, 1, 0.5, 1), box(1.2, 1.2, 1.2, 1, 1.6, 1), new THREE.ConeGeometry(0.62, 6.5, 8).translate(1, 5.45, 1)],
  trim: [box(1.7, 0.12, 1.7, 1, 1.02, 1), box(1.3, 0.1, 1.3, 1, 2.2, 1)],
  colors: { body: 0xffffff, trim: 0xeceff1, metal: 0 },
};

// ---------- Crops (the garden) ----------
// Four looks for each: 0 seeds in a little mound of soil, 1 a sprout, 2 growing, 3 ripe.
// body: the soil, accent: the leaves and stems, trim: the carrots, berries, pumpkin or petals,
// glow: the sunflower's middle. (Just watered, the soil is darker: see world.js.)
const soil = () => [box(0.76, 0.06, 0.76, 0.5, 0.03, 0.5), box(0.6, 0.04, 0.6, 0.5, 0.08, 0.5)];
const seeds = () => [[0.35, 0.4], [0.62, 0.36], [0.45, 0.64], [0.66, 0.62]].map(([x, z]) => ball(0.025, x, 0.1, z));
const sprout = (x, z, h) => [cyl(0.012, 0.015, h, x, 0.1 + h / 2, z, 5), box(0.09, 0.012, 0.045, x - 0.04, 0.1 + h, z), box(0.09, 0.012, 0.045, x + 0.04, 0.1 + h * 0.85, z)];
// A tuft of leaves: three thin cones leaning out.
const leafTuft = (x, z, h) => [-0.35, 0, 0.35].map((a, i) => new THREE.ConeGeometry(0.035, h, 4).translate(0, h / 2, 0).rotateZ(a).rotateY(i * 1.1).translate(x, 0.1, z));
const CROP_COLORS = {
  carrot: { body: 0x6d4c33, accent: 0x43a047, trim: 0xff7a1a, metal: 0 },
  strawberry: { body: 0x6d4c33, accent: 0x2e7d32, trim: 0xe53935, glow: 0xfff59d, metal: 0 },
  sunflowerCrop: { body: 0x6d4c33, accent: 0x4caf50, trim: 0xffd600, glow: 0x5d4037, metal: 0 },
  pumpkinCrop: { body: 0x6d4c33, accent: 0x388e3c, trim: 0xf57c00, metal: 0 },
};
const SPOTS = [[0.33, 0.33], [0.67, 0.33], [0.33, 0.67], [0.67, 0.67]];
const CROPS = {
  carrot: [
    { body: soil(), trim: seeds() },
    { body: soil(), accent: SPOTS.flatMap(([x, z]) => sprout(x, z, 0.08)) },
    { body: soil(), accent: SPOTS.flatMap(([x, z]) => leafTuft(x, z, 0.2)) },
    { body: soil(), accent: SPOTS.flatMap(([x, z]) => leafTuft(x, z, 0.32)), trim: SPOTS.map(([x, z]) => cyl(0.085, 0.05, 0.11, x, 0.145, z, 10)) },
  ],
  strawberry: [
    { body: soil(), trim: seeds() },
    { body: soil(), accent: SPOTS.flatMap(([x, z]) => sprout(x, z, 0.08)) },
    { body: soil(), accent: [ball(0.2, 0.5, 0.18, 0.5).scale(1, 0.6, 1), ball(0.13, 0.32, 0.16, 0.66), ball(0.13, 0.68, 0.16, 0.34)] },
    {
      body: soil(),
      accent: [ball(0.24, 0.5, 0.2, 0.5).scale(1, 0.65, 1), ball(0.15, 0.3, 0.17, 0.68), ball(0.15, 0.7, 0.17, 0.32), ball(0.14, 0.7, 0.16, 0.7)],
      trim: [[0.28, 0.2, 0.42], [0.72, 0.18, 0.55], [0.5, 0.2, 0.76], [0.42, 0.22, 0.25], [0.62, 0.3, 0.42], [0.36, 0.28, 0.6], [0.78, 0.15, 0.78]].map(([x, y, z]) => new THREE.ConeGeometry(0.05, 0.09, 8).rotateX(Math.PI).translate(x, y, z)),
      glow: [[0.28, 0.25, 0.42], [0.72, 0.23, 0.55], [0.5, 0.25, 0.76]].map(([x, y, z]) => ball(0.008, x + 0.03, y, z + 0.03)),
    },
  ],
  sunflowerCrop: [
    { body: soil(), trim: seeds() },
    { body: soil(), accent: sprout(0.5, 0.5, 0.14) },
    { body: soil(), accent: [cyl(0.025, 0.03, 0.5, 0.5, 0.35, 0.5, 6), box(0.16, 0.015, 0.07, 0.42, 0.3, 0.5), box(0.16, 0.015, 0.07, 0.58, 0.45, 0.5)], trim: [ball(0.06, 0.5, 0.62, 0.5)] },
    {
      body: soil(),
      accent: [cyl(0.03, 0.035, 0.85, 0.5, 0.52, 0.5, 6), box(0.2, 0.02, 0.09, 0.4, 0.4, 0.5), box(0.2, 0.02, 0.09, 0.6, 0.6, 0.5)],
      trim: [...Array(12)].map((_, i) => box(0.1, 0.05, 0.02, 0.5 + Math.cos(i * Math.PI / 6) * 0.15, 0.9 + Math.sin(i * Math.PI / 6) * 0.15, 0.53)),
      glow: [new THREE.CylinderGeometry(0.1, 0.1, 0.04, 14).rotateX(Math.PI / 2).translate(0.5, 0.9, 0.55)],
    },
  ],
  pumpkinCrop: [
    { body: soil(), trim: seeds() },
    { body: soil(), accent: sprout(0.5, 0.5, 0.1) },
    { body: soil(), accent: [box(0.6, 0.02, 0.05, 0.5, 0.11, 0.5), ...[0.3, 0.55, 0.75].map(x => ball(0.08, x, 0.15, 0.5).scale(1, 0.4, 1).translate(0, 0.09, 0))], trim: [ball(0.08, 0.5, 0.17, 0.62)] },
    {
      body: soil(),
      accent: [box(0.7, 0.02, 0.05, 0.5, 0.11, 0.25), ...[0.2, 0.8].map(x => ball(0.1, x, 0.15, 0.25).scale(1, 0.4, 1).translate(0, 0.09, 0)), cyl(0.03, 0.04, 0.12, 0.5, 0.66, 0.55, 6)],
      trim: [0, 1, 2, 3].map(i => new THREE.SphereGeometry(0.26, 12, 9).scale(0.75, 0.82, 1.2).rotateY(i * Math.PI / 4).translate(0.5, 0.36, 0.55)),
    },
  ],
};
for (const [name, stages] of Object.entries(CROPS)) {
  stages.forEach((parts, i) => (MODELS[`${name}${i}`] = { ...parts, colors: CROP_COLORS[name] }));
  MODELS[name] = MODELS[`${name}3`]; // (its picture in the item menu: all grown)
}

// A shape drawn with several materials is drawn once for each of its parts. Since v0.87, the
// parts that share a material are joined into one (a grass block was 6 draws: 4 sides, top and
// bottom; now 3), and parts with nothing in them are dropped (most models have no glowing part,
// and an empty part still cost nearly as much as a full one). Same look: only the order the
// triangles are listed in changes. (Changes the shape it's given: give it its own copy. The world's blocks and people use it.)
export function fewerParts(geometry, materials) {
  if (!Array.isArray(materials) || !geometry.groups.length) return;
  const first = new Map(); // material -> the first slot it's in
  materials.forEach((m, i) => first.has(m) || first.set(m, i));
  const parts = geometry.groups.filter(g => g.count > 0).map(g => ({ ...g, slot: first.get(materials[g.materialIndex]) }));
  const slots = [...new Set(parts.map(p => p.slot))].sort((a, b) => a - b);
  if (slots.length === geometry.groups.length) return; // (nothing to join or drop)
  const index = geometry.index, vertices = geometry.attributes.position.count;
  const total = parts.reduce((n, p) => n + p.count, 0);
  const out = vertices > 65535 ? new Uint32Array(total) : new Uint16Array(total);
  let at = 0;
  geometry.clearGroups();
  for (const slot of slots) {
    const start = at;
    for (const p of parts) {
      if (p.slot !== slot) continue;
      for (let i = p.start; i < p.start + p.count; i++) out[at++] = index ? index.getX(i) : i;
    }
    geometry.addGroup(start, at - start, slot);
  }
  geometry.setIndex(new THREE.BufferAttribute(out, 1));
}

// A part with nothing in it: its group draws nothing (and fewerParts drops it).
function emptyPart() {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(0), size));
  return g;
}

export const PARTS = ['body', 'glow', 'accent', 'trim'];

// One geometry per model, with a group for each part: 0 body, 1 glow, 2 accent, 3 trim.
export function modelGeometry(name) {
  if (cache[name]) return cache[name];
  const m = MODELS[name];
  const parts = [];
  for (const key of PARTS) {
    const geos = (m[key] || []).map(g => g.index ? g.toNonIndexed() : g);
    if (key === 'glow' && m.glowColors) {
      // Give each bulb its own color.
      geos.forEach((g, i) => {
        const c = new THREE.Color(m.glowColors[i % m.glowColors.length]);
        const colors = new Float32Array(g.attributes.position.count * 3);
        for (let j = 0; j < colors.length; j += 3) colors.set([c.r, c.g, c.b], j);
        g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      });
    } else {
      for (const g of geos) {
        const colors = new Float32Array(g.attributes.position.count * 3).fill(1);
        g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      }
    }
    // An empty part still needs a group so the material slots line up.
    parts.push(geos.length ? mergeGeometries(geos) : emptyPart());
  }
  cache[name] = mergeGeometries(parts, true);
  return cache[name];
}

// Materials for the four parts. The glowing part ignores lighting so it always shines.
// Furniture (no metal) is soft and matte, like wood and fabric.
export function modelMaterials(name) {
  const c = MODELS[name].colors;
  const soft = c.metal === 0;
  const body = new THREE.MeshStandardMaterial({ color: c.body, roughness: soft ? 0.75 : 0.45, metalness: c.metal ?? 0.3 });
  const glow = new THREE.MeshBasicMaterial({ color: c.glow ?? 0xffffff, vertexColors: true, toneMapped: true });
  glow.userData.baseColor = new THREE.Color(c.glow ?? 0xffffff);
  const accent = new THREE.MeshStandardMaterial({ color: c.accent ?? c.body, roughness: c.accentMetal ? 0.3 : soft ? 0.9 : 0.6, metalness: c.accentMetal ?? (soft ? 0 : 0.1) });
  const trim = new THREE.MeshStandardMaterial({ color: c.trim ?? c.accent ?? c.body, roughness: soft ? 0.85 : 0.6, metalness: 0 });
  return [body, glow, accent, trim];
}
