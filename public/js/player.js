// First-person movement and collision.
// Collision works with boxes, so thin doors and car roofs feel solid in the right places.
import * as THREE from 'three';
import { BLOCKS, SPAWN, blockId, blockMeta, shapeOf, itemOf, floorOf, isSnowyAt, WATER_DEPTH } from './shared/blocks.js';

const HALF_WIDTH = 0.3;
export const HEIGHT = 1.8;
export const EYE_HEIGHT = 1.62;
export const CROUCH_DROP = 0.32; // how much lower your eyes are when you crouch

const WALK_SPEED = 6;
const SPRINT_SPEED = 9.5;
const FLY_SPEED = 14;
const GRAVITY = 28;
const JUMP_SPEED = 9;
const BOUNCE_SPEED = 19;
const STEP_UP = 0.3; // walking into something this low (a step of some stairs), you step up onto it
const GIANT_STEP = 1.05; // (ginormous: a whole block is just a step)
const CROUCH_SPEED = 2.4;
const BOOST_SPEED = 22; // speed pads
const PARACHUTE_FALL = 3.2; // how fast you float down under a parachute
const BOOST_TIME = 0.7;
const BALLOON_FALL = 2.4; // holding a balloon, you float down this fast
const SKI_MAX = 24; // the fastest you can go on skis
const SNEAKER_SPEED = 1.7, SNEAKER_JUMP = 11.5; // Super Sneakers
const LIGHTNING_SPEED = 2.4; // ⚡ Lightning Speed (a superpower, since v1.19)
// 🕸️ The Web Shooter (a superpower, since v1.19): the web pulls you toward where it stuck, this
// hard (it beats gravity), up to this fast, for this long at most.
const WEB_PULL = 46, WEB_MAX = 26, WEB_TIME = 2.5;
const MOON_JUMP = 10.8; // the Space Cadets' moon boots
const AXES = { x: 0, y: 1, z: 2 };
const HARD_LANDING = -32; // landing this fast (falling about 18 blocks) hurts
// Swimming (since v0.73): in deep water you float with your head out (your feet down here, the
// surface being at about 0), paddle about slower than walking, Space swims up (and climbs out
// at the edge), C (or Ctrl) dives.
const FLOAT_Y = -1.27, SWIM_SPEED = 3.2, SWIM_UP = 2.8, SWIM_DOWN = 2.6, CLIMB_OUT = 7.6;

export class Player {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3(SPAWN.x, SPAWN.y, SPAWN.z); // feet position
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.flying = false;
    this.sprinting = false;
    this.moving = false;
    this.extraBoxes = () => []; // other solid things, like cars
    this.bouncePower = () => BOUNCE_SPEED; // how hard a bounce pad at (x, y, z) launches you
    this.keys = new Set();
    this.stick = null; // { x, y } from a touch joystick, if there is one
    this.crouching = false;
    this.balloon = false; // holding a balloon: you float down gently
    this.jetpack = false; // holding the jetpack: Space blasts you up
    this.jetting = false;
    this.boost = new THREE.Vector3(); // a speed pad's push
    this.boostT = 0;
    this.lightning = false; // ⚡ Lightning Speed on
    this.kidSpeed = 1; // 🧸 Little Kid Mode's speed slider
    this.web = false; // 🕸️ swinging on a web, stuck at webAt
    this.webAt = new THREE.Vector3();
    this.webT = 0;
    this.webbed = false; // (came off a web: no "ouch" on landing, heroes land just fine)
  }

  // 🕸️ A web stuck at (x, y, z): off you go!
  shootWeb(x, y, z) {
    this.webAt.set(x, y, z);
    this.web = true;
    this.webbed = true;
    this.webT = 0;
    if (this.onGround) this.vel.y = Math.max(this.vel.y, 6);
    this.onGround = false;
  }

  letGoWeb() {
    this.web = false;
  }

  respawn() {
    this.pos.set(SPAWN.x, SPAWN.y, SPAWN.z);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
  }

  look(dx, dy, sensitivity) {
    this.yaw -= dx * sensitivity;
    this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch - dy * sensitivity));
  }

  // keys: a Set of KeyboardEvent.code values currently held down
  update(dt, keys) {
    this.keys = keys;
    let forward = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    let strafe = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    // A touch joystick moves you smoothly: push it a little to walk slowly.
    const analog = this.stick && (this.stick.x || this.stick.y);
    if (analog) {
      forward = this.stick.y;
      strafe = this.stick.x;
    }
    this.sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
    this.moving = forward !== 0 || strafe !== 0;

    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wish = new THREE.Vector3(-sin * forward + cos * strafe, 0, -cos * forward - sin * strafe);
    if (wish.lengthSq() > (analog ? 1 : 0)) wish.normalize();

    this.climbing = !this.flying && this.onLadder();
    if (this.web && (this.flying || this.climbing || this.inWater())) this.web = false;
    const wasSwimming = this.swimming;
    this.swimming = !this.flying && !this.climbing && this.inWater();
    if (this.swimming && !wasSwimming) {
      // Splash! (In you go: the water slows a fall right down.)
      this.onSplash?.(Math.min(1, Math.abs(this.vel.y) / 12));
      this.vel.y *= 0.25;
      if (this.parachute) {
        this.parachute = false;
        this.onLanded?.();
      }
    }
    // Ctrl or C to crouch (C is "down" while flying, or swimming).
    this.crouching = !this.flying && !this.climbing && !this.swimming && (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyC'));
    if (this.crouching) this.sprinting = false;
    this.speedPad(dt);
    if (this.climbing) {
      // On a ladder: W or Space climbs, S or C climbs down, otherwise you hold on.
      const up = keys.has('KeyW') || keys.has('Space');
      const down = keys.has('KeyS') || keys.has('KeyC');
      this.vel.y = up ? 3.6 : down ? -3.6 : 0;
      const k = 1 - Math.exp(-14 * dt);
      this.vel.x += (wish.x * WALK_SPEED * 0.6 - this.vel.x) * k;
      this.vel.z += (wish.z * WALK_SPEED * 0.6 - this.vel.z) * k;
    } else if (this.swimming) {
      // Paddling about: slower than walking. Space swims up (or, at the edge, climbs out onto
      // the bank), C dives down; otherwise you float back up with your head out of the water.
      const speed = SWIM_SPEED * (this.sprinting ? 1.4 : 1);
      const k = 1 - Math.exp(-4 * dt);
      this.vel.x += (wish.x * speed - this.vel.x) * k;
      this.vel.z += (wish.z * speed - this.vel.z) * k;
      const kv = 1 - Math.exp(-4 * dt);
      if (keys.has('Space')) {
        if (this.pos.y > FLOAT_Y - 0.35 && this.atBank(wish)) this.vel.y = CLIMB_OUT;
        else this.vel.y += (SWIM_UP - this.vel.y) * kv;
      } else if (keys.has('KeyC') || keys.has('ControlLeft') || keys.has('ControlRight')) {
        this.vel.y += (-SWIM_DOWN - this.vel.y) * kv;
      } else {
        this.swimT = (this.swimT || 0) + dt;
        const target = FLOAT_Y + Math.sin(this.swimT * 2.2) * 0.04;
        this.vel.y += (Math.max(-2, Math.min(2, (target - this.pos.y) * 3)) - this.vel.y) * (1 - Math.exp(-3 * dt));
      }
    } else if (this.flying) {
      const speed = this.sprinting ? FLY_SPEED * 1.8 : FLY_SPEED;
      const up = (keys.has('Space') ? 1 : 0) - (keys.has('KeyC') || keys.has('ControlLeft') ? 1 : 0);
      const target = new THREE.Vector3(wish.x * speed, up * speed, wish.z * speed);
      this.vel.lerp(target, 1 - Math.exp(-10 * dt));
    } else if (this.parachute) {
      // Floating down under a parachute: steer it gently with WASD (it keeps drifting a little).
      const k = 1 - Math.exp(-1.5 * dt);
      this.vel.x += (wish.x * 5 - this.vel.x) * k;
      this.vel.z += (wish.z * 5 - this.vel.z) * k;
    } else if (this.skiOn(wish, keys, dt)) {
      // (Skiing: see skiOn.)
    } else {
      // (Playing tag, noPowers: only how hungry you are counts, since v1.35. Fair for everyone.)
      const boost = this.noPowers ? 1 : Math.max(this.kidSpeed, this.lightning ? LIGHTNING_SPEED : this.sneakers || this.isleFast ? SNEAKER_SPEED : 1) * (this.hurtMul ?? 1) * (this.explorerBoots ? 1.1 : 1) * (this.size < 1 ? 0.6 : this.size > 1 ? 1.4 : 1);
      const speed = (this.crouching ? CROUCH_SPEED : this.sprinting ? SPRINT_SPEED : WALK_SPEED) * (this.hungerMul ?? 1) * boost; // (tiny: little steps; ginormous: big strides; hungry: a bit slower; explorer's boots: a bit faster)
      // Less control in the air, and almost none while flying out of a cannon (a jetpack
      // steers better).
      // (Ice is slippery: you slide about on it.)
      // (On a web: hardly any, the web's doing the pulling.)
      const accel = this.web ? 0.4 : this.onGround ? (this.surface() === 'ice' ? 1.6 : 14) : this.launched ? 0.4 : this.jetting ? 6 : 3;
      const k = 1 - Math.exp(-accel * dt);
      // A speed pad's push fades away over a moment.
      const push = this.boostT > 0 ? this.boostT / BOOST_TIME : 0;
      this.vel.x += (wish.x * speed + this.boost.x * push - this.vel.x) * k;
      this.vel.z += (wish.z * speed + this.boost.z * push - this.vel.z) * k;
      if (keys.has('Space') && this.onGround) {
        this.vel.y = this.noPowers ? JUMP_SPEED : (this.sneakers || this.isleHigh ? SNEAKER_JUMP : this.moonBoots ? MOON_JUMP : JUMP_SPEED) * (this.size > 1 ? 1.3 : 1); // (ginormous: big jumps)
        this.onGround = false;
      }
    }
    // 🕸️ On a web: pulled toward where it stuck (from about your middle). Close enough, or long
    // enough, and it lets go: you keep your speed and fly on.
    if (this.web) {
      this.webT += dt;
      const dx = this.webAt.x - this.pos.x, dy = this.webAt.y - (this.pos.y + 1), dz = this.webAt.z - this.pos.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < 1.8 || this.webT > WEB_TIME) this.web = false;
      else {
        const k = (WEB_PULL * dt) / d;
        this.vel.x += dx * k;
        this.vel.y += dy * k + GRAVITY * 0.6 * dt;
        this.vel.z += dz * k;
        const speed = this.vel.length();
        if (speed > WEB_MAX) this.vel.multiplyScalar(WEB_MAX / speed);
      }
    }
    // The jetpack: hold Space to blast upward (harder than gravity pulls you down).
    this.jetting = this.jetpack && !this.flying && !this.climbing && keys.has('Space') && this.pos.y < 60;
    if (this.jetting) {
      this.vel.y = Math.min(this.vel.y + 40 * dt, 7);
      this.launched = false;
    }
    // Gravity is added half before and half after moving, so a jump is just as high at
    // any frame rate (on a slow phone too).
    const falling = !this.climbing && !this.flying && !this.swimming;
    // Holding a balloon, you drift down slowly (jumps go just as high, though).
    const gravity = this.balloon && this.vel.y < 0 ? GRAVITY * 0.35 : GRAVITY;
    if (falling) this.vel.y -= gravity * dt / 2;

    this.unstick();
    const wasOnGround = this.onGround;
    this.onGround = false;
    // Crouching, you don't walk off edges: a step that would leave nothing under your
    // feet is taken back (like holding on with your toes).
    const guard = this.crouching && wasOnGround && falling;
    for (const axis of ['x', 'z']) {
      const before = this.pos[axis];
      this.moveAxis(axis, this.vel[axis] * dt, wasOnGround && falling);
      if (guard && !this.supported()) {
        this.pos[axis] = before;
        this.vel[axis] = 0;
      }
    }
    this.moveAxis('y', this.vel.y * dt);
    if (falling && !this.onGround) this.vel.y -= gravity * dt / 2;
    if (this.balloon && falling && this.vel.y < -BALLOON_FALL) this.vel.y += (-BALLOON_FALL - this.vel.y) * (1 - Math.exp(-5 * dt));
    if (this.parachute) {
      if (this.vel.y < -PARACHUTE_FALL) this.vel.y += (-PARACHUTE_FALL - this.vel.y) * (1 - Math.exp(-3 * dt));
      // Down safely: the parachute folds away.
      if (this.onGround || this.climbing || this.flying) {
        this.parachute = false;
        this.onLanded?.();
      }
    }
    if (this.onGround && this.flying && !wasOnGround) this.flying = false;
  }

  // What we're standing on, if it's slippery: 'ice', or 'snow' (snow blocks, or the snowy
  // ground up north).
  surface() {
    const y = Math.floor(this.pos.y - 0.05);
    // Under the middle of our feet, or (standing on an edge) under the toes or heels.
    for (const [dx, dz] of [[0, 0], [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25], [-0.25, -0.25]]) {
      const x = Math.floor(this.pos.x + dx), z = Math.floor(this.pos.z + dz);
      if (y === -1) {
        // (Up north the ground is snowy, but not where there's a floor or a road on it.)
        const on = this.world.get(x, 0, z);
        if ((isSnowyAt(x, z) || this.winter) && this.world.isSolid(x, -1, z) && shapeOf(floorOf(on) || itemOf(on)) !== 'flat') return 'snow';
        continue;
      }
      const id = blockId(itemOf(this.world.get(x, y, z)));
      if (id === 88) return 'ice';
      if (id === 87 || (this.winter && id === 1)) return 'snow'; // (in winter the grass is under snow)
    }
    return null;
  }

  // Which way is downhill here (and how steep): from the heights of the ground around us.
  slope() {
    const x = Math.floor(this.pos.x), z = Math.floor(this.pos.z), y = Math.floor(this.pos.y + 0.05);
    const top = (cx, cz) => {
      for (let k = y + 1; k >= y - 3; k--) if (this.world.isSolid(cx, k, cz)) return k + 1;
      return y - 3;
    };
    // (Over a few blocks each way, so the steps of a slope feel like one smooth slope.)
    const clamp = v => Math.max(-1, Math.min(1, v));
    return [clamp((top(x - 2, z) - top(x + 2, z)) / 4), clamp((top(x, z - 2) - top(x, z + 2)) / 4)];
  }

  // Skis on snow (or ice): downhill pulls you along faster and faster, you carve round toward
  // where you're looking (hold W), A and D lean you sideways, and S digs in to slow down. Off the
  // edge of a step you keep flying along. Returns false when we aren't skiing.
  skiOn(wish, keys, dt) {
    this.skiT = Math.max(0, (this.skiT || 0) - dt);
    const snowy = this.skis && this.onGround && this.surface();
    if (snowy) this.skiT = 0.5;
    this.skiing = !!snowy && Math.hypot(this.vel.x, this.vel.z) > 2;
    if (!this.skis || (!snowy && this.skiT <= 0) || this.crouching) return false;
    // Downhill pulls you along, even in the moment you're in the air off the edge of a step.
    const [gx, gz] = this.slope();
    this.vel.x += gx * 18 * dt;
    this.vel.z += gz * 18 * dt;
    // S digs the skis in (a snowplough) to slow down.
    const drag = Math.exp(-(keys.has('KeyS') ? 2.8 : 0.15) * dt);
    this.vel.x *= drag;
    this.vel.z *= drag;
    if (snowy) {
      const speed = Math.hypot(this.vel.x, this.vel.z);
      // Carving: turn the way you're going toward the way you're looking.
      if (keys.has('KeyW') && speed > 1) {
        const want = Math.atan2(-Math.sin(this.yaw), -Math.cos(this.yaw)), now = Math.atan2(this.vel.x, this.vel.z);
        let d = Math.atan2(Math.sin(want - now), Math.cos(want - now));
        d = Math.max(-2.2 * dt, Math.min(2.2 * dt, d));
        const a = now + d;
        this.vel.x = Math.sin(a) * speed;
        this.vel.z = Math.cos(a) * speed;
        if (speed < 7) {
          this.vel.x += -Math.sin(this.yaw) * 5 * dt; // a little push with the poles
          this.vel.z += -Math.cos(this.yaw) * 5 * dt;
        }
      } else if (!keys.has('KeyS')) {
        this.vel.x += wish.x * 3 * dt;
        this.vel.z += wish.z * 3 * dt;
      }
      const sp = Math.hypot(this.vel.x, this.vel.z);
      if (sp > SKI_MAX) {
        this.vel.x *= SKI_MAX / sp;
        this.vel.z *= SKI_MAX / sp;
      }
      if (keys.has('Space')) {
        this.vel.y = JUMP_SPEED;
        this.onGround = false;
      }
    }
    return true;
  }

  // In deep water (swimming): water on the ground right here, and we're down in it.
  inWater() {
    return this.pos.y < 0.15 && this.world.deepWater(Math.floor(this.pos.x), Math.floor(this.pos.z));
  }

  // Swimming toward the edge of the water (dry land just ahead): a kick up gets us out.
  atBank(wish) {
    const len = Math.hypot(wish.x, wish.z);
    const dirs = len > 0.1 ? [[wish.x / len, wish.z / len]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
    return dirs.some(([dx, dz]) => !this.world.deepWater(Math.floor(this.pos.x + dx * 0.7), Math.floor(this.pos.z + dz * 0.7)));
  }

  // Is there something to stand on under our feet (no more than a small step down)?
  supported() {
    const p = this.pos, e = 0.001;
    const r = [p.x - HALF_WIDTH + e, p.y - 0.6, p.z - HALF_WIDTH + e, p.x + HALF_WIDTH - e, p.y + 0.01, p.z + HALF_WIDTH - e];
    return this.boxesNear(r).some(b => b[0] < r[3] && b[3] > r[0] && b[2] < r[5] && b[5] > r[2] && b[4] > r[1] && b[1] < r[4]);
  }

  // Standing on a speed pad shoots you off the way its arrows point.
  speedPad(dt) {
    this.boostT = Math.max(0, this.boostT - dt);
    if (!this.onGround || this.flying) return;
    const cell = this.world.get(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.02), Math.floor(this.pos.z));
    const pad = [itemOf(cell), floorOf(cell)].find(v => BLOCKS[blockId(v)]?.speedPad);
    if (pad === undefined) return;
    const a = (blockMeta(pad) & 3) * Math.PI / 2;
    if (this.boostT < BOOST_TIME - 0.15) this.onBoost?.();
    this.boost.set(Math.sin(a) * BOOST_SPEED, 0, Math.cos(a) * BOOST_SPEED);
    this.boostT = BOOST_TIME;
  }

  // Are we touching a ladder (at our feet or chest)? Checking a little below our feet
  // lets you climb just past the top rung, high enough to step off onto the wall.
  onLadder() {
    const p = this.pos;
    for (let x = Math.floor(p.x - HALF_WIDTH); x <= Math.floor(p.x + HALF_WIDTH - 1e-6); x++)
      for (let z = Math.floor(p.z - HALF_WIDTH); z <= Math.floor(p.z + HALF_WIDTH - 1e-6); z++)
        for (const y of [Math.floor(p.y - 0.12), Math.floor(p.y + 0.9)]) if (shapeOf(this.world.get(x, y, z)) === 'ladder') return true;
    return false;
  }

  box() {
    const p = this.pos;
    const k = this.size ?? 1, w = HALF_WIDTH * k;
    return [p.x - w, p.y, p.z - w, p.x + w, p.y + HEIGHT * k, p.z + w];
  }

  // All solid boxes that could touch the region [min, max].
  boxesNear(r) {
    const out = [];
    for (let x = Math.floor(r[0]); x <= Math.floor(r[3]); x++)
      for (let y = Math.floor(r[1]) - 1; y <= Math.floor(r[4]); y++) // one lower: railings stick up out of their cell
        for (let z = Math.floor(r[2]); z <= Math.floor(r[5]); z++) {
          if (y < 0 && y >= -WATER_DEPTH && this.world.deepWater(x, z)) continue; // (deep water: down we can go)
          this.world.cellBoxes(x, y, z, out);
        }
    for (const b of this.extraBoxes(r)) {
      if (b[0] < r[3] && b[3] > r[0] && b[1] < r[4] && b[4] > r[1] && b[2] < r[5] && b[5] > r[2]) out.push(b);
    }
    return out;
  }

  // Moves along one axis as far as possible without entering anything solid.
  moveAxis(axis, d, canStep = false) {
    if (d === 0) return;
    const a = AXES[axis];
    const p = this.box();
    const region = p.slice();
    if (d > 0) region[a + 3] += d;
    else region[a] += d;
    const o1 = (a + 1) % 3, o2 = (a + 2) % 3;
    let allowed = d, stopper = null;
    for (const b of this.boxesNear(region)) {
      // Only boxes that overlap us on the other two axes can block this move.
      if (b[o1] >= p[o1 + 3] - 1e-7 || b[o1 + 3] <= p[o1] + 1e-7) continue;
      if (b[o2] >= p[o2 + 3] - 1e-7 || b[o2 + 3] <= p[o2] + 1e-7) continue;
      if (d > 0 && b[a] >= p[a + 3] - 1e-4 && b[a] - p[a + 3] < allowed) {
        allowed = b[a] - p[a + 3];
        stopper = b;
      } else if (d < 0 && b[a + 3] <= p[a] + 1e-4 && b[a + 3] - p[a] > allowed) {
        allowed = b[a + 3] - p[a];
        stopper = b;
      }
    }
    this.pos[axis] += allowed;
    // A little step in the way (stairs): up onto it, if there's room.
    if (allowed !== d && canStep && stopper && !stopper.car && stopper[4] > this.pos.y + 1e-4 && stopper[4] - this.pos.y <= (this.size > 1 ? GIANT_STEP : STEP_UP) + 1e-4) {
      const y0 = this.pos.y, a0 = this.pos[axis];
      this.pos.y = stopper[4] + 1e-4;
      this.pos[axis] += d - allowed;
      if (!this.overlapsSomething()) return;
      this.pos.y = y0;
      this.pos[axis] = a0;
    }
    if (allowed !== d) {
      // Walking into a car pushes on it (and it pushes back: we stop).
      if (stopper?.car && axis !== 'y') this.onPushCar?.(stopper.car, axis, this.vel[axis]);
      const impact = this.vel[axis];
      this.vel[axis] = 0;
      if (axis === 'y' && d < 0) this.landed(impact);
    }
  }

  landed(impact = 0) {
    this.onGround = true;
    this.launched = false;
    // Bounce pads launch you upward.
    const x0 = Math.floor(this.pos.x - HALF_WIDTH), x1 = Math.floor(this.pos.x + HALF_WIDTH);
    const z0 = Math.floor(this.pos.z - HALF_WIDTH), z1 = Math.floor(this.pos.z + HALF_WIDTH);
    const y = Math.floor(this.pos.y - 0.01);
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++)
        if (BLOCKS[blockId(this.world.get(x, y, z))]?.bounce) {
          this.vel.y = this.bouncePower(x, y, z, this.keys);
          this.onGround = false;
          this.bounced = true;
          return;
        }
    // Beds are a little bouncy (everyone jumps on beds).
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++)
        if (impact < -4 && BLOCKS[blockId(itemOf(this.world.get(x, y, z)))]?.springy) {
          this.vel.y = Math.min(10, -impact * 0.6);
          this.onGround = false;
          this.springed = true;
          return;
        }
    // A big fall: ouch! (Not with a parachute, a balloon or the jetpack, of course.)
    // (Since v0.74.1 only a really big fall, about 18 blocks or more: little drops are fine.)
    if (impact < HARD_LANDING && !this.parachute && !this.balloon && !this.flying && !this.swimming && !this.webbed && !this.inWater()) this.onHardLanding?.(impact);
    this.webbed = this.web;
  }

  overlapsSomething() {
    const p = this.box();
    return this.boxesNear(p).some(b =>
      b[0] < p[3] - 1e-4 && b[3] > p[0] + 1e-4 && b[1] < p[4] - 1e-4 && b[4] > p[1] + 1e-4 && b[2] < p[5] - 1e-4 && b[5] > p[2] + 1e-4);
  }

  // If something appears inside us (e.g. someone built on top of us), pop up.
  unstick() {
    let tries = 0;
    while (this.overlapsSomething() && tries++ < 64) this.pos.y = Math.floor(this.pos.y) + 1;
  }

  // Would a block at (x,y,z) overlap the player?
  overlapsBlock(x, y, z) {
    const k = this.size ?? 1, w = HALF_WIDTH * k;
    return x + 1 > this.pos.x - w && x < this.pos.x + w &&
      y + 1 > this.pos.y && y < this.pos.y + HEIGHT * k &&
      z + 1 > this.pos.z - w && z < this.pos.z + w;
  }

  eye(target) {
    return target.set(this.pos.x, this.pos.y + EYE_HEIGHT * (this.size ?? 1), this.pos.z);
  }
}
