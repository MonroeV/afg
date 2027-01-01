// The gas pumps people have at home (since v1.43), on your screen: how full each one is, the news
// from the gas truck (it can't get there, it's on its way, all full), and the trucks on the map.
// And the hose from the truck to whatever it's filling up (since v1.83). The rules are in
// shared/gastrucks.js.
import * as THREE from 'three';
import { HOME_TANKS } from './shared/gastrucks.js';

const ALONG = 18, ROUND = 6, THICK = 0.075; // the hose: how many bits long, its sides, and how fat

// A hose, hanging from the side of a truck to somebody's hands, or to the filler pipe. Made once for
// each truck, and bent into shape again as it moves.
class Hose {
  constructor(scene) {
    const index = [];
    for (let i = 0; i < ALONG; i++) for (let j = 0; j < ROUND; j++) {
      const a = i * ROUND + j, b = i * ROUND + ((j + 1) % ROUND);
      index.push(a, b, a + ROUND, b, b + ROUND, a + ROUND);
    }
    const n = (ALONG + 1) * ROUND * 3, geometry = new THREE.BufferGeometry();
    this.at = new THREE.BufferAttribute(new Float32Array(n), 3);
    this.out = new THREE.BufferAttribute(new Float32Array(n), 3);
    geometry.setAttribute('position', this.at);
    geometry.setAttribute('normal', this.out);
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0xf9a825, roughness: 0.6, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; // (it's only there while it's in use)
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.truck = this.npc = 0;
    this.end = new THREE.Vector3(); // (where it goes on)
  }

  bend(x0, y0, z0, x1, y1, z1) {
    const dx = x1 - x0, dz = z1 - z0, far = Math.hypot(dx, dz) || 1, sx = -dz / far, sz = dx / far, sag = 0.5 + far * 0.12;
    const slope = (y1 - y0) / far;
    for (let i = 0, k = 0; i <= ALONG; i++) {
      const t = i / ALONG, x = x0 + dx * t, z = z0 + dz * t, y = Math.max(THICK + 0.07, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t));
      // (Square across the way it's going: sideways, and up-and-back.)
      const lean = slope - (sag * 4 * (1 - 2 * t)) / far, l = Math.hypot(1, lean), ux = (-lean * dx) / far / l, uy = 1 / l, uz = (-lean * dz) / far / l;
      for (let j = 0; j < ROUND; j++, k++) {
        const a = (j / ROUND) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), nx = sx * c + ux * s, ny = uy * s, nz = sz * c + uz * s;
        this.at.setXYZ(k, x + nx * THICK, y + ny * THICK, z + nz * THICK);
        this.out.setXYZ(k, nx, ny, nz);
      }
    }
    this.at.needsUpdate = this.out.needsUpdate = true;
  }
}

export class GasPumps {
  // guide(spot): shows the way there ({ x, z, icon, what }); forget(): stops showing it.
  // npcs: the town's people, by number (the hose is in the helper's hands).
  constructor({ scene, npcs, sounds, toast, chat, guide, forget, words }) {
    Object.assign(this, { scene, npcs, sounds, toast, chat, guide, forget, words });
    this.hoses = [];
    this.pumps = new Map(); // "x,y,z" -> { fuel (in tanks), stuck: [x, z] or null }
    this.marks = [0, 1].map(() => ({ x: 0, z: 0, icon: '🚛', near: true }));
    this.timer = 0;
    this.guiding = ''; // (the pump we're showing the way to the end of the road for)
  }

  set(list) {
    this.pumps.clear();
    for (const [x, y, z, fuel, sx, sz] of list || []) this.pumps.set(`${x},${y},${z}`, { fuel, stuck: sx === undefined ? null : [sx, sz] });
    // (There's a road now, or no pump any more: no need to show the way.)
    if (this.guiding && !this.pumps.get(this.guiding)?.stuck) {
      this.guiding = '';
      this.forget();
    }
  }

  at(x, y, z) {
    return this.pumps.get(`${x},${y},${z}`) || null;
  }

  gauge({ fuel }) {
    const bars = Math.ceil((fuel / HOME_TANKS) * 6 - 0.01);
    return `⛽ ${'▮'.repeat(bars)}${'▯'.repeat(6 - bars)}`;
  }

  hint(x, y, z) {
    const p = this.at(x, y, z);
    if (!p) return '⛽ Gas pump';
    return `${this.gauge(p)} ${p.stuck ? '· No road: the gas truck can\'t get here' : p.fuel < 0.01 ? '· Empty: the gas truck is coming' : '· 🚗 Right-click to fill up'}`;
  }

  // News about your own pump. at: where the road to it stops.
  note({ what, x, y, z, at }) {
    if (what === 'stuck' && at) {
      this.sounds.tone(320, 160, 0.4, 0.25, 'triangle');
      this.toast('🚛 The gas truck can\'t reach your pump. Build a road to it.');
      this.chat(`🚛❌ The gas truck can't get to your pump! The road stops${this.words(at[0], at[1])}. Follow the arrow and build a road (3 wide) from there to your pump. 🛣️🔨`);
      this.guiding = `${x},${y},${z}`;
      this.guide({ x: at[0], z: at[1], icon: '🛣️', what: 'Build a road to your pump' });
      return;
    }
    this.sounds.coin();
    this.toast(what === 'full' ? '⛽ Your pump is full again!' : '🛣️ The road works! The gas truck is coming.');
  }

  // The hoses that are out when you join: [[truck, who's got it, [x, y, z]]].
  setHoses(list) {
    for (const h of this.hoses) this.reel(h);
    for (const [id, npc, at] of list || []) this.hose({ id, npc, at });
  }

  // A hose comes out of a truck (npc: in whose hands), or goes back in (0).
  hose({ id, npc, at }) {
    let h = this.hoses.find(o => o.truck === id);
    if (!npc) return h && this.reel(h);
    h ??= this.hoses.find(o => !o.truck);
    if (!h) this.hoses.push(h = new Hose(this.scene));
    h.truck = id;
    h.npc = npc;
    h.end.fromArray(at);
  }

  reel(h) {
    h.truck = h.npc = 0;
    h.mesh.visible = false;
  }

  // From the side of the truck to the helper's hands, or, once they're there, to what it's filling.
  hang(h, cars) {
    const car = cars.list.get(h.truck), who = this.npcs.get(h.npc);
    h.mesh.visible = !!car && !!who;
    if (!h.mesh.visible) return;
    const cos = Math.cos(car.h), sin = Math.sin(car.h), side = (h.end.x - car.pos.x) * cos - (h.end.z - car.pos.z) * sin < 0 ? -1 : 1;
    const out = side * (car.spec.width / 2 - 0.05), back = 0.5, x = car.pos.x + out * cos + back * sin, z = car.pos.z - out * sin + back * cos, y = car.pos.y + car.spec.ride + 0.35;
    const there = who.pos.distanceToSquared(h.end) < 2.6 && who.speed < 0.3;
    if (there) h.bend(x, y, z, h.end.x, h.end.y, h.end.z);
    else h.bend(x, y, z, who.pos.x - Math.sin(who.yaw) * 0.35, who.pos.y + 0.95, who.pos.z - Math.cos(who.yaw) * 0.35);
  }

  // The hoses; and now and then, where the trucks are, for the map.
  update(dt, cars, minimap) {
    for (const h of this.hoses) if (h.truck) this.hang(h, cars);
    if ((this.timer -= dt) > 0) return;
    this.timer = 0.2;
    const on = minimap.trucks;
    on.length = 0;
    for (const car of cars.list.values()) {
      if (car.kind !== 'tanker' || on.length >= this.marks.length) continue;
      const m = this.marks[on.length];
      m.x = car.pos.x;
      m.z = car.pos.z;
      on.push(m);
    }
  }
}
