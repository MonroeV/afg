// The secret spots on your screen (since v1.0; the rules are in shared/secrets.js): a ✨ bobbing
// over each one you haven't found yet (in the world, so walls hide it: you have to go looking),
// with a few sparkles now and then when you're near. Found one: a toast, and it's gone.
import * as THREE from 'three';

const SEE = 90; // (blocks: further away than this, the ✨ isn't drawn)

function sparkleMaterial() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.font = '52px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('✨', 32, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
}

export class SecretSpots {
  constructor({ scene, hud, sounds, effects }) {
    Object.assign(this, { scene, hud, sounds, effects });
    this.mat = sparkleMaterial();
    this.spots = []; // { id, x, y, z, sprite }
    this.t = 0;
  }

  set({ list, found } = {}) {
    for (const s of this.spots) this.scene.remove(s.sprite);
    const got = new Set(Array.isArray(found) ? found : []);
    // (The secret moments have no spot: nothing to show for them. Since v1.12.)
    this.spots = (Array.isArray(list) ? list : []).filter(([id, x]) => !got.has(id) && Number.isFinite(x)).map(([id, x, y, z]) => {
      const sprite = new THREE.Sprite(this.mat);
      sprite.scale.set(0.9, 0.9, 1);
      sprite.position.set(x, y + 1, z);
      sprite.visible = false;
      this.scene.add(sprite);
      return { id, x, y, z, sprite };
    });
  }

  found({ id, icon, found, total, coins }) {
    const s = this.spots.find(o => o.id === id);
    if (s) this.scene.remove(s.sprite);
    this.spots = this.spots.filter(o => o !== s);
    this.sounds.magic();
    this.hud.toast(`🤫 Secret found! ${icon || ''} ${found} of ${total} · +${coins} 🪙${found >= total ? ' 🏆' : ''}`);
  }

  update(dt, eye) {
    this.t += dt;
    const sparkle = this.t > 1.6;
    if (sparkle) this.t = 0;
    for (const s of this.spots) {
      const d = Math.hypot(s.x - eye.x, s.z - eye.z);
      s.sprite.visible = d < SEE;
      if (!s.sprite.visible) continue;
      s.sprite.position.y = s.y + 1 + Math.sin(performance.now() / 400 + s.x) * 0.15;
      if (sparkle && d < 30) this.effects.sparkle(s.x, s.y + 1, s.z, 6);
    }
  }
}
