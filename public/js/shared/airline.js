// ✈️ BuildZone Air (since v1.49): the airline to Paradise Island, and the only way there or back.
// You go through the terminal (isle.js) like at a real airport: check in for your boarding pass
// (and your passport, the first time), have your passport checked, put your bag through the x-ray
// at security, and board at the gate. Then the flight: takeoff, a mini-movie on the screens, the
// flight attendants coming round with a meal (it fills you right up), and landing. At the other
// end your passport gets its stamp.
//
// The server runs all of it: where you've got to (client.trip), the flights, and which side of the
// sea you're on (client.region: 'main', 'isle', or 'air' in between). Nobody gets across any other
// way: see allows(). The cabin is at a real place in the sky, so everyone aboard sees each other
// in their seats (airlineui.js draws it).
import { ISLE, ISLE_SIDE, SPAWN } from './blocks.js';
import { nameKey } from './claims.js';
import { HUNGER_FULL } from './food.js';

export const BOARDING = 10, BOARD_ALONE = 4; // seconds the doors stay open (with nobody else about, no need to wait)
// Seconds into the flight: taxiing first, down the runway (ROLL) and up (LIFTOFF), right round the
// town (and home again: round the town at the end), TOUCH back down. (See airliners.js: everybody
// else sees the airliner go by.)
export const FLIGHT = 100, ROLL = 9, LIFTOFF = 13, MEAL = [26, 52], MOVIE = [22, 76], LANDING = 85, TOUCH = 95;
export const MEALS = [['pasta', '🍝'], ['burger', '🍔'], ['sushi', '🍣'], ['pancakes', '🥞'], ['pizza', '🍕'], ['salad', '🥗']];
export const SCAN = 3; // seconds your bag's in the x-ray
export const WELCOME_COINS = 10; // (your first stamp from each airport)
const REACH = 9; // how near you have to be to someone's desk

// ---------- The cabin ----------
// Six rows, two seats either side of the aisle. It points north (-z): the front's at z = 0. Up to
// CABINS flights in the air at once, each at its own spot.
export const ROWS = 6, ROW = 1.35, FIRST_ROW = 2.6, SEAT_X = [-1.75, -1.0, 1.0, 1.75], SEATS = ROWS * 4, CABINS = 6;
export const cabinAt = slot => [860, 200, -300 + slot * 100];
// The seats in the order they fill up: the windows first, from the middle rows out, the right-hand
// one before the left (it goes round the town clockwise, so that's the side the town's on).
const ORDER = [2, 3, 1, 4, 0, 5].flatMap(r => [r * 4 + 3, r * 4]).concat([2, 3, 1, 4, 0, 5].flatMap(r => [r * 4 + 1, r * 4 + 2]));
export function seatAt(slot, seat) {
  const [x, y, z] = cabinAt(slot);
  return [x + SEAT_X[seat % 4], y, z + FIRST_ROW + Math.floor(seat / 4) * ROW];
}

export const sideOf = x => (x > ISLE_SIDE ? 'isle' : 'main');
const terminalKey = side => (side === 'isle' ? 'isle_air' : 'intlair');
const pickOne = list => list[Math.floor(Math.random() * list.length)];

export class Airline {
  constructor(room) {
    this.room = room;
    this.flights = []; // { id, slot, from, to, phase ('boarding', 'flight'), at, seats: [client id or 0], fed: Set }
    this.nextId = 1;
    this.t = 0;
  }

  terminal(side) {
    return this.room.places?.[terminalKey(side)] || null;
  }

  // ---------- Which side of the sea ----------

  // Somebody's game says they're at x now. Is that somewhere they could have got to?
  allows(client, x, y, z) {
    if (client.region === 'air') return false; // (the flight says where they are)
    const side = sideOf(x);
    // (Just joined: they start in town, or where they left off, or at the airport that side.)
    client.region ??= side === 'isle' && client.startSide !== 'isle' ? 'main' : side;
    if (side === client.region && Number.isFinite(y + z) && (side === 'main' || x > ISLE.min.x - 2)) return true;
    if (this.room.allow(client, 'stay', 1, 2)) client.send({ t: 'air_stay', at: this.lastSpot(client) });
    return false;
  }

  lastSpot(client) {
    const p = client.pos;
    if (client.moved && sideOf(p[0]) === client.region) return [p[0], p[1], p[2], client.rot[0]];
    const s = this.room.spots[nameKey(client.name)];
    if (s && sideOf(s[0]) === client.region) return s.slice(0, 4);
    return client.region === 'isle' && this.terminal('isle') ? this.terminal('isle').arrive : [SPAWN.x, SPAWN.y, SPAWN.z, 0];
  }

  // ---------- Round the airport ----------

  near(client, job) {
    const spot = this.terminal(client.region)?.spots[job];
    return !!spot && !client.car && Math.hypot(client.pos[0] - spot[0], client.pos[2] - spot[1]) < REACH;
  }

  tell(client, extra = {}) {
    const p = this.room.wallet(client).passport;
    client.send({ t: 'air_trip', step: client.trip || 0, stamps: p ? p.stamps : null, ...extra });
  }

  // Talking to somebody who works at the airport. Returns what they say.
  talk(client, job) {
    if (!this.near(client, job)) return '👋 Hello! Come on over!';
    const step = client.trip || 0, w = this.room.wallet(client);
    if (job === 'checkin') {
      if (step) return pickOne(['🎫 You\'ve got your ticket! Passport control is next.', '🛂 Next stop, passport control!']);
      const first = !w.passport;
      w.passport ??= { stamps: { main: 0, isle: 0 } };
      client.trip = 1;
      this.tell(client, { show: first ? 'new' : 'pass', to: client.region === 'isle' ? 'main' : 'isle' });
      this.room.onDirty();
      return first ? `📘✨ Your very own passport, ${client.name}! 🎫` : `🎫 Here is your ticket! Have a great flight, ${client.name}!`;
    }
    if (job === 'passport') {
      if (!step) return '🎫 Not yet! Get your ticket at check-in first.';
      if (step > 1) return '🛂 All good! Security is next.';
      client.trip = 2;
      this.tell(client, { show: 'check' });
      return pickOne(['🛂 Hmm, let me see... Yes, that is you! Go on through.', '🛂 Smile for the camera! Perfect. Go on through.']);
    }
    if (job === 'security') {
      if (step < 2) return step ? '🛂 Wait! Show your passport first, please.' : '🎫 Not yet! Get your ticket at check-in first.';
      if (step > 2) return '🎒 Your bag is fine! Off to the gate!';
      client.scanAt = Date.now();
      client.send({ t: 'air_scan' });
      return '🎒 Bag on the belt, please! Let\'s have a look inside.';
    }
    if (job === 'gate') {
      if (step < 3) return ['🎫 Where is your ticket? Go to check-in first!', '🛂 Show your passport first, please!', '🎒 Your bag needs to go through security first!'][step];
      this.board(client);
      return pickOne([`Welcome aboard, ${client.name}! ✈️`, '🎫 Thank you! Welcome aboard!']);
    }
    // Arrivals: a stamp in your passport.
    if (!client.landed) return pickOne(['🛬 Hello, and welcome!', '🏝️ Welcome! 🌺', '👋 Hello there!']);
    client.landed = false;
    w.passport ??= { stamps: { main: 0, isle: 0 } };
    const side = client.region, n = ++w.passport.stamps[side];
    if (n === 1) this.room.pay(client, WELCOME_COINS);
    this.tell(client, { show: 'stamp', side, coins: n === 1 ? WELCOME_COINS : 0 });
    this.room.onDirty();
    return side === 'isle' ? `🌺 Welcome to Paradise Island, ${client.name}! 🏝️` : `🏠 Welcome home, ${client.name}!`;
  }

  // Their bag's been through the x-ray.
  scanned(client) {
    if (client.trip !== 2 || !client.scanAt || Date.now() - client.scanAt < SCAN * 900 || !this.near(client, 'security')) return;
    client.scanAt = 0;
    client.trip = 3;
    this.tell(client);
  }

  // ---------- Flights ----------

  board(client) {
    const from = client.region;
    if (client.trip !== 3 || !this.near(client, 'gate') || !this.terminal('isle') || !this.terminal('main')) return;
    let f = this.flights.find(f => f.from === from && f.phase === 'boarding' && f.seats.some(s => !s));
    if (!f) {
      const slot = [...Array(CABINS).keys()].find(i => !this.flights.some(o => o.slot === i));
      if (slot === undefined) return client.send({ t: 'air_busy' });
      f = { id: this.nextId++, slot, from, to: from === 'isle' ? 'main' : 'isle', phase: 'boarding', at: Date.now(), seats: Array(SEATS).fill(0), fed: new Set() };
      this.flights.push(f);
    }
    this.room.city.catchUp(client); // (what the island looks like now)
    f.seats[ORDER.find(i => !f.seats[i])] = client.id;
    client.trip = 0;
    client.region = 'air';
    client.rot = [0, 0]; // (facing the front)
    this.send(f);
    this.room.log(`${client.name} boarded a flight to ${f.to === 'isle' ? 'Paradise Island' : 'BuildZone'}`);
  }

  riders(f) {
    return f.seats.map((id, seat) => ({ client: id && this.room.clients.get(id), seat })).filter(r => r.client);
  }

  send(f) {
    const since = (Date.now() - f.at) / 1000;
    for (const { client, seat } of this.riders(f)) client.send({ t: 'air_flight', id: f.id, slot: f.slot, seat, to: f.to, phase: f.phase, since, taken: f.seats.map((s, i) => (s ? i : -1)).filter(i => i >= 0) });
  }

  // For everybody: there's an airliner in the sky. (who: just leaving, with them aboard.)
  sky(f, who) {
    return { t: 'air_sky', id: f.id, to: f.to, since: (Date.now() - f.at) / 1000, who };
  }

  // What they'd like to eat (or, left till the end, whatever's on the cart). It fills you right up.
  meal(client, i) {
    const f = this.flights.find(f => f.phase === 'flight' && f.seats.includes(client.id));
    if (!f || f.fed.has(client.id)) return;
    const t = (Date.now() - f.at) / 1000;
    if (t < MEAL[0] || t > MEAL[1] + 2) return;
    const meal = MEALS[i] || pickOne(MEALS);
    f.fed.add(client.id);
    this.room.feed(client, HUNGER_FULL);
    client.send({ t: 'air_fed', icon: meal[1] });
    this.room.onDirty();
  }

  update(dt) {
    if ((this.t -= dt) > 0) return;
    this.t = 0.25;
    const now = Date.now();
    for (const c of this.room.clients.values()) {
      // (Wandered off from the airport: they'll have to check in again.)
      const p = c.trip && this.terminal(c.region);
      if (p && Math.hypot(c.pos[0] - p.x, c.pos[2] - p.z) > 90) {
        c.trip = 0;
        this.tell(c);
      }
    }
    for (const f of [...this.flights]) {
      const riders = this.riders(f), secs = (now - f.at) / 1000;
      if (!riders.length) {
        this.flights.splice(this.flights.indexOf(f), 1);
        continue;
      }
      for (const { client, seat } of riders) client.pos = seatAt(f.slot, seat);
      if (f.phase === 'boarding') {
        const waiting = [...this.room.clients.values()].some(c => c.joined && c.trip && c.region === f.from);
        if (secs >= (waiting ? BOARDING : BOARD_ALONE)) {
          f.phase = 'flight';
          f.at = now;
          this.send(f);
          const first = riders.find(r => r.seat === ORDER.find(i => f.seats[i])); // (whoever got on first)
          for (const c of this.room.clients.values()) if (c.joined) c.send(this.sky(f, first.client.name));
        }
        continue;
      }
      if (secs >= MEAL[1]) for (const { client } of riders) if (!f.fed.has(client.id)) this.meal(client, -1);
      if (secs >= FLIGHT) this.land(f, riders);
    }
  }

  land(f, riders) {
    this.flights.splice(this.flights.indexOf(f), 1);
    const [x, y, z, yaw] = this.terminal(f.to).arrive;
    riders.forEach(({ client }, i) => {
      client.region = f.to;
      client.landed = true;
      // (Side by side, if there's a few of you.)
      client.pos = [x + (i % 5) - Math.min(2, (riders.length - 1) / 2), y, z + Math.floor(i / 5)];
      client.rot = [yaw, 0];
      client.moved = true;
      client.send({ t: 'air_land', at: [...client.pos, yaw], side: f.to });
      if (f.to === 'isle' && this.room.wallet(client).passport?.stamps.isle === 0) this.room.npcs.headline(`${client.name} just flew to Paradise Island for the first time! 🏝️✈️`);
      this.room.npcs.flewWith(client);
      this.room.rememberSpot(client);
    });
    this.room.onDirty();
  }

  // They've come (back) into the game.
  joined(client) {
    client.startSide = sideOf(this.room.spots[nameKey(client.name)]?.[0] ?? 0);
    this.tell(client);
    for (const f of this.flights) if (f.phase === 'flight') client.send(this.sky(f));
  }
}

// Everybody who works at the two airports (npcs.js). `air`: which job.
const LOOK = { shirt: 'jacket', shirtColor: '#0d47a1', shirtColor2: '#ffd54f', pantsColor: '#102027', shoesColor: '#111111', pants: 'jeans' };
const TROPIC = { ...LOOK, shirtColor: '#00897b', shirtColor2: '#ff80ab' };
const JOBS = {
  checkin: ['Check-in 🎫', '🎫 Get your ticket here!'], passport: ['Passports 🛂', '🛂 Passport, please!'], security: ['Security 🎒', '🎒 Bags go on the belt!'], gate: ['Gate 🚪✈️', '✈️ Board the plane here!'], arrive: ['Arrivals 🛬', '🛬 Get your passport stamped here!'],
};
const CREW = {
  air: [['checkin', 'Amelia', { face: 'grin', hair: 'bob', skin: '#f1c9a5', hairColor: '#6d4c41' }], ['passport', 'Otis', { face: 'glasses', hair: 'short', hat: 'cap', skin: '#8d5524', hairColor: '#1b1209', hatColor: '#0d47a1' }], ['security', 'Bruno', { face: 'cool', hair: 'short', skin: '#e8b088', hairColor: '#3e2723', shirtColor: '#37474f' }], ['gate', 'Skylar', { face: 'smile', hair: 'ponytail', skin: '#c68642', hairColor: '#1b1209' }], ['arrive', 'Winnie', { face: 'smile', hair: 'curly', skin: '#5c3a21', hairColor: '#1b1209' }]],
  isle: [['checkin', 'Leilani', { face: 'grin', hair: 'long', skin: '#c68642', hairColor: '#1b1209' }], ['passport', 'Koa', { face: 'glasses', hair: 'short', skin: '#b07548', hairColor: '#1b1209' }], ['security', 'Tama', { face: 'cool', hair: 'afro', skin: '#8d5524', hairColor: '#1b1209' }], ['gate', 'Marina', { face: 'smile', hair: 'buns', skin: '#f5c9a0', hairColor: '#c23b22' }], ['arrive', 'Kai Lani', { face: 'grin', hair: 'braids', skin: '#c68642', hairColor: '#3e2723' }]],
};
export const AIR_STAFF = Object.entries(CREW).flatMap(([side, list], s) => list.map(([job, name, look], i) => ({
  id: -201 - s * 10 - i, place: `${side}_${job}`, name, title: `${name} · ${JOBS[job][0]}`, roam: 0, air: job,
  look: { ...(s ? TROPIC : LOOK), ...look }, hello: () => [JOBS[job][1]], tips: [JOBS[job][1]],
})));
