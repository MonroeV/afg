// Out and about (since v1.3): town folk who walk all over town, from store to store, to the
// library (to read at the shelves), the cinema, the mall; and families (from the Luxe Store)
// who don't just stay at home: now and then one of them heads out somewhere and comes back.
// Give one of your family some coins (🛒, in their menu) and they go to a store, buy you
// something (a surprise!), and bring it home with the change.
//
// How they get there: out of their house the way they always walk about it (homenav.js), then
// across town on foot, round anything in the way. Nobody's watching (no player near)? Then they
// hurry straight there. Stuck behind something for a while? They squeeze through.
import { SHOP_ITEMS, SHOP_TOOLS, storeOf, shapeOf, itemOf, blockMeta, DOOR_OPEN, DOOR_TOP } from './blocks.js';
import { cellKey, route, STAND } from './homenav.js';
import { MAX_PANTRY } from './food.js';
import { claimAt } from './claims.js';

// (As NPC_ACT and NPC_POSE in npcs.js, which imports this: not imported back from there.)
const NPC_ACT = { idle: 0, walk: 1 }, NPC_POSE = { none: 0, readStanding: 4 };
const SEEN = 48; // (a player this near sees them walk)
const WALK = 1.8, HURRY = 9; // blocks a second
const STUCK = 7; // seconds without getting nearer: squeeze through
export const ERRAND_COINS = [10, 25, 50];
export const ERRAND_LATE = 6 * 60 * 1000; // (back by then however they went: see deliverErrand)
// Things nobody buys for you: vehicles, land, your family and bodyguards, mystery boxes.
const NOT_GIFTS = new Set(['mysterybox', 'vacationflag', 'family', 'bodyguards', 'goldpaint']);

// The town folk out shopping (they start on the town square).
export const SHOPPERS = [
  { id: -120, name: 'Ruby', emoji: '👜', look: { face: 'grin', hair: 'curly', hat: 'none', shirt: 'dress', pants: 'skirt', skin: '#c68642', hairColor: '#3b2314', shirtColor: '#26a69a', shirtColor2: '#ffffff', pantsColor: '#00695c', shoesColor: '#3e2723' } },
  { id: -121, name: 'Mr. Bloom', emoji: '🎩', look: { face: 'smile', hair: 'short', hat: 'tophat', shirt: 'jacket', pants: 'jeans', skin: '#f1c27d', hairColor: '#9e9e9e', hatColor: '#212121', shirtColor: '#5d4037', shirtColor2: '#ffffff', pantsColor: '#3e2723', shoesColor: '#111111' } },
  { id: -122, name: 'Daisy', emoji: '🛍️', look: { face: 'wink', hair: 'pigtails', hat: 'none', shirt: 'striped', pants: 'shorts', skin: '#ffe0c4', hairColor: '#ff7043', shirtColor: '#7e57c2', shirtColor2: '#ffffff', pantsColor: '#1e88e5', shoesColor: '#ffffff' } },
  { id: -123, name: 'Big Tony', emoji: '🥖', look: { face: 'cool', hair: 'none', hat: 'cap', shirt: 'tshirt', pants: 'jeans', skin: '#8d5a34', hairColor: '#1b1209', hatColor: '#e53935', shirtColor: '#e53935', shirtColor2: '#ffffff', pantsColor: '#37474f', shoesColor: '#111111' } },
].map(s => ({
  id: s.id, place: 'plaza', name: s.name, title: `${s.name} ${s.emoji}`, roam: 3, shopper: true, look: s.look,
  hello: n => [`Hi ${n}! 👋`, `Lovely day for shopping, ${n}! 🛍️`, `Oh hello, ${n}! 😊`],
  tips: ['🛍️😊', 'I love the library! 📚', 'Have you tried the tacos at Casa Fiesta? 🌮', 'The Toy Box has teddy bears! 🧸', 'I\'m off to the shops! 🛍️'],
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
    const trip = { spot, stage: 'go', stay: 18 + Math.random() * 25, errand, errandId: errand && crew.room.wallets?.[errand]?.errand?.id, best: Infinity, stuck: 0, ghost: 0, side: 0 };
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
      trip.stage = 'go';
    }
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
      trip.stage = 'back';
      trip.best = Infinity;
      return;
    }
    const target = trip.stage === 'go' ? trip.spot.at : trip.exit;
    if (!this.walk(n, target, dt, players)) return;
    if (trip.stage === 'go') {
      // There! Have a look round (read, at the library).
      trip.stage = 'there';
      crew.face(n, trip.spot.face[0], trip.spot.face[1]);
      if (trip.spot.kind === 'library') n.pose = NPC_POSE.readStanding;
      if (trip.errand) crew.say(n, pickOne(['🛍️✅', 'Got it! 🛍️', 'Perfect! 🎁']), true);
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

  cancel(n) {
    const trip = n.trip;
    n.trip = null;
    n.pose = NPC_POSE.none;
    if (n.nav && trip?.exit) n.pos = trip.exit.slice(); // (back by the house: they find their way in)
    n.wait = 2;
    if (trip?.errand) this.crew.room.deliverErrand(trip.errand, n, trip.errandId);
  }

  // A step toward `to`: round anything in the way (or straight there when nobody's looking, or
  // when stuck). True once there.
  walk(n, to, dt, players) {
    const crew = this.crew, trip = n.trip;
    const dx = to[0] - n.pos[0], dz = to[2] - n.pos[2], d = Math.hypot(dx, dz);
    if (d < 0.35) {
      n.pos = [to[0], to[1], to[2]];
      return true;
    }
    if (d < trip.best - 1) {
      trip.best = d;
      trip.stuck = 0;
    } else trip.stuck += dt;
    const seen = players.some(c => Math.abs(c.pos[0] - n.pos[0]) < SEEN && Math.abs(c.pos[2] - n.pos[2]) < SEEN);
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
      const s = Math.min(d, (seen ? WALK : HURRY) * dt);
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
      const s = WALK * dt;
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

const pickOne = list => list[Math.floor(Math.random() * list.length)];

function turnTo(a, b, step) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-step, Math.min(step, d));
}
