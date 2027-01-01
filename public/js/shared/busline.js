// The city bus (since v1.62): the Bus Depot, with two city buses, and Winnie's job: drive a bus
// round a route. A blue line on the road shows the way to each 🚏. Stop there and wait a moment:
// whoever wants to get off does, and whoever's waiting gets on. Every stop pays, everybody you
// bring pays, and there's more for each stop done properly (on time, along the line, no bumps),
// and for a perfect route. Even a sloppy one pays more than Inspector Ivy's best case.
//
// The way is found with the gas trucks' road search (gastrucks.js), some each tick: once from the
// depot to see which places there's a road to (kept for a while), then from each stop to the next,
// one stop ahead, so there's nothing to wait for.
import { makeBlock, stack, SIGN, blockId, itemOf, floorOf, ISLE_SIDE } from './blocks.js';
import { RoadSearch, isRoad } from './gastrucks.js';
import { MAP_PLACES } from './mapplaces.js';
import { VEHICLES, seatCount } from './vehicles.js';
import { NPC_ACT } from './npcs.js';

export const BUSES = new Set(['citybus', 'bus']);
const B = { road: 22, sidewalk: 24, metal: 11, glass: 9, gardenLight: 47 };
const L = 22, D = 14, CLEAR = 9, DRIVEWAY = 10; // (the depot: along the road, back from it, how high it's clear, the longest way to the road)
const faceDir = (dx, dz) => (dz > 0 ? 0 : dx > 0 ? 1 : dz < 0 ? 2 : 3);
const SIDES = [[1, 0, 0, 1], [1, 0, 0, -1], [0, 1, 1, 0], [0, 1, -1, 0]]; // (along the road, and away from it)

// The depot, on the nearest open land to town that's right by a road. Only on empty land where
// canUse(x, z) says so. Returns null if there's no room.
export function buildBusDepot({ get, set, canUse }) {
  const spots = [];
  for (let x = -300; x <= 300; x += 3) for (let z = -300; z <= 300; z += 3) if (Math.hypot(x, z) > 40) spots.push([x, z]);
  spots.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const walk = v => blockId(itemOf(v)) === B.sidewalk || blockId(floorOf(v)) === B.sidewalk;
  for (const [x0, z0] of spots) {
    if (get(x0, 0, z0) || !canUse(x0, z0)) continue;
    next: for (const [ux, uz, vx, vz] of SIDES) {
      const at = (u, v) => [x0 + ux * u + vx * v, z0 + uz * u + vz * v];
      // (Out to the road first: most spots aren't near one.)
      const pave = [];
      let out = 1;
      for (; out <= DRIVEWAY; out++) {
        let roads = 0;
        for (let u = 6; u <= 12; u++) {
          const [x, z] = at(u, -out), v = get(x, 0, z);
          for (let y = 1; y < 5; y++) if (get(x, y, z)) continue next;
          if (isRoad(v)) roads++;
          else if (!v && canUse(x, z)) pave.push([x, z]);
          else if (!walk(v)) continue next;
        }
        if (roads === 7) break;
      }
      if (out > DRIVEWAY) continue;
      for (let u = -1; u <= L; u++)
        for (let v = 0; v <= D; v++) {
          const [x, z] = at(u, v);
          if (!canUse(x, z)) continue next;
          for (let y = -1; y < CLEAR; y++) if (get(x, y, z)) continue next;
        }
      for (const [x, z] of pave) set(x, 0, z, B.road);
      for (let u = 0; u < L; u++)
        for (let v = 0; v < D; v++) {
          const [x, z] = at(u, v), edge = u === 0 || u === L - 1 || v >= 10;
          set(x, 0, z, (u === 0 || u === L - 1) && (v === 0 || v === D - 1) ? stack(B.gardenLight, B.sidewalk) : edge ? B.sidewalk : B.road);
        }
      // Somewhere to wait: a glass roof on four posts.
      for (let u = 14; u <= 19; u++)
        for (let v = 10; v <= 13; v++) {
          const [x, z] = at(u, v);
          if ((u === 14 || u === 19) && (v === 10 || v === 13)) for (let y = 0; y < 3; y++) set(x, y, z, B.metal);
          set(x, 3, z, B.glass);
        }
      const [sx, sz] = at(16, 1), sign = [sx, 0, sz, '🚌 CITY BUS'];
      set(sx, 0, sz, stack(makeBlock(SIGN, faceDir(-vx, -vz)), B.road));
      const [ax, az] = at(0, 0), [bx, bz] = at(L - 1, D - 1), rect = [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)];
      const mid = ([x, z]) => [x + 0.5, z + 0.5], h = Math.atan2(vx, vz); // (facing the road)
      const bays = [mid(at(6, 5)), mid(at(12, 5))], [px, pz] = mid(at(9, 11));
      return {
        place: { x: px, y: 0, z: pz, face: h, rect, area: rect, drive: mid(at(9, -out)), bay: bays[0] },
        signs: [sign], area: rect,
        claim: { owner: 'BuildZone City Bus', key: 'busdepot', x0: rect[0], z0: rect[1], x1: rect[2], z1: rect[3], createdAt: 0, permanent: true },
        cars: bays.map(([x, z], i) => ({ kind: 'citybus', x, y: 0, z, h, color: i ? '#2e7d32' : '#1565c0', landmark: true })),
      };
    }
  }
  return null;
}

// ---------- The job ----------

const STOPS = 7, LEAST_STOPS = 3; // (and then back to the depot)
const FAR = 330, APART = 45; // how far from the depot the stops are, and from each other
const NEAR_ROAD = 26; // a place this near a road can have a stop
const REACH = 11; // stopped this near a 🚏 counts
const STOPPED = 1.5, BOARDING = 2.5; // (blocks a second; seconds)
const OFF_LINE = 20, OFF_FOR = 5; // off the route: this far, for this long
const MOST_ABOARD = 10;
export const BUS_PAY = { stop: 18, rider: 3, good: 6, perfect: 40 };
const PACE = 8, SPARE = 14; // on time: this fast on average (blocks a second), and seconds on top
const LOOK_RATE = 60000, LOOK_MOST = 5000; // (the road search: see gastrucks.js)
const KEEP = 10 * 60000; // how long we go on knowing which places have a road to them
const STEP = 0.5;
const NAMES = ['Pat', 'Robin', 'Alex', 'Jamie', 'Casey', 'Morgan', 'Riley', 'Quinn', 'Charlie', 'Jordan', 'Billie', 'Taylor'];
const pickOne = list => list[Math.floor(Math.random() * list.length)];
const shuffle = list => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

// How far (x, z) is from a line of points.
export function offLine(pts, x, z) {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1] || pts[i], dx = bx - ax, dz = bz - az;
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(ax + dx * k - x, az + dz * k - z));
  }
  return best;
}

export class BusLine {
  constructor(room) {
    this.room = room;
    this.search = null;
    this.asks = []; // (what to look for next: { from: [x, z], targets, done(search) })
    this.at = null; // (the one we're on)
    this.stops = null; // the places there's a road to: [{ key, x, z, spot: [x, z], cells }]
    this.stopsAt = 0;
    this.active = new Map(); // job -> client id (jobs come and go in game.js: we tidy up after them)
    this.nextId = 1;
    this.t = 0;
  }

  // Winnie's got a route for you? (From startTask. It comes in a second or two, once it's planned.)
  start(client) {
    if (!this.room.places?.busdepot?.drive) return null;
    const job = { kind: 'bus', stage: 'plan', stops: [], paths: [], riders: [], i: 0, earned: 0, perfect: true, car: 0, legAt: 0 };
    this.active.set(job, client.id);
    const go = () => (this.choose(job) ? this.plan(job, 0) : this.none(job, client));
    if (this.stops && Date.now() - this.stopsAt < KEEP) go();
    else this.findStops(go);
    this.boss(`Here's your route! Follow the blue line, stop at every bus stop, and no bumping! 🚌`);
    return job;
  }

  boss(text) {
    const n = this.room.npcs.list.find(m => m.def.job === 'bus');
    if (n) this.room.npcs.say(n, text, true);
  }

  none(job, client) {
    this.room.jobs.delete(client.id);
    client.send({ t: 'chat', system: true, text: '🚌 There is no way through to the next stop, so the route is over.' });
  }

  // Which places can a bus get to?
  findStops(then) {
    const { busdepot: depot, ...places } = this.room.places;
    const targets = Object.entries(places).filter(([k, p]) => MAP_PLACES[k] && p && p.x < ISLE_SIDE && Math.hypot(p.x - depot.x, p.z - depot.z) < FAR).map(([key, p]) => ({ key, x: p.x, z: p.z }));
    this.asks.push({
      from: depot.drive, targets,
      done: s => {
        this.stops = targets.filter(t => t.best >= 0 && t.bestD <= NEAR_ROAD).map(t => ({ key: t.key, spot: s.spot(t.best) }));
        this.stopsAt = Date.now();
        then();
      },
    });
  }

  // A route: some of them, going round in a circle, and back to the depot.
  choose(job) {
    const depot = this.room.places.busdepot, got = [];
    for (const s of shuffle(this.stops.slice())) {
      if (got.length >= STOPS) break;
      if ([...got.map(o => o.spot), depot.drive].every(([x, z]) => Math.hypot(x - s.spot[0], z - s.spot[1]) > APART)) got.push(s);
    }
    if (got.length < LEAST_STOPS) return false;
    const all = [{ key: 'busdepot', spot: depot.drive }, ...got];
    const cx = all.reduce((a, s) => a + s.spot[0], 0) / all.length, cz = all.reduce((a, s) => a + s.spot[1], 0) / all.length;
    all.sort((a, b) => Math.atan2(a.spot[1] - cz, a.spot[0] - cx) - Math.atan2(b.spot[1] - cz, b.spot[0] - cx));
    if (Math.random() < 0.5) all.reverse();
    const k = all.findIndex(s => s.key === 'busdepot');
    job.stops = [...all.slice(k + 1), ...all.slice(0, k), all[k]].map(s => ({ ...s, cells: this.cells(s.spot) }));
    return true;
  }

  // Where people wait at a stop: off the road, near it.
  cells([x, z]) {
    const out = [], npcs = this.room.npcs;
    for (let r = 2; r <= 9 && out.length < 12; r++)
      for (let dx = -r; dx <= r; dx++)
        for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || out.length >= 12) continue;
          const cx = Math.floor(x) + dx, cz = Math.floor(z) + dz;
          if (npcs.standable(cx, 0, cz) && !isRoad(this.room.get(cx, 0, cz)) && out.every(c => Math.hypot(c[0] - cx - 0.5, c[2] - cz - 0.5) > 1)) out.push([cx + 0.5, 0, cz + 0.5]);
        }
    return out;
  }

  // The way to stop i (from the one before it).
  plan(job, i) {
    if (i >= job.stops.length || job.paths[i]) return;
    job.paths[i] = 'soon';
    const from = i ? job.stops[i - 1].spot : this.room.places.busdepot.drive, target = { x: job.stops[i].spot[0], z: job.stops[i].spot[1] };
    this.asks.push({
      from, targets: [target], job, near: target,
      done: s => {
        // (No road any more? Straight there, then: the arrow still shows where.)
        const pts = target.best >= 0 && target.bestD < 4 ? s.way(s.root, target.best) : [from, job.stops[i].spot];
        job.paths[i] = pts;
        job.lengths ??= [];
        job.lengths[i] = pts.reduce((a, p, k) => (k ? a + Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) : 0), 0);
        if (job.i === i && job.stage === 'plan') this.leg(job);
      },
    });
  }

  clientOf(job) {
    const c = this.room.clients.get(this.active.get(job));
    return c && this.room.jobs.get(c.id) === job ? c : null;
  }

  // Off to the next stop.
  leg(job, extra = null) {
    const i = job.i, client = this.clientOf(job);
    if (!client) return;
    if (!Array.isArray(job.paths[i])) {
      job.stage = 'plan';
      return;
    }
    job.stage = 'drive';
    job.par = job.lengths[i] / PACE + SPARE;
    job.legAt = i ? Date.now() : 0; // (the first one's clock starts once they're in a bus)
    job.off = 0;
    job.bumped = job.strayed = false;
    if (i < job.stops.length - 1) this.waiting(job, i);
    client.send({ t: 'job', ...this.view(job), ...extra });
    this.plan(job, i + 1);
  }

  view(job, again = false) {
    if (job.stage === 'plan') return { kind: 'bus' }; // (on its way)
    const s = job.stops[job.i], [icon, name] = MAP_PLACES[s.key] || ['🚏', ''];
    return {
      kind: 'bus', x: s.spot[0], z: s.spot[1], stop: job.i + 1, of: job.stops.length, last: job.i === job.stops.length - 1, icon, name, path: job.paths[job.i].flat(),
      left: Math.round(job.legAt ? job.par - (Date.now() - job.legAt) / 1000 : job.par), going: !!job.legAt, good: !job.bumped && !job.strayed, reward: BUS_PAY.stop + BUS_PAY.good, again,
      aboard: job.riders.filter(r => r.on).length,
    };
  }

  // A few people waiting at stop i, each going to one of the stops after it.
  waiting(job, i) {
    const cells = job.stops[i].cells, n = Math.min(cells.length, 2 + Math.floor(Math.random() * 3));
    for (let k = 0; k < n; k++) {
      const id = -30000 - this.nextId++, name = pickOne(NAMES);
      const def = {
        id, name, title: `${name} 🚏`, roam: 0, fare: 'bus',
        look: { face: 'smile', hair: pickOne(['short', 'long', 'buns', 'curly', 'ponytail']), hat: pickOne(['none', 'cap', 'none', 'beanie']), shirt: pickOne(['tshirt', 'striped', 'hoodie']), pants: 'jeans', skin: pickOne(['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#6b4226']), hairColor: '#3b2a1a', shirtColor: pickOne(['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00acc1', '#fdd835']), pantsColor: '#2d3e63', shoesColor: '#222222' },
        hello: () => ['Here comes the bus! 🚌'], tips: [],
      };
      const npc = this.room.npcs.addVisitor(def, cells[k], 0, true);
      if (npc) job.riders.push({ npc, from: i, to: i + 1 + Math.floor(Math.random() * (job.stops.length - 1 - i)), on: false });
    }
    if (n) this.room.npcs.tellAll();
  }

  // Bumped into something (from car_damage).
  bumped(client) {
    const job = this.room.jobs.get(client.id);
    if (job?.kind !== 'bus' || job.stage !== 'drive' || job.bumped || !this.driving(client)) return;
    job.bumped = true;
    client.send({ t: 'bus_note', what: 'bump' });
  }

  // The bus this player's driving (or null).
  driving(client) {
    const v = client?.car && this.room.vehicles.get(client.car);
    return v && v.driver === client.id && BUSES.has(v.kind) ? v : null;
  }

  // Is this vehicle out on a route? (Then it only stops for its own passengers: see fares.js.)
  onRoute(v) {
    return this.room.jobs.get(v.driver)?.kind === 'bus';
  }

  update(dt) {
    if (this.at || this.asks.length) this.look(dt);
    if (!this.active.size || (this.t += dt) < STEP) return;
    const step = this.t;
    this.t = 0;
    for (const job of [...this.active.keys()]) {
      const client = this.clientOf(job);
      if (client) this.drive(job, client, step);
      else this.tidy(job);
    }
  }

  look(dt) {
    if (!this.at) {
      this.at = this.asks.shift();
      if (this.at.job && !this.active.has(this.at.job)) return void (this.at = null); // (they gave it up)
      this.search ??= new RoadSearch(this.room);
      this.search.start(Math.round(this.at.from[0]) - 1, Math.round(this.at.from[1]) - 1, this.at.targets);
    }
    const s = this.search, near = this.at.near;
    if (!s.step(Math.min(LOOK_MOST, Math.ceil(LOOK_RATE * dt))) && !(near && near.bestD < 1.5)) return;
    const { done } = this.at;
    this.at = null;
    done(s);
  }

  drive(job, client, dt) {
    const v = this.driving(client);
    if (job.car && !this.room.vehicles.has(job.car)) {
      // (Their bus is gone: so is everybody in it.)
      this.remove(job, r => r.on);
      job.car = 0;
    }
    if (!v || job.stage === 'plan') return;
    if (job.car !== v.id) {
      job.car = v.id; // (another bus: everybody changes)
      for (const r of job.riders) if (r.on) r.npc.ride = v.id;
    }
    const s = job.stops[job.i];
    if (!job.legAt) {
      job.legAt = Date.now();
      client.send({ t: 'job', ...this.view(job, true) });
    }
    const d = Math.hypot(v.x - s.spot[0], v.z - s.spot[1]), speed = Math.abs(v.speed || 0);
    if (job.stage === 'drive') {
      if (d < REACH && speed < STOPPED) {
        job.stage = 'board';
        job.left = BOARDING;
        job.late = Date.now() - job.legAt > job.par * 1000;
        client.send({ t: 'bus_note', what: 'doors' });
        return;
      }
      job.off = offLine(job.paths[job.i], v.x, v.z) > OFF_LINE ? job.off + dt : 0;
      if (job.off > OFF_FOR && !job.strayed) {
        job.strayed = true;
        client.send({ t: 'bus_note', what: 'route' });
      }
      return;
    }
    // Doors open: wait for everybody.
    if (speed > 2.5 || d > REACH + 4) {
      job.stage = 'drive';
      client.send({ t: 'bus_note', what: 'wait' });
    } else if ((job.left -= dt) <= 0) this.served(job, client, v);
  }

  // Everybody's off, and on: paid, and off to the next one.
  served(job, client, v) {
    const { room } = this, i = job.i, s = job.stops[i], last = i === job.stops.length - 1, now = Date.now();
    let off = 0, on = 0, seats = Math.min(MOST_ABOARD, seatCount(VEHICLES[v.kind]) - 1 - (v.passengers?.length || 0)) - room.npcs.ridersIn(v.id);
    for (const r of job.riders.filter(o => o.on && (o.to <= i || last))) {
      const n = r.npc, at = s.cells[(off + 5) % Math.max(1, s.cells.length)] || [v.x + 3, 0, v.z];
      n.ride = n.pose = 0;
      n.pos = at.slice();
      n.home = at.slice();
      n.def = { ...n.def, fare: null, hello: () => ['Thank you, driver! 💖'] };
      n.leaveAt = now + 20000;
      room.npcs.act(n, NPC_ACT.wave, 3);
      if (!off) room.npcs.say(n, 'Thank you, driver! 💖', true);
      off++;
      seats++;
    }
    job.riders = job.riders.filter(r => !r.on || r.npc.ride);
    for (const r of job.riders) {
      if (r.on || r.from !== i || seats <= 0) continue;
      r.on = true;
      r.npc.ride = v.id;
      seats--;
      on++;
    }
    this.remove(job, r => !r.on); // (no room for them: they'll get the next one)
    const good = !job.late && !job.bumped && !job.strayed;
    job.perfect &&= good;
    const pay = BUS_PAY.stop + off * BUS_PAY.rider + (good ? BUS_PAY.good : 0), bonus = last && job.perfect ? BUS_PAY.perfect : 0;
    room.wallet(client).coins += pay + bonus;
    job.earned += pay + bonus;
    room.sendWallet(client);
    room.onDirty();
    if (!last) {
      job.i++;
      this.leg(job, { paid: pay, off, on, good });
      if (job.stage === 'plan') client.send({ t: 'bus_note', what: 'paid', paid: pay });
      return;
    }
    room.jobs.delete(client.id);
    this.tidy(job);
    client.send({ t: 'job_done', kind: 'bus', coins: pay + bonus, total: job.earned, fast: job.perfect });
    room.log(`${client.name} drove a bus route (+${job.earned} coins${job.perfect ? ', perfect' : ''})`);
    if (job.perfect) room.npcs.headline(`${client.name} drove a perfect bus route! Everybody got there on time! 🚌⭐`);
  }

  remove(job, which) {
    const gone = new Set(job.riders.filter(which).map(r => r.npc));
    if (!gone.size) return;
    job.riders = job.riders.filter(r => !gone.has(r.npc));
    this.room.npcs.list = this.room.npcs.list.filter(n => !gone.has(n));
    this.room.npcs.tellAll();
  }

  // The job's over (done, given up, or they've left).
  tidy(job) {
    this.active.delete(job);
    this.remove(job, () => true);
  }
}
