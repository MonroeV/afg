// 🏙️ The city builders (since v1.49): on Paradise Island (isle.js) they never stop. Four crews of
// three put up roads, houses, castles, rockets, parks and water parks on every lot that's nobody's,
// three or four blocks at a time (the builders you hire do one: builders.js). Once a building's
// stood for a while and they need the room, they take it down again and put up something else.
//
// Land somebody's claimed is theirs: the city builders never touch a block of it, and build
// smaller things on what's left of that lot. Somewhere a player's just put something down (and
// not claimed yet) is left alone for HANDS_OFF too, so there's time to claim it.
//
// They only work while somebody's on the island, or on their way there. What they change is sent
// to the players there straight away, and to everyone else in one go now and then (or as they
// board): all those little changes would only be work for their computers.
import { ISLE_SIDE, WORLD, blockId, blockKey, blockMeta, blocksVehicles, carryPaint, floorOf, itemOf, shapeOf, isCrop, isFlower, BLOCKS } from './blocks.js';
import { claimAt } from './claims.js';
import { MATERIALS, GLOWS, PLANS, drawPlan, goesLast, planCells } from './buildplans.js';
import { BLUEPRINTS, toyCells } from './toys.js';
import { NPC_ACT, NPC_POSE } from './npcs.js';
import { COLS, LOT, ROWS, lotAt, lotRect, roadAt } from './isle.js';

export const CREWS = 4, CREW_SIZE = 3;
export const SWING = 0.5; // seconds between each builder's goes
const FLY = 22; // blocks a second
const SEND = 0.25, SEND_AWAY = 45; // seconds between telling the island's players, and everyone else
const STAND = 300; // seconds of building time a building stands, at least
export const BUDGET = 45000; // blocks standing, all together (more: something comes down first)
export const HANDS_OFF = 10 * 60 * 1000;
const TRIES = 3; // goes at a spot with somebody in it, then it's left out
const FIRST_ID = -30001;
const NAMES = ['Zip', 'Dash', 'Turbo', 'Bolt', 'Flash', 'Rocket', 'Comet', 'Jet', 'Speedy', 'Whiz', 'Sonic', 'Blaze'];
const SKINS = ['#e8b088', '#8d5524', '#c68642', '#f1c9a5', '#5c3a21'], HAIRS = ['short', 'ponytail', 'curly', 'spiky'];
const SHIRTS = ['#e91e63', '#00bcd4', '#7cb342', '#ff9800'];
const YELLS = ['Faster! 🏗️', 'More bricks! 🧱', 'Turbo time! ⚡', 'What a city! 🏙️', 'La la la! 🎶'];

// What goes up on a whole lot: [plan, size], and the little ones for what's left of a lot that's
// partly somebody's land.
const BIG = [['house', 1], ['villa', 1], ['villa', 2], ['castle', 0], ['castle', 1], ['skyscraper', 0], ['skyscraper', 1], ['treehouse', 1], ['cat', 1], ['mushroom', 1], ['mushroom', 2], ['candy', 1], ['candy', 2],
  ['haunted', 1], ['dojo', 1], ['wizard', 1], ['wizard', 2], ['dragon', 1], ['island', 1], ['rocket', 1], ['rocket', 2], ['mech', 1], ['volcano', 0], ['ufo', 1], ['waterpark', 1], ['mansion', 0]];
const SMALL = ['house', 'villa', 'castle', 'treehouse', 'cat', 'mushroom', 'candy', 'haunted', 'dojo', 'wizard', 'dragon', 'island', 'rocket', 'mech', 'ufo', 'waterpark'];
const SIGHTS = ['wheel', 'windmill', 'lighthouse', 'palace', 'pagoda', 'pirate'];
const pickOne = list => list[Math.floor(Math.random() * list.length)];
const HALF = LOT / 2;

// Is what's there what they want there? (A door that's open, or a lamp that's off, is.)
function same(v, want) {
  if (v === want) return true;
  if (!v || blockId(itemOf(v)) !== blockId(itemOf(want)) || floorOf(v) !== floorOf(want)) return false;
  const def = BLOCKS[blockId(itemOf(want))];
  if (shapeOf(itemOf(want)) === 'door') return (blockMeta(itemOf(v)) & ~4) === (blockMeta(itemOf(want)) & ~4);
  return !!def.light;
}

const area = cells => {
  const r = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, , z] of cells) {
    r[0] = Math.min(r[0], x);
    r[1] = Math.min(r[1], z);
    r[2] = Math.max(r[2], x);
    r[3] = Math.max(r[3], z);
  }
  return r;
};

// Cells drawn anywhere, moved to the middle of a spot (or null: too big for it).
function fit(cells, [x0, z0, x1, z1]) {
  const [a0, b0, a1, b1] = area(cells), w = x1 - x0 + 1, d = z1 - z0 + 1;
  if (a1 - a0 + 1 > w || b1 - b0 + 1 > d) return null;
  const dx = x0 + ((w - (a1 - a0 + 1)) >> 1) - a0, dz = z0 + ((d - (b1 - b0 + 1)) >> 1) - b0;
  return cells.map(([x, y, z, ...rest]) => [x + dx, y, z + dz, ...rest]);
}

// ---------- Parks and squares ----------

const GRASSY = { walk: 24, flowers: 27, log: 7, leaves: 8, chair: 60, fountain: 120, picnic: 102, umbrella: 98, stand: 135, statue: 81, birdbath: 119, gnome: 118, sunflower: 116, roses: 117, lantern: 45, water: 36, sand: 10, ball: 122, party: 49, rainbow: 28, slide: 146 };
function park([x0, z0, x1, z1], kind) {
  const B = GRASSY, out = [], used = new Set(), cx = (x0 + x1) >> 1, cz = (z0 + z1) >> 1;
  const put = (x, y, z, b) => {
    const k = `${x},${y},${z}`;
    if (x < x0 || x > x1 || z < z0 || z > z1 || used.has(k)) return;
    used.add(k);
    out.push([x, y, z, b]);
  };
  const tree = (x, z) => {
    const h = 3 + Math.floor(Math.random() * 3);
    for (let y = 0; y < h; y++) put(x, y, z, B.log);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = h - 1; dy <= h + 1; dy++) if (Math.abs(dx) + Math.abs(dz) + Math.max(0, dy - h) * 2 <= 3) put(x + dx, dy, z + dz, B.leaves);
  };
  const open = (x, z) => !used.has(`${x},0,${z}`);
  if (kind === 'beach') {
    // A big pool with sand round it, umbrellas and beach balls.
    for (let x = x0 + 1; x < x1; x++) for (let z = z0 + 1; z < z1; z++) {
      const r = Math.hypot((x - cx) / (x1 - x0), (z - cz) / (z1 - z0));
      if (r < 0.32) put(x, 0, z, B.water);
    }
    for (let n = 0; n < 14; n++) {
      const a = (n / 14) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * (x1 - x0) * 0.42), z = Math.round(cz + Math.sin(a) * (z1 - z0) * 0.42);
      if (open(x, z)) put(x, 0, z, n % 3 === 0 ? B.ball : n % 3 === 1 ? B.umbrella : B.chair);
    }
  } else if (kind === 'plaza') {
    // A paved square: a statue, market stands and party lights.
    const inner = (x, z) => x > x0 + 1 && x < x1 - 1 && z > z0 + 1 && z < z1 - 1;
    put(cx, 0, cz, B.rainbow);
    put(cx, 1, cz, B.statue);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = cx + sx * Math.floor((x1 - x0) / 4), z = cz + sz * Math.floor((z1 - z0) / 4);
      put(x, 0, z, B.stand);
      put(x + 3, 0, z, B.umbrella);
      put(x, 0, z + 3, B.picnic);
      put(x + 3, 0, z + 3, B.lantern);
    }
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (inner(x, z) && open(x, z)) put(x, 0, z, B.walk);
  } else if (kind === 'maze') {
    // A hedge maze (every way in it leads to the middle, in the end).
    const n = Math.floor((x1 - x0) / 4), seen = new Set(['0,0']), stack = [[0, 0]], gone = new Set();
    while (stack.length) {
      const [a, b] = stack[stack.length - 1];
      const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([i, j]) => a + i >= 0 && b + j >= 0 && a + i < n && b + j < n && !seen.has(`${a + i},${b + j}`));
      if (!ways.length) {
        stack.pop();
        continue;
      }
      const [i, j] = pickOne(ways);
      seen.add(`${a + i},${b + j}`);
      for (let k = 0; k <= 4; k++) for (let w = -1; w <= 1; w++) gone.add(`${a * 4 + 2 + i * k + (j ? w : 0)},${b * 4 + 2 + j * k + (i ? w : 0)}`);
      stack.push([a + i, b + j]);
    }
    for (let a = 0; a <= n * 4; a++) for (let b = 0; b <= n * 4; b++) {
      const wall = a % 4 === 0 || b % 4 === 0, way = (a === 0 && b >= 1 && b <= 3) || (a === n * 4 && b >= n * 4 - 3 && b < n * 4);
      if (wall && !gone.has(`${a},${b}`) && !way) for (let y = 0; y < 2; y++) put(x0 + a, y, z0 + b, B.leaves);
    }
  } else {
    // A park: paths crossing at a fountain, trees, flowers, picnic tables.
    put(cx, 0, cz, B.fountain);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const r = Math.max(Math.abs(x - cx), Math.abs(z - cz));
      if ((Math.abs(x - cx) <= 1 || Math.abs(z - cz) <= 1 || r <= 4) && open(x, z)) put(x, 0, z, B.walk);
    }
    for (let n = 0; n < (x1 - x0) * 1.3; n++) {
      const x = x0 + 2 + Math.floor(Math.random() * (x1 - x0 - 3)), z = z0 + 2 + Math.floor(Math.random() * (z1 - z0 - 3));
      if (Math.abs(x - cx) < 4 || Math.abs(z - cz) < 4 || !open(x, z)) continue;
      if (n % 5 === 0) tree(x, z);
      else put(x, 0, z, pickOne([B.flowers, B.flowers, B.sunflower, B.roses, B.picnic, B.gnome, B.birdbath, B.lantern]));
    }
  }
  return out;
}

export class City {
  constructor(room) {
    this.room = room;
    this.built = new Map(); // spot -> { at (the city's clock), n (blocks) }: what's standing. Spots: "7" (a whole lot), "7:2" (a quarter of one)
    this.clock = 0; // seconds of building time, ever
    this.hands = new Map(); // lot -> when a player last put something there
    this.crews = [];
    this.out = []; // changes to send
    this.sendT = 0;
    this.ids = 0;
    this.orders = []; // what people have asked for (at the City Builders' Office): { what, lot }
    this.turboT = 0; // seconds of building twice as fast left
    // (Nearest the airport first.)
    this.order = [...Array(COLS * ROWS).keys()].sort((a, b) => this.fromAirport(a) - this.fromAirport(b));
  }

  fromAirport(lot) {
    return (ROWS - Math.floor(lot / COLS)) * 1.3 + Math.abs((lot % COLS) - (COLS - 1) / 2);
  }

  save() {
    return { clock: Math.round(this.clock), built: [...this.built].map(([k, b]) => [k, Math.round(b.at), b.n]) };
  }

  load(data) {
    this.built.clear();
    this.hands.clear();
    this.crews = [];
    this.out = [];
    this.clock = Number.isFinite(data?.clock) ? data.clock : 0;
    for (const b of Array.isArray(data?.built) ? data.built : []) {
      if (Array.isArray(b) && /^\d+(:[0-3])?$/.test(b[0]) && parseInt(b[0], 10) < COLS * ROWS && Number.isFinite(b[1]) && Number.isFinite(b[2])) this.built.set(b[0], { at: b[1], n: b[2] });
    }
  }

  // Is there anybody to build for?
  get open() {
    if (!this.room.places?.isle_air) return false;
    for (const c of this.room.clients.values()) if (c.joined && (c.region === 'isle' || c.region === 'air')) return true;
    return false;
  }

  // A player put something down (or took something away) on the island.
  touched(x, z, b) {
    const lot = lotAt(x, z);
    if (b && lot >= 0 && !claimAt(this.room.claims, x, z)) this.hands.set(lot, Date.now());
  }

  handsOff(lot) {
    return Date.now() - (this.hands.get(lot) ?? -Infinity) < HANDS_OFF;
  }

  // ---------- What to do next ----------

  rectOf(spot) {
    const [lot, q] = spot.split(':').map(Number), [x0, z0, x1, z1] = lotRect(lot % COLS, Math.floor(lot / COLS));
    if (q === undefined) return [x0, z0, x1, z1];
    const x = x0 + (q % 2) * HALF, z = z0 + (q >> 1) * HALF;
    return [x, z, x + HALF - 1, z + HALF - 1];
  }

  claimed([x0, z0, x1, z1]) {
    return this.room.claims.some(c => c.x0 <= x1 && c.x1 >= x0 && c.z0 <= z1 && c.z1 >= z0);
  }

  // The bits of a lot they can build on: all of it, or the quarters that aren't anyone's land.
  spotsIn(lot) {
    if (!this.claimed(this.rectOf(String(lot)))) return [String(lot)];
    return [0, 1, 2, 3].map(q => `${lot}:${q}`).filter(s => !this.claimed(this.rectOf(s)));
  }

  nextJob() {
    const busy = new Set(this.crews.map(c => c.job && parseInt(c.job.spot, 10))), old = [];
    let total = 0;
    // (Land claimed, or given up, since something was built there: that's not on the list any more.)
    for (const [spot, b] of this.built) {
      if (!this.spotsIn(parseInt(spot, 10)).includes(spot)) this.built.delete(spot);
      else total += b.n;
    }
    const room = BUDGET - total;
    // Something someone's asked for comes first (whatever's there makes way).
    while (this.orders.length) {
      const { what, lot } = this.orders.shift(), spot = [lot, ...this.order].find(l => !busy.has(l) && !this.handsOff(l) && !this.claimed(this.rectOf(String(l))));
      if (spot === undefined) break;
      const cells = this.draw(what, this.rectOf(String(spot)));
      if (cells) return { ...this.job(String(spot), cells), asked: true };
    }
    for (const lot of this.order) {
      if (busy.has(lot) || this.handsOff(lot)) continue;
      for (const spot of this.spotsIn(lot)) {
        const b = this.built.get(spot);
        if (!b) return this.plan(spot, room);
        if (this.clock - b.at > STAND) old.push([b.at - Math.min(b.n, 6000) / 60, spot]); // (big old things first)
      }
    }
    if (!old.length) return null;
    old.sort((a, b) => a[0] - b[0]);
    const spot = old[0][1];
    return this.plan(spot, room + this.built.get(spot).n);
  }

  // What somebody asked for (see CITY_ORDERS in blocks.js), as big as fits a whole lot.
  draw(what, rect) {
    const turn = pickOne([0, 1, 2, 3]) * Math.PI / 2;
    if (what === 'maze') return park(rect, 'maze');
    if (what === 'wheel') return fit(toyCells(BLUEPRINTS.wheel[0], 0, 0, 0, turn), rect);
    const p = PLANS[what];
    if (!p) return null;
    for (const s of [2, 1, 0]) {
      const opts = { s, wall: p.wall, trim: p.trim, glow: pickOne(GLOWS) };
      if (p.floors) opts.floors = what === 'skyscraper' ? 14 : p.floors[1];
      if (drawPlan(what, opts).cells.length > 8000) continue;
      const cells = fit(planCells(what, opts, 0, 0, turn), rect);
      if (cells) return cells;
    }
    return null;
  }

  // Someone's paid for one: at the free lot nearest them, by the crew that's done the least of
  // what it's on. False: too many asked for already, or nowhere to put it.
  ask(what, [px, , pz]) {
    if (this.orders.length >= 3) return false;
    const busy = new Set([...this.crews.map(c => c.job && parseInt(c.job.spot, 10)), ...this.orders.map(o => o.lot)]);
    let lot = -1, best = Infinity;
    for (const l of this.order) {
      const r = this.rectOf(String(l)), d = Math.hypot((r[0] + r[2]) / 2 - px, (r[1] + r[3]) / 2 - pz);
      if (d < best && !busy.has(l) && !this.handsOff(l) && !this.claimed(r) && this.draw(what, r)) [lot, best] = [l, d];
    }
    if (lot < 0) return false;
    this.orders.push({ what, lot });
    const left = c => (!c.job ? -1 : c.job.asked ? Infinity : c.job.stage === 'build' ? 1 + c.job.y : 0), crew = this.crews.slice().sort((a, b) => left(a) - left(b))[0];
    if (crew && left(crew) < Infinity) this.drop(crew);
    return true;
  }

  // Something for this spot, of not much more than `room` blocks.
  plan(spot, room) {
    const rect = this.rectOf(spot), whole = !spot.includes(':'), roll = Math.random();
    let cells = null;
    if (room > 2500 && roll < 0.72) {
      for (let n = 0; n < 5 && !cells; n++) {
        const [id, s] = whole ? pickOne(BIG) : [pickOne(SMALL), 0], p = PLANS[id], f = p.floors;
        const opts = { s, wall: Math.random() < 0.5 ? p.wall : pickOne(MATERIALS), trim: Math.random() < 0.5 ? p.trim : pickOne(MATERIALS), glow: pickOne(GLOWS) };
        if (f) opts.floors = id === 'skyscraper' ? 6 + Math.floor(Math.random() * (s ? 4 : 14)) : f[0] + Math.floor(Math.random() * (f[1] - f[0] + 1));
        if (drawPlan(id, opts).cells.length > Math.min(8000, room)) continue;
        cells = fit(planCells(id, opts, 0, 0, pickOne([0, 1, 2, 3]) * Math.PI / 2), rect);
      }
    } else if (whole && room > 1500 && roll < 0.84) cells = fit(toyCells(BLUEPRINTS[pickOne(SIGHTS)][0], 0, 0, 0, pickOne([0, 1, 2, 3]) * Math.PI / 2), rect);
    cells ||= park(rect, pickOne(whole ? ['park', 'plaza', 'beach', 'maze'] : ['park', 'beach']));
    return this.job(spot, cells);
  }

  job(spot, cells) {
    const rect = this.rectOf(spot);
    cells = cells.filter(c => c[3] && c[1] >= 0 && c[1] <= WORLD.maxY);
    const levels = [];
    for (const c of cells) (levels[c[1]] ??= []).push(c);
    return { spot, rect, levels, n: cells.length, stage: 'road', y: 0, todo: [], tries: 0, skipped: false };
  }

  // ---------- Building ----------

  update(dt) {
    if (!this.open) {
      if (this.crews.length) this.goHome();
      return this.send(dt);
    }
    this.clock += dt;
    if (!this.crews.length) this.arrive();
    if (this.turboT > 0) {
      this.turboT -= dt;
      for (const crew of this.crews) this.work(crew, dt); // (⚡ and again)
    }
    for (const crew of this.crews) this.work(crew, dt);
    this.send(dt);
  }

  arrive() {
    const npcs = this.room.npcs, [ax, az] = [this.room.places.isle_air.x, this.room.places.isle_air.z - 14];
    for (let c = 0; c < CREWS; c++) {
      const crew = { job: null, waitT: c * 0.6, checkT: 0, people: [] };
      for (let i = 0; i < CREW_SIZE; i++) {
        const n = this.ids++ % 1000, name = NAMES[n % NAMES.length];
        const def = {
          id: FIRST_ID - n, name, title: `${name} 🏗️`, builder: true, roam: 0,
          look: { face: 'cool', hair: HAIRS[n % HAIRS.length], hat: 'cap', shirt: 'jacket', pants: 'jeans', skin: SKINS[n % SKINS.length], hairColor: '#3e2723', hatColor: '#ffffff', shirtColor: SHIRTS[c], shirtColor2: '#ffffff', pantsColor: '#263238', shoesColor: '#212121' },
          hello: () => ['Hi! Can\'t stop, building! 🏗️'], tips: ['We are building a whole city! 🏙️', 'Claim land here and we leave it alone! 🚩', 'So many bricks! 🧱'],
        };
        crew.people.push({ npc: npcs.addVisitor(def, [ax - 12 + c * 8 + i * 2, 0, az], 0, true), t: Math.random() * SWING, jobs: null });
      }
      this.crews.push(crew);
    }
    npcs.tellAll();
  }

  goHome() {
    // (Whatever they hadn't finished, they'll start again: it's not on the `built` list.)
    const npcs = this.room.npcs, gone = new Set(this.crews.flatMap(crew => crew.people.map(p => p.npc)));
    npcs.list = npcs.list.filter(n => !gone.has(n));
    npcs.tellAll();
    this.crews = [];
  }

  work(crew, dt) {
    if ((crew.waitT -= dt) > 0) return;
    if (!crew.job) {
      crew.job = this.nextJob();
      if (!crew.job) {
        crew.waitT = 5; // (everything's new: a rest)
        for (const { npc } of crew.people) npc.pose = 0;
        return;
      }
      this.built.delete(crew.job.spot);
    }
    const job = crew.job;
    // Somebody's claimed some of it, or is building here themselves: it's all theirs.
    if ((crew.checkT -= dt) <= 0) {
      crew.checkT = 0.5;
      if (this.claimed(job.rect) || this.handsOff(parseInt(job.spot, 10))) return this.drop(crew);
    }
    if (!job.todo.length && !job.todo.things?.length && !crew.people.some(p => p.jobs) && this.next(job)) return this.finish(crew);
    for (const p of crew.people) this.swing(job, p, dt);
  }

  drop(crew) {
    crew.job = null;
    crew.waitT = 1;
    for (const p of crew.people) p.jobs = null;
  }

  // What's next to do: the roads round it, then everything down, then the building up, a level at
  // a time. True: all done.
  next(job) {
    if (job.stage === 'road') {
      job.todo = this.roads(job.rect);
      job.stage = 'clear';
      job.y = WORLD.maxY;
      return false;
    }
    if (job.stage === 'clear') {
      for (let i = 0; i < 4 && !job.todo.length; i++) {
        if (job.y < 0) {
          job.stage = 'build';
          job.y = 0;
          return false;
        }
        job.todo = this.standing(job.rect, job.y--);
      }
      return false;
    }
    for (let i = 0; i < 6; i++) {
      if (job.y >= job.levels.length) {
        if (!job.skipped || ++job.tries > TRIES) return true;
        // (Somebody was in the way: another go.)
        job.skipped = false;
        job.y = 0;
      }
      job.todo = this.missing(job, job.y++);
      if (job.todo.length || job.todo.things?.length) return false;
    }
    return false;
  }

  roads([x0, z0, x1, z1]) {
    const out = [];
    for (let x = x0 - 7; x <= x1 + 7; x++) for (let z = z0 - 7; z <= z1 + 7; z++) {
      const want = roadAt(x, z);
      if (!want || claimAt(this.room.claims, x, z) || same(this.room.get(x, 0, z), want)) continue;
      out.push([[x, 0, z, want]]);
    }
    return out;
  }

  standing([x0, z0, x1, z1], y) {
    const out = [];
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (this.room.get(x, y, z)) out.push([[x, y, z, 0]]);
    return out;
  }

  missing(job, y) {
    const walls = [], things = [], groups = new Map();
    for (const c of job.levels[y] || []) {
      if (same(this.room.get(c[0], y, c[2]), c[3])) continue;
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
    return walls;
  }

  // The three or four bits nearest a builder, off the list.
  grab(job, [px, , pz]) {
    if (!job.todo.length && job.todo.things?.length) job.todo = job.todo.things;
    const list = job.todo, out = [];
    let [x, z] = [px, pz];
    for (let n = 3 + (Math.random() < 0.5 ? 1 : 0); n > 0 && list.length; n--) {
      let best = 0, bestD = Infinity;
      for (let i = 0; i < list.length; i++) {
        const c = list[i][0], d = (c[0] + 0.5 - x) ** 2 + (c[2] + 0.5 - z) ** 2;
        if (d < bestD) [best, bestD] = [i, d];
      }
      // (The rest of an armful is close by.)
      if (out.length && bestD > 20) break;
      const bit = list[best], last = list.pop();
      if (best < list.length) list[best] = last;
      out.push(bit);
      [x, z] = [bit[0][0] + 0.5, bit[0][2] + 0.5];
    }
    return out.length ? out : null;
  }

  swing(job, p, dt) {
    const npc = p.npc;
    p.t -= dt;
    p.jobs ??= this.grab(job, npc.pos);
    if (!p.jobs) return;
    const [x, y, z] = p.jobs[0][0], at = npc.pos;
    let dx = at[0] - x - 0.5, dz = at[2] - z - 0.5;
    const far = Math.hypot(dx, dz);
    [dx, dz] = far > 0.01 ? [dx / far, dz / far] : [1, 0];
    const mx = x + 0.5 + dx * 1.4 - at[0], my = y + 1 - at[1], mz = z + 0.5 + dz * 1.4 - at[2], d = Math.hypot(mx, my, mz), step = Math.min(1, FLY * dt / (d || 1));
    at[0] += mx * step;
    at[1] += my * step;
    at[2] += mz * step;
    npc.yaw = Math.atan2(dx, dz);
    npc.pose = NPC_POSE.build;
    if (p.t > 0 || d > 3) return;
    p.t = SWING;
    for (const bit of p.jobs) {
      if (bit.some(c => this.taken(c))) job.skipped = true;
      else for (const c of bit) this.put(c);
    }
    p.jobs = null;
    npc.action = NPC_ACT.build;
    npc.actionT = 0.35;
    if (Math.random() < 0.01) this.room.npcs.say(npc, pickOne(YELLS));
  }

  // Somebody (or something with wheels) in this spot?
  taken([x, y, z, b]) {
    if (!b || !blocksVehicles(b)) return false;
    for (const c of this.room.clients.values()) {
      if (c.joined && c.pos && Math.abs(x + 0.5 - c.pos[0]) < 0.85 && Math.abs(z + 0.5 - c.pos[2]) < 0.85 && y > c.pos[1] - 0.95 && y < c.pos[1] + 1.9) return true;
    }
    for (const v of this.room.vehicles.values()) if (v.x > ISLE_SIDE && Math.hypot(x + 0.5 - v.x, z + 0.5 - v.z) < 3 && y > v.y - 1 && y < v.y + 3) return true;
    return false;
  }

  put([x, y, z, b]) {
    const room = this.room, k = blockKey(x, y, z), old = room.world.get(k) || 0;
    if (claimAt(room.claims, x, z)) return; // (whatever happens: never on anybody's land)
    if (isCrop(old)) room.crops = room.crops.filter(c => c.x !== x || c.y !== y || c.z !== z);
    if (isFlower(b) && !room.flowerOk(x, y, z, b)) return;
    carryPaint(room.paints, k, old, b);
    room.carrySign(k, b);
    if (b) room.world.set(k, b);
    else room.world.delete(k);
    this.out.push(x, y, z, b);
  }

  // Tell everyone what's changed.
  send(dt) {
    if ((this.sendT -= dt) > 0) return;
    this.sendT = SEND;
    const out = this.out, now = Date.now();
    this.out = [];
    if (out.length) this.room.onDirty();
    for (const c of this.room.clients.values()) {
      if (!c.joined) continue;
      if (c.region === 'isle' || c.region === 'air') {
        if (out.length) c.send({ t: 'many', city: 1, cells: out });
        continue;
      }
      if (out.length) {
        c.cityLater ??= new Set();
        for (let i = 0; i < out.length; i += 4) c.cityLater.add(blockKey(out[i], out[i + 1], out[i + 2]));
      }
      if (c.cityLater?.size && now - (c.citySentAt || 0) > SEND_AWAY * 1000) this.catchUp(c);
    }
  }

  // Everything that's changed since somebody last heard (before they get there).
  catchUp(c) {
    c.citySentAt = Date.now();
    if (!c.cityLater?.size) return;
    const cells = [];
    for (const k of c.cityLater) {
      const [x, y, z] = k.split(',').map(Number);
      cells.push(x, y, z, this.room.world.get(k) || 0);
    }
    c.cityLater = null;
    c.send({ t: 'many', city: 1, cells });
  }

  // Ta-da! On to the next.
  finish(crew) {
    const { spot, rect, levels, n } = crew.job, room = this.room;
    this.built.set(spot, { at: this.clock, n });
    crew.job = null;
    crew.waitT = 3;
    for (const p of crew.people) {
      p.npc.action = NPC_ACT.cheer;
      p.npc.actionT = 3;
    }
    room.npcs.say(crew.people[0].npc, 'All done! 🎉', true);
    const fx = { t: 'fx', kind: 'firework', x: (rect[0] + rect[2]) / 2, y: levels.length || 5, z: (rect[1] + rect[3]) / 2, color: pickOne(['#ffd54f', '#e040fb', '#40c4ff', '#69f0ae']), seed: Math.random() };
    for (const c of room.clients.values()) if (c.joined && c.region === 'isle') c.send(fx);
    room.onDirty();
  }
}
