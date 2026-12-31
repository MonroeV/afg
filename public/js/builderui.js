// 👷 Builders for hire (since v1.44), on your screen: picking a building and how it looks (with a
// little picture of just what you'll get), choosing its spot on your land, and how it's going.
// ⏸ 👷, or Foreman Frankie at the Build Park. The plans are in shared/buildplans.js; the builders
// themselves are the server's (shared/builders.js).
import * as THREE from 'three';
import { BLOCKS, WORLD, blockId, itemOf } from './shared/blocks.js';
import { GLOWS, MATERIALS, PLANS, SIZE_NAMES, cleanPlan, drawPlan } from './shared/buildplans.js';
import { BLOCK_TIME, HIRE_HOURS, MAX_BUILDERS, WAGE } from './shared/builders.js';
import { nameKey } from './shared/claims.js';
import { designAxes } from './shared/toys.js';

const $ = id => document.getElementById(id);
const AIM = 60; // how far off you can point at a spot
const WHY = { time: '⏰💤', coins: '🪙❓', land: '🚩❓', car: '🚗 ↔️', you: '🧍 ↔️' };

// (The map leaves see-through and lit-up things plain: here they show what they're like.)
const SHINY = { 9: [196, 228, 242], 59: [70, 110, 140], 18: [255, 236, 160], 50: [255, 90, 190], 51: [70, 170, 255], 52: [90, 255, 130], 88: [170, 215, 245] };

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
  // ask, guide(spot), onOpen(), onClose()
  constructor(scene, deps) {
    Object.assign(this, deps);
    this.open = false;
    this.placing = false;
    this.site = null; // (what your builders are up to: from the server)
    this.plan = 'house';
    this.choices = {}; // plan -> what you chose for it
    this.workers = 1;
    this.hours = 1;
    this.spot = { x: 0, z: 0, turn: 0, ok: false };
    // Where it'll go: a see-through box, green (or red: it doesn't fit there), with an arrow-like
    // step at its front.
    this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0x69f0ae, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
    this.edges = new THREE.LineSegments(new THREE.EdgesGeometry(this.ghost.geometry), new THREE.LineBasicMaterial({ color: 0x69f0ae }));
    this.ghost.add(this.edges);
    this.ghost.visible = false;
    scene.add(this.ghost);
    $('builders-done').addEventListener('click', () => this.close());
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
      this.toast(`👷 ${PLANS[done]?.icon || '🏠'} ✅ 🎉`);
    } else if (site && was && site.why && site.why !== was.why) this.toast(`👷 ${WHY[site.why] || ''}`);
    this.row.classList.toggle('hidden', !site);
    if (site) {
      const p = PLANS[site.plan];
      this.rowWhat.textContent = `${site.stage === 'clear' ? '💥' : p.icon} ${Math.floor(site.pct * 100)}%`;
      this.rowSub.textContent = site.why ? WHY[site.why] : `⏱️ ${mins(site.eta)}`;
    }
    this.onChange();
    if (this.open && (!site !== !was || site)) this.render();
  }

  answer({ no }) {
    if (no) return this.toast({ land: '🚩❓ 👷', coins: '🪙❓ 👷', busy: '👷 🔨 ⏳' }[no] || '👷❌');
    this.toast('👷 🔨 👍');
    this.sounds.coin();
  }

  // ---------- The panel ----------

  show() {
    this.stopPlacing();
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
    const el = $('builders-body');
    // (Only when something's changed: a button swapped mid-tap would lose the tap.)
    const s = this.site, sig = JSON.stringify(s ? [s.why, s.stage, s.workers, s.left < 0, this.sure, this.workers, this.hours] : [this.plan, this.opts(), this.workers, this.hours]);
    if (sig !== this.sig) {
      this.sig = sig;
      const at = el.querySelector('.bld-plans')?.scrollTop || 0;
      el.textContent = '';
      if (s) this.renderSite(el, s);
      else this.renderPlans(el);
      const plans = el.querySelector('.bld-plans');
      if (plans) plans.scrollTop = at;
    }
    if (s) {
      el.querySelector('.bld-bar i').style.width = `${s.pct * 100}%`;
      el.querySelector('.bld-how').textContent = `${s.stage === 'clear' ? '💥' : '🧱'} ${Math.floor(s.pct * 100)}% · ⏱️ ${mins(s.eta)}${s.left >= 0 ? ` · ⏰ ${mins(s.left)}` : ''}${s.why ? ` · ${WHY[s.why]}` : ''}`;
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
      this.chips('👷', Array.from({ length: MAX_BUILDERS }, (_, i) => button('👷'.repeat(i + 1), this.workers === i + 1, () => {
        this.workers = i + 1;
        again();
      }, `${WAGE} coins an hour each`))),
      this.chips('⏰', HIRE_HOURS.map(h => button(h ? `${h} h` : '🏁', this.hours === h, () => {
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
    box.firstChild.textContent = `${PLANS[s.plan].icon} ${'👷'.repeat(s.workers)}`;
    const acts = document.createElement('div');
    acts.className = 'bld-row';
    const hire = document.createElement('button');
    hire.textContent = s.why === 'time' || s.why === 'coins' ? '👷 Back to work!' : '👷 Change crew';
    hire.addEventListener('click', () => {
      this.sounds.click();
      this.net.send({ t: 'crew', workers: this.workers, hours: this.hours });
    });
    acts.append(hire, button('🧭', false, () => {
      this.close();
      this.guide({ x: s.x, z: s.z, icon: '👷', what: `👷 ${PLANS[s.plan].icon}` });
    }, 'Show me the way'), button(this.sure ? '✔️ Sure?' : '🛑 Stop', false, () => {
      if (this.sure) this.net.send({ t: 'crew_stop' });
      this.sure = !this.sure;
      this.render();
    }, 'Send them home (what they built stays)'));
    el.append(box, ...this.crewRows(), acts);
  }

  renderPlans(el) {
    this.sure = false;
    const o = this.opts(), p = PLANS[this.plan], plan = drawPlan(this.plan, o);
    const plans = document.createElement('div');
    plans.className = 'bld-plans';
    for (const [id, q] of Object.entries(PLANS)) {
      const b = document.createElement('button');
      b.className = `secondary${id === this.plan ? ' on' : ''}`;
      b.innerHTML = '<span class="big"></span><span></span>';
      b.firstChild.textContent = q.icon;
      b.lastChild.textContent = q.name;
      b.addEventListener('click', () => {
        this.plan = id;
        this.sounds.click();
        this.render();
      });
      plans.append(b);
    }
    const pick = (k, v) => () => {
      o[k] = v;
      this.sounds.click();
      this.render();
    };
    const side = document.createElement('div');
    side.className = 'bld-side';
    const canvas = document.createElement('canvas');
    canvas.width = 520;
    canvas.height = 360;
    side.append(canvas);
    if (p.sizes > 1) side.append(this.chips('📐', SIZE_NAMES.slice(0, p.sizes).map((n, i) => button(n, o.s === i, pick('s', i)))));
    if (p.floors) {
      const [lo, hi, , step = 1] = p.floors, count = document.createElement('b');
      count.textContent = o.floors;
      side.append(this.chips('🏢', [button('➖', false, pick('floors', Math.max(lo, o.floors - step))), count, button('➕', false, pick('floors', Math.min(hi, o.floors + step)))]));
    }
    const colors = Object.assign([...this.colors()], SHINY), swatch = (k, id) => {
      const b = button('', o[k] === id, pick(k, id), id ? BLOCKS[id].name : 'As it is');
      b.classList.add('bld-swatch');
      if (id) b.style.background = colors[id] ? `rgb(${colors[id].map(Math.round).join()})` : '#888';
      else b.textContent = '✨';
      return b;
    };
    const mats = p.wall ? MATERIALS : [0, ...MATERIALS];
    side.append(this.chips('🧱', mats.map(id => swatch('wall', id))), this.chips('🎨', mats.map(id => swatch('trim', id))));
    if (p.glow) side.append(this.chips('💡', GLOWS.map(id => swatch('glow', id))));
    if (p.extra) side.append(this.chips('🛋️', [button('✅', o.extra, pick('extra', true)), button('❌', !o.extra, pick('extra', false))]));
    side.append(...this.crewRows());

    const n = plan.cells.length, time = n * BLOCK_TIME / this.workers, [w, d] = [plan.size[1] - plan.size[0] + 1, plan.size[3] + 1];
    const info = document.createElement('div');
    info.className = 'bld-info';
    info.textContent = `📐 ${w} × ${d} · 🧱 ${n} · ⏱️ ${mins(time)} · 🪙 ${this.cost(n)}`;
    const go = document.createElement('button');
    const fits = this.lands().some(c => this.fits(c, w, d) || this.fits(c, d, w));
    go.textContent = fits ? '📍 Pick the spot' : `🚩 ${w} × ${d} ❓`;
    go.disabled = !fits;
    go.addEventListener('click', () => this.startPlacing());
    canvas.after(info, go); // (always in sight: the choices scroll)
    el.append(plans, side);
    this.draw(canvas, plan.cells);
  }

  cost = n => Math.ceil(n * BLOCK_TIME * WAGE / 3600);
  lands = () => this.claims().filter(c => c.key === nameKey(this.me()));
  fits = (c, w, d) => c.x1 - c.x0 + 1 >= w && c.z1 - c.z0 + 1 >= d;

  // The little picture: from up in the air, off to its front right.
  draw(canvas, cells) {
    const g = canvas.getContext('2d'), colors = Object.assign([...this.colors()], SHINY), have = new Map();
    for (const c of cells) have.set((c[0] + 64) + (c[2] + 64) * 256 + c[1] * 65536, c);
    const solid = (a, y, b) => {
      const c = have.get((a + 64) + (b + 64) * 256 + y * 65536);
      return !!c && typeof c[3] === 'number' && !BLOCKS[blockId(c[3])]?.shape && blockId(c[3]) !== 9;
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
      const color = colors[id] || [170, 130, 95], h = ['flat', 'rail'].includes(BLOCKS[id].shape) ? 0.1 : 1;
      g.globalAlpha = id === 9 || id === 59 ? 0.55 : 1;
      if (!solid(a, y, b - 1)) face(color, 0.86, [[a, y, b], [a + 1, y, b], [a + 1, y + h, b], [a, y + h, b]]);
      if (!solid(a + 1, y, b)) face(color, 0.66, [[a + 1, y, b], [a + 1, y, b + 1], [a + 1, y + h, b + 1], [a + 1, y + h, b]]);
      if (!solid(a, y + 1, b)) face(color, 1.08, [[a, y + h, b], [a + 1, y + h, b], [a + 1, y + h, b + 1], [a, y + h, b + 1]]);
    }
    g.globalAlpha = 1;
  }

  // ---------- Choosing the spot ----------

  startPlacing() {
    this.placing = true;
    this.close();
    this.toast('📍 🖱️');
  }

  stopPlacing() {
    this.placing = false;
    this.ghost.visible = false;
  }

  // Every frame while you're choosing: its front where you're looking, facing you, kept on your land.
  update(player, visible) {
    if (!this.placing) return;
    this.ghost.visible = visible;
    if (!visible) return;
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
    return this.spot.ok ? '📍 Click: build here · Right-click: ❌' : '🚩 On your own land · Right-click: ❌';
  }

  // Click: this spot, then! (First: what's in the way, and what it all comes to.)
  choose() {
    const s = this.spot;
    if (!s.ok) return this.toast('🚩❓');
    let gone = 0;
    for (let x = s.rect[0]; x <= s.rect[2]; x++) for (let z = s.rect[1]; z <= s.rect[3]; z++) for (let y = 0; y <= WORLD.maxY; y++) if (this.blockAt(x, y, z)) gone++;
    const plan = this.plan, opts = { ...this.opts() }, { x, z, turn } = s, n = drawPlan(plan, opts).cells.length + gone, cost = this.cost(n);
    const lines = [`⏱️ ${mins(n * BLOCK_TIME / this.workers)} · 🪙 ${cost} (you have ${this.coins()}) · ${this.hours ? `⏰ ${this.hours} h` : '🏁'}`];
    if (gone) lines.unshift(`💥 ${gone} blocks here will be taken down first!`);
    this.stopPlacing();
    this.ask(`${PLANS[plan].icon} ${'👷'.repeat(this.workers)}`, lines.join(' '), gone ? '💥 👷 GO!' : '👷 GO!', '✕', () => {
      this.net.send({ t: 'hire', plan, opts, x, z, turn, workers: this.workers, hours: this.hours });
    }, () => {
      this.placing = true; // (a different spot, maybe)
    });
  }
}
