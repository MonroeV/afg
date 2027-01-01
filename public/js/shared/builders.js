// 👷 Builders for hire (since v1.44): up to three at a time, building one of the plans in
// buildplans.js on your own land, one block at a time, while you're in the game.
//
// First they take down whatever's in the way (from the top, a block at a time), then they build,
// from the ground up. They're paid by the hour, a coin at a time as they work, for as many hours
// as you hired them for (or till it's done). Out of hours, or out of coins, they stop, and the
// building waits just as it is till you hire them again. When you leave, they stop too.
//
// Or (since v1.46) they only take things down: everything in a box you mark on your land (plan CLEAR).
//
// What's left to do is always worked out from what's really there (a level at a time), so it's
// right after a restart, or if someone's changed something in the meantime.
import { WORLD, blockId, blockKey, blockMeta, blocksVehicles, carryPaint, floorOf, inBounds, itemOf, shapeOf, isCrop, isFlower, BLOCKS } from './blocks.js';
import { claimAt, nameKey } from './claims.js';
import { PLANS, cleanPlan, goesLast, planCells } from './buildplans.js';
import { NPC_ACT, NPC_POSE } from './npcs.js';
import { isRoad } from './gastrucks.js';

export const MAX_BUILDERS = 3;
export const WAGE = 120; // coins an hour, each
export const BLOCK_TIME = 1; // seconds a block, each
export const HIRE_HOURS = [1, 2, 3, 5, 0]; // (0: till it's done)
export const CLEAR = 'clear'; // the job that's only taking down: opts { w, d }, from its corner (x, z)
export const CLEAR_MAX = 48; // blocks each way
const FLY = 16; // blocks a second
const LEVELS = 6; // levels looked at in one tick (most are done already, or empty)
const TELL = 2; // seconds between telling the owner how it's going
const RETRY = 2; // seconds till they look again at a spot with someone (or a vehicle) in it
const FIRST_ID = -20001;
const NAMES = ['Bob', 'Dusty', 'Rosie', 'Max', 'Sandy', 'Cliff', 'Penny', 'Woody', 'Ruby'];
const SKINS = ['#e8b088', '#8d5524', '#c68642', '#f1c9a5', '#5c3a21'], HAIRS = ['short', 'ponytail', 'curly', 'spiky'];
const YELLS = ['🧱', '🔨', '👷', '📐', '💪', '🎵'];

const turnYaw = turn => turn * Math.PI / 2;

// Is what's there what the plan wants? (A door that's been opened, or a lamp switched off, is.)
function same(v, want) {
  if (v === want) return true;
  if (!v || blockId(itemOf(v)) !== blockId(itemOf(want)) || floorOf(v) !== floorOf(want)) return false;
  const def = BLOCKS[blockId(itemOf(want))], shape = shapeOf(itemOf(want));
  if (shape === 'door') return (blockMeta(itemOf(v)) & ~4) === (blockMeta(itemOf(want)) & ~4);
  return !!def.light || def.shape === 'elevator' || blockId(itemOf(want)) === 103;
}

export class Builders {
  constructor(room) {
    this.room = room;
    this.sites = new Map(); // by whose it is (nameKey)
    this.ids = 0;
  }

  // ---------- Saving ----------

  save() {
    return [...this.sites.values()].map(s => ({ key: s.key, plan: s.plan, opts: s.opts, x: s.x, z: s.z, turn: s.turn, workers: s.workers, left: Math.round(s.left), stage: s.stage, v: 3 }));
  }

  load(list) {
    this.sites.clear();
    for (const s of Array.isArray(list) ? list : []) {
      if (!s || typeof s.key !== 'string') continue;
      // (Started before v1.45, when the plans were different: it's finished the way it was.)
      const site = this.make(s.key, s.v ? s : { ...s, plan: `old_${s.plan}` });
      if (!site) continue;
      if (s.v === 2 && site.plan !== CLEAR) site.opts.was = 2; // (and so is one from v1.45)
      site.workers = Math.max(1, Math.min(MAX_BUILDERS, Math.floor(Number(s.workers)) || 1));
      site.left = Number.isFinite(s.left) ? s.left : 0;
      site.stage = s.stage === 'build' ? 'build' : 'clear';
      this.sites.set(s.key, site);
    }
  }

  // A building site, from what somebody asked for (null: it doesn't make sense).
  make(key, { plan, opts, x, z, turn }) {
    const o = plan === CLEAR ? this.box(opts) : typeof plan === 'string' ? cleanPlan(plan, opts) : null;
    if (!o || !Number.isInteger(x) || !Number.isInteger(z) || ![0, 1, 2, 3].includes(turn) || !inBounds(x, 0, z)) return null;
    return { key, plan, opts: o, x, z, turn, workers: 1, left: 0, stage: 'clear', why: '', crew: [], owed: 0, tellT: 0, y: null, todo: [], stuck: false, busy: false, idle: false, waitT: 0, levels: null, rect: null, done: 0, fixed: 0, top: 0 };
  }

  box(opts) {
    const { w, d } = opts || {}, ok = n => Number.isInteger(n) && n >= 1 && n <= CLEAR_MAX;
    return ok(w) && ok(d) ? { w, d } : null;
  }

  // Its blocks, by level (only worked out when they get to work).
  prepare(s) {
    if (s.levels) return;
    if (s.plan === CLEAR) {
      s.levels = [];
      s.rect = [s.x, s.z, s.x + s.opts.w - 1, s.z + s.opts.d - 1];
      this.restart(s);
      return;
    }
    const cells = planCells(s.plan, s.opts, s.x, s.z, turnYaw(s.turn));
    s.levels = [];
    s.rect = [Infinity, Infinity, -Infinity, -Infinity];
    for (const c of cells) {
      (s.levels[c[1]] ??= []).push(c);
      s.rect = [Math.min(s.rect[0], c[0]), Math.min(s.rect[1], c[2]), Math.max(s.rect[2], c[0]), Math.max(s.rect[3], c[2])];
    }
    s.total = cells.length;
    s.sums = [0]; // (how many blocks there are below each level)
    for (let y = 0; y < s.levels.length; y++) s.sums.push(s.sums[y] + (s.levels[y]?.length || 0));
    this.restart(s);
  }

  // How much there is to take down (counted when they start, and after a restart).
  count(s) {
    s.total = 0;
    s.done = 0;
    for (let y = 0; y <= WORLD.maxY; y++) s.total += this.toClear(s, y).length;
  }

  // Back to the start of what they're doing (at the top to clear, at the bottom to build).
  restart(s) {
    s.y = s.stage === 'clear' ? WORLD.maxY : 0;
    s.todo = [];
    s.stuck = false;
    s.fixed = 0;
    s.top = 0;
  }

  // Is the whole spot on one land that's theirs?
  onLand(s) {
    const [x0, z0, x1, z1] = s.rect, c = claimAt(this.room.claims, x0, z0);
    return !!c && c.key === s.key && x0 >= c.x0 && z0 >= c.z0 && x1 <= c.x1 && z1 <= c.z1;
  }

  // ---------- Hiring ----------

  hire(client, msg) {
    const key = nameKey(client.name), room = this.room;
    if (this.sites.has(key)) return client.send({ t: 'hired', no: 'busy' });
    const s = this.make(key, msg || {});
    if (!s || PLANS[s.plan]?.old || !this.terms(s, msg)) return;
    this.prepare(s);
    if (!this.onLand(s)) return client.send({ t: 'hired', no: 'land' });
    if (s.plan === CLEAR) {
      this.count(s);
      if (!s.total) return client.send({ t: 'hired', no: 'empty' });
    }
    if (room.wallet(client).coins < s.workers) return client.send({ t: 'hired', no: 'coins' });
    this.sites.set(key, s);
    client.send({ t: 'hired' });
    this.tell(s, client);
    room.log(`${client.name} hired ${s.workers} builder(s): ${PLANS[s.plan]?.name || 'taking things down'}`);
    room.onDirty();
  }

  // How many builders, and for how long.
  terms(s, { workers, hours }) {
    if (!Number.isInteger(workers) || workers < 1 || workers > MAX_BUILDERS || !HIRE_HOURS.includes(hours)) return false;
    s.workers = workers;
    s.left = hours ? hours * 3600 : -1;
    s.why = '';
    return true;
  }

  // More builders, or fewer, or more hours (or hired again after they'd stopped).
  change(client, msg) {
    const s = this.sites.get(nameKey(client.name));
    if (!s) return this.tell({ key: nameKey(client.name) }, client);
    if (!this.terms(s, msg || {})) return;
    this.tell(s, client);
    this.room.onDirty();
  }

  // That's enough: what's built stays as it is.
  stop(client) {
    const s = this.sites.get(nameKey(client.name));
    if (s) this.end(s);
    client.send({ t: 'site', site: null });
  }

  end(s) {
    this.sites.delete(s.key);
    this.sendHome(s);
    this.room.onDirty();
  }

  joined(client) {
    const s = this.sites.get(nameKey(client.name));
    client.send({ t: 'site', site: s ? this.info(s) : null });
  }

  info(s) {
    this.prepare(s);
    if (s.plan === CLEAR && s.total === undefined) this.count(s);
    // How far they've got: the level they're down to, or the blocks that are up.
    const pct = s.plan === CLEAR ? s.done / Math.max(1, s.total) : s.stage === 'clear' ? (s.top ? 1 - Math.max(0, s.y) / (s.top + 1) : 0) : s.fixed ? 0.99 : s.done / s.total;
    return {
      plan: s.plan, opts: s.opts, x: s.x, z: s.z, turn: s.turn, rect: s.rect, workers: s.workers, left: Math.round(s.left), stage: s.stage, why: s.why,
      pct: Math.round(pct * 1000) / 1000, eta: Math.ceil((s.stage === 'clear' && s.plan !== CLEAR ? s.total : s.total - s.done) * BLOCK_TIME / s.workers),
    };
  }

  tell(s, client = this.room.clientNamed(s.key)) {
    s.tellT = TELL;
    client?.send({ t: 'site', site: s.plan ? this.info(s) : null });
  }

  // ---------- Working ----------

  update(dt) {
    for (const s of [...this.sites.values()]) {
      const client = this.room.clientNamed(s.key);
      if (!client) {
        this.sendHome(s); // (nobody home: they'll be back when you are)
        continue;
      }
      this.work(s, client, dt);
    }
  }

  // They stop for now: out of hours ('time') or coins ('coins'), or the land's gone ('land').
  pause(s, client, why) {
    if (s.why !== why) {
      s.why = why;
      this.tell(s, client);
      this.room.onDirty();
    }
    this.sendHome(s);
  }

  work(s, client, dt) {
    this.prepare(s);
    if (s.left >= 0 && (s.left = Math.max(0, s.left - (s.crew.length && !s.idle ? dt : 0))) <= 0) return this.pause(s, client, 'time');
    const w = this.room.wallet(client);
    if (w.coins < 1) return this.pause(s, client, 'coins');
    if (!this.onLand(s)) return this.pause(s, client, 'land');
    if (['time', 'coins', 'land'].includes(s.why)) s.why = '';
    this.call(s);
    // Payday, a coin at a time.
    // (Not while there's nothing they can do but wait for someone to get out of the way.)
    if (!s.idle) s.owed += s.workers * WAGE / 3600 * dt;
    if (s.owed >= 1) {
      const n = Math.min(w.coins, Math.floor(s.owed));
      s.owed -= Math.floor(s.owed);
      w.coins -= n;
      this.room.sendWallet(client);
      this.room.onDirty();
    }
    if ((s.tellT -= dt) <= 0) this.tell(s, client);
    if (s.waitT > 0) s.waitT -= dt;
    else if (!s.todo.length && !s.todo.things?.length && this.next(s)) return this.finish(s, client);
    for (const n of s.crew) this.crewTick(s, n, dt);
  }

  // The next level with anything to do. True: there isn't one, it's all done!
  next(s) {
    const busy = s.crew.some(n => n.job);
    for (let i = 0; i < LEVELS; i++) {
      if (busy) return false; // (they finish this level first)
      if (s.stage === 'clear' ? s.y < 0 : s.y >= s.levels.length) {
        if (s.plan === CLEAR) return true;
        const again = s.stuck || s.fixed;
        if (s.stage === 'build' && !again) {
          s.fixed = 1; // (one last look over it all)
          s.y = 0;
          continue;
        }
        if (s.stage === 'build' && !s.stuck && s.fixed === 1) return true;
        if (s.stuck) {
          // Someone (or something with wheels) was in the way: back to it in a moment.
          const fixed = s.fixed, top = s.top;
          this.restart(s);
          s.fixed = fixed;
          s.top = top;
          s.waitT = RETRY;
          s.idle = !s.busy; // (nothing done since last time?)
          s.busy = false;
          return false;
        }
        s.stage = 'build';
        this.restart(s);
        this.tell(s);
        this.room.onDirty();
        continue;
      }
      s.todo = s.stage === 'clear' ? this.toClear(s, s.y) : this.toBuild(s, s.y);
      if (s.stage === 'clear') {
        if (s.todo.length && !s.top) s.top = s.y;
        s.y--;
      } else {
        s.done = s.sums[s.y + 1] - [...s.todo, ...(s.todo.things || [])].reduce((n, g) => n + g.length, 0);
        s.y++;
      }
      if (s.todo.length) return false;
    }
    return false;
  }

  // Everything that's in the way on this level (but for a secret that has to stay hidden).
  toClear(s, y) {
    const out = [], [x0, z0, x1, z1] = s.rect;
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const v = this.room.get(x, y, z);
      if (v && !this.fixed(v)) out.push([[x, y, z, 0]]);
    }
    return out;
  }

  // What's not there yet on this level, in bits that go in together (a door's half and its other
  // half are on two levels: each goes in with its own).
  toBuild(s, y) {
    const walls = [], things = [], groups = new Map();
    for (const c of s.levels[y] || []) {
      const v = this.room.get(c[0], y, c[2]);
      if (same(v, c[3]) || this.fixed(v)) continue;
      const g = c[4] && groups.get(c[4]);
      if (g) {
        g.push(c);
        continue;
      }
      const bit = [c];
      if (c[4]) groups.set(c[4], bit);
      (goesLast(itemOf(c[3])) ? things : walls).push(bit);
    }
    walls.things = things;
    return walls.length ? walls : things;
  }

  fixed(v) {
    const a = BLOCKS[blockId(itemOf(v))], b = BLOCKS[blockId(floorOf(v))];
    return !!(a?.secretFile || a?.worldOnly || b?.worldOnly);
  }

  // Somebody (or somebody's vehicle) in this spot?
  taken([x, y, z, b]) {
    if (!b) return false;
    const solid = blocksVehicles(b);
    if (!solid) return false;
    for (const c of this.room.clients.values()) {
      if (c.joined && c.pos && Math.abs(x + 0.5 - c.pos[0]) < 0.85 && Math.abs(z + 0.5 - c.pos[2]) < 0.85 && y > c.pos[1] - 0.95 && y < c.pos[1] + 1.9) return 'you';
    }
    for (const v of this.room.vehicles.values()) if (Math.hypot(x + 0.5 - v.x, z + 0.5 - v.z) < 3 && y > v.y - 1 && y < v.y + 3) return 'car';
    return false;
  }

  // ---------- The builders themselves ----------

  // The crew turns up (as many as there should be).
  call(s) {
    if (s.crew.length === s.workers) return;
    const npcs = this.room.npcs;
    while (s.crew.length > s.workers) npcs.removeVisitor(s.crew.pop().npc);
    while (s.crew.length < s.workers) {
      const i = this.ids++ % 3000, name = NAMES[i % NAMES.length], front = s.crew.length * 2 - 2;
      const [x0, z0] = s.rect;
      const def = {
        id: FIRST_ID - i, name, title: `${name} 👷`, builder: true, roam: 0,
        look: { face: 'grin', hair: HAIRS[i % HAIRS.length], hat: 'cap', shirt: 'jacket', pants: 'jeans', skin: SKINS[i % SKINS.length], hairColor: '#3e2723', hatColor: '#fdd835', shirtColor: '#fb8c00', shirtColor2: '#fdd835', pantsColor: '#1565c0', shoesColor: '#5d4037' },
        hello: () => ['Hi! We are building! 👷'], tips: ['Brick by brick! 🧱', 'I love this job! 👷', 'It looks great already! 📐'],
      };
      const npc = npcs.addVisitor(def, [Math.max(x0, s.x + front) + 0.5, 0, Math.max(z0, s.z) + 0.5]);
      s.crew.push({ npc, job: null, t: Math.random() });
    }
  }

  sendHome(s) {
    for (const n of s.crew) {
      if (n.job) s.todo.push(n.job);
      this.room.npcs.removeVisitor(n.npc);
    }
    s.crew = [];
  }

  // The nearest bit to this builder.
  pick(s, n) {
    if (!s.todo.length) return null;
    let best = 0, bestD = Infinity;
    for (let i = 0; i < s.todo.length; i++) {
      const [x, , z] = s.todo[i][0], d = (x + 0.5 - n.npc.pos[0]) ** 2 + (z + 0.5 - n.npc.pos[2]) ** 2;
      if (d < bestD) [best, bestD] = [i, d];
    }
    const job = s.todo[best], last = s.todo.pop();
    if (best < s.todo.length) s.todo[best] = last;
    return job;
  }

  crewTick(s, n, dt) {
    const npc = n.npc;
    n.t -= dt;
    n.job ??= this.pick(s, n);
    if (!n.job && s.todo.things?.length && !s.crew.some(o => o.job)) {
      s.todo = s.todo.things; // (the walls are up on this level: now what goes in it)
      n.job = this.pick(s, n);
    }
    if (!n.job) {
      npc.pose = npc.pos[1] > 0.3 ? NPC_POSE.build : 0;
      return;
    }
    // Over to it: just above, a step to one side.
    const [x, y, z] = n.job[0], p = npc.pos;
    let dx = p[0] - x - 0.5, dz = p[2] - z - 0.5;
    const far = Math.hypot(dx, dz);
    if (far > 0.01) [dx, dz] = [dx / far, dz / far];
    else [dx, dz] = [1, 0];
    const mx = x + 0.5 + dx * 1.2 - p[0], my = y + 1 - p[1], mz = z + 0.5 + dz * 1.2 - p[2], d = Math.hypot(mx, my, mz), step = Math.min(1, FLY * dt / (d || 1));
    p[0] += mx * step;
    p[1] += my * step;
    p[2] += mz * step;
    npc.yaw = Math.atan2(dx, dz);
    npc.pose = NPC_POSE.build;
    if (n.t > 0 || d > 2.5) return;
    n.t = BLOCK_TIME;
    const taken = n.job.map(c => this.taken(c)).find(Boolean);
    if (taken) {
      s.stuck = true;
      if (s.why !== taken) {
        s.why = taken;
        this.tell(s);
      }
      n.job = null;
      return;
    }
    if (s.why && !s.stuck) s.why = '';
    for (const c of n.job) this.put(c);
    s.busy = true;
    s.idle = false;
    if (s.stage === 'build' || s.plan === CLEAR) s.done = Math.min(s.total, s.done + n.job.length);
    n.job = null;
    npc.action = NPC_ACT.build;
    npc.actionT = 0.35;
    if (Math.random() < 0.012) this.room.npcs.say(npc, YELLS[Math.floor(Math.random() * YELLS.length)]);
  }

  // One block, put up (or taken down: b 0).
  put([x, y, z, b]) {
    const room = this.room, old = room.get(x, y, z), k = blockKey(x, y, z);
    if (isCrop(old)) room.crops = room.crops.filter(c => c.x !== x || c.y !== y || c.z !== z);
    if (isFlower(b) && !room.flowerOk(x, y, z, b)) return;
    carryPaint(room.paints, k, old, b);
    room.carrySign(k, b);
    room.serverSet(x, y, z, b);
    room.touched(x, y, z);
    room.strays.note(x, y, z, b);
    room.wilt(x, y, z);
    room.wilt(x, y + 1, z);
    if (y === 0 && (isRoad(b) || (old && !b))) room.gas.roadBuilt();
  }

  // Ta-da!
  finish(s, client) {
    const [x0, z0, x1, z1] = s.rect, room = this.room, crew = s.crew;
    // (Out in front of the building, or in the middle of what's gone.)
    const clear = s.plan === CLEAR, yaw = turnYaw(s.turn), out = clear ? 0 : 2, fx = clear ? (x0 + x1) / 2 : s.x, fz = clear ? (z0 + z1) / 2 : s.z;
    s.crew = [];
    this.sites.delete(s.key);
    for (const [i, { npc }] of crew.entries()) {
      npc.pos = [fx + 0.5 + i * 1.5 - 1.5 + Math.sin(yaw) * out, 0, fz + 0.5 + Math.cos(yaw) * out]; // (a cheer)
      npc.yaw = yaw + Math.PI;
      npc.pose = 0;
      npc.action = NPC_ACT.cheer;
      npc.actionT = 8;
      npc.leaveAt = Date.now() + 9000;
      if (!i) room.npcs.say(npc, 'All done! 🎉', true);
    }
    for (const [x, z, color] of [[x0, z0, '#ffd54f'], [x1, z1, '#e040fb'], [x0, z1, '#40c4ff'], [x1, z0, '#69f0ae']]) room.broadcast({ t: 'fx', kind: 'firework', x: x + 0.5, y: s.levels.length || 5, z: z + 0.5, color, seed: Math.random() });
    client.send({ t: 'site', site: null, done: s.plan });
    room.log(`${client.name}'s builders finished: ${PLANS[s.plan]?.name || 'taking things down'}`);
    room.onDirty();
  }
}
