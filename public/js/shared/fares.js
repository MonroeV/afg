// Passenger jobs (since v0.95): ways to earn coins with a vehicle.
//  - 🤒 Someone's poorly (lying on the ground somewhere around town): fly them to the hospital in
//    a helicopter (or drive them in an ambulance). Land (or stop) right beside them and they climb
//    in; land (or stop) by the hospital and they're off to get better, and you get the coins.
//  - 🙋 Someone wants a lift (waving, by one of the town's places): stop beside them in anything
//    with room for a passenger (not a plane, a board or a go-kart), and take them where they're
//    going.
// The further it is, the more it pays. One passenger per vehicle at a time, but up to 10 in the
// Chinook or a bus (since v1.62: 🤒 and 🙋 together, let off in any order).
//  Whoever's driving
// when they get there is paid (so a friend can take over). The passengers are bodyguard-style
// NPCs that come and go (npcs.js, with def.fare); the riders' screens show where they are, and
// where to go: see passengers.js.
import { VEHICLES, seatCount } from './vehicles.js';
import { NPC_ACT, NPC_POSE } from './npcs.js';
import { WORLD, ISLE_SIDE } from './blocks.js';
import { MAP_PLACES } from './mapplaces.js';

export const FARE_KINDS = { sick: { icon: '🤒', most: 2 }, taxi: { icon: '🙋', most: 3 } };
const BIG = new Set(['chinook', 'bus', 'citybus']), BIG_LOAD = 10;
const BIG_MOST = 6; // how many of each are waiting while somebody's out in one of those (and they come quicker)
const BIG_SPAWN = 5, BIG_RIDE = 45 * 60 * 1000;
export const mostFares = vkind => (BIG.has(vkind) ? BIG_LOAD : 1);
const SECOND = 1000;
const WAIT = 8 * 60 * SECOND; // nobody came: they go home (and someone else needs a ride)
const RIDE_MAX = 12 * 60 * SECOND; // (taken for a ride and never brought: they hop out and walk)
const PICKUP = 7, BIG_PICKUP = 11; // how close (blocks) a stopped vehicle has to be to pick someone up (a long one: from its middle)
const NO_TAXI = new Set(['plane', 'cub', 'jet', 'nighthawk', 'kart', 'bumper', 'skateboard', 'bmx', 'borer']);
// Where they wait, and want to go: the places on the map (not the hospital: that's for 🤒).
const NAMES = ['Pat', 'Sam', 'Robin', 'Alex', 'Jamie', 'Casey', 'Morgan', 'Riley', 'Quinn', 'Charlie', 'Frankie', 'Jordan'];
const SHIRTS = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00acc1', '#fdd835'];
const SKINS = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#6b4226'];
const pickOne = list => list[Math.floor(Math.random() * list.length)];

export const farePay = (kind, d) => (kind === 'sick' ? Math.min(16, 6 + Math.round(d / 60)) : Math.min(10, 3 + Math.round(d / 80)));
export const canCarry = (kind, vkind) => {
  const spec = VEHICLES[vkind];
  if (!spec) return false;
  if (kind === 'sick') return vkind === 'ambulance' || vkind === 'bus' || vkind === 'citybus' || (spec.flying && !spec.plane);
  return !NO_TAXI.has(vkind) && seatCount(spec) >= 2;
};

export class Fares {
  constructor(room) {
    this.room = room;
    this.list = []; // { id, kind, npc, at: [x, y, z], to: key, toName, dest: [x, z], pay, since, car }
    this.nextId = 1;
    this.spawnT = 20;
    this.sig = '';
    this.thanks = []; // (just hopped out: [who, what they say])
  }

  // The places on the map (for where they wait, and where they're going).
  places() {
    return Object.entries(this.room.places || {}).filter(([k, p]) => MAP_PLACES[k] && k !== 'hospital' && p && p.x < ISLE_SIDE && Number.isFinite(p.x) && Number.isFinite(p.z));
  }

  // Somewhere outdoors near a place: open sky above (so a helicopter can land beside them).
  spotNear(p) {
    const npcs = this.room.npcs;
    for (let tries = 0; tries < 60; tries++) {
      const a = Math.random() * Math.PI * 2, r = 10 + Math.random() * 30;
      const x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
      if (x < WORLD.min + 4 || x > WORLD.max - 4 || z < WORLD.min + 4 || z > WORLD.max - 4) continue;
      if (!npcs.standable(x, 0, z)) continue;
      // (Out on the grass, with nothing above or right around: room to land.)
      let open = true;
      for (let dx = -2; dx <= 2 && open; dx++) for (let dz = -2; dz <= 2 && open; dz++) for (let y = 0; y < 14 && open; y++) if (this.room.get(x + dx, y, z + dz)) open = false;
      if (open) return [x + 0.5, 0, z + 0.5];
    }
    return null;
  }

  // Someone new needs a ride.
  spawn(kind) {
    const places = this.places(), hosp = this.room.places?.hospital;
    if (!places.length || (kind === 'sick' && !hosp)) return;
    const [, from] = pickOne(places);
    const at = this.spotNear(from);
    if (!at) return;
    let to, dest, toName;
    if (kind === 'sick') {
      [to, dest, toName] = ['hospital', [hosp.x, hosp.z], '🏥'];
    } else {
      const far = places.filter(([, p]) => Math.hypot(p.x - at[0], p.z - at[2]) > 120);
      if (!far.length) return;
      const [k, p] = pickOne(far);
      [to, dest, toName] = [k, [p.x, p.z], k];
    }
    const d = Math.hypot(dest[0] - at[0], dest[1] - at[2]);
    const id = this.nextId++, name = pickOne(NAMES);
    const def = {
      id: -1000 - id, name, title: `${name} ${FARE_KINDS[kind].icon}`, roam: 0, fare: kind,
      look: { face: kind === 'sick' ? 'sleepy' : 'smile', hair: pickOne(['short', 'long', 'buns', 'curly', 'ponytail']), hat: kind === 'sick' ? 'beanie' : pickOne(['none', 'cap', 'none']), shirt: pickOne(['tshirt', 'striped', 'hoodie']), pants: 'jeans', skin: pickOne(SKINS), hairColor: '#3b2a1a', shirtColor: pickOne(SHIRTS), pantsColor: '#2d3e63', shoesColor: '#222222' },
      hello: () => (kind === 'sick' ? ['Ohh… I don\'t feel well… 🤒🚁🏥'] : ['🙋 Taxi! Can you give me a ride? 🚗']), tips: [],
    };
    const npc = this.room.npcs.addVisitor(def, at);
    if (!npc) return;
    if (kind === 'sick') npc.pose = NPC_POSE.lie;
    this.list.push({ id, kind, npc, at, to, toName, dest, pay: farePay(kind, d), since: Date.now(), car: null });
    this.room.log(`Someone needs a ride (${kind}) near ${at[0] | 0},${at[2] | 0}`);
  }

  // The waiting passenger, every tick (from npcs.js): lying poorly, or waving at anyone near.
  npcTick(n, players) {
    if (n.ride) {
      // (In a vehicle: sitting in a seat, going where it goes.)
      const v = this.room.vehicles.get(n.ride);
      if (v) n.pos = [v.x, v.y, v.z];
      n.pose = NPC_POSE.sit;
      return;
    }
    if (n.def.fare === 'sick') {
      n.pose = NPC_POSE.lie;
      return;
    }
    const now = Date.now();
    if (n.actionT > 0) return;
    const c = players.find(p => Math.hypot(p.pos[0] - n.pos[0], p.pos[2] - n.pos[2]) < 30);
    const v = [...this.room.vehicles.values()].find(v => v.driver && !v.npc && Math.hypot(v.x - n.pos[0], v.z - n.pos[2]) < 30);
    const who = v ? [v.x, v.z] : c ? [c.pos[0], c.pos[2]] : null;
    if (!who || now - (n.wavedAt || 0) < 4 * SECOND) return;
    n.wavedAt = now;
    this.room.npcs.face(n, who[0], who[1]);
    this.room.npcs.act(n, NPC_ACT.wave, 2);
  }

  // Every second.
  update() {
    const room = this.room, now = Date.now();
    const anyone = [...room.clients.values()].some(c => c.joined);
    for (const f of [...this.list]) {
      if (!f.car && now - f.since > WAIT) this.end(f);
      else if (f.car) this.riding(f, now);
      else this.waiting(f);
    }
    if (this.thanks.length) {
      this.room.npcs.tellAll();
      for (const [n, text] of this.thanks.splice(0).slice(0, 3)) this.room.npcs.say(n, text, true); // (not ten at once)
    }
    // New ones now and then (while anybody's playing).
    const big = [...room.vehicles.values()].some(v => BIG.has(v.kind) && room.clients.has(v.driver) && !room.bus.onRoute(v));
    if (big) this.spawnT = Math.min(this.spawnT, BIG_SPAWN);
    if (anyone && (this.spawnT -= 1) <= 0) {
      this.spawnT = 45 + Math.random() * 45;
      const n = kind => this.list.filter(f => f.kind === kind && !f.car).length;
      for (const kind of Object.keys(FARE_KINDS).sort((a, b) => n(a) - n(b))) {
        if (n(kind) < (big ? BIG_MOST : FARE_KINDS[kind].most)) {
          this.spawn(kind);
          break;
        }
      }
    }
    this.send();
  }

  // Stopped beside someone waiting, in the right kind of vehicle? In they get.
  waiting(f) {
    const [x, , z] = f.npc.pos;
    for (const v of this.room.vehicles.values()) {
      if (!v.driver || v.npc || Math.abs(v.speed || 0) > 1.5) continue;
      if (Math.hypot(v.x - x, v.z - z) > (BIG.has(v.kind) ? BIG_PICKUP : PICKUP) || Math.abs(v.y - f.npc.pos[1]) > 4) continue;
      if (this.aboard(v.id).length >= mostFares(v.kind) || this.room.bus.onRoute(v)) continue; // (full, or driving a bus route)
      if (!canCarry(f.kind, v.kind)) {
        // (The wrong kind of vehicle: say what they need, now and then.)
        if (Date.now() - (v.fareHintAt || 0) > 20 * SECOND) {
          v.fareHintAt = Date.now();
          this.room.clients.get(v.driver)?.send({ t: 'fare_need', kind: f.kind });
        }
        continue;
      }
      if ((v.passengers?.length || 0) + this.room.npcs.ridersIn(v.id) + 1 >= seatCount(VEHICLES[v.kind])) continue;
      f.car = v.id;
      f.since = Date.now();
      f.npc.ride = v.id; // (they sit in a seat, for everyone to see: npcs.js states)
      this.tell(f, this.room.clients.get(v.driver));
      return;
    }
  }

  // On the way: there yet (stopped by the place)? Or the vehicle's gone?
  riding(f, now) {
    const v = this.room.vehicles.get(f.car);
    if (!v || now - f.since > (BIG.has(v.kind) ? BIG_RIDE : RIDE_MAX) || !(v.hp > 0)) {
      for (const c of this.room.clients.values()) if (c.joined) c.send({ t: 'fare_gone', id: f.id });
      return this.end(f);
    }
    const [dx, dz] = f.dest, hosp = f.kind === 'sick' && this.room.places?.hospital?.rect;
    const there = hosp
      ? v.x > hosp[0] - 12 && v.x < hosp[2] + 13 && v.z > hosp[1] - 12 && v.z < hosp[3] + 13
      : Math.hypot(v.x - dx, v.z - dz) < 28;
    if (!there || Math.abs(v.speed || 0) > 1.5 || !v.driver) return;
    const VEH = VEHICLES[v.kind];
    if (VEH.flying && v.y > 30) return; // (a helicopter has to come down to land)
    const driver = this.room.clients.get(v.driver);
    if (driver) {
      const w = this.room.wallet(driver);
      w.coins += f.pay;
      this.room.sendWallet(driver);
      if (f.kind === 'sick') this.room.progress(driver, 'medic', 'rescue', 1, true);
      driver.send({ t: 'fare_done', id: f.id, kind: f.kind, coins: f.pay, name: f.npc.def.name });
      this.room.log(`${driver.name} brought a passenger (${f.kind}) +${f.pay} coins`);
      if (f.kind === 'sick' && Math.random() < 0.3) this.room.npcs.headline(`${driver.name} flew a poorly friend to the hospital! What a hero! 🚁🏥`);
    }
    this.room.broadcast({ t: 'fx', kind: 'sparkle', x: v.x, y: v.y + 2, z: v.z });
    this.room.npcs.removeVisitor(f.npc);
    // (They hop out, say thanks, and off they go: a little while later they're gone.)
    // (Lots of them: in a row along each side.)
    const k = this.thanks.length, y = Math.max(0, Math.round(v.y)), side = VEHICLES[v.kind].width / 2 + 2, along = ((k >> 1) % 6) * 1.2 - 2.4, sin = Math.sin(v.h), cos = Math.cos(v.h);
    const spot = s => this.room.npcs.findStand(v.x + cos * side * s + sin * along, y, v.z - sin * side * s + cos * along, null);
    const out = spot(k % 2 ? -1 : 1) || spot(k % 2 ? 1 : -1);
    if (out) {
      const n = this.room.npcs.addVisitor({ ...f.npc.def, id: -5000 - f.id, fare: null, title: f.npc.def.name, hello: () => ['Thank you!! 💖'], look: { ...f.npc.def.look, face: 'grin' } }, out, 25, true);
      if (n) {
        this.room.npcs.act(n, NPC_ACT.wave, 3);
        this.thanks.push([n, f.kind === 'sick' ? 'Thank you! I feel better already! 💖' : 'Thanks for the ride! 💖']);
      }
    }
    this.list = this.list.filter(g => g !== f);
  }

  // Who's in this vehicle.
  aboard(id) {
    return this.list.filter(f => f.car === id);
  }

  // Tells a driver about someone aboard, and where they're going (all: everybody who's in there,
  // when they get in at the wheel).
  tell(f, driver, quiet = false) {
    driver?.send({ t: 'fare_on', id: f.id, kind: f.kind, to: f.toName, dest: f.dest, pay: f.pay, n: this.aboard(f.car).length, most: mostFares(this.room.vehicles.get(f.car)?.kind), car: f.car, quiet });
  }
  tellDriver(v, driver) {
    for (const f of this.aboard(v.id)) this.tell(f, driver, true);
  }

  end(f) {
    this.room.npcs.removeVisitor(f.npc);
    this.list = this.list.filter(g => g !== f);
  }

  // Everyone hears who's waiting where (when it changes): the markers and the map.
  info() {
    return this.list.filter(f => !f.car).map(f => [f.id, f.kind, Math.round(f.npc.pos[0] * 10) / 10, f.npc.pos[1], Math.round(f.npc.pos[2] * 10) / 10]);
  }

  send(to = null) {
    const list = this.info(), sig = JSON.stringify(list);
    if (to) return to.send({ t: 'fares', list });
    if (sig === this.sig) return;
    this.sig = sig;
    this.room.broadcast({ t: 'fares', list });
  }
}
