// 🧸 Little Kid Mode (since v1.16): for toddlers who've watched their big brothers and sisters
// play and want a go. They can press W and wiggle and click the mouse, and everything they do
// is something fun, never something that goes wrong:
// - The camera stays nearly level: mouse up and down tilts it a little (since v1.29: a peek up at
//   a tower, or down at your feet), never far, and a moment after you stop it eases back to
//   looking straight ahead, so you can't end up staring at the sky or the ground. Side to side
//   turns, gently.
// - Hold the mouse button (or W, or an arrow) and you walk. Shift runs, and a slider on the pause
//   screen (speed) makes you faster all the time (both since v1.66).
// - A left click builds a whole building all at once (a house, a castle, a tower, a barn...,
//   with doors and furniture inside), or now and then a little toy (a rainbow tower, a tree, a
//   heart, a trampoline...). A right click on one of yours pops it. (shared/toys.js: on land
//   that isn't theirs they go when they leave.)
// - Walk into a step and you hop up it. Stuck against a wall (or anything)? You turn, gently,
//   until you can walk again.
// - Space (or the ✋ on a touch screen) uses what you're looking at, since v1.29: opens and shuts
//   a door, sits on a chair, hugs a teddy, plays a piano, pets a pet... (only the safe things:
//   main.js toddlerUse). Looking at nothing like that, it's a hop, as before.
// - Driving and flying (since v1.47): Space, E, a right click (or the ✋) on a vehicle gets in, right
//   into the driver's seat, and it drives like it does for everyone. E (or 🚪) gets out. F and the
//   Flight Cape fly as they do for everyone too.
// - Coins (since v1.48): the same way, talk to people, shop, buy a vehicle, do the pizza and
//   package jobs, buy gas, pick ripe crops and find the castle's treasures.
// - Any other key: a wave, a dance, a hop, hearts. Nothing that breaks anyone's builds, or types in
//   the chat.
// - The busy bits of the screen are hidden. (You still see through your own eyes: V changes it.)
// - How fast the mouse turns you: its own slider, on the pause screen (sens).
// Grown-ups switch it on and off from the menu (turning it off is press-and-hold, so a toddler
// can't do it by accident).

const PASS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'Space', 'Escape', 'KeyG', 'KeyB']);
// In a vehicle, the keys that work it as well: out (E, X), down or boost, the camera, 🆘.
const RIDE = new Set(['KeyE', 'KeyX', 'ShiftLeft', 'ShiftRight', 'KeyV', 'KeyU']);
const FLY = new Set(['KeyF', 'KeyC', 'ShiftLeft', 'ShiftRight']); // (flying: stop, down, faster)
const ARROWS = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' };
const LEVEL = -0.12; // (looking a little down: the ground just ahead, and the world)
const TILT_UP = 0.5, TILT_DOWN = 0.45; // how far up and down the mouse can tilt it, from there
const TILT_HOLD = 1.2; // seconds after the last tilt before it eases back
const SPIN = 1.4; // how fast you turn when you're stuck (radians a second: gently)

export class Toddler {
  // game: { player, keys, solid(x, y, z), fun(kind), build(), pop(), use(), riding(),
  // vehicle(), inside(), spying(), canFly(), menu() }
  constructor(game) {
    this.game = game;
    this.on = false;
    this.mouseW = false; // W held down by the mouse button (not the keyboard)
    this.hopFrames = 0; // a pretend Space press (a hop): for this many more frames
    this.blocked = 0; // how long we've been walking without getting anywhere
    this.fromX = this.fromZ = 0; // (from where)
    this.spin = 0; // stuck: turning this way (1 left, -1 right) until the way's open
    this.spun = 0; // (how far, so far)
    this.lastSpin = 0;
    this.funAt = 0;
    this.sens = 0.55; // how fast the mouse turns you (settings.toddlerSens)
    this.speed = 1; // how fast you go: 1 as everyone, up to 2 (settings.toddlerSpeed)
    this.tilted = 0; // seconds since the mouse last tilted the camera up or down
    this.usedSpace = false; // Space went down on something to use (so holding it isn't a hop too)
  }

  set(on) {
    this.on = !!on;
    document.body.classList.toggle('toddler', this.on);
    if (!this.on) this.release(0);
  }

  // A key went down: true if it's been dealt with (don't do anything else with it).
  key(e) {
    if (!this.on) return false;
    const { game } = this, car = game.vehicle();
    if (game.menu()) return false; // (a shop or someone's question is open: its own keys, Esc to close)
    if (game.spying()) return false; // (a drone or the spy screens: their own keys, E to stop)
    if (car ? RIDE.has(e.code) : game.inside() ? e.code === 'KeyE' : game.player?.flying ? FLY.has(e.code) : e.code === 'KeyF' && game.canFly()) return false;
    if (e.code === 'KeyG' && car?.spec.easy) return true; // (the Chinook's menu: not for little ones)
    // E: get in (or use what you're looking at), like Space.
    if (e.code === 'KeyE' && !e.repeat && game.use()) {
      e.preventDefault();
      return true;
    }
    // Space: use what you're looking at (a door, a chair...), or else hop.
    if (e.code === 'Space' && (this.usedSpace || (!e.repeat && !game.player?.flying && game.use()))) { // (flying: Space is up)
      e.preventDefault();
      this.usedSpace = true;
      return true;
    }
    // M: Map Warp, if they have it (the map opens: click where to go).
    if (e.code === 'KeyM' && !e.repeat && this.game.mapWarp?.()) {
      e.preventDefault();
      return true;
    }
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
    if (e.code === 'Space') this.usedSpace = false;
    const to = ARROWS[e.code];
    if (this.on && to) this.game.keys.delete(to);
  }

  // The mouse: any button, hold it and you walk. A left click builds something, a right click
  // pops one of yours (if you're looking at it); the middle one, a hop.
  click(button = 0) {
    if (!this.on) return false;
    const keys = this.game.keys;
    if (!keys.has('KeyW')) {
      keys.add('KeyW');
      this.mouseW = true;
    }
    const now = performance.now();
    if (now - this.funAt > 300) {
      this.funAt = now;
      if (button === 0) this.game.build(); // a building (or a little toy)
      else if (button === 2) this.game.pop(); // pop one of yours
      else this.game.fun(Math.random() < 0.7 ? 'hop' : 'sparkle');
    }
    return true;
  }

  release() {
    if (this.mouseW) this.game.keys.delete('KeyW');
    this.mouseW = false;
  }

  // Turning with the mouse: side to side, gently, never a wild spin.
  look(dx) {
    return Math.max(-30, Math.min(30, dx)) * this.sens;
  }

  // And up and down: a little tilt, gently (update keeps it near level).
  tilt(dy) {
    if (dy) this.tilted = 0;
    return Math.max(-20, Math.min(20, dy)) * this.sens * 0.8;
  }

  // Every frame (walking about, not in a vehicle).
  update(dt) {
    if (!this.on) return;
    const { player, keys } = this.game;
    // Never far from level, and a moment after the last tilt, easing back to straight ahead (sitting
    // down too; in a vehicle it's the vehicle's camera, and this does no harm).
    player.pitch = Math.max(LEVEL - TILT_DOWN, Math.min(LEVEL + TILT_UP, player.pitch));
    this.tilted += dt;
    if (this.tilted > TILT_HOLD) player.pitch += (LEVEL - player.pitch) * (1 - Math.exp(-2.5 * dt));
    // A pretend hop (from a click, a key, or a step in the way): Space is let go again after the
    // walking's seen it (a couple of frames, however slow they are).
    // (Before the next line: getting in mid-hop mustn't leave Space held down.)
    if (this.hopFrames && --this.hopFrames === 0) keys.delete('Space');
    if (this.game.riding()) return;
    const going = keys.has('KeyW') && !keys.has('KeyS');
    const { x, y, z } = player.pos;
    const fy = Math.floor(y + 0.01);
    const solid = (a, d, dy) => this.game.solid(Math.floor(x - Math.sin(player.yaw + a) * d), fy + dy, Math.floor(z - Math.cos(player.yaw + a) * d));
    const open = a => !solid(a, 0.6, 0) && !solid(a, 0.6, 1) && !solid(a, 1.2, 0) && !solid(a, 1.2, 1);
    const still = () => {
      this.blocked = 0;
      this.fromX = x;
      this.fromZ = z;
    };
    if (!going || player.climbing || player.flying) {
      this.spin = 0;
      return still();
    }
    // Stuck: turning, gently, until the way ahead is open (then walking on that way).
    if (this.spin) {
      const step = this.spin * SPIN * dt;
      player.yaw += step;
      this.spun += Math.abs(step);
      if ((this.spun > 0.25 && open(0)) || this.spun > Math.PI * 2) {
        this.spin = 0;
        still();
      }
      return;
    }
    // A step up (one block, room above it): hop!
    if (player.onGround && solid(0, 0.7, 0) && !solid(0, 0.7, 1) && !solid(0, 0.7, 2) && !this.game.solid(Math.floor(x), fy + 2, Math.floor(z))) this.hop();
    // Not getting anywhere (into something too tall, or hopping and hopping at something it
    // can't get over): after a moment, start turning (toward the side that's more open, or the
    // same way as last time, so it doesn't go back and forth in a corner).
    this.blocked += dt;
    if (Math.hypot(x - this.fromX, z - this.fromZ) > 0.8) {
      still();
      this.lastSpin = 0;
    }
    if (this.blocked > 0.9) {
      let dir = this.lastSpin;
      if (!dir) {
        let l = 0, r = 0;
        for (let a = 0.4; a <= Math.PI; a += 0.4) {
          if (!l && open(a)) l = a;
          if (!r && open(-a)) r = a;
        }
        dir = l && (!r || l < r) ? 1 : r ? -1 : Math.random() < 0.5 ? 1 : -1;
      }
      this.spin = this.lastSpin = dir;
      this.spun = 0;
    }
  }

  hop() {
    if (this.hopFrames) return;
    this.game.keys.add('Space');
    this.hopFrames = 2;
  }
}
