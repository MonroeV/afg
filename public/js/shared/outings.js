// Out and about (since v1.3): town folk who walk all over town, from store to store, to the
// library (to read at the shelves), the cinema, the mall; and families (from the Luxe Store)
// who don't just stay at home: now and then one of them heads out somewhere and comes back.
// Give one of your family some coins (🛒, in their menu) and they go to a store, buy you
// something (a surprise!), and bring it home with the change.
//
// How they get there: out of their house the way they always walk about it (homenav.js), then
// across town on foot, the way townpath.js finds (round buildings and other people's land, not
// through them: since v1.10), steering round anything else in the way. Nobody's watching (no
// player near)? Then they hurry along. Stuck behind something for a while? They squeeze through.
// A family going somewhere far takes a car, if there's one free by the house (their own family's,
// or an ordinary town car), and parks it back where it was when they get home (since v1.10).
import { SHOP_ITEMS, SHOP_TOOLS, storeOf, shapeOf, itemOf, blockMeta, DOOR_OPEN, DOOR_TOP } from './blocks.js';
import { cellKey, nearestNode, route, STAND } from './homenav.js';
import { MAX_PANTRY } from './food.js';
import { claimAt } from './claims.js';
import { TownPaths } from './townpath.js';
import { VEHICLES, seatCount, toWorld } from './vehicles.js';

// (As NPC_ACT and NPC_POSE in npcs.js, which imports this: not imported back from there.)
const NPC_ACT = { idle: 0, walk: 1, wave: 2 }, NPC_POSE = { none: 0, readStanding: 4, climb: 8 };
const SEEN = 48; // (a player this near sees them walk)
const SEEN_OFF = 90; // (and someone they've just said bye to, watching them go)
const WALK = 1.8, HURRY = 9; // blocks a second
const STUCK = 7; // seconds without getting nearer: squeeze through
const DRIVE = 7, ZOOM = 22; // (a car: blocks a second, when someone's near; when nobody is)
const CAR_KINDS = new Set(['car', 'pickup', 'sports', 'monster']); // (the cars a family takes)
const CAR_REACH = 30; // (a car this near the house will do)
const CAR_TRIP = 50; // (going farther than this: take the car)
const PARK_NEAR = 14; // (park this near where they're going)
export const ERRAND_COINS = [10, 25, 50];
export const ERRAND_LATE = 6 * 60 * 1000; // (back by then however they went: see deliverErrand)
// Things nobody buys for you: vehicles, land, your family and bodyguards, mystery boxes.
const NOT_GIFTS = new Set(['mysterybox', 'vacationflag', 'moreland', 'family', 'bodyguards', 'goldpaint']);

// The town folk out shopping (they start on the town square).
export const SHOPPERS = [
  { id: -120, name: 'Ruby', emoji: '👜', look: { face: 'grin', hair: 'curly', hat: 'none', shirt: 'dress', pants: 'skirt', skin: '#c68642', hairColor: '#3b2314', shirtColor: '#26a69a', shirtColor2: '#ffffff', pantsColor: '#00695c', shoesColor: '#3e2723' } },
  { id: -121, name: 'Mr. Bloom', emoji: '🎩', look: { face: 'smile', hair: 'short', hat: 'tophat', shirt: 'jacket', pants: 'jeans', skin: '#f1c27d', hairColor: '#9e9e9e', hatColor: '#212121', shirtColor: '#5d4037', shirtColor2: '#ffffff', pantsColor: '#3e2723', shoesColor: '#111111' } },
  { id: -122, name: 'Daisy', emoji: '🛍️', look: { face: 'wink', hair: 'pigtails', hat: 'none', shirt: 'striped', pants: 'shorts', skin: '#ffe0c4', hairColor: '#ff7043', shirtColor: '#7e57c2', shirtColor2: '#ffffff', pantsColor: '#1e88e5', shoesColor: '#ffffff' } },
  { id: -123, name: 'Big Tony', emoji: '🥖', look: { face: 'cool', hair: 'none', hat: 'cap', shirt: 'tshirt', pants: 'jeans', skin: '#8d5a34', hairColor: '#1b1209', hatColor: '#e53935', shirtColor: '#e53935', shirtColor2: '#ffffff', pantsColor: '#37474f', shoesColor: '#111111' } },
].map(s => ({
  id: s.id, place: 'plaza', name: s.name, title: `${s.name} ${s.emoji}`, roam: 3, shopper: true, look: s.look,
  hello: n => [`Hi ${n}! 👋`, `Lovely day for shopping, ${n}! 🛍️`, `Oh hello, ${n}! 😊`],
  tips: ['I love shopping! 🛍️', 'I love the library! 📚', 'Have you tried the tacos at Casa Fiesta? 🌮', 'The Toy Box has teddy bears! 🧸', 'I\'m off to the shops! 🛍️'],
}));

// What they say, out and about.
const THERE = {
  store: ['Ooh, nice! ✨', 'I\'ll take that one! 🛍️', 'So many things! 😮'],
  library: ['📖…', 'Shh! 🤫📚', 'A good book! 😊'],
  food: ['Yum! 😋', 'Smells so good! 😋'],
  fun: ['Wheee! 🎉', 'So much fun! 😄'],
};

export class Outings {
  // crew: the NpcCrew; stores: store -> its keeper's place key.
  constructor(crew, stores) {
    this.crew = crew;
    this.stores = stores;
    this.spots = [];
    this.nextFamilyTrip = new Map(); // family key -> when one of them next heads out
    this.paths = new TownPaths(crew.room, (x, z) => crew.mayGo(x, 0, z));
    this.carCheck = 0;
  }

  // Where they can go in this world: by every shopkeeper, the library's shelves, the cinema's
  // snack counter, the park. { key, at, kind, store }
  setup(places) {
    const crew = this.crew, out = [];
    const add = (key, kind, store = null) => {
      const p = places?.[key];
      if (!p) return;
      // (In front of whoever works there: their place faces the customers.)
      const f = p.face ?? 0;
      const at = [2.5, 3.5, 1.5].map(d => crew.findStand(p.x + Math.sin(f) * d, p.y ?? 0, p.z + Math.cos(f) * d)).find(Boolean) || crew.findStand(p.x, p.y ?? 0, p.z);
      if (at && at[1] === 0) out.push({ key, at, kind, store, face: [p.x, p.z] }); // (on the ground floor: no escalators)
    };
    for (const [store, key] of Object.entries(this.stores)) if (store !== 'hangar') add(key, ['grocery', 'fiesta', 'funland', 'farm', 'foodcourt', 'candy', 'cinema'].includes(store) ? 'food' : 'store', store);
    add('library_desk', 'library');
    add('park', 'fun');
    this.spots = out;
  }

  spotForStore(store) {
    return this.spots.find(s => s.store === store) || null;
  }

  // Somewhere to go (not where they are now, and not too far for a family's little trip).
  pickSpot(n, near = null, far = Infinity) {
    const ok = this.spots.filter(s => s !== n.trip?.spot && (!near || Math.hypot(s.at[0] - near[0], s.at[2] - near[2]) < far));
    const list = ok.length ? ok : this.spots;
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }

  // Off they go: to `spot`, for `stay` seconds (and then home, or on to somewhere else).
  // errand: the family's owner's key (they're shopping for them).
  start(n, spot, errand = null) {
    const crew = this.crew;
    if (!spot || n.ride || n.follow || n.game) return false;
    if (n.doing) crew.stopDoing(n);
    // (errandId: which errand, so a late one coming home can't hand over a newer one.)
    const trip = { spot, stage: 'go', going: true, stay: 18 + Math.random() * 25, errand, errandId: errand && crew.room.wallets?.[errand]?.errand?.id, best: Infinity, stuck: 0, ghost: 0, side: 0 };
    if (n.nav) {
      // Out of the house first: to the edge of their land nearest where they're going.
      const map = crew.homeMap(n);
      const here = map && cellKey(...crew.cellOf(n));
      if (!map?.nodes.has(here)) return false;
      const [x0, z0, x1, z1] = n.nav.rect;
      let exit = null, best = Infinity;
      for (const [k, m] of map.nodes) {
        if (m.f !== STAND || m.y !== 0 || m.roof || (m.x >= x0 && m.x <= x1 && m.z >= z0 && m.z <= z1)) continue;
        const d = Math.hypot(m.x - spot.at[0], m.z - spot.at[2]);
        if (d < best) [exit, best] = [k, d];
      }
      const path = exit && route(map, here, exit);
      if (!path) return false;
      const e = map.nodes.get(exit);
      trip.exit = [e.x + 0.5, e.y, e.z + 0.5];
      trip.stage = 'leave';
      crew.setPath(n, path, exit);
      n.plan = null;
    }
    n.chase = null;
    n.task = null;
    n.trip = trip;
    return true;
  }

  // Every tick, for someone on a trip (or a shopper between trips).
  move(n, dt, players, now) {
    const crew = this.crew;
    const trip = n.trip;
    if (trip?.homeward) return this.homeward(n, trip, dt);
    if (!trip) {
      // A shopper standing about: off somewhere in a moment.
      n.wait -= dt;
      n.action = NPC_ACT.idle;
      if (n.wait <= 0 && !this.start(n, this.pickSpot(n))) n.wait = 5;
      return;
    }
    if (trip.stage === 'leave') {
      if (n.path) return crew.followPath(n, dt);
      if (Math.hypot(n.pos[0] - trip.exit[0], n.pos[2] - trip.exit[2]) > 1.5) return this.cancel(n); // (couldn't get out)
      trip.stage = this.takeCar(n, trip) ? 'tocar' : 'go';
    }
    if (trip.stage === 'tocar') {
      // Over to the car, and in.
      const v = this.car(trip);
      if (!v || v.driver || v.passengers.length) {
        trip.car = null;
        trip.stage = trip.going ? 'go' : 'back';
        return;
      }
      if (!this.walk(n, [v.x, 0, v.z], dt, players, false, 2)) return;
      return this.getIn(n, trip, v);
    }
    if (trip.stage === 'drive') return this.drive(n, trip, dt, players);
    if (trip.stage === 'there') {
      trip.stay -= dt;
      if (n.actionT <= 0) n.action = NPC_ACT.idle;
      crew.notice(n, players, now);
      if (trip.stay > 0) return;
      n.pose = NPC_POSE.none;
      if (n.def.shopper) {
        // On to somewhere else (or a rest on the town square now and then).
        n.trip = null;
        n.wait = 1 + Math.random() * 4;
        return;
      }
      trip.path = null;
      trip.best = Infinity;
      trip.going = false;
      // (Back to the car, if they came in one and it's still where they left it.)
      const v = trip.car && this.car(trip);
      trip.stage = v && !v.driver && Math.hypot(v.x - trip.parked[0], v.z - trip.parked[1]) < 2 ? 'tocar' : 'back';
      if (trip.stage === 'back' && trip.car) this.giveBack(trip); // (gone: never mind, it'll be put back)
      return;
    }
    const target = trip.stage === 'go' ? trip.spot.at : trip.exit;
    if (!this.follow(n, trip, target, dt, players)) return;
    if (trip.stage === 'go') {
      // There! Have a look round (read, at the library).
      trip.stage = 'there';
      crew.face(n, trip.spot.face[0], trip.spot.face[1]);
      if (trip.spot.kind === 'library') n.pose = NPC_POSE.readStanding;
      if (trip.errand) crew.say(n, pickOne(['All bought! 🛍️', 'Got it! 🛍️', 'Perfect! 🎁']), true);
      else if (Math.random() < 0.5) crew.say(n, pickOne(THERE[trip.spot.kind] || THERE.store));
      if (trip.errand) trip.stay = 4;
      return;
    }
    // Home again (at the edge of their land): give over what they bought, and back to being at home.
    n.pos = trip.exit.slice();
    if (trip.errand) crew.room.deliverErrand(trip.errand, n, trip.errandId);
    n.trip = null;
    n.wait = 0.5;
    n.action = NPC_ACT.idle;
  }

  // On foot along the way townpath.js finds (worked out when they set off for `to`), point by
  // point. True once there.
  follow(n, trip, to, dt, players) {
    if (trip.pathTo !== to) {
      trip.pathTo = to;
      trip.path = this.paths.find([n.pos[0], n.pos[2]], [to[0], to[2]], { home: n.def.home }) || [[n.pos[0], n.pos[2]], [to[0], to[2]]];
      trip.wp = 1;
      trip.best = Infinity;
    }
    const last = trip.wp >= trip.path.length - 1;
    const p = last ? to : [trip.path[trip.wp][0], to[1], trip.path[trip.wp][1]];
    if (!this.walk(n, p, dt, players, last, 1)) return false;
    if (last) return true;
    trip.wp++;
    trip.best = Infinity;
    return false;
  }

  // ---------- Home again, after being out with their person ----------

  // Let go (npcs.js sendBack): a wave, and they walk all the way back to where they were when they
  // were called (n.before), in through the door and all. Then they carry on with what they were
  // doing (n.before.trip: the trip they were on, if they were out). (wait: seconds before setting off,
  // so they don't all go, or all look for the way, at the very same moment.)
  goHome(n, wait) {
    n.trip = { homeward: true, stage: 'bye', wait, rope: null, sight: SEEN_OFF, exit: null, way: null, goal: null, tries: 0, best: Infinity, stuck: 0, ghost: 0, side: 0 };
  }

  // The way home: across town to the edge of their land (exit), then the way in from there.
  planHome(n, trip) {
    const crew = this.crew, b = n.before, r = b.trip;
    trip.stage = 'back';
    trip.exit = b.pos.slice();
    if (r && r.stage !== 'leave') return; // (they were out in town: just back to there)
    const at = b.doing?.back || b.pos; // (beside the chair or bed they were on)
    let map = crew.homeMaps?.get(n.nav.key)?.map, goal = map && nearestNode(map, ...at, 2);
    if (!goal) {
      map = crew.buildHome(n, [Math.floor(at[0]), Math.round(at[1]), Math.floor(at[2])]);
      goal = nearestNode(map, ...at, 2);
    }
    if (!goal) return;
    trip.goal = map.nodes.get(goal);
    // Home already?
    const here = cellKey(...crew.cellOf(n)), direct = map.nodes.has(here) && route(map, here, goal);
    if (direct) return this.goIn(n, trip, direct, goal);
    const [x0, z0, x1, z1] = n.nav.rect;
    const ways = [...map.nodes].filter(([, m]) => m.f === STAND && m.y === 0 && !m.roof && (m.x < x0 || m.x > x1 || m.z < z0 || m.z > z1))
      .map(([k, m]) => [k, m, Math.hypot(m.x - n.pos[0], m.z - n.pos[2])]).sort((p, q) => p[2] - q[2]);
    for (const [k, m] of ways.slice(0, 4)) {
      const way = route(map, k, goal);
      if (!way) continue;
      trip.exit = [m.x + 0.5, m.y, m.z + 0.5];
      trip.way = [way, goal];
      return;
    }
    trip.goal = null; // (no way in that we can see: straight there, squeezing through)
  }

  goIn(n, trip, path, goal) {
    trip.stage = 'in';
    n.path = null;
    n.plan = null;
    n.wait = 0;
    if (path.length) this.crew.setPath(n, path, goal);
  }

  homeward(n, trip, dt) {
    const crew = this.crew;
    if (trip.rope) {
      if (this.climb(n, trip.rope, dt)) trip.rope = null; // (up out of the subway)
      return;
    }
    if (trip.stage === 'bye') {
      trip.wait -= dt;
      n.action = NPC_ACT.wave;
      if (trip.wait > 0) return;
      this.planHome(n, trip);
    }
    if (trip.stage === 'back') {
      // (Seen by anyone at all, up in the air or driving too.)
      const watching = [...crew.room.clients.values()].filter(c => c.joined && c.pos);
      if (!this.follow(n, trip, trip.exit, dt, watching)) return;
      if (!trip.goal) return this.carryOn(n, trip);
      this.goIn(n, trip, ...trip.way);
    }
    if (n.ride) return crew.rideLift(n, dt); // (up in the elevator)
    if (n.path) return crew.followPath(n, dt);
    const g = trip.goal;
    if (Math.hypot(g.x + 0.5 - n.pos[0], g.z + 0.5 - n.pos[2]) < 0.6 && Math.abs(g.y - n.pos[1]) < 0.6) return this.carryOn(n, trip);
    // Something in the way: look again in a moment (and if there's no way, they're home anyway).
    n.action = NPC_ACT.idle;
    n.wait -= dt;
    if (n.wait > 0) return;
    if (++trip.tries > 5) return this.carryOn(n, trip, false);
    n.wait = 1;
    const map = crew.homeMap(n, true), goal = map && nearestNode(map, g.x + 0.5, g.y, g.z + 0.5, 2);
    const path = goal && route(map, cellKey(...crew.cellOf(n)), goal);
    if (path) this.goIn(n, trip, path, goal);
  }

  // Back where they were, just as they were (or, if they couldn't get there or somebody's got
  // their chair now, at home).
  carryOn(n, trip, there = true) {
    const crew = this.crew, was = n.before, d = was.doing;
    n.before = n.trip = n.def.with = n.ride = null;
    if (d && (!crew.stillThere(d) || crew.list.some(o => o !== n && o.doing?.id === d.id))) there = false;
    if (there) {
      Object.assign(n, was);
      if (n.trip) Object.assign(n.trip, { best: Infinity, stuck: 0 });
      return;
    }
    n.doing = null;
    crew.stopDoing(n);
    n.path = n.plan = null;
  }

  // ---------- Coming when their person calls ----------

  // Out of the house and all the way to wherever their person is, running. If that's up in a
  // helicopter (or on a roof, or down in the subway), a rope: they climb. (close: they were stuck,
  // so come right up close this time.)
  comeTo(n, wait = 0, close = false) {
    n.trip = { coming: true, stage: 'up', wait, close, rope: null, to: null, again: 0, tries: 0, sight: SEEN_OFF, speed: 5.6, hurry: ZOOM, best: Infinity, stuck: 0, ghost: 0, side: 0 };
  }

  // Every tick, on the way to c (in v, if they're in something).
  come(n, trip, dt, c, v) {
    const crew = this.crew, room = crew.room, spec = v && VEHICLES[v.kind];
    if (trip.rope) return this.comeUp(n, trip, dt, v);
    if (n.ride) return crew.rideLift(n, dt); // (in the elevator: out of it first)
    const air = v && room.airborne(v);
    // Where to: the ramp, the door, right under a helicopter, or just their person.
    const side = v && (air && !spec.plane ? ropeSpot(spec) : spec.cans ? [0, spec.length / 2 + 0.6] : [spec.width / 2 + 0.8, 0]);
    const [tx, ty, tz] = v ? toWorld([side[0], 0, side[1]], v.x, v.y, v.z, v.h) : c.pos;
    if (trip.stage === 'up') {
      trip.wait -= dt;
      n.action = NPC_ACT.idle;
      if (trip.wait > 0) return;
      if (n.doing) {
        crew.stopDoing(n);
        n.wait = 0;
      }
      n.path = n.plan = null;
      trip.stage = this.wayOut(n, tx, ty, tz) ? 'leave' : 'go';
    }
    if (trip.stage === 'leave') {
      if (n.path) return crew.followPath(n, dt);
      trip.stage = n.wait === 1 && ++trip.tries < 3 ? 'up' : 'go'; // (blocked: try another way)
      if (trip.stage === 'up') trip.wait = 1;
    }
    const d = Math.hypot(tx - n.pos[0], tz - n.pos[2]), dy = ty - n.pos[1];
    if (!air && d < (trip.close ? 1.8 : 9) && Math.abs(dy) < 1.6) {
      n.trip = null; // (here! npcs.js followFamily does the rest)
      n.stuckT = 0;
      return;
    }
    if (d < 2) {
      n.action = NPC_ACT.idle;
      crew.face(n, tx, tz);
      if (air && (spec.plane || Math.abs(v.speed || 0) > 4)) return; // (they wait for it to hover, or land)
      if (Math.abs(dy) < 1.6) return;
      if (v) {
        const climbing = crew.list.filter(o => o.trip?.rope?.v === v.id);
        if ((v.driver ? 1 : 0) + v.passengers.length + crew.ridersIn(v.id) + climbing.length >= seatCount(spec) - (v.driver ? 0 : 1)) return; // (full)
        if (climbing.every(o => o.trip.rope.done > 2.2)) trip.rope = { v: v.id, x: side[0], z: side[1], left: dy, len: Math.abs(dy), done: 0 };
        return;
      }
      // On foot, somewhere up high or down below: a rope to just beside them (if they're standing).
      const by = crew.findStand(tx + 1.2, Math.floor(ty + 0.05), tz, n.def);
      if (by && crew.list.every(o => !o.trip?.rope || Math.hypot(o.trip.rope.x - by[0], o.trip.rope.z - by[2]) > 0.5 || o.trip.rope.done > 2.2)) trip.rope = worldRope(by[0], by[1], by[2], n.pos[1]);
      return;
    }
    // On the way there. (They've moved? A new way, but not too often: it takes some working out.)
    trip.again -= dt;
    if (!trip.to || (trip.again <= 0 && Math.hypot(trip.to[0] - tx, trip.to[2] - tz) > (d < 15 ? 1 : 6))) {
      trip.to = [tx, 0, tz];
      trip.again = d < 15 ? 0.5 : 3;
    }
    const watching = [...room.clients.values()].filter(p => p.joined && p.pos);
    this.follow(n, trip, trip.to, dt, watching);
  }

  // From somewhere in the house, the path out (or to them, if they're at home too). True if so.
  wayOut(n, tx, ty, tz) {
    const crew = this.crew, [x0, z0, x1, z1] = n.nav.rect, M = 4;
    if (n.pos[0] < x0 - M || n.pos[0] > x1 + M || n.pos[2] < z0 - M || n.pos[2] > z1 + M) return false;
    const map = crew.homeMap(n, true), here = cellKey(...crew.cellOf(n));
    if (!map?.nodes.has(here)) return false;
    let goal = nearestNode(map, tx, ty, tz, 2), best = Infinity;
    if (!goal) for (const [k, m] of map.nodes) {
      if (m.f !== STAND || m.y !== 0 || m.roof || (m.x >= x0 && m.x <= x1 && m.z >= z0 && m.z <= z1)) continue;
      const d = Math.hypot(m.x - tx, m.z - tz);
      if (d < best) [goal, best] = [k, d];
    }
    const path = goal && route(map, here, goal);
    if (!path?.length) return false;
    crew.setPath(n, path, goal);
    return true;
  }

  // Up the rope, and in.
  comeUp(n, trip, dt, v) {
    const r = trip.rope, crew = this.crew;
    if (r.v && v?.id !== r.v) {
      // (They've got out of it! Let go.)
      trip.rope = null;
      n.pose = NPC_POSE.none;
      if (n.pos[1] > 2.5) crew.letGo(n);
      return;
    }
    if (!this.climb(n, r, dt, v)) return;
    n.trip = null;
    n.stuckT = n.outT = 0;
    if (v && r.v) n.ride = v.id;
  }

  // Climbing: r.left is how far there is to go (up; or down, if it's less than 0). True at the end.
  climb(n, r, dt, v = null) {
    const s = Math.min(Math.abs(r.left), Math.max(2.5, r.len / 10) * dt);
    r.left -= Math.sign(r.left) * s;
    r.done += s;
    const [x, y, z] = r.v ? toWorld([r.x, 0, r.z], v.x, v.y, v.z, v.h) : [r.x, r.top, r.z];
    n.pos = [x, r.v ? Math.max(0, y - r.left) : y - r.left, z];
    n.action = NPC_ACT.walk;
    n.pose = NPC_POSE.climb;
    if (Math.abs(r.left) > 0.02) return false;
    n.pose = NPC_POSE.none;
    return true;
  }

  // ---------- Cars (families) ----------

  // A family member off somewhere far: a car free by the house to take? (Theirs, or an ordinary
  // town car nobody owns.)
  takeCar(n, trip) {
    if (!n.def.home || !trip.exit || !trip.going) return false;
    const [ex, , ez] = trip.exit, to = trip.spot.at;
    if (Math.hypot(to[0] - ex, to[2] - ez) < CAR_TRIP) return false;
    let best = null, bd = CAR_REACH;
    for (const v of this.crew.room.vehicles.values()) {
      if (!CAR_KINDS.has(v.kind) || v.driver || v.passengers.length || v.price || v.falling || v.aboard || v.npc || (v.key && v.key !== n.def.home) || (v.fuel ?? 1) < 0.15) continue;
      const d = Math.hypot(v.x - ex, v.z - ez);
      if (d < bd) [best, bd] = [v, d];
    }
    if (!best) return false;
    trip.car = best.id;
    trip.from = [best.x, best.y, best.z, best.h];
    return true;
  }

  car(trip) {
    return trip.car ? this.crew.room.vehicles.get(trip.car) || null : null;
  }

  // In they get, and off they drive (to near where they're going, or back where it was parked).
  getIn(n, trip, v) {
    const room = this.crew.room;
    const to = trip.going ? [trip.spot.at[0], trip.spot.at[2]] : [trip.from[0], trip.from[2]];
    const path = this.paths.find([v.x, v.z], to, { car: true, home: n.def.home, near: trip.going ? PARK_NEAR : 0 });
    if (!path) {
      // (No way there by car: on foot, then.)
      if (trip.going) {
        this.giveBack(trip);
        trip.stage = 'go';
      } else trip.stage = 'back';
      return;
    }
    if (!trip.going) path[path.length - 1] = to; // (exactly back where it was)
    trip.drivePath = path;
    trip.wp = 1;
    trip.stage = 'drive';
    v.driver = n.id;
    v.npc = n.id;
    v.npcFrom ??= trip.from.slice();
    v.npcWho = n.id;
    v.idleAt = Date.now();
    n.drive = v.id;
    n.action = NPC_ACT.idle;
    room.broadcast({ t: 'car_driver', ...room.publicCar(v) });
  }

  // Driving along: point by point, turning toward the next one.
  drive(n, trip, dt, players) {
    const v = this.car(trip);
    if (!v || v.npc !== n.id) return this.outOfCar(n, trip, null);
    const path = trip.drivePath, p = path[trip.wp];
    const dx = p[0] - v.x, dz = p[1] - v.z, d = Math.hypot(dx, dz);
    const seen = players.some(c => Math.abs(c.pos[0] - v.x) < SEEN && Math.abs(c.pos[2] - v.z) < SEEN);
    const step = Math.min(d, (seen ? DRIVE : ZOOM) * dt);
    if (d > 0.01) {
      // (Turning toward where it's going; moving the way it's facing, mostly.)
      const want = Math.atan2(-dx, -dz);
      v.h = seen ? turnTo(v.h, want, dt * 2.5) : want;
      const f = Math.max(0.3, Math.cos(want - v.h));
      v.x += (dx / d) * step * f;
      v.z += (dz / d) * step * f;
      v.speed = (step * f) / Math.max(dt, 1e-3);
    }
    v.y = 0;
    v.steer = 0;
    v.fresh = true;
    n.pos = [v.x, 0, v.z];
    n.yaw = v.h;
    if (d > (trip.wp === path.length - 1 ? 0.3 : 1.5)) return;
    if (trip.wp < path.length - 1) {
      trip.wp++;
      return;
    }
    // There: parked.
    if (!trip.going) [v.x, v.y, v.z, v.h] = trip.from;
    this.outOfCar(n, trip, v);
  }

  // Out of the car (parked: v), and on foot again.
  outOfCar(n, trip, v) {
    const crew = this.crew, room = crew.room;
    n.drive = 0;
    if (v) {
      v.speed = 0;
      v.driver = 0;
      v.npc = 0;
      v.idleAt = Date.now();
      v.fresh = true;
      if (!trip.going) {
        delete v.npcFrom;
        delete v.npcWho;
        trip.car = null;
      }
      room.broadcast({ t: 'car_driver', ...room.publicCar(v) });
      // (Out by the door: the left side.)
      const side = [Math.cos(v.h) * -1.6, -Math.sin(v.h) * -1.6];
      n.pos = crew.findStand(v.x + side[0], 0, v.z + side[1], n.def) || crew.findStand(v.x, 0, v.z, n.def) || [v.x, 0, v.z];
      trip.parked = [v.x, v.z];
    }
    trip.path = null;
    trip.pathTo = null;
    trip.best = Infinity;
    trip.stage = trip.going ? 'go' : 'back';
  }

  // A car that's been taken somewhere (and isn't coming back with them): put back where it was.
  giveBack(trip) {
    const v = this.car(trip), room = this.crew.room;
    trip.car = null;
    if (!v || v.driver || !v.npcFrom) return;
    [v.x, v.y, v.z, v.h] = v.npcFrom;
    delete v.npcFrom;
    delete v.npcWho;
    v.npc = 0;
    room.broadcast({ t: 'car_driver', ...room.publicCar(v) });
  }

  // Now and then: any car still marked as a family's that nobody's driving any more (they went
  // home some other way, or aren't about any more) goes back where it was parked.
  checkCars() {
    const crew = this.crew, room = crew.room;
    for (const v of room.vehicles.values()) {
      if ((!v.npc && !v.npcFrom) || v.gasTruck) continue; // (the gas trucks look after themselves)
      const n = crew.list.find(m => m.id === (v.npc || v.npcWho));
      const busy = n?.trip?.car === v.id || n?.before?.trip?.car === v.id; // (or they'll be back for it: out with their person)
      if (busy) continue;
      if (v.npc) {
        v.driver = 0;
        v.npc = 0;
        if (n) n.drive = 0;
      }
      if (v.npcFrom && !v.driver) {
        [v.x, v.y, v.z, v.h] = v.npcFrom;
        delete v.npcFrom;
        delete v.npcWho;
      }
      v.speed = 0;
      room.broadcast({ t: 'car_driver', ...room.publicCar(v) });
    }
  }

  cancel(n) {
    const trip = n.trip;
    n.trip = null;
    n.drive = 0;
    if (trip?.car) this.giveBack(trip);
    n.pose = NPC_POSE.none;
    if (n.nav && trip?.exit) n.pos = trip.exit.slice(); // (back by the house: they find their way in)
    n.wait = 2;
    if (trip?.errand) this.crew.room.deliverErrand(trip.errand, n, trip.errandId);
  }

  // A step toward `to`: round anything in the way (or straight there when nobody's looking, or
  // when stuck). True once there.
  // (last: the very end, where they step right onto the spot; otherwise just near enough: reach.)
  walk(n, to, dt, players, last = true, reach = 1) {
    const crew = this.crew, trip = n.trip;
    const dx = to[0] - n.pos[0], dz = to[2] - n.pos[2], d = Math.hypot(dx, dz);
    if (d < (last ? 0.35 : reach)) {
      if (last) n.pos = [to[0], to[1], to[2]];
      return true;
    }
    if (d < trip.best - 1) {
      trip.best = d;
      trip.stuck = 0;
    } else trip.stuck += dt;
    const seen = players.some(c => Math.abs(c.pos[0] - n.pos[0]) < (trip.sight || SEEN) && Math.abs(c.pos[2] - n.pos[2]) < (trip.sight || SEEN));
    if (trip.stuck > STUCK) {
      trip.ghost = 2.5;
      trip.stuck = 0;
      trip.best = d;
    }
    n.action = NPC_ACT.walk;
    n.pose = NPC_POSE.none;
    if (!seen || trip.ghost > 0) {
      // Straight there.
      trip.ghost -= dt;
      const s = Math.min(d, (seen ? trip.speed || WALK : trip.hurry || HURRY) * dt);
      n.pos[0] += (dx / d) * s;
      n.pos[2] += (dz / d) * s;
      n.pos[1] += (to[1] - n.pos[1]) * Math.min(1, s / d);
      n.yaw = turnTo(n.yaw, Math.atan2(-dx, -dz), dt * 8);
      return false;
    }
    // Round things: straight at it if we can; if not, try turning a bit more each way (keeping
    // to the side we started going round).
    const base = Math.atan2(dx, dz), y = Math.round(n.pos[1]);
    const order = trip.side ? [0, trip.side * 0.6, trip.side * 1.2, trip.side * 1.8, trip.side * 2.4, -trip.side * 0.6, -trip.side * 1.2] : [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.4, -2.4];
    for (const a of order) {
      const hx = Math.sin(base + a), hz = Math.cos(base + a);
      const cx = Math.floor(n.pos[0] + hx * 0.7), cz = Math.floor(n.pos[2] + hz * 0.7);
      const ny = [y, y + 1, y - 1].find(yy => yy >= 0 && crew.standable(cx, yy, cz, n.def));
      if (ny === undefined) {
        if (a === 0) this.tryDoor(n, cx, y, cz);
        continue;
      }
      trip.side = a === 0 ? 0 : trip.side || Math.sign(a);
      const s = (trip.speed || WALK) * dt;
      n.pos[0] += hx * s;
      n.pos[2] += hz * s;
      n.pos[1] += (ny - n.pos[1]) * Math.min(1, 8 * dt);
      n.yaw = turnTo(n.yaw, Math.atan2(-hx, -hz), dt * 8);
      return false;
    }
    n.action = NPC_ACT.idle; // (boxed in: wait, and squeeze through in a moment)
    return false;
  }

  // A shut door in the way: open it (it shuts again behind them: see shutDoors in npcs.js).
  // (Only in town, the stores and places, and their own house: not anybody else's.)
  tryDoor(n, x, y, z) {
    const v = itemOf(this.crew.room.get(x, y, z));
    if (shapeOf(v) !== 'door' || blockMeta(v) & (DOOR_OPEN | DOOR_TOP)) return;
    const land = claimAt(this.crew.room.claims || [], x, z);
    if (land && !land.permanent && land.key !== n.def.home) return;
    this.crew.openDoor(n, x, y, z);
  }

  // Families: now and then (in the daytime) one of them heads out somewhere, and back.
  familyTrips(now, night) {
    if (now > this.carCheck) {
      this.carCheck = now + 5000;
      this.checkCars();
    }
    if (night || !this.spots.length) return;
    const crew = this.crew;
    const byHome = new Map();
    for (const n of crew.list) if (n.def.home) (byHome.get(n.def.home) || byHome.set(n.def.home, []).get(n.def.home)).push(n);
    for (const [key, members] of byHome) {
      const at = this.nextFamilyTrip.get(key);
      if (at === undefined) {
        this.nextFamilyTrip.set(key, now + (60 + Math.random() * 180) * 1000);
        continue;
      }
      if (now < at) continue;
      this.nextFamilyTrip.set(key, now + (240 + Math.random() * 300) * 1000);
      if (members.some(m => m.trip)) continue;
      const who = members[Math.floor(Math.random() * members.length)];
      this.start(who, this.pickSpot(who, who.pos, 260));
    }
  }
}

// What a family member buys you with `coins` (a surprise!): something from a store in this
// world that you haven't got yet (or something yummy for your lunchbox), as near what you gave
// them as there is. [item, price] or null.
export function pickGift(w, coins, hasStore) {
  const ok = SHOP_ITEMS.filter(([item, price]) => {
    const tool = SHOP_TOOLS[item];
    if (price > coins || NOT_GIFTS.has(item) || tool?.vehicle || tool?.clearance || !hasStore(storeOf(item))) return false;
    if (tool?.food) return (w.pantry?.[tool.food] || 0) < MAX_PANTRY;
    return !w.owned.includes(item);
  });
  if (!ok.length) return null;
  const big = ok.filter(([, price]) => price >= coins * 0.4);
  const list = big.length ? big : ok;
  return list[Math.floor(Math.random() * list.length)];
}

// Where a helicopter's rope hangs [x, z] (off the end of the Chinook's ramp, or by the door), and
// a rope that isn't on anything that moves (from `from` up, or down, to y).
const ropeSpot = spec => (spec.cans ? [0, spec.length / 2 + 0.4] : [spec.width / 2 + 0.5, 0]);
export const worldRope = (x, y, z, from) => ({ v: 0, x, z, top: y, from, left: y - from, len: Math.abs(y - from), done: 0 });
const pickOne = list => list[Math.floor(Math.random() * list.length)];

function turnTo(a, b, step) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-step, Math.min(step, d));
}
