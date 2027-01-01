// The gas trucks (since v1.43), and the gas pumps people have at home.
//
// Each gas station has a truck. Every little while it drives off along the roads: first to the
// home pumps that need gas, then past a place or two in town, then back to its station. It only
// goes by road. When there's no road to someone's pump, they hear about it, with the spot where
// the road stops, so they can go and build (or mend) it.
//
// A home pump (HOME_PUMP in blocks.js) is on your own land, one on each land, and holds
// HOME_TANKS full tanks. The gas is free, but when it's gone it's gone till the next delivery.
//
// Finding the way: one search from where the truck is, along every road there is, some of it
// each tick (so it never holds the game up, even on the Pi). It finds the way to every stop at
// once, and, for a pump it can't get to, the nearest it could get.
import { WORLD, ISLE_SIDE, HOME_PUMP, blockId, itemOf, floorOf } from './blocks.js';
import { claimAt, nameKey } from './claims.js';

export const HOME_TANKS = 3; // full tanks a home pump holds
const TRUCK_ID = -9001; // (the drivers: below nothing else's id)
const COLORS = ['#e53935', '#1e88e5'];
const NEAR_PUMP = 7; // a truck stopped this near a pump can fill it (it has a long hose)
const NEAR_TOWN = 24; // (and this near a place in town is a visit)
const DRIVE = 8, ZOOM = 22; // blocks a second: with someone about, and with nobody to see
const SEEN = 90;
const FIRST_WAIT = 20, WAIT = 90, SOON = 6; // seconds at the station between rounds (SOON: someone's waiting)
const FILLING = 7, VISIT = 4; // seconds at a home pump, and at a place in town
const PATIENCE = 8; // seconds it waits for someone in the way (then it creeps by)
const LOOK_RATE = 24000, LOOK_MOST = 5000; // squares of road looked at each second, and the most in one tick
const TOWN_STOPS = ['gas1', 'gas2', 'airport', 'firestation', 'hospital', 'school', 'funland', 'mall', 'raceway', 'shop_grocery', 'dealer', 'farm'];

// ---------- The roads ----------

// What a truck drives on (a Sidewalk only to get across: see MAX_KERB).
const ROADS = new Set([22, 23, 55, 56, 57, 70, 71, 72]);
const SIDEWALK = 24;
export const isRoad = v => ROADS.has(blockId(itemOf(v))) || ROADS.has(blockId(floorOf(v)));
const MAX_KERB = 5; // steps in a row it goes over sidewalk (across one, never along it)
const NONE = 1, ROAD = 2, KERB = 3; // what a column is
const SIZE = WORLD.max - WORLD.min + 1;
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const START = 4, UNSEEN = 255;

// A search along the roads. A square here is 2 × 2 blocks (as wide as a truck), by its corner.
export class RoadSearch {
  constructor(room) {
    this.room = room;
    this.cols = new Uint8Array(SIZE * SIZE);
    this.came = new Uint8Array(SIZE * SIZE); // (which way we came to each square)
    this.kerb = new Uint8Array(SIZE * SIZE); // (steps in a row over sidewalk to here)
    this.done = true;
  }

  // targets: [{ x, z }]: each gets `best` (the nearest road square it can get to) and `bestD`.
  start(x, z, targets) {
    this.cols.fill(0);
    this.came.fill(UNSEEN);
    this.targets = targets;
    for (const t of targets) [t.best, t.bestD] = [-1, Infinity];
    this.count = 0;
    this.queue = Array.from({ length: 8 }, () => []); // (by cost, round and round)
    this.at = 0;
    this.root = this.index(x, z);
    this.done = this.root < 0;
    if (!this.done) this.queue[0].push(this.root * 5 + START);
  }

  index(x, z) {
    const ix = x - WORLD.min, iz = z - WORLD.min;
    return ix < 0 || iz < 0 || ix >= SIZE - 1 || iz >= SIZE - 1 ? -1 : ix * SIZE + iz;
  }

  // One column: road, sidewalk, or neither (or something standing in the way).
  look(x, z) {
    const v = this.room.get(x, 0, z);
    const road = isRoad(v);
    if (!road && blockId(itemOf(v)) !== SIDEWALK && blockId(floorOf(v)) !== SIDEWALK) return NONE;
    for (let y = 0; y < 3; y++) if (this.room.isSolid(x, y, z)) return NONE;
    return road ? ROAD : KERB;
  }

  // What a column was when it was last looked at (0: it never was).
  was(x, z) {
    return this.index(x, z) < 0 ? 0 : this.cols[this.index(x, z)];
  }

  col(ix, iz) {
    if (ix < 0 || iz < 0 || ix >= SIZE || iz >= SIZE) return NONE;
    const i = ix * SIZE + iz;
    return this.cols[i] || (this.cols[i] = this.look(ix + WORLD.min, iz + WORLD.min));
  }

  // What it costs to drive onto a square: 1 out in the road, 2 along its edge (or a narrow one),
  // 6 over a sidewalk, 0: it can't.
  cost(i) {
    const ix = Math.floor(i / SIZE), iz = i % SIZE;
    let kerb = false;
    for (let dx = 0; dx < 2; dx++)
      for (let dz = 0; dz < 2; dz++) {
        const c = this.col(ix + dx, iz + dz);
        if (c === NONE) return 0;
        if (c === KERB) kerb = true;
      }
    if (kerb) return 6;
    for (const [dx, dz] of [[-1, 0], [-1, 1], [2, 0], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]]) if (this.col(ix + dx, iz + dz) !== ROAD) return 2;
    return 1;
  }

  // Looks at up to n more squares. True when it's all been looked at.
  step(n) {
    const { queue, came, kerb } = this;
    while (!this.done && n > 0) {
      let empty = 0;
      while (!queue[this.at].length && empty++ < 8) this.at = (this.at + 1) % 8;
      if (empty > 8) {
        this.done = true;
        break;
      }
      const e = queue[this.at].pop(), i = Math.floor(e / 5), dir = e % 5;
      if (came[i] !== UNSEEN) continue;
      n--;
      const cost = this.cost(i);
      const run = dir === START ? 0 : cost === 6 ? kerb[i - this.delta(dir)] + 1 : 0;
      if (run > MAX_KERB) continue;
      came[i] = dir;
      kerb[i] = run;
      this.count++;
      const ix = Math.floor(i / SIZE), iz = i % SIZE;
      if (!run) for (const t of this.targets) {
        const d = Math.hypot(ix + WORLD.min + 1 - t.x, iz + WORLD.min + 1 - t.z);
        if (d < t.bestD) [t.best, t.bestD] = [i, d];
      }
      for (let k = 0; k < 4; k++) {
        const nx = ix + STEPS[k][0], nz = iz + STEPS[k][1];
        if (nx < 0 || nz < 0 || nx >= SIZE - 1 || nz >= SIZE - 1) continue;
        const j = nx * SIZE + nz;
        if (came[j] !== UNSEEN) continue;
        const c = this.cost(j);
        if (c) queue[(this.at + c) % 8].push(j * 5 + k);
      }
    }
    return this.done;
  }

  delta(dir) {
    return STEPS[dir][0] * SIZE + STEPS[dir][1];
  }

  // The middle of a square.
  spot(i) {
    return [Math.floor(i / SIZE) + WORLD.min + 1, (i % SIZE) + WORLD.min + 1];
  }

  // The squares from the start to i.
  back(i) {
    const out = [i];
    while (this.came[i] < START) out.push(i -= this.delta(this.came[i]));
    return out.reverse();
  }

  // The way from one square we've found to another: [x, z] points, with the corners cut.
  way(from, to) {
    const a = this.back(from), b = this.back(to);
    let k = 0;
    while (k < a.length - 1 && k < b.length - 1 && a[k + 1] === b[k + 1]) k++;
    const cells = [...a.slice(k + 1).reverse(), ...b.slice(k)];
    const costs = cells.map(i => this.cost(i) || 6);
    const pts = [this.spot(cells[0])];
    let i = 0;
    while (i < cells.length - 1) {
      let j = Math.min(cells.length - 1, i + 60);
      while (j > i + 1 && !this.straight(cells, costs, i, j)) j = i + Math.max(1, Math.floor((j - i) * 0.8));
      pts.push(this.spot(cells[j]));
      i = j;
    }
    return pts;
  }

  // Is it as good straight across from one to the other as the way round?
  straight(cells, costs, i, j) {
    let most = 0;
    for (let k = i; k <= j; k++) most = Math.max(most, costs[k]);
    const ax = Math.floor(cells[i] / SIZE), az = cells[i] % SIZE, bx = Math.floor(cells[j] / SIZE), bz = cells[j] % SIZE;
    const n = Math.max(Math.abs(bx - ax), Math.abs(bz - az)) * 2;
    for (let k = 1; k < n; k++) {
      const c = this.cost(Math.round(ax + ((bx - ax) * k) / n) * SIZE + Math.round(az + ((bz - az) * k) / n));
      if (!c || c > most) return false;
    }
    return true;
  }
}

// ---------- The trucks and the pumps ----------

export class GasTrucks {
  constructor(room) {
    this.room = room;
    this.pumps = new Map(); // "x,y,z" -> { x, y, z, fuel (in tanks), stuck: [x, z] or null (where the road stops) }
    this.trucks = [];
    this.timer = 0;
    this.built = 0; // (seconds till we go and look at some new road)
  }

  // ---------- Home pumps ----------

  load(list) {
    this.pumps.clear();
    this.trucks = [];
    for (const p of Array.isArray(list) ? list : []) {
      if (!Array.isArray(p) || !p.slice(0, 3).every(Number.isInteger) || !this.isPump(p[0], p[1], p[2])) continue;
      const stuck = Number.isFinite(p[4]) && Number.isFinite(p[5]) ? [p[4], p[5]] : null;
      this.pumps.set(p.slice(0, 3).join(), { x: p[0], y: p[1], z: p[2], fuel: Math.max(0, Math.min(HOME_TANKS, Number(p[3]) || 0)), stuck });
    }
  }

  // [x, y, z, fuel] or, when the truck can't get there, [x, y, z, fuel, where the road stops: x, z].
  info() {
    return [...this.pumps.values()].map(p => [p.x, p.y, p.z, Math.round(p.fuel * 1000) / 1000, ...(p.stuck || [])]);
  }

  tell() {
    this.room.broadcast({ t: 'home_pumps', list: this.info() });
    this.room.onDirty();
  }

  isPump(x, y, z) {
    return blockId(itemOf(this.room.get(x, y, z))) === HOME_PUMP;
  }

  // The pump at (x, y, z), or null if there isn't one there.
  pumpAt(x, y, z) {
    if (!this.isPump(x, y, z)) return null;
    const k = `${x},${y},${z}`;
    if (!this.pumps.has(k)) this.pumps.set(k, { x, y, z, fuel: 0, stuck: null });
    return this.pumps.get(k);
  }

  // May this player put a pump here? On their own land, one on each. Null if so, or why not.
  whyNot(client, x, y, z) {
    if (x > ISLE_SIDE) return '⛽ The gas truck can\'t get to the island.'; // (the gas truck can't get there)
    const land = claimAt(this.room.claims, x, z);
    if (land?.key !== nameKey(client.name)) return '⛽🏡 A gas pump goes on your own land (home or vacation).';
    for (const p of this.pumps.values()) if ((p.x !== x || p.y !== y || p.z !== z) && this.isPump(p.x, p.y, p.z) && claimAt(this.room.claims, p.x, p.z) === land) return '⛽ You can only have one pump on each piece of land.';
    return y > 0 ? '⛽ ⬇️ It goes on the ground.' : null;
  }

  // Put down: empty, and the truck's on its way soon.
  placed(x, y, z) {
    this.pumpAt(x, y, z);
    this.tell();
    this.hurry();
  }

  // May this player use the pump? Whoever's land it's on, and the guests on their list.
  mayUse(client, p) {
    const land = claimAt(this.room.claims, p.x, p.z), me = nameKey(client.name);
    return !land || land.key === me || !!this.room.wallets[land.key]?.guests?.includes(me);
  }

  // Some road was built: with a pump waiting for one, go and see (once they've stopped building).
  roadBuilt() {
    for (const p of this.pumps.values()) if (p.stuck) this.built = 4;
  }

  // Someone needs gas: the trucks set off soon (or, out already, look for the way there from where
  // they are, unless they're on their way to somebody's pump: then it's the next round).
  hurry() {
    for (const t of this.trucks) {
      t.hurry = true;
      if (t.stage === 'wait') t.left = Math.min(t.left, SOON);
      else if (t.stage === 'drive' && !t.stop?.pump) t.redo = true;
    }
  }

  ownerOf(p) {
    const land = claimAt(this.room.claims, p.x, p.z);
    return land && !land.permanent ? this.room.clientNamed(land.key) : null;
  }

  note(p, what, client = this.ownerOf(p)) {
    client?.send({ t: 'gas_note', what, x: p.x, y: p.y, z: p.z, ...(p.stuck && { at: p.stuck }) });
  }

  // Someone's joined: if the truck can't get to their pump, they hear.
  joined(client) {
    for (const p of this.pumps.values()) if (p.stuck && this.ownerOf(p) === client) this.note(p, 'stuck', client);
  }

  // Can't get to a pump (or can again). at: where the road stops.
  setStuck(p, at) {
    const was = p.stuck;
    if (!at && !was) return;
    if (at && was && Math.hypot(at[0] - was[0], at[1] - was[1]) < 3) return; // (they know)
    p.stuck = at;
    this.note(p, at ? 'stuck' : 'coming');
    this.tell();
  }

  // ---------- The trucks ----------

  // Where a truck waits: behind its station's pumps (out of the way of anyone filling up).
  depot(n) {
    const room = this.room, g = room.places?.[`gas${n}`], land = room.claims.find(c => c.key === `gas station ${n}`);
    if (!g || !land) return null;
    const x = Math.floor(g.x), z = Math.floor(g.z);
    const alongX = land.x1 - land.x0 > land.z1 - land.z0;
    const back = alongX ? (land.z1 - z > z - land.z0 ? 1 : -1) : land.x1 - x > x - land.x0 ? 1 : -1;
    const off = back > 0 ? 4 : -5; // (the lane's 2 blocks: 4 and 5 back from the pumps)
    return { x: alongX ? x : x + off, z: alongX ? z + off : z, h: alongX ? Math.PI / 2 : 0 };
  }

  setup() {
    for (const n of [1, 2]) {
      const depot = this.depot(n);
      if (!depot) continue;
      this.trucks.push({ n, depot, id: 0, stage: 'wait', left: FIRST_WAIT * n, search: null, path: null, wp: 0, stops: [], stop: null, at: -1, held: 0, hurry: false, redo: false });
    }
  }

  vehicle(t) {
    let v = this.room.vehicles.get(t.id);
    if (v?.gasTruck === t.n) return v;
    // (Not saved: it starts out from its station.)
    v = this.room.addVehicle({ kind: 'tanker', color: COLORS[t.n - 1], x: t.depot.x + 1, y: 0, z: t.depot.z + 1, h: t.depot.h, home: 0 });
    v.gasTruck = t.n;
    v.driver = v.npc = TRUCK_ID - t.n;
    t.id = v.id;
    this.atHome(t);
    this.room.broadcast({ t: 'car', car: this.room.publicCar(v) });
    return v;
  }

  atHome(t) {
    t.stage = 'wait';
    t.left = t.hurry ? SOON : WAIT;
    if (!t.started) t.left = FIRST_WAIT * t.n;
    t.started = true;
    t.path = t.stop = null;
    t.stops = [];
  }

  update(dt) {
    if (!this.trucks.length) this.setup();
    if (this.built > 0 && (this.built -= dt) <= 0) this.hurry();
    if ((this.timer -= dt) <= 0) {
      this.timer = 2;
      // (Dug up, or built over: gone.)
      let gone = false;
      for (const [k, p] of this.pumps) if (!this.isPump(p.x, p.y, p.z)) gone = this.pumps.delete(k);
      if (gone) this.tell();
    }
    for (const t of this.trucks) this.run(t, this.vehicle(t), dt);
  }

  run(t, v, dt) {
    v.speed = 0;
    if (t.stage === 'wait') {
      if ((t.left -= dt) > 0) return;
      t.hurry = false;
      t.fromHome = true;
      t.targets = this.pickStops(t);
      this.plan(t, t.depot.x, t.depot.z);
    } else if (t.stage === 'plan') {
      if (t.search.step(Math.min(LOOK_MOST, Math.ceil(LOOK_RATE * dt)))) this.planned(t, v);
    } else if (t.stage === 'drive') this.drive(t, v, dt);
    else if (t.stage === 'stop' && (t.left -= dt) <= 0) {
      this.served(t);
      this.next(t);
    }
  }

  // Where this truck might go this round: the home pumps nearest its station, and places in town.
  pickStops(t) {
    const out = [];
    for (const p of this.pumps.values()) {
      const land = claimAt(this.room.claims, p.x, p.z);
      if (!land || land.permanent || (p.fuel > HOME_TANKS - 0.1 && !p.stuck)) continue;
      const mine = this.trucks.reduce((a, b) => (Math.hypot(b.depot.x - p.x, b.depot.z - p.z) < Math.hypot(a.depot.x - p.x, a.depot.z - p.z) ? b : a));
      if (mine === t) out.push({ pump: p, x: p.x + 0.5, z: p.z + 0.5 });
    }
    const places = this.room.places || {};
    const town = TOWN_STOPS.filter(k => k !== `gas${t.n}` && Number.isFinite(places[k]?.x) && Number.isFinite(places[k]?.z));
    for (let i = 0; i < 2 && town.length; i++) {
      const p = places[town.splice(Math.floor(Math.random() * town.length), 1)[0]];
      out.push({ town: true, x: p.x, z: p.z });
    }
    return out;
  }

  plan(t, x, z) {
    t.search ??= new RoadSearch(this.room);
    t.home = { x: t.depot.x + 1, z: t.depot.z + 1 };
    t.search.start(x, z, [...t.targets, t.home]);
    t.stage = 'plan';
  }

  // The search is done: which stops there's a road to (and who needs to hear there isn't one).
  planned(t, v) {
    const s = t.search;
    if (!t.fromHome && t.home.bestD > 2) {
      // (Cut off from its station: back there by magic.)
      this.jumpHome(t, v);
      return;
    }
    t.stops = t.targets.filter(d => {
      const ok = d.best >= 0 && d.bestD <= (d.pump ? NEAR_PUMP : NEAR_TOWN);
      if (d.pump) this.setStuck(d.pump, ok ? null : d.best >= 0 ? s.spot(d.best) : [t.home.x, t.home.z]);
      return ok;
    });
    t.fromHome = false;
    t.at = s.root;
    this.next(t);
  }

  // On to the next stop: the nearest pump first, then town, then home.
  next(t) {
    const [x, z] = t.search.spot(t.at);
    const far = d => Math.hypot(d.x - x, d.z - z) + (d.town ? 10000 : 0);
    const d = t.stops.sort((a, b) => far(a) - far(b)).shift() || null;
    t.stop = d;
    const to = d ? d.best : t.home.best;
    t.path = t.search.way(t.at, to);
    t.at = to;
    t.wp = 1;
    t.held = 0;
    t.stage = 'drive';
  }

  jumpHome(t, v) {
    this.room.vehicles.delete(v.id);
    this.room.broadcast({ t: 'car_gone', id: v.id });
    t.hurry = true;
    this.vehicle(t);
  }

  // Along the road, point by point (like the families' cars: outings.js).
  drive(t, v, dt) {
    const people = [...this.room.clients.values()].filter(c => c.joined && c.pos);
    const seen = people.some(c => Math.abs(c.pos[0] - v.x) < SEEN && Math.abs(c.pos[2] - v.z) < SEEN);
    if (t.redo) {
      t.redo = false;
      const wanted = this.pickStops(t).filter(d => d.pump);
      if (wanted.length) return this.replan(t, v, wanted);
    }
    const p = t.path[t.wp];
    if (!p) return this.arrived(t);
    const dx = p[0] - v.x, dz = p[1] - v.z, d = Math.hypot(dx, dz);
    if (d > 0.01) {
      const ux = dx / d, uz = dz / d;
      if (!this.clearAhead(t, v, ux, uz, d)) {
        // The road's gone, or there's a wall across it: another way round, from here.
        return this.replan(t, v, [t.stop, ...t.stops].filter(Boolean));
      }
      let speed = seen ? DRIVE : ZOOM;
      if (seen && this.inTheWay(v, ux, uz, people)) {
        if (!t.held) this.room.broadcast({ t: 'horn', id: v.id });
        t.held += dt;
        if (t.held < PATIENCE) {
          v.fresh = true;
          return;
        }
        speed = 2;
      } else t.held = 0;
      const want = Math.atan2(-dx, -dz);
      const turn = Math.atan2(Math.sin(want - v.h), Math.cos(want - v.h));
      v.h += seen ? Math.max(-dt * 2.5, Math.min(dt * 2.5, turn)) : turn;
      const go = Math.min(d, speed * dt * (seen ? Math.max(0.15, Math.cos(want - v.h)) : 1));
      v.x += ux * go;
      v.z += uz * go;
      v.speed = go / Math.max(dt, 1e-3);
    }
    v.y = 0;
    v.fresh = true;
    if (d > (t.wp === t.path.length - 1 ? 0.3 : 1)) return;
    if (++t.wp >= t.path.length) this.arrived(t);
  }

  // Looks for the way again, from where it is now.
  replan(t, v, targets) {
    t.targets = targets;
    this.plan(t, Math.round(v.x) - 1, Math.round(v.z) - 1);
  }

  // Still road, a little way on? (Something that was when we looked for the way, and isn't now.)
  clearAhead(t, v, ux, uz, d) {
    const far = Math.min(3, d), x = Math.round(v.x + ux * far) - 1, z = Math.round(v.z + uz * far) - 1;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if (t.search.was(x + i, z + j) > NONE && t.search.look(x + i, z + j) === NONE) return false;
    return true;
  }

  // Somebody (or somebody's car) right in front?
  inTheWay(v, ux, uz, people) {
    const front = (x, y, z, r) => {
      const dx = x - v.x, dz = z - v.z, on = dx * ux + dz * uz;
      return Math.abs(y) < 2.5 && on > 1 && on < 5.5 + r && Math.abs(dx * uz - dz * ux) < 1.3 + r;
    };
    for (const c of people) if (!c.car && front(c.pos[0], c.pos[1], c.pos[2], 0.3)) return true;
    for (const o of this.room.vehicles.values()) if (o !== v && !o.gasTruck && !o.aboard && front(o.x, o.y, o.z, 1)) return true;
    return false;
  }

  arrived(t) {
    if (!t.stop) return this.atHome(t);
    t.stage = 'stop';
    t.left = t.stop.pump ? FILLING : VISIT;
  }

  // Done at a stop: a home pump's full up.
  served(t) {
    const p = t.stop?.pump;
    if (!p || !this.isPump(p.x, p.y, p.z)) return;
    p.fuel = HOME_TANKS;
    p.stuck = null;
    this.note(p, 'full');
    this.tell();
  }
}
