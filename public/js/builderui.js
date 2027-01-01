// 👷 Builders for hire (since v1.44), on your screen: picking a building and how it looks (with a
// little picture of just what you'll get), choosing its spot on your land, and how it's going.
// ⏸ 👷, or Foreman Frankie at the Build Park. The plans are in shared/buildplans.js; the builders
// themselves are the server's (shared/builders.js).
import * as THREE from 'three';
import { BLOCKS, WORLD, blockId, itemOf } from './shared/blocks.js';
import { GLOWS, MATERIALS, PLANS, SIZE_NAMES, cleanPlan, drawPlan } from './shared/buildplans.js';
import { BLOCK_TIME, CLEAR, CLEAR_MAX, HIRE_HOURS, MAX_BUILDERS, WAGE } from './shared/builders.js';
import { nameKey } from './shared/claims.js';
import { designAxes } from './shared/toys.js';

const $ = id => document.getElementById(id);
const AIM = 60; // how far off you can point at a spot
const WHY = { time: 'Time is up. Hire them again.', coins: 'You ran out of coins.', land: 'This isn\'t your land now.', car: 'Move the vehicle out of the way.', you: 'Somebody is in the way.' };

// (The map leaves see-through and lit-up things plain: here they show what they're like.)
const SHINY = { 9: [196, 228, 242], 59: [70, 110, 140], 18: [255, 236, 160], 50: [255, 90, 190], 51: [70, 170, 255], 52: [90, 255, 130], 88: [170, 215, 245], 112: [205, 232, 242], 152: [120, 190, 240] };
// (Little things: what color, and how tall.)
const SMALL = {
  27: [[238, 110, 160], 0.45], 39: [[255, 226, 150], 0.6], 40: [[255, 226, 150], 1], 42: [[255, 214, 110], 0.5], 43: [[255, 214, 110], 0.4], 44: [[235, 90, 160], 0.7], 45: [[255, 205, 110], 0.6], 48: [[255, 160, 60], 0.9],
  53: [[150, 105, 60], 0.9], 54: [[225, 225, 225], 0.55], 60: [[150, 105, 60], 0.7], 61: [[66, 120, 200], 0.6], 62: [[150, 105, 60], 0.7], 64: [[214, 60, 70], 0.55], 67: [[80, 160, 70], 0.7], 68: [[176, 120, 70], 0.7],
  79: [[30, 30, 34], 0.8], 80: [[90, 180, 230], 0.8], 81: [[240, 190, 60], 0.9], 98: [[235, 70, 70], 1], 99: [[214, 180, 80], 0.9], 100: [[240, 130, 40], 0.7], 103: [[170, 178, 190], 1], 146: [[240, 200, 50], 0.6], 149: [[165, 118, 70], 0.6],
};

const TAKE_DOWN = { name: 'Take It Down', icon: '💥' };
const planOf = id => (id === CLEAR ? TAKE_DOWN : PLANS[id]);

const mins = s => (s >= 5400 ? `${Math.round(s / 360) / 10} h` : `${Math.max(1, Math.round(s / 60))} min`);

function button(text, on, click, title = '') {
  const b = document.createElement('button');
  b.className = `secondary bld-chip${on ? ' on' : ''}`;
  b.textContent = text;
  b.title = title;
  b.addEventListener('click', click);
  return b;
}

export class BuilderUI {
  // claims(), me(), coins(), colors() (each block's color: minimap.js), blockAt(x, y, z), net, toast, sounds,
  // ask, guide(spot), landHere() ({ mine, max, top }: your land on this side of the sea, how long a side
  // can be now, and with all the More Land there is), getLand(mine), moreLand(), onOpen(), onClose()
  constructor(scene, deps) {
    Object.assign(this, deps);
    this.open = false;
    this.placing = false;
    this.site = null; // (what your builders are up to: from the server)
    this.plan = 'house';
    this.choices = {}; // plan -> what you chose for it
    this.cut = Infinity; // (✂️: the picture shows only what's this high or lower)
    this.workers = 1;
    this.hours = 1;
    this.spot = { x: 0, z: 0, turn: 0, ok: false };
    this.need = null; // (🚩 Get land: how big it has to be for what you picked, [w, d])
    this.corner = null; // (💥: the first corner, once you've clicked it: { x, z, land })
    // Where it'll go: a see-through box, green (or red: it doesn't fit there), with an arrow-like
    // step at its front.
    this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0x69f0ae, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
    this.edges = new THREE.LineSegments(new THREE.EdgesGeometry(this.ghost.geometry), new THREE.LineBasicMaterial({ color: 0x69f0ae }));
    this.ghost.add(this.edges);
    this.ghost.visible = false;
    scene.add(this.ghost);
    $('builders-close').addEventListener('click', () => this.close());
    this.row = document.createElement('div');
    this.row.className = 'todo-row hidden';
    this.row.dataset.row = 'builders';
    this.row.innerHTML = '<span class="todo-icon">👷</span><span class="todo-body"><span class="todo-what"></span><span class="todo-sub"></span></span>';
    [this.rowWhat, this.rowSub] = this.row.querySelectorAll('.todo-what, .todo-sub');
    $('todo').append(this.row);
  }

  // ---------- News from the server ----------

  set({ site, done }) {
    const was = this.site;
    this.site = site;
    if (done) {
      this.sounds.magic?.();
      this.toast(done === CLEAR ? '👷 All cleared!' : `👷 Your ${PLANS[done]?.name || 'building'} is finished!`);
    } else if (site && was && site.why && site.why !== was.why) this.toast(`👷 ${WHY[site.why] || ''}`);
    this.row.classList.toggle('hidden', !site);
    if (site) {
      const p = planOf(site.plan);
      this.rowWhat.textContent = `${site.stage === 'clear' ? '💥' : p.icon} ${Math.floor(site.pct * 100)}%`;
      this.rowSub.textContent = site.why ? WHY[site.why] : `${mins(site.eta)} left`;
    }
    this.onChange();
    if (this.open && (!site !== !was || site)) this.render();
  }

  answer({ no }) {
    if (no) return this.toast({ land: '🚩 It has to be on your own land.', coins: '🪙 You need more coins to hire builders.', busy: '👷 Your builders are already working on something.', empty: '🧹 There is nothing here to take down.' }[no] || '👷 That didn\'t work. Try again.');
    this.toast('👷 Your builders are on their way!');
    this.sounds.coin();
  }

  // ---------- The panel ----------

  show() {
    this.stopPlacing();
    this.need = null;
    this.open = true;
    this.sig = '';
    $('builders').classList.remove('hidden');
    this.render();
    this.onOpen();
  }

  close() {
    if (!this.open) return;
    this.open = false;
    $('builders').classList.add('hidden');
    this.onClose();
  }

  opts() {
    return (this.choices[this.plan] = cleanPlan(this.plan, this.choices[this.plan]));
  }

  render() {
    const el = $('builders-body'), foot = $('builders-foot');
    // (Only when something's changed: a button swapped mid-tap would lose the tap.)
    const s = this.site, sig = JSON.stringify(s ? [s.why, s.stage, s.workers, s.left < 0, this.sure, this.workers, this.hours] : [this.plan, this.plan === CLEAR ? 0 : this.opts(), this.workers, this.hours, this.next().text]);
    if (sig !== this.sig) {
      this.sig = sig;
      const at = el.querySelector('.bld-plans')?.scrollTop || 0, down = el.scrollTop;
      el.textContent = foot.textContent = '';
      if (s) this.renderSite(el, s);
      else {
        this.renderPlans(el);
        foot.append(this.goButton());
      }
      const plans = el.querySelector('.bld-plans');
      if (plans) plans.scrollTop = at;
      el.scrollTop = down;
    }
    if (s) {
      el.querySelector('.bld-bar i').style.width = `${s.pct * 100}%`;
      el.querySelector('.bld-how').textContent = `${s.stage === 'clear' ? 'Taking down' : 'Building'}: ${Math.floor(s.pct * 100)}% · ${mins(s.eta)} left${s.left >= 0 ? ` · hired for ${mins(s.left)} more` : ''}${s.why ? ` · ${WHY[s.why]}` : ''}`;
    }
  }

  chips(label, list) {
    const row = document.createElement('div');
    row.className = 'bld-row';
    const name = document.createElement('span');
    name.textContent = label;
    row.append(name, ...list);
    return row;
  }

  crewRows() {
    const again = () => {
      this.sounds.click();
      this.render();
    };
    return [
      this.chips('Builders', Array.from({ length: MAX_BUILDERS }, (_, i) => button(String(i + 1), this.workers === i + 1, () => {
        this.workers = i + 1;
        again();
      }, `${WAGE} coins an hour each`))),
      this.chips('Hired for', HIRE_HOURS.map(h => button(h ? `${h} hour${h > 1 ? 's' : ''}` : 'Till done', this.hours === h, () => {
        this.hours = h;
        again();
      }, h ? '' : "Till it's done"))),
    ];
  }

  // Your builders at work: how it's going, more of them (or more hours), or that's enough.
  renderSite(el, s) {
    const box = document.createElement('div');
    box.className = 'bld-site';
    box.innerHTML = '<div class="bld-big"></div><div class="bld-bar"><i></i></div><div class="bld-how"></div>';
    box.firstChild.textContent = `${planOf(s.plan).icon} ${s.workers} builder${s.workers > 1 ? 's' : ''}`;
    const acts = document.createElement('div');
    acts.className = 'bld-row';
    const hire = document.createElement('button');
    hire.textContent = s.why === 'time' || s.why === 'coins' ? '👷 Back to work!' : '👷 Change crew';
    hire.addEventListener('click', () => {
      this.sounds.click();
      this.net.send({ t: 'crew', workers: this.workers, hours: this.hours });
    });
    acts.append(hire, button('🧭 Show me', false, () => {
      this.close();
      this.guide({ x: s.x, z: s.z, icon: '👷', what: `Your ${planOf(s.plan).name}` });
    }, 'Show me the way'), button(this.sure ? '✔️ Sure?' : '🛑 Stop', false, () => {
      if (this.sure) this.net.send({ t: 'crew_stop' });
      this.sure = !this.sure;
      this.render();
    }, 'Send them home (what they built stays)'));
    el.append(box, ...this.crewRows(), acts);
  }

  renderPlans(el) {
    this.sure = false;
    const plans = document.createElement('div');
    plans.className = 'bld-plans';
    for (const [id, q] of [[CLEAR, TAKE_DOWN], ...Object.entries(PLANS)]) {
      if (q.old) continue;
      const b = document.createElement('button');
      b.className = `secondary${id === this.plan ? ' on' : ''}`;
      b.innerHTML = '<span class="big"></span><span></span>';
      b.firstChild.textContent = q.icon;
      b.lastChild.textContent = q.name;
      b.addEventListener('click', () => {
        this.plan = id;
        this.cut = Infinity;
        this.sounds.click();
        this.render();
      });
      plans.append(b);
    }
    if (this.plan === CLEAR) return el.append(plans, this.clearSide());
    const o = this.opts(), p = PLANS[this.plan], plan = drawPlan(this.plan, o);
    // (Into the choices as they are now: `o` is out of date after a click that changed nothing.)
    const pick = (k, v) => () => {
      this.opts()[k] = v;
      this.sounds.click();
      this.render();
    };
    const side = document.createElement('div');
    side.className = 'bld-side';
    const canvas = document.createElement('canvas');
    canvas.width = 520;
    canvas.height = 360;
    side.append(canvas);
    if (p.sizes > 1) side.append(this.chips('Size', SIZE_NAMES.slice(p.from || 0, (p.from || 0) + p.sizes).map((n, i) => button(n, o.s === i, pick('s', i)))));
    if (p.floors) {
      const [lo, hi, , step = 1] = p.floors, count = document.createElement('b');
      count.textContent = o.floors;
      const less = button('➖', false, pick('floors', Math.max(lo, o.floors - step))), more = button('➕', false, pick('floors', Math.min(hi, o.floors + step)));
      less.disabled = o.floors <= lo;
      more.disabled = o.floors >= hi;
      side.append(this.chips('Floors', [less, count, more]));
    }
    const colors = Object.assign([...this.colors()], SHINY), swatch = (k, id) => {
      const b = button('', o[k] === id, pick(k, id), id ? BLOCKS[id].name : 'As it is');
      b.classList.add('bld-swatch');
      if (id) b.style.background = colors[id] ? `rgb(${colors[id].map(Math.round).join()})` : '#888';
      else b.textContent = '✨';
      return b;
    };
    const mats = p.wall ? MATERIALS : [0, ...MATERIALS];
    side.append(this.chips('Walls', mats.map(id => swatch('wall', id))), this.chips('Trim', mats.map(id => swatch('trim', id))));
    if (p.glow) side.append(this.chips('Lights', GLOWS.map(id => swatch('glow', id))));
    if (p.extra || !p.old) side.append(this.chips('Furniture', [button('Yes', o.extra, pick('extra', true)), button('No', !o.extra, pick('extra', false))]));
    side.append(...this.crewRows());

    const n = plan.cells.length, time = n * BLOCK_TIME / this.workers, [w, d] = [plan.size[1] - plan.size[0] + 1, plan.size[3] + 1];
    const info = document.createElement('div');
    info.className = 'bld-info';
    info.textContent = `${w} × ${d} · ${n} blocks · takes ${mins(time)} · costs ${this.cost(n)} 🪙`;
    // ✂️ A look inside: slide it down, and the top comes off.
    const look = document.createElement('label'), knife = document.createElement('input');
    look.className = 'bld-look';
    look.title = 'Look inside';
    knife.type = 'range';
    knife.min = 1;
    knife.max = plan.size[4];
    knife.value = Math.min(this.cut, plan.size[4]);
    const show = () => this.draw(canvas, this.cut < plan.size[4] ? plan.cells.filter(c => c[1] <= this.cut) : plan.cells);
    knife.addEventListener('input', () => {
      this.cut = +knife.value < plan.size[4] ? +knife.value : Infinity;
      show();
    });
    look.append('Look inside', knife);
    canvas.after(look, info);
    el.append(plans, side);
    show();
  }

  // 💥 Only taking things down: mark a box on your land, corner to corner.
  clearSide() {
    const side = document.createElement('div'), big = document.createElement('div');
    side.className = 'bld-side';
    big.className = 'bld-big bld-info';
    big.textContent = '💥 Builders take down everything in the box you mark.';
    side.append(big, ...this.crewRows());
    return side;
  }

  // The big green button (since v1.78): whatever comes next. Picking the spot, or first some land
  // (or more of it) for it to go on.
  next() {
    const clear = this.plan === CLEAR, s = clear ? null : drawPlan(this.plan, this.opts()).size;
    const [w, d] = clear ? [1, 1] : [s[1] - s[0] + 1, s[3] + 1], long = Math.max(w, d), size = clear ? '' : ` · ${w} × ${d}`;
    if (this.roomFor(w, d)) return { text: clear ? '📍 Mark 2 corners' : '📍 Pick the spot', go: () => this.startPlacing() };
    const { mine, max, top } = this.landHere();
    if (long <= max) {
      return { text: `🚩 ${mine ? 'Make it bigger' : 'Get land'}${size}`, go: () => {
        this.close();
        this.need = clear ? null : [w, d];
        this.getLand(mine);
      } };
    }
    if (long > top) return { text: `Too big for the island${size}` }; // (too big for Paradise Island)
    return { text: `🏡 More Land${size}`, go: () => {
      this.close();
      this.moreLand();
    } };
  }

  goButton() {
    const b = document.createElement('button'), { text, go } = this.next();
    b.textContent = text;
    b.disabled = !go;
    if (go) b.addEventListener('click', go);
    return b;
  }

  // While you're marking land for a building: how big it has to be, and whether this much will do.
  landHint(rect) {
    if (!this.need) return '';
    const [w, d] = this.need;
    return ` · 👷 Needs ${w} × ${d}${rect ? (this.fits(rect, w, d) || this.fits(rect, d, w) ? ' ✅' : ' ❌') : ''}`;
  }

  // Somebody's land changed: is there room for it now?
  landChanged() {
    if (!this.need || !this.roomFor(...this.need)) return;
    this.need = null;
    this.toast('🚩 Your land is big enough! Open the pause menu and click Builders.');
  }

  cost = n => Math.ceil(n * BLOCK_TIME * WAGE / 3600);
  lands = () => this.claims().filter(c => c.key === nameKey(this.me()));
  roomFor = (w, d) => this.lands().some(c => this.fits(c, w, d) || this.fits(c, d, w));
  fits = (c, w, d) => c.x1 - c.x0 + 1 >= w && c.z1 - c.z0 + 1 >= d;

  // The little picture: from up in the air, off to its front right.
  draw(canvas, cells) {
    const g = canvas.getContext('2d'), colors = Object.assign([...this.colors()], SHINY), have = new Map();
    for (const c of cells) have.set((c[0] + 64) + (c[2] + 64) * 256 + c[1] * 65536, c);
    const solid = (a, y, b) => {
      const c = have.get((a + 64) + (b + 64) * 256 + y * 65536);
      return !!c && typeof c[3] === 'number' && !BLOCKS[blockId(c[3])]?.shape && !BLOCKS[blockId(c[3])]?.transparent;
    };
    let l = Infinity, r = -Infinity, t = Infinity, m = -Infinity;
    for (const [a, y, b] of cells) {
      l = Math.min(l, a + b);
      r = Math.max(r, a + b + 2);
      t = Math.min(t, (a - b - 1) * 0.5 - (y + 1) * 1.15);
      m = Math.max(m, (a - b + 1) * 0.5 - y * 1.15);
    }
    const k = Math.min((canvas.width - 20) / (r - l), (canvas.height - 20) / (m - t));
    const ox = (canvas.width - (l + r) * k) / 2, oy = (canvas.height - (t + m) * k) / 2;
    const X = (a, b) => ox + (a + b) * k, Y = (a, y, b) => oy + ((a - b) * 0.5 - y * 1.15) * k;
    const face = (color, light, pts) => {
      g.fillStyle = `rgb(${color.map(v => Math.min(255, Math.round(v * light))).join()})`;
      g.beginPath();
      for (const [a, y, b] of pts) g.lineTo(X(a, b), Y(a, y, b));
      g.fill();
    };
    g.clearRect(0, 0, canvas.width, canvas.height);
    // (From the back to the front, and from the ground up.)
    for (const [a, y, b, v] of [...cells].sort((p, q) => (p[0] - p[2]) - (q[0] - q[2]) || p[1] - q[1])) {
      const id = typeof v === 'number' ? blockId(itemOf(v)) : v.id;
      if (solid(a, y + 1, b) && solid(a + 1, y, b) && solid(a, y, b - 1)) continue;
      const small = SMALL[id], color = small?.[0] || colors[id] || [170, 130, 95], h = small ? small[1] : BLOCKS[id].shape === 'flat' ? 0.1 : BLOCKS[id].shape === 'picture' ? 0 : 1;
      if (!h) continue;
      g.globalAlpha = id === 9 || id === 59 || id === 112 ? 0.55 : 1;
      if (!solid(a, y, b - 1)) face(color, 0.86, [[a, y, b], [a + 1, y, b], [a + 1, y + h, b], [a, y + h, b]]);
      if (!solid(a + 1, y, b)) face(color, 0.66, [[a + 1, y, b], [a + 1, y, b + 1], [a + 1, y + h, b + 1], [a + 1, y + h, b]]);
      if (!solid(a, y + 1, b)) face(color, 1.08, [[a, y + h, b], [a + 1, y + h, b], [a + 1, y + h, b + 1], [a, y + h, b + 1]]);
    }
    g.globalAlpha = 1;
  }

  // ---------- Choosing the spot ----------

  startPlacing() {
    this.placing = true;
    this.corner = null;
    this.close();
    this.toast(this.plan === CLEAR ? '📍 Click one corner, then the opposite corner.' : '📍 Look at your land and click where it should go.');
  }

  stopPlacing() {
    this.placing = false;
    this.corner = null;
    this.ghost.visible = false;
  }

  // Where you're looking: the first block in the way, or the ground (or as far as you can point).
  aim(player) {
    const c = Math.cos(player.pitch), dx = -Math.sin(player.yaw) * c, dy = Math.sin(player.pitch), dz = -Math.cos(player.yaw) * c;
    const { x, y, z } = player.pos;
    for (let r = 0.5; r < AIM; r += 0.25) {
      const h = y + 1.6 + dy * r;
      if (h < 0 || this.blockAt(Math.floor(x + dx * r), Math.floor(h), Math.floor(z + dz * r))) return [Math.floor(x + dx * r), Math.floor(z + dz * r)];
    }
    return [Math.floor(x + dx * AIM), Math.floor(z + dz * AIM)];
  }

  // 💥 Every frame while you're marking what goes: a red box from the first corner to where you're
  // looking (before that, just the block you're looking at), kept on that land.
  updateClear(player) {
    const s = this.spot, [tx, tz] = this.aim(player), a = this.corner;
    const land = a ? a.land : this.lands().find(c => tx >= c.x0 && tx <= c.x1 && tz >= c.z0 && tz <= c.z1);
    s.ok = !!land;
    s.land = land;
    const far = (from, to, lo, hi) => Math.max(lo, from - CLEAR_MAX + 1, Math.min(hi, from + CLEAR_MAX - 1, to));
    const bx = a ? far(a.x, tx, land.x0, land.x1) : tx, bz = a ? far(a.z, tz, land.z0, land.z1) : tz, ax = a ? a.x : bx, az = a ? a.z : bz;
    s.x = Math.min(ax, bx);
    s.z = Math.min(az, bz);
    s.turn = 0;
    s.rect = [s.x, s.z, Math.max(ax, bx), Math.max(az, bz)];
    this.ghost.position.set(s.x - 0.02, 0.02, s.z - 0.02);
    this.ghost.scale.set(s.rect[2] - s.x + 1.04, a ? 24 : 3, s.rect[3] - s.z + 1.04);
    const color = s.ok ? 0xff9100 : 0xff5252;
    this.ghost.material.color.setHex(color);
    this.edges.material.color.setHex(color);
  }

  // Every frame while you're choosing: its front where you're looking, facing you, kept on your land.
  update(player, visible) {
    if (!this.placing) return;
    this.ghost.visible = visible;
    if (!visible) return;
    if (this.plan === CLEAR) return this.updateClear(player);
    const s = this.spot, size = drawPlan(this.plan, this.opts()).size, down = Math.tan(player.pitch);
    const r = Math.min(AIM, down < -0.01 ? (player.pos.y + 1.6) / -down : AIM);
    s.turn = ((Math.round(player.yaw / (Math.PI / 2)) % 4) + 4) % 4;
    const [sx, sz, ax, az] = designAxes(s.turn * Math.PI / 2);
    const tx = Math.floor(player.pos.x - Math.sin(player.yaw) * r), tz = Math.floor(player.pos.z - Math.cos(player.yaw) * r);
    // (The corners from its front middle, turned the way you're facing.)
    const xa = size[0] * sx, xb = size[1] * sx + size[3] * ax, za = size[0] * sz, zb = size[1] * sz + size[3] * az;
    const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), z0 = Math.min(za, zb), z1 = Math.max(za, zb);
    // The nearest of your lands it fits on.
    let land = null, best = Infinity;
    for (const c of this.claims()) {
      if (c.key !== nameKey(this.me()) || c.x1 - c.x0 < x1 - x0 || c.z1 - c.z0 < z1 - z0) continue;
      const d = Math.hypot(Math.max(c.x0 - tx, tx - c.x1, 0), Math.max(c.z0 - tz, tz - c.z1, 0));
      if (d < best) [land, best] = [c, d];
    }
    s.ok = !!land && best < 24;
    s.x = s.ok ? Math.max(land.x0 - x0, Math.min(land.x1 - x1, tx)) : tx;
    s.z = s.ok ? Math.max(land.z0 - z0, Math.min(land.z1 - z1, tz)) : tz;
    s.rect = [s.x + x0, s.z + z0, s.x + x1, s.z + z1];
    this.ghost.position.set(s.x + x0 - 0.02, 0.02, s.z + z0 - 0.02);
    this.ghost.scale.set(x1 - x0 + 1.04, size[4] + 1, z1 - z0 + 1.04);
    const color = s.ok ? 0x69f0ae : 0xff5252;
    this.ghost.material.color.setHex(color);
    this.edges.material.color.setHex(color);
  }

  hint() {
    if (this.plan === CLEAR) return this.spot.ok ? `💥 Click: ${this.corner ? 'opposite corner' : 'first corner'} · Right-click: cancel` : '🚩 Look at your own land · Right-click: cancel';
    return this.spot.ok ? '📍 Click: build here · Right-click: cancel' : '🚩 Look at your own land · Right-click: cancel';
  }

  // Click: this spot, then! (First: what's in the way, and what it all comes to.)
  choose() {
    const s = this.spot;
    if (!s.ok) return this.toast('🚩 Pick a spot on your own land.');
    if (this.plan === CLEAR && !this.corner) {
      this.corner = { x: s.x, z: s.z, land: s.land };
      return this.sounds.click();
    }
    let gone = 0;
    for (let x = s.rect[0]; x <= s.rect[2]; x++) for (let z = s.rect[1]; z <= s.rect[3]; z++) for (let y = 0; y <= WORLD.maxY; y++) if (this.blockAt(x, y, z)) gone++;
    const clear = this.plan === CLEAR;
    if (clear && !gone) {
      this.corner = null;
      return this.toast('🧹 There is nothing here to take down.');
    }
    const plan = this.plan, opts = clear ? { w: s.rect[2] - s.rect[0] + 1, d: s.rect[3] - s.rect[1] + 1 } : { ...this.opts() }, { x, z, turn } = s, n = (clear ? 0 : drawPlan(plan, opts).cells.length) + gone, cost = this.cost(n);
    const lines = [`Takes ${mins(n * BLOCK_TIME / this.workers)} and costs ${cost} 🪙 (you have ${this.coins()}). Hired ${this.hours ? `for ${this.hours} hour${this.hours > 1 ? 's' : ''}` : 'till it\'s done'}.`];
    if (gone) lines.unshift(clear ? `💥 ${opts.w} × ${opts.d}: all ${gone} blocks here will be gone!` : `💥 ${gone} blocks here will be taken down first!`);
    this.stopPlacing();
    this.ask(`${planOf(plan).icon} ${planOf(plan).name}: ${this.workers} builder${this.workers > 1 ? 's' : ''}`, lines.join(' '), gone ? '👷 Clear it and build!' : '👷 Build it!', 'Go back', () => {
      this.net.send({ t: 'hire', plan, opts, x, z, turn, workers: this.workers, hours: this.hours });
    }, () => {
      this.placing = true; // (a different spot, maybe)
    });
  }
}
