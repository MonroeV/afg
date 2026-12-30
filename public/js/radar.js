// The Nighthawk's radar (since v1.38): a round green scope while you're flying it. You're in the
// middle, the way you're heading is up, and every other aircraft for RANGE blocks around is on it:
// bright if somebody's flying it (▲ above you, ▼ below), dim if it's parked. A ping when a new one
// turns up in the air. Drawn a few times a second, on one little canvas.
const RANGE = 350, EVERY = 1 / 12, S = 300;

export class AirRadar {
  constructor(ping) {
    this.ping = ping;
    this.el = document.createElement('canvas');
    this.el.id = 'air-radar';
    this.el.className = 'hidden';
    this.el.width = this.el.height = S;
    document.body.append(this.el);
    this.g = this.el.getContext('2d');
    this.known = new Set(); // (the ones in the air we've pinged for)
    this.contacts = []; // what's on the scope: { id, x, y, up, live }
    this.t = this.sweep = 0;
  }

  // me: the Nighthawk you're flying (or null: put away).
  update(dt, me, list) {
    if (this.shown !== !!me) {
      this.shown = !!me;
      this.el.classList.toggle('hidden', !me);
      this.known.clear();
      this.t = 0;
    }
    if (!me) return;
    this.sweep = (this.sweep + dt * 2.2) % (Math.PI * 2);
    if ((this.t -= dt) > 0) return;
    this.t = EVERY;
    this.scan(me, list);
    this.draw();
  }

  scan(me, list) {
    const cos = Math.cos(me.h), sin = Math.sin(me.h);
    this.contacts.length = 0;
    for (const v of list) {
      if (v === me || !v.spec.flying || v.aboard) continue;
      const dx = v.pos.x - me.pos.x, dz = v.pos.z - me.pos.z;
      if (Math.hypot(dx, dz) > RANGE) {
        this.known.delete(v.id);
        continue;
      }
      const live = !!v.driver || !!v.falling;
      this.contacts.push({ id: v.id, x: (dx * cos - dz * sin) / RANGE, y: (dx * sin + dz * cos) / RANGE, up: v.pos.y - me.pos.y, live });
      if (!live) this.known.delete(v.id);
      else if (!this.known.has(v.id)) {
        this.known.add(v.id);
        this.ping();
      }
    }
  }

  draw() {
    const g = this.g, c = S / 2, r = c - 6;
    g.clearRect(0, 0, S, S);
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.fillStyle = 'rgba(2, 26, 12, 0.82)';
    g.fill();
    g.strokeStyle = 'rgba(70, 255, 140, 0.45)';
    g.lineWidth = 2;
    for (const k of [1, 0.66, 0.33]) {
      g.beginPath();
      g.arc(c, c, r * k, 0, Math.PI * 2);
      g.stroke();
    }
    // The sweep.
    g.beginPath();
    g.moveTo(c, c);
    g.arc(c, c, r, this.sweep - 0.5, this.sweep);
    g.fillStyle = 'rgba(70, 255, 140, 0.22)';
    g.fill();
    g.fillStyle = '#eafff1';
    g.font = '26px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('▲', c, c);
    for (const k of this.contacts) {
      const x = c + k.x * r * 0.94, y = c + k.y * r * 0.94;
      g.globalAlpha = k.live ? 1 : 0.45;
      g.fillStyle = k.live ? '#ff5252' : '#46ff8c';
      g.beginPath();
      g.arc(x, y, k.live ? 9 : 5, 0, Math.PI * 2);
      g.fill();
      if (k.live && Math.abs(k.up) > 6) g.fillText(k.up > 0 ? '▲' : '▼', x, y + (k.up > 0 ? -22 : 24));
    }
    g.globalAlpha = 1;
  }
}
