// The Chinook's hold (since v1.38): vehicles carried inside it, its rack of gas cans, and your
// whole family along for the ride (npcs.js moves them). A vehicle in the hold has `aboard` (which
// Chinook's carrying it) and `az` (where it stands, along the hold): it goes wherever that goes.
import { VEHICLES, densePoints, findVehicleSpot, toWorld, vehicleBlocked } from './vehicles.js';
import { GAS_CAN_PRICE, GAS_PUMP, PUMP_REACH } from './fuel.js';
import { blockId, itemOf } from './blocks.js';
import { nameKey } from './claims.js';

// The hold: its floor, and how far it goes (front and back; the front of the Chinook is -z).
export const HOLD = { y: 0.67, z0: -3.4, z1: 4.9, width: 2.5, height: 2.35, length: 5.5 };
const GAP = 0.1;

// Does this kind of vehicle go in? (Nothing that flies or floats, or that's too big for the ramp.)
export const fitsHold = kind => {
  const s = VEHICLES[kind];
  return !!s && !s.flying && !s.boat && !s.borer && s.width <= HOLD.width && s.height <= HOLD.height && s.length <= HOLD.length;
};

// Where the next one would stand, with `cargo` ([{ kind, az }]) in there already: as far forward
// as there's room. null: full.
export function holdSpot(cargo, kind) {
  const half = VEHICLES[kind].length / 2;
  const ends = c => VEHICLES[c.kind].length / 2;
  for (const start of [HOLD.z0, ...cargo.map(c => c.az + ends(c) + GAP)].sort((a, b) => a - b)) {
    const z = start + half;
    if (z + half <= HOLD.z1 + 1e-6 && cargo.every(c => Math.abs(c.az - z) >= half + ends(c) + GAP / 2)) return Math.round(z * 1000) / 1000;
  }
  return null;
}

export class Cargo {
  constructor(room) {
    this.room = room;
  }

  carriedBy(v) {
    return [...this.room.vehicles.values()].filter(o => o.aboard === v.id);
  }

  tell(v) {
    this.room.broadcast({ t: 'car_driver', ...this.room.publicCar(v) });
    this.room.onDirty();
  }

  // Standing still on the ground (so the ramp's down).
  landed(v) {
    return Math.abs(v.speed || 0) < 1.5 && !this.room.airborne(v);
  }

  // Loaded a saved world: back in the hold go the ones that were in it (saved by the Chinook's home).
  restore(saved) {
    const byHome = new Map([...this.room.vehicles.values()].map(v => [v.home, v]));
    for (const s of saved || []) {
      const v = s.aboard && byHome.get(s.home), c = byHome.get(s.aboard);
      if (!v || !c || v === c || !VEHICLES[c.kind].cans || !fitsHold(v.kind)) continue;
      const az = holdSpot(this.carriedBy(c), v.kind);
      if (az !== null) Object.assign(v, { aboard: c.id, az });
    }
    this.carry();
  }

  // Every tick: they're wherever the Chinook is.
  carry() {
    for (const v of this.room.vehicles.values()) {
      if (!v.aboard) continue;
      const c = this.room.vehicles.get(v.aboard);
      if (!c) {
        v.aboard = 0;
        continue;
      }
      [v.x, v.y, v.z] = toWorld([0, HOLD.y, v.az], c.x, c.y, c.z, c.h);
      v.h = c.h;
      v.idleAt = Date.now(); // (not left lying about: the town doesn't tidy it away)
    }
  }

  // Driven up the ramp: in it goes, and everyone in it gets out and stands in the cabin.
  load(client, carrierId) {
    const room = this.room, v = room.vehicles.get(client.car), c = room.vehicles.get(carrierId);
    if (!v || !c || v === c || v.driver !== client.id || !VEHICLES[c.kind].cans || c.falling) return;
    if (!fitsHold(v.kind)) return client.send({ t: 'hold', no: 'big' });
    if (!this.landed(c) || Math.hypot(v.x - c.x, v.z - c.z) > (VEHICLES[c.kind].length + VEHICLES[v.kind].length) / 2 + 4 || Math.abs(v.y - c.y) > 3) return;
    const az = holdSpot(this.carriedBy(c), v.kind);
    if (az === null) return client.send({ t: 'hold', no: 'full' });
    const people = [v.driver, ...v.passengers].map(id => room.clients.get(id)).filter(Boolean);
    Object.assign(v, { driver: 0, passengers: [], aboard: c.id, az, speed: 0, steer: 0, siren: 0, flags: 0 });
    for (const p of people) {
      p.car = 0;
      p.inside = c.id;
      p.send({ t: 'hold', into: c.id });
    }
    this.carry();
    this.tell(v);
  }

  // Out down the ramp (from anyone aboard or close by). drive: with them at the wheel, if they may.
  unload(client, id, drive) {
    const room = this.room, v = room.vehicles.get(id), c = v?.aboard && room.vehicles.get(v.aboard);
    if (!c || !(client.inside === c.id || room.nearVehicle(client, c))) return;
    if (!this.landed(c)) return client.send({ t: 'hold', no: 'air' });
    if (!this.putOut(v, c)) return client.send({ t: 'hold', no: 'blocked' });
    if (drive && !client.car && (!v.key || v.key === nameKey(client.name))) {
      v.driver = client.id;
      client.car = v.id;
      client.inside = 0;
    }
    this.tell(v);
  }

  // Sets one down behind the ramp facing away from it (or as near as there's room). False: nowhere.
  putOut(v, c) {
    const room = this.room, spec = VEHICLES[v.kind], h = c.h + Math.PI, points = densePoints(spec);
    const behind = VEHICLES[c.kind].length / 2 + spec.length / 2 + 0.7;
    const others = [...room.vehicles.values()].filter(o => o !== v && o !== c && !o.aboard);
    let spot = null;
    for (const [side, back] of [[0, 0], [0, 1.5], [0, 3], [3, 1], [-3, 1], [0, 5], [5, 1], [-5, 1]]) {
      const [x, , z] = toWorld([side, 0, behind + back], c.x, c.y, c.z, c.h);
      for (let y = Math.ceil(c.y - 0.05) + 1; y >= 0 && !spot; y--) {
        if (vehicleBlocked(room.isSolid, spec, x, y, z, h, points)) break;
        if (y > 0 && !room.isSolid(Math.floor(x), y - 1, Math.floor(z))) continue;
        if (others.every(o => Math.hypot(o.x - x, o.z - z) > (VEHICLES[o.kind].length + spec.length) / 2 || Math.abs(o.y - y) > 3)) spot = { x, y, z, h };
      }
      if (spot) break;
    }
    spot ??= findVehicleSpot(room.isSolid, spec, { x: c.x, y: Math.max(0, Math.ceil(c.y - 0.05)), z: c.z, h }, [...others, c], room.isWater);
    if (!spot) return false;
    this.setDown(v, spot);
    return true;
  }

  setDown(v, spot) {
    Object.assign(v, spot, { aboard: 0, az: 0, idleAt: Date.now() });
    const home = this.room.homes.get(v.home);
    if (home?.key) Object.assign(home, { x: v.x, y: v.y, z: v.z, h: v.h }); // (someone's own: it lives where it's left)
  }

  // The Chinook blew up: what it was carrying is put down safely underneath.
  spill(c) {
    for (const v of this.carriedBy(c)) {
      let y = Math.max(0, Math.ceil(c.y - 0.05));
      while (y > 0 && !this.room.isSolid(Math.floor(c.x), y - 1, Math.floor(c.z))) y--;
      const at = { x: c.x, y, z: c.z, h: c.h };
      this.setDown(v, findVehicleSpot(this.room.isSolid, VEHICLES[v.kind], at, [...this.room.vehicles.values()].filter(o => o !== v && !o.aboard), this.room.isWater) || at);
      this.tell(v);
    }
  }

  // ---------- The gas can rack ----------

  setCans(v, cans, more = {}) {
    v.cans = cans;
    this.room.broadcast({ t: 'car_cans', id: v.id, cans, ...more });
    this.room.onDirty();
  }

  // Take a can off the rack to carry somewhere, or put the one you're carrying on it.
  rack(client, id) {
    const room = this.room, v = room.vehicles.get(id), max = VEHICLES[v?.kind]?.cans;
    if (!max || !(client.inside === v.id || room.nearVehicle(client, v))) return;
    const w = room.wallet(client);
    if (w.can ? v.cans >= max : v.cans <= 0) return client.send({ t: 'hold', no: w.can ? 'cans' : 'nocans' });
    const take = !w.can;
    w.can = take ? 1 : 0;
    this.setCans(v, v.cans + (take ? -1 : 1));
    room.sendWallet(client);
  }

  // At a gas pump: as many cans for the rack as there's room for (and coins).
  fillRack(client, id, [x, y, z], half) {
    const room = this.room, v = room.vehicles.get(id), max = VEHICLES[v?.kind]?.cans;
    if (!max || blockId(itemOf(room.get(x, y, z))) !== GAS_PUMP || Math.hypot(v.x - x - 0.5, v.z - z - 0.5) > PUMP_REACH + 5) return;
    if (v.key && v.key !== nameKey(client.name)) return;
    const w = room.wallet(client), price = half ? Math.ceil(GAS_CAN_PRICE / 2) : GAS_CAN_PRICE;
    const n = Math.min(max - v.cans, Math.floor(w.coins / price));
    if (n <= 0) return;
    w.coins -= n * price;
    this.setCans(v, v.cans + n, { by: client.id });
    room.sendWallet(client);
  }
}
