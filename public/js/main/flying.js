// Things flying through the air, snowballs and sleds (part of main.js: see SPLIT-PLAN.md).
import * as THREE from 'three';
import { isCrop, isSnowyAt } from '../shared/blocks.js';
import { g, $ } from './g.js';

// Water balloons (thrown by anyone: every game works out who gets splashed) and balloons
// that were let go (they float up and away, then pop).

export const flying = [];
let balloonGeo;
export function startFlying() {
  balloonGeo = new THREE.SphereGeometry(0.14, 12, 9).scale(1, 1.15, 1);
}
const BALLOON_COLORS = ['#42a5f5', '#ec407a', '#66bb6a', '#ffca28', '#ab47bc', '#ff7043'];

export function launchWater(p, v, color, by) {
  const mesh = new THREE.Mesh(balloonGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.15, transparent: true, opacity: 0.9 }));
  mesh.position.copy(p);
  g.scene.add(mesh);
  flying.push({ kind: 'water', mesh, pos: p.clone(), vel: v.clone(), by, age: 0, color });
}

// Snowballs and sledding: in winter (when there's snow all over), and up north any time.

const SNOW_COLOR = '#f4f8ff'; // (a snowball: thrown like a water balloon, but white)
export let sledding = false;

function snowyHere() {
  return !!g.seasonLook?.winter || isSnowyAt(g.player.pos.x, g.player.pos.z);
}

export function throwSnowball() {
  if (!snowyHere()) return g.hud.toast('❄️ You need snow for that. Go up north!');
  const p = g.eye.clone().addScaledVector(g.lookDir, 0.6);
  p.y -= 0.15;
  const v = g.lookDir.clone().multiplyScalar(18).add(new THREE.Vector3(0, 2.5, 0)).addScaledVector(g.player.vel, 0.5);
  launchWater(p, v, SNOW_COLOR, g.myId);
  const r = n => Math.round(n * 100) / 100;
  g.net.send({ t: 'throw', p: [r(p.x), r(p.y), r(p.z)], v: [r(v.x), r(v.y), r(v.z)], color: SNOW_COLOR });
  g.sounds.swing();
}

// The Watering Can: a shower of water where you're pointing, and (on the server) the crops in a
// little patch round there are watered.
export function waterPlants() {
  const cell = g.hit && (g.hit.ground || !isCrop(g.hit.value) ? g.hit.place : g.hit.block);
  if (!cell || g.eye.distanceTo(new THREE.Vector3(cell[0] + 0.5, cell[1] + 0.5, cell[2] + 0.5)) > 6.5) return g.hud.toast('💧 Point at a plant close by.');
  for (let i = 0; i < 3; i++) g.effects.splash(cell[0] + 0.2 + Math.random() * 0.6, cell[1] + 0.5, cell[2] + 0.2 + Math.random() * 0.6);
  g.sounds.noiseHit(1200, 0.35, 0.25, 'highpass');
  g.net.send({ t: 'water', x: cell[0], y: cell[1], z: cell[2] });
}

// Hop on your sled (or off again). It slides like skis (downhill gets faster and faster; W steers
// toward where you look, S slows down) and you sit on it. Space hops off.
export function sled(on = !sledding) {
  if (on && (g.riding() || g.sleeping || g.seated)) return;
  if (on && !(g.player.onGround && snowyHere())) return g.hud.toast('🛷 You need snow to sled. Go up north!');
  sledding = on;
  g.player.vel.y = 0;
  if (on) g.sounds.whoosh?.();
}

export function throwWaterBalloon() {
  const color = BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)];
  const p = g.eye.clone().addScaledVector(g.lookDir, 0.6);
  p.y -= 0.15;
  const v = g.lookDir.clone().multiplyScalar(17).add(new THREE.Vector3(0, 2.5, 0)).addScaledVector(g.player.vel, 0.5);
  launchWater(p, v, color, g.myId);
  const r = n => Math.round(n * 100) / 100;
  g.net.send({ t: 'throw', p: [r(p.x), r(p.y), r(p.z)], v: [r(v.x), r(v.y), r(v.z)], color });
  g.sounds.swing();
}

export function letBalloonGo(x, y, z, color) {
  const balloon = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10).scale(1, 1.2, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.25 }));
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.2, 4).translate(0, -0.9, 0), new THREE.MeshBasicMaterial({ color: 0xeeeeee }));
  balloon.add(ball, string);
  balloon.position.set(x, y, z);
  g.scene.add(balloon);
  flying.push({ kind: 'float', mesh: balloon, pos: balloon.position, vel: new THREE.Vector3(0, 1.8, 0), age: 0, seed: Math.random() * 10, color });
}

// Is a point inside someone standing at `feet`?
const touches = (p, feet, crouch = false) => Math.abs(p.x - feet.x) < 0.45 && Math.abs(p.z - feet.z) < 0.45 && p.y > feet.y - 0.1 && p.y < feet.y + (crouch ? 1.5 : 1.9);

export function updateFlying(dt) {
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i];
    f.age += dt;
    let done = false;
    if (f.kind === 'float') {
      f.pos.x += Math.sin(f.age * 1.3 + f.seed) * 0.4 * dt;
      f.pos.y += f.vel.y * dt;
      f.mesh.rotation.z = Math.sin(f.age * 1.7 + f.seed) * 0.12;
      if (f.age > 9) {
        done = true;
        g.sounds.pop();
        g.effects.sparkle(f.pos.x, f.pos.y, f.pos.z, 12);
      }
    } else {
      f.vel.y -= 20 * dt;
      const steps = Math.max(1, Math.ceil((f.vel.length() * dt) / 0.2));
      for (let s = 0; s < steps && !done; s++) {
        f.pos.addScaledVector(f.vel, dt / steps);
        if (g.teleportBalloon(f)) continue;
        if (g.world.isSolid(Math.floor(f.pos.x), Math.floor(f.pos.y), Math.floor(f.pos.z))) done = true;
        else if (f.by !== g.myId && !g.riding() && touches(f.pos, g.player.pos, g.player.crouching)) {
          done = true;
          splashed(f.by, f.color === SNOW_COLOR);
        } else if ([...g.avatars.list.values(), ...g.npcs.values()].some(a => a.id !== f.by && !a.seat && touches(f.pos, a.pos))) done = true;
      }
      f.mesh.position.copy(f.pos);
      if (done || f.age > 6) {
        done = true;
        const c = new THREE.Color(f.color);
        if (f.color === SNOW_COLOR) {
          // A snowball: a white puff.
          for (let k = 0; k < 6; k++) g.effects.powder(f.pos.x, Math.max(0.1, f.pos.y), f.pos.z, 1.2);
          g.sounds.noiseHit?.(900, 0.12, 0.25 * g.loudness(f.pos.x, f.pos.y, f.pos.z, 30));
        } else {
          g.effects.splash(f.pos.x, Math.max(0.1, f.pos.y), f.pos.z, [0.4 + c.r * 0.3, 0.6 + c.g * 0.3, 0.9 + c.b * 0.1]);
          g.sounds.splash(g.loudness(f.pos.x, f.pos.y, f.pos.z, 30));
        }
      }
    }
    if (done) {
      g.scene.remove(f.mesh);
      flying.splice(i, 1);
    }
  }
}

// We got hit by somebody's water balloon!
function splashed(by, snow = false) {
  const el = $('splash');
  el.classList.toggle('snow', snow);
  el.classList.remove('show');
  void el.offsetWidth; // restart the animation
  el.classList.add('show');
  g.sounds.splash(1.2);
  const who = (g.avatars.list.get(by) || g.npcs.get(by))?.name; // (the people in town throw them back)
  if (snow) g.hud.toast(who ? `❄️ SPLAT! ${who} got you!` : '❄️ SPLAT!');
  else g.hud.toast(who ? `💦 SPLASH! ${who} got you!` : '💦 SPLASH!');
  g.net.send({ t: 'splashed', by });
}
