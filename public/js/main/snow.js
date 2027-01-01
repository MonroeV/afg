// Snow, skis and hot tubs (part of main.js: see SPLIT-PLAN.md).
import * as THREE from 'three';
import { BLOCKS, blockId, SNOW_LINE } from '../shared/blocks.js';
import { g } from './g.js';

// Snowflakes drift down around you up in the snowy country, skis throw up powder, and hot tubs
// bubble.

let snowfall;
export function startSnow() {
  const n = 700, pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pos[i] = (Math.random() - 0.5) * 50;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.14, transparent: true, opacity: 0, depthWrite: false }));
  pts.frustumCulled = false;
  g.scene.add(pts);
  snowfall = pts;
}
let powderTimer = 0, fizzTimer = 0;

export function updateSnow(dt, time) {
  const c = g.camera.position, weather = g.weather;
  const cold = Math.max(0, Math.min(1, (SNOW_LINE - c.z) / 12));
  snowfall.material.opacity = cold * 0.85;
  snowfall.visible = cold > 0;
  if (cold > 0) {
    const a = snowfall.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      a[i + 1] -= dt * (1.2 + (i % 7) * 0.12);
      a[i] += Math.sin(time * 0.7 + i) * dt * 0.3;
      // (Not indoors: a flake that's under a roof goes back up to the sky.)
      if (a[i + 1] < -12 || weather?.sheltered(c.x + a[i], c.y + a[i + 1], c.z + a[i + 2])) a[i + 1] = 12 - Math.random() * 2;
    }
    snowfall.geometry.attributes.position.needsUpdate = true;
    snowfall.position.set(c.x, c.y, c.z);
  }
  // Powder spraying up behind the skis.
  powderTimer -= dt;
  if (g.player.skiing && powderTimer <= 0) {
    powderTimer = 0.05;
    g.effects.powder(g.player.pos.x, g.player.pos.y + 0.1, g.player.pos.z, Math.hypot(g.player.vel.x, g.player.vel.z) / 20);
  }
  // Bubbles in hot tubs nearby.
  fizzTimer -= dt;
  if (fizzTimer <= 0) {
    fizzTimer = 0.12;
    for (const [x, y, z] of hotTubs()) {
      if ((x - c.x) ** 2 + (z - c.z) ** 2 > 400) continue;
      g.effects.fizz(x + 0.2 + Math.random() * 0.6, y + 0.55, z + 0.2 + Math.random() * 0.6);
    }
  }
}

// Where the hot tubs are (worked out again only when the world changes: there are thousands of
// lights to look through).
let tubCache = { revision: -1, list: [] };
function hotTubs() {
  if (tubCache.revision === g.world.revision) return tubCache.list;
  const list = [];
  for (const k of g.world.lamps) {
    const [x, y, z] = k.split(',').map(Number);
    if (BLOCKS[blockId(g.world.get(x, y, z))]?.hotTub) list.push([x, y, z]);
  }
  return (tubCache = { revision: g.world.revision, list }).list;
}
