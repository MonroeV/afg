// Passenger jobs on your screen (since v0.95; the rules are in shared/fares.js): a 🤒 or 🙋 floating
// over everyone waiting for a ride (seen through walls, so you can find them), the same on the
// map, and once someone's in your vehicle a 📍 over where they're going.
// Since v1.38 they're only shown when you want them: N (or the 🤒🙋 button on the big map) turns
// them on and off. (The 📍, once someone's aboard, always shows.)
import * as THREE from 'three';
import { MAP_PLACES } from './minimap.js';

const ICONS = { sick: '🤒', taxi: '🙋' };
const RIDE_MAX = 12 * 60; // (seconds: the same as the server's)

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
    this.job = null; // { kind, icon, name, dest: [x, z], pay, car, t }
    this.pin = new THREE.Sprite(this.mats.pin);
    this.pin.renderOrder = 10;
    this.pin.visible = false;
    scene.add(this.pin);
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

  // Someone climbed into your vehicle.
  start({ kind, to, dest, pay }, carId) {
    const [icon, name] = to === '🏥' ? ['🏥', 'Hospital'] : MAP_PLACES[to] || ['📍', to];
    this.job = { kind, icon, name, dest, pay, car: carId, t: 0 };
    this.pin.position.set(dest[0], 14, dest[1]);
    this.sounds.coin();
    this.hud.toast(`${ICONS[kind] || '🙋'} ➡️ ${icon} ${name} · ${pay} 🪙`);
    this.marks();
  }

  done({ coins }) {
    this.job = null;
    this.pin.visible = false;
    this.sounds.coin();
    this.hud.toast(`💖 +${coins} 🪙`);
    this.marks();
  }

  marks() {
    const m = (this.shown ? this.waiting : []).filter(([, kind]) => ICONS[kind]).map(([, kind, x, , z]) => ({ x, z, icon: ICONS[kind] }));
    if (this.job) m.push({ x: this.job.dest[0], z: this.job.dest[1], icon: '📍' });
    this.minimap.marks = m;
  }

  // Every frame. myCar: the vehicle you're driving (the 📍 only shows while you're in the one
  // with your passenger).
  update(dt, myCar, time) {
    const bob = Math.sin(time * 3) * 0.25;
    for (const s of this.sprites.values()) s.position.y = s.userData.y + bob;
    if (this.job) {
      this.job.t += dt;
      if (this.job.t > RIDE_MAX) {
        this.job = null;
        this.marks();
      }
    }
    const show = !!this.job && myCar?.id === this.job.car;
    this.pin.visible = show;
    if (show) this.pin.scale.set(0.16 + bob * 0.03, 0.16 + bob * 0.03, 1);
  }
}
