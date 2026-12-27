// Residents' quests on your screen (the server keeps track of them: shared/quests.js): a row in
// the 📋 To do list saying what to do and for whom (in words, since v1.28: the pictures alone
// meant nothing to anyone), an arrow pointing the way, and markers floating over people's heads
// (and over places), visible through walls:
//   💬 over a resident who has a job for you, 📦 / 🎁 / 📍 over wherever you're going next.
import * as THREE from 'three';
import { STORES } from './shared/blocks.js';

const $ = id => document.getElementById(id);

function emojiSprite(text, size = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(48, 44, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(36, 74);
  ctx.lineTo(60, 74);
  ctx.lineTo(48, 92);
  ctx.fill();
  ctx.font = '46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 48, 46);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
  s.scale.setScalar(size);
  s.renderOrder = 10;
  return s;
}

export class QuestHud {
  constructor(scene) {
    this.scene = scene;
    this.info = { quest: null, available: [] };
    this.markers = new Map(); // what -> sprite
  }

  set(info) {
    this.info = info;
    const q = info.quest, card = $('quest-card');
    card.classList.toggle('hidden', !q);
    showTodo();
    if (!q) return;
    let icon, what, how;
    if (q.type === 'deliver') {
      [icon, what, how] = ['📦', `Take this package to ${q.toEmoji} ${q.toName}`, 'Walk up and talk to them'];
    } else if (q.type === 'fetch') {
      const store = STORES[q.store];
      [icon, what] = ['🎁', `Bring ${q.fromEmoji} ${q.fromName} a ${q.itemName}`];
      how = store ? `Buy one at ${store.icon} ${store.name}, hold it, talk to them` : 'Hold one in your hand and talk to them';
    } else if (q.visited) {
      [icon, what, how] = ['💬', `Go back and tell ${q.fromEmoji} ${q.fromName}`, 'Talk to them'];
    } else {
      [icon, what, how] = ['📍', `Go and see ${q.placeName}`, `for ${q.fromEmoji} ${q.fromName}`];
    }
    card.querySelector('.todo-icon').textContent = icon;
    card.querySelector('.todo-what').textContent = what;
    card.querySelector('.todo-how').textContent = how;
    card.querySelector('.todo-pay').textContent = `🪙 ${q.reward}`;
  }

  // Where the quest takes you next: a person (npc id) or a place.
  goal() {
    const q = this.info.quest;
    if (!q) return null;
    if (q.type === 'deliver') return { npc: q.to, icon: '📦' };
    if (q.type === 'fetch') return { npc: q.from, icon: '🎁' };
    return q.visited ? { npc: q.from, icon: '💬' } : { place: q.place, icon: '📍' };
  }

  marker(key, text, size) {
    let m = this.markers.get(key);
    if (!m) {
      m = emojiSprite(text, size);
      this.markers.set(key, m);
      this.scene.add(m);
    }
    m.visible = true;
    return m;
  }

  update(time, player, camera, npcs) {
    for (const m of this.markers.values()) m.visible = false;
    const bob = Math.sin(time * 3) * 0.12;
    // Residents with a job for you.
    for (const id of this.info.available || []) {
      const a = npcs.get(id);
      if (a) this.marker(`ask:${id}`, '💬', 0.9).position.set(a.pos.x, a.pos.y + 2.75 + bob, a.pos.z);
    }
    const g = this.goal();
    let tx = null, tz = null;
    if (g?.npc !== undefined) {
      const a = npcs.get(g.npc);
      if (a) {
        [tx, tz] = [a.pos.x, a.pos.z];
        this.marker(`goal:${g.icon}`, g.icon, 1.2).position.set(a.pos.x, a.pos.y + 2.9 + bob, a.pos.z);
      }
    } else if (g?.place) {
      [tx, tz] = g.place;
      this.marker('goal:place', '📍', 3).position.set(g.place[0], 9 + bob * 3, g.place[1]);
    }
    // The arrow on the row points the way (relative to where you're looking), and how far.
    pointTo($('quest-arrow'), $('quest-far'), tx, tz, player, camera);
  }
}

// The 📋 To do list (index.html #todo): shown while any of its rows is (this one, and the pizza,
// courier or detective job from main.js).
export function showTodo() {
  const list = $('todo');
  list.classList.toggle('hidden', !list.querySelector('.todo-row:not(.hidden)'));
}

// A row's arrow and distance: which way to go from where you're looking (hidden once you're
// there, or with nowhere to point).
const view = new THREE.Vector3();
export function pointTo(arrow, far, x, z, player, camera, near = 4) {
  const d = x === null ? 0 : Math.hypot(x - player.pos.x, z - player.pos.z);
  if (d < near) {
    if (arrow.style.visibility !== 'hidden') arrow.style.visibility = 'hidden';
    if (far.textContent) far.textContent = '';
    return d;
  }
  camera.getWorldDirection(view);
  const angle = Math.atan2(x - player.pos.x, -(z - player.pos.z)) - Math.atan2(view.x, -view.z);
  arrow.style.visibility = 'visible';
  arrow.style.transform = `rotate(${angle.toFixed(2)}rad)`;
  const text = `${Math.round(d)} m`;
  if (far.textContent !== text) far.textContent = text;
  return d;
}
