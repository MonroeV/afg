// The "Customize your character" screen with a spinning 3D preview.
import * as THREE from 'three';
import { LOOK_OPTIONS, OPTION_LABELS, SKIN_TONES, PALETTE, HAIR_COLORS, PET_COLORS, HAIR_ICONS, WEAR_ICONS, premiumOf, sanitizeLook, randomLook } from './shared/avatar.js';
import { STORES } from './shared/blocks.js';
import { buildCharacter, animateCharacter, buildPet, animatePet } from './character.js';

const EMOJI = {
  smile: '😊', grin: '😁', cool: '😎', wink: '😉', surprised: '😮', silly: '😜', sleepy: '😴', cat: '🐱', robot: '🤖', starry: '🤩',
  none: '❌', short: '✂️', spiky: '⚡', long: '💇', ponytail: '🎀', mohawk: '🦔', afro: '☁️', buns: '🍡',
  ...HAIR_ICONS,
  cap: '🧢', beanie: '🧶', tophat: '🎩', crown: '👑', cowboy: '🤠', party: '🥳', wizard: '🧙', viking: '⚔️', pirate: '🏴‍☠️', chef: '👨‍🍳', bunnyears: '🐰',
  tshirt: '👕', striped: '🦓', hoodie: '🧥', jacket: '🥼', tank: '🎽', jersey: '🏀', dress: '👗',
  jeans: '👖', shorts: '🩳', skirt: '💃', sweatpants: '🏃',
  backpack: '🎒', cape: '🦸', wings: '🧚',
  dog: '🐶', bunny: '🐰', pig: '🐷', dragon: '🐲',
  ...WEAR_ICONS, // (since v1.13: everything else to buy round town)
};

const TABS = [
  { name: 'Face', icon: '😊', option: 'face', colors: [['skin', 'Skin', SKIN_TONES], ['eyes', 'Eyes', ['#3b2314', '#1e88e5', '#2e7d32', '#111111', '#8e24aa', '#e53935', '#26c6da', '#ffb300']]] },
  { name: 'Hair', icon: '💇', option: 'hair', colors: [['hairColor', 'Hair color', HAIR_COLORS]] },
  { name: 'Hat', icon: '🎩', option: 'hat', colors: [['hatColor', 'Hat color', PALETTE]] },
  { name: 'Shirt', icon: '👕', option: 'shirt', colors: [['shirtColor', 'Shirt color', PALETTE], ['shirtColor2', 'Second color', PALETTE]] },
  { name: 'Pants', icon: '👖', option: 'pants', colors: [['pantsColor', 'Pants color', PALETTE], ['shoesColor', 'Shoes', PALETTE]] },
  { name: 'Extras', icon: '🎒', option: 'extra', colors: [['extraColor', 'Extra color', PALETTE]] },
  { name: 'Pet', icon: '🐶', option: 'pet', colors: [['petColor', 'Pet color', PET_COLORS]] },
];

export class Editor {
  constructor() {
    this.el = document.getElementById('editor');
    this.canvas = document.getElementById('preview');
    this.tab = 0;
    this.owned = new Set(); // what you've bought (premium hairdos from Snip & Style)
    this.look = null;
    this.open = false;
    this.spin = 0.4;
    this.dragging = false;

    document.getElementById('editor-tabs').append(...TABS.map((t, i) => {
      const b = document.createElement('button');
      b.className = 'tab';
      b.textContent = `${t.icon} ${t.name}`;
      b.addEventListener('click', () => {
        this.tab = i;
        this.renderOptions();
      });
      return b;
    }));
    document.getElementById('randomize').addEventListener('click', () => {
      this.setLook(randomLook());
      this.dance = 2;
    });
    document.getElementById('editor-done').addEventListener('click', () => this.close());
    // ✖️ Cancel (or Esc): everything back how it was when you opened the editor, and close.
    document.getElementById('editor-cancel').addEventListener('click', () => this.cancel());
    window.addEventListener('keydown', e => {
      if (this.open && e.code === 'Escape') this.cancel();
    });
    // ⭐: into the Character Gallery (so you can pick it again any time). See show().
    this.galleryBtn = document.getElementById('editor-gallery');
    this.galleryBtn.addEventListener('click', async () => {
      if (!this.gallery || this.galleryBtn.disabled) return;
      this.galleryBtn.disabled = true;
      this.galleryBtn.textContent = '⭐ Saving…';
      const ok = await this.gallery(this.look).catch(() => false);
      this.galleryBtn.disabled = false;
      this.galleryLook = ok ? JSON.stringify(this.look) : null;
      this.showGallery(ok ? null : '⭐ Not saved');
    });

    this.canvas.addEventListener('pointerdown', e => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', e => {
      if (!this.dragging) return;
      this.spin += (e.clientX - this.lastX) * 0.01;
      this.lastX = e.clientX;
    });
    this.canvas.addEventListener('pointerup', () => (this.dragging = false));
  }

  initRenderer() {
    if (this.renderer) return;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    this.camera.position.set(0, 1.25, 6.4);
    this.camera.lookAt(0, 1.05, 0);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x667788, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2, 4, 3);
    key.castShadow = true;
    this.scene.add(key);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.1, 40), new THREE.MeshStandardMaterial({ color: 0x3a4660, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.holder = new THREE.Group();
    this.scene.add(this.holder);
  }

  // Shows the editor. Resolves with the final look when the player presses Done. Every change
  // goes to onChange straight away (since v1.16: your own character is saved as you go, so
  // nothing's lost however you leave). gallery(look) → Promise<true if saved>: shows the ⭐ SAVE
  // TO GALLERY button (only for your own character); savedLook: the look that's in the gallery.
  show(look, onChange, { gallery = null, savedLook = null } = {}) {
    this.initRenderer();
    this.onChange = null;
    this.start = sanitizeLook(look);
    this.setLook(look);
    this.onChange = onChange;
    this.gallery = gallery;
    this.galleryLook = savedLook;
    this.galleryBtn.classList.toggle('hidden', !gallery);
    this.showGallery();
    this.renderOptions();
    this.el.classList.remove('hidden');
    this.open = true;
    this.dance = 2;
    const clock = new THREE.Timer();
    const loop = t => {
      if (!this.open) return;
      requestAnimationFrame(loop);
      clock.update(t);
      this.draw(Math.min(clock.getDelta(), 0.05), clock.getElapsed());
    };
    requestAnimationFrame(loop);
    return new Promise(resolve => (this.resolve = resolve));
  }

  cancel() {
    if (this.start) this.setLook(this.start);
    this.close();
  }

  close() {
    this.open = false;
    this.el.classList.add('hidden');
    this.resolve?.(this.look);
  }

  setLook(look) {
    this.look = sanitizeLook(look);
    if (this.character) {
      this.holder.remove(this.character.group);
      this.character.dispose();
    }
    this.character = buildCharacter(this.look);
    this.holder.add(this.character.group);
    if (this.pet) {
      this.holder.remove(this.pet.group);
      this.pet.dispose();
      this.pet = null;
    }
    if (this.look.pet !== 'none') {
      this.pet = buildPet(this.look.pet, this.look.petColor);
      this.pet.group.position.set(0.75, 0, 0.35);
      this.pet.group.rotation.y = -0.6;
      this.holder.add(this.pet.group);
    }
    this.renderOptions();
    if (this.onChange) {
      this.onChange(this.look);
      this.flashSaved();
    }
    this.showGallery();
  }

  // ✅ Saved! (a little flash, every time you change something)
  flashSaved() {
    const el = document.getElementById('editor-saved');
    el.classList.remove('show');
    void el.offsetWidth; // (restart the animation)
    el.classList.add('show');
  }

  // The ⭐ button: "SAVE TO GALLERY", or "⭐ ✓ IN THE GALLERY" when this look is already there.
  showGallery(text) {
    if (!this.galleryBtn || !this.gallery) return;
    const saved = this.galleryLook === JSON.stringify(this.look);
    this.galleryBtn.classList.toggle('saved', saved);
    this.galleryBtn.textContent = text || (saved ? '⭐ ✓ IN THE GALLERY' : '⭐ SAVE TO GALLERY');
  }

  draw(dt, time) {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width)), h = Math.max(1, Math.round(rect.height));
    if (this.canvas.width !== Math.round(w * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    if (!this.dragging) this.spin += dt * 0.5;
    this.dance = Math.max(0, (this.dance || 0) - dt);
    this.holder.rotation.y = this.spin;
    animateCharacter(this.character, { time, dance: this.dance, walk: 0, speed: 0, pitch: Math.sin(time) * 0.1 });
    if (this.pet) animatePet(this.pet, this.dance > 0 ? 1 : 0, time);
    this.renderer.render(this.scene, this.camera);
  }

  renderOptions() {
    if (!this.look) return;
    const tab = TABS[this.tab];
    [...document.getElementById('editor-tabs').children].forEach((b, i) => b.classList.toggle('active', i === this.tab));
    const body = document.getElementById('editor-body');
    body.textContent = '';

    const grid = document.createElement('div');
    grid.className = 'option-grid';
    for (const opt of LOOK_OPTIONS[tab.option]) {
      const b = document.createElement('button');
      // Something to buy that you haven't yet: locked, with which store has it (the hair salon,
      // Costume Corner, Trendy Threads at the mall, and so on) and how much.
      const prem = premiumOf(tab.option, opt), locked = !!prem && !this.owned.has(prem.item), store = prem && STORES[prem.store];
      b.className = 'option' + (this.look[tab.option] === opt ? ' selected' : '') + (locked ? ' locked' : prem ? ' premium' : '');
      const icon = document.createElement('span');
      icon.className = 'emoji';
      icon.textContent = EMOJI[opt] || '•';
      b.append(icon, document.createTextNode(locked ? `🔒 ${store?.icon || ''}🪙${prem.price}` : OPTION_LABELS[opt] || opt));
      if (locked) b.title = `${OPTION_LABELS[opt]}: ${store?.icon || ''} ${store?.name || ''} (🪙 ${prem.price})`;
      b.addEventListener('click', () => {
        if (!locked) return this.setLook({ ...this.look, [tab.option]: opt });
        b.classList.remove('nope');
        void b.offsetWidth; // (so the wiggle plays again)
        b.classList.add('nope');
      });
      grid.append(b);
    }
    body.append(grid);

    for (const [key, label, colors] of tab.colors) {
      const row = document.createElement('div');
      row.className = 'color-row';
      const title = document.createElement('div');
      title.className = 'color-title';
      title.textContent = label;
      const swatches = document.createElement('div');
      swatches.className = 'swatches';
      for (const c of colors) {
        const s = document.createElement('button');
        s.className = 'swatch' + (this.look[key] === c.toLowerCase() ? ' selected' : '');
        s.style.background = c;
        s.title = c;
        s.addEventListener('click', () => this.setLook({ ...this.look, [key]: c }));
        swatches.append(s);
      }
      const custom = document.createElement('input');
      custom.type = 'color';
      custom.value = this.look[key];
      custom.title = 'Pick any color';
      custom.addEventListener('change', () => this.setLook({ ...this.look, [key]: custom.value }));
      swatches.append(custom);
      row.append(title, swatches);
      body.append(row);
    }
  }
}
