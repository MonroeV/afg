// 🧸 Little Kid Mode (since v1.16): for toddlers who've watched their big brothers and sisters
// play and want a go. They can press W and wiggle and click the mouse, and everything they do
// is something fun, never something that goes wrong:
// - The camera stays level: it eases back to looking straight ahead, so you can't end up staring
//   at the sky or the ground. Mouse up and down does nothing; side to side turns, gently.
// - Hold the mouse button (or W, or an arrow) and you walk. Every click: a hop and sparkles.
// - Walk into a step and you hop up it. Walk into a wall and you turn, slowly, to go along it.
// - Any other key: a wave, a dance, a hop, hearts. Nothing that opens a menu, breaks or builds
//   blocks, gets in a car, or types in the chat.
// - The busy bits of the screen are hidden. (You still see through your own eyes: V changes it.)
// - How fast the mouse turns you: its own slider, on the pause screen (sens).
// Grown-ups switch it on and off from the menu (turning it off is press-and-hold, so a toddler
// can't do it by accident).

const PASS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'Escape', 'KeyG', 'KeyB']);
const ARROWS = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' };
const LEVEL = -0.12; // (looking a little down: the ground just ahead, and the world)
const TURN = Math.PI / 2;

export class Toddler {
  // game: { player, keys, solid(x, y, z), fun(kind), riding() }
  constructor(game) {
    this.game = game;
    this.on = false;
    this.mouseW = false; // W held down by the mouse button (not the keyboard)
    this.hopFrames = 0; // a pretend Space press (a hop): for this many more frames
    this.blocked = 0; // how long we've been walking without getting anywhere
    this.fromX = this.fromZ = 0; // (from where)
    this.turning = 0; // radians still to turn (to go along a wall)
    this.funAt = 0;
    this.sens = 0.55; // how fast the mouse turns you (settings.toddlerSens)
  }

  set(on) {
    this.on = !!on;
    document.body.classList.toggle('toddler', this.on);
    if (!this.on) this.release(0);
  }

  // A key went down: true if it's been dealt with (don't do anything else with it).
  key(e) {
    if (!this.on) return false;
    if (PASS.has(e.code)) return false;
    e.preventDefault();
    if (e.repeat) return true;
    const to = ARROWS[e.code];
    if (to) {
      this.game.keys.add(to);
      return true;
    }
    // Anything else: something fun (but not too often).
    const now = performance.now();
    if (now - this.funAt > 450) {
      this.funAt = now;
      this.game.fun(['hop', 'wave', 'hearts', 'dance', 'hop', 'sparkle'][Math.floor(Math.random() * 6)]);
    }
    return true;
  }

  keyUp(e) {
    const to = ARROWS[e.code];
    if (this.on && to) this.game.keys.delete(to);
  }

  // The mouse: any button, hold it and you walk; a click is a hop and some sparkles.
  click() {
    if (!this.on) return false;
    const keys = this.game.keys;
    if (!keys.has('KeyW')) {
      keys.add('KeyW');
      this.mouseW = true;
    }
    const now = performance.now();
    if (now - this.funAt > 300) {
      this.funAt = now;
      this.game.fun(Math.random() < 0.7 ? 'hop' : 'sparkle');
    }
    return true;
  }

  release() {
    if (this.mouseW) this.game.keys.delete('KeyW');
    this.mouseW = false;
  }

  // Turning with the mouse: side to side only, gently, never a wild spin.
  look(dx) {
    return Math.max(-30, Math.min(30, dx)) * this.sens;
  }

  // Every frame (walking about, not in a vehicle).
  update(dt) {
    if (!this.on || this.game.riding()) return;
    const { player, keys } = this.game;
    // Ease back to looking straight ahead.
    player.pitch += (LEVEL - player.pitch) * (1 - Math.exp(-4 * dt));
    if (player.flying) player.flying = false;
    // A pretend hop (from a click, a key, or a step in the way): Space is let go again after the
    // walking's seen it (a couple of frames, however slow they are).
    if (this.hopFrames && --this.hopFrames === 0) keys.delete('Space');
    // Turning along a wall.
    if (this.turning) {
      const step = Math.sign(this.turning) * Math.min(Math.abs(this.turning), 2.4 * dt);
      player.yaw += step;
      this.turning -= step;
      if (Math.abs(this.turning) < 1e-3) this.turning = 0;
    }
    const going = keys.has('KeyW') && !keys.has('KeyS');
    const { x, y, z } = player.pos;
    if (!going || player.climbing || this.turning) {
      this.blocked = 0;
      this.fromX = x;
      this.fromZ = z;
      return;
    }
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), fy = Math.floor(y + 0.01);
    const ahead = (d, dy) => this.game.solid(Math.floor(x + fx * d), fy + dy, Math.floor(z + fz * d));
    // A step up (one block, room above it): hop!
    if (player.onGround && ahead(0.7, 0) && !ahead(0.7, 1) && !ahead(0.7, 2) && !this.game.solid(Math.floor(x), fy + 2, Math.floor(z))) this.hop();
    // Not getting anywhere (into something too tall, or hopping and hopping at something it
    // can't get over): after a moment, turn to go along it (toward the side that's open).
    this.blocked += dt;
    if (Math.hypot(x - this.fromX, z - this.fromZ) > 0.8) {
      this.blocked = 0;
      this.fromX = x;
      this.fromZ = z;
    }
    if (this.blocked > 1.2) {
      this.blocked = 0;
      const open = a => {
        const sx = -Math.sin(player.yaw + a), sz = -Math.cos(player.yaw + a);
        return !this.game.solid(Math.floor(x + sx * 1.2), fy, Math.floor(z + sz * 1.2)) && !this.game.solid(Math.floor(x + sx * 1.2), fy + 1, Math.floor(z + sz * 1.2));
      };
      const left = open(TURN), right = open(-TURN);
      this.turning = left && !right ? TURN : right && !left ? -TURN : left ? (Math.random() < 0.5 ? TURN : -TURN) : Math.PI;
    }
  }

  hop() {
    if (this.hopFrames) return;
    this.game.keys.add('Space');
    this.hopFrames = 2;
  }
}
