// The gas pumps people have at home (since v1.43), on your screen: how full each one is, the news
// from the gas truck (it can't get there, it's on its way, all full), and the trucks on the map.
// The rules are in shared/gastrucks.js.
import { HOME_TANKS } from './shared/gastrucks.js';

export class GasPumps {
  // guide(spot): shows the way there ({ x, z, icon, what }); forget(): stops showing it.
  constructor({ sounds, toast, chat, guide, forget, words }) {
    Object.assign(this, { sounds, toast, chat, guide, forget, words });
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

  // Now and then: where the trucks are, for the map.
  update(dt, cars, minimap) {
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
