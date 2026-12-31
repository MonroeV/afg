// People talking out loud (since v1.53). The recordings are little files (about 10 KB each) that
// the browser fetches when somebody near you says something, and keeps for good. The server only
// ever sends each one once to each computer, straight from the disk: it does no work for them, and
// doesn't know who says what (shared/voicecast.js matches the words to the recording, here).
//
// They're only for a computer that can manage it: `on` is false on the Lowest graphics setting, on
// a slow or data-saving connection, with the sound off, or while the game's running slowly. Then
// it's speech bubbles, just as before. The browser unpacks each recording off to the side, so
// playing them doesn't hold up a frame.
import { asset } from './assets.js';
import { findClip, voiceOf } from './shared/voicecast.js';

const EAR = 15; // how near you have to be to hear somebody (blocks)
const AT_ONCE = 2; // people talking at the same time, and recordings on their way
const LATE = 2.5; // (seconds: it took longer than this to arrive? The moment's gone)
const KEEP = 36; // recordings kept unpacked, ready to play again
const SLOW = 1000 / 21, REST = 20000; // (frames slower than this, on average: no voices for a while)

export class Voices {
  // settings: { voices: 'auto' or 'off', quality }; canDo: is this computer up to it at all?
  constructor(sounds, settings, canDo) {
    this.sounds = sounds;
    this.settings = settings;
    this.canDo = canDo;
    this.list = null; // Set of `${voice}/${clip}` (null: not fetched yet)
    this.buffers = new Map(); // file -> AudioBuffer, in the order they were last used
    this.coming = new Map(); // file -> what to do when it's here
    this.queue = [];
    this.busy = 0;
    this.talking = new Map(); // who -> { stop, … }
    this.gap = 16;
    this.last = 0;
    this.frames = 0;
    this.restTill = 0;
    this.has = f => this.list.has(f);
  }

  get on() {
    return this.settings.voices !== 'off' && !this.why;
  }

  // What's stopping them ('': nothing). Shown in the settings.
  get why() {
    const net = navigator.connection;
    if (!this.canDo || this.settings.quality === 'lowest') return '🐢 (not on this computer)';
    if (!(this.sounds.volume > 0)) return '🔇';
    if (net?.saveData || /2g/.test(net?.effectiveType || '')) return '📶 (slow internet)';
    return performance.now() > this.restTill ? '' : '🐢⏳';
  }

  // Every frame drawn, and when (ms). (Since v1.54 it's the real time since the last one. It was
  // the game's own count, which runs up to a frame ahead, so 30 a second looked like 20.) One long
  // pause, something loading say, only counts as a slow frame.
  frame(now) {
    const ms = Math.min(100, now - this.last);
    this.last = now;
    this.gap += (ms - this.gap) * 0.02;
    if (this.gap > SLOW) this.restTill = performance.now() + REST;
    if (!this.list && !this.asking && ++this.frames > 300 && this.on) this.loadList();
  }

  // ---------- Fetching ----------

  ready(file) {
    return this.buffers.get(file) || null;
  }

  fetch(file, then = null) {
    if (this.buffers.has(file)) return void then?.();
    if (this.coming.has(file)) return void (then && this.coming.set(file, then));
    if (!this.sounds.ensure()) return;
    this.coming.set(file, then);
    this.queue.push(file);
    this.next();
  }

  next() {
    while (this.busy < AT_ONCE && this.queue.length) {
      const file = this.queue.shift();
      this.busy++;
      const url = `sounds/${file}.m4a`, people = file.startsWith('people/');
      fetch(people ? `${url}?v=${this.rev}` : asset(url)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
        .then(b => this.sounds.ctx.decodeAudioData(b)).then(buf => {
          this.buffers.set(file, buf);
          if (people) this.trim();
          this.coming.get(file)?.();
        }).catch(() => {}).finally(() => {
          this.coming.delete(file);
          this.busy--;
          this.next();
        });
    }
  }

  // Let go of the ones used longest ago.
  trim() {
    let n = this.buffers.size;
    for (const f of this.buffers.keys()) {
      if (n <= KEEP) return;
      if (f.startsWith('people/') && this.buffers.delete(f)) n--;
    }
  }

  forget(start) {
    for (const f of this.buffers.keys()) if (f.startsWith(start)) this.buffers.delete(f);
    this.queue = this.queue.filter(f => {
      const drop = f.startsWith(start);
      if (drop) this.coming.delete(f);
      return !drop;
    });
  }

  // ---------- Playing ----------

  // Play one that's here, from `at` seconds in. Returns { stop, duck } (or null).
  start(file, volume = 1, at = 0, over = null) {
    const buf = this.buffers.get(file), ctx = this.sounds.ctx;
    if (!buf || !ctx || !this.sounds.master || at >= buf.duration) return null;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf;
    g.gain.value = volume;
    src.connect(g).connect(this.sounds.master);
    src.onended = () => {
      g.disconnect();
      over?.();
    };
    src.start(0, Math.max(0, at));
    return {
      stop: () => src.stop(),
      // (Quieter for a while.)
      duck: (secs, to) => {
        const t = ctx.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(volume * to, t, 0.08);
        g.gain.setTargetAtTime(volume, t + secs, 0.25);
      },
    };
  }

  // Somebody says something. who: any id; look: what they look like (or voice: which voice);
  // far: how far off they are; names: the players' names.
  say(who, text, far, { look, small, voice = voiceOf(who, look, small), names } = {}) {
    if (far > EAR || !this.on) return;
    if (!this.list) return this.loadList(() => this.say(who, text, far, { voice, names }));
    const clip = this.list.size && findClip(this.has, voice, text, names);
    if (!clip) return;
    const file = `people/${clip}`, asked = performance.now();
    this.fetch(file, () => {
      if (performance.now() - asked > LATE * 1000) return;
      this.talking.get(who)?.stop(); // (one thing at a time)
      if (this.talking.size >= AT_ONCE && !this.talking.has(who)) return;
      const buf = this.buffers.get(file);
      this.buffers.delete(file);
      this.buffers.set(file, buf); // (used just now)
      const playing = this.start(file, 0.95 * (1 - far / (EAR + 3)), 0, () => this.talking.get(who) === playing && this.talking.delete(who));
      if (playing) this.talking.set(who, playing);
    });
  }

  loadList(then = null) {
    if (this.asking) return;
    this.asking = true;
    fetch(asset('sounds/people/list.json')).then(r => r.json()).then(({ rev, clips }) => {
      this.rev = rev;
      this.list = new Set(Object.entries(clips).flatMap(([v, all]) => all.map(c => `${v}/${c}`)));
      then?.();
    }).catch(() => (this.list = new Set())); // (no recordings: never mind)
  }
}
