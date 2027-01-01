// Passenger jobs on your screen (since v0.95; the rules are in shared/fares.js): a 🤒 or 🙋 floating
// over everyone waiting for a ride (seen through walls, so you can find them), the same on the
// map, and once someone's in your vehicle a 📍 over where they're going. (Since v1.62 there can be
// up to 10 of them, in the Chinook or a bus: a 📍 for each place, in any order.)
// Since v1.38 they're only shown when you want them: N (or the 🤒🙋 button on the big map) turns
// them on and off. (The 📍, once someone's aboard, always shows.)
import * as THREE from 'three';
import { MAP_PLACES } from './minimap.js';

const ICONS = { sick: '🤒', taxi: '🙋' };

function emojiMaterial(emoji) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.arc(64, 64, 60, 0, Math.PI * 2);
  g.fill();
  g.font = '84px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(emoji, 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false });
}

export class Passengers {
  constructor({ scene, minimap, hud, sounds, effects, shown = false }) {
    Object.assign(this, { scene, minimap, hud, sounds, effects, shown });
    this.mats = { sick: emojiMaterial(ICONS.sick), taxi: emojiMaterial(ICONS.taxi), pin: emojiMaterial('📍') };
    this.sprites = new Map(); // fare id → sprite
    this.waiting = []; // [[id, kind, x, y, z]]
    this.jobs = new Map(); // fare id → { dest: [x, z], car }: who's aboard
    this.pins = []; // [sprite]: one over each place they're going to (kept, and used again)
    this.pinsFor = null; // (the vehicle they're set out for)
    this.got = { n: 0, coins: 0, at: -1e9 }; // (several off at one stop: one toast)
  }

  // Show who's waiting for a ride (or stop showing them).
  show(on) {
    this.shown = on;
    for (const s of this.sprites.values()) s.visible = on;
    this.marks();
  }

  setFares(list) {
    this.waiting = Array.isArray(list) ? list : [];
    const ids = new Set();
    for (const [id, kind, x, y, z] of this.waiting) {
      if (!this.mats[kind]) continue;
      ids.add(id);
      let s = this.sprites.get(id);
      if (!s) {
        s = new THREE.Sprite(this.mats[kind]);
        s.renderOrder = 10;
        s.visible = this.shown;
        s.scale.set(0.13, 0.13, 1); // (the same size on screen however far: about 40 px)
        this.scene.add(s);
        this.sprites.set(id, s);
      }
      s.position.set(x, y + 2.8, z);
      s.userData.y = y + 2.8;
    }
    for (const [id, s] of this.sprites) {
      if (ids.has(id)) continue;
      this.scene.remove(s);
      this.sprites.delete(id);
    }
    this.marks();
  }

  // Someone climbed into your vehicle (quiet: they were in there already).
  start({ id, kind, to, dest, pay, n = 1, most = 1, car, quiet }) {
    this.jobs.set(id, { dest, car });
    if (!quiet) {
      const [icon, name] = to === '🏥' ? ['🏥', 'Hospital'] : MAP_PLACES[to] || ['📍', to];
      this.sounds.coin();
      this.hud.toast(`${ICONS[kind] || '🙋'} Take them to ${icon} ${name} · ${pay} 🪙${most > 1 ? ` · 🧍 ${n}/${most}` : ''}`);
    }
    this.changed();
  }

  done({ id, coins }) {
    this.gone(id);
    this.sounds.coin();
    const now = performance.now(), g = this.got;
    if (now - g.at > 1500) g.n = g.coins = 0;
    g.at = now;
    g.n++;
    g.coins += coins;
    this.hud.toast(`💖 ${g.n > 1 ? `${g.n} people dropped off!` : 'Dropped off! Thank you!'} +${g.coins} 🪙`);
  }

  // Not aboard any more.
  gone(id) {
    if (this.jobs.delete(id)) this.changed();
  }

  // (Out of one world, into another.)
  clear() {
    this.jobs.clear();
    this.changed();
  }

  changed() {
    this.pinsFor = null;
    this.marks();
  }

  // The places this vehicle's passengers are going to (each once).
  places(car = 0) {
    const out = new Map();
    for (const j of this.jobs.values()) if (!car || j.car === car) out.set(j.dest.join(), j.dest);
    return [...out.values()];
  }

  marks() {
    const m = (this.shown ? this.waiting : []).filter(([, kind]) => ICONS[kind]).map(([, kind, x, , z]) => ({ x, z, icon: ICONS[kind] }));
    for (const [x, z] of this.places()) m.push({ x, z, icon: '📍' });
    this.minimap.marks = m;
  }

  // Every frame. myCar: the vehicle you're driving (the 📍s only show while you're in the one
  // with your passengers).
  update(dt, myCar, time) {
    const bob = Math.sin(time * 3) * 0.25;
    for (const s of this.sprites.values()) s.position.y = s.userData.y + bob;
    const car = (this.jobs.size && myCar?.id) || 0;
    if (this.pinsFor !== car) {
      this.pinsFor = car;
      const to = car ? this.places(car) : [];
      while (this.pins.length < to.length) {
        const p = new THREE.Sprite(this.mats.pin);
        p.renderOrder = 10;
        this.scene.add(p);
        this.pins.push(p);
      }
      this.pins.forEach((p, i) => {
        p.visible = i < to.length;
        if (to[i]) p.position.set(to[i][0], 14, to[i][1]);
      });
    }
    if (car) for (const p of this.pins) p.scale.set(0.16 + bob * 0.03, 0.16 + bob * 0.03, 1);
  }
}
