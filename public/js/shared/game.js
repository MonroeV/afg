// The game "room": the world, players, vehicles, land claims, growing trees and the clock.
// The Node server runs one of these for everybody. When there is no server,
// the browser runs its own copy so single player works exactly the same way.
import { ISLE, ISLE_SIDE, offMap, blockKey, inBounds, isValidBlock, isSolidBlock, blocksVehicles, blockId, shapeOf, itemOf, floorOf, validFaces, carryPaint, isWaterBlock, isExclusive, isleOnly, ISLE_STORES, DOOR_OPEN, DOOR_TOP, DAY_LENGTH, WORLD, isNightTime, SHOP_ITEMS, HOME_PUMP, BLOCKS, SHOP_TOOLS, FOUND_GEAR, HOLE_HEAL, SIGN, cleanSignText, cleanWords, isCrop, cropStage, cropWet, CROP_RIPE, CROP_WET, makeBlock, blockMeta, toggleDoorValue, isFlower, flowerFits, FLOWER_POT, stack, storeOf } from './blocks.js';
import { sanitizeLook, cleanName, randomLook, ownedOnly } from './avatar.js';
import { generateWorld, helipadBlocks, upgradeLamps, buildLandmarks, buildLake, orientRoadLines, buildStore, furnishHouses, furnishTowers, elevatorTowers, buildOuterTowers } from './worldgen.js';
import { buildHeliport } from './heliport.js';
import { BusLine, buildBusDepot } from './busline.js';
import { buildSecretBase, buildHangar, hangarCells, hideSecretFiles, AGENCY, AGENT_SPOT, FILES_NEEDED, FILE_HINTS, inZone } from './secretbase.js';
import { NpcCrew, NPC_ACT } from './npcs.js';
import { buildFrontier, buildPizzeria, buildSignposts, refurnish, addFishingSpots } from './frontier.js';
import { buildFarCountry, moreVehicles, borers } from './farcountry.js';
import { VEHICLES, MAX_HP, FIRE_HP, findVehicleSpot, seatCount } from './vehicles.js';
import { buildGasBay } from './gasbay.js';
import { buildGasStations, usesFuel, getsDirty, TANK_RANGE, GAS_PUMP, GAS_CAN, GAS_CAN_PRICE, FULL_TANK_PRICE, PUMP_REACH, DIRT_RANGE, WASH_TIME, fillPrice, paved, isWash } from './fuel.js';
import { GasTrucks, isRoad } from './gastrucks.js';
import { MAX_TUNNELS, TUNNEL_BOTTOM, BORE_REACH, isTunnelY, tunnelKey, openBelow, borable, setSubway, SUBWAY } from './underground.js';
import { buildShops, buildOuterShops } from './shops.js';
import { buildChurch, meetingOn, meetingAt, giftSpots, clockAt, MEETING_COINS, MEETING_STAY, GIFT_COINS } from './church.js';
import { buildAirport, hangarPlanes, planesOutOfTheWay, airportCurb, addTaxiway, inApproach, airportFrame, airportFuel, FUEL_SIGN_TEXT } from './airport.js';
import { buildPark } from './park.js';
import { buildTrainLine, buildStation, fixPlatforms, trimCityLine, takeDownElevated, tidyStations, subwayCells } from './train.js';
import { buildFunLand, rideSigns } from './funland.js';
import { buildZoo, ANIMALS } from './zoo.js';
import { buildFarm, FARM_ANIMALS, GIVE_EVERY, inFarmField } from './farm.js';
import { buildRaceway, minLap, KART_COINS, RECORD_COINS, BOARD_SIZE } from './karts.js';
import { buildSpaceCenter, BOARDING, COUNTDOWN, FLIGHT, SEATS } from './space.js';
import { buildStadium, stepBall, kickBall, BALL_R, SOCCER_COINS } from './stadium.js';
import { buildMiniGolf, HOLES, ROUND_COINS, BEST_COINS, GOLF_BOARD } from './minigolf.js';
import { buildSkatePark, TRICK_COINS } from './skatepark.js';
import { buildHospital, HEAL_COINS, RESCUE_COINS } from './hospital.js';
import { Fares } from './fares.js';
import { Cargo } from './cargo.js';
import { MEADOW_BUILDERS, MAZE_COINS, buildMeadowPaths, pavePath, layPool, POOL_SAND } from './meadows.js';
import { buildLibrary, BOOK_IDS, MAX_BOOKS } from './library.js';
import { pickGift, ERRAND_COINS, ERRAND_LATE } from './outings.js';
import { buildMountain } from './mountain.js';
import { findSecrets, SECRET_COINS, ALL_SECRETS_COINS, SECRET_REACH, SKY_HIGH, SUBWAY_STOPS, SESAME } from './secrets.js';
import { buildSchool, QUIZ, QUIZ_COINS, QUIZ_DAILY, DESKS_IN_DOORWAYS, schoolFrame } from './school.js';
import { buildMall, addThreads } from './mall.js';
import { buildCinema, STAGE_IN_DOORWAYS, cinemaFrame } from './cinema.js';
import { buildCastle, TREASURE_COINS } from './castle.js';
import { buildTemple, layTemple } from './temple.js';
import { buildTempleDrive } from './templedrive.js';
import { pullLever } from './drawbridge.js';
import { buildDealership, newCarFor, LOT_KINDS, SHOW_KINDS, townCarsToKeep, SELL_SIGN } from './dealership.js';
import { buildFireStation, FIRE_CALL, FIRE_GAP, FIRE_OUT, FIRE_LIFE, DOUSE, FIRE_REWARD, HOSE_RANGE } from './firestation.js';
import { findHomes } from './residents.js';
import { buildWeatherStation, SHOWERS } from './weather.js';
import { buildBuildPark } from './buildpark.js';
import { buildOuterLands, paveSeams } from './outerlands.js';
import { seasonAt, WINTER, SEASON_ICONS, isTacoTuesday } from './seasons.js';
import { HOLIDAYS, holidayNow, MIDNIGHT } from './holidays.js';
import { Quests, cleanQuest } from './quests.js';
import { TRICKS, TRICK_TRIES, TREATS, trickIndex, hatItem } from './tricks.js';
import { CHALLENGES, partCount } from './challenges.js';
import { Playground } from './playground.js';
import { FOODS, FOOD_KINDS, MAX_PANTRY, HUNGER_FULL, HUNGER_MINUTES, CROP_FOOD, FREE_TACOS } from './food.js';
const SNACK_FILL = 8; // (hunger, out of HUNGER_FULL, for each taco or ice cream caught from a food shower)
import { doorAt, closeToLand, LAND_AIR } from './homenav.js';
import { Structures } from '../structures.js';
import { toyCells, TOY_DESIGNS, LITTLE_TOYS, MAX_TOYS, TOY_REACH, BLUEPRINTS } from './toys.js';
import { Strays } from './strays.js';
import { Builders } from './builders.js';
import { City } from './citycrew.js';
import { Airline } from './airline.js';
import { buildIntlTerminal, buildIsle, buildMarket, terminalLayers } from './isle.js';
import { MAP_PLACES } from './mapplaces.js';
import { CASES, CASE } from './mysteries.js';
import { CLUBS, clubById, PIZZA_TIP, MAGNET, STREAK_MAX } from './clubs.js';
import { landKind, normalizeRect, claimSizeOk, rectsOverlap, canBuild, claimAt, nameKey, CLAIM_EXPIRE_DAYS, CLAIM_MAX, LAND_STEPS, ISLE_STEPS, isleMax, landMax, possessive } from './claims.js';

const HOVER_NEAR = 250, HOVER_WAIT = 300; // a hovering Chinook waits for you, unless you're this far off for this long (seconds)
const PLANE_HOME_AFTER = 300; // seconds a town airplane sits idle away from the airport before it's taken back
export const SAVE_VERSION = 75;
const MAX_FAMILY = 5; // people in a family (from the Luxe Store)
const MAX_HOLES = 3000; // holes in the ground at once
const JOB_TIP = 2; // extra coins for a quick pizza delivery
// Since v1.19: bigger jobs (startTask). 📦 Dash's Express Courier: a route of stops in order, paid
// at each one, with a bonus for the whole route on time. 🔍 Inspector Ivy's mysteries: three clues
// round town (since v1.30, a whole story: shared/mysteries.js), and treasure at the end.
const COURIER_STOPS = 4;
const COURIER_BONUS = 40; // the whole route on time
const courierPay = d => Math.min(20, 12 + Math.round(d / 40)); // each stop, by how far it was
const courierLimit = length => Math.round(length / 6 + 45); // seconds for the whole route (a car makes it easy, running is a race)
// 🔍 Since v1.30 each mystery is a case with a story (shared/mysteries.js): its three clues are at
// the places the story names, and at the end you say who did it (case_guess). The treasure is
// less for each wrong guess.
const CASE_MOST = 150, CASE_LEAST = 75, CASE_WRONG = 25;
const DOOR = 21;
const VACATION = 'vacationflag';
const COIN_COUNT = 26; // gold coins lying around the world at once
const TREAT_COUNT = 24, TREAT_VALUE = 2, TREAT_BIG = 10; // holiday treats lying about town (and what they're worth)
const FREE_FEAST = 5; // Thanksgiving: free food each
const DAILY_BONUS = 10;
const RACE_PRIZE = 3;
const FIX_AMOUNT = 8; // health a turn of the wrench puts back (out of 100)
const TOWN_REFILL = 10 * 60 * 1000; // a town vehicle left nearly empty this long gets filled up by the town
const MUDDY = new Set([1, 2, 10, 87]); // grass, dirt, sand, snow
const TICK_RATE = 15;
// The town mends itself: its own things (as the world was made), changed outside anyone's land,
// slowly go back the way they were. Not until they've been left like that a while, a couple of
// blocks at a time, and never right where someone is.
const MEND_AFTER = 15 * 60 * 1000;
const MEND_EVERY = 2; // seconds
const MEND_EACH = 2; // blocks each time
const MEND_AWAY = 14; // blocks from anyone // how often the town's people's positions go out
const DAY_MS = 24 * 60 * 60 * 1000;
// Rain: now and then, not often. Between showers it stays dry for 30 to 75 minutes; a shower lasts
// 1½ to 3½ minutes (so it rains about once an hour, and about one minute in twenty-five).
const RAIN_CALM = [30 * 60, 75 * 60], RAIN_SHOWER = [90, 210];
const between = ([a, b]) => a + Math.random() * (b - a);
const LOG = 7, LEAVES = 8, GRASS = 1, DIRT = 2, RACE_FINISH = 72;
// The garden: how long a crop takes to grow a step once it's been watered (spring is quickest;
// fall is slow; in winter it waits for spring), how many crops there can be, and how close you
// have to be to water or pick one.
const CROP_GROW = 70 * 1000;
const CROP_SPEED = [0.7, 1, 1.7, 0];
const MAX_CROPS = 400, MAX_CROPS_EACH = 48;
const GARDEN_REACH = 7;
const WATERING_CAN = 'wateringcan';
// Asking a bodyguard to let you in: how long the owner has to answer, how long before you can ask
// them again (longer after a "no"), and how long a "just this visit" pass lasts.
const ASK_ANSWER = 45 * 1000, ASK_AGAIN = 2 * 60 * 1000, ASK_AFTER_NO = 10 * 60 * 1000, VISIT_PASS = 15 * 60 * 1000;
const INTRUDE_WAYS = ['foot', 'car', 'tunnel'];
const SKYE_AWAY = 3;
// Idle players (see updateIdle): how long before they're sent home they hear "Still there?", and
// what their game sends by itself (that doesn't count as doing anything).
const IDLE_WARNING = 60000;
const PASSIVE = new Set(['state', 'ping', 'car_state', 'fx', 'snack', 'splashed', 'intrude', 'intrude_off', 'hurt', 'flight', 'douse', 'shower', 'slid']);
// (upgradeTo64: who gets coins back for an aircraft that never showed up, by name key.)
const AIRCRAFT_REFUNDS = { bash: 175 };
const AIRCRAFT_SPOTS = [116.5, 124.5, 102.5, 90.5, 30.5, 16.5, 8.5, 66.5, 42.5]; // (u, along the airport's apron: where a bought aircraft waits) // (how far round guarded land Skye keeps away)
const CHINOOK_SPOTS = [[119.5, 1], [9.5, -1], [66.5, 1], [102, 1], [29, -1]]; // (a bought Chinook: u, and which way along the apron its nose goes)
export const MAX_OWNED_VEHICLES = 5; // vehicles one person can have of their own
// Selling a vehicle you bought back to BuildZone Motors: half what you paid. (atDealer: parked
// at the dealership, or a few blocks from it.)
export const sellPrice = paid => Math.floor((paid || 0) / 2);
export function atDealer(place, { x, z }) {
  const r = place?.rect;
  return !!r && x >= r[0] - 4 && x <= r[2] + 5 && z >= r[1] - 4 && z <= r[3] + 5;
}
export const MAX_MANY = 4096; // the most blocks one Fill or Paste can change

// What's in the water (sit on a fishing stool by the water and click to cast): name, emoji,
// coins, and how often it bites (out of all of them added up).
export const FISH = [
  { name: 'Minnow', icon: '🐟', coins: 1, chance: 30 },
  { name: 'Sunfish', icon: '🐠', coins: 1, chance: 22 },
  { name: 'Perch', icon: '🐟', coins: 2, chance: 15 },
  { name: 'Old Boot', icon: '👢', coins: 0, chance: 8 },
  { name: 'Puffer Fish', icon: '🐡', coins: 2, chance: 8 },
  { name: 'Rainbow Trout', icon: '🌈', coins: 3, chance: 8 },
  { name: 'Crab', icon: '🦀', coins: 2, chance: 5 },
  { name: 'Golden Koi', icon: '✨', coins: 8, chance: 3 },
  { name: 'Giant Catfish', icon: '🐋', coins: 5, chance: 1 },
];
const FISH_WAIT = [5000, 12000]; // ms before a bite
const FISH_BITE = 1800; // ms you have to reel it in once it bites

const num = v => (Number.isFinite(v) ? v : 0);
const clampWorld = v => Math.max(WORLD.min, Math.min(WORLD.max + 1, num(v)));
// Moves a vehicle, never off the land it's on (the main world, or Paradise Island).
const moveTo = (v, x, z, isle = v.x > ISLE_SIDE) => {
  v.x = isle ? Math.max(ISLE.min.x, Math.min(ISLE.min.x + ISLE.size, num(x))) : clampWorld(x);
  v.z = isle ? Math.max(ISLE.min.z, Math.min(ISLE.min.z + ISLE.size, num(z))) : clampWorld(z);
};
const pickOne = list => list[Math.floor(Math.random() * list.length)];
const numbers = (a, n) => (Array.isArray(a) ? a.slice(0, n).map(num) : 0);

export class GameRoom {
  constructor({ maxPlayers = 32, onDirty = () => {}, log = () => {}, idleMinutes = 0 } = {}) {
    this.maxPlayers = maxPlayers;
    // Players who don't do anything for this long are sent back to the menu (their spot, land and
    // everything kept, as if they'd closed the page), with a "Still there?" a minute before. 0: off
    // (playing by yourself). Since v0.74.
    this.idleMs = Math.max(0, num(idleMinutes)) * 60000;
    this.onDirty = onDirty;
    this.log = log;
    this.world = new Map(); // "x,y,z" -> block value
    this.paints = new Map(); // painted sides: "x,y,z" or "x,y,z|f" -> six colors (see blocks.js)
    this.vehicles = new Map(); // id -> vehicle
    this.homes = new Map(); // id -> where a vehicle lives: { id, kind, color, x, y, z, h }
    this.respawns = []; // { home, at }
    this.fires = []; // fires burning in town, waiting for a fire truck: { id, x, z, hp, until }
    this.nextFire = 1;
    this.clients = new Map(); // id -> client
    this.claims = []; // { owner, key, x0, z0, x1, z1, createdAt }
    this.names = {}; // lowercase name -> last time someone played with it
    this.spots = {}; // lowercase name -> where they were when they left: [x, y, z, yaw, when]
    this.saplings = []; // logs growing into trees
    this.crops = []; // the garden: { x, y, z, by (who planted it), at (when it grows next: 0 = needs water) }
    this.races = {}; // finish line "x,y,z" -> best times [{ name, key, time }]
    this.laps = []; // Thunder Raceway's Best Laps board: [{ name, key, ms }], best first
    this.golfBoard = []; // Putt Putt Paradise's Best Rounds: [{ name, key, total }], best (fewest) first
    this.places = null; // where the store, the tower lobby and the town square are (for the NPCs)
    this.wallets = {}; // name key -> { coins, owned: [items], day }
    this.holes = new Map(); // "x,z" -> when the ground there was dug out (it grows back)
    this.tunnels = new Set(); // "x,y,z" dug out underground (secret tunnels: see underground.js)
    this.signs = new Map(); // "x,y,z" -> what that sign says
    this.jobs = new Map(); // client id -> the pizza they're delivering: { x, z, reward, par, at }
    this.coins = new Map(); // id -> [x, y, z, value]: gold coins to pick up
    // Holidays (since v0.80; see holidays.js): which one it is (or null), its treats lying about
    // town (id -> [x, y, z, value]), and how many each player has found (name key -> count).
    this.holiday = null;
    this.treats = new Map();
    this.nextTreat = 1;
    this.treatCounts = new Map();
    this.feasts = new Map(); // (Thanksgiving: free food had, name key -> count)
    this.coinTimers = []; // when to put new coins out
    this.nextCoin = 1;
    this.npcs = new NpcCrew(this);
    this.gas = new GasTrucks(this); // (the gas trucks, and the pumps people have at home: see gastrucks.js)
    this.cargo = new Cargo(this); // (what's in the Chinook's hold: see cargo.js)
    this.bus = new BusLine(this); // (Winnie's bus routes: see busline.js)
    this.fares = new Fares(this); // (passenger jobs: see fares.js)
    this.builders = new Builders(this); // (👷 builders for hire: see builders.js)
    this.city = new City(this); // (the city builders on Paradise Island: see citycrew.js)
    this.air = new Airline(this); // (the flights there: see airline.js)
    this.strays = new Strays(this); // (stray builds fade away: see strays.js)
    this.playground = new Playground(this); // games of Tag and Hide-and-seek on the town square
    // Bodyguards: requests to come in (id -> request), when you can ask again ("you|owner" ->
    // time), visit passes (owner -> Map(guest -> until)), who was welcome a moment ago, and doors
    // to slam shut.
    this.guardAsks = new Map();
    this.askSeq = 0;
    this.askWait = new Map();
    this.passes = new Map();
    this.unwelcomed = new Map();
    this.slams = [];
    this.quests = new Quests(this);
    this.nextId = 1;
    this.nextVehicleId = 1;
    this.nextHomeId = 1;
    this.time = DAY_LENGTH * 0.08; // start in the morning
    this.day = 0; // how many days have gone by (for the seasons: see seasons.js)
    this.timers = { sync: 0, state: 0, names: 0, expire: 0, burn: 0, holes: 5, crops: 2, guardThings: 1, hunger: 5, church: 1, fire: 2, homes: 5, holiday: 0, treats: 0, fireworks: 0 };
    this.isSolid = (x, y, z) =>
      y < 0 || offMap(x, z) ||
      blocksVehicles(this.world.get(blockKey(x, y, z)) || 0);
    this.isWater = (x, y, z) => isWaterBlock(this.world.get(blockKey(x, y, z)) || 0);
  }

  // The ground (y = -1) is solid unless it's been dug out; under it, the earth is solid except where
  // Tunnel Diggers have dug tunnels; the bedrock under that always is.
  groundSolid(x, y, z) {
    return y < 0 && !openBelow(this.holes, this.tunnels, x, y, z);
  }

  // ---------- Under the ground ----------

  // Is (x, y, z) a spot under the ground this player may build in: a hole in the ground (anyone),
  // or a tunnel (Tunnel Diggers only)?
  underground(client, x, y, z) {
    if (!Number.isInteger(y) || y >= 0 || !inBounds(x, 0, z)) return false;
    if (y < -1 && !this.perk(client, 'tunnel')) return false;
    return openBelow(this.holes, this.tunnels, x, y, z);
  }

  // Tunnels are secret: only Tunnel Diggers hear about anything down there.
  diggers() {
    return [...this.clients.values()].filter(c => c.joined && this.perk(c, 'tunnel'));
  }

  tellDiggers(msg, except) {
    for (const c of this.diggers()) if (c !== except) c.send(msg);
  }

  // Everything secret under the ground (for someone who's just become a Tunnel Digger, or joins as one).
  undergroundInfo() {
    const blocks = [];
    for (const [k, v] of this.world) {
      const [x, y, z] = k.split(',').map(Number);
      if (y < -1) blocks.push(x, y, z, v);
    }
    return { tunnels: [...this.tunnels].map(k => k.split(',').map(Number)), blocks };
  }

  // ---------- World data ----------

  generate() {
    const { blocks, cars, places, claims, signs } = generateWorld();
    this.world.clear();
    this.holes.clear();
    this.tunnels.clear();
    this.signs.clear();
    for (const [x, y, z, v] of blocks) this.world.set(blockKey(x, y, z), v);
    this.setHomes(cars);
    this.places = places;
    this.claims = claims.slice();
    for (const [x, y, z, text] of signs || []) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    this.setOriginal({ blocks, signs });
    this.populate();
  }

  // People at work, and coins lying about.
  populate() {
    setSubway(subwayCells(this.places?.train?.stations), hangarCells(this.places?.base)); // (the subway's stations, and the secret hangar: open underground for everyone)
    this.findSecrets();
    this.registerFarmCrops();
    this.npcs.setup(this.places);
    this.coins.clear();
    for (let i = 0; i < COIN_COUNT; i++) this.dropCoin();
  }

  setHomes(list) {
    this.vehicles.clear();
    this.homes.clear();
    this.respawns = [];
    for (const c of list) {
      const home = this.addHome(c);
      this.spawn(home);
    }
  }

  // A vehicle's home: where it's parked when the world starts, and where it comes back after it
  // blows up. Someone's own vehicle (owner, key) has a home of its own: where they last parked it.
  addHome({ id, kind, color, x, y, z, h, owner, key, dealer, price, paid }) {
    const home = {
      id: id || this.nextHomeId++,
      kind: VEHICLES[kind] ? kind : 'car',
      color: /^#[0-9a-f]{6}$/i.test(color) || color === 'gold' ? color : ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#ff7043', '#8e24aa', '#ec407a', '#26c6da'][this.homes.size % 8],
      x: num(x), y: num(y), z: num(z), h: num(h),
    };
    if (typeof key === 'string' && key) {
      Object.assign(home, { owner: cleanName(owner), key: key.slice(0, 32) });
      // (Bought, since v0.70: what they paid. It sells back to BuildZone Motors for half.)
      if (num(paid) > 0) home.paid = Math.min(10000, Math.round(num(paid)));
    }
    // (A spot at the car dealership: its car is for sale.)
    else if ((dealer === 'lot' || dealer === 'show') && num(price) > 0) Object.assign(home, { dealer, price: Math.round(num(price)) });
    this.nextHomeId = Math.max(this.nextHomeId, home.id + 1);
    this.homes.set(home.id, home);
    return home;
  }

  // Puts a home's vehicle back in the world (somewhere nearby if its spot is built on).
  spawn(home) {
    // (The Nighthawk: down in its hangar, right on its spot. Nothing else can ever be there.)
    const spot = VEHICLES[home.kind].stealth && home.y < 0 ? { x: home.x, y: home.y, z: home.z, h: home.h } : findVehicleSpot(this.isSolid, VEHICLES[home.kind], home, [...this.vehicles.values()], this.isWater);
    if (!spot) return null;
    // (A new car at the dealership goes right in its spot: not till the last one's driven off.)
    if (home.dealer && Math.hypot(spot.x - home.x, spot.z - home.z) > 0.5) return null;
    return this.addVehicle({ ...home, ...spot, home: home.id, hp: MAX_HP });
  }

  addVehicle({ kind, color, x, y, z, h, home, hp, fuel, dirt, cans }) {
    const owned = this.homes.get(home);
    const v = {
      id: this.nextVehicleId++, kind, color, home,
      x: 0, y: Math.max(lowest(kind), num(y)), z: 0, h: num(h),
      hp: Math.max(1, Math.min(MAX_HP, Number.isFinite(hp) ? hp : MAX_HP)),
      speed: 0, steer: 0, siren: 0, pitch: 0, roll: 0, rotor: 0, flags: 0, driver: 0, passengers: [],
      owner: owned?.key ? owned.owner : '', key: owned?.key || '', loaded: false,
      price: !owned?.key && owned?.dealer ? owned.price : 0, // (for sale at the dealership: what it costs)
      paid: owned?.key ? owned.paid || 0 : 0, // (someone's own that they bought: what they paid)
      // Gas in the tank (0..1) and how dirty it is (0..1). New ones come full and clean.
      fuel: Number.isFinite(fuel) ? Math.max(0, Math.min(1, fuel)) : 1,
      dirt: Number.isFinite(dirt) ? Math.max(0, Math.min(1, dirt)) : 0,
      // In a Chinook's hold (whose, and where), and a Chinook's own rack of gas cans (half full to start).
      aboard: 0, az: 0,
      cans: VEHICLES[kind].cans ? Math.max(0, Math.min(VEHICLES[kind].cans, Number.isInteger(cans) ? cans : VEHICLES[kind].cans / 2)) : 0,
      idleAt: Date.now(),
    };
    moveTo(v, x, z, x > ISLE_SIDE);
    this.vehicles.set(v.id, v);
    return v;
  }

  // Loads a saved world. Older saves are upgraded by *adding* things (never by removing
  // what players built). Returns false only if there's nothing usable in `data`.
  load(data) {
    if (Array.isArray(data)) data = { version: 1, blocks: data.flat() }; // the very first save format
    if (!data || !Array.isArray(data.blocks) || !(data.version >= 1 && data.version <= SAVE_VERSION)) return false;
    this.world.clear();
    const b = data.blocks;
    for (let i = 0; i + 3 < b.length; i += 4) this.world.set(blockKey(b[i], b[i + 1], b[i + 2]), b[i + 3]);
    if (Number.isFinite(data.time)) this.time = data.time % DAY_LENGTH;
    this.day = Number.isInteger(data.day) && data.day >= 0 ? data.day : 0;
    if (data.version <= 2) {
      // Older saves had player-spawned cars; use the town's parking spots instead, and
      // add the helipad wherever the ground is still empty (it never replaces anything).
      for (const [x, y, z, v] of helipadBlocks()) if (!this.world.has(blockKey(x, y, z))) this.world.set(blockKey(x, y, z), v);
      this.setHomes(generateWorld().cars.filter(c => !c.landmark));
      this.upgradeLamps();
      this.upgradeTo5();
      this.upgradeTo6();
      this.upgradeTo7();
      this.upgradeTo8();
      this.upgradeTo9();
      this.upgradeTo10();
      this.upgradeTo11();
      this.upgradeTo12();
      this.upgradeTo13();
      this.upgradeTo14();
      this.upgradeTo15();
      this.upgradeTo16();
      this.upgradeTo17();
      this.upgradeTo18();
      this.upgradeTo19();
      this.upgradeTo20();
      this.upgradeTo21();
      this.upgradeTo22();
      this.upgradeTo23();
      this.upgradeTo24();
      this.upgradeTo25();
      this.upgradeTo26();
      this.upgradeTo27();
      this.upgradeTo28();
      this.upgradeTo29();
      this.upgradeTo30();
      this.upgradeTo31();
      this.upgradeTo32();
      this.upgradeTo33();
      this.upgradeTo34();
      this.upgradeTo35();
      this.upgradeTo36();
      this.upgradeTo37();
      this.upgradeTo38();
      this.upgradeTo39();
      this.upgradeTo40();
      this.upgradeTo41();
      this.upgradeTo42();
      this.upgradeTo43();
      this.upgradeTo44();
      this.upgradeTo45();
      this.upgradeTo46();
      this.upgradeTo47();
      this.upgradeTo48();
      this.upgradeTo49();
      this.upgradeTo50();
      this.upgradeTo51();
      this.upgradeTo52();
      this.upgradeTo53();
      this.upgradeTo54();
      this.upgradeTo55();
      this.upgradeTo56();
      this.upgradeTo57();
      this.upgradeTo58();
      this.upgradeTo59();
      this.upgradeTo60();
      this.upgradeTo61();
      const gen = generateWorld();
      this.upgradeTo62(gen);
      this.upgradeTo63();
      this.upgradeTo64();
      this.upgradeTo65();
      this.upgradeTo66();
      this.upgradeTo67();
      this.upgradeTo68(gen);
      this.upgradeTo69();
      this.upgradeTo70();
      this.upgradeTo71();
      this.upgradeTo74(gen, data);
      this.upgradeTo75();
      this.setOriginal(gen);
      this.populate();
      return true;
    }
    this.vehicles.clear();
    this.homes.clear();
    for (const h of data.homes || []) this.addHome(h);
    for (const v of data.vehicles || []) if (this.homes.has(v.home)) this.addVehicle({ ...this.homes.get(v.home), ...v });
    this.cargo.restore(data.vehicles);
    const parked = new Set([...this.vehicles.values()].map(v => v.home));
    this.respawns = [...this.homes.values()].filter(h => !parked.has(h.id)).map(home => ({ home: home.id, at: Date.now() + 30000 }));
    this.claims = (data.claims || []).filter(c => c && c.key);
    this.paints = new Map((data.paints || []).filter(([k, f]) => typeof k === 'string' && this.world.has(k.split('|')[0]) && validFaces(f)));
    this.names = data.names || {};
    this.spots = {};
    for (const [k, p] of Object.entries(data.spots && typeof data.spots === 'object' ? data.spots : {})) {
      if (Array.isArray(p) && p.length >= 5 && p.every(Number.isFinite)) this.spots[k] = p.slice(0, 5);
    }
    this.saplings = data.saplings || [];
    this.crops = (Array.isArray(data.crops) ? data.crops : []).filter(c => c && [c.x, c.y, c.z].every(Number.isInteger) && isCrop(this.get(c.x, c.y, c.z)))
      .map(c => ({ x: c.x, y: c.y, z: c.z, by: String(c.by || ''), at: Number(c.at) || 0 }));
    this.golfBoard = (Array.isArray(data.golf) ? data.golf : []).filter(r => r && typeof r.name === 'string' && typeof r.key === 'string' && Number.isInteger(r.total)).slice(0, GOLF_BOARD);
    this.laps = (Array.isArray(data.laps) ? data.laps : []).filter(r => r && typeof r.name === 'string' && typeof r.key === 'string' && Number.isFinite(r.ms)).slice(0, BOARD_SIZE);
    this.races = {};
    for (const [k, list] of Object.entries(data.races && typeof data.races === 'object' ? data.races : {})) {
      if (Array.isArray(list)) this.races[k] = list.filter(r => r && typeof r.name === 'string' && Number.isFinite(r.time)).slice(0, 5);
    }
    this.wallets = {};
    for (const [k, w] of Object.entries(data.wallets && typeof data.wallets === 'object' ? data.wallets : {})) {
      if (!w || !Number.isFinite(w.coins)) continue;
      this.wallets[k] = {
        coins: Math.max(0, Math.floor(w.coins)), owned: Array.isArray(w.owned) ? w.owned.filter(i => SHOP_ITEMS.some(([s]) => s === i)) : [], day: w.day || '',
        found: Array.isArray(w.found) ? w.found.filter(g => FOUND_GEAR[g]) : [], // gear found in the world (the skis)
        fish: Array.isArray(w.fish) ? w.fish.filter(f => FISH.some(d => d.name === f)) : [], // the kinds of fish they've caught
        // The Secret Agency: which TOP SECRET files they've found, and whether they've got clearance.
        agent: { files: Array.isArray(w.agent?.files) ? w.agent.files.filter(k => typeof k === 'string').slice(0, 8) : [], clear: !!w.agent?.clear },
        isleLand: Number.isInteger(w.isleLand) ? Math.max(0, Math.min(ISLE_STEPS, w.isleLand)) : 0, // (More Island Land)
        guests: Array.isArray(w.guests) ? w.guests.filter(k => typeof k === 'string').map(nameKey).slice(0, 40) : [], // who their bodyguards let in
        letSkye: w.letSkye === true, // (their bodyguards let Skye Summers, the reporter, in: since v0.70.1 they don't unless ticked)
        can: w.can ? 1 : 0, // carrying a gas can
        harvest: Number.isInteger(w.harvest) && w.harvest > 0 ? w.harvest : 0, // crops picked, ever
        // Hunger (100: full) and the food in your lunchbox ({ apple: 2, … }).
        hunger: Number.isFinite(w.hunger) ? Math.max(0, Math.min(HUNGER_FULL, w.hunger)) : HUNGER_FULL,
        pantry: Object.fromEntries(FOOD_KINDS.map(f => [f, Math.min(MAX_PANTRY, Math.max(0, Math.floor(Number(w.pantry?.[f]) || 0)))]).filter(([, n]) => n > 0)),
        // Taco Tuesday: which Tuesday (the day count), and how many free tacos they've had.
        tacoDay: Number.isInteger(w.tacoDay) ? w.tacoDay : -1,
        churchDay: Number.isInteger(w.churchDay) ? w.churchDay : -1, // (the last Sunday they came to church)
        castleTreasure: Array.isArray(w.castleTreasure) ? w.castleTreasure.filter(i => Number.isInteger(i) && i >= 0 && i < 10) : [], // (the castle's treasures they've found)
        quizDay: Number.isInteger(w.quizDay) ? w.quizDay : -1, // (Ms. Lee's quiz: which day, and the coins from it that day)
        quizCoins: Number.isInteger(w.quizCoins) ? w.quizCoins : 0,
        churchMeet: typeof w.churchMeet === 'string' ? w.churchMeet.slice(0, 40) : '', // (the last meeting they came to: `${day}:${key}`)
        pal: Number.isInteger(w.pal) ? w.pal : null, // their best friend (a kid from Friendship Park)
        ate: Array.isArray(w.ate) ? w.ate.filter(f => FOODS[f]) : [], // the kinds of food they've eaten
        zooSeen: Array.isArray(w.zooSeen) ? w.zooSeen.filter(k => ANIMALS[k]) : [], // the animals they've been to see
        zooFed: Array.isArray(w.zooFed) ? w.zooFed.filter(k => ANIMALS[k]) : [], // and fed
        tacos: Number.isInteger(w.tacos) && w.tacos > 0 ? w.tacos : 0,
        secrets: Array.isArray(w.secrets) ? w.secrets.filter(k => typeof k === 'string').slice(0, 40).map(k => k.slice(0, 20)) : [], // (the secret spots they've found: secrets.js)
        books: Array.isArray(w.books) ? [...new Set(w.books.filter(id => BOOK_IDS.includes(id)))].slice(0, MAX_BOOKS) : [], // (the library books they've checked out)
        // (Someone in their family out shopping for them: outings.js.)
        errand: w.errand && typeof w.errand === 'object' && SHOP_ITEMS.some(([i]) => i === w.errand.item) ? { who: String(w.errand.who || '').slice(0, 16), item: w.errand.item, change: Math.max(0, Math.min(50, Math.floor(Number(w.errand.change) || 0))), at: Number(w.errand.at) || 0, id: Number(w.errand.id) || 0 } : undefined,
        passport: w.passport?.stamps ? { stamps: { main: num(w.passport.stamps.main), isle: num(w.passport.stamps.isle) } } : undefined, // (stamps from the airports: airline.js)
        maze: typeof w.maze === 'string' ? w.maze.slice(0, 10) : '', // (the last day they found the middle of the hedge maze)
        noAsk: Array.isArray(w.noAsk) ? w.noAsk.filter(k => typeof k === 'string').slice(0, 50) : [], // (people who can't ask your bodyguards to let them in)
        challenges: Array.isArray(w.challenges) ? w.challenges.filter(id => CHALLENGES.some(c => c.id === id)) : [], // Builder Bea's cards done
        cardParts: Array.isArray(w.cardParts) ? w.cardParts.filter(k => CHALLENGES.some(c => c.parts.some((_, i) => k === `${c.id}:${i}`))) : [], // and the parts of the others she's seen
        land: Number.isInteger(w.land) ? Math.max(0, Math.min(LAND_STEPS, w.land)) : 0, // More Land bought (claims.js)
        // Pet tricks: how many tries at each (learned at TRICK_TRIES).
        tricks: Object.fromEntries(TRICKS.map(t => [t.id, Math.min(TRICK_TRIES, Math.max(0, Math.floor(Number(w.tricks?.[t.id]) || 0)))]).filter(([, n]) => n > 0)),
        // Clubs: how far along each club's tasks are, and the badges earned. And how many days in
        // a row they've come to play.
        clubs: cleanClubs(w.clubs),
        badges: Array.isArray(w.badges) ? w.badges.filter(b => clubById(b)) : [],
        streak: Number.isInteger(w.streak) && w.streak > 0 ? w.streak : 0,
        quest: cleanQuest(w.quest), // a resident's job they're doing (quests.js)
        questAt: w.questAt && typeof w.questAt === 'object' ? w.questAt : {},
        pilotJobs: Number.isInteger(w.pilotJobs) && w.pilotJobs > 0 ? Math.min(w.pilotJobs, 999) : 0, // jobs done for Captain Leo (he has a secret)
        lastCase: CASE[w.lastCase] ? w.lastCase : undefined, // Inspector Ivy's last case for them (so the next one is another)
        family: cleanFamily(w.family), // their family (from the Luxe Store), if they have one
      };
    }
    this.places = data.places && typeof data.places === 'object' ? data.places : null;
    this.signs = new Map();
    for (const s of Array.isArray(data.signs) ? data.signs : []) {
      if (!Array.isArray(s) || !s.slice(0, 3).every(Number.isInteger)) continue;
      const k = blockKey(s[0], s[1], s[2]), text = cleanSignText(s[3]);
      if (text && blockId(itemOf(this.world.get(k) || 0)) === SIGN) this.signs.set(k, text);
    }
    this.holes = new Map();
    for (const h of Array.isArray(data.holes) ? data.holes : []) {
      if (Array.isArray(h) && Number.isInteger(h[0]) && Number.isInteger(h[1])) this.holes.set(`${h[0]},${h[1]}`, Number.isFinite(h[2]) ? h[2] : Date.now());
    }
    this.tunnels = new Set();
    for (const t of Array.isArray(data.tunnels) ? data.tunnels : []) {
      if (Array.isArray(t) && inBounds(t[0], 0, t[2]) && isTunnelY(t[1])) this.tunnels.add(tunnelKey(t[0], t[1], t[2]));
    }
    this.gas.load(data.homePumps);
    this.builders.load(data.sites);
    this.city.load(data.city);
    this.strays.load(data.strays);
    this.expireClaims();
    if (data.version < 4) this.upgradeLamps();
    if (data.version < 5) this.upgradeTo5();
    if (data.version < 6) this.upgradeTo6();
    if (data.version < 7) this.upgradeTo7();
    if (data.version < 8) this.upgradeTo8();
    if (data.version < 9) this.upgradeTo9();
    if (data.version < 10) this.upgradeTo10();
    if (data.version < 11) this.upgradeTo11();
    if (data.version < 12) this.upgradeTo12();
    if (data.version < 13) this.upgradeTo13();
    if (data.version < 14) this.upgradeTo14();
    if (data.version < 15) this.upgradeTo15();
    if (data.version < 16) this.upgradeTo16();
    if (data.version < 17) this.upgradeTo17();
    if (data.version < 18) this.upgradeTo18();
    if (data.version < 19) this.upgradeTo19();
    if (data.version < 20) this.upgradeTo20();
    if (data.version < 21) this.upgradeTo21();
    if (data.version < 22) this.upgradeTo22();
    if (data.version < 23) this.upgradeTo23();
    if (data.version < 24) this.upgradeTo24();
    if (data.version < 25) this.upgradeTo25();
    if (data.version < 26) this.upgradeTo26();
    if (data.version < 27) this.upgradeTo27();
    if (data.version < 28) this.upgradeTo28();
    if (data.version < 29) this.upgradeTo29();
    if (data.version < 30) this.upgradeTo30();
    if (data.version < 31) this.upgradeTo31();
    if (data.version < 32) this.upgradeTo32();
    if (data.version < 33) this.upgradeTo33();
    if (data.version < 34) this.upgradeTo34();
    if (data.version < 35) this.upgradeTo35();
    if (data.version < 36) this.upgradeTo36();
    if (data.version < 37) this.upgradeTo37();
    if (data.version < 38) this.upgradeTo38();
    if (data.version < 39) this.upgradeTo39();
    if (data.version < 40) this.upgradeTo40();
    if (data.version < 41) this.upgradeTo41();
    if (data.version < 42) this.upgradeTo42();
    if (data.version < 43) this.upgradeTo43();
    if (data.version < 44) this.upgradeTo44();
    if (data.version < 45) this.upgradeTo45();
    if (data.version < 46) this.upgradeTo46();
    if (data.version < 47) this.upgradeTo47();
    if (data.version < 48) this.upgradeTo48();
    if (data.version < 49) this.upgradeTo49();
    if (data.version < 50) this.upgradeTo50();
    if (data.version < 51) this.upgradeTo51();
    if (data.version < 52) this.upgradeTo52();
    if (data.version < 53) this.upgradeTo53();
    if (data.version < 54) this.upgradeTo54();
    if (data.version < 55) this.upgradeTo55();
    if (data.version < 56) this.upgradeTo56();
    if (data.version < 57) this.upgradeTo57();
    if (data.version < 58) this.upgradeTo58();
    if (data.version < 59) this.upgradeTo59();
    if (data.version < 60) this.upgradeTo60();
    if (data.version < 61) this.upgradeTo61();
    const gen = generateWorld();
    if (data.version < 62) this.upgradeTo62(gen);
    if (data.version < 63) this.upgradeTo63();
    if (data.version < 64) this.upgradeTo64();
    if (data.version < 65) this.upgradeTo65();
    if (data.version < 66) this.upgradeTo66();
    if (data.version < 67) this.upgradeTo67();
    if (data.version < 68) this.upgradeTo68(gen);
    if (data.version < 69) this.upgradeTo69();
    if (data.version < 70) this.upgradeTo70();
    if (data.version < 71) this.upgradeTo71();
    if (data.version < 74) this.upgradeTo74(gen, data);
    if (data.version < 75) this.upgradeTo75();
    this.setOriginal(gen, data.damaged);
    this.populate();
    return true;
  }

  // Worlds saved before version 7: the Luxe Store (on empty land), and furniture in the
  // houses and towers nobody has changed (only in empty spots: nothing anyone built is touched).
  upgradeTo7() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const each = fn => {
      for (const [k, v] of [...this.world]) {
        const [x, y, z] = k.split(',').map(Number);
        fn(x, y, z, v);
      }
    };
    const canUse = this.freeLand();
    const store = buildStore({ get, set, canUse });
    if (store) this.claims.push(store.claim);
    furnishHouses({ each, get, set, canUse });
    const towers = furnishTowers({ each, get, set, canUse });
    this.places = { plaza: { x: 0, z: 0 }, store: store?.place || null, tower: towers.find(t => t.lobby)?.lobby || null };
    this.onDirty();
  }

  // Worlds saved before version 8 (the bigger map): the Pizza Palace in town, the ski resort up
  // north, and the woods with their cabins, lake and rocky mountain out west. All of it on empty
  // land nobody has claimed (out past the old edge of the world, or else only where it's empty).
  upgradeTo8() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const canUse = this.freeLand();
    const pizza = buildPizzeria({ get, set, canUse });
    if (pizza) this.claims.push(pizza.claim);
    const frontier = buildFrontier({ get, set, canUse, canPave: (x, z) => !claimAt(this.claims, x, z) });
    this.claims.push(...frontier.claims);
    for (const c of frontier.cars) this.spawn(this.addHome(c));
    this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), pizza: pizza?.place || null, lodge: frontier.places.lodge };
    this.log(`Added the ski resort, the woods and the Pizza Palace (${frontier.count} blocks)`);
    this.onDirty();
  }

  // Worlds saved before version 9: "Build it here!" signposts in a few open spots (for swings,
  // basketball hoops, hot air balloons and zip lines), only on empty land nobody has claimed.
  upgradeTo9() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const { signs } = buildSignposts({ get, set, canUse: this.freeLand(), canClimb: (x, z) => !claimAt(this.claims, x, z) });
    for (const [x, y, z, text] of signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    this.onDirty();
  }

  // Worlds saved before version 10: the ski lodge and the log cabins get the furniture they were
  // meant to have (only onto their own plain floors, and not in cabins someone has claimed), the
  // lodge gets its ski rack, and the docks get fishing stools and a sign (only in empty spots).
  upgradeTo10() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const mine = key => (x, z) => {
      const c = claimAt(this.claims, x, z);
      return !c || c.key === key;
    };
    const furnished = refurnish({ get, set, canUse: mine('ski lodge') });
    const fishing = addFishingSpots({ get, set, canUse: (x, z) => !claimAt(this.claims, x, z) });
    for (const [x, y, z, text] of fishing.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    this.log(`Furnished the lodge and cabins (${furnished} things), and put out ${fishing.stools} fishing stools`);
    this.onDirty();
  }

  // Worlds saved before version 11 (the 640 x 640 map): the far country, out past the old edge of
  // the world where nobody could build before (the beach and campground, the quarry, the farm, the
  // snowy north, and the rest of the ski mountain), with roads out to it on empty land only.
  upgradeTo11() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const far = buildFarCountry({ get, set, canUse: this.freeLand(), canPave: (x, z) => !claimAt(this.claims, x, z), finishMountain: true });
    this.claims.push(...far.claims);
    for (const c of far.cars) this.spawn(this.addHome(c));
    for (const [x, y, z, text] of far.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...far.places };
    this.log(`Added the far country: the beach and campground, the quarry and the farm (${far.count} blocks, ${far.cars.length} vehicles)`);
    this.onDirty();
  }

  // Worlds saved before version 12: the RV at the campground and two sports cars (just vehicles,
  // parked wherever there's room near their spots: no blocks change).
  upgradeTo12() {
    for (const c of moreVehicles()) this.spawn(this.addHome(c));
    this.log('Added the RV and two sports cars');
    this.onDirty();
  }

  // ---------- Bodyguards ----------

  // Everybody's land that has bodyguards: [{ owner, key, rect: [x0, z0, x1, z1], guests }].
  guardedLands() {
    const out = [];
    for (const [key, w] of Object.entries(this.wallets)) {
      if (!w.owned?.includes('bodyguards')) continue;
      const land = this.claims.find(c => c.key === key && !c.vacation && !c.isle && !c.permanent);
      if (!land) continue;
      // (Guests on the list, and anyone with a pass for this visit.)
      const visitors = [...(this.passes?.get(key) || [])].filter(([, until]) => until > Date.now()).map(([k]) => k);
      out.push({ owner: land.owner, key, rect: [land.x0, land.z0, land.x1, land.z1], guests: [...new Set([...(w.guests || []), ...visitors])], ...(w.letSkye ? { skye: true } : {}) });
    }
    return out;
  }

  // Where Skye Summers (the reporter) may not go: all the land (main and vacation, and a few
  // blocks round it) of everyone with bodyguards who hasn't ticked her on their guest list.
  noSkyeLands() {
    const out = [];
    for (const [key, w] of Object.entries(this.wallets)) {
      if (!w.owned?.includes('bodyguards') || w.letSkye) continue;
      for (const c of this.claims) if (c.key === key && !c.permanent) out.push([c.x0 - SKYE_AWAY, c.z0 - SKYE_AWAY, c.x1 + SKYE_AWAY, c.z1 + SKYE_AWAY]);
    }
    return out;
  }

  // (Called whenever someone buys them, changes their guest list, or their land changes.)
  updateGuards() {
    const lands = this.guardedLands(), noSkye = this.noSkyeLands();
    const sig = JSON.stringify([lands, noSkye]);
    if (sig === this.guardSig) return;
    this.guardSig = sig;
    this.npcs.noSkye = noSkye;
    this.npcs.syncGuards(lands);
    this.broadcast({ t: 'guards', lands });
    this.broadcast({ t: 'npcs', list: this.npcs.info() });
  }

  // Is this player allowed on this guarded land?
  welcomeOn(land, client) {
    const k = nameKey(client.name);
    return k === land.key || land.guests.includes(k);
  }

  guardedLandAt(x, z) {
    return this.guardedLands().find(l => x >= l.rect[0] && x < l.rect[2] + 1 && z >= l.rect[1] && z < l.rect[3] + 1) || null;
  }

  // Every second: visit passes running out, owners who didn't answer, and doors to slam shut.
  updateGuardThings() {
    const now = Date.now();
    let changed = false;
    for (const [owner, pass] of this.passes) {
      for (const [k, until] of pass) if (until <= now) {
        pass.delete(k);
        this.unwelcomed.set(`${k}|${owner}`, now);
        changed = true;
      }
      if (!pass.size) this.passes.delete(owner);
    }
    if (changed) this.updateGuards();
    for (const req of [...this.guardAsks.values()]) {
      if (req.until > now) continue;
      this.guardAsks.delete(req.id);
      this.askWait.set(`${req.fromKey}|${req.owner}`, now + ASK_AGAIN);
      this.guardTell(req, `🤷 No answer, ${req.fromName}. Try again later!`, 'none');
      this.clientNamed(req.owner)?.send({ t: 'guard_request_gone', id: req.id });
    }
    for (const sl of this.slams.filter(sl => sl.at <= now)) {
      this.slams.splice(this.slams.indexOf(sl), 1);
      this.slamDoor(sl);
    }
  }

  clientNamed(key) {
    return [...this.clients.values()].find(c => c.joined && nameKey(c.name) === key) || null;
  }

  // A bodyguard (of this land) tells whoever asked to come in how it went.
  guardTell(req, text, answer) {
    const guard = this.npcs.list.find(n => n.id === req.guard) || this.npcs.list.find(n => n.def.land === req.owner);
    if (guard) {
      this.npcs.act(guard, NPC_ACT.wave, 1.5);
      this.npcs.say(guard, text, true);
    }
    this.clients.get(req.from)?.send({ t: 'guard_reply', answer, owner: req.ownerName });
  }

  // Someone who isn't welcome opened a door on guarded land: a bodyguard shuts it again.
  slamDoor({ x, y, z, key }) {
    const get = (a, b, c) => this.get(a, b, c);
    const d = doorAt(get, x, y, z);
    if (!d || !(blockMeta(itemOf(this.get(x, d.lo, z))) & DOOR_OPEN)) return;
    const guard = this.npcs.list.filter(n => n.def.land === key).sort((a, b) => Math.hypot(a.pos[0] - x, a.pos[2] - z) - Math.hypot(b.pos[0] - x, b.pos[2] - z))[0];
    if (d.garage) {
      if (guard) this.npcs.say(guard, '🚧 Hey! That\'s the boss\'s garage!', true);
      return;
    }
    const cells = [];
    for (let yy = d.lo; yy <= d.hi; yy++) {
      const v = toggleDoorValue(this.get(x, yy, z));
      this.world.set(blockKey(x, yy, z), v);
      cells.push(x, yy, z, v);
    }
    this.broadcast({ t: 'many', cells });
    this.broadcast({ t: 'fx', kind: 'slam', x: x + 0.5, y: d.lo + 1, z: z + 0.5 });
    this.onDirty();
    if (guard) {
      this.npcs.face(guard, x + 0.5, z + 0.5);
      this.npcs.say(guard, pickOne(['🚪 *SLAM!* Guests only!', '🚪 *SLAM!* Nope! 🕶️', '🚪 *SLAM!* Ask first! 🔔']), true);
    }
  }

  // ---------- The weather ----------

  // Now and then a shower of rain (everyone gets the same weather). rain: how hard (0 when dry).
  updateWeather(dt) {
    const w = (this.weather ??= { rain: 0, left: between(RAIN_CALM) });
    w.left -= dt;
    if (w.left > 0) return;
    this.setRain(w.rain ? 0 : 0.55 + Math.random() * 0.45);
  }

  setRain(rain) {
    const w = (this.weather ??= { rain: 0, left: 0 });
    const was = w.rain;
    w.rain = rain;
    w.left = between(rain ? RAIN_SHOWER : RAIN_CALM);
    const snow = this.snowing(); // (in winter it snows instead)
    this.broadcast({ t: 'weather', rain, snow });
    if (rain && !was) {
      this.log(snow ? 'It\'s snowing' : 'It\'s raining');
      this.npcs.breaking(snow ? 'This just in: it\'s SNOWING in BuildZone! Snowball fight! ❄️⛄' : rain > 0.85 ? 'BREAKING NEWS: a big rainstorm over BuildZone! Head indoors, everybody! ⛈️' : 'This just in: it\'s raining in BuildZone! Don\'t forget your umbrella! ☔');
    } else if (!rain && was) {
      this.npcs.breaking(snow ? 'The snow has stopped. Time to build a snowman! ⛄' : 'The rain has stopped! Look up: is that a rainbow? 🌈');
    }
  }

  // Worlds saved before version 13: elevators in the skyscrapers (instead of their ladders, where
  // they're just as they were built and nobody's claimed them), the Secret Agency's base out in
  // the south-east (on empty land nobody's claimed), its three TOP SECRET files (in empty spots),
  // and Agent Shadow on the town square. Nothing anyone built is touched.
  upgradeTo13() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const each = fn => {
      for (const [k, v] of [...this.world]) {
        const [x, y, z] = k.split(',').map(Number);
        fn(x, y, z, v);
      }
    };
    const townLand = (x, z) => {
      const c = claimAt(this.claims, x, z);
      return !c || c.permanent; // (nobody's, or the town's own: the lodge, the quarry…)
    };
    const lifts = elevatorTowers({ each, get, set, canUse: townLand });
    const base = buildSecretBase({ get, set, canUse: this.freeLand() });
    if (base) {
      this.claims.push(base.claim);
      for (const [x, y, z, text] of base.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    }
    this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...(base?.places || {}), agent: AGENT_SPOT };
    this.places.files = hideSecretFiles({ get, set, canUse: townLand, places: this.places });
    this.log(`Added elevators to ${lifts} towers, the Secret Agency's base (${base ? `${base.count} blocks` : 'no room for it'}) and ${this.places.files.length} TOP SECRET files`);
    this.onDirty();
  }

  // Worlds saved before version 14: two gas stations, each with a car wash, by the roads out of
  // town (on empty land nobody's claimed). Nothing anyone built is touched.
  upgradeTo14() {
    const gas = buildGasStations({
      get: (x, y, z) => this.get(x, y, z),
      set: (x, y, z, v) => {
        if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
      },
      canUse: this.freeLand(),
    });
    this.claims.push(...gas.claims);
    for (const [x, y, z, text] of gas.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...gas.places };
    this.log(`Added ${gas.claims.length} gas stations with car washes (${gas.count} blocks)`);
    this.onDirty();
  }

  // Worlds saved before version 15: the Garden Center, the Toy Box and the Pet Shop by the roads
  // out of town (on empty land nobody's claimed), and residents in some of the town's houses.
  upgradeTo15() {
    const get = (x, y, z) => this.get(x, y, z);
    const shops = buildShops({
      get,
      set: (x, y, z, v) => {
        if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
      },
      canUse: this.freeLand(),
    });
    this.claims.push(...shops.claims);
    for (const [x, y, z, text] of shops.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    const each = fn => {
      for (const [k, v] of this.world) {
        const [x, y, z] = k.split(',').map(Number);
        fn(x, y, z, v);
      }
    };
    const homes = findHomes({ each, get, canUse: (x, z) => !claimAt(this.claims, x, z) });
    this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...shops.places, ...Object.fromEntries(homes.map((h, i) => [`home${i + 1}`, h])) };
    this.log(`Added ${shops.built.length} stores (${shops.built.join(', ')}) and ${homes.length} residents`);
    this.onDirty();
  }

  // Worlds saved before version 16: the weather station (Stormy makes it rain tacos) and the
  // Build Park (one of each of the newer things to build). Only on empty land nobody's claimed.
  upgradeTo16() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const weather = buildWeatherStation({ get, set, canUse: this.freeLand() });
    if (weather) {
      this.claims.push(weather.claim);
      for (const [x, y, z, text] of weather.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    }
    const park = buildBuildPark({ get, set, canUse: this.freeLand() });
    for (const [x, y, z, text] of park?.signs || []) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), weather: weather?.place || null, buildpark: park?.place || null };
    this.log(`Added the weather station (${weather ? 'yes' : 'no room'}) and the Build Park (${park ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 17: the world's twice as big now (1280 x 1280, and twice as tall).
  // The outer lands all round: the Outer Loop road and the roads out to it, the bay on south to a
  // far shore, trees and meadows. Only onto empty land nobody owns (nothing of the old world is
  // touched: it's all past the old edge, but for the roads out to the Outer Loop).
  upgradeTo17() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const outer = buildOuterLands({ get, set, canUse: this.freeLand(), canPave: (x, z) => !claimAt(this.claims, x, z) });
    for (const [x, y, z, text] of outer.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    this.log(`The world grew to 1280 x 1280: added the outer lands (${outer.count} blocks)`);
    this.onDirty();
  }

  // ---------- Hunger ----------

  // Eating something from your lunchbox: it fills you up (twice as much with the Foodie Club's
  // badge), and counts for the Foodie Club.
  eatFood(client, food) {
    const w = this.wallet(client);
    w.pantry[food]--;
    if (!w.pantry[food]) delete w.pantry[food];
    this.feed(client, FOODS[food].fill * (this.perk(client, 'foodie') ? 2 : 1)); // (the Foodie Club's badge: twice as filling)
    if (!w.ate.includes(food)) w.ate.push(food);
    this.progress(client, 'foodie', 'eat');
    this.progress(client, 'foodie', 'kinds', w.ate.length, true);
    this.sendWallet(client);
    client.send({ t: 'ate', food });
    this.broadcast({ t: 'fx', kind: 'eat', id: client.id, food }, client);
    this.onDirty();
  }

  // Fill them up a bit (and tell them how full they are).
  feed(client, amount) {
    const w = this.wallet(client);
    w.hunger = Math.min(HUNGER_FULL, (w.hunger ?? HUNGER_FULL) + amount);
    client.send({ t: 'hunger', h: Math.round(w.hunger) });
  }

  // Every few seconds: everyone playing gets a little hungrier (not while asleep).
  updateHunger(secs) {
    const per = HUNGER_FULL / (HUNGER_MINUTES * 60) * secs;
    let any = false;
    for (const c of this.clients.values()) {
      if (!c.joined || c.flags & 1) continue;
      any = true;
      const w = this.wallet(c), was = Math.round(w.hunger ?? HUNGER_FULL);
      w.hunger = Math.max(0, (w.hunger ?? HUNGER_FULL) - per);
      if (Math.round(w.hunger) !== was) c.send({ t: 'hunger', h: Math.round(w.hunger) });
    }
    return any;
  }

  // The stores out on the Outer Loop (only these: by id), for saved worlds.
  addOuterShops(only) {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const shops = buildOuterShops({ get, set, canUse: this.freeLand(), only });
    this.claims.push(...shops.claims);
    for (const [x, y, z, text] of shops.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...shops.places };
    return shops.built;
  }

  // Worlds saved before version 18: FreshMart Grocery, out on the Outer Loop (food!).
  upgradeTo18() {
    const built = this.addOuterShops(['grocery']);
    this.log(`Added FreshMart Grocery (${built.length ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 19: Casa Fiesta (the Mexican restaurant) and Snip & Style (the
  // hair salon), out on the Outer Loop.
  upgradeTo19() {
    const built = this.addOuterShops(['fiesta', 'salon']);
    this.log(`Added Casa Fiesta and Snip & Style (${built.join(', ') || 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 20: the church, out on the Outer Loop.
  upgradeTo20() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const church = buildChurch({ get, set, canUse: this.freeLand() });
    if (church) {
      this.claims.push(church.claim);
      for (const [x, y, z, text] of church.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), church: church.place };
    }
    this.log(`Added the church (${church ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 21: the airport (and its airplanes), out by the Outer Loop.
  upgradeTo21() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const airport = buildAirport({ get, set, canUse: this.freeLand() });
    if (airport) {
      this.claims.push(airport.claim);
      for (const [x, y, z, text] of airport.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), airport: airport.place };
      for (const c of airport.cars) this.spawn(this.addHome(c));
    }
    this.log(`Added the airport (${airport ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 22: Sky Tower and Cloud Tower, the two big new skyscrapers.
  upgradeTo22() {
    const get = (x, y, z) => this.get(x, y, z);
    const ours = new Set(); // (only ever onto empty spots, or what we've just put there ourselves)
    const set = (x, y, z, v) => {
      const k = blockKey(x, y, z);
      if (!inBounds(x, y, z) || !v || (this.world.has(k) && !ours.has(k))) return;
      this.world.set(k, v);
      ours.add(k);
    };
    const { towers } = buildOuterTowers({ get, set, canUse: this.siteLand() });
    if (towers.length) this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), skytowers: { x: towers[0].x, z: towers[0].z, towers } };
    this.log(`Added the skyscrapers (${towers.map(t => t.name).join(', ') || 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 23: Friendship Park.
  upgradeTo23() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const park = buildPark({ get, set, canUse: this.siteLand() });
    if (park) {
      this.claims.push(park.claim);
      for (const [x, y, z, text] of park.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), park: park.place };
    }
    this.log(`Added Friendship Park (${park ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 24: the Loop Express (its pillars and ticket machines). (Later
  // upgrades call addTrainStops again, so new places get stops too.)
  upgradeTo24() {
    this.addTrainStops();
    this.log(`Added the Loop Express (${this.places?.train?.stations?.length || 0} stations)`);
    this.onDirty();
  }

  // Worlds saved before version 25: Fun Land (and a train stop by it).
  upgradeTo25() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const fun = buildFunLand({ get, set, canUse: this.siteLand() });
    if (fun) {
      this.claims.push(fun.claim);
      for (const [x, y, z, text] of fun.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...fun.places };
      for (const c of fun.cars) this.spawn(this.addHome(c));
      this.addTrainStops();
    }
    this.log(`Added Fun Land (${fun ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 26: the zoo (and a train stop by it).
  upgradeTo26() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const zoo = buildZoo({ get, set, canUse: this.siteLand() });
    if (zoo) {
      this.claims.push(zoo.claim);
      for (const [x, y, z, text] of zoo.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...zoo.places };
      this.addTrainStops();
    }
    this.log(`Added the zoo (${zoo ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 27: the fire station (its fire trucks, and a train stop).
  upgradeTo27() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const fs = buildFireStation({ get, set, canUse: this.siteLand() });
    if (fs) {
      this.claims.push(fs.claim);
      for (const [x, y, z, text] of fs.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...fs.places };
      for (const c of fs.cars) this.spawn(this.addHome(c));
      this.addTrainStops();
    }
    this.log(`Added the fire station (${fs ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // A fire breaks out on a road somewhere in town (not by anyone, and nothing really burns).
  startFire() {
    for (let tries = 0; tries < 200; tries++) {
      const x = Math.floor(Math.random() * 400) - 200, z = Math.floor(Math.random() * 400) - 200;
      if (blockId(itemOf(this.get(x, 0, z))) !== 22) continue; // (on a road: a fire truck can get there)
      let open = true;
      for (let y = 1; y < 10 && open; y++) if (this.get(x, y, z)) open = false;
      if (!open) continue;
      const f = { id: this.nextFire++, x: x + 0.5, z: z + 0.5, hp: 100, until: Date.now() + FIRE_LIFE * 1000 };
      this.fires.push(f);
      this.sendFires();
      return f;
    }
    return null;
  }

  sendFires() {
    this.broadcast({ t: 'fires', list: this.fires.map(({ id, x, z, hp }) => ({ id, x, z, hp: Math.round(hp) })) });
  }

  // Worlds saved before version 28: the Loop Express's second track (the trains go both ways
  // now) and its stations (platforms and stairs, instead of ticket machines).
  upgradeTo28() {
    this.addTrainStops();
    this.log(`Added the Loop Express's second track and stations (${this.places?.train?.stations?.length || 0})`);
    this.onDirty();
  }

  // Worlds saved at version 28: the stations' platforms had concrete down the middle, which made
  // Build Book beds with their yellow edges. They become stone (just our own blocks, there).
  upgradeTo29() {
    const fixed = fixPlatforms({ get: (x, y, z) => this.get(x, y, z), set: (x, y, z, v) => this.world.set(blockKey(x, y, z), v), stations: this.places?.train?.stations });
    this.log(`Fixed the train stations' platforms (${fixed} blocks)`);
    this.onDirty();
  }

  // Worlds saved before version 30: a Sky Cub (slow, for sightseeing) and a jet (fast), parked
  // in the airport's hangars. (Just vehicles: no blocks change.)
  upgradeTo30() {
    // (Not if they're there already: a world that got its airport just now has them.)
    const have = [...this.homes.values()].some(h => h.kind === 'cub' || h.kind === 'jet');
    const planes = have ? [] : hangarPlanes(this.places?.airport);
    for (const c of planes) this.spawn(this.addHome(c));
    this.log(`Parked a Sky Cub and a jet in the airport's hangars (${planes.length})`);
    this.onDirty();
  }

  // Worlds saved before version 31: two of the airplanes on the apron were parked right in front
  // of the hangars' doors (so the Sky Cub and the jet couldn't get out). Their spots move along
  // the apron, out of the way, and the planes with them (if they're sitting there, parked).
  upgradeTo31() {
    const moves = planesOutOfTheWay(this.places?.airport, [...this.homes.values()]);
    for (const { home, x, z } of moves) {
      const [ox, oz] = [home.x, home.z];
      Object.assign(home, { x, z });
      for (const v of this.vehicles.values()) {
        if (v.home !== home.id || v.driver || Math.hypot(v.x - ox, v.z - oz) > 4) continue;
        Object.assign(v, { x, z, y: home.y, h: home.h });
      }
    }
    this.log(`Moved the airplanes parked in front of the hangars out of the way (${moves.length})`);
    this.onDirty();
  }

  // Worlds saved before version 32: the airport's edges were a strip of Grass blocks, a curb a
  // block high across both ends of the runway (planes running off the end blew up on it). Those
  // Grass blocks go (just them: the ground there is grass anyway).
  upgradeTo32() {
    let n = 0;
    for (const [x, z] of airportCurb(this.places?.airport)) {
      const k = blockKey(x, 0, z);
      if (this.world.get(k) === 1) {
        this.world.delete(k);
        n++;
      }
    }
    this.log(`Flattened the airport's edges (${n} blocks)`);
    this.onDirty();
  }

  // Worlds saved before version 33: the airport's runway was right next to the apron, with no
  // taxiway. It moves out a little way (onto the empty land beyond, if it's empty and nobody's),
  // with a proper taxiway between, links across the grass, and lines and lights. (The airport's
  // claim grows to cover it.)
  upgradeTo33() {
    const ap = this.places?.airport;
    const done = ap && addTaxiway(ap, {
      get: (x, y, z) => this.get(x, y, z),
      set: (x, y, z, v) => inBounds(x, y, z) && this.world.set(blockKey(x, y, z), v),
      del: (x, y, z) => this.world.delete(blockKey(x, y, z)),
      canUse: this.freeLand(),
    });
    if (done) {
      this.places = { ...this.places, airport: done.place };
      const claim = this.claims.find(c => c.key === 'airport');
      if (claim) Object.assign(claim, { x0: Math.min(claim.x0, done.rect[0]), z0: Math.min(claim.z0, done.rect[1]), x1: Math.max(claim.x1, done.rect[2]), z1: Math.max(claim.z1, done.rect[3]) });
    }
    this.log(`Gave the airport a taxiway (${done ? 'yes' : ap?.away ? 'it has one already' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 34: BuildZone Motors (a car dealership, its cars for sale) on
  // empty land by the Outer Loop; and just a few of the town's ordinary cars kept (the ones
  // nobody owns: anyone's own cars aren't touched).
  upgradeTo34() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const dealer = buildDealership({ get, set, canUse: this.siteLand() });
    if (dealer) {
      this.claims.push(dealer.claim);
      for (const [x, y, z, text] of dealer.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...dealer.places };
      for (const c of dealer.cars) this.spawn(this.addHome(c));
      this.addTrainStops();
    }
    // The town's ordinary cars: keep a few (nearest the middle of town), and send the rest away
    // (not anyone's own, and not one somebody's in).
    const town = [...this.homes.values()].filter(h => h.kind === 'car' && !h.key && !h.dealer);
    const keep = new Set(townCarsToKeep(town));
    let gone = 0;
    for (const home of town) {
      if (keep.has(home)) continue;
      const v = [...this.vehicles.values()].find(o => o.home === home.id);
      if (v && (v.driver || v.passengers.length || v.key)) continue;
      if (v) this.vehicles.delete(v.id);
      this.homes.delete(home.id);
      this.respawns = this.respawns.filter(r => r.home !== home.id);
      gone++;
    }
    this.log(`Opened BuildZone Motors (${dealer ? 'yes' : 'no room'}), and ${gone} of the town's cars went to it`);
    this.onDirty();
  }

  // Worlds saved before version 36: Sunny Acres Farm (its tractors, and a train stop by it).
  upgradeTo36() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const farm = buildFarm({ get, set, canUse: this.siteLand() });
    if (farm) {
      this.claims.push(farm.claim);
      for (const [x, y, z, text] of farm.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...farm.places };
      for (const c of farm.cars) this.spawn(this.addHome(c));
      this.addTrainStops();
    }
    this.log(`Added Sunny Acres Farm (${farm ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 37: Thunder Raceway, the go-kart track (its karts, a train stop).
  upgradeTo37() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const track = buildRaceway({ get, set, canUse: this.siteLand() });
    if (track) {
      this.claims.push(track.claim);
      for (const [x, y, z, text] of track.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...track.places };
      for (const c of track.cars) this.spawn(this.addHome(c));
      this.addTrainStops();
    }
    this.log(`Added Thunder Raceway (${track ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 38: the Space Center (and a train stop by it).
  upgradeTo38() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const space = buildSpaceCenter({ get, set, canUse: this.siteLand() });
    if (space) {
      this.claims.push(space.claim);
      for (const [x, y, z, text] of space.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...space.places };
      this.addTrainStops();
    }
    this.log(`Added the Space Center (${space ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 39: BuildZone Stadium (and a train stop by it).
  upgradeTo39() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const stadium = buildStadium({ get, set, canUse: this.siteLand() });
    if (stadium) {
      this.claims.push(stadium.claim);
      for (const [x, y, z, text] of stadium.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...stadium.places };
      this.addTrainStops();
    }
    this.log(`Added the stadium (${stadium ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 40: Putt Putt Paradise, the mini golf course (and a train stop).
  upgradeTo40() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const golf = buildMiniGolf({ get, set, canUse: this.siteLand() });
    if (golf) {
      this.claims.push(golf.claim);
      for (const [x, y, z, text] of golf.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...golf.places };
      this.addTrainStops();
    }
    this.log(`Added the mini golf course (${golf ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 41: Ramp City Skate Park (its boards and bikes, a train stop).
  upgradeTo41() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const park = buildSkatePark({ get, set, canUse: this.siteLand() });
    if (park) {
      this.claims.push(park.claim);
      for (const [x, y, z, text] of park.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...park.places };
      for (const c of park.cars) this.spawn(this.addHome(c));
      this.addTrainStops();
    }
    this.log(`Added the skate park (${park ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 42: BuildZone Hospital (its ambulances, a train stop).
  upgradeTo42() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const hospital = buildHospital({ get, set, canUse: this.siteLand() });
    if (hospital) {
      this.claims.push(hospital.claim);
      for (const [x, y, z, text] of hospital.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...hospital.places };
      for (const c of hospital.cars) this.spawn(this.addHome(c));
      this.addTrainStops();
    }
    this.log(`Added the hospital (${hospital ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 43: BuildZone Elementary (its school bus, a train stop).
  upgradeTo43() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const school = buildSchool({ get, set, canUse: this.siteLand() });
    if (school) {
      this.claims.push(school.claim);
      for (const [x, y, z, text] of school.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...school.places };
      for (const c of school.cars) this.spawn(this.addHome(c));
      this.addTrainStops();
    }
    this.log(`Added the school (${school ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Your very own skateboard or BMX bike, from Sporty Sam's at the mall: it rolls out beside you,
  // yours to keep (like a car from BuildZone Motors).
  buyRide(client, item, price) {
    const kind = SHOP_TOOLS[item].vehicle, w = this.wallet(client), key = nameKey(client.name);
    const reply = text => client.send({ t: 'chat', system: true, text });
    if (this.ownedVehicles(key).length >= MAX_OWNED_VEHICLES) return reply(`🔑 You have ${MAX_OWNED_VEHICLES} vehicles already! Sell one first: ⏸ 🔑 My vehicles.`);
    if (w.coins < price) return reply(`🪙 You need ${price} 🪙 for that.`);
    const [x, y, z] = client.pos, spec = VEHICLES[kind];
    const color = ['#e53935', '#1e88e5', '#43a047', '#8e24aa', '#ff7043', '#fdd835', '#f5f5f5'][Math.floor(Math.random() * (spec.flying ? 7 : 5))];
    // (Where it rolls out: beside you; an airplane or a helicopter, out on the airport's apron,
    // nose toward the runway.)
    const frame = spec.flying && airportFrame(this.places?.airport);
    // (A Chinook's too long to stand across the apron, with the terminal behind it: it stands along
    // it, nose to the end, so there's room to drive up its ramp.)
    const spots = frame && spec.easy ? CHINOOK_SPOTS.map(([u, way]) => {
      const [x0, z0] = frame.pos(u, 23.5), [x1, z1] = frame.pos(u + way, 23.5);
      return [x0, z0, Math.atan2(x0 - x1, z0 - z1)];
    }) : frame ? AIRCRAFT_SPOTS.map(u => [...frame.pos(u, 23.5), frame.h]) : [[Math.floor(x) + 2, Math.floor(z), 0]];
    // (Spots with nothing parked on them first: an airplane is 7 to 10 blocks across, so it can
    // overlap one parked at the next spot along. Since v0.79.)
    const size = sp => Math.max(sp.length, sp.width);
    const clear = ([sx, sz]) => [...this.vehicles.values()].every(v => !VEHICLES[v.kind] || Math.abs(v.y) > 3 || Math.hypot(v.x - sx, v.z - sz) > (size(spec) + size(VEHICLES[v.kind])) / 2);
    spots.sort((a, b) => clear(b) - clear(a));
    let home = null, v = null;
    for (const [sx, sz, h] of spec.easy ? spots.filter(clear) : spots) { // (a Chinook: only with nothing in the way)
      home = this.addHome({ kind, color, x: sx, y: frame ? 0 : Math.max(0, Math.floor(y)), z: sz, h, owner: client.name, key, paid: price });
      if ((v = this.spawn(home))) break;
      this.homes.delete(home.id);
      home = null;
    }
    if (!home) return reply(frame ? '✈️ The apron is full right now! Try again in a little while.' : '🛹 No room here! Step somewhere roomier and try again.');
    w.coins -= price;
    this.sendWallet(client);
    // (Everybody sees it roll out. Before v1.31 nobody did, not even its owner, till they joined
    // again: it was there all along, but it looked like they'd paid for nothing.) And the buyer
    // gets an arrow to it (main.js: 🔑 Find your new …).
    this.broadcast({ t: 'car', car: publicVehicle(v) });
    this.broadcast({ t: 'fx', kind: 'sparkle', x: v.x, y: v.y + 2, z: v.z });
    client.send({ t: 'car_find', id: v.id, bought: true });
    reply(frame ? `${spec.plane ? '✈️' : '🚁'} Your ${spec.name} is waiting for you out on the apron, by the runway! Only you can fly it. 🛫` : `${kind === 'bmx' ? '🚲' : '🛹'} It's yours! Hop on (E) and hit the ramps!`);
    this.log(`${client.name} bought a ${spec.name}`);
    if (frame) this.npcs.headline(`${client.name} just bought their very own ${spec.name}! Look up in the sky! ${spec.plane ? '✈️' : '🚁'}`);
    this.onDirty();
  }

  // Worlds saved before version 44: BuildZone Mall (and a train stop by it).
  upgradeTo44() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const mall = buildMall({ get, set, canUse: this.siteLand() });
    if (mall) {
      this.claims.push(mall.claim);
      for (const [x, y, z, text] of mall.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...mall.places };
      this.addTrainStops();
    }
    this.log(`Added the mall (${mall ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 45: the Starlight Cinema (and a train stop by it).
  upgradeTo45() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const cinema = buildCinema({ get, set, canUse: this.siteLand() });
    if (cinema) {
      this.claims.push(cinema.claim);
      for (const [x, y, z, text] of cinema.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...cinema.places };
      this.addTrainStops();
    }
    this.log(`Added the cinema (${cinema ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 46: Castle Brightstone (and a train stop by it).
  upgradeTo46() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const castle = buildCastle({ get, set, canUse: this.siteLand() });
    if (castle) {
      this.claims.push(castle.claim);
      for (const [x, y, z, text] of castle.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...castle.places };
      this.addTrainStops();
    }
    this.log(`Added the castle (${castle ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 53: the two Tunnel Borers by Big Rock Quarry (just vehicles,
  // parked wherever there's room near their spots: no blocks change). Not on anybody's land.
  // Worlds saved before version 57: Misty Mountain (its waterfall, the cave behind it, and a path
  // to it), on empty land nobody owns.
  // Worlds saved before version 59: the trains go underground (a subway, since v1.4). The old
  // line up on pillars comes down (only our own blocks, exactly as we put them, on land nobody
  // owns), and stations are dug under the ground, with stairs up to the street.
  // Worlds saved before version 60: the subway stations' insides. A world that got its subway
  // from upgradeTo59 (rather than from the world maker) never got the stairs down, the benches,
  // the posts, the lamps or the name signs: everything below the street was skipped. Put back,
  // only into the stations' own open space underground (where nobody can build), only where
  // empty.
  // Worlds saved before version 61: Trendy Threads, the clothes shop upstairs at the mall
  // (mall.js). Only into empty spots in the mall (the town's own land).
  // Worlds saved before version 62 didn't keep track of stray builds (strays.js): the little
  // bunches of building blocks out on nobody's land, away from the town's places, count from now.
  // (Nothing changes now: they only fade if they're left alone for days.)
  // Worlds saved before version 63: the Splash Pool had no water. When upgradeTo54 added it, the
  // beach's sand went down first over the whole site, so everything else at ground level (the
  // water, the pool's edge, the bottoms of the diving board and the lifeguard tower, the
  // umbrellas, hot tubs and tiki torches) could only go into empty spots, and there were none.
  // Now it's laid again: into empty spots, and over the beach's own sand where something else
  // goes. Only on the pool's own land, so nothing anyone built is touched.
  upgradeTo63() {
    const rect = this.places?.pool?.rect;
    let n = 0;
    if (Array.isArray(rect) && this.claims.some(c => c.key === 'pool'))
      layPool((x, y, z, v) => {
        const wx = rect[0] + x, wz = rect[1] + z, k = blockKey(wx, y, wz), was = this.world.get(k) || 0;
        if (!v || !inBounds(wx, y, wz) || claimAt(this.claims, wx, wz)?.key !== 'pool' || was === v) return;
        if (was && !(y === 0 && was === POOL_SAND)) return;
        this.world.set(k, v);
        n++;
      });
    this.log(`Mended the Splash Pool (${n} blocks)`);
    this.onDirty();
  }

  // Worlds saved before version 64: an aircraft (or skateboard, or BMX) bought from the hangar
  // (or Sporty Sam's) never showed up for anyone till they joined again (buyRide didn't tell
  // anybody it was there). On the town's own server, one player who bought a Sky Cub that way
  // sold it back for half: they get the other half back. (Everyone else who bought one still has
  // it: it's there now, and 🔑 My vehicles points the way.) Only coins: nothing in the world.
  upgradeTo64() {
    let n = 0;
    for (const [key, coins] of Object.entries(AIRCRAFT_REFUNDS)) {
      const w = this.wallets[key];
      if (!w) continue;
      w.coins += coins;
      n++;
    }
    this.log(`Paid back ${n} aircraft that never showed up`);
    this.onDirty();
  }

  // Worlds saved before version 65: the heliport with the Chinook on it (on empty land nobody
  // owns), and the secret hangar under the Secret Agency's base with the Nighthawk in it (only
  // into empty spots, under the base's own land).
  upgradeTo65() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, Math.max(0, y), z) && y >= TUNNEL_BOTTOM && v && !this.world.has(blockKey(x, y, z))) this.world.set(blockKey(x, y, z), v);
    };
    // (Not over a hole or a tunnel anyone's dug.)
    const land = this.siteLand(), dug = new Set(this.holes.keys());
    for (const k of this.tunnels) dug.add(k.split(',').filter((_, i) => i !== 1).join());
    const heliport = this.places?.heliport ? null : buildHeliport({ get, set, canUse: (x, z) => land(x, z) && !dug.has(`${x},${z}`) });
    if (heliport) {
      this.claims.push(heliport.claim);
      this.places = { ...this.places, heliport: heliport.place };
    }
    const base = this.places?.base, hangar = !base || base.hangar ? null : buildHangar({ get, set, base });
    if (hangar) this.places = { ...this.places, base: { ...base, hangar: hangar.hangar } };
    for (const made of [heliport, hangar]) {
      if (!made) continue;
      for (const [x, y, z, text] of made.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.spawn(this.addHome(made.car));
    }
    this.log(`Added the heliport (${heliport ? 'yes' : 'no room'}) and the secret hangar (${hangar ? 'yes' : 'no base'})`);
    this.onDirty();
  }

  // Worlds saved before version 66: three roads out of town had a two-block gap across them (see
  // paveSeams): paved, where it's still empty ground nobody owns, so the gas trucks can get by.
  upgradeTo66() {
    const n = paveSeams({
      get: (x, y, z) => this.get(x, y, z),
      set: (x, y, z, v) => this.world.set(blockKey(x, y, z), v),
      canUse: (x, z) => !claimAt(this.claims, x, z) && !this.holes.has(`${x},${z}`),
    });
    this.log(`Paved the gaps in the roads out of town (${n} blocks)`);
    this.onDirty();
  }

  // Worlds saved before version 67: BuildZone International, by the airport (on empty land nobody
  // owns), and Paradise Island, out at sea where there's never been anything.
  upgradeTo67() {
    const get = (x, y, z) => this.get(x, y, z), airport = this.places?.airport;
    // (Planned first, then put in the empty spots: it's built in layers, and the doors, the carpet
    // and the desks go where a wall or the floor was.)
    const plan = new Map(), set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) plan.set(blockKey(x, y, z), v);
    };
    const land = this.siteLand(), near = airport ? [airport.x, airport.z] : [200, 200];
    const intl = this.places?.intlair ? null : buildIntlTerminal({ get, set, near, canUse: (x, z) => land(x, z) && !this.holes.has(`${x},${z}`) });
    const isle = intl && buildIsle({ set });
    for (const [k, v] of plan) if (!this.world.has(k)) this.world.set(k, v);
    for (const made of [intl, isle]) {
      if (!made) continue;
      this.claims.push(made.claim);
      this.places = { ...this.places, ...made.places };
      for (const [x, y, z, text] of made.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      for (const car of made.cars || []) this.spawn(this.addHome(car));
    }
    this.log(`Added BuildZone International and Paradise Island (${isle ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Version 67 left both terminals sealed up in worlds that already existed: only the first layer
  // of each spot was built, so no doors, carpet, desks or gate. Put right wherever it's still just
  // as that left it. (The terminals are the town's own land, and nobody else's.)
  // And the old elevated train's leftovers go (see tidyStations in train.js).
  upgradeTo68(gen) {
    let n = 0;
    for (const key of ['intlair', 'isle_air']) {
      const place = this.places?.[key];
      if (!place?.origin) continue;
      const { first, last } = terminalLayers(place, key === 'isle_air');
      for (const [k, v] of last) {
        if (first.get(k) === v || this.world.get(k) !== first.get(k)) continue;
        this.world.set(k, v);
        n++;
      }
    }
    this.log(`Opened up the airport terminals (${n} blocks)`);
    const made = new Map(gen.blocks.map(([x, y, z, v]) => [blockKey(x, y, z), v]));
    const left = tidyStations({
      world: this.world, stations: this.places?.train?.stations,
      get: (x, y, z) => this.world.get(blockKey(x, y, z)) || 0,
      set: (x, y, z, v) => this.world.set(blockKey(x, y, z), v),
      remove: (x, y, z) => {
        const k = blockKey(x, y, z);
        this.world.delete(k);
        this.paints.delete(k);
        this.signs.delete(k);
      },
      land: (x, z) => {
        const c = claimAt(this.claims, x, z);
        return !c ? 'free' : c.permanent && /^subway\d+$/.test(c.key) ? 'subway' : null;
      },
      town: (k, v) => made.get(k) === v,
      mine: k => this.strays.map.has(k),
    });
    this.log(`Cleared what was left of the old elevated train (${left} blocks)`);
    this.onDirty();
  }

  // Worlds saved before version 69: Paradise Market, three stores by the island's airport (on land
  // that's empty and nobody's).
  upgradeTo69() {
    const cars = [...this.homes.values(), ...this.vehicles.values()];
    const made = this.places?.isle_air && !this.places.shop_tiki && buildMarket({
      get: (x, y, z) => this.get(x, y, z),
      set: (x, y, z, v) => {
        if (inBounds(x, y, z) && !this.world.has(blockKey(x, y, z))) this.world.set(blockKey(x, y, z), v);
      },
      canUse: (x, z) => !claimAt(this.claims, x, z) && !this.holes.has(`${x},${z}`) && cars.every(c => Math.hypot(c.x - x, c.z - z) > 4),
    });
    if (made) {
      this.claims.push(...made.claims);
      for (const [x, y, z, text] of made.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...this.places, ...made.places };
    }
    this.log(`Added Paradise Market (${made ? made.claims.length : 0} stores)`);
    this.onDirty();
  }

  // Worlds saved before version 70: the Bus Depot, with its two city buses (on empty land nobody
  // owns, by a road).
  upgradeTo70() {
    const land = this.siteLand(), dug = new Set(this.holes.keys()), cars = [...this.homes.values(), ...this.vehicles.values()];
    for (const k of this.tunnels) dug.add(k.split(',').filter((_, i) => i !== 1).join());
    const depot = this.places?.busdepot ? null : buildBusDepot({
      get: (x, y, z) => this.get(x, y, z),
      set: (x, y, z, v) => {
        if (inBounds(x, y, z) && v && !this.world.has(blockKey(x, y, z))) this.world.set(blockKey(x, y, z), v);
      },
      canUse: (x, z) => land(x, z) && !dug.has(`${x},${z}`) && cars.every(c => Math.hypot(c.x - x, c.z - z) > 5),
    });
    if (depot) {
      this.claims.push(depot.claim);
      this.places = { ...this.places, busdepot: depot.place };
      for (const [x, y, z, text] of depot.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      for (const c of depot.cars) this.spawn(this.addHome(c));
    }
    this.log(`Added the Bus Depot (${depot ? 'yes' : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 71: the Salt Lake Temple on its hill, its parking lot and the roads to it.
  upgradeTo71() {
    if (!this.places?.temple) this.raiseTemple();
  }

  // Versions 71 to 73 had it by the lake, too close to the road: it moves out to the open plain northwest
  // of town. What's taken down is only the temple's: its own land (nobody could build there), and its
  // road or footpath. The land goes back to how it was. Wild trees, vehicles, and anything anybody's
  // built stay right where they are.
  upgradeTo74(gen, data) {
    if (this.places?.temple && data.version >= 71) this.raiseTemple({ cars: this.takeDownTemple(gen, data) });
  }

  // Worlds saved before version 75: somewhere for the gas trucks to park at their stations, beside each
  // (only on empty land nobody owns; with no room there, they use the lane behind the pumps: see gasbay.js).
  upgradeTo75() {
    const land = this.siteLand(), dug = new Set(this.holes.keys()), cars = [...this.vehicles.values()];
    for (const k of this.tunnels) dug.add(k.split(',').filter((_, i) => i !== 1).join());
    let built = 0;
    for (const claim of this.claims.filter(c => /^gas station \d$/.test(c.key))) {
      const key = `gas${claim.key.slice(-1)}`, place = this.places?.[key];
      if (!place || place.bay) continue;
      const made = buildGasBay({
        get: (x, y, z) => this.get(x, y, z),
        set: (x, y, z, v) => this.world.set(blockKey(x, y, z), v),
        canUse: (x, z) => land(x, z) && !dug.has(`${x},${z}`) && cars.every(c => Math.hypot(c.x - x, c.z - z) > 5),
        station: { claim, place },
      });
      this.places = { ...this.places, [key]: { ...place, bay: made.bay } };
      if (!made.claim) continue;
      this.claims.push(made.claim);
      for (const [x, y, z, text] of made.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      built++;
    }
    this.log(`Added parking for the gas trucks (${built} built)`);
    this.onDirty();
  }

  // Takes down the temple, its lot and its road (see upgradeTo74). gen: the world as it's made; data: the
  // save it's from; second: it has the second road (since v1.67). Returns the lot's cars, for the next one.
  takeDownTemple(gen, data, second = false) {
    const old = this.places.temple;
    const lands = this.claims.filter(c => c.key === 'temple' || c.key === 'temple_lot'), [gx, gz] = old.gate;
    const on = (x, z, more = 0) => lands.some(c => x >= c.x0 - more && x <= c.x1 + more && z >= c.z0 - more && z <= c.z1 + more);
    const near = (x, z) => on(x, z, 3) || (Math.abs(x - gx) < 230 && Math.abs(z - gz) < 230);
    const was = new Map(); // (how the land there was made)
    for (const [x, y, z, v] of gen.blocks) if (near(x, z)) was.set(blockKey(x, y, z), v);
    const gone = new Set(), take = k => {
      this.world.delete(k);
      this.signs.delete(k);
      this.paints.delete(k);
      this.paints.delete(`${k}|f`);
      gone.add(k);
    };
    const free = k => !this.strays.map.has(k) && !this.paints.has(k) && !this.paints.has(`${k}|f`); // (not somebody's)
    const claimed = (x, z) => this.claims.some(c => !lands.includes(c) && x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1);
    // The road: what joins onto its land and isn't the town's own, or anybody's.
    const seen = new Set(), next = [];
    for (const c of lands) {
      for (let x = c.x0; x <= c.x1; x++) next.push([x, c.z0 - 1], [x, c.z1 + 1]);
      for (let z = c.z0; z <= c.z1; z++) next.push([c.x0 - 1, z], [c.x1 + 1, z]);
    }
    while (next.length) {
      const [x, z] = next.pop(), k = `${x},${z}`, b = blockKey(x, 0, z), v = this.world.get(b);
      if (seen.has(k) || on(x, z) || !near(x, z) || !v || v === was.get(b) || ![22, 23, 24, 55].includes(blockId(v)) || !free(b) || claimed(x, z)) continue;
      seen.add(k);
      next.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
    }
    // What it was, worked out again on paper, as if nothing of it was there yet. (By the road, and for
    // plants, only what's in this is ours: any other tree or flower is somebody's.)
    const lot = lands.find(c => c.key === 'temple_lot'), plan = new Map(), rest = (x, z) => !claimed(x, z);
    const by = (x, z) => on(x, z, 2) || (lot && ((x > lot.x1 && x < gx + 230 && Math.abs(z - gz) < 45) || (second && Math.abs(x - gx - 37) < 45 && Math.abs(z - gz) < 230)));
    const paper = {
      get: (x, y, z) => {
        const k = blockKey(x, y, z), v = this.get(x, y, z);
        return plan.get(k) || (v && by(x, z) && v !== was.get(k) && free(k) ? 0 : v);
      },
      set: (x, y, z, v) => !!v && !paper.get(x, y, z) && !!plan.set(blockKey(x, y, z), v),
      remove: (x, y, z) => plan.delete(blockKey(x, y, z)),
    };
    layTemple(old.rect, paper.set);
    if (lot) buildTempleDrive({ place: old, ...paper, canPave: rest, canUse: rest, second });
    const LOT = [12, 17, 22, 24, 36, 46, 47, 55, 56, 57, SIGN], [hx0, hz0, hx1, hz1] = old.rect;
    // (Is there a tree here that somebody grew? Then it has a trunk of its own, on the ground.)
    const grown = (x, z) => {
      for (let a = x - 3; a <= x + 3; a++) for (let b = z - 3; b <= z + 3; b++) {
        const k = blockKey(a, 0, b), v = this.world.get(k);
        if (v && blockId(v) === 7 && v !== was.get(k) && blockId(plan.get(k) || 0) !== 7) return true;
      }
      return false;
    };
    const ours = [];
    for (const [k, v] of this.world) {
      const [x, y, z] = k.split(',').map(Number);
      if (y < 0 || !by(x, z) || v === was.get(k)) continue;
      const id = blockId(itemOf(v)), same = blockId(plan.get(k) || 0) === id, hill = x >= hx0 && x <= hx1 && z >= hz0 && z <= hz1;
      // (The hill went up where there was nothing but wild things. On the lot there might be somebody's blocks.)
      if (hill ? ![7, 8, 27].includes(id) || same || (y > 0 && !grown(x, z)) : free(k) && (same || (on(x, z) && LOT.includes(id)))) ours.push(k);
    }
    for (const k of ours) take(k);
    for (const k of seen) take(k.replace(',', ',0,'));
    // (Nothing of it to mend, either.)
    if (Array.isArray(data.damaged)) data.damaged = data.damaged.filter(d => !Array.isArray(d) || was.get(blockKey(d[0], d[1], d[2])) === d[3] || !(on(d[0], d[2]) || [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => seen.has(`${d[0] + dx},${d[2] + dz}`))));
    // Whoever's up on the hill comes down to the ground. The lot's own cars come along.
    for (const v of this.vehicles.values()) if (on(Math.floor(v.x), Math.floor(v.z)) && v.y > 0) v.y = 0;
    for (const p of Object.values(this.spots)) if (on(Math.floor(p[0]), Math.floor(p[2])) && p[1] > 0) p[1] = 0;
    const cars = [...this.homes.values()].filter(h => !h.key && !h.dealer && on(Math.floor(h.x), Math.floor(h.z)));
    this.claims = this.claims.filter(c => !lands.includes(c));
    this.places = { ...this.places };
    delete this.places.temple;
    this.log(`Took down the Salt Lake Temple (${gone.size} blocks)`);
    this.onDirty();
    return cars;
  }

  // Builds the temple, its lot and its roads, in empty spots on land nobody owns (see temple.js and
  // templedrive.js). cars: the lot's, if it had some already; near, second: somewhere else, or with just
  // the one road (as it was by the lake: tools/check.mjs).
  raiseTemple({ cars = [], near, second } = {}) {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => inBounds(x, y, z) && v && !this.world.has(blockKey(x, y, z)) && !!this.world.set(blockKey(x, y, z), v);
    const land = this.siteLand(), busy = new Set(this.holes.keys()), parked = [...this.homes.values(), ...this.vehicles.values()].filter(c => !cars.includes(c));
    for (const k of this.tunnels) busy.add(k.split(',').filter((_, i) => i !== 1).join());
    // (And not under anything up in the air.)
    for (const [k, v] of this.world) {
      const [x, y, z] = k.split(',');
      if (+y > 5 && ![7, 8, 87, 89].includes(blockId(v))) busy.add(`${x},${z}`);
    }
    const t = buildTemple({ get, set, near, canUse: (x, z) => land(x, z) && !busy.has(`${x},${z}`) && parked.every(c => Math.hypot(c.x - x, c.z - z) > 5) });
    let drive = null;
    if (t) {
      this.claims.push(t.claim);
      this.places = { ...this.places, temple: t.place };
      const open = (x, z) => !claimAt(this.claims, x, z); // (paving can go over a hole: it heals. See healHoles)
      drive = buildTempleDrive({
        place: t.place, get, set, second,
        remove: (x, y, z) => this.world.delete(blockKey(x, y, z)),
        canPave: open,
        canUse: (x, z) => open(x, z) && !this.holes.has(`${x},${z}`) && parked.every(c => Math.hypot(c.x - x, c.z - z) > 5),
      });
      if (drive) this.claims.push(drive.claim);
      else pavePath(t.place.gate, get, set, this.freeLand(), t.place.rect);
      for (const [x, y, z, text] of [...t.signs, ...(drive?.signs || [])]) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      for (const c of drive?.cars || []) {
        const home = cars.shift();
        if (!home) {
          this.spawn(this.addHome(c));
          continue;
        }
        // (If somebody's driven it off, it stays where they left it: only the spot it goes back to is new.)
        const car = [...this.vehicles.values()].find(v => v.home === home.id);
        if (car && Math.hypot(car.x - home.x, car.z - home.z) < 2) Object.assign(car, { x: c.x, y: c.y, z: c.z, h: c.h });
        Object.assign(home, { x: c.x, y: c.y, z: c.z, h: c.h });
      }
      // Anybody who left the game where it stands now comes back at the foot of the steps.
      const [x0, z0, x1, z1] = t.place.rect, [gx, gz] = t.place.gate;
      for (const p of Object.values(this.spots)) if (p[0] >= x0 && p[0] <= x1 + 1 && p[2] >= z0 && p[2] <= z1 + 1) p.splice(0, 3, gx + 0.5, 0, gz + 0.5);
    }
    this.log(`Built the Salt Lake Temple (${t ? `${t.place.x}, ${t.place.z}; ${drive ? `${drive.spaces} parking spaces, ${drive.roads.length} roads` : 'no room for its parking lot'}` : 'no room'})`);
    this.onDirty();
  }

  upgradeTo62(gen) {
    this.log(`Stray builds to keep an eye on: ${this.strays.seed(gen)} blocks`);
    this.onDirty();
  }

  upgradeTo61() {
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v && !this.world.has(blockKey(x, y, z))) this.world.set(blockKey(x, y, z), v);
    };
    const shop = this.places?.mall_threads ? null : addThreads(this.places, set);
    if (shop) {
      for (const [x, y, z, text] of shop.signs) if (blockId(itemOf(this.world.get(blockKey(x, y, z)) || 0)) === SIGN) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...this.places, ...shop.places };
    }
    this.log(`Added Trendy Threads at the mall (${shop ? 'yes' : 'no mall'})`);
    this.onDirty();
  }

  upgradeTo60() {
    let put = 0;
    for (const st of this.places?.train?.stations || []) {
      if (!st?.under) continue;
      const signs = [];
      buildStation({ ...st }, (x, y, z, v) => {
        const k = blockKey(x, y, z);
        if (y >= 0 || !v || this.world.has(k) || !SUBWAY.has(tunnelKey(x, y, z))) return;
        this.world.set(k, v);
        put++;
      }, signs, `🚇 ${st.icon} ${st.name}`);
      for (const [x, y, z, text] of signs) {
        const k = blockKey(x, y, z);
        if (y < 0 && blockId(itemOf(this.world.get(k) || 0)) === SIGN && !this.signs.has(k)) this.signs.set(k, cleanSignText(text));
      }
    }
    this.log(`The subway stations got their stairs, benches and signs back (${put} blocks)`);
    this.onDirty();
  }

  upgradeTo59() {
    const stations = this.places?.train?.stations || [];
    const { gone, signs } = takeDownElevated({
      get: (x, y, z) => this.get(x, y, z),
      remove: (x, y, z) => {
        const k = blockKey(x, y, z);
        this.world.delete(k);
        this.paints.delete(k);
        this.signs.delete(k);
      },
      canUse: this.freeLand(),
      stations,
    });
    for (const [x, y, z] of signs) this.signs.delete(blockKey(x, y, z));
    this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), train: { stations: stations.filter(st => st.under) } };
    this.addTrainStops();
    this.log(`The trains went underground: the old line came down (${gone} blocks and pillars), and ${this.places.train.stations.length} subway stations`);
    this.onDirty();
  }

  // Worlds saved before version 58: the Bookworm Library, out on the Outer Loop (library.js).
  upgradeTo58() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v && !this.get(x, y, z)) this.world.set(blockKey(x, y, z), v);
    };
    const lib = buildLibrary({ get, set, canUse: this.siteLand() });
    if (lib) {
      this.claims.push(lib.claim);
      for (const [x, y, z, text] of lib.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), ...lib.places };
    }
    this.log(`Added the library (${lib ? `${lib.places.library.x}, ${lib.places.library.z}` : 'no room'})`);
    this.onDirty();
  }

  upgradeTo57() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v && !this.get(x, y, z)) this.world.set(blockKey(x, y, z), v);
    };
    const m = buildMountain({ get, set, canUse: this.siteLand() });
    if (m) {
      this.claims.push(m.claim);
      for (const [x, y, z, text] of m.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), mountain: m.place };
      pavePath(m.place.gate, get, set, this.freeLand());
    }
    this.log(`Added Misty Mountain (${m ? `${m.place.x}, ${m.place.z}` : 'no room'})`);
    this.onDirty();
  }

  // Worlds saved before version 56: the City Line's pillars out past its stations (under track
  // nobody used, gone now) come down: only our own, untouched, on land nobody owns.
  upgradeTo56() {
    const gone = trimCityLine({
      get: (x, y, z) => this.get(x, y, z),
      set: (x, y, z, v) => {
        if (inBounds(x, y, z) && v && !this.get(x, y, z)) this.world.set(blockKey(x, y, z), v);
      },
      remove: (x, y, z) => this.world.delete(blockKey(x, y, z)),
      canUse: this.freeLand(),
      stations: this.places?.train?.stations,
    });
    this.log(`Trimmed the City Line (${gone} pillars)`);
    this.onDirty();
  }

  // Worlds saved before version 55: the City Line (two stations high up, from the city out to the
  // Loop Express, and pillars), and sidewalk paths to the meadow places. Only on empty, unclaimed
  // land.
  upgradeTo55() {
    this.addTrainStops();
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v && !this.get(x, y, z)) this.world.set(blockKey(x, y, z), v);
    };
    const laid = buildMeadowPaths({ get, set, canUse: this.freeLand(), places: this.places });
    this.log(`Added the City Line (${this.places?.train?.stations?.filter(st => st.line === 'city').length || 0} stations) and paths (${laid} blocks)`);
    this.onDirty();
  }

  // Worlds saved before version 54: five new places out in the open land (meadows.js), only on
  // empty, unclaimed land. And BuildZone Motors' sign: you sell from anywhere now (🔑 My vehicles).
  upgradeTo54() {
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v && !this.get(x, y, z)) this.world.set(blockKey(x, y, z), v);
    };
    const added = [];
    for (const build of MEADOW_BUILDERS) {
      const m = build({ get, set, canUse: this.siteLand() });
      if (!m) continue;
      this.claims.push(m.claim);
      for (const [x, y, z, text] of m.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...(this.places || { plaza: { x: 0, z: 0 } }), [m.key]: m.place };
      added.push(m.key);
    }
    for (const [k, text] of this.signs) {
      const [x, , z] = k.split(',').map(Number);
      if ((text === cleanSignText(SELL_SIGN[0]) || text === cleanSignText(SELL_SIGN[1])) && claimAt(this.claims, x, z)?.key === 'dealer') this.signs.set(k, cleanSignText(SELL_SIGN[2]));
    }
    this.log(`Added the meadow places (${added.join(', ') || 'no room'})`);
    this.onDirty();
  }

  upgradeTo53() {
    let n = 0;
    for (const c of borers()) {
      let mine = false;
      for (let x = Math.floor(c.x - 2); x <= c.x + 2; x++) for (let z = Math.floor(c.z - 3); z <= c.z + 3; z++) if (claimAt(this.claims, x, z)) mine = true;
      if (mine) continue;
      this.spawn(this.addHome(c));
      n++;
    }
    this.log(`Added the Tunnel Borers (${n})`);
    if (n) this.onDirty();
  }

  // Worlds saved before version 52: flowers only grow in the earth now. Any Flowers or Sunflower
  // that isn't (on a table, a floor, the street) turns into a Flower Pot instead, on its floor:
  // nothing is lost, it just gets a pot.
  upgradeTo52() {
    let n = 0;
    for (const [k, v] of this.world) {
      if (!isFlower(v)) continue;
      const [x, y, z] = k.split(',').map(Number);
      if (this.flowerOk(x, y, z, v)) continue;
      this.world.set(k, stack(FLOWER_POT, floorOf(v)));
      n++;
    }
    this.log(`Flowers out of the earth put in pots (${n})`);
    if (n) this.onDirty();
  }

  // Worlds saved before version 51: aviation fuel at the airport (gas pumps beside the apron, for
  // helicopters and airplanes). Only into empty spots on the airport's own land.
  upgradeTo51() {
    const fuel = airportFuel(this.places?.airport);
    let n = 0;
    if (fuel) for (const [x, y, z, v] of [...fuel.pumps, fuel.sign]) {
      if (claimAt(this.claims, x, z)?.key !== 'airport' || this.get(x, y, z) || this.get(x, y + 1, z)) continue;
      this.world.set(blockKey(x, y, z), v);
      if (v === fuel.sign[3] && x === fuel.sign[0] && z === fuel.sign[2]) this.signs.set(blockKey(x, y, z), cleanSignText(FUEL_SIGN_TEXT));
      else n++;
    }
    this.log(`Aviation fuel at the airport (${n} pumps)`);
    this.onDirty();
  }

  // Worlds saved before version 50: the cinema's stage ran right across both doorways into the
  // theater (a step up with no room over it: you couldn't get in). The ends of it go, back to the
  // carpet that's all round it (just the cinema's own blocks).
  upgradeTo50() {
    const f = cinemaFrame(this.places);
    let n = 0;
    if (f) for (const [u, v] of STAGE_IN_DOORWAYS) {
      const [x, z] = f.at(u, v), k = blockKey(x, 0, z);
      if (claimAt(this.claims, x, z)?.key !== 'cinema' || this.world.get(k) !== 17) continue;
      this.world.set(k, 35);
      n++;
    }
    this.log(`Cinema doorways cleared (${n} stage blocks)`);
    this.onDirty();
  }

  // Worlds saved before version 49: two classrooms at the school had a desk and chair right in
  // front of their doorway (you couldn't get in). They go (just those: the school's own).
  upgradeTo49() {
    const f = schoolFrame(this.places);
    let moved = 0;
    if (f) for (const [u, v] of DESKS_IN_DOORWAYS) {
      const [x, z] = f.at(u, v), k = blockKey(x, 0, z), b = this.world.get(k);
      if (claimAt(this.claims, x, z)?.key !== 'school' || ![73, 60].includes(blockId(itemOf(b || 0)))) continue;
      const floor = floorOf(b);
      if (floor) this.world.set(k, floor);
      else this.world.delete(k);
      moved++;
    }
    this.log(`School doorways cleared (${moved} desks and chairs moved)`);
    this.onDirty();
  }

  // Worlds saved before version 48: the sign on BuildZone Motors' lot says how to sell a car back
  // (just its words: only if they're still the old ones).
  upgradeTo48() {
    for (const [k, text] of this.signs) {
      if (text !== cleanSignText(SELL_SIGN[0])) continue;
      const [x, , z] = k.split(',').map(Number);
      if (claimAt(this.claims, x, z)?.key === 'dealer') this.signs.set(k, cleanSignText(SELL_SIGN[1]));
    }
    this.onDirty();
  }

  // Worlds saved before version 47: a Space Center that went up where the planes come in to land
  // (right past the end of the runway) moves somewhere else. It's the town's own land (nobody
  // could build on it), so it's simply cleared, back to grass, and built again on free land.
  // (Anything else, and anyone's land and cars, stays just as it was.)
  upgradeTo47() {
    const old = this.claims.find(c => c.key === 'space');
    const approach = inApproach(this.places?.airport);
    let inTheWay = false;
    if (old) for (let x = old.x0; x <= old.x1 && !inTheWay; x++) for (let z = old.z0; z <= old.z1 && !inTheWay; z++) if (approach(x, z)) inTheWay = true;
    if (!inTheWay) return;
    const inOld = (x, z) => x >= old.x0 && x <= old.x1 && z >= old.z0 && z <= old.z1;
    // Clear the old site (everything on the ground and up; the ground itself stays).
    for (const k of [...this.world.keys()]) {
      const [x, y, z] = k.split(',').map(Number);
      if (y < 0 || !inOld(x, z)) continue;
      this.world.delete(k);
      this.signs.delete(k);
      this.paints.delete(k);
      this.paints.delete(`${k}|f`);
      this.original?.delete(k);
      this.damaged?.delete(k);
    }
    for (const v of this.vehicles.values()) if (inOld(Math.floor(v.x), Math.floor(v.z)) && v.y > 0) v.y = 0;
    this.claims = this.claims.filter(c => c !== old);
    this.movedAway = [old];
    const places = { ...this.places };
    for (const key of Object.keys(places)) if (key === 'space' || key.startsWith('space_')) delete places[key];
    this.places = places;
    // The old station keeps its platform: it's by the end of the runway (that's why the Space
    // Center had to move), so that's its name now. (Shared with another place? It keeps theirs.)
    const oldStation = places.train?.stations?.find(st => st.icon.includes('🚀'));
    if (oldStation) {
      const icon = oldStation.icon.replace('🚀', ''), name = oldStation.name.split(' · ').filter(n => n !== 'Space Center').join(' · ');
      Object.assign(oldStation, icon && name ? { icon, name } : { icon: '✈️', name: 'Runway' });
      for (const [x, y, z] of oldStation.signs || []) this.signs.set(blockKey(x, y, z), cleanSignText(`🚉 ${oldStation.icon} ${oldStation.name}`));
    }
    // And the Space Center again, somewhere free.
    const get = (x, y, z) => this.get(x, y, z);
    const set = (x, y, z, v) => {
      if (inBounds(x, y, z) && v) this.world.set(blockKey(x, y, z), v);
    };
    const space = buildSpaceCenter({ get, set, canUse: this.siteLand() });
    if (space) {
      this.claims.push(space.claim);
      for (const [x, y, z, text] of space.signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
      this.places = { ...this.places, ...space.places };
    }
    this.addTrainStops();
    this.log(`Moved the Space Center out of the airport's approach (${space ? `to ${Math.round(space.places.space.x)}, ${Math.round(space.places.space.z)}` : 'no room'})`);
    this.onDirty();
  }

  // Ms. Lee's quiz: a question (two answers, in either order) for this player.
  quizAsk(c) {
    const i = Math.floor(Math.random() * QUIZ.length), [q, right, wrong] = QUIZ[i], flip = Math.random() < 0.5;
    c.quiz = { i, right: flip ? 1 : 0, at: Date.now() };
    c.send({ t: 'quiz', q, a: flip ? [wrong, right] : [right, wrong] });
  }

  // ---------- Ouch: the hospital ----------
  // Somebody's better: no more 🤕 (in a hospital bed, or brought in by ambulance).
  heal(c, how) {
    if (!c.hurt) return;
    c.hurt = 0;
    const w = this.wallet(c);
    w.coins += HEAL_COINS;
    this.sendWallet(c);
    this.progress(c, 'medic', 'better', 1, true);
    c.send({ t: 'healed', how, coins: HEAL_COINS });
    this.log(`${c.name} got better at the hospital (${how})`);
  }

  // Every second: an ambulance stopped in the hospital's ambulance bay, with a hurt friend in the
  // back? They're all better, and the driver gets a thank-you.
  updateAmbulances() {
    const bay = this.places?.hospital?.bay;
    if (!bay) return;
    const [x0, z0, x1, z1] = bay;
    for (const v of this.vehicles.values()) {
      if (v.kind !== 'ambulance' || !v.driver || Math.abs(v.speed || 0) > 1.5 || v.x < x0 - 2 || v.x > x1 + 3 || v.z < z0 - 2 || v.z > z1 + 3) continue;
      const driver = this.clients.get(v.driver);
      for (const id of v.passengers) {
        const c = this.clients.get(id);
        if (!c?.hurt) continue;
        this.heal(c, 'ambulance');
        if (driver) {
          this.wallet(driver).coins += RESCUE_COINS;
          this.sendWallet(driver);
          this.progress(driver, 'medic', 'rescue', 1, true);
          driver.send({ t: 'rescued', name: c.name, coins: RESCUE_COINS });
        }
      }
    }
  }

  // The secret spots (secrets.js): worked out from the world once it's loaded.
  findSecrets() {
    this.secrets = findSecrets((x, y, z) => this.get(x, y, z), this.places);
  }

  // The secret spots, for one player: where they are, and which they've found.
  secretsInfo(client) {
    const w = this.wallet(client);
    // (A secret moment has no spot: no ✨ for it, just one more to find.)
    return { list: (this.secrets || []).map(s => (s.moment ? [s.id, null, null, null, s.icon] : [s.id, s.x, s.y, s.z, s.icon])), found: (w.secrets || []).filter(id => this.secrets?.some(s => s.id === id)) };
  }

  // Every second: anyone standing by a secret spot they haven't found yet? Coins (and more for
  // finding them all).
  updateSecrets() {
    if (!this.secrets?.length) return;
    const night = isNightTime(this.time ?? 0);
    const lib = this.places?.library?.rect, stations = this.places?.train?.stations || [];
    for (const c of this.clients.values()) {
      if (!c.joined || !c.pos || c.region === 'air') continue;
      const [x, y, z] = c.pos;
      // Higher than the clouds (on foot, by jetpack, or flying something).
      const v = c.car && this.vehicles.get(c.car);
      if ((v ? v.y : y) > SKY_HIGH) this.foundSecret(c, 'sky');
      if (c.car) continue;
      const s = this.secrets.find(s => !s.moment && Math.hypot(x - s.x, z - s.z) < SECRET_REACH && Math.abs(y - s.y) < SECRET_REACH);
      if (s) this.foundSecret(c, s.id);
      // In the library at night (spooky!).
      if (night && Array.isArray(lib) && x >= lib[0] && x <= lib[2] + 1 && z >= lib[1] && z <= lib[3] + 1 && y >= 0) this.foundSecret(c, 'ghost');
      // Down in the subway: which stations you've been through since you came down.
      if (y > -1) c.subwayTrip = null;
      else if (y < -4) {
        const st = stations.find(st => st.under && Math.abs(st.x - x) < 18 && Math.abs(st.z - z) < 18);
        if (st) {
          c.subwayTrip ??= new Set();
          c.subwayTrip.add(st.id);
          if (c.subwayTrip.size >= SUBWAY_STOPS) this.foundSecret(c, 'subway5');
        }
      }
    }
  }

  // A secret found (the spots, and the moments): coins, and more for finding them all. Each
  // player finds each one once.
  foundSecret(c, id) {
    const s = this.secrets?.find(o => o.id === id);
    if (!s) return;
    const w = this.wallet(c);
    w.secrets ??= [];
    if (w.secrets.includes(s.id)) return;
    w.secrets.push(s.id);
    const found = w.secrets.filter(id => this.secrets.some(o => o.id === id)).length, all = found >= this.secrets.length;
    const coins = SECRET_COINS + (all ? ALL_SECRETS_COINS : 0);
    w.coins += coins;
    this.sendWallet(c);
    c.send({ t: 'secret_found', id: s.id, icon: s.icon, found, total: this.secrets.length, coins });
    const [px, py, pz] = s.moment ? c.pos : [s.x, s.y, s.z];
    c.send({ t: 'fx', kind: 'sparkle', x: px, y: py + 1, z: pz });
    // (The big ones: fireworks, for everyone to see.)
    if (s.id === 'midnight' || s.id === 'sky') for (const color of ['#ffd54f', '#e040fb', '#40c4ff']) this.broadcast({ t: 'fx', kind: 'firework', x: px, y: s.id === 'sky' ? py - 4 : py, z: pz, color, seed: Math.random() });
    this.log(`${c.name} found a secret (${s.id}, ${found}/${this.secrets.length})`);
    this.onDirty();
  }

  // The town square at midnight (a dance there: a secret).
  midnightDance(c) {
    if (!c.pos || Math.hypot(c.pos[0], c.pos[2]) > 12 || c.pos[1] > 3) return;
    if (!['11 PM', '12 AM'].includes(clockAt(this.time ?? 0))) return;
    this.foundSecret(c, 'midnight');
  }

  // Every second: anyone standing by the trophy in the middle of the hedge maze? Coins (once a day).
  updateMaze() {
    const goal = this.places?.maze?.goal;
    if (!goal) return;
    const today = new Date().toISOString().slice(0, 10);
    for (const c of this.clients.values()) {
      if (!c.joined || c.car || Math.hypot(c.pos[0] - goal[0], c.pos[2] - goal[1]) > 2 || Math.abs(c.pos[1]) > 2) continue;
      const w = this.wallet(c);
      if (w.maze === today) continue;
      w.maze = today;
      w.coins += MAZE_COINS;
      this.sendWallet(c);
      c.send({ t: 'chat', system: true, text: `🏆 You found the middle of the maze! +${MAZE_COINS} 🪙` });
      c.send({ t: 'fx', kind: 'sparkle', x: goal[0], y: 1.5, z: goal[1] });
      this.log(`${c.name} got to the middle of the hedge maze`);
      this.onDirty();
    }
  }

  // ---------- The stadium's giant soccer ball ----------
  // It rolls and bounces (stepBall in stadium.js), 30 times a second; everyone hears where it is
  // ten times a second while it's moving (and every couple of seconds when it's still). A goal:
  // the score, a cheer, and back to the middle.
  ballState() {
    const b = this.soccer;
    return b ? { t: 'sball', x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, score: b.score } : null;
  }

  updateBall(dt) {
    const F = this.places?.stadium;
    if (!F?.field) return;
    const b = (this.soccer ??= { x: F.center[0], y: 0, z: F.center[1], vx: 0, vy: 0, vz: 0, score: { red: 0, blue: 0 }, send: 0, kicker: null });
    if (b.resetAt && Date.now() >= b.resetAt) {
      Object.assign(b, { x: F.center[0], y: 3, z: F.center[1], vx: 0, vy: 0, vz: 0, scored: false, resetAt: 0 });
      b.send = 0;
    }
    const moving = Math.abs(b.vx) + Math.abs(b.vz) + Math.abs(b.vy) > 0.05 || b.y > 0.01;
    const scored = stepBall(b, dt, F);
    if (scored) {
      b.score[scored]++;
      b.resetAt = Date.now() + 3500;
      const by = b.kicker && this.clients.get(b.kicker);
      if (by) {
        this.wallet(by).coins += SOCCER_COINS;
        this.sendWallet(by);
        this.progress(by, 'soccer', 'goals');
      }
      this.broadcast({ t: 'goal', team: scored, score: b.score, by: by?.name || '' });
      if (by && Date.now() - (this.goalNewsAt || 0) > 60000) {
        this.goalNewsAt = Date.now();
        this.npcs.headline(`GOAL! ${by.name} scored for the ${scored} team at the stadium! It's ${b.score.red} to ${b.score.blue}! ⚽`);
      }
      this.log(`GOAL for ${scored}${by ? ` (${by.name})` : ''}: ${b.score.red}-${b.score.blue}`);
    }
    b.send -= dt;
    if (b.send <= 0 && (moving || b.send < -2)) {
      b.send = 0.1;
      // (Only to the people near enough to see it.)
      const msg = this.ballState(), [x0, z0, x1, z1] = F.rect;
      for (const c of this.clients.values()) if (c.joined && c.pos[0] > x0 - 200 && c.pos[0] < x1 + 200 && c.pos[2] > z0 - 200 && c.pos[2] < z1 + 200) c.send(msg);
    }
  }

  // ---------- The Space Center's launches ----------
  // Boarding (15 seconds for others to hop in), the countdown, then the flight; then the rocket's
  // back on the pad, ready to go again. Everyone's game draws it from what the server says.
  rocketState() {
    const r = this.rocket;
    return { t: 'rocket', phase: r?.phase || 'idle', since: r ? (Date.now() - r.at) / 1000 : 0, riders: r?.riders || [] };
  }

  setRocket(phase, riders = this.rocket?.riders || []) {
    this.rocket = phase === 'idle' ? null : { phase, at: Date.now(), riders };
    this.broadcast(this.rocketState());
  }

  updateRocket() {
    const r = this.rocket;
    if (!r) return;
    const secs = (Date.now() - r.at) / 1000;
    r.riders = r.riders.filter(id => this.clients.get(id)?.joined);
    if (r.phase === 'boarding' && secs >= BOARDING) {
      if (!r.riders.length) return this.setRocket('idle');
      this.setRocket('countdown');
    } else if (r.phase === 'countdown' && secs >= COUNTDOWN) {
      this.setRocket('flight');
      // Everyone watching from nearby saw a launch (the Space Cadets club).
      const pad = this.places?.space?.rocket;
      for (const c of this.clients.values()) if (c.joined && pad && !r.riders.includes(c.id) && Math.hypot(c.pos[0] - pad.x, c.pos[2] - pad.z) < 160) this.progress(c, 'space', 'watch', 1, true);
    } else if (r.phase === 'flight' && secs >= FLIGHT) {
      for (const id of r.riders) {
        const c = this.clients.get(id);
        if (c) this.progress(c, 'space', 'ride', 1, true);
      }
      this.setRocket('idle', []);
    }
  }

  // A go-kart going round Thunder Raceway (from its driver's updates): past each checkpoint in
  // turn, and back over the line, is a lap. The server times it (from the line to the line), and
  // the Best Laps board keeps the ten best (each driver's best).
  kartStep(client, v) {
    const track = this.places?.raceway;
    if (!track?.cps?.length) return;
    const k = (client.kart ??= { next: 0, start: 0, car: v.id });
    if (k.car !== v.id) Object.assign(k, { next: 0, start: 0, car: v.id });
    const cp = track.cps[k.next], R = (track.half || 3.5) + 2.5;
    if (Math.hypot(v.x - cp[0], v.z - cp[1]) > R) return;
    const now = Date.now();
    if (k.next === 0) {
      // Over the line: a lap done (if it's been all the way round), and the next one starts.
      if (k.start && k.done) this.kartLap(client, now - k.start);
      k.start = now;
      k.done = false;
      client.send({ t: 'kart_go', lap: true });
    }
    k.next = (k.next + 1) % track.cps.length;
    if (k.next === 0) k.done = true; // (every checkpoint passed: next time over the line counts)
    else client.send({ t: 'kart_cp', i: k.next, of: track.cps.length });
  }

  kartLap(client, ms) {
    const track = this.places.raceway;
    if (ms < minLap(track.length || 200)) return; // (impossibly quick: not a real lap)
    ms = Math.round(ms);
    const key = nameKey(client.name), mine = this.laps.find(r => r.key === key);
    const record = !this.laps.length || ms < this.laps[0].ms;
    const best = !mine || ms < mine.ms;
    let coins = 0;
    if (best) {
      this.laps = this.laps.filter(r => r.key !== key).concat({ name: client.name, key, ms }).sort((a, b) => a.ms - b.ms).slice(0, BOARD_SIZE);
      coins = KART_COINS + (record ? RECORD_COINS : 0);
      this.wallet(client).coins += coins;
      this.sendWallet(client);
      this.broadcast({ t: 'kart_board', board: this.laps.map(r => [r.name, r.ms]) });
      if (record) {
        this.broadcast({ t: 'chat', system: true, text: `🏆 ${client.name} set a new lap record at Thunder Raceway: ${(ms / 1000).toFixed(2)}s! 🏎️` });
        this.npcs.headline(`${client.name} just set a new lap record at Thunder Raceway: ${(ms / 1000).toFixed(1)} seconds! 🏎️🏆`);
      }
      this.onDirty();
    }
    client.send({ t: 'kart_lap', ms, best: best ? ms : mine.ms, coins, record });
  }

  // The farm's fields: every crop growing in them is on the list (they're anyone's to pick, and
  // grow back by themselves).
  registerFarmCrops() {
    const farm = this.places?.farm;
    if (!farm?.fields) return;
    const have = new Set(this.crops.map(c => `${c.x},${c.y},${c.z}`));
    for (const [x0, z0, x1, z1] of farm.fields)
      for (let x = x0; x <= x1; x++)
        for (let z = z0; z <= z1; z++) {
          if (!isCrop(this.get(x, 0, z))) continue;
          const old = this.crops.find(c => c.x === x && c.y === 0 && c.z === z);
          if (old) old.by = 'farm';
          else if (!have.has(`${x},0,${z}`)) this.crops.push({ x, y: 0, z, by: 'farm', at: 0 });
        }
  }

  // Worlds saved before version 35: signs by Fun Land's two ride gates (how to ride), where
  // there's room.
  upgradeTo35() {
    let n = 0;
    for (const [x, z, facing, text] of rideSigns(this.places?.funland)) {
      if (this.get(x, 0, z) || !inBounds(x, 0, z)) continue;
      this.world.set(blockKey(x, 0, z), makeBlock(SIGN, facing));
      this.signs.set(blockKey(x, 0, z), cleanSignText(text));
      n++;
    }
    this.log(`Put up signs by Fun Land's rides (${n})`);
    this.onDirty();
  }

  // The Loop Express's pillars and stations (only on empty land nobody owns; stations already
  // built stay, and new places get one too).
  addTrainStops() {
    const get = (x, y, z) => this.get(x, y, z);
    // (Underground too: a new station's stairs, benches and signs. Before v1.11 those were left
    // out: see upgradeTo60.)
    const set = (x, y, z, v) => {
      if ((inBounds(x, y, z) || (y < 0 && y >= TUNNEL_BOTTOM && inBounds(x, 0, z))) && v && !this.world.has(blockKey(x, y, z))) this.world.set(blockKey(x, y, z), v);
    };
    const places = this.places || { plaza: { x: 0, z: 0 } };
    const dug = (x, y, z) => this.tunnels.has(tunnelKey(x, y, z));
    const { stations, signs, claims } = buildTrainLine({ get, set, canUse: this.freeLand(), under: (x, z) => !claimAt(this.claims, x, z), places, old: places.train?.stations, dug });
    for (const [x, y, z, text] of signs) this.signs.set(blockKey(x, y, z), cleanSignText(text));
    this.claims.push(...claims);
    this.places = { ...places, train: { stations } };
    setSubway(subwayCells(stations));
  }

  // Their best friend from Friendship Park (the NPC), if they have one.
  palOf(client) {
    const id = this.wallet(client).pal;
    return id ? this.npcs.list.find(n => n.id === id) || null : null;
  }

  // A minute hanging out with your best friend (the Best Friends club counts them). With the
  // club's badge, your friend brings you a snack now and then.
  hangout(client, n) {
    this.progress(client, 'friends', 'hangout');
    const w = this.wallet(client);
    w.palMinutes = (w.palMinutes || 0) + 1;
    if (this.perk(client, 'friends') && w.palMinutes % 4 === 0 && (w.pantry?.cookie || 0) < MAX_PANTRY) {
      w.pantry = { ...(w.pantry || {}), cookie: (w.pantry?.cookie || 0) + 1 };
      this.npcs.say(n, `🍪 For you, ${client.name}! 💕`, true);
      this.sendWallet(client);
      client.send({ t: 'food_got', food: 'cookie', n: w.pantry.cookie });
    }
  }

  // The Explorer Club: who's got to which of the faraway places (every couple of seconds).
  updateExplorers() {
    const keys = { airport: 'airport', church: 'church', fiesta: 'store fiesta', salon: 'store salon', grocery: 'store grocery' };
    const rects = Object.entries(keys).map(([task, key]) => [task, this.claims.find(c => c.key === key)]).filter(([, c]) => c);
    const sky = this.places?.skytowers?.towers?.[0];
    for (const c of this.clients.values()) {
      if (!c.joined) continue;
      const [x, y, z] = c.pos, w = this.wallet(c), done = w.clubs?.explorer || {};
      for (const [task, r] of rects) if (!done[task] && x >= r.x0 && x <= r.x1 + 1 && z >= r.z0 && z <= r.z1 + 1) this.progress(c, 'explorer', task);
      if (sky && !done.skytop && y >= sky.top - 1 && Math.hypot(x - sky.x, z - sky.z) < 10) this.progress(c, 'explorer', 'skytop');
      // The Space Museum (the Space Cadets club).
      const museum = this.places?.space?.museum;
      if (museum && !w.clubs?.space?.museum && x >= museum[0] && x <= museum[2] + 1 && z >= museum[1] && z <= museum[3] + 1) this.progress(c, 'space', 'museum', 1, true);
      // The zoo: which animals they've been to see (by their pens).
      for (const pen of this.places?.zoo?.pens || []) {
        const [x0, z0, x1, z1] = pen.rect;
        if (x < x0 - 3 || x > x1 + 3 || z < z0 - 3 || z > z1 + 3 || w.zooSeen?.includes(pen.kind)) continue;
        w.zooSeen = [...(w.zooSeen || []), pen.kind];
        this.progress(c, 'zoo', 'see', w.zooSeen.length, true);
      }
    }
  }

  // The church's meetings: everyone there for a minute of one gets a thank-you (once each
  // meeting). Every second.
  updateChurch(secs) {
    const chapel = this.places?.church?.chapel, meet = chapel && meetingOn(this.day, this.time);
    const key = meet ? `${this.day}:${meet.key}` : null;
    if (!meet || this.churchKey !== key) this.churchTime?.clear();
    this.churchKey = key;
    if (!meet) return;
    this.churchTime ??= new Map();
    const [x0, z0, x1, z1] = chapel;
    for (const c of this.clients.values()) {
      if (!c.joined) continue;
      const [x, y, z] = c.pos, w = this.wallet(c);
      if (w.churchMeet === key || (meet.key === 'sunday' && w.churchDay === this.day) || x < x0 || x > x1 + 1 || z < z0 || z > z1 + 1 || y > 6) continue;
      const t = (this.churchTime.get(c.id) || 0) + secs;
      this.churchTime.set(c.id, t);
      if (t < MEETING_STAY) continue;
      w.churchMeet = key;
      if (meet.key === 'sunday') w.churchDay = this.day;
      w.coins += MEETING_COINS;
      this.sendWallet(c);
      c.send({ t: 'church_thanks', coins: MEETING_COINS, meeting: meet.key });
      this.log(`${c.name} came to ${meet.name} (+${MEETING_COINS} coins)`);
      this.onDirty();
    }
  }

  // How many free tacos this player has left today (Taco Tuesday: 0 on other days).
  freeTacos(client) {
    if (!isTacoTuesday(this.day)) return 0;
    const w = this.wallet(client);
    return w.tacoDay === this.day ? Math.max(0, FREE_TACOS - (w.tacos || 0)) : FREE_TACOS;
  }

  // How many seconds are left of whatever's raining down (0: nothing).
  showerLeft() {
    return Math.max(0, Math.round(((this.shower?.until || 0) - Date.now()) / 100) / 10);
  }

  // Families (from the Luxe Store) on their owners' home land.
  updateFamilies() {
    const list = [];
    for (const [key, w] of Object.entries(this.wallets)) {
      if (!w.family?.length || !w.owned?.includes('family')) continue;
      const land = this.claims.find(c => c.key === key && !c.vacation && !c.isle && !c.permanent);
      if (land) list.push({ key, owner: land.owner, rect: [land.x0, land.z0, land.x1, land.z1], members: w.family });
    }
    if (this.npcs.syncFamilies(list)) this.broadcast({ t: 'npcs', list: this.npcs.info() });
  }

  // Where the files still to find are, in Agent Shadow's words.
  filesLeft(w) {
    return (this.places?.files || []).filter(f => !w.agent.files.includes(blockKey(f[0], f[1], f[2]))).map(f => FILE_HINTS[f[3]] || 'somewhere out there');
  }

  // Land a new landmark may be built on: nobody has claimed it, and no vehicle is parked
  // there off the road (cars parked along a road are never in the way).
  freeLand() {
    const onRoad = h => [22, 23, 24, 55].includes(blockId(this.get(Math.floor(h.x), 0, Math.floor(h.z))));
    const parked = [...this.homes.values()].filter(h => !onRoad(h));
    return (x, z) => !claimAt(this.claims, x, z) && parked.every(h => Math.hypot(h.x - x, h.z - z) > 5);
  }

  // Free land for a big new place: free, and not where the planes come in to land (since v0.69.1).
  siteLand() {
    const free = this.freeLand(), approach = inApproach(this.places?.airport);
    return (x, z) => free(x, z) && !approach(x, z);
  }

  // Worlds saved before version 6: a lake with a dock and boats, on empty land.
  upgradeTo6() {
    const lake = buildLake({ get: (x, y, z) => this.get(x, y, z), set: (x, y, z, v) => this.world.set(blockKey(x, y, z), v), canUse: this.freeLand() });
    if (lake) for (const c of lake.cars) this.spawn(this.addHome(c));
    this.onDirty();
  }

  // Worlds saved before version 5: road lines turn to run along their roads, and parking
  // lots and skyscrapers go up on empty land (never on anything built, claimed or parked on).
  upgradeTo5() {
    const get = (x, y, z) => this.get(x, y, z), set = (x, y, z, v) => this.world.set(blockKey(x, y, z), v);
    orientRoadLines([...this.world].filter(([, v]) => blockId(v) === 23).map(([k]) => k), get, set);
    for (const c of buildLandmarks({ get, set, canUse: this.freeLand() }).cars) this.spawn(this.addHome(c));
    this.onDirty();
  }

  // Worlds saved before version 4 get the new lamps (and are saved again soon after).
  upgradeLamps() {
    const lamps = [...this.world].filter(([, v]) => v === 18).map(([k]) => k);
    upgradeLamps(lamps, (x, y, z) => this.get(x, y, z), (x, y, z, v) => this.world.set(blockKey(x, y, z), v));
    this.onDirty();
  }

  serialize() {
    return {
      version: SAVE_VERSION,
      time: Math.round(this.time),
      day: this.day,
      blocks: this.savedBlocks(),
      homes: [...this.homes.values()],
      // (A car out with one of a family: saved back where it was parked.)
      vehicles: [...this.vehicles.values()].filter(v => !v.gasTruck).map(v => (v.hover ? { ...v, y: this.under(v) } : v)).map(({ home, kind, color, x, y, z, h, hp, fuel, dirt, npcFrom, cans, aboard }) => ({ home, kind, color, ...(npcFrom ? { x: npcFrom[0], y: npcFrom[1], z: npcFrom[2], h: npcFrom[3] } : { x, y, z, h }), hp: Math.round(hp), fuel: round3(fuel), dirt: round3(dirt), ...(VEHICLES[kind].cans && { cans }), ...(aboard && { aboard: this.vehicles.get(aboard)?.home }) })),
      claims: this.claims,
      names: this.names,
      spots: this.spots,
      saplings: this.saplings,
      crops: this.crops,
      paints: [...this.paints],
      // Best race times, for finish lines that are still there.
      races: Object.fromEntries(Object.entries(this.races).filter(([k]) => this.isFinish(k))),
      laps: this.laps,
      golf: this.golfBoard,
      places: this.places,
      wallets: this.wallets,
      holes: [...this.holes].map(([k, t]) => [...k.split(',').map(Number), t]),
      tunnels: [...this.tunnels].map(k => k.split(',').map(Number)),
      signs: this.signList(),
      homePumps: this.gas.info(),
      gasHoses: this.gas.hoses(),
      sites: this.builders.save(),
      city: this.city.save(),
      // The town's own things that have been changed, to mend (see setOriginal).
      strays: this.strays.save(),
      damaged: [...(this.damaged || [])].map(([k, since]) => [...k.split(',').map(Number), this.original.get(k), since]),
    };
  }

  isFinish(key) {
    const v = this.world.get(key) || 0;
    return blockId(itemOf(v)) === RACE_FINISH || blockId(floorOf(v)) === RACE_FINISH;
  }

  // Every block as one long list: x, y, z, value, x, y, z, value… (for saving, and for sending
  // the world to someone joining). Each block's x, y, z are remembered, so this is quick even on a
  // little computer like a Raspberry Pi.
  // The blocks to save: all of them but toy builds that are for now.
  savedBlocks() {
    const flat = this.flatBlocks(), toys = this.tempToyKeys();
    if (!toys.size) return flat;
    const out = [];
    for (let i = 0; i < flat.length; i += 4) if (!toys.has(blockKey(flat[i], flat[i + 1], flat[i + 2]))) out.push(flat[i], flat[i + 1], flat[i + 2], flat[i + 3]);
    return out;
  }

  // The town as it is, for the menu's backdrop (since v1.24, so the browser doesn't have to make
  // one): what anyone joining would see (not the secret tunnels), and the parked vehicles.
  previewInfo() {
    return {
      blocks: aboveGround(this.flatBlocks()),
      cars: [...this.vehicles.values()].map(({ kind, color, x, y, z, h }) => ({ kind, color, x, y, z, h })),
    };
  }

  flatBlocks() {
    const out = new Array(this.world.size * 4);
    const coords = (this.coords ??= new Map());
    if (coords.size > this.world.size * 2 + 50000) coords.clear();
    let i = 0;
    for (const [k, v] of this.world) {
      let c = coords.get(k);
      if (!c) {
        c = k.split(',').map(Number);
        coords.set(k, c);
      }
      out[i++] = c[0];
      out[i++] = c[1];
      out[i++] = c[2];
      out[i++] = v;
    }
    return out;
  }

  get(x, y, z) {
    return this.world.get(blockKey(x, y, z)) || 0;
  }

  // ---------- The town mends itself ----------

  // What the world was like when it was made: every block the world maker put down that's still
  // just like that (in an older world, only the ones that match how the world is made now; things
  // already changed before, or built since, aren't known, so they're left alone), plus the ones
  // saved as changed (`damaged`: [x, y, z, block, since]).
  setOriginal(gen, damaged = []) {
    this.original = new Map();
    this.originalSigns = new Map();
    this.damaged = new Map();
    for (const [x, y, z, v] of gen.blocks) {
      const k = blockKey(x, y, z);
      if (this.world.get(k) === v) this.original.set(k, v);
    }
    for (const d of Array.isArray(damaged) ? damaged : []) {
      if (!Array.isArray(d) || d.length < 5 || !d.every(Number.isFinite) || !inBounds(d[0], d[1], d[2]) || !d[3] || !isValidBlock(d[3])) continue;
      if (this.movedAway?.some(r => d[0] >= r.x0 && d[0] <= r.x1 && d[2] >= r.z0 && d[2] <= r.z1)) continue; // (a place that moved away: nothing to mend)
      const k = blockKey(d[0], d[1], d[2]);
      this.original.set(k, d[3]);
      this.damaged.set(k, d[4]);
    }
    for (const [x, y, z, text] of gen.signs || []) {
      const k = blockKey(x, y, z);
      if (this.original.has(k)) this.originalSigns.set(k, cleanSignText(text));
    }
    this.movedAway = null;
  }

  // Someone changed something here (a block, its paint, a sign's words). If it's one of the town's
  // own things, it's noted, to mend later. On someone's land it's theirs now: it's left as it is.
  touched(x, y, z) {
    const k = blockKey(x, y, z);
    if (!this.original?.has(k)) return;
    if (claimAt(this.claims, x, z)) {
      this.original.delete(k);
      this.damaged.delete(k);
      return;
    }
    const sign = this.originalSigns.has(k) && this.signs.get(k) !== this.originalSigns.get(k);
    const same = this.world.get(k) === this.original.get(k) && !this.paints.has(k) && !this.paints.has(`${k}|f`) && !sign;
    if (same) this.damaged.delete(k);
    else if (!this.damaged.has(k)) this.damaged.set(k, Date.now());
  }

  // Puts back a couple of the town's things that were changed a while ago (oldest first).
  mend() {
    if (!this.damaged?.size) return;
    const now = Date.now(), cells = [];
    const people = [...this.clients.values()].filter(c => c.joined && c.pos);
    for (const [k, since] of this.damaged) {
      if (now - since < MEND_AFTER || cells.length >= MEND_EACH * 4) break;
      const [x, y, z] = k.split(',').map(Number);
      if (claimAt(this.claims, x, z)) {
        this.damaged.delete(k);
        this.original.delete(k);
        continue;
      }
      // (Not with someone watching, or standing or parked right there.)
      if (people.some(c => Math.hypot(c.pos[0] - x - 0.5, c.pos[2] - z - 0.5) < MEND_AWAY)) continue;
      let parked = false;
      for (const v of this.vehicles.values()) if (Math.hypot(v.x - x - 0.5, v.z - z - 0.5) < 4 && Math.abs(v.y - y) < 4) parked = true;
      if (parked) continue;
      const v = this.original.get(k);
      if (isFlower(v) && !this.flowerOk(x, y, z, v)) {
        // (Its earth has gone: no flower to put back.)
        this.damaged.delete(k);
        this.original.delete(k);
        continue;
      }
      this.world.set(k, v);
      for (const pk of [k, `${k}|f`]) {
        if (!this.paints.delete(pk)) continue;
        this.broadcast({ t: 'paint', x, y, z, floor: pk !== k, faces: null });
      }
      const text = this.originalSigns.get(k);
      if (text && this.signs.get(k) !== text) {
        this.signs.set(k, text);
        this.broadcast({ t: 'sign', x, y, z, text });
      }
      this.damaged.delete(k);
      cells.push(x, y, z, v);
    }
    if (cells.length) {
      this.broadcast({ t: 'many', cells });
      this.onDirty();
    }
  }

  // Changes a block on the server's own behalf (growing trees) and tells everyone.
  serverSet(x, y, z, v) {
    if (!inBounds(x, y, z)) return;
    if (v) this.world.set(blockKey(x, y, z), v);
    else this.world.delete(blockKey(x, y, z));
    this.broadcast({ t: 'set', x, y, z, b: v });
    this.onDirty();
  }

  // ---------- Idle players ----------

  active(client) {
    client.activeAt = Date.now();
    if (client.idleWarned) {
      client.idleWarned = false;
      client.send({ t: 'idle_ok' });
    }
  }

  // Every couple of seconds: anyone who hasn't done anything for a while gets a "Still there?"
  // (a minute before), then is sent back to the menu, freeing up their place.
  updateIdle() {
    if (!this.idleMs) return;
    const now = Date.now(), warnAt = Math.max(this.idleMs / 2, this.idleMs - IDLE_WARNING);
    for (const c of [...this.clients.values()]) {
      if (!c.joined || c.idleKicked) continue;
      const idle = now - (c.activeAt ?? now);
      if (idle >= this.idleMs) {
        c.idleKicked = true;
        c.send({ t: 'idle_kick' });
        this.log(`${c.name} was idle for ${(idle / 60000).toFixed(idle < 120000 ? 1 : 0)} minutes: sent back to the menu`);
        setTimeout(() => (c.drop ? c.drop() : this.disconnect(c)), 1500);
      } else if (idle >= warnAt && !c.idleWarned) {
        c.idleWarned = true;
        c.send({ t: 'idle_warn', seconds: Math.round((this.idleMs - idle) / 1000) });
      }
    }
  }

  // ---------- Connections ----------

  // `send` delivers one message object to this client; `drop` hangs up on them (used when
  // they're back on a new page while the server still thinks the old one is here).
  connect(send, drop = null) {
    if (this.clients.size >= this.maxPlayers) {
      send({ t: 'full' });
      return null;
    }
    const client = {
      id: this.nextId++, send, drop, heard: Date.now(), joined: false, name: 'Builder', look: sanitizeLook(null),
      pos: [0, 0, 0], rot: [0, 0], pet: 0, ball: 0, flags: 0, car: 0, sleeping: false, buckets: {},
    };
    this.clients.set(client.id, client);
    return client;
  }

  disconnect(client) {
    if (!this.clients.delete(client.id)) return; // (already gone)
    this.jobs.delete(client.id);
    if (!client.joined) return;
    // (Their spot is kept only if this page was the one played on last: see rememberSpot.)
    const back = this.sameName(client);
    if (client.moved && this.rememberSpot(client)) this.onDirty();
    this.leaveVehicle(client);
    this.hoverLeft(client);
    this.playground.leave(client.id);
    if (!back) this.clearToys(nameKey(client.name)); // (🧸 toy builds on land that isn't theirs)
    this.seen(client.name);
    this.broadcast({ t: 'leave', id: client.id });
    if (!back) this.broadcast({ t: 'chat', system: true, text: `${client.name} left` });
    this.log(`${client.name} left (${this.clients.size} online)`);
  }

  // Where a design (shared/toys.js) can go, its front middle at (x, y, z), facing along yaw: only
  // into empty spots, on land they may build on (all on their own land, or all on nobody's), not
  // on top of people or vehicles. Not enough room (85% of it)? A bit further on. { cells, mine }
  // (mine: on their own land), or null.
  designSpot(client, design, x, y, z, yaw, little = false) {
    const key = nameKey(client.name);
    const near = (cx, cy, cz) => {
      for (const c of this.clients.values()) if (c.pos && Math.abs(cx + 0.5 - c.pos[0]) < 1 && Math.abs(cz + 0.5 - c.pos[2]) < 1 && cy > c.pos[1] - 1 && cy < c.pos[1] + 2) return true;
      for (const v of this.vehicles.values()) if (Math.hypot(cx + 0.5 - v.x, cz + 0.5 - v.z) < 3 && cy > v.y - 2 && cy < v.y + 4) return true;
      return false;
    };
    const seed = Math.random(), fx = Math.round(-Math.sin(yaw)), fz = Math.round(-Math.cos(yaw));
    for (let tries = 0; tries < 4; tries++) {
      const bx = x + fx * tries * 2, bz = z + fz * tries * 2;
      let by = Math.max(0, y);
      if (!inBounds(bx, by, bz)) break;
      for (let i = 0; i < 8 && by > 0 && !this.get(bx, by - 1, bz); i++) by--; // (down onto whatever's under it)
      for (let i = 0; i < 3 && this.get(bx, by, bz); i++) by++; // (or up onto it)
      if (this.get(bx, by, bz)) continue;
      const mine = claimAt(this.claims, bx, bz)?.key === key;
      let n = 0;
      const all = toyCells(design, bx, by, bz, yaw, () => (n = (n * 9301 + 49297 + seed * 233280) % 233280) / 233280, little);
      let ok = all.filter(([cx, cy, cz]) => cy >= 0 && inBounds(cx, cy, cz) && !this.get(cx, cy, cz) && canBuild(this.claims, client.name, cx, cz)
        && (claimAt(this.claims, cx, cz)?.key === key) === mine && !near(cx, cy, cz));
      // (A door's two halves, or a bed's two ends, go in together or not at all.)
      if (ok.length < all.length) {
        const want = new Map(), got = new Map();
        for (const c of all) if (c[4]) want.set(c[4], (want.get(c[4]) || 0) + 1);
        for (const c of ok) if (c[4]) got.set(c[4], (got.get(c[4]) || 0) + 1);
        ok = ok.filter(c => !c[4] || got.get(c[4]) === want.get(c[4]));
      }
      if (ok.length && ok.length >= all.length * 0.85) return { cells: ok.map(c => c.slice(0, 4)), mine };
    }
    return null;
  }

  // 🧸 Toy builds (shared/toys.js), by name: [{ cells: [[x, y, z, b], ...], keep }]. keep: on the
  // toddler's own land (it stays, like anything else built there). The rest are for now: never
  // saved (serialize leaves them out), and gone when the toddler leaves.
  toysOf(key) {
    this.toys ??= new Map();
    let list = this.toys.get(key);
    if (!list) this.toys.set(key, (list = []));
    return list;
  }

  // Take a toy away (only the blocks that are still what it put there: a door opened or shut
  // since still counts).
  popToy(toy) {
    const flat = [];
    for (const [x, y, z, b] of toy.cells) {
      const k = blockKey(x, y, z), now = this.world.get(k);
      if (now !== b && !(shapeOf(b) === 'door' && (now ^ b) === DOOR_OPEN << 8)) continue;
      this.world.delete(k);
      this.touched(x, y, z);
      flat.push(x, y, z, 0);
    }
    if (flat.length) this.broadcast({ t: 'many', cells: flat });
    if (toy.keep) this.onDirty();
  }

  clearToys(key) {
    const list = this.toys?.get(key);
    if (!list) return;
    for (const toy of list) if (!toy.keep) this.popToy(toy);
    this.toys.delete(key);
  }

  // The blocks of toys that are for now (so they're not saved).
  tempToyKeys() {
    const out = new Set();
    for (const list of this.toys?.values() || []) for (const toy of list) if (!toy.keep) for (const [x, y, z, b] of toy.cells) if (this.world.get(blockKey(x, y, z)) === b) out.add(blockKey(x, y, z));
    return out;
  }

  broadcast(msg, except) {
    for (const c of this.clients.values()) if (c !== except && c.joined) c.send(msg);
  }

  // Simple token bucket so one client can't flood everyone.
  allow(client, kind, perSecond, burst) {
    const now = Date.now();
    const b = (client.buckets[kind] ??= { tokens: burst, t: now });
    b.tokens = Math.min(burst, b.tokens + ((now - b.t) / 1000) * perSecond);
    b.t = now;
    if (b.tokens < 1) return false;
    b.tokens--;
    return true;
  }

  seen(name) {
    this.names[nameKey(name)] = Date.now();
  }

  // ---------- Coins and the store ----------

  // In the library (or just outside its doors)?
  atLibrary(client) {
    const r = this.places?.library?.rect, p = client.pos;
    return !!(r && p && p[0] >= r[0] - 2 && p[0] <= r[2] + 3 && p[2] >= r[1] - 2 && p[2] <= r[3] + 3);
  }

  // Someone back from shopping for `key` (or out too long: see updateErrands). n: who brought it.
  deliverErrand(key, n = null, id = undefined) {
    const w = this.wallets[key], e = w?.errand;
    if (!e || (id !== undefined && e.id !== id)) return; // (an older errand's done already: this one's someone else's)
    delete w.errand;
    let change = e.change;
    const food = SHOP_TOOLS[e.item]?.food;
    if (food && (w.pantry?.[food] || 0) < MAX_PANTRY) {
      w.pantry ??= {};
      w.pantry[food] = (w.pantry[food] || 0) + 1;
    } else if (!food && !w.owned.includes(e.item)) w.owned.push(e.item);
    else change += SHOP_ITEMS.find(([i]) => i === e.item)?.[1] || 0; // (got one already: the coins back)
    w.coins += change;
    this.onDirty();
    if (n) this.npcs.say(n, `🎁 ${pickOne(['Surprise!', 'For you!', 'I\'m home!'])} 🏡`, true);
    const client = this.clientNamed(key);
    if (!client) return;
    this.sendWallet(client);
    client.send({ t: 'family_gift', who: e.who, item: e.item, change });
  }

  // Anybody out shopping too long (stuck, or the game restarted while they were out): they're back.
  updateErrands() {
    const late = Date.now() - ERRAND_LATE;
    for (const [key, w] of Object.entries(this.wallets)) if (w.errand && w.errand.at < late) this.deliverErrand(key);
  }

  wallet(client) {
    const w = (this.wallets[nameKey(client.name)] ??= { coins: 0, owned: [], day: '' });
    w.found ??= [];
    w.fish ??= [];
    w.agent ??= { files: [], clear: false };
    w.guests ??= [];
    w.can ??= 0;
    w.clubs ??= {};
    w.badges ??= [];
    w.streak ??= 0;
    w.hunger ??= HUNGER_FULL; // (full up, to start with)
    w.pantry ??= {}; // your lunchbox
    w.ate ??= [];
    return w;
  }

  sendWallet(client) {
    const w = this.wallet(client);
    client.send({ t: 'wallet', coins: w.coins, owned: w.owned, found: w.found, vacation: !!this.vacationOf(client), land: w.land || 0, isleLand: w.isleLand || 0, agent: { files: w.agent.files.length, need: this.filesNeeded(), clear: w.agent.clear }, can: w.can, clubs: w.clubs, badges: w.badges, streak: w.streak, tricks: w.tricks || {}, hunger: Math.round(w.hunger ?? HUNGER_FULL), pantry: w.pantry || {}, tacoDay: w.tacoDay ?? -1, tacos: w.tacos || 0 });
  }

  // ---------- Build challenges (Builder Bea's cards) ----------

  // What's on someone's land (home and vacation): how many of each block, doors, lights, music
  // blocks, and Build Book things. Null if they haven't any land.
  landCounts(client) {
    const key = nameKey(client.name);
    const lands = this.claims.filter(c => c.key === key);
    if (!lands.length) return null;
    const counts = { blocks: {}, structures: {}, doors: 0, lights: 0, music: 0 };
    const finder = new Structures({ get: (x, y, z) => this.get(x, y, z) });
    for (const l of lands) {
      for (let x = l.x0; x <= l.x1; x++) for (let z = l.z0; z <= l.z1; z++) for (let y = 0; y <= WORLD.maxY; y++) {
        const v = this.get(x, y, z);
        if (!v) continue;
        for (const part of [itemOf(v), floorOf(v)]) {
          const id = blockId(part);
          if (!id) continue;
          counts.blocks[id] = (counts.blocks[id] || 0) + 1;
          const def = BLOCKS[id];
          if (def?.shape === 'door' && !(blockMeta(part) & DOOR_TOP)) counts.doors++;
          if (def?.light) counts.lights++;
          if (def?.music) counts.music++;
        }
        const s = finder.detect(x, y, z);
        if (s) counts.structures[s.type] = (counts.structures[s.type] || 0) + 1;
      }
    }
    return counts;
  }

  // Builder Bea's cards, checked against what's on their land: any newly done are paid for.
  sendChallenges(client) {
    const counts = this.landCounts(client), w = this.wallet(client), won = [];
    w.challenges ??= [];
    w.cardParts ??= [];
    const list = CHALLENGES.map(ch => {
      // (A part she's seen before stays ticked, even if it's been cleared away to make room.)
      const have = ch.parts.map((p, i) => {
        const key = `${ch.id}:${i}`, n = counts ? partCount(p, counts) : 0;
        if (w.cardParts.includes(key)) return Math.max(n, p.n);
        if (n >= p.n) {
          w.cardParts.push(key);
          this.onDirty();
        }
        return n;
      });
      if (counts && !w.challenges.includes(ch.id) && ch.parts.every((p, i) => have[i] >= p.n)) {
        w.challenges.push(ch.id);
        w.coins += ch.coins;
        won.push(ch.id);
      }
      return { id: ch.id, have, done: w.challenges.includes(ch.id) };
    });
    client.send({ t: 'challenges', land: !!counts, list, won });
    if (won.length) {
      this.sendWallet(client);
      for (const id of won) this.progress(client, 'builder', id);
      this.broadcast({ t: 'chat', system: true, text: `🏗️ ${client.name} built ${won.map(id => CHALLENGES.find(c => c.id === id).icon).join(' ')}! ⭐` }, client);
      this.onDirty();
    }
  }

  // A pet hat, or a premium hairdo from the salon, is only for those who bought it.
  ownLook(client, look) {
    const owned = this.wallet(client).owned;
    if (look.petHat !== 'none' && !owned.includes(hatItem(look.petHat))) look.petHat = 'none';
    // (Hairdos from the salon, costume hats, and everything else bought round town: only if bought.)
    return ownedOnly(look, owned);
  }

  // ---------- Clubs ----------

  // Has this player earned this club's badge (and its perk)?
  perk(client, club) {
    return this.wallet(client).badges.includes(club);
  }

  // A step toward one of a club's tasks (by `n`, or up to `n` with `to`). All the tasks done: the
  // badge, its coins and its perk, and everybody hears about it.
  progress(client, club, task, n = 1, to = false) {
    const def = clubById(club), t = def?.tasks.find(k => k.id === task);
    if (!t || !client?.joined) return;
    const w = this.wallet(client);
    if (w.badges.includes(club)) return;
    const counts = (w.clubs[club] ??= {});
    const was = counts[task] || 0, now = Math.min(t.goal, Math.floor(to ? n : was + n));
    if (now <= was) return;
    counts[task] = now;
    client.send({ t: 'club_step', club, task, n: now, goal: t.goal });
    if (def.tasks.every(k => (counts[k.id] || 0) >= k.goal)) {
      w.badges.push(club);
      w.coins += def.reward.coins;
      client.send({ t: 'badge', club, coins: def.reward.coins });
      if (club === 'tunnel') client.send({ t: 'underground', ...this.undergroundInfo() }); // (now you know the secret)
      this.broadcast({ t: 'chat', system: true, text: `🏅 ${client.name} earned the ${def.icon} ${def.name} badge!` }, client);
      this.log(`${client.name} earned the ${def.name} badge`);
      this.npcs.headline(`${client.name} just earned the ${def.icon} ${def.name} badge! Congratulations! 🏅`);
    }
    this.sendWallet(client);
    this.onDirty();
  }

  // A Mystery Box: something from one of the stores you don't have yet (a surprise!).
  openMysteryBox(client, price) {
    const w = this.wallet(client);
    const reply = text => client.send({ t: 'chat', system: true, text });
    const prizes = SHOP_ITEMS.filter(([i, p]) => typeof i === 'number' && !isleOnly(i) && p <= 30 && !w.owned.includes(i)).map(([i]) => i);
    if (!prizes.length) return reply('🎁 You have everything a Mystery Box could hold!');
    if (w.coins < price) return reply(`🪙 A Mystery Box costs ${price} coins, and you have ${w.coins}.`);
    const prize = prizes[Math.floor(Math.random() * prizes.length)];
    w.coins -= price;
    w.owned.push(prize);
    this.sendWallet(client);
    client.send({ t: 'mystery', item: prize });
    this.progress(client, 'gold', 'shop');
    this.onDirty();
  }

  // ---------- The Secret Agency ----------

  cleared(client) {
    return !!this.wallet(client).agent.clear;
  }

  // How many TOP SECRET files there are to find (three, unless there wasn't room for them all).
  filesNeeded() {
    return Math.min(FILES_NEEDED, this.places?.files?.length || FILES_NEEDED);
  }

  // Is this somewhere you need clearance to be? (Inside the base.)
  inBase(x, y, z) {
    return inZone(this.places?.base?.zone, x, y, z);
  }

  // Can this go down here? (Things from the Luxe Store need buying first; world-only things,
  // like the lodge's ski rack, are never put down by players: only kept as they are.)
  mayPlace(client, b, old, x) {
    if (isleOnly(b) && !isleOnly(old) && x < ISLE_SIDE) return false; // (from Tiki Treasures: only on Paradise Island)
    if (BLOCKS[blockId(itemOf(old))]?.secretFile && blockId(itemOf(b)) !== blockId(itemOf(old))) return false; // (they stay where they're hidden)
    const same = (old & ~(15 << 8)) === (b & ~(15 << 8));
    if (isExclusive(b) && !this.owns(client, b) && !(isExclusive(old) && same)) return false;
    const worldOnly = v => BLOCKS[itemOf(v) & 255]?.worldOnly || BLOCKS[floorOf(v) & 255]?.worldOnly;
    return !worldOnly(b) || (worldOnly(old) && blockId(itemOf(old)) === blockId(itemOf(b)));
  }

  // Someone's land: their home land, and their vacation land (if they have any).
  homeOf(client) {
    const key = nameKey(client.name);
    return this.claims.find(c => c.key === key && !c.vacation && !c.isle) || null;
  }

  vacationOf(client) {
    const key = nameKey(client.name);
    return this.claims.find(c => c.key === key && c.vacation) || null;
  }

  isleLandOf(client) {
    const key = nameKey(client.name);
    return this.claims.find(c => c.key === key && c.isle) || null;
  }

  owns(client, v) {
    const owned = this.wallet(client).owned;
    if (typeof v === 'string') return !SHOP_TOOLS[v] || owned.includes(v);
    return [itemOf(v) & 255, floorOf(v) & 255].every(id => !BLOCKS[id]?.price || owned.includes(id));
  }

  pay(client, amount) {
    this.wallet(client).coins += amount;
    this.sendWallet(client);
    this.onDirty();
  }

  // A gold coin somewhere out of doors: on a road, a path or the grass, with sky above.
  dropCoin() {
    for (let tries = 0; tries < 60; tries++) {
      const x = Math.floor(Math.random() * 220) - 110, z = Math.floor(Math.random() * 220) - 110;
      const here = this.get(x, 0, z);
      if (here && shapeOf(here) !== 'flat') continue;
      if (blockId(itemOf(here)) === 36) continue; // not in the water
      let open = true;
      for (let y = 1; y < 12 && open; y++) if (this.get(x, y, z)) open = false;
      if (!open || [...this.coins.values()].some(c => Math.hypot(c[0] - x, c[2] - z) < 8)) continue;
      // Bronze (1), silver (2), gold (3), and now and then a diamond (5)!
      const r = Math.random(), value = r < 0.08 ? 5 : r < 0.22 ? 3 : r < 0.48 ? 2 : 1;
      const id = this.nextCoin++;
      this.coins.set(id, [x + 0.5, 0, z + 0.5, value]);
      this.broadcast({ t: 'coin_new', id, x: x + 0.5, y: 0, z: z + 0.5, value });
      return;
    }
  }

  // ---------- Holidays (since v0.80) ----------

  // Every tick: which holiday is it (a real one by the calendar, or the game's own); its treats
  // topped up; and on a fireworks holiday, a show over the town square every night (New Year's
  // counts down to midnight first).
  updateHoliday(before) {
    const t = this.timers;
    if (t.holiday <= 0) {
      t.holiday = 1;
      const id = this.forceHoliday !== undefined ? this.forceHoliday : holidayNow(this.day); // (forceHoliday: for trying one out)
      if (id !== this.holiday) this.setHoliday(id);
    }
    const h = HOLIDAYS[this.holiday];
    if (!h) return;
    if (t.treats <= 0) {
      t.treats = this.treats.size < TREAT_COUNT / 2 ? 0.3 : 3;
      if (this.treats.size < TREAT_COUNT) this.dropTreat();
    }
    if (h.fireworks && isNightTime(this.time) && t.fireworks <= 0 && this.clients.size) {
      t.fireworks = 1.5 + Math.random() * 2.5;
      this.townFirework();
    }
    if (h.countdown && this.time < before + 1) {
      // The last ten seconds to midnight: 10… 9… … then a big burst.
      for (let k = 10; k >= 0; k--) {
        const at = MIDNIGHT - k;
        if (before < at && this.time >= at) {
          this.broadcast({ t: 'countdown', n: k, icon: h.icon });
          if (!k) {
            for (let i = 0; i < 8; i++) setTimeout(() => this.townFirework(), i * 250);
            this.npcs.breaking(`🎆 HAPPY NEW YEAR, BuildZone!!! 🎉🎆`);
          }
        }
      }
    }
  }

  setHoliday(id) {
    const was = this.holiday;
    this.holiday = id;
    for (const tid of this.treats.keys()) this.broadcast({ t: 'treat_gone', id: tid });
    this.treats.clear();
    this.treatCounts.clear();
    this.feasts.clear();
    this.doorSpotsCache = null;
    this.broadcast({ t: 'holiday', id });
    if (id) {
      this.log(`It's ${HOLIDAYS[id].name}!`);
      this.npcs.onHoliday(id);
    } else if (was) this.log(`${HOLIDAYS[was].name} is over`);
  }

  // A firework over the town square (everyone sees it go up).
  townFirework() {
    const colors = HOLIDAYS[this.holiday]?.lamps || ['#ffffff'];
    const x = (Math.random() - 0.5) * 40, z = (Math.random() - 0.5) * 40;
    this.broadcast({ t: 'fx', kind: 'firework', x, y: 0, z, color: colors[Math.floor(Math.random() * colors.length)], seed: Math.random() });
  }

  // Where Halloween candy goes: on the doorsteps of the town's houses (outside the front door,
  // under the open sky). Worked out once per Halloween.
  doorSpots() {
    if (this.doorSpotsCache) return this.doorSpotsCache;
    const spots = [];
    for (const [k, v] of this.world) {
      if (blockId(itemOf(v)) !== DOOR || blockMeta(itemOf(v)) & DOOR_TOP) continue;
      const [x, y, z] = k.split(',').map(Number);
      if (y !== 0 || Math.abs(x) > 300 || Math.abs(z) > 300) continue;
      // (The step right outside is often under the roof's overhang: the candy goes one further
      // out, on the path, under the open sky. Inside, that'd be under the ceiling: not there.)
      const walkable = (cx, cz) => [0, 1].every(yy => { const v2 = this.get(cx, yy, cz); return !v2 || shapeOf(v2) === 'flat'; });
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const sx = x + 2 * dx, sz = z + 2 * dz;
        if (!walkable(x + dx, z + dz) || !walkable(sx, sz)) continue;
        let open = true;
        for (let yy = 2; yy < 12 && open; yy++) if (this.get(sx, yy, sz)) open = false;
        if (open) spots.push([sx, sz]);
      }
    }
    return (this.doorSpotsCache = spots);
  }

  // A holiday treat somewhere out of doors (like a gold coin), now and then a big one.
  dropTreat() {
    const h = HOLIDAYS[this.holiday];
    if (!h) return;
    const doors = h.treat.doors ? this.doorSpots() : [];
    for (let tries = 0; tries < 60; tries++) {
      let x, z;
      if (doors.length && Math.random() < 0.8) [x, z] = doors[Math.floor(Math.random() * doors.length)];
      else {
        x = Math.floor(Math.random() * 240) - 120;
        z = Math.floor(Math.random() * 240) - 120;
      }
      const here = this.get(x, 0, z);
      if (here && shapeOf(here) !== 'flat') continue;
      if (blockId(itemOf(here)) === 36) continue;
      let open = true;
      for (let y = 1; y < 12 && open; y++) if (this.get(x, y, z)) open = false;
      if (!open || [...this.treats.values()].some(c => Math.hypot(c[0] - x - 0.5, c[2] - z - 0.5) < 5)) continue;
      const value = Math.random() < 0.06 ? TREAT_BIG : TREAT_VALUE;
      const id = this.nextTreat++;
      this.treats.set(id, [x + 0.5, 0, z + 0.5, value]);
      this.broadcast({ t: 'treat_new', id, x: x + 0.5, y: 0, z: z + 0.5, value });
      return;
    }
  }

  // ---------- Messages ----------

  // (A mistake handling one message is written down, not allowed to stop the game for all.)
  handle(client, msg) {
    if (!msg || typeof msg !== 'object') return;
    try {
      this.handleMessage(client, msg);
    } catch (err) {
      if (!this.onError) throw err;
      this.onError(`the "${String(msg.t).slice(0, 30)}" message`, err);
    }
  }

  handleMessage(client, msg) {
    client.heard = Date.now();
    if (msg.t === 'join') {
      if (!client.joined) this.join(client, msg);
      client.activeAt = Date.now();
      return;
    }
    if (!client.joined) return;
    // Anything they do counts as being here (not what their game sends by itself).
    if (!PASSIVE.has(msg.t)) this.active(client);
    const handler = typeof msg.t === 'string' && Object.hasOwn(this.handlers, msg.t) ? this.handlers[msg.t] : null; // (only the game's own)
    if (handler) handler.call(this, client, msg);
  }

  join(client, msg) {
    client.name = cleanName(msg.name);
    client.look = this.ownLook(client, sanitizeLook(msg.look));
    client.joined = true;
    // Still "here" on an old page that's gone quiet? That's them, back after closing the browser
    // or tablet without the server hearing (a sleeping phone, dropped wi-fi): carry on from where
    // that page last was, and hang it up.
    for (const old of this.sameName(client, true)) {
      if (Date.now() - old.heard < 3000) continue; // (someone actually playing under this name)
      if (old.moved) this.rememberSpot(old);
      this.disconnect(old);
      old.drop?.();
    }
    // Still playing on another computer too? Wherever was played on last counts.
    for (const old of this.sameName(client, true)) if (old.moved) this.rememberSpot(old);
    const lastSeen = this.names[nameKey(client.name)];
    if (lastSeen && Date.now() - lastSeen > 24 * 3600 * 1000) this.npcs.headline(`Welcome back to BuildZone, ${client.name}! We missed you! 👋`);
    this.seen(client.name);
    // Your best friend (from Friendship Park) comes along again.
    const pal = this.palOf(client);
    if (pal && !pal.follow) pal.follow = client.id;
    client.send({
      t: 'welcome',
      id: client.id,
      build: this.build, // (the server's version of the game files; none in single player)
      time: this.time,
      dayLength: DAY_LENGTH,
      world: this.perk(client, 'tunnel') ? this.flatBlocks() : aboveGround(this.flatBlocks()),
      paints: [...this.paints],
      holes: [...this.holes.keys()].map(k => k.split(',').map(Number)),
      ...(this.perk(client, 'tunnel') ? { tunnels: this.undergroundInfo().tunnels } : {}),
      signs: this.signList(),
      cars: [...this.vehicles.values()].map(publicVehicle),
      claims: this.claims,
      players: [...this.clients.values()].filter(o => o.joined && o !== client).map(publicPlayer),
      npcs: this.npcs.info(),
      fares: this.fares.info(),
      homePumps: this.gas.info(),
      secrets: this.secretsInfo(client),
      books: this.wallet(client).books || [],
      news: this.npcs.newsInfo(),
      // Where you were when you last left (your game puts you back there if there's room).
      resume: this.spots[nameKey(client.name)]?.slice(0, 4) || null,
      coins: [...this.coins].map(([id, c]) => [id, ...c]),
      holiday: this.holiday,
      treats: [...this.treats].map(([id, c]) => [id, ...c]),
      rain: this.weather?.rain || 0, // (raining right now?)
      snow: this.snowing(), // (it's winter: that's snow, not rain)
      day: this.day, // (for the seasons)
      guards: this.guardedLands(), // land with bodyguards (and who may go in)
      // The Secret Agency's base (its inside, its lasers) and where the TOP SECRET files are.
      base: this.places?.base || null,
      files: (this.places?.files || []).map(f => f.slice(0, 3)),
      shower: this.showerLeft() > 0 ? { kind: this.shower.kind, left: this.showerLeft() } : null, // (raining tacos, or ice cream…? for how much longer)
      mast: this.places?.weather?.mast || null, // the weather station's mast (its cups spin)
      church: this.places?.church || null, // (where everyone sits for Sunday's meeting: see churchui.js)
      train: this.places?.train?.stations || [], // the Loop Express's stations (see train.js)
      funland: this.places?.funland || null, // where Fun Land's rides are (see funrides.js)
      zoo: this.places?.zoo || null, // the zoo's pens (see zooanimals.js)
      farm: this.places?.farm || null, // the farm's pastures, fields and windmill (see farmanimals.js)
      raceway: this.places?.raceway || null, // the go-kart track: its lights, checkpoints and board (see kartui.js)
      laps: this.laps.map(r => [r.name, r.ms]),
      space: this.places?.space || null, // the Space Center: the rocket, the gate, the landing zone (see rocketui.js)
      rocket: this.rocketState(),
      stadium: this.places?.stadium || null, // the stadium: the field, the goals, the fans (see stadiumui.js)
      sball: this.ballState(),
      golf: this.places?.golf || null, // the mini golf course (see golfui.js)
      hospital: this.places?.hospital || null, // the hospital (its beds make you better)
      mall: this.places?.mall || null, // the mall (its escalators carry you)
      library: this.places?.library?.rect || null, // the library (pull a book off a shelf)
      cinema: this.places?.cinema || null, // the cinema: its screen and marquee (see cinemaui.js)
      temple: this.places?.temple || null, // the Salt Lake Temple: where to draw its carving (see templeview.js)
      castle: this.places?.castle || null, // the castle: its levers and treasures
      dealer: this.places?.dealer || null, // BuildZone Motors (selling a car back: park it there)
      golfBoard: this.golfBoard.map(r => [r.name, r.total]),
      intl: this.places?.isle_air ? [this.places.intlair, this.places.isle_air] : null, // the airports for Paradise Island (see airlineui.js)
      airport: this.places?.airport || null, // the airport (its lights: see airportlights.js)
      fires: this.fires.map(({ id, x, z, hp }) => ({ id, x, z, hp: Math.round(hp) })), // fires burning in town (see firehose.js)
      landmarks: Object.entries(this.places || {}).filter(([, p]) => p && Number.isFinite(p.x) && Number.isFinite(p.z)).map(([k, p]) => [k, p.x, p.z]),
    });
    // Coins: your wallet, and a little present the first time you play each day.
    const wallet = this.wallet(client);
    const today = new Date().toISOString().slice(0, 10);
    if (wallet.day !== today) {
      // Every day in a row you come to play, the bonus grows (and the Gold Club adds a bit).
      const yesterday = new Date(Date.now() - DAY_MS).toISOString().slice(0, 10);
      wallet.streak = wallet.day === yesterday ? wallet.streak + 1 : 1;
      wallet.day = today;
      const bonus = DAILY_BONUS + Math.min(STREAK_MAX, (wallet.streak - 1) * 2) + (this.perk(client, 'gold') ? 5 : 0) + (this.perk(client, 'golf') ? 3 : 0) + (this.perk(client, 'castle') ? 5 : 0);
      wallet.coins += bonus;
      client.send({ t: 'daily', coins: bonus, streak: wallet.streak });
      this.onDirty();
    }
    this.sendWallet(client);
    this.quests.send(client);
    this.gas.joined(client);
    this.builders.joined(client);
    this.air.joined(client);
    if (this.playground.game) this.playground.send(client); // (a game on the square: they can see who's it)
    this.broadcast({ t: 'join', ...publicPlayer(client) }, client);
    this.broadcast({ t: 'chat', system: true, text: `${client.name} joined` });
    this.log(`${client.name} joined (${this.clients.size} online)`);
  }

  // bail: jumping out of an airplane in flight, { vel } (how fast it was going): it carries on
  // without you, and crashes.
  leaveVehicle(client, bail = null) {
    const v = this.vehicles.get(client.car);
    client.car = 0;
    client.kart = null; // (a lap at the raceway: off)
    if (!v) return;
    // Down the Chinook's rope (since v1.62): it stays up there, waiting.
    const rope = !!bail?.rope && v.driver === client.id && !!VEHICLES[v.kind].easy && this.airborne(v) && (v.fuel > 0 || v.cans > 0);
    // Your own vehicle: wherever you leave it is where it lives now.
    const home = this.homes.get(v.home);
    // (Not an airplane someone's jumped out of, up in the sky: it stays parked where it was.)
    if (home?.key && v.driver === client.id && !rope && !(VEHICLES[v.kind].plane && this.airborne(v))) {
      Object.assign(home, { x: v.x, y: v.y, z: v.z, h: v.h });
      this.onDirty();
    }
    if (v.passengers.includes(client.id)) {
      v.passengers = v.passengers.filter(id => id !== client.id);
      this.broadcast({ t: 'car_driver', ...publicVehicle(v) });
      return;
    }
    if (v.driver !== client.id) return;
    v.driver = 0;
    v.idleAt = Date.now();
    v.speed = v.steer = v.pitch = v.roll = v.rotor = 0;
    // (A police car's or fire truck's flashing lights stay on when you get out, if they were on:
    // only the siren (and the hose) stops. The camper's roof and such go back down.)
    v.siren = v.siren && (v.kind === 'police' || v.kind === 'firetruck') ? 1 : 0;
    if (rope) {
      Object.assign(v, { hover: client.id, hoverFar: 0, rotor: 1 });
      this.broadcast({ t: 'car_driver', ...publicVehicle(v) });
      this.onDirty();
      return;
    }
    // An airplane in the air with nobody flying it: down it goes (see updateFalling)!
    if (VEHICLES[v.kind].plane && this.airborne(v)) {
      const vel = numbers(bail?.vel, 3) || v.vel || [0, 0, 0];
      const sp = Math.hypot(...vel), k = sp > 60 ? 60 / sp : 1;
      v.falling = { vx: vel[0] * k, vy: vel[1] * k, vz: vel[2] * k, spin: (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.6), t: 0 };
      this.broadcast({ t: 'car_driver', ...publicVehicle(v) });
      const { vx, vy, vz, spin } = v.falling;
      this.broadcast({ t: 'plane_fall', id: v.id, x: v.x, y: v.y, z: v.z, h: v.h, p: v.pitch || 0, vx, vy, vz, spin });
      return;
    }
    // Nobody flying it any more? It drops to the ground.
    if (VEHICLES[v.kind].flying && !VEHICLES[v.kind].plane) {
      const x = Math.floor(v.x), z = Math.floor(v.z), start = v.y;
      v.y = Math.ceil(v.y - 0.05);
      while (v.y > 0 && !this.isSolid(x, v.y - 1, z)) v.y--;
      if (start - v.y > 3 && !VEHICLES[v.kind].easy) {
        this.damageVehicle(v, Math.min(45, (start - v.y) * 3), [0, 0, 0]);
        if (!this.vehicles.has(v.id)) return;
      }
    }
    this.broadcast({ t: 'car_driver', ...publicVehicle(v) });
    this.onDirty();
  }

  // ---------- A Chinook left hovering, with its rope down (since v1.62) ----------

  // What's under it.
  under(v) {
    const x = Math.floor(v.x), z = Math.floor(v.z);
    let y = Math.ceil(v.y - 0.05);
    while (y > 0 && !this.isSolid(x, y - 1, z)) y--;
    return y;
  }

  // Whoever left it there has left the game: down it comes, by itself (all at once if there's
  // nobody left to see).
  hoverLeft(client) {
    for (const v of this.vehicles.values()) {
      if (v.hover !== client.id) continue;
      this.landHover(v);
      if (![...this.clients.values()].some(c => c.joined)) this.updateHover(1000);
    }
  }

  landHover(v) {
    v.hover = 0;
    v.landing = true;
    this.broadcast({ t: 'car_driver', ...publicVehicle(v) });
  }

  updateHover(dt) {
    for (const v of this.vehicles.values()) {
      if (v.hover) {
        // (It waits as long as you're about. Gone right across the world for a few minutes? It lands.)
        const c = this.clients.get(v.hover);
        v.hoverFar = c && Math.hypot(c.pos[0] - v.x, c.pos[2] - v.z) < HOVER_NEAR ? 0 : v.hoverFar + dt;
        if (!c || v.hoverFar > HOVER_WAIT) this.landHover(v);
      } else if (v.landing) {
        const y = this.under(v);
        v.y = Math.max(y, v.y - 5 * dt);
        v.rotor = 1;
        if (v.y > y) continue;
        v.landing = false;
        v.rotor = 0;
        v.idleAt = Date.now();
        const home = this.homes.get(v.home);
        if (home?.key) Object.assign(home, { x: v.x, y: v.y, z: v.z, h: v.h });
        this.broadcast({ t: 'car_driver', ...publicVehicle(v) });
        this.onDirty();
      }
    }
  }

  // Is this vehicle up in the air (more than a couple of blocks above what's under it)?
  airborne(v) {
    const x = Math.floor(v.x), z = Math.floor(v.z);
    for (let y = Math.floor(v.y + 0.05); y > Math.floor(v.y) - 3; y--) if (y <= 0 || this.isSolid(x, y - 1, z)) return false;
    return true;
  }

  // Airplanes nobody's flying any more, falling out of the sky (everyone's game shows the same
  // fall: see fallPlane in cars.js). When one hits: a crash, and a ball of fire!
  updateFalling(dt) {
    for (const v of this.vehicles.values()) {
      const f = v.falling;
      if (!f) continue;
      f.t += dt;
      f.vy -= 9.8 * 0.8 * dt;
      f.vx *= Math.exp(-0.15 * dt);
      f.vz *= Math.exp(-0.15 * dt);
      const nx = clampWorld(v.x + f.vx * dt), ny = v.y + f.vy * dt, nz = clampWorld(v.z + f.vz * dt);
      const hit = ny <= 0 || f.t > 40 || [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(([dx, dz]) => this.isSolid(Math.floor(nx + dx), Math.floor(ny + 0.3), Math.floor(nz + dz)));
      if (!hit) {
        [v.x, v.y, v.z] = [nx, ny, nz];
        continue;
      }
      v.y = Math.max(0, Math.min(v.y, ny + 0.5));
      this.broadcast({ t: 'fx', kind: 'crash', x: v.x, y: v.y, z: v.z });
      this.log(`An airplane crashed (nobody was flying it)`);
      this.destroyVehicle(v);
    }
  }

  // Every vehicle's home should have its vehicle, out in the world or on its way back. (A
  // vehicle destroyed just before the server stopped, or one there was no room for when it was
  // added, used to be gone for good: like the jet.) Any home without either gets it back.
  refillHomes() {
    const out = new Set([...this.vehicles.values()].map(v => v.home)), coming = new Set(this.respawns.map(r => r.home));
    let n = 0;
    for (const home of this.homes.values()) {
      if (out.has(home.id) || coming.has(home.id)) continue;
      this.respawns.push({ home: home.id, at: Date.now() + 3000 });
      n++;
    }
    return n;
  }

  // The airport's airplanes (not anyone's own) left somewhere else, with nobody about, for a
  // while: back to their hangar or spot on the apron, ready for the next pilot. (And the tunnel
  // borers, since v0.90: back to the quarry from wherever they were left, up top or down a tunnel.)
  planesHome(now) {
    const players = [...this.clients.values()].filter(c => c.joined && c.pos);
    for (const v of [...this.vehicles.values()]) {
      const home = this.homes.get(v.home);
      if (!home || home.key || v.key || v.driver || v.passengers.length || !(VEHICLES[v.kind].plane || VEHICLES[v.kind].borer || v.kind === 'citybus')) continue; // (and the city buses, to the depot)
      if (now - (v.idleAt || now) < PLANE_HOME_AFTER * 1000 || (Math.hypot(v.x - home.x, v.z - home.z) < 10 && (home.y < 0 ? Math.abs(v.y - home.y) < 1 : v.y > -0.5))) continue;
      if (players.some(c => Math.hypot(c.pos[0] - v.x, c.pos[2] - v.z) < 40)) continue;
      this.vehicles.delete(v.id);
      this.broadcast({ t: 'car_gone', id: v.id });
      const back = this.spawn(home);
      if (back) this.broadcast({ t: 'car', car: publicVehicle(back) });
      else this.respawns.push({ home: home.id, at: now + 10000 });
      this.log(`A ${VEHICLES[v.kind].name} went back ${v.kind === 'citybus' ? 'to the depot' : VEHICLES[v.kind].plane && !VEHICLES[v.kind].stealth ? 'to the airport' : 'home'}`);
      this.onDirty();
    }
  }

  // Everybody's gone (server.js): every vehicle that isn't somebody's own goes back to where it
  // belongs, wherever it was left, so they're not scattered all over next time. (Somebody's own
  // stays just where it is; one left inside a town Chinook is put down there first.) Returns how
  // many went back.
  vehiclesHome() {
    const away = [...this.vehicles.values()].filter(v => {
      const home = this.homes.get(v.home);
      if (!home || home.key || v.key || v.driver || v.passengers.length || v.npc || v.npcFrom || v.falling) return false;
      return v.aboard || Math.hypot(v.x - home.x, v.z - home.z) > 1 || Math.abs(v.y - home.y) > 1;
    });
    for (const v of away) if (VEHICLES[v.kind].cans) this.cargo.spill(v);
    for (const v of away) {
      this.vehicles.delete(v.id);
      this.broadcast({ t: 'car_gone', id: v.id });
    }
    for (const v of away) {
      const home = this.homes.get(v.home), back = this.spawn(home);
      if (back) this.broadcast({ t: 'car', car: publicVehicle(back) });
      else this.respawns.push({ home: home.id, at: Date.now() + 10000 }); // (something's in its spot: as soon as there's room)
    }
    if (away.length) this.onDirty();
    return away.length;
  }

  // A vehicle as everyone's told about it (outings.js: a family's car, driven off and back).
  publicCar(v) {
    return publicVehicle(v);
  }

  destroyVehicle(v) {
    this.vehicles.delete(v.id);
    this.cargo.spill(v);
    for (const c of this.clients.values()) if (c.inside === v.id) c.inside = 0;
    for (const id of [v.driver, ...v.passengers]) {
      const c = this.clients.get(id);
      if (c) c.car = 0;
    }
    this.broadcast({ t: 'car_destroy', id: v.id, x: v.x, y: v.y, z: v.z });
    this.npcs.onExplosion(v.x, v.y, v.z);
    if (this.homes.has(v.home)) this.respawns.push({ home: v.home, at: Date.now() + VEHICLES[v.kind].respawn * 1000 });
    this.onDirty();
  }

  // Close enough to reach it (or in it).
  nearVehicle(client, v) {
    return client.car === v.id || Math.hypot(client.pos[0] - v.x, client.pos[1] - v.y, client.pos[2] - v.z) < 14;
  }

  // A vehicle's driver moved it (from `was`): it uses gas, and gets dirty (much faster off the
  // road, faster still off the road in the rain), or clean in the car wash.
  driven(v, was) {
    const now = Date.now();
    const dt = Math.min(0.25, (now - (v.drivenAt || now)) / 1000);
    v.drivenAt = now;
    const d = Math.hypot(v.x - was[0], VEHICLES[v.kind].flying ? v.y - was[1] : 0, v.z - was[2]);
    if (d > 12) return; // (a teleporter, not driving)
    // The Speed Club counts how far its members-to-be drive and fly.
    const driver = this.clients.get(v.driver);
    if (driver && d > 0 && !VEHICLES[v.kind].boat) {
      const flying = !!VEHICLES[v.kind].flying;
      driver.distance = (driver.distance || 0) + d;
      if (driver.distance >= 50) {
        this.progress(driver, 'speed', flying ? 'fly' : 'drive', driver.distance);
        driver.distance = 0;
      }
    }
    if (usesFuel(v.kind) && v.fuel > 0 && d > 0) {
      const before = v.fuel;
      v.fuel = Math.max(0, v.fuel - d / TANK_RANGE[v.kind]);
      if (!v.fuel && v.cans > 0) {
        // (Run dry with cans on the rack: one goes in by itself.)
        v.fuel = GAS_CAN;
        this.cargo.setCans(v, v.cans - 1, { poured: true });
      }
      if (!v.fuel || Math.floor(before * 50) !== Math.floor(v.fuel * 50)) this.broadcast({ t: 'car_fuel', id: v.id, fuel: round3(v.fuel) });
    }
    if (!getsDirty(v.kind)) return;
    const x = Math.floor(v.x), z = Math.floor(v.z), y = Math.max(0, Math.floor(v.y + 0.05));
    const here = this.get(x, y, z);
    const before = v.dirt;
    if (isWash(here)) v.dirt = Math.max(0, v.dirt - dt / WASH_TIME);
    else if (d > 0) {
      // (Driving on top of something built is clean; on the bare ground, or sand or snow, it's muddy.)
      const under = here || (y > 0 ? this.get(x, y - 1, z) : 0);
      const muddy = !paved(here) && (y === 0 ? !here || MUDDY.has(blockId(itemOf(here))) : MUDDY.has(blockId(itemOf(under))));
      const k = muddy ? 3 * (this.weather?.rain > 0 ? 2 : 1) : 1;
      v.dirt = Math.min(1, v.dirt + d * k / DIRT_RANGE);
    }
    if (!v.dirt && before > 0 && isWash(here) && driver) this.progress(driver, 'mechanic', 'wash');
    if (v.dirt !== before && (!v.dirt || Math.floor(before * 25) !== Math.floor(v.dirt * 25))) {
      this.broadcast({ t: 'car_dirt', id: v.id, dirt: round3(v.dirt), wash: v.dirt < before });
    }
  }

  damageVehicle(v, amount, impact) {
    if (VEHICLES[v.kind].noDamage || v.aboard) return; // (bumper cars: bump all you like)
    v.hp = Math.max(0, v.hp - amount);
    this.broadcast({ t: 'car_hp', id: v.id, hp: Math.round(v.hp), impact });
    if (v.hp <= 0) this.destroyVehicle(v);
  }

  handlers = {
    state(client, msg) {
      // (Pressed a key, moved the mouse, touched the screen since last time? Since v0.74 the game
      // says so; an older page: moving or looking about counts.)
      if (msg.act !== undefined) {
        if (msg.act) this.active(client);
      } else if (Array.isArray(msg.pos) && Array.isArray(msg.rot) && client.pos && (Math.hypot(num(msg.pos[0]) - client.pos[0], num(msg.pos[2]) - client.pos[2]) > 0.3 || Math.abs(num(msg.rot[0]) - client.rot[0]) > 0.02)) this.active(client);
      if (Array.isArray(msg.pos) && Array.isArray(msg.rot) && this.air.allows(client, ...msg.pos)) { // (nobody gets to the island but by airliner)
        client.pos = msg.pos.slice(0, 3).map(num);
        client.rot = msg.rot.slice(0, 2).map(num);
        client.moved = true;
      }
      client.pet = numbers(msg.pet, 5);
      client.ball = numbers(msg.ball, 3);
      client.flags = num(msg.flags) | 0;
      client.size = Math.min(2.5, Math.max(0.3, num(msg.size) || 1)); // (teeny-weeny or ginormous: main.js)
      // When they were there, on their own clock: other players replay their moves at that pace.
      client.ts = Number.isFinite(msg.ts) ? msg.ts : null;
      client.fresh = true;
      client.hold = typeof msg.hold === 'string' || typeof msg.hold === 'number' ? String(msg.hold).slice(0, 16) : '';
      client.drone = this.cleared(client) ? numbers(msg.drone, 4) : 0; // a Secret Agency drone they're flying
    },

    set(client, { x, y, z, b }) {
      if (!(inBounds(x, y, z) || this.underground(client, x, y, z)) || !isValidBlock(b)) return;
      const old = this.get(x, y, z);
      // Things from the Luxe Store can only be put down by someone who bought them.
      if (!this.mayPlace(client, b, old, x)) {
        client.send({ t: 'set', x, y, z, b: old });
        return;
      }
      // Room for a whole ladder or garage door at once. Too fast? Undo it for that player.
      if (!this.allow(client, 'set', 40, 160)) {
        client.send({ t: 'set', x, y, z, b: old });
        return;
      }
      if (isDoorToggle(old, b) && claimAt(this.claims, x, z)?.key === AGENCY.key && !this.cleared(client)) {
        // The Secret Agency's door: locked, unless you've got Top Secret clearance.
        client.send({ t: 'set', x, y, z, b: old });
        this.npcs.halt(client);
        return;
      }
      if (!canBuild(this.claims, client.name, x, z) && !isDoorToggle(old, b)) {
        // Not your land: put the block back the way it was for this player.
        client.send({ t: 'set', x, y, z, b: old });
        if (this.allow(client, 'claimMsg', 0.2, 1)) {
          client.send({ t: 'chat', system: true, text: `🚧 This land belongs to ${claimAt(this.claims, x, z).owner}. Only they can build here.` });
        }
        return;
      }
      // Your own gas pump: on your own land, one on each.
      const pumping = blockId(itemOf(b)) === HOME_PUMP && blockId(itemOf(old)) !== HOME_PUMP;
      const why = pumping && this.gas.whyNot(client, x, y, z);
      if (why) {
        client.send({ t: 'set', x, y, z, b: old });
        client.send({ t: 'chat', system: true, text: why });
        return;
      }
      // The garden: seeds go in grass or dirt (in an empty spot); after that a crop only changes
      // by growing (or being dug up with the hammer).
      const planting = isCrop(b) && !isCrop(old);
      if (planting || (isCrop(old) && b !== 0)) {
        if (!planting || old || blockMeta(b) || !this.soilUnder(x, y, z) || this.crops.filter(c => c.by !== 'farm').length >= MAX_CROPS || this.crops.filter(c => c.by === nameKey(client.name)).length >= MAX_CROPS_EACH) {
          client.send({ t: 'set', x, y, z, b: old });
          return;
        }
      }
      // Flowers only go in the earth (or get a Flower Pot).
      if (isFlower(b) && !isFlower(old) && !this.flowerOk(x, y, z, b)) {
        client.send({ t: 'set', x, y, z, b: old });
        return;
      }
      if (isCrop(old)) this.crops = this.crops.filter(c => c.x !== x || c.y !== y || c.z !== z);
      if (planting) this.crops.push({ x, y, z, by: nameKey(client.name), at: 0 });
      const k = blockKey(x, y, z);
      if (b === 0) this.world.delete(k);
      else this.world.set(k, b);
      // Paint goes with the block: it's gone when the block is broken or replaced.
      carryPaint(this.paints, k, old, b);
      this.carrySign(k, b);
      this.touched(x, y, z);
      this.strays.note(x, y, z, b);
      if (y < -1) this.tellDiggers({ t: 'set', x, y, z, b }, client); // (secret!)
      else this.broadcast({ t: 'set', x, y, z, b }, client);
      if (isDoorToggle(old, b) && itemOf(b) & (DOOR_OPEN << 8)) {
        // A door on someone's guarded land, opened by someone who isn't welcome: a bodyguard shuts it.
        const land = this.guardedLandAt(x, z);
        if (land && !this.welcomeOn(land, client) && !this.slams.some(sl => sl.x === x && sl.z === z)) this.slams.push({ x, y, z, key: land.key, at: Date.now() + 1200 });
      }
      if (pumping) this.gas.placed(x, y, z);
      else if (y === 0 && (isRoad(b) || (old && !b))) this.gas.roadBuilt();
      if (y === -1 && b && !old) this.progress(client, 'tunnel', 'fill'); // something put in a hole
      if (blockId(b) === LOG && blockId(old) !== LOG && this.maybePlant(x, y, z)) this.progress(client, 'nature', 'trees');
      this.wilt(x, y, z); // (a flower given a floor)
      this.wilt(x, y + 1, z); // (the earth under a flower gone)
      this.onDirty();
    },

    // Painting one or more sides of a block (or of the floor under a lamp or door).
    paint(client, { x, y, z, floor, faces }) {
      const v = this.get(x, y, z);
      if (!inBounds(x, y, z) || !v || (floor && !floorOf(v)) || !(faces === null || validFaces(faces))) return;
      const key = blockKey(x, y, z) + (floor ? '|f' : '');
      if (!this.allow(client, 'paint', 20, 60) || !canBuild(this.claims, client.name, x, z)) {
        // Too fast, or not your land: put the paint back the way it was for this player.
        client.send({ t: 'paint', x, y, z, floor: !!floor, faces: this.paints.get(key) || null });
        return;
      }
      if (!faces || faces.every(c => c < 0)) this.paints.delete(key);
      else this.paints.set(key, faces.slice());
      this.touched(x, y, z);
      this.broadcast({ t: 'paint', x, y, z, floor: !!floor, faces: this.paints.get(key) || null }, client);
      this.onDirty();
    },

    // Paying Stormy at the weather station: it rains TACOS (or ice cream, pizza, donuts, or cats and
    // dogs), all over town, for everyone.
    shower(client, { kind }) {
      const def = SHOWERS[kind];
      if (!def || !this.allow(client, 'shower', 0.5, 2)) return;
      const stormy = this.npcs.list.find(n => n.def.weather);
      if (!stormy || !client.pos || Math.hypot(client.pos[0] - stormy.pos[0], client.pos[2] - stormy.pos[2]) > 12) return;
      if (this.showerLeft() > 0) return client.send({ t: 'chat', system: true, text: SHOWERS[this.shower.kind].icon.repeat(3) });
      const w = this.wallet(client);
      if (w.coins < def.price) {
        this.npcs.say(stormy, `You need ${def.price} 🪙 for that! ${def.icon}`, true);
        return;
      }
      w.coins -= def.price;
      this.sendWallet(client);
      this.shower = { kind, until: Date.now() + def.seconds * 1000 };
      this.broadcast({ t: 'shower', kind, seconds: def.seconds, by: client.name });
      this.broadcast({ t: 'chat', system: true, text: `${def.icon} ${client.name} made it rain! ${def.icon}` });
      this.npcs.onShower(kind, client.name);
      this.log(`${client.name} made it rain (${kind})`);
      this.onDirty();
    },

    // Wanting a bed that one of the family is asleep in: they get up for you.
    npc_bed(client, { id }) {
      if (this.allow(client, 'npcBed', 0.5, 2)) this.npcs.helpUp(client, num(id));
    },

    // "I'm here!" (answering "Still there?").
    awake() {},

    // "Still there?" from a browser, every few seconds: yes. (So it knows the connection's fine,
    // even when nothing else is happening.)
    ping(client) {
      if (this.allow(client, 'ping', 1, 4)) client.send({ t: 'pong' });
    },

    chat(client, msg) {
      const text = cleanWords(msg.text, 160); // (rude words become ♥♥♥)
      if (!text || !this.allow(client, 'chat', 1, 5)) return;
      this.broadcast({ t: 'chat', name: client.name, color: client.look.shirtColor, text });
      // (The magic words, by the waterfall cave: a secret.)
      const cave = this.places?.mountain?.cave;
      if (SESAME.test(text) && Array.isArray(cave) && client.pos && Math.hypot(client.pos[0] - cave[0] - 0.5, client.pos[2] - cave[2] - 0.5) < 14) this.foundSecret(client, 'sesame');
    },

    // The secret hangar under the Secret Agency's base: an agent said the magic words (the words
    // themselves never leave their game: NIGHT_CODE in main.js). In the gadget vault, down they
    // go; `up`: through the green arch, back up to the vault. Anywhere else (or without clearance):
    // no, and nothing more.
    hangar(client, { up }) {
      if (!this.allow(client, 'hangar', 1, 3) || !client.pos) return;
      const h = this.places?.base?.hangar, [x, y, z] = client.pos;
      const within = r => x >= r[0] && x < r[2] + 1 && z >= r[1] && z < r[3] + 1;
      const ok = h && !client.car && (up ? y < -2 && within(h.rect) : this.cleared(client) && y > -1 && y < 4 && within(h.vault));
      client.send({ t: 'hangar', to: ok ? (up ? h.up : h.down) : null });
    },

    // A new look, and optionally a new name (when someone picks a saved character).
    look(client, msg) {
      if (!this.allow(client, 'look', 1, 5)) return;
      const oldName = client.name;
      if (msg.name !== undefined) client.name = cleanName(msg.name);
      client.look = this.ownLook(client, sanitizeLook(msg.look));
      this.seen(client.name);
      this.broadcast({ t: 'look', id: client.id, look: client.look, name: client.name }, client);
      if (client.name !== oldName) this.broadcast({ t: 'chat', system: true, text: `${oldName} is now ${client.name}` });
    },

    emote(client, msg) {
      if (!['dance', 'wave'].includes(msg.kind) || !this.allow(client, 'emote', 1, 3)) return;
      this.broadcast({ t: 'emote', id: client.id, kind: msg.kind }, client);
      if (msg.kind === 'dance') {
        this.npcs.onDance(client);
        this.midnightDance(client);
      }
    },

    fx(client, msg) {
      if (!['firework', 'hearts', 'sparkle', 'bubbles', 'balloon', 'volcano', 'feed', 'wish', 'rocket'].includes(msg.kind) || !this.allow(client, 'fx', 5, 10)) return;
      const color = /^#[0-9a-f]{6}$/i.test(msg.color) ? msg.color : '#ffffff';
      this.broadcast({ t: 'fx', kind: msg.kind, x: num(msg.x), y: num(msg.y), z: num(msg.z), color, seed: num(msg.seed), dir: numbers(msg.dir, 3) || undefined }, client);
      if (msg.kind === 'firework') setTimeout(() => this.npcs.onFirework(num(msg.x), num(msg.y) + 30, num(msg.z)), 1600);
    },

    // Lots of blocks at once: the Fill Wand, the Copy Wand's paste, and undoing them.
    // cells: [x, y, z, block, x, y, z, block, …]
    many(client, { cells }) {
      if (!Array.isArray(cells) || cells.length % 4 || cells.length > MAX_MANY * 4) return;
      const back = [];
      const tooFast = !this.allow(client, 'many', 0.7, 3);
      const applied = [];
      let blocked = null;
      for (let i = 0; i < cells.length; i += 4) {
        const [x, y, z, b] = cells.slice(i, i + 4);
        if (!(inBounds(x, y, z) || this.underground(client, x, y, z)) || !isValidBlock(b)) continue;
        const old = this.get(x, y, z);
        if (tooFast || !canBuild(this.claims, client.name, x, z) || !this.mayPlace(client, b, old, x) || (isFlower(b) && !isFlower(old) && !this.flowerOk(x, y, z, b)) || (blockId(itemOf(b)) === HOME_PUMP && blockId(itemOf(old)) !== HOME_PUMP)) {
          // Not allowed: put it back the way it was for this player.
          back.push(x, y, z, old);
          if (!tooFast) blocked ??= claimAt(this.claims, x, z);
          continue;
        }
        if (old === b) continue;
        const k = blockKey(x, y, z);
        if (b === 0) this.world.delete(k);
        else this.world.set(k, b);
        carryPaint(this.paints, k, old, b);
        this.carrySign(k, b);
        this.touched(x, y, z);
        this.strays.note(x, y, z, b);
        applied.push(x, y, z, b);
      }
      if (applied.length) {
        this.gas.roadBuilt();
        // (Anything in the tunnels is only for Tunnel Diggers to know about.)
        const open = [], secret = [];
        for (let i = 0; i < applied.length; i += 4) (applied[i + 1] < -1 ? secret : open).push(...applied.slice(i, i + 4));
        if (open.length) this.broadcast({ t: 'many', cells: open }, client);
        if (secret.length) this.tellDiggers({ t: 'many', cells: secret }, client);
        this.onDirty();
      }
      if (back.length) client.send({ t: 'many', cells: back });
      for (let i = 0; i < applied.length; i += 4) {
        this.wilt(applied[i], applied[i + 1], applied[i + 2]);
        this.wilt(applied[i], applied[i + 1] + 1, applied[i + 2]);
      }
      if (blocked && this.allow(client, 'claimMsg', 0.2, 1)) client.send({ t: 'chat', system: true, text: `🚧 Some of that is ${possessive(blocked.owner)} land, so it was left alone.` });
      if (tooFast) client.send({ t: 'chat', system: true, text: '🐢 Whoa, slow down! Wait a moment between big builds.' });
    },

    // Water balloons: everyone's game shows the balloon flying (and works out who it hits).
    throw(client, msg) {
      if (!this.allow(client, 'throw', 4, 8)) return;
      const p = numbers(msg.p, 3), v = numbers(msg.v, 3);
      if (!p || !v) return;
      const color = /^#[0-9a-f]{6}$/i.test(msg.color) ? msg.color : '#42a5f5';
      this.broadcast({ t: 'throw', id: client.id, p, v: v.map(n => Math.max(-40, Math.min(40, n))), color }, client);
      this.npcs.onThrow(client, p, v, color);
    },

    // Picking up a gold coin (you have to really be next to it).
    coin(client, { id }) {
      const c = this.coins.get(id);
      if (!c || !this.allow(client, 'coin', 6, 10)) return;
      const reach = this.perk(client, 'gold') ? 3 * MAGNET : 3; // (the Gold Club's coin magnet)
      if (Math.hypot(client.pos[0] - c[0], client.pos[2] - c[2]) > reach || Math.abs(client.pos[1] - c[1]) > 3) return;
      this.coins.delete(id);
      this.broadcast({ t: 'coin_gone', id, by: client.id });
      this.pay(client, c[3]);
      client.send({ t: 'coin_got', value: c[3] });
      this.progress(client, 'gold', 'coins');
      this.coinTimers.push(Date.now() + 15000 + Math.random() * 25000);
    },

    // Picking up a holiday treat (a present, candy, an egg…): coins, and it counts for the hunt.
    treat(client, { id }) {
      const c = this.treats.get(id), h = HOLIDAYS[this.holiday];
      if (!c || !h || !this.allow(client, 'treat', 6, 10)) return;
      if (Math.hypot(client.pos[0] - c[0], client.pos[2] - c[2]) > 3 || Math.abs(client.pos[1] - c[1]) > 3) return;
      this.treats.delete(id);
      this.broadcast({ t: 'treat_gone', id, by: client.id });
      this.pay(client, c[3]);
      const key = nameKey(client.name), n = (this.treatCounts.get(key) || 0) + 1;
      this.treatCounts.set(key, n);
      (this.treatNames ??= new Map()).set(key, client.name); // (for Skye's leaderboard)
      client.send({ t: 'treat_got', value: c[3], n, big: c[3] >= TREAT_BIG });
      if (h.treat.fills) this.feed(client, 25); // (a pie fills you up a bit)
      if (c[3] >= TREAT_BIG) this.npcs.headline(`${client.name} just found ${h.treat.big}! ${h.treat.icon}✨`);
      else if ([5, 10, 15, 20, 30, 40, 50].includes(n)) this.npcs.headline(`${client.name} has found ${n} ${h.treat.name}! ${h.treat.icon}`);
    },

    // Buying something at the Luxe Store.
    buy(client, { item }) {
      const entry = SHOP_ITEMS.find(([i]) => i === item);
      if (!entry || !this.allow(client, 'buy', 1, 3)) return;
      if (ISLE_STORES.includes(storeOf(item)) && client.region !== 'isle') return; // (only over there)
      const w = this.wallet(client), [, price] = entry;
      const name = typeof item === 'number' ? BLOCKS[item].name : SHOP_TOOLS[item].name;
      const reply = text => client.send({ t: 'chat', system: true, text });
      const food = SHOP_TOOLS[item]?.food;
      if (food) {
        // Food: as much as you like (in your lunchbox, till you eat it).
        w.pantry ??= {};
        if ((w.pantry[food] || 0) >= MAX_PANTRY) return reply(`🍱 Your lunchbox is full of ${FOODS[food].icon}!`);
        // Taco Tuesday: the first few tacos are on the house! 🎉
        const free = food === 'taco' && this.freeTacos(client) > 0;
        // Thanksgiving: a free feast (a few each)! 🦃
        const feast = !free && HOLIDAYS[this.holiday]?.feast && (this.feasts.get(nameKey(client.name)) || 0) < FREE_FEAST;
        if (!free && !feast && w.coins < price) return reply(`🪙 ${FOODS[food].icon} You need ${price} 🪙 for that.`);
        if (feast) {
          const had = (this.feasts.get(nameKey(client.name)) || 0) + 1;
          this.feasts.set(nameKey(client.name), had);
          reply(`🦃 Happy Thanksgiving! FREE! (${FREE_FEAST - had} 🆓 left)`);
        } else if (free) {
          if (w.tacoDay !== this.day) w.tacos = 0;
          w.tacoDay = this.day;
          w.tacos = (w.tacos || 0) + 1;
          reply(`🎉🌮 Taco Tuesday! FREE! (${FREE_TACOS - w.tacos} 🌮🆓 left)`);
          this.progress(client, 'foodie', 'taco');
        } else w.coins -= price;
        w.pantry[food] = (w.pantry[food] || 0) + 1;
        // Hungry? Then you eat it right away (the bar fills up). Full up: it goes in your
        // lunchbox for later.
        if ((w.hunger ?? HUNGER_FULL) < HUNGER_FULL - 1) return this.eatFood(client, food);
        this.sendWallet(client);
        client.send({ t: 'food_got', food, n: w.pantry[food] });
        this.onDirty();
        return;
      }
      if (SHOP_TOOLS[item]?.vehicle) return this.buyRide(client, item, price);
      if (w.owned.includes(item)) return reply(`🛍️ You already have the ${name}!`);
      if (SHOP_TOOLS[item]?.city) {
        // The City Builders' Office: they build it next, or everyone builds twice as fast.
        const what = SHOP_TOOLS[item].city, icon = SHOP_TOOLS[item].icon;
        if (w.coins < price) return reply(`🪙 You need ${price} 🪙 for that.`);
        if (what === 'turbo') {
          if (this.city.turboT > 0) return client.send({ t: 'city_order', icon, wait: true });
          this.city.turboT = 180;
        } else if (!this.city.ask(what, client.pos)) return client.send({ t: 'city_order', icon, wait: true });
        w.coins -= price;
        this.sendWallet(client);
        for (const c of this.clients.values()) if (c.joined && c.region === 'isle') c.send({ t: 'city_order', icon, who: client.name });
        this.progress(client, 'gold', 'shop');
        this.onDirty();
        return;
      }
      if (item === 'isleland') {
        if ((w.isleLand || 0) >= ISLE_STEPS) return reply(`🏝️ Your island land is already as big as it can get: ${isleMax(ISLE_STEPS)} × ${isleMax(ISLE_STEPS)}.`);
        if (w.coins < price) return reply(`🪙 You need ${price} 🪙 for that.`);
        w.coins -= price;
        w.isleLand = (w.isleLand || 0) + 1;
        this.sendWallet(client);
        client.send({ t: 'land_more', max: isleMax(w.isleLand), isle: true });
        this.progress(client, 'gold', 'shop');
        this.onDirty();
        return;
      }
      if (item === 'mysterybox') return this.openMysteryBox(client, price);
      if (item === 'moreland') {
        // More Land: your home land can be a step bigger (mark it out again with the Land Flag).
        if ((w.land || 0) >= LAND_STEPS) return reply(`🏡 Your land is already as big as it can get: ${landMax(LAND_STEPS)} × ${landMax(LAND_STEPS)}.`);
        if (w.coins < price) return reply(`🪙 You need ${price} 🪙 for that.`);
        w.coins -= price;
        w.land = (w.land || 0) + 1;
        this.sendWallet(client);
        client.send({ t: 'land_more', max: landMax(w.land) });
        this.progress(client, 'gold', 'shop');
        this.onDirty();
        return;
      }
      if (item === VACATION && this.vacationOf(client)) return reply('🏖️ You already have vacation land! Give it up first if you want to buy a flag for somewhere new.');
      if (SHOP_TOOLS[item]?.clearance && !this.cleared(client)) return reply(`🕶️ The ${name} are for Secret Agency agents only! Get Top Secret clearance first (Agent Shadow on the town square knows how).`);
      if (w.coins < price) return reply(`🪙 The ${name} costs ${price} coins, and you have ${w.coins}. Find more coins around town!`);
      w.coins -= price;
      w.owned.push(item);
      this.sendWallet(client);
      this.onDirty();
      reply(`🛍️ You bought the ${name}! ${item === 'bodyguards' && !this.homeOf(client) ? 'Plant your Land Flag somewhere and they\'ll guard it!' : SHOP_TOOLS[item]?.got || (item === HOME_PUMP && '⛽ Put it on your land, by a road (press E, 🌳 Town tab).') || "It's in your items now (press E, 🎉 Fun tab)."}`);
      this.npcs.onBuy(client, item);
      this.progress(client, 'gold', 'shop');
      if (item === 'bodyguards') this.updateGuards();
      if (item === 'family') {
        // A family to start with (change them however you like).
        w.family = [{ name: 'Mom', look: randomLook() }, { name: 'Dad', look: randomLook() }, { name: 'Kiddo', look: randomLook() }];
        this.updateFamilies();
        if (!this.homeOf(client)) reply('🏡 Plant your Land Flag somewhere and your family moves in!');
      }
    },

    // Coach Kai's games: start one (for everyone near the square), or stop playing.
    game_start(client, { kind }) {
      if (this.allow(client, 'game', 0.2, 2)) this.playground.start(client, kind);
    },
    game_quit(client) {
      this.playground.leave(client.id);
      client.send({ t: 'game', kind: null });
    },

    // Checking Builder Bea's cards again (from the cards, wherever you are).
    challenges(client) {
      if (this.allow(client, 'challenges', 0.4, 2)) this.sendChallenges(client);
    },

    // A pet trick (holding Pet Treats): each try counts, and after a few it's learned for good
    // (then it can do it any time, treats or not).
    trick(client, { trick }) {
      if (!trickIndex(trick) || !this.allow(client, 'trick', 0.5, 2)) return;
      const w = this.wallet(client);
      w.tricks ??= {};
      const was = w.tricks[trick] || 0;
      if (was < TRICK_TRIES) {
        if (!w.owned.includes(TREATS)) return;
        w.tricks[trick] = was + 1;
        this.onDirty();
      }
      const n = w.tricks[trick];
      client.send({ t: 'trick', trick, n, learned: n >= TRICK_TRIES, fresh: n >= TRICK_TRIES && was < TRICK_TRIES });
      if (n >= TRICK_TRIES && was < TRICK_TRIES) this.sendWallet(client);
    },

    // Changing your family (names, looks, how many of them).
    // Sending one of your family shopping (since v1.3): some coins, and they bring you
    // something home (outings.js).
    family_errand(client, { i, coins }) {
      const w = this.wallet(client);
      if (!w.owned.includes('family') || !Number.isInteger(i) || !w.family?.[i] || !ERRAND_COINS.includes(coins) || !this.allow(client, 'errand', 0.5, 2)) return;
      const reply = text => client.send({ t: 'chat', system: true, text });
      if (w.errand) return reply('🛒 Somebody is already out shopping. Wait till they\'re back.');
      if (w.coins < coins) return reply(`🪙 You need ${coins} 🪙 for that.`);
      const key = nameKey(client.name), n = this.npcs.familyMember(key, i);
      const outings = this.npcs.outings;
      const gift = pickGift(w, coins, store => !!outings.spotForStore(store));
      if (!gift) return reply('🛒 There is nothing new to buy for that much.');
      const [item, price] = gift;
      w.coins -= coins;
      w.errand = { who: w.family[i].name, item, change: coins - price, at: Date.now(), id: Math.floor(Math.random() * 1e9) };
      this.sendWallet(client);
      this.onDirty();
      if (n && !n.trip && outings.start(n, outings.spotForStore(storeOf(item)), key)) this.npcs.say(n, `🛒 ${pickOne(['Back soon! 👋', 'On my way! 🚶', 'Okay! 😊'])}`, true);
      else w.errand.at -= ERRAND_LATE - 20 * 1000; // (can't get out from here: back in a moment anyway)
    },

    family(client, { members }) {
      const w = this.wallet(client);
      if (!w.owned.includes('family') || !this.allow(client, 'family', 1, 3)) return;
      const clean = cleanFamily(members);
      if (!clean) return;
      w.family = clean;
      this.updateFamilies();
      this.onDirty();
      client.send({ t: 'chat', system: true, text: '🏡 Family saved!' });
    },

    // The library: check a book out (up to MAX_BOOKS), or bring one back. Only in the library.
    book_out(client, { id }) {
      if (!BOOK_IDS.includes(id) || !this.allow(client, 'book', 2, 4) || !this.atLibrary(client)) return;
      const w = this.wallet(client);
      w.books ??= [];
      if (w.books.includes(id) || w.books.length >= MAX_BOOKS) return;
      w.books.push(id);
      client.send({ t: 'books', books: w.books, got: id });
      this.onDirty();
    },
    book_back(client, { id }) {
      if (!BOOK_IDS.includes(id) || !this.allow(client, 'book', 2, 4) || !this.atLibrary(client)) return;
      const w = this.wallet(client);
      if (!w.books?.includes(id)) return;
      w.books = w.books.filter(b => b !== id);
      client.send({ t: 'books', books: w.books });
      this.onDirty();
    },

    // Right-clicking one of the town's people.
    npc_talk(client, { id }) {
      if (this.allow(client, 'talk', 1, 3)) this.npcs.onTalk(client, num(id));
    },

    // Someone got splashed: tell whoever threw it.
    splashed(client, { by }) {
      const thrower = this.clients.get(by);
      if (!thrower || thrower === client || !this.allow(client, 'splashed', 3, 5)) return;
      thrower.send({ t: 'splash_hit', name: client.name });
    },

    // Crossing a finish line: the time since crossing a start line (timed by the racer).
    race(client, { x, y, z, time }) {
      time = Math.round(num(time) * 100) / 100;
      if (!inBounds(x, y, z) || time < 1 || time > 3600 || !this.allow(client, 'race', 0.5, 2)) return;
      const key = blockKey(x, y, z);
      if (!this.isFinish(key)) return;
      const list = (this.races[key] ||= []);
      const me = nameKey(client.name);
      const record = !list.length || time < list[0].time;
      const mine = list.find(r => r.key === me);
      if (!mine || time < mine.time) {
        this.races[key] = list.filter(r => r.key !== me).concat({ name: client.name, key: me, time }).sort((a, b) => a.time - b.time).slice(0, 5);
        this.onDirty();
      }
      const place = this.races[key].findIndex(r => r.key === me && r.time === time);
      const medal = ['🥇', '🥈', '🥉', '4th', '5th'][place] || '';
      this.broadcast({ t: 'chat', system: true, text: `🏁 ${client.name} finished in ${time.toFixed(2)} s!${record ? ' 🥇 NEW RECORD!' : place >= 0 ? ` ${medal} on the leaderboard` : ''}` });
      client.send({ t: 'race_board', board: this.races[key].map(r => [r.name, r.time]) });
      this.pay(client, RACE_PRIZE);
      this.progress(client, 'speed', 'race');
      client.send({ t: 'chat', system: true, text: `🪙 +${RACE_PRIZE} coins for finishing the race!` });
    },

    // The first one in drives; up to two more can ride along as passengers.
    car_enter(client, { id }) {
      const v = this.vehicles.get(id);
      if (!v || client.car || v.falling || v.aboard) return;
      if (v.price) return client.send({ t: 'chat', system: true, text: `💰 This ${VEHICLES[v.kind].name} is for sale: ${v.price} 🪙. Right-click it to buy it!` });
      if (VEHICLES[v.kind].borer && !this.perk(client, 'tunnel')) return; // (Tunnel Diggers only)
      if (VEHICLES[v.kind].stealth && !this.cleared(client)) return; // (the Nighthawk: agents only)
      if (v.npc) return client.send({ t: 'chat', system: true, text: '🚗 Somebody from town is driving that one.' }); // (one of the town's people is driving it)
      if (v.npcFrom && !v.driver) {
        // (Parked by someone out shopping: it's yours now, they'll walk home.)
        delete v.npcFrom;
        delete v.npcWho;
      }
      if (!v.driver) {
        // Someone's own vehicle: only they can drive it (anyone can ride along with them).
        if (v.key && v.key !== nameKey(client.name)) {
          return client.send({ t: 'chat', system: true, text: `🔑 This ${VEHICLES[v.kind].name} is ${possessive(v.owner)}. Only ${v.owner} can drive it, but you can ride along when they do!` });
        }
        v.driver = client.id;
        v.hover = 0;
        v.landing = false;
      } else if (v.passengers.length + this.npcs.ridersIn(v.id) < seatCount(VEHICLES[v.kind]) - 1) v.passengers.push(client.id);
      else return;
      if (v.kind === 'tractor' && v.driver === client.id) this.progress(client, 'farm', 'tractor', 1, true);
      if (v.kind === 'bus') this.progress(client, 'school', 'bus', 1, true);
      client.car = id;
      client.inside = 0;
      this.broadcast({ t: 'car_driver', ...publicVehicle(v) });
      if (v.driver === client.id) this.fares.tellDriver(v, client);
    },

    // Walking about in the RV or the Chinook (id), or out of it again (0).
    inside(client, { id }) {
      const v = this.vehicles.get(id);
      client.inside = v && VEHICLES[v.kind].walkIn ? v.id : 0;
    },

    // The Chinook: driving up the ramp, a vehicle back out, and its gas can rack (cargo.js).
    load_in(client, { id }) {
      if (this.allow(client, 'hold', 3, 6)) this.cargo.load(client, id);
    },
    load_out(client, { id, drive }) {
      if (this.allow(client, 'hold', 3, 6)) this.cargo.unload(client, id, !!drive);
    },
    can_rack(client, { id }) {
      if (this.allow(client, 'hold', 3, 6)) this.cargo.rack(client, id);
    },

    // Your whole family, along with you (on), or back to whatever they were doing.
    family_along(client, { on }) {
      if (!this.wallet(client).owned.includes('family') || !this.allow(client, 'family', 1, 3)) return;
      const n = on ? this.npcs.callFamily(client) : this.npcs.dismissFamily(client);
      client.send({ t: 'family_along', on: !!on && n > 0, n, jump: !on && this.npcs.list.some(m => m.jump && m.def.home === nameKey(client.name)) });
    },

    car_exit(client, msg) {
      this.leaveVehicle(client, msg);
    },

    car_state(client, msg) {
      const v = this.vehicles.get(msg.id);
      if (!v || v.driver !== client.id) return;
      const was = [v.x, v.y, v.z];
      moveTo(v, msg.x, msg.z);
      v.y = Math.max(lowest(v.kind), Math.min(WORLD.maxY + 40, num(msg.y)));
      v.h = num(msg.h);
      v.speed = num(msg.speed);
      v.steer = num(msg.steer);
      v.siren = v.kind === 'firetruck' && msg.siren === 2 ? 2 : msg.siren ? 1 : 0; // (a fire truck: 1 lights, 2 lights and the hose)
      if (v.kind === 'firetruck' && v.siren) this.progress(client, 'fire', 'siren', 1, true);
      if (v.kind === 'ambulance' && v.siren) this.progress(client, 'medic', 'siren', 1, true);
      v.pitch = num(msg.p);
      v.roll = num(msg.r);
      v.rotor = num(msg.rs);
      v.flags = num(msg.f) & 31; // brake lights, reverse lights, a load in the dump truck, an airplane's wheels up, the Nighthawk's cloak
      if (!VEHICLES[v.kind].stealth) v.flags &= 15;
      if (v.kind === 'dump' && v.loaded && !(v.flags & 4)) this.progress(client, 'tunnel', 'dump'); // (tipped out its load)
      v.loaded = !!(v.flags & 4);
      v.ts = Number.isFinite(msg.ts) ? msg.ts : null;
      v.fresh = true;
      if (v.kind === 'kart') this.kartStep(client, v);
      // (How fast it's going, for an airplane someone jumps out of.)
      const now = Date.now(), gap = (now - (v.stateAt || 0)) / 1000;
      if (gap > 0.02 && gap < 1) v.vel = [(v.x - was[0]) / gap, (v.y - was[1]) / gap, (v.z - was[2]) / gap];
      v.stateAt = now;
      this.driven(v, was);
    },

    // Crashes (reported by the driver) and hammer hits (from anyone close by).
    car_damage(client, msg) {
      const v = this.vehicles.get(msg.id);
      if (!v || !this.allow(client, 'damage', 8, 12)) return;
      const close = Math.hypot(client.pos[0] - v.x, client.pos[2] - v.z) < 14;
      if (client.car !== v.id && !close) return;
      if (v.key && v.key !== nameKey(client.name)) return; // (someone's own vehicle: only they can bash it)
      const impact = numbers(msg.impact, 3) || [0, 1, 0];
      // (A plane crash, reported by its pilot, can blow it up all at once.)
      const most = VEHICLES[v.kind].plane && client.car === v.id ? 100 : 45;
      if (client.car === v.id && num(msg.amount) > 1) this.bus.bumped(client);
      this.damageVehicle(v, Math.max(0, Math.min(most, num(msg.amount))), impact);
    },

    // The Paint Brush on a vehicle: a new color, for good (it comes back that color, too).
    car_paint(client, msg) {
      const v = this.vehicles.get(msg.id);
      // (Shiny gold is from the Luxe Store: only for people who bought the Gold Car Paint.)
      const gold = msg.color === 'gold' && this.owns(client, 'goldpaint');
      const color = gold ? 'gold' : typeof msg.color === 'string' && /^#[0-9a-f]{6}$/i.test(msg.color) ? msg.color.toLowerCase() : null;
      if (!v || !color || !this.allow(client, 'carPaint', 4, 6)) return;
      if (v.gasTruck || !this.nearVehicle(client, v)) return client.send({ t: 'car_color', id: v.id, color: v.color });
      if (v.key && v.key !== nameKey(client.name)) {
        client.send({ t: 'car_color', id: v.id, color: v.color });
        return client.send({ t: 'chat', system: true, text: `🔑 That's ${possessive(v.owner)} ${VEHICLES[v.kind].name}: only ${v.owner} can paint it.` });
      }
      v.color = color;
      const home = this.homes.get(v.home);
      if (home) home.color = color;
      this.broadcast({ t: 'car_color', id: v.id, color });
      this.onDirty();
    },

    // The Land Flag on a vehicle: make it your own (up to MAX_OWNED_VEHICLES), or give yours back.
    // Yours: only you can drive it (friends can ride along), nobody else can bash or paint it, it
    // stays wherever you park it, and if it blows up it comes back there. The town gets a new one
    // of its own in its place.
    // Buying a car at the dealership: it's yours (like one you've claimed: only you can drive
    // it, and it stays where you park it), and a new one rolls into its spot a little later.
    car_buy(client, { id }) {
      const v = this.vehicles.get(id);
      const reply = text => client.send({ t: 'chat', system: true, text });
      if (!v || !v.price || !this.allow(client, 'carBuy', 1, 3) || !this.nearVehicle(client, v)) return;
      const key = nameKey(client.name), name = VEHICLES[v.kind].name, w = this.wallet(client);
      if (v.driver) return;
      if (this.ownedVehicles(key).length >= MAX_OWNED_VEHICLES) return reply(`🔑 You have ${MAX_OWNED_VEHICLES} vehicles already! Sell one first: ⏸ 🔑 My vehicles.`);
      if (w.coins < v.price) return reply(`🪙 The ${name} costs ${v.price} 🪙: you need ${v.price - w.coins} more!`);
      const paid = v.price;
      w.coins -= paid;
      const lot = this.homes.get(v.home);
      const home = this.addHome({ kind: v.kind, color: v.color, x: v.x, y: v.y, z: v.z, h: v.h, owner: client.name, key, paid });
      Object.assign(v, { home: home.id, owner: home.owner, key, price: 0, paid: home.paid || 0 });
      // (The next car for that spot: something different, maybe.)
      if (lot?.dealer) {
        Object.assign(lot, newCarFor(lot.dealer === 'show' ? SHOW_KINDS : LOT_KINDS));
        this.respawns.push({ home: lot.id, at: Date.now() + 20000 });
      }
      this.sendWallet(client);
      this.broadcast({ t: 'car_owner', id: v.id, owner: v.owner, price: 0, paid: v.paid });
      this.broadcast({ t: 'fx', kind: 'sparkle', x: v.x, y: v.y + 2, z: v.z });
      reply(`🎉🔑 The ${name} is yours! Hop in and drive it home. (Only you can drive it.)`);
      this.log(`${client.name} bought a ${name} for ${paid} coins`);
      this.onDirty();
    },

    // (Since v0.95 the town's vehicles can't be claimed any more: they're for everyone. Buy one
    // at BuildZone Motors to keep it. Ones claimed before then are still theirs.)
    car_claim(client) {
      if (this.allow(client, 'carClaim', 1, 3)) client.send({ t: 'chat', system: true, text: '🚗🪙 Buy one at BuildZone Motors to keep it!' });
    },

    car_unclaim(client, { id }) {
      const v = this.vehicles.get(id);
      if (!v || !this.allow(client, 'carClaim', 1, 3) || v.key !== nameKey(client.name)) return; // (from anywhere: see garage.js)
      if (v.driver || v.passengers.length) return client.send({ t: 'chat', system: true, text: '🔑 Everybody has to get out first.' });
      this.giveBack(v);
      client.send({ t: 'chat', system: true, text: `🔑 You gave the ${VEHICLES[v.kind].name} back to the town. Thanks!` });
    },

    // Selling one you bought back to BuildZone Motors (since v0.70). Since v0.95 from anywhere (🔑 My
    // vehicles, in the pause menu: they come and tow it away). Half what you paid; it goes off to
    // the dealership (and you've room for another).
    car_sell(client, { id }) {
      const v = this.vehicles.get(id);
      const reply = text => client.send({ t: 'chat', system: true, text });
      if (!v || !this.allow(client, 'carClaim', 1, 3) || v.key !== nameKey(client.name)) return;
      const home = this.homes.get(v.home), name = VEHICLES[v.kind].name;
      if (!home?.paid) return reply(`🔑 BuildZone Motors only buys back ones bought from a store. You can give this ${name} back with the 🚩 instead.`);
      if (v.driver || v.passengers.length) return reply('🔑 Everybody has to get out first.');
      if (!(v.hp > 0)) return reply(`🔧 Fix your ${name} first!`);
      const coins = sellPrice(home.paid), w = this.wallet(client);
      w.coins += coins;
      this.broadcast({ t: 'fx', kind: 'sparkle', x: v.x, y: v.y + 2, z: v.z });
      this.giveBack(v);
      this.sendWallet(client);
      reply(`💰 Sold! +${coins} 🪙 for your ${name}. Thanks! 🚗`);
      this.log(`${client.name} sold a ${name} for ${coins} coins`);
      this.onDirty();
    },

    // The Wrench: each turn of it fixes a bit of the damage (and can even save a burning one).
    car_fix(client, msg) {
      const v = this.vehicles.get(msg.id);
      if (!v || v.hp >= MAX_HP || !this.allow(client, 'fix', 5, 6) || !this.nearVehicle(client, v)) return;
      v.hp = Math.min(MAX_HP, v.hp + FIX_AMOUNT);
      this.broadcast({ t: 'car_hp', id: v.id, hp: Math.round(v.hp), fixer: client.id });
      if (v.hp >= MAX_HP) this.progress(client, 'mechanic', 'fix');
      this.onDirty();
    },

    // At a gas pump: fill up a vehicle parked beside it (paying for the gas: as much as you can
    // afford, if you can't afford a whole tank), or buy a gas can to carry to one that's run dry.
    pump(client, { x, y, z, id, can, rack }) {
      if (!this.allow(client, 'pump', 1, 3) || ![x, y, z].every(Number.isInteger)) return;
      const own = this.gas.pumpAt(x, y, z); // (a pump at somebody's home: free, while there's gas in it)
      if (!own && blockId(itemOf(this.get(x, y, z))) !== GAS_PUMP) return;
      const reply = text => client.send({ t: 'chat', system: true, text });
      if (Math.hypot(client.pos[0] - x - 0.5, client.pos[2] - z - 0.5) > 6) return reply('⛽ Walk up to the pump first.');
      const w = this.wallet(client);
      const half = this.perk(client, 'mechanic'); // (the Mechanic Crew: gas costs half)
      const canPrice = half ? Math.ceil(GAS_CAN_PRICE / 2) : GAS_CAN_PRICE;
      if (own && (rack || !this.gas.mayUse(client, own))) return reply('⛽ That is somebody else\'s pump.');
      if (rack) return this.cargo.fillRack(client, id, [x, y, z], half);
      if (own && own.fuel < (can ? GAS_CAN : 0.01)) return reply('⛽ Empty! 🚛⏳ Wait for the gas truck.');
      if (can && own) {
        if (w.can) return reply('⛽ You\'re already carrying a gas can!');
        own.fuel -= GAS_CAN;
        w.can = 1;
        this.sendWallet(client);
        this.gas.tell();
        return client.send({ t: 'gas_can', got: true });
      }
      if (can) {
        if (w.can) return reply('⛽ You\'re already carrying a gas can! Take it to your vehicle and right-click the vehicle to pour it in.');
        if (w.coins < canPrice) return reply(`🪙 A gas can costs ${canPrice} coins, and you have ${w.coins}. Find more coins around town!`);
        w.coins -= canPrice;
        w.can = 1;
        this.sendWallet(client);
        this.onDirty();
        client.send({ t: 'gas_can', got: true });
        return reply('⛽ You bought a gas can (a quarter of a tank). Carry it to your vehicle and right-click the vehicle to pour it in.');
      }
      const v = this.vehicles.get(id);
      if (!v || !usesFuel(v.kind)) return;
      const name = VEHICLES[v.kind].name;
      if (Math.hypot(v.x - x - 0.5, v.z - z - 0.5) > PUMP_REACH + (VEHICLES[v.kind].cans ? 5 : 0)) return reply(`⛽ Park the ${name} right next to the pump first.`);
      if (v.driver && v.driver !== client.id) return reply(`⛽ Someone's driving that ${name}.`);
      if (v.key && v.key !== nameKey(client.name)) return reply(`🔑 That's ${possessive(v.owner)} ${name}: only ${v.owner} can fill it up.`);
      if (v.fuel >= 0.995) return reply(`⛽ The ${name}'s tank is already full!`);
      if (own) {
        const amount = Math.min(1 - v.fuel, own.fuel);
        own.fuel -= amount;
        v.fuel += amount;
        this.progress(client, 'mechanic', 'fuel');
        v.idleAt = Date.now();
        this.broadcast({ t: 'car_fuel', id: v.id, fuel: round3(v.fuel), filled: client.id });
        this.gas.tell();
        if (own.fuel < 0.01) reply('⛽ That was the last of it! 🚛⏳ The gas truck will bring more.');
        return;
      }
      const price = fillPrice(v.fuel, half);
      if (w.coins <= 0) return reply(`🪙 Filling up costs ${price} coins, and you don't have any. Find some coins around town!`);
      const paid = Math.min(price, w.coins);
      w.coins -= paid;
      v.fuel = paid >= price ? 1 : Math.min(1, v.fuel + paid / (half ? FULL_TANK_PRICE / 2 : FULL_TANK_PRICE));
      this.progress(client, 'mechanic', 'fuel');
      v.idleAt = Date.now();
      this.sendWallet(client);
      this.broadcast({ t: 'car_fuel', id: v.id, fuel: round3(v.fuel), filled: client.id });
      this.onDirty();
      reply(paid >= price ? `⛽ Filled up! The ${name} has a full tank. (${paid} coin${paid > 1 ? 's' : ''})` : `⛽ You had ${paid} coin${paid > 1 ? 's' : ''}, so you put in that much gas: the tank's ${Math.round(v.fuel * 100)}% full now.`);
    },

    // Pouring the gas can you're carrying into a vehicle.
    pour(client, { id }) {
      const v = this.vehicles.get(id);
      const w = this.wallet(client);
      if (!v || !usesFuel(v.kind) || !w.can || !this.allow(client, 'pour', 1, 3)) return;
      const reply = text => client.send({ t: 'chat', system: true, text });
      if (Math.hypot(client.pos[0] - v.x, client.pos[2] - v.z) > 5 + VEHICLES[v.kind].length / 2) return reply('⛽ Get right up to it first.');
      if (v.fuel >= 0.995) return reply(`⛽ The ${VEHICLES[v.kind].name}'s tank is already full! Keep the can for when you need it.`);
      w.can = 0;
      v.fuel = Math.min(1, v.fuel + GAS_CAN);
      this.progress(client, 'mechanic', 'fuel');
      this.sendWallet(client);
      this.broadcast({ t: 'car_fuel', id: v.id, fuel: round3(v.fuel), filled: client.id, can: true });
      this.onDirty();
    },

    // A parked car got knocked (by someone's car, or by someone pushing it): its new spot.
    car_nudge(client, msg) {
      const v = this.vehicles.get(msg.id);
      if (!v || v.driver || v.aboard || !this.allow(client, 'nudge', 40, 80)) return;
      if (Math.hypot(client.pos[0] - v.x, client.pos[2] - v.z) > 40) return;
      moveTo(v, msg.x, msg.z);
      v.y = Math.max(0, Math.min(WORLD.maxY, num(msg.y)));
      v.h = num(msg.h);
      v.nudgedAt = Date.now();
      this.onDirty();
    },

    // Someone crashed into a car another player is driving: pass the shove on to that driver.
    car_impulse(client, msg) {
      const v = this.vehicles.get(msg.id);
      if (!v || !v.driver || v.driver === client.id || !this.allow(client, 'impulse', 10, 20)) return;
      if (Math.hypot(client.pos[0] - v.x, client.pos[2] - v.z) > 25) return;
      const clamp = n => Math.max(-30, Math.min(30, num(n)));
      this.clients.get(v.driver)?.send({ t: 'car_impulse', id: v.id, vx: clamp(msg.vx), vz: clamp(msg.vz), spin: clamp(msg.spin) });
    },

    // A vehicle bumped into a person: knock them back (on their screen).
    push(client, msg) {
      const target = this.clients.get(msg.id);
      if (!target || target === client || !target.joined || !this.allow(client, 'push', 10, 20)) return;
      if (Math.hypot(client.pos[0] - target.pos[0], client.pos[2] - target.pos[2]) > 15) return;
      const clamp = n => Math.max(-25, Math.min(25, num(n)));
      target.send({ t: 'push', vx: clamp(msg.vx), vy: clamp(msg.vy), vz: clamp(msg.vz) });
    },

    horn(client) {
      if (this.vehicles.get(client.car)?.driver !== client.id || !this.allow(client, 'horn', 3, 4)) return;
      this.broadcast({ t: 'horn', id: client.car }, client);
    },

    claim(client, msg) {
      const coords = [msg.x0, msg.z0, msg.x1, msg.z1];
      if (!coords.every(Number.isInteger) || !inBounds(msg.x0, 0, msg.z0) || !inBounds(msg.x1, 0, msg.z1)) return;
      if (!this.allow(client, 'claim', 0.2, 2)) return;
      const rect = normalizeRect(...coords);
      const key = nameKey(client.name);
      const reply = text => client.send({ t: 'chat', system: true, text });
      // (On Paradise Island: a piece of land of its own, besides your home.)
      const vacation = !!msg.vacation, isle = !vacation && rect.x0 > ISLE_SIDE, kind = landKind({ vacation, isle }), max = kind === 'home' ? landMax(this.wallet(client).land) : kind === 'isle' ? isleMax(this.wallet(client).isleLand) : CLAIM_MAX;
      if ((rect.x0 > ISLE_SIDE) !== (rect.x1 > ISLE_SIDE) || !inBounds(rect.x0, 0, rect.z1) || !inBounds(rect.x1, 0, rect.z0)) return reply('🌊 That goes past the edge of the land.');
      if (!claimSizeOk(rect, max)) return reply(`🚧 Land can be at most ${max} by ${max} blocks.`);
      // (Your two pieces of land can't overlap each other, either.)
      const clash = this.claims.find(c => (c.key !== key || landKind(c) !== kind) && rectsOverlap(c, rect));
      if (clash) return reply(clash.key === key ? `🚧 That overlaps your ${clash.vacation ? 'vacation ' : ''}land. Try somewhere else!` : `🚧 That overlaps ${possessive(clash.owner)} land. Try somewhere else!`);
      if (vacation) {
        // Vacation land: a Vacation Flag from the Luxe Store, used up when you plant it. It
        // can't be moved (but it can be given up).
        const w = this.wallet(client);
        if (this.vacationOf(client)) return reply('🏖️ You already have vacation land. It stays where it is (you can give it up, and buy a new flag).');
        if (!w.owned.includes(VACATION)) return reply('🏖️ You need a Vacation Flag from the Luxe Store to claim vacation land.');
        w.owned = w.owned.filter(i => i !== VACATION);
        this.claims.push({ owner: client.name, key, ...rect, createdAt: Date.now(), vacation: true });
        this.sendWallet(client);
        reply(`🏖️ Welcome to your vacation land, ${client.name}! Only you can build here. (It stays here for good, unless you give it up.)`);
      } else if (isle) {
        // (Made bigger, or moved: anywhere else and the old spot's given up. The city builders take
        // down what's left there. The game asks first: claimClick in main.js.)
        const old = this.isleLandOf(client);
        this.claims = this.claims.filter(c => c !== old);
        this.claims.push({ owner: client.name, key, ...rect, createdAt: Date.now(), isle: true });
        reply(`🏝️🏠 Your island land, ${client.name}! The city builders will leave it alone.`);
        if (!old) this.npcs.headline(`${client.name} has a place on Paradise Island! 🏝️🏠`);
      } else {
        const old = this.homeOf(client), had = !!old;
        const grown = had && rect.x0 <= old.x0 && rect.z0 <= old.z0 && rect.x1 >= old.x1 && rect.z1 >= old.z1; // (all the old land's still in it)
        this.claims = this.claims.filter(c => c.key !== key || landKind(c) !== 'home');
        this.claims.push({ owner: client.name, key, ...rect, createdAt: Date.now() });
        reply(`🏠 This land is now yours, ${client.name}!${had && !grown ? ' (Your old land is free again.)' : ''} Only someone named ${client.name} can build here.`);
        if (!had) this.npcs.headline(`${client.name} has a brand new home in BuildZone! Welcome to the neighborhood! 🏠`);
      }
      this.seen(client.name);
      this.progress(client, 'gold', 'land');
      this.broadcast({ t: 'claims', claims: this.claims });
      this.onDirty();
    },

    // Wrote on a sign.
    sign(client, { x, y, z, text }) {
      if (!inBounds(x, y, z) || !this.allow(client, 'sign', 2, 6)) return;
      const k = blockKey(x, y, z);
      if (blockId(itemOf(this.world.get(k) || 0)) !== SIGN) return;
      if (Math.hypot(client.pos[0] - x - 0.5, client.pos[1] - y, client.pos[2] - z - 0.5) > 12) return;
      if (!canBuild(this.claims, client.name, x, z)) {
        return client.send({ t: 'sign', x, y, z, text: this.signs.get(k) || '' });
      }
      const clean = cleanSignText(text);
      if (clean) this.signs.set(k, clean);
      else this.signs.delete(k);
      this.touched(x, y, z);
      this.broadcast({ t: 'sign', x, y, z, text: clean });
      this.onDirty();
    },

    // Right-clicked the pizza oven: take a pizza out for delivery.
    job(client) {
      const p = this.places?.pizza;
      if (!p || !this.allow(client, 'job', 1, 3) || Math.hypot(client.pos[0] - p.x, client.pos[2] - p.z) > 12) return;
      this.startJob(client);
    },

    // Eating something from your lunchbox.
    eat(client, { food }) {
      if (!FOODS[food] || !(this.wallet(client).pantry?.[food] > 0) || !this.allow(client, 'eat', 2, 3)) return;
      this.eatFood(client, food);
    },

    // Be best friends with a kid from Friendship Park (yes), or say bye for now (no, to yours).
    pal(client, { id, yes }) {
      const n = this.npcs.list.find(m => m.id === id && m.def.pal);
      if (!n || !this.allow(client, 'pal', 1, 3)) return;
      const w = this.wallet(client);
      if (yes) {
        if (n.follow && n.follow !== client.id) return;
        if (Math.hypot(client.pos[0] - n.pos[0], client.pos[2] - n.pos[2]) > 12) return; // (you have to be there)
        const before = this.palOf(client);
        if (before && before !== n) {
          before.follow = null;
          before.pos = before.home.slice();
          before.pose = 0;
        }
        w.pal = n.id;
        n.follow = client.id;
        this.npcs.act(n, NPC_ACT.cheer, 2);
        this.npcs.say(n, `Yay! Best friends, ${client.name}! 🎉💕`, true);
        this.broadcast({ t: 'fx', kind: 'hearts', x: n.pos[0], y: n.pos[1] + 1.8, z: n.pos[2] });
        this.progress(client, 'friends', 'friend');
      } else if (w.pal === n.id) {
        w.pal = null;
        this.npcs.say(n, `Bye for now, ${client.name}! Come back and play! 👋`, true);
        n.follow = null;
        n.pos = n.home.slice();
        n.pose = 0;
      }
      this.onDirty();
    },

    // Done something in an airplane (the Sky Pilots club): took off, landed, parachuted down.
    flight(client, { what }) {
      if (['takeoff', 'land', 'chute'].includes(what) && this.allow(client, 'flight', 0.5, 2)) this.progress(client, 'pilot', what);
    },

    // A fire truck's hose on something (the driver's game says what it's spraying): a fire in
    // town, a burning vehicle, or a crashed airplane's wreck.
    douse(client, { fire, id, x, z }) {
      const truck = [...this.vehicles.values()].find(v => v.driver === client.id && v.kind === 'firetruck');
      if (!truck || truck.siren !== 2 || !this.allow(client, 'douse', 8, 10)) return;
      const reach = HOSE_RANGE * (this.perk(client, 'fire') ? 1.5 : 1) + 6;
      const close = (px, pz) => Math.hypot(px - truck.x, pz - truck.z) < reach;
      if (fire) {
        const f = this.fires.find(o => o.id === num(fire));
        if (!f || !close(f.x, f.z)) return;
        f.hp -= DOUSE;
        if (f.hp > 0) return this.broadcast({ t: 'fire_hp', id: f.id, hp: Math.round(f.hp) });
        this.fires = this.fires.filter(o => o !== f);
        this.lastFire = Date.now(); // (the next call in a minute)
        this.pay(client, FIRE_REWARD);
        this.progress(client, 'fire', 'fires');
        this.broadcast({ t: 'fx', kind: 'doused', x: f.x, y: 0, z: f.z, id: client.id });
        this.sendFires();
        return;
      }
      if (id !== undefined) {
        const v = this.vehicles.get(id);
        if (!v || v === truck || v.hp >= FIRE_HP || !close(v.x, v.z)) return;
        v.hp = Math.min(MAX_HP, FIRE_HP + 20); // (out! still smoking a bit: a wrench fixes the rest)
        this.broadcast({ t: 'car_hp', id: v.id, hp: Math.round(v.hp) });
        this.broadcast({ t: 'fx', kind: 'doused', x: v.x, y: v.y, z: v.z, id: client.id });
        this.progress(client, 'fire', 'rescue');
        this.onDirty();
        return;
      }
      // (A crashed airplane's wreck: each game puts its flames out.)
      if (Number.isFinite(x) && Number.isFinite(z) && close(x, z)) this.broadcast({ t: 'fx', kind: 'wreckout', x: num(x), y: 0, z: num(z) });
    },

    // Feeding an animal at the zoo (something from your lunchbox: what it likes best, if you've
    // got it). Everyone sees it munch.
    zoo_feed(client, { kind, i }) {
      const pen = this.places?.zoo?.pens?.find(p => p.kind === kind), a = ANIMALS[kind];
      if (!pen || !a || !this.allow(client, 'zooFeed', 1, 2)) return;
      const [x0, z0, x1, z1] = pen.rect, [x, , z] = client.pos;
      if (x < x0 - 5 || x > x1 + 5 || z < z0 - 5 || z > z1 + 5) return;
      const w = this.wallet(client), pantry = w.pantry || {};
      const food = pantry[a.likes] > 0 ? a.likes : FOOD_KINDS.find(f => pantry[f] > 0);
      if (!food) return client.send({ t: 'zoo_hungry' });
      pantry[food]--;
      if (!pantry[food]) delete pantry[food];
      w.zooFed = [...new Set([...(w.zooFed || []), kind])];
      this.sendWallet(client);
      this.progress(client, 'zoo', 'feed');
      this.progress(client, 'zoo', 'kinds', w.zooFed.length, true);
      this.broadcast({ t: 'fx', kind: 'zoofed', animal: kind, i: Math.max(0, Math.min(9, num(i))), food, liked: food === a.likes });
      this.onDirty();
    },

    // Petting an animal at the farm (and feeding it, if there's something in your lunchbox it
    // likes). Every so often the cows give you milk and the hens an egg (into your lunchbox).
    farm_pet(client, { kind, i }) {
      const pen = this.places?.farm?.pens?.find(p => p.kind === kind), a = FARM_ANIMALS[kind];
      if (!pen || !a || !this.allow(client, 'farmPet', 1, 3)) return;
      const [x0, z0, x1, z1] = pen.rect, [x, , z] = client.pos;
      if (x < x0 - 5 || x > x1 + 5 || z < z0 - 5 || z > z1 + 5) return;
      const w = this.wallet(client), pantry = w.pantry || {};
      const fed = pantry[a.likes] > 0 ? a.likes : null;
      if (fed) {
        pantry[fed]--;
        if (!pantry[fed]) delete pantry[fed];
      }
      // (Milk and eggs: one every GIVE_EVERY seconds, for each of you; two with the Farmhands' perk.)
      let got = null, n = 0;
      if (a.gives) {
        this.farmGive ??= new Map();
        const key = `${nameKey(client.name)}:${kind}`, now = Date.now();
        if (now - (this.farmGive.get(key) || 0) >= GIVE_EVERY * 1000) {
          if (this.farmGive.size > 500) this.farmGive.clear();
          this.farmGive.set(key, now);
          got = a.gives;
          n = this.perk(client, 'farm') ? 2 : 1;
          w.pantry = { ...pantry, [got]: Math.min(MAX_PANTRY, (pantry[got] || 0) + n) };
          this.progress(client, 'farm', 'fresh');
        }
      }
      this.sendWallet(client);
      this.progress(client, 'farm', 'pet');
      if (got) client.send({ t: 'food_got', food: got, n: w.pantry[got] });
      this.broadcast({ t: 'fx', kind: 'farmpet', animal: kind, i: Math.max(0, Math.min(9, num(i))), food: fed, liked: !!fed });
      this.onDirty();
    },

    // A hole done at mini golf (each player plays their own ball: see golfui.js). All nine (in any
    // order): a round, on the Best Rounds board if it's good enough.
    golf_hole(client, { hole, strokes }) {
      const place = this.places?.golf;
      if (!place || !this.allow(client, 'golf', 1, 3) || !Number.isInteger(hole) || hole < 0 || hole >= HOLES.length || !Number.isInteger(strokes) || strokes < 1 || strokes > 30) return;
      const [x, , z] = client.pos, [x0, z0, x1, z1] = place.rect;
      if (x < x0 - 4 || x > x1 + 5 || z < z0 - 4 || z > z1 + 5) return;
      const round = (client.golf ??= {});
      round[hole] = strokes;
      this.progress(client, 'golf', 'holes', Object.keys(round).length, true);
      if (strokes === 1) this.progress(client, 'golf', 'ace', 1, true);
      if (Object.keys(round).length < HOLES.length) return;
      const total = Object.values(round).reduce((a, b) => a + b, 0);
      client.golf = {};
      const key = nameKey(client.name), mine = this.golfBoard.find(r => r.key === key);
      const best = !mine || total < mine.total, record = !this.golfBoard.length || total < this.golfBoard[0].total;
      const coins = ROUND_COINS + (best ? BEST_COINS : 0);
      this.wallet(client).coins += coins;
      this.sendWallet(client);
      this.progress(client, 'golf', 'rounds');
      if (best) {
        this.golfBoard = this.golfBoard.filter(r => r.key !== key).concat({ name: client.name, key, total }).sort((a, b) => a.total - b.total).slice(0, GOLF_BOARD);
        this.broadcast({ t: 'golf_board', board: this.golfBoard.map(r => [r.name, r.total]) });
        if (record) {
          this.broadcast({ t: 'chat', system: true, text: `⛳ ${client.name} played the best round ever at Putt Putt Paradise: ${total}! 🏆` });
          this.npcs.headline(`${client.name} played the best round ever at Putt Putt Paradise: just ${total}! ⛳🏆`);
        }
      }
      client.send({ t: 'golf_round', total, coins, best, record });
      this.onDirty();
    },

    // An answer to Ms. Lee's quiz question: right? Coins (a few times a day), and the club.
    quiz_answer(client, { pick }) {
      const q = client.quiz;
      if (!q || Date.now() - q.at > 120000) return;
      client.quiz = null;
      const right = pick === q.right, w = this.wallet(client);
      let coins = 0;
      if (right) {
        if (w.quizDay !== this.day) Object.assign(w, { quizDay: this.day, quizCoins: 0 });
        const each = QUIZ_COINS * (this.perk(client, 'school') ? 2 : 1);
        if ((w.quizCoins || 0) < QUIZ_DAILY) {
          coins = each;
          w.quizCoins = (w.quizCoins || 0) + coins;
          w.coins += coins;
          this.sendWallet(client);
        }
        this.progress(client, 'school', 'quiz');
      }
      client.send({ t: 'quiz_result', right, answer: QUIZ[q.i][1], coins });
      this.onDirty();
    },

    // The castle's lever: the drawbridge comes up (and the portcullis drops in the gateway), or
    // goes back down (and the gateway opens).
    drawbridge(client) {
      const c = this.places?.castle;
      if (!c?.levers || !this.allow(client, 'drawbridge', 0.5, 1)) return;
      const [x, y, z] = client.pos;
      if (!c.levers.some(([lx, ly, lz]) => Math.hypot(x - lx - 0.5, z - lz - 0.5) < 5 && Math.abs(y - ly) < 4)) return;
      const down = blockId(this.get(...c.bridge[0])) === 6; // (planks across the moat: it's down)
      for (const [bx, by, bz] of c.bridge) this.serverSet(bx, by, bz, down ? 36 : 6);
      for (const [gx, gy, gz] of c.gate) this.serverSet(gx, gy, gz, down ? 11 : 0);
      this.broadcast({ t: 'fx', kind: 'drawbridge', up: down, x: c.bridge[0][0], y: 1, z: c.bridge[0][2] });
      this.progress(client, 'castle', 'bridge', 1, true);
    },

    // Someone's own drawbridge: its lever pulled (see drawbridge.js). On someone's land, only
    // people who can build there can work it.
    lever(client, { x, y, z }) {
      if (![x, y, z].every(Number.isInteger) || !this.allow(client, 'lever', 1, 2)) return;
      const reply = text => client.send({ t: 'chat', system: true, text });
      const [px, py, pz] = client.pos;
      if (Math.hypot(px - x - 0.5, pz - z - 0.5) > 7 || Math.abs(py - y) > 5) return;
      const r = pullLever((a, b, c) => this.get(a, b, c), x, y, z);
      if (r.error) return reply({ none: '🌉 Put Drawbridge blocks right by the lever first!', short: '🌉 Make the drawbridge at least 2 blocks long!', big: '🌉 That drawbridge is too big! (96 blocks at most)', blocked: '🌉 Something is in the way!' }[r.error]);
      for (const [cx, , cz] of [[x, y, z], ...r.cells]) if (!canBuild(this.claims, client.name, cx, cz)) {
        const land = claimAt(this.claims, cx, cz);
        return reply(`🔒 That's ${possessive(land?.owner || 'someone')} drawbridge!`);
      }
      for (const [cx, cy, cz, v] of r.cells) {
        this.serverSet(cx, cy, cz, v);
        this.touched(cx, cy, cz);
      }
      for (const [cx, cy, cz] of r.cells) this.wilt(cx, cy + 1, cz);
      this.broadcast({ t: 'fx', kind: 'drawbridge', up: r.up, x: x + 0.5, y: y + 1, z: z + 0.5 });
    },

    // Found one of the castle's hidden treasures (a golden trophy).
    treasure(client, { i }) {
      const c = this.places?.castle, spot = c?.treasures?.[i];
      if (!spot || !Number.isInteger(i) || !this.allow(client, 'treasure', 1, 3)) return;
      const [x, y, z] = client.pos;
      if (Math.hypot(x - spot[0] - 0.5, z - spot[2] - 0.5) > 6 || Math.abs(y - spot[1]) > 5) return;
      const w = this.wallet(client), found = (w.castleTreasure ??= []);
      if (found.includes(i)) return client.send({ t: 'treasure', i, n: found.length, of: c.treasures.length, again: true });
      found.push(i);
      w.coins += TREASURE_COINS;
      this.sendWallet(client);
      this.progress(client, 'castle', 'treasure', found.length, true);
      client.send({ t: 'treasure', i, n: found.length, of: c.treasures.length, coins: TREASURE_COINS });
      this.npcs.headline(found.length === c.treasures.length ? `${client.name} found ALL the castle's treasures! 👑🏆` : `${client.name} found castle treasure number ${found.length}! 🏆🏰`);
      this.onDirty();
    },

    // Sat on the castle's throne. 👑
    throne(client) {
      if (this.places?.castle && this.allow(client, 'throne', 0.2, 1)) this.progress(client, 'castle', 'throne', 1, true);
    },

    // Ouch: a big fall or a hard crash (the player's game noticed). 🤕
    hurt(client) {
      if (!this.allow(client, 'hurt', 0.5, 2)) return;
      client.hurt = Math.min(3, (client.hurt || 0) + 1);
    },

    // Lying down in one of the hospital's beds: all better.
    hospital_bed(client) {
      const b = this.places?.hospital?.building;
      if (!b || !client.hurt) return;
      const [x, , z] = client.pos;
      if (x < b[0] - 1 || x > b[2] + 2 || z < b[1] - 1 || z > b[3] + 2) return;
      this.heal(client, 'bed');
    },

    // A trick landed on a skateboard or a BMX bike (see driveSkate in cars.js): the Skaters club,
    // and a coin for a big one.
    skate_trick(client, { spin, flips }) {
      const v = this.vehicles.get(client.car);
      if (!v || v.driver !== client.id || !VEHICLES[v.kind]?.skate || !this.allow(client, 'skateTrick', 1, 2)) return;
      spin = Math.max(0, Math.min(1080, Math.round(num(spin) / 180) * 180));
      flips = Math.max(0, Math.min(3, Math.floor(num(flips))));
      this.progress(client, 'skate', 'tricks');
      if (spin >= 360) this.progress(client, 'skate', 'spin', 1, true);
      if (flips) this.progress(client, 'skate', 'flip', 1, true);
      if (spin >= 360 || flips) {
        this.wallet(client).coins += TRICK_COINS;
        this.sendWallet(client);
      }
    },

    // Kicking the stadium's giant ball (you ran into it: see stadiumui.js). The server checks
    // you're right by it, then off it goes.
    kick(client, { yaw, pitch, power }) {
      const b = this.soccer, F = this.places?.stadium;
      if (!b || !F || b.resetAt || !this.allow(client, 'kick', 6, 6)) return;
      const [x, y, z] = client.pos;
      if (Math.hypot(x - b.x, z - b.z) > BALL_R + 2.4 || Math.abs(y - b.y) > 3) return;
      kickBall(b, num(yaw), Math.max(-1, Math.min(1, num(pitch))), Math.max(0, Math.min(1, num(power))), this.perk(client, 'soccer') ? 1.25 : 1);
      b.kicker = client.id;
      b.send = 0;
      this.progress(client, 'soccer', 'kicks');
    },

    // Climbing aboard the rocket at the Space Center (at its gate).
    // The airline (airline.js): the gate, your bag through the x-ray, and your meal on the plane.
    air_board(client) {
      if (this.allow(client, 'air', 1, 3)) this.air.board(client);
    },
    air_scanned(client) {
      this.air.scanned(client);
    },
    air_meal(client, { i }) {
      if (this.allow(client, 'air', 1, 3)) this.air.meal(client, i);
    },

    rocket_board(client) {
      const place = this.places?.space;
      if (!place || client.car || !this.allow(client, 'rocket', 1, 3)) return;
      const [x, , z] = client.pos;
      if (Math.hypot(x - place.gate[0], z - place.gate[1]) > 7) return;
      const r = this.rocket;
      if (r?.riders.includes(client.id)) return;
      if (!r) return this.setRocket('boarding', [client.id]);
      if (r.phase !== 'boarding' || r.riders.length >= SEATS) return client.send({ t: 'rocket_busy', phase: r.phase, since: (Date.now() - r.at) / 1000 });
      r.riders.push(client.id);
      this.broadcast(this.rocketState());
    },

    // Found one of Youth Night's hidden gifts (first come, first served: then it's gone for
    // everyone).
    church_gift(client, { i }) {
      if (!this.allow(client, 'churchGift', 0.3, 4)) return;
      const place = this.places?.church, m = place && meetingAt(this.day, this.time + 1); // (a moment's slack either way)
      const m2 = place && meetingAt(this.day, this.time - 3);
      if (!place || ![m, m2].some(o => o?.part === 'game')) return;
      const spot = giftSpots(place, this.day)[i];
      if (!spot || !Number.isInteger(i)) return;
      this.churchGifts ??= new Map();
      const key = `${this.day}:${i}`;
      if (this.churchGifts.has(key)) return client.send({ t: 'church_gift', day: this.day, i, name: this.churchGifts.get(key) });
      const [x, y, z] = client.pos;
      if (Math.hypot(x - spot[0], z - spot[1]) > 2.5 || y > 4) return;
      if (this.churchGifts.size > 200) this.churchGifts.clear();
      this.churchGifts.set(key, client.name);
      const w = this.wallet(client);
      w.coins += GIFT_COINS;
      this.sendWallet(client);
      this.broadcast({ t: 'church_gift', day: this.day, i, name: client.name, id: client.id, coins: GIFT_COINS });
      this.log(`${client.name} found a gift at Youth Night (+${GIFT_COINS} coins)`);
      this.onDirty();
    },

    // Went down a slide (the Best Friends club).
    slid(client) {
      if (this.allow(client, 'slid', 0.4, 2)) this.progress(client, 'friends', 'slide');
    },

    // Caught something good to eat when it rained food (a little bite each).
    // Caught one of the food falling from the sky (raining tacos, ice cream…): yum! Each one fills
    // you up a good bit (since v1.7: a couple of catches and you can see the bar go up).
    snack(client) {
      if (this.allow(client, 'snack', 2, 4) && this.showerLeft() > 0 && this.shower.kind !== 'pets') this.feed(client, SNACK_FILL);
    },

    // Got there with the pizza.
    job_done(client) {
      const job = this.jobs.get(client.id);
      if (!job || !this.allow(client, 'job', 1, 3) || !client.pos) return;
      if (job.kind === 'courier') return this.courierStop(client, job);
      if (job.kind === 'detective') return this.caseClue(client, job);
      if (job.kind === 'bus') return; // (busline.js sees for itself)
      if (Math.hypot(client.pos[0] - job.x, client.pos[2] - job.z) > 4.5) return;
      this.jobs.delete(client.id);
      const fast = (Date.now() - job.at) / 1000 <= job.par;
      const coins = job.reward + (fast ? JOB_TIP : 0) + (this.perk(client, 'pizza') ? PIZZA_TIP : 0);
      this.wallet(client).coins += coins;
      this.feed(client, 10); // (and a slice for you, for the road)
      this.sendWallet(client);
      client.send({ t: 'job_done', coins, fast });
      this.progress(client, 'pizza', 'deliver');
      if (fast) this.progress(client, 'pizza', 'fast');
      this.log(`${client.name} delivered a pizza (+${coins} coins)`);
      client.pizzas = (client.pizzaDay === this.day ? client.pizzas || 0 : 0) + 1;
      client.pizzaDay = this.day;
      if (client.pizzas % 5 === 0) this.npcs.headline(`${client.name} has delivered ${client.pizzas} pizzas today! Chef Rosa is so proud! 🍕`);
      this.onDirty();
    },

    // 🔍 Who did it? (After a case's last clue.)
    case_guess(client, { who } = {}) {
      this.caseGuess(client, who);
    },

    job_quit(client) {
      this.jobs.delete(client.id);
    },

    // The ski rack at the lodge: a pair of skis to keep (they're gear: you wear them).
    take_skis(client, { x, y, z }) {
      if (!this.allow(client, 'skis', 1, 3) || !inBounds(x, y, z) || !BLOCKS[blockId(itemOf(this.get(x, y, z)))]?.skiRack) return;
      if (Math.hypot(client.pos[0] - x - 0.5, client.pos[1] - y, client.pos[2] - z - 0.5) > 6) return;
      const w = this.wallet(client);
      if (w.found.includes('skis')) return client.send({ t: 'gear_found', gear: 'skis', again: true });
      w.found.push('skis');
      this.sendWallet(client);
      client.send({ t: 'gear_found', gear: 'skis' });
      this.onDirty();
    },

    // A TOP SECRET file: find all of them and you get Top Secret clearance.
    secret_file(client, { x, y, z }) {
      if (!this.allow(client, 'file', 1, 3) || !inBounds(x, y, z) || !BLOCKS[blockId(itemOf(this.get(x, y, z)))]?.secretFile) return;
      if (Math.hypot(client.pos[0] - x - 0.5, client.pos[1] - y, client.pos[2] - z - 0.5) > 6) return;
      const w = this.wallet(client), key = blockKey(x, y, z), need = this.filesNeeded();
      const where = (this.places?.files || []).find(f => blockKey(f[0], f[1], f[2]) === key)?.[3];
      if (w.agent.files.includes(key)) return client.send({ t: 'secret_file', again: true, found: w.agent.files.length, need, clear: w.agent.clear });
      w.agent.files.push(key);
      const done = w.agent.files.length >= need && !w.agent.clear;
      if (done) w.agent.clear = true;
      this.sendWallet(client);
      client.send({ t: 'secret_file', found: w.agent.files.length, need, clear: w.agent.clear, where, left: this.filesLeft(w) });
      if (done) {
        this.log(`${client.name} got Top Secret clearance`);
        this.npcs.breaking('Rumor has it there\'s a brand new secret agent in BuildZone... but that\'s TOP SECRET! 🕵️');
      }
      this.onDirty();
    },

    // Who your bodyguards let onto your land (names from the Character Gallery, or anyone's).
    guests(client, { names, skye }) {
      if (!Array.isArray(names) || !this.allow(client, 'guests', 1, 3)) return;
      const w = this.wallet(client);
      if (!w.owned.includes('bodyguards')) return;
      const me = nameKey(client.name), before = w.guests || [];
      if (typeof skye === 'boolean') w.letSkye = skye;
      const picked = [...new Set(names.filter(n => typeof n === 'string').map(n => nameKey(cleanName(n))).filter(k => k && k !== me))].slice(0, 40);
      // The list shows "just this visit" guests ticked too (they are let in), so: unticked loses
      // the visit pass as well (it used to stay, and they came back ticked), and a visitor left
      // ticked stays only a visitor rather than going on the list for good.
      const pass = this.passes.get(me), now = Date.now(), gone = [];
      if (pass) for (const [k, until] of pass) if (!picked.includes(k)) {
        pass.delete(k);
        if (until > now) gone.push(k);
      }
      if (pass && !pass.size) this.passes.delete(me);
      w.guests = picked.filter(k => before.includes(k) || !this.passes.get(me)?.has(k));
      client.send({ t: 'chat', system: true, text: picked.length ? `🛡️ Your bodyguards will let in: ${names.filter(n => typeof n === 'string').map(cleanName).filter(n => nameKey(n) !== me).slice(0, 40).join(', ')}.` : '🛡️ Your bodyguards won\'t let anybody in but you.' });
      for (const k of [...before, ...gone]) if (!picked.includes(k)) this.unwelcomed.set(`${k}|${me}`, now); // (gently walked out, if they're there)
      this.onDirty();
      this.updateGuards();
    },

    // Asking a bodyguard to let you in: they ask the owner (if they're here). One question at a
    // time, and not again for a while (longer after a "no"); the owner can say "stop asking".
    guard_ask(client, { key }) {
      if (typeof key !== 'string' || !this.allow(client, 'guardAsk', 0.2, 1)) return;
      const land = this.guardedLands().find(l => l.key === key);
      if (!land || this.welcomeOn(land, client) || !client.pos) return;
      const guard = this.npcs.list.filter(n => n.def.land === key && Math.hypot(n.pos[0] - client.pos[0], n.pos[2] - client.pos[2]) < 10)[0];
      if (!guard) return;
      const say = text => {
        this.npcs.face(guard, client.pos[0], client.pos[2]);
        this.npcs.say(guard, text, true);
      };
      const owner = this.clientNamed(key), me = nameKey(client.name), now = Date.now();
      if (!owner) return say('📵 The boss isn\'t home. Try again later!');
      if ((this.wallets[key]?.noAsk || []).includes(me)) return say(`🙅 Sorry ${client.name}, the boss said no more asking.`);
      if ((this.askWait.get(`${me}|${key}`) || 0) > now) return say(`⏳ I asked already, ${client.name}! Try again later.`);
      const pending = [...this.guardAsks.values()];
      if (pending.some(r => r.fromKey === me)) return say('⏳ One question at a time!');
      if (pending.some(r => r.owner === key)) return say('⏳ The boss is busy. Try again in a bit!');
      const id = ++this.askSeq;
      this.guardAsks.set(id, { id, from: client.id, fromKey: me, fromName: client.name, owner: key, ownerName: land.owner, guard: guard.id, until: now + ASK_ANSWER });
      owner.send({ t: 'guard_request', id, from: client.name, seconds: ASK_ANSWER / 1000 });
      this.npcs.act(guard, NPC_ACT.wave, 2);
      say(`🔔 Hang on, ${client.name}! I'll ask ${land.owner}. 📞`);
    },

    // The owner's answer: ✅ on the guest list, 🚪 just this visit, ❌ no, 🔕 stop asking.
    guard_answer(client, { id, answer }) {
      const req = this.guardAsks.get(num(id));
      if (!req || req.owner !== nameKey(client.name) || !['list', 'visit', 'no', 'block'].includes(answer)) return;
      this.guardAsks.delete(req.id);
      const w = this.wallet(client), now = Date.now();
      this.askWait.set(`${req.fromKey}|${req.owner}`, now + (answer === 'no' ? ASK_AFTER_NO : ASK_AGAIN));
      if (answer === 'list') {
        w.guests = [...new Set([...(w.guests || []), req.fromKey])].slice(0, 40);
        this.guardTell(req, `✅ Come on in, ${req.fromName}! You're on the list now.`, answer);
      } else if (answer === 'visit') {
        if (!this.passes.has(req.owner)) this.passes.set(req.owner, new Map());
        this.passes.get(req.owner).set(req.fromKey, now + VISIT_PASS);
        this.guardTell(req, `🚪 Come on in, ${req.fromName}! Just for this visit. 😊`, answer);
      } else if (answer === 'no') {
        this.guardTell(req, `❌ Sorry, ${req.fromName}. The boss said no.`, answer);
      } else {
        w.noAsk = [...new Set([...(w.noAsk || []), req.fromKey])].slice(-50);
        this.guardTell(req, `🙅 Sorry, ${req.fromName}. The boss said no more asking.`, answer);
      }
      this.onDirty();
      this.updateGuards();
    },

    // Someone stepped (or drove or dug) onto guarded land they aren't welcome on: the
    // bodyguards deal with it (see catchIntruder in npcs.js, and guardcatch.js).
    intrude(client, { key, how }) {
      if (!INTRUDE_WAYS.includes(how) || !this.allow(client, 'intrude', 0.5, 2) || !client.pos) return;
      if (VEHICLES[this.vehicles.get(client.car)?.kind]?.stealth) return; // (the Nighthawk: they never see it)
      const land = this.guardedLands().find(l => l.key === key);
      if (!land || this.welcomeOn(land, client)) return;
      const [x0, z0, x1, z1] = land.rect, p = client.pos, m = 4;
      if (p[0] < x0 - m || p[0] > x1 + 1 + m || p[2] < z0 - m || p[2] > z1 + 1 + m) return;
      if (!closeToLand((x, y, z) => this.get(x, y, z), land.rect, p[0], p[1], p[2], LAND_AIR + 2)) return; // (the air above is free)
      const gentle = Date.now() - (this.unwelcomed.get(`${nameKey(client.name)}|${key}`) || 0) < 3 * 60 * 1000;
      this.npcs.catchIntruder(client, land, how, gentle);
    },

    // Back off guarded land before a bodyguard caught them (their game says so): no fuss.
    intrude_off(client, { key }) {
      if (typeof key === 'string' && this.allow(client, 'intrude', 0.5, 2)) this.npcs.releaseIntruder(client, key);
    },

    // Night-vision goggles from the gadget vault (agents only: you'd have to be inside!).
    take_goggles(client, { x, y, z }) {
      if (!this.allow(client, 'skis', 1, 3) || !inBounds(x, y, z) || BLOCKS[blockId(itemOf(this.get(x, y, z)))]?.spy !== 'goggles') return;
      if (Math.hypot(client.pos[0] - x - 0.5, client.pos[1] - y, client.pos[2] - z - 0.5) > 6 || !this.cleared(client)) return;
      const w = this.wallet(client);
      if (w.found.includes('goggles')) return client.send({ t: 'gear_found', gear: 'goggles', again: true });
      w.found.push('goggles');
      this.sendWallet(client);
      client.send({ t: 'gear_found', gear: 'goggles' });
      this.onDirty();
    },

    // Fishing: cast from a fishing stool (the bite comes a little later), then reel in.
    fish_cast(client, { x, y, z }) {
      if (!this.allow(client, 'fish', 1, 3) || !inBounds(x, y, z) || !BLOCKS[blockId(itemOf(this.get(x, y, z)))]?.fishing) return;
      if (Math.hypot(client.pos[0] - x - 0.5, client.pos[2] - z - 0.5) > 2.5) return;
      if (!this.waterNear(x, y, z)) return client.send({ t: 'fish_gone', why: 'dry' });
      const [lo, hi] = FISH_WAIT;
      client.fish = { bite: Date.now() + lo + Math.random() * (hi - lo), bitten: 0, spot: [x, y, z] };
    },

    fish_reel(client) {
      const f = client.fish;
      if (!f) return;
      client.fish = null;
      const now = Date.now();
      if (!f.bitten) return client.send({ t: 'fish_gone', why: 'soon' });
      if (now > f.bitten + FISH_BITE + 600) return client.send({ t: 'fish_gone', why: 'away' }); // (a little extra for the trip here)
      const pick = () => {
        let r = Math.random() * FISH.reduce((a, d) => a + d.chance, 0);
        for (const d of FISH) if ((r -= d.chance) < 0) return d;
        return FISH[0];
      };
      let fish = pick();
      // The Nature Club's lucky rod: two tries, and the rarer fish wins.
      if (this.perk(client, 'nature')) {
        const other = pick();
        if (other.chance < fish.chance) fish = other;
      }
      const w = this.wallet(client), isNew = !w.fish.includes(fish.name);
      if (isNew) w.fish.push(fish.name);
      w.coins += fish.coins;
      this.sendWallet(client);
      if (fish.coins > 0) this.progress(client, 'nature', 'fish');
      this.progress(client, 'nature', 'kinds', w.fish.filter(f => f !== 'Old Boot').length, true);
      client.send({ t: 'fish_caught', name: fish.name, icon: fish.icon, coins: fish.coins, isNew, kinds: w.fish.length, of: FISH.length, rare: fish.chance <= 3 });
      if (fish.chance <= 3) {
        this.broadcast({ t: 'chat', system: true, text: `🎣 ${client.name} caught a ${fish.name}! ${fish.icon}` }, client);
        this.npcs.headline(`${client.name} caught a super rare ${fish.name}! ${fish.icon}🎣`);
      }
      this.onDirty();
    },

    // The Watering Can: it waters the crops in a little patch (3 x 3) round where it's pointed, and
    // each grows a step a little while later.
    water(client, { x, y, z }) {
      if (![x, y, z].every(Number.isInteger) || !this.wallet(client).owned.includes(WATERING_CAN) || !this.allow(client, 'water', 6, 15)) return;
      let n = 0;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const crop = this.cropAt(x + dx, y, z + dz), v = this.get(x + dx, y, z + dz);
        if (!crop || !this.nearCrop(client, crop) || cropWet(v) || cropStage(v) >= CROP_RIPE) continue;
        this.waterCrop(crop, v);
        n++;
      }
      if (n) this.broadcast({ t: 'fx', kind: 'water', x: x + 0.5, y: y + 0.6, z: z + 0.5 }, client);
    },

    // Picking a ripe crop (yours, or one on your land): coins, and it's planted again.
    harvest(client, { x, y, z }) {
      if (!this.allow(client, 'harvest', 8, 20)) return;
      const crop = this.cropAt(x, y, z), v = this.get(x, y, z);
      if (!crop || !this.nearCrop(client, crop) || cropStage(v) < CROP_RIPE) return;
      // (The farm's fields are everyone's: pick away! No coins there, but the food's yours.)
      const farm = crop.by === 'farm' && inFarmField(this.places?.farm, x, z);
      const mine = farm || crop.by === nameKey(client.name) || (claimAt(this.claims, x, z) && canBuild(this.claims, client.name, x, z));
      if (!mine) return client.send({ t: 'harvested', x, y, z, mine: false });
      const def = BLOCKS[blockId(v)].crop, coins = farm ? 0 : def.coins;
      const w = this.wallet(client);
      w.coins += coins;
      w.harvest = (w.harvest || 0) + 1;
      const food = CROP_FOOD[blockId(v)], n = farm && this.perk(client, 'farm') ? 2 : 1; // (and it goes in your lunchbox, to eat)
      if (food) w.pantry = { ...(w.pantry || {}), [food]: Math.min(MAX_PANTRY, (w.pantry?.[food] || 0) + n) };
      this.sendWallet(client);
      crop.at = 0;
      this.serverSet(x, y, z, makeBlock(blockId(v), 0)); // (seeds again: water them and it grows back)
      if (farm) this.waterCrop(crop, makeBlock(blockId(v), 0)); // (the farm's grow back by themselves)
      this.progress(client, 'nature', 'harvest');
      if (farm) this.progress(client, 'farm', 'pick');
      client.send({ t: 'harvested', x, y, z, mine: true, icon: def.icon, coins, total: w.harvest });
      this.broadcast({ t: 'fx', kind: 'harvest', x, y, z, icon: def.icon, id: client.id }, client);
      this.onDirty();
    },

    fish_stop(client) {
      client.fish = null;
    },

    // The hammer dug out the ground (down to the bedrock), or someone filled a hole back in.
    // Digging: a hole in the ground (y -1, or no y), or (Tunnel Diggers) a tunnel further down.
    dig(client, { x, y, z }) {
      if (y !== undefined && y !== -1) return this.digTunnel(client, x, y, z, true);
      if (!this.canDig(client, x, z) || this.holes.has(`${x},${z}`) || this.holes.size >= MAX_HOLES) return client.send({ t: 'hole', x, z, on: this.holes.has(`${x},${z}`) });
      this.holes.set(`${x},${z}`, Date.now());
      this.broadcast({ t: 'hole', x, z, on: true });
      this.wilt(x, 0, z);
      this.progress(client, 'tunnel', 'dig');
      this.onDirty();
    },

    // 🧸 Little Kid Mode: a left click builds a whole building (little: a toy) at (x, y, z), its front
    // there, facing along yaw (shared/toys.js). Only where there's room: into empty spots, on land
    // they may build on, not on top of people or vehicles. Not enough room? A bit further on.
    toy_build(client, { x, y, z, yaw, little }) {
      if (![x, y, z].every(Number.isInteger) || !Number.isFinite(yaw) || !client.pos || !inBounds(x, Math.max(0, y), z)) return;
      const [px, py, pz] = client.pos;
      if (Math.hypot(x + 0.5 - px, z + 0.5 - pz) > TOY_REACH || Math.abs(y - py) > 6 || !this.allow(client, 'toy', 1.5, 3)) return;
      const key = nameKey(client.name);
      const spot = this.designSpot(client, Math.floor(Math.random() * (little ? LITTLE_TOYS : TOY_DESIGNS)), x, y, z, yaw, !!little);
      if (!spot) return client.send({ t: 'toy', cells: [] }); // (no room: they get a puff)
      const { cells, mine } = spot;
      const flat = [];
      for (const [cx, cy, cz, b] of cells) {
        this.world.set(blockKey(cx, cy, cz), b);
        this.touched(cx, cy, cz);
        flat.push(cx, cy, cz, b);
      }
      this.broadcast({ t: 'many', cells: flat });
      const list = this.toysOf(key);
      list.push({ cells, keep: mine });
      // (Too many for now? The oldest one pops. Old ones on their own land are just kept.)
      if (list.filter(t => !t.keep).length > MAX_TOYS) this.popToy(list.splice(list.findIndex(t => !t.keep), 1)[0]);
      if (list.length > MAX_TOYS * 4) list.splice(list.findIndex(t => t.keep), 1);
      client.send({ t: 'toy', cells: cells.map(c => c.slice(0, 3)) });
      if (mine) this.onDirty();
    },

    // 📐 A blueprint (since v1.19): a whole building, for keeps (like anything else anyone builds:
    // on nobody's land it's a big build, so it doesn't fade away: see strays.js).
    blueprint(client, { item, x, y, z, yaw }) {
      const id = SHOP_TOOLS[item]?.blueprint;
      if (!id || !BLUEPRINTS[id] || ![x, y, z].every(Number.isInteger) || !Number.isFinite(yaw) || !client.pos || !inBounds(x, Math.max(0, y), z)) return;
      if (!this.wallet(client).owned.includes(item)) return;
      const [px, py, pz] = client.pos;
      if (Math.hypot(x + 0.5 - px, z + 0.5 - pz) > 20 || Math.abs(y - py) > 8 || !this.allow(client, 'blueprint', 0.2, 1)) return client.send({ t: 'blueprint_built', n: 0, wait: true });
      const spot = this.designSpot(client, BLUEPRINTS[id][0], x, y, z, yaw);
      if (!spot) return client.send({ t: 'blueprint_built', n: 0 });
      const flat = [];
      for (const [cx, cy, cz, b] of spot.cells) {
        this.world.set(blockKey(cx, cy, cz), b);
        this.touched(cx, cy, cz);
        this.strays.note(cx, cy, cz, b);
        flat.push(cx, cy, cz, b);
      }
      this.broadcast({ t: 'many', cells: flat });
      client.send({ t: 'blueprint_built', n: spot.cells.length, item, at: spot.cells[Math.floor(spot.cells.length / 2)].slice(0, 3) });
      this.log(`${client.name} built a ${BLUEPRINTS[id][1]} from a blueprint`);
      this.onDirty();
    },

    // 👷 Builders for hire (builders.js): a new building, a change to the crew, or that's enough.
    hire(client, msg) {
      if (this.allow(client, 'hire', 0.5, 3)) this.builders.hire(client, msg);
    },
    crew(client, msg) {
      if (this.allow(client, 'hire', 1, 6)) this.builders.change(client, msg);
    },
    crew_stop(client) {
      if (this.allow(client, 'hire', 1, 6)) this.builders.stop(client);
    },

    // A right click on one of your builds: pop! (The whole thing goes, furniture and all.)
    toy_pop(client, { x, y, z }) {
      if (![x, y, z].every(Number.isInteger) || !this.allow(client, 'toy_pop', 4, 8)) return;
      const list = this.toys?.get(nameKey(client.name));
      const i = list ? list.findIndex(t => t.cells.some(c => c[0] === x && c[1] === y && c[2] === z)) : -1;
      if (i < 0) return;
      this.popToy(list.splice(i, 1)[0]);
    },

    // Filling it back in with earth (Grass or Dirt).
    fill(client, { x, y, z }) {
      if (y !== undefined && y !== -1) return this.digTunnel(client, x, y, z, false);
      if (!this.canDig(client, x, z, true) || !this.holes.has(`${x},${z}`) || this.get(x, -1, z)) return client.send({ t: 'hole', x, z, on: this.holes.has(`${x},${z}`) });
      this.holes.delete(`${x},${z}`);
      this.broadcast({ t: 'hole', x, z, on: false });
      this.onDirty();
    },

    // The tunnel borer dug its way along (cells: [[x, y, z], ...]): the ground (y -1) and the
    // earth under it, right where the borer is, on land that's nobody else's (see borable in
    // underground.js for what it can't dig). Anything it can't have is put back for the driver.
    bore(client, { cells }) {
      const v = this.vehicles.get(client.car);
      if (!v || v.driver !== client.id || !VEHICLES[v.kind].borer || !this.perk(client, 'tunnel') || !Array.isArray(cells)) return;
      const get = (x, y, z) => this.get(x, y, z);
      const dug = [];
      for (const c of cells.slice(0, 60)) {
        if (!Array.isArray(c)) continue;
        const [x, y, z] = c;
        if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z) || !inBounds(x, 0, z)) continue;
        const undo = () => client.send(y === -1 ? { t: 'hole', x, z, on: this.holes.has(`${x},${z}`) } : { t: 'tunnel', x, y, z, on: this.tunnels.has(tunnelKey(x, y, z)) });
        const ok = Math.abs(x + 0.5 - v.x) < BORE_REACH && Math.abs(z + 0.5 - v.z) < BORE_REACH && y > v.y - 3 && y < v.y + 4
          && this.allow(client, 'bore', 30, 50) && canBuild(this.claims, client.name, x, z) && borable(get, x, y, z);
        if (!ok) {
          undo();
          continue;
        }
        if (y === -1) {
          if (this.holes.has(`${x},${z}`)) continue;
          if (this.holes.size >= MAX_HOLES) {
            undo();
            continue;
          }
          this.holes.set(`${x},${z}`, Date.now());
          this.broadcast({ t: 'hole', x, z, on: true });
          this.wilt(x, 0, z);
        } else {
          const k = tunnelKey(x, y, z);
          if (this.tunnels.has(k)) continue;
          if (this.tunnels.size >= MAX_TUNNELS) {
            undo();
            continue;
          }
          this.tunnels.add(k);
          dug.push([x, y, z]);
        }
      }
      if (dug.length) this.tellDiggers({ t: 'tunnels', cells: dug }, client);
      this.onDirty();
    },

    // Giving up your home land, or your vacation land (msg.vacation).
    unclaim(client, msg = {}) {
      const land = msg.isle ? this.isleLandOf(client) : msg.vacation ? this.vacationOf(client) : this.homeOf(client);
      if (!land) return;
      this.claims = this.claims.filter(c => c !== land);
      this.broadcast({ t: 'claims', claims: this.claims });
      if (land.vacation) this.sendWallet(client);
      client.send({ t: 'chat', system: true, text: land.vacation
        ? '🏳️ You gave up your vacation land. Anyone can build there now. (To get vacation land again, buy a new Vacation Flag.)'
        : land.isle ? '🏳️ You gave up your island land. The city builders will build there now.' : '🏳️ You gave up your land. Anyone can build there now.' });
      this.onDirty();
    },

    sleep(client, msg) {
      client.sleeping = !!msg.on;
      this.checkSleep();
    },
  };

  // ---------- Signs ----------

  // A sign's writing goes when the sign does.
  carrySign(k, b) {
    if (this.signs.has(k) && blockId(itemOf(b)) !== SIGN) this.signs.delete(k);
  }

  signList() {
    const out = [];
    for (const [k, text] of this.signs) if (blockId(itemOf(this.world.get(k) || 0)) === SIGN) out.push([...k.split(',').map(Number), text]);
    return out;
  }

  // ---------- Pizza delivery ----------
  // Chef Rosa (or the oven at the Pizza Palace) gives you a pizza and a house to take it to.
  // Get it there and you're paid in coins, with a tip if you're quick.

  // Spots just outside the front doors of houses (and cabins, and anywhere else with a door).
  deliverySpots() {
    const now = Date.now();
    if (this.spotsCache && now - this.spotsCache.at < 5 * 60 * 1000) return this.spotsCache.list;
    const list = [];
    const covered = (x, z) => {
      for (let y = 1; y < 10; y++) if (isSolidBlock(this.get(x, y, z))) return true;
      return false;
    };
    for (const [k, v] of this.world) {
      if (blockId(itemOf(v)) !== DOOR || (itemOf(v) >> 8) & DOOR_TOP) continue; // (bottom halves of doors)
      const [x, y, z] = k.split(',').map(Number);
      if (y !== 0 || x > ISLE_SIDE) continue; // (no deliveries to the island)
      const along = ((itemOf(v) >> 8) & 1) === 0 ? [1, 0] : [0, 1];
      // Not garage doors (three or more doors side by side).
      const beside = [-1, 1].filter(s => blockId(itemOf(this.get(x + along[0] * s, 0, z + along[1] * s))) === DOOR).length;
      if (beside > 1) continue;
      // Outside is the side that's open to the sky a couple of steps out (a roof can hang over
      // the doorstep).
      const open = (cx, cz) => !isSolidBlock(this.get(cx, 0, cz)) && !isSolidBlock(this.get(cx, 1, cz));
      const out = [[along[1], along[0]], [-along[1], -along[0]]].find(([dx, dz]) =>
        open(x + dx, z + dz) && open(x + 2 * dx, z + 2 * dz) && !covered(x + 2 * dx, z + 2 * dz));
      if (out) list.push([x + out[0] + 0.5, z + out[1] + 0.5]);
    }
    this.spotsCache = { at: now, list };
    return list;
  }

  startJob(client) {
    const pizza = this.places?.pizza;
    if (!pizza) return;
    const job = this.jobs.get(client.id);
    if (job?.kind) return this.busyWith(client, job);
    if (job) {
      client.send({ t: 'job', ...job, again: true });
      this.npcs.chefSays(`That pizza's getting cold, ${client.name}! Follow the 🍕 marker!`);
      return;
    }
    const spots = this.deliverySpots().filter(([x, z]) => {
      const d = Math.hypot(x - pizza.x, z - pizza.z);
      return d > 25 && d < 170 && !claimAt(this.claims, x, z)?.permanent;
    });
    if (!spots.length) return this.npcs.chefSays('No orders right now. Come back soon!');
    const [x, z] = spots[Math.floor(Math.random() * spots.length)];
    const d = Math.hypot(x - pizza.x, z - pizza.z);
    const next = { x, z, reward: 3 + Math.round(d / 35), par: Math.round(d / 4 + 25), at: Date.now() };
    this.jobs.set(client.id, next);
    client.send({ t: 'job', ...next });
    this.npcs.chefSays(`Hot pizza, ${client.name}! Take it to the house with the 🍕 marker. Quick, for a tip!`);
  }

  // Already on another job: finish it (or give it up) first.
  busyWith(client, job) {
    client.send({ t: 'chat', system: true, text: `${job.kind === 'courier' ? '📦' : job.kind === 'detective' ? '🔍' : job.kind === 'bus' ? '🚌' : '🍕'} Finish the job on your 📋 To do list first (or ✕ to give up)` });
    if (job.kind) client.send({ t: 'job', ...this.jobView(job), again: true });
  }

  // 📦 and 🔍 (since v1.19): Dash's courier routes and Inspector Ivy's mysteries (from npcs.js).
  startTask(client, kind) {
    if (!client?.joined || !client.pos || !['courier', 'detective', 'bus'].includes(kind)) return;
    const job = this.jobs.get(client.id);
    if (job) return this.busyWith(client, job);
    const next = kind === 'courier' ? this.courierRoute(client) : kind === 'bus' ? this.bus.start(client) : this.mystery(client);
    if (!next) return client.send({ t: 'chat', system: true, text: kind === 'courier' ? '📦 No packages right now. Come back soon!' : kind === 'bus' ? '🚌 No bus routes right now. Come back soon!' : '🔍 No mysteries right now. Come back soon!' });
    this.jobs.set(client.id, next);
    client.send({ t: 'job', ...this.jobView(next) });
    this.log(`${client.name} started a ${kind} job`);
  }

  // What the player's screen needs to know about a courier, detective or bus job.
  jobView(job) {
    if (job.kind === 'bus') return this.bus.view(job);
    if (job.kind === 'courier') {
      const left = Math.max(0, job.limit - (Date.now() - job.at) / 1000);
      return { kind: 'courier', x: job.stops[job.i][0], z: job.stops[job.i][1], stop: job.i + 1, of: job.stops.length, reward: job.pays[job.i], left: Math.round(left), bonus: COURIER_BONUS };
    }
    // (After the last clue: where everybody gathered, to say who did it.)
    const c = job.clues[Math.min(job.i, job.clues.length - 1)];
    return { kind: 'detective', case: job.case, x: c.spot[0], z: c.spot[1], place: [c.px, c.pz], icon: c.icon, name: c.name, clue: Math.min(job.i + 1, job.clues.length), of: job.clues.length, found: job.i, accuse: job.i >= job.clues.length, wrong: job.wrong };
  }

  // A route of houses (the pizza's doorsteps), each well away from the one before, starting from
  // where the player is.
  courierRoute(client) {
    const spots = this.deliverySpots().filter(([x, z]) => !claimAt(this.claims, x, z)?.permanent);
    if (spots.length < COURIER_STOPS * 2) return null;
    const stops = [], pays = [];
    let [cx, , cz] = client.pos, length = 0;
    for (let n = 0; n < COURIER_STOPS; n++) {
      const ok = spots.filter(([x, z]) => {
        const d = Math.hypot(x - cx, z - cz);
        return d > 60 && d < 220 && stops.every(s => Math.hypot(s[0] - x, s[1] - z) > 50);
      });
      if (!ok.length) return null;
      const s = ok[Math.floor(Math.random() * ok.length)], d = Math.hypot(s[0] - cx, s[1] - cz);
      stops.push(s);
      pays.push(courierPay(d));
      length += d;
      [cx, cz] = s;
    }
    return { kind: 'courier', stops, pays, i: 0, earned: 0, limit: courierLimit(length), at: Date.now() };
  }

  courierStop(client, job) {
    const [x, z] = job.stops[job.i];
    if (Math.hypot(client.pos[0] - x, client.pos[2] - z) > 4.5) return;
    const pay = job.pays[job.i], w = this.wallet(client);
    w.coins += pay;
    job.earned += pay;
    job.i++;
    if (job.i < job.stops.length) {
      this.sendWallet(client);
      client.send({ t: 'job', ...this.jobView(job), delivered: pay });
      this.onDirty();
      return;
    }
    // The last one: on time for the bonus?
    this.jobs.delete(client.id);
    const onTime = Date.now() - job.at <= job.limit * 1000;
    if (onTime) {
      w.coins += COURIER_BONUS;
      job.earned += COURIER_BONUS;
    }
    this.sendWallet(client);
    client.send({ t: 'job_done', kind: 'courier', coins: pay + (onTime ? COURIER_BONUS : 0), total: job.earned, fast: onTime });
    this.log(`${client.name} finished a courier route (+${job.earned} coins${onTime ? ', on time' : ''})`);
    client.routes = (client.routeDay === this.day ? client.routes || 0 : 0) + 1;
    client.routeDay = this.day;
    if (onTime && client.routes % 3 === 0) this.npcs.headline(`${client.name} has raced ${client.routes} express routes today! Dash says they're the fastest courier in town! 📦💨`);
    this.onDirty();
  }

  // A mystery: one of the cases (not the one they did last), its clues at the places its story
  // names. (A world without one of those places: somewhere else on the map instead.)
  mystery(client) {
    const w = this.wallet(client);
    const open = CASES.filter(c => c.id !== w.lastCase);
    const story = open[Math.floor(Math.random() * open.length)];
    const places = Object.entries(this.places || {}).filter(([k, p]) => MAP_PLACES[k] && k !== 'plaza' && p && p.x < ISLE_SIDE && Number.isFinite(p.x) && Number.isFinite(p.z));
    const clues = [];
    for (const clue of story.clues) {
      const named = places.find(([k]) => k === clue.place);
      const tries = named ? [named, ...places] : places.slice().sort(() => Math.random() - 0.5);
      for (const [k, p] of tries) {
        if (clues.some(c => c.key === k)) continue;
        const spot = this.clueSpot(p);
        if (!spot) continue;
        clues.push({ key: k, px: p.x, pz: p.z, icon: MAP_PLACES[k][0], name: MAP_PLACES[k][1], spot });
        break;
      }
    }
    if (clues.length < story.clues.length) return null;
    w.lastCase = story.id;
    return { kind: 'detective', case: story.id, clues, i: 0, wrong: 0, at: Date.now() };
  }

  // A hidden spot outdoors near a place: somewhere to stand, with room above.
  clueSpot(p) {
    for (let tries = 0; tries < 60; tries++) {
      const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 19;
      const x = Math.floor(p.x + Math.cos(a) * r), z = Math.floor(p.z + Math.sin(a) * r);
      if (!inBounds(x, 0, z) || !this.npcs.standable(x, 0, z)) continue;
      let open = true;
      for (let y = 0; y < 6 && open; y++) if (isSolidBlock(this.get(x, y, z))) open = false;
      if (open) return [x + 0.5, z + 0.5];
    }
    return null;
  }

  // Standing on the next clue: found it! After the last one, everybody gathers there and they
  // say who did it (case_guess).
  caseClue(client, job) {
    if (job.i >= job.clues.length) return;
    const c = job.clues[job.i];
    if (Math.hypot(client.pos[0] - c.spot[0], client.pos[2] - c.spot[1]) > 3) return;
    job.i++;
    client.send({ t: 'job', ...this.jobView(job), next: true });
  }

  caseGuess(client, who) {
    const job = this.jobs.get(client.id), story = CASE[job?.case];
    if (job?.kind !== 'detective' || !story || job.i < job.clues.length || typeof who !== 'string') return;
    if (!story.suspects.some(s => s.who === who) || !this.allow(client, 'guess', 1, 3)) return;
    if (who !== story.culprit) {
      job.wrong++;
      return client.send({ t: 'case_wrong', who, case: story.id });
    }
    this.jobs.delete(client.id);
    const coins = Math.max(CASE_LEAST, CASE_MOST - CASE_WRONG * job.wrong);
    const w = this.wallet(client);
    w.coins += coins;
    this.sendWallet(client);
    client.send({ t: 'job_done', kind: 'detective', case: story.id, coins, fast: !job.wrong });
    this.log(`${client.name} solved ${story.title} (+${coins} coins)`);
    client.cases = (client.caseDay === this.day ? client.cases || 0 : 0) + 1;
    client.caseDay = this.day;
    if (client.cases === 1 || client.cases % 3 === 0) this.npcs.headline(`Mystery solved! ${client.name} cracked the case of ${story.title}! Inspector Ivy is amazed! 🔍`);
    this.onDirty();
  }

  // ---------- Holes in the ground ----------

  // under: digging (or filling) from underneath (from a tunnel), so what's on top doesn't matter.
  canDig(client, x, z, under = false) {
    if (!Number.isInteger(x) || !Number.isInteger(z) || !inBounds(x, 0, z) || x > ISLE_SIDE) return false; // (no digging on the island: the sea's right under it)
    if (!this.allow(client, 'dig', 4, 8)) return false;
    if (!under && client.pos[1] >= -0.5 && this.world.has(blockKey(x, 0, z))) return false; // (only bare ground, not under a road or a building)
    if (Math.hypot(client.pos[0] - x - 0.5, client.pos[2] - z - 0.5) > 12) return false;
    if (!canBuild(this.claims, client.name, x, z)) {
      if (this.allow(client, 'claimMsg', 0.2, 1)) client.send({ t: 'chat', system: true, text: `🚧 This land belongs to ${claimAt(this.claims, x, z).owner}. Only they can dig here.` });
      return false;
    }
    return true;
  }

  // A Tunnel Digger digging out a spot underground (dig), or filling one back in with earth. It
  // has to be next to somewhere already open (a hole, or a tunnel), and nobody else's land.
  digTunnel(client, x, y, z, dig) {
    const k = tunnelKey(x, y, z);
    const undo = () => client.send({ t: 'tunnel', x, y, z, on: this.tunnels.has(k) });
    if (!this.perk(client, 'tunnel') || !isTunnelY(y) || !this.canDig(client, x, z, true)) return undo();
    if (Math.abs(client.pos[1] - y) > 10) return undo();
    if (dig) {
      if (this.tunnels.has(k) || this.tunnels.size >= MAX_TUNNELS) return undo();
      const open = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].some(([dx, dy, dz]) => openBelow(this.holes, this.tunnels, x + dx, y + dy, z + dz));
      if (!open) return undo();
      this.tunnels.add(k);
    } else {
      if (!this.tunnels.has(k) || this.world.has(k)) return undo();
      // (Not with anybody in it.)
      if ([...this.clients.values()].some(c => c.joined && Math.floor(c.pos[0]) === x && Math.floor(c.pos[2]) === z && c.pos[1] < y + 1 && c.pos[1] + 1.8 > y)) return undo();
      this.tunnels.delete(k);
    }
    this.tellDiggers({ t: 'tunnel', x, y, z, on: dig });
    this.onDirty();
  }

  // Bare bedrock doesn't stay that way for long: the grass grows back over it (but not while
  // someone, or a vehicle, is down in the hole).
  healHoles() {
    const now = Date.now();
    for (const [k, t] of this.holes) {
      if (now - t < HOLE_HEAL * 1000) continue;
      const [x, z] = k.split(',').map(Number);
      if (this.world.has(blockKey(x, -1, z))) continue; // (something's been put in it: it stays)
      const inside = p => Math.floor(p[0]) === x && Math.floor(p[2]) === z && p[1] < 0.5 && p[1] > -1.5;
      const borer = v => VEHICLES[v.kind].borer && v.y < 0.5 && v.y > -4 && Math.abs(v.x - x - 0.5) < 2.6 && Math.abs(v.z - z - 0.5) < 2.6;
      if ([...this.clients.values()].some(c => c.joined && inside(c.pos)) || [...this.vehicles.values()].some(borer)) {
        this.holes.set(k, now - HOLE_HEAL * 1000 + 10000); // try again in a little while
        continue;
      }
      this.holes.delete(k);
      this.broadcast({ t: 'hole', x, z, on: false, grow: true });
      this.onDirty();
    }
  }

  // ---------- Growing trees ----------

  // A lone log on the ground (with room above it) is a sapling that grows into a tree.
  maybePlant(x, y, z) {
    const below = y === 0 ? (this.holes.has(`${x},${z}`) ? 0 : GRASS) : blockId(this.get(x, y - 1, z));
    if (below !== GRASS && below !== DIRT) return;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (isSolidBlock(this.get(x + dx, y, z + dz))) return;
    for (let k = 1; k <= 3; k++) if (this.get(x, y + k, z)) return;
    if (this.saplings.length > 200) return;
    this.saplings.push({ x, y, z, stage: 0, height: 4 + Math.floor(Math.random() * 3), at: Date.now() + 8000 });
    return true;
  }

  // ---------- The garden ----------

  // Seeds need grass or dirt under them (the ground counts, unless there's a hole in it, or it's
  // been filled in with something else).
  soilUnder(x, y, z) {
    return this.soilBelow(x, y, z) === GRASS || this.soilBelow(x, y, z) === DIRT;
  }

  soilBelow(x, y, z) {
    if (y === 0) return this.holes.has(`${x},${z}`) ? blockId(this.get(x, -1, z)) : GRASS;
    return blockId(this.get(x, y - 1, z));
  }

  // Flowers only grow in the earth (Grass or Dirt under them, and no floor). Since v0.76.
  flowerOk(x, y, z, v) {
    return flowerFits(v, this.soilBelow(x, y, z));
  }

  // The earth under a flower has gone (dug out, broken, built over): the flower goes too.
  wilt(x, y, z) {
    const v = this.get(x, y, z);
    if (!isFlower(v) || this.flowerOk(x, y, z, v)) return;
    carryPaint(this.paints, blockKey(x, y, z), v, 0);
    this.serverSet(x, y, z, 0);
    this.touched(x, y, z);
  }

  cropAt(x, y, z) {
    return isCrop(this.get(x, y, z)) ? this.crops.find(c => c.x === x && c.y === y && c.z === z) : null;
  }

  nearCrop(client, c) {
    const p = client.pos;
    return !!p && Math.hypot(p[0] - (c.x + 0.5), p[2] - (c.z + 0.5)) <= GARDEN_REACH && Math.abs(p[1] - c.y) <= GARDEN_REACH;
  }

  // Watered: the soil goes dark, and in a while (quicker in spring, slower in fall) it grows.
  waterCrop(c, v = this.get(c.x, c.y, c.z)) {
    const season = seasonAt(this.day, this.time).i;
    c.at = Date.now() + CROP_GROW * (CROP_SPEED[season] || 1) * (0.85 + Math.random() * 0.3);
    this.serverSet(c.x, c.y, c.z, makeBlock(blockId(v), cropStage(v) | CROP_WET));
  }

  // Nothing over it, so the rain gets to it?
  underSky(x, y, z) {
    for (let k = y + 1; k < y + 48; k++) if (this.get(x, k, z)) return false;
    return true;
  }

  // Every couple of seconds: watered crops grow when their time comes (not in winter: they wait
  // for spring), and the rain waters the ones outside.
  updateCrops() {
    if (!this.crops.length) return;
    const now = Date.now(), season = seasonAt(this.day, this.time).i;
    const raining = this.weather?.rain > 0 && !this.snowing();
    for (const c of [...this.crops]) {
      const v = this.get(c.x, c.y, c.z);
      if (!isCrop(v)) {
        this.crops.splice(this.crops.indexOf(c), 1);
        continue;
      }
      if (season === WINTER) continue;
      const stage = cropStage(v);
      if (c.at && now >= c.at) {
        c.at = 0;
        this.serverSet(c.x, c.y, c.z, makeBlock(blockId(v), Math.min(CROP_RIPE, stage + 1)));
      } else if (!c.at && stage < CROP_RIPE && (c.by === 'farm' || (raining && this.underSky(c.x, c.y, c.z)))) {
        this.waterCrop(c, v);
      }
    }
  }

  growSapling(s) {
    if (blockId(this.get(s.x, s.y, s.z)) !== LOG) return true; // chopped down: stop
    const h = s.height;
    if (s.stage < h - 1) {
      const y = s.y + s.stage + 1;
      if (this.get(s.x, y, s.z)) {
        s.height = s.stage + 1; // something's in the way: become a shorter tree
      } else {
        this.serverSet(s.x, y, s.z, LOG);
        s.stage++;
        s.at = Date.now() + 9000;
        return false;
      }
    }
    // Leaves grow in three layers from the bottom of the crown to the top.
    const layer = s.stage - (s.height - 1);
    const dys = [[s.height - 2], [s.height - 1], [s.height, s.height + 1]][layer] || [];
    for (const dy of dys)
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = -2; dz <= 2; dz++) {
          const r = Math.abs(dx) + Math.abs(dz) + Math.max(0, dy - s.height) * 2;
          const x = s.x + dx, y = s.y + dy, z = s.z + dz;
          if (r <= 3 && !(dx === 0 && dz === 0 && dy < s.height) && !this.get(x, y, z) && inBounds(x, y, z)) this.serverSet(x, y, z, LEAVES);
        }
    s.stage++;
    s.at = Date.now() + 6000;
    return layer >= 2;
  }

  // ---------- Days and seasons ----------

  // Morning: another day gone by (and maybe a new season: Skye says so).
  newDay() {
    if (this.soccer) this.soccer.score = { red: 0, blue: 0 }; // (a new day: a new game at the stadium)
    const was = seasonAt(this.day, this.time).i;
    this.day++;
    const now = seasonAt(this.day, this.time).i;
    if (now !== was) {
      this.broadcast({ t: 'time', time: this.time, day: this.day });
      this.npcs.breaking(['🌸 Spring is here! Look at all the flowers! 🌷', '☀️ Summer is here! Sunny days ahead! 😎', '🍂 It\'s fall! The leaves are turning red and gold! 🍁', '❄️ Winter is here! Snowball fight, anyone? ⛄'][now]);
      this.broadcast({ t: 'chat', system: true, text: SEASON_ICONS[now] });
      if (this.weather?.rain) this.broadcast({ t: 'weather', rain: this.weather.rain, snow: now === WINTER });
      this.log(`A new season: ${['spring', 'summer', 'fall', 'winter'][now]}`);
    }
    this.onDirty();
  }

  snowing() {
    return seasonAt(this.day, this.time).i === WINTER;
  }

  // ---------- Sleeping ----------

  checkSleep() {
    const players = [...this.clients.values()].filter(c => c.joined);
    if (!players.length || !isNightTime(this.time) || !players.every(c => c.sleeping)) return;
    this.time = DAY_LENGTH * 0.01;
    this.newDay();
    for (const c of players) c.sleeping = false;
    this.broadcast({ t: 'time', time: this.time, day: this.day });
    this.broadcast({ t: 'wake' });
    this.broadcast({ t: 'chat', system: true, text: '☀️ Everyone slept through the night. Good morning!' });
  }

  // Someone's own vehicles (their homes, whether or not the vehicle's out in the world right now).
  ownedVehicles(key) {
    return [...this.homes.values()].filter(h => h.key === key);
  }

  // An owned vehicle goes back to the town: it drives off (the town already has its own one).
  giveBack(v) {
    this.homes.delete(v.home);
    this.respawns = this.respawns.filter(r => r.home !== v.home);
    this.vehicles.delete(v.id);
    this.broadcast({ t: 'car_gone', id: v.id });
    this.onDirty();
  }

  // Is there water within a few blocks of (x, y, z), at that height or a little lower?
  waterNear(x, y, z, r = 7) {
    for (let dx = -r; dx <= r; dx++)
      for (let dz = -r; dz <= r; dz++)
        for (let dy = 0; dy >= -2; dy--) if (isWaterBlock(this.get(x + dx, y + dy, z + dz))) return true;
    return false;
  }

  // Others online under the same name as `client` (the first one, or all of them).
  sameName(client, all = false) {
    const key = nameKey(client.name), found = [];
    for (const c of this.clients.values()) {
      if (c === client || !c.joined || nameKey(c.name) !== key) continue;
      if (!all) return c;
      found.push(c);
    }
    return all ? found : null;
  }

  // Where someone is, so they come back there next time they play. The last thing in a spot is
  // when that page was last played on (a key, the mouse, moving). A page left open on another
  // computer (since v1.20) never puts back an older spot over where they played since: before,
  // leaving the new computer while the old one was still open didn't keep the new spot at all,
  // and the old page's spot came back. Returns whether the spot was kept.
  rememberSpot(client) {
    const [x, y, z] = client.pos, r = v => Math.round(v * 100) / 100;
    if (![x, y, z].every(Number.isFinite) || !inBounds(Math.floor(x), Math.max(0, Math.floor(y)), Math.floor(z))) return false;
    const key = nameKey(client.name), when = client.activeAt ?? Date.now();
    if (this.spots[key]?.[4] > when) return false; // (played somewhere else since)
    this.spots[key] = [r(x), r(y), r(z), r(client.rot?.[0] || 0), when];
    return true;
  }

  expireClaims() {
    const limit = Date.now() - CLAIM_EXPIRE_DAYS * DAY_MS;
    for (const [k, p] of Object.entries(this.spots)) if (p[4] < limit) delete this.spots[k];
    for (const home of [...this.homes.values()]) {
      if (!home.key || (this.names[home.key] || 0) > limit) continue;
      const v = [...this.vehicles.values()].find(o => o.home === home.id);
      if (v) this.giveBack(v);
      else this.homes.delete(home.id);
    }
    const before = this.claims.length;
    this.claims = this.claims.filter(c => c.permanent || c.isle || (this.names[c.key] || c.createdAt) > limit);
    if (this.claims.length !== before) {
      this.broadcast({ t: 'claims', claims: this.claims });
      this.onDirty();
    }
  }

  // ---------- Clock ----------

  tick(dt) {
    const now = Date.now();
    const before = this.time;
    this.time = (this.time + dt) % DAY_LENGTH;
    if (this.time < before) this.newDay();
    this.updateWeather(dt);
    this.updateHoliday(before);
    const t = this.timers;
    for (const k in t) t[k] -= dt;

    if (t.sync <= 0) {
      t.sync = 10;
      this.broadcast({ t: 'time', time: this.time, day: this.day });
    }
    if (t.names <= 0) {
      t.names = 60;
      for (const c of this.clients.values()) {
        if (!c.joined) continue;
        this.seen(c.name);
        if (c.moved) this.rememberSpot(c); // (in case the server stops before they leave)
      }
    }
    if (!(t.mend > 0)) {
      t.mend = MEND_EVERY;
      this.mend();
    }
    this.strays.update(dt);
    if (t.holes <= 0) {
      t.holes = 5;
      if (this.holes.size) this.healHoles();
    }
    if (t.expire <= 0) {
      t.expire = 600;
      this.expireClaims();
    }
    if (!(t.idle > 0)) {
      t.idle = 2;
      this.updateIdle();
    }
    if (!(t.guards > 0)) {
      t.guards = 2; // (land claimed, moved or given up: the bodyguards (and families) go with it)
      this.updateGuards();
      this.updateFamilies();
    }
    if (!(t.quests > 0)) {
      t.quests = 1;
      this.quests.update();
    }
    // A fish bites (or, too slow, swims off).
    for (const c of this.clients.values()) {
      const f = c.fish;
      if (!f) continue;
      if (!f.bitten && now >= f.bite) {
        f.bitten = now;
        c.send({ t: 'fish_bite' });
      } else if (f.bitten && now > f.bitten + FISH_BITE + 1500) {
        c.fish = null;
        c.send({ t: 'fish_gone', why: 'away' });
      }
    }

    // A town vehicle left with hardly any gas gets filled up by the town after a while (so the
    // town's cars don't all end up empty). People's own vehicles are up to them.
    if (!(t.refill > 0)) {
      t.refill = 30;
      for (const v of this.vehicles.values()) {
        if (v.key || v.driver || !usesFuel(v.kind) || v.fuel >= 0.3 || now - v.idleAt < TOWN_REFILL) continue;
        v.fuel = 1;
        this.broadcast({ t: 'car_fuel', id: v.id, fuel: 1 });
        this.onDirty();
      }
    }

    // Fires in town: only while somebody's driving a fire truck (a call comes in a little while
    // after they get in, and again a minute after each one's out). With nobody in a fire truck
    // for a while, a fire still burning goes out by itself.
    if (t.fire <= 0) {
      t.fire = 2;
      const crews = [...this.vehicles.values()].filter(v => v.kind === 'firetruck' && v.driver && this.clients.get(v.driver)?.joined);
      if (crews.length) {
        this.crewSince ??= now;
        this.noCrewSince = null;
      } else {
        this.crewSince = null;
        this.noCrewSince ??= now;
      }
      const n = this.fires.length;
      this.fires = this.fires.filter(f => f.until > now && !(this.noCrewSince && now - this.noCrewSince > FIRE_OUT * 1000));
      if (this.fires.length < n) {
        this.lastFire = now;
        this.sendFires();
      }
      if (crews.length && !this.fires.length && this.places?.firestation && now - this.crewSince > FIRE_CALL * 1000 && now - (this.lastFire || 0) > FIRE_GAP * 1000) {
        const f = this.startFire();
        // (The alarm rings for the fire crews.)
        if (f) for (const v of crews) this.clients.get(v.driver)?.send({ t: 'fire_alarm', x: f.x, z: f.z });
      }
    }

    if (t.homes <= 0) {
      t.homes = 30;
      const n = this.refillHomes();
      if (n) this.log(`${n} missing vehicle(s) on their way back`);
      this.planesHome(now);
    }

    // Burning vehicles lose health until they blow up.
    const burnTick = t.burn <= 0;
    if (burnTick) t.burn = 1;
    for (const v of [...this.vehicles.values()]) {
      if (v.hp >= FIRE_HP) continue;
      v.hp -= 3 * dt;
      if (v.hp <= 0) this.destroyVehicle(v);
      else if (burnTick) this.broadcast({ t: 'car_hp', id: v.id, hp: Math.round(v.hp) });
    }

    for (const r of this.respawns.filter(r => r.at <= now)) {
      const home = this.homes.get(r.home);
      const v = home && this.spawn(home);
      if (v || !home) this.respawns.splice(this.respawns.indexOf(r), 1);
      else r.at = now + 10000; // no room yet; try again soon
      if (v) {
        this.broadcast({ t: 'car', car: publicVehicle(v) });
        if (v.key) for (const c of this.clients.values()) {
          if (c.joined && nameKey(c.name) === v.key) c.send({ t: 'chat', system: true, text: `🔑 Your ${VEHICLES[v.kind].name} is back where you parked it.` });
        }
        this.onDirty();
      }
    }

    if (t.crops <= 0) {
      t.crops = 2;
      this.updateCrops();
    }
    this.updateFalling(dt);
    this.updateHover(dt);
    if (!(t.explore > 0)) {
      t.explore = 2;
      this.updateExplorers();
    }
    if (this.places?.stadium) this.updateBall(Math.min(dt, 0.1));
    if (!(t.ambulance > 0)) {
      t.ambulance = 1;
      this.updateAmbulances();
      this.fares.update();
      this.updateMaze();
      this.updateSecrets();
    }
    if (!(t.errands > 0)) {
      t.errands = 10;
      this.updateErrands();
    }
    if (!(t.rocket > 0)) {
      t.rocket = 0.5;
      this.updateRocket();
    }
    if (t.church <= 0) {
      t.church = 1;
      this.updateChurch(1);
    }
    if (t.hunger <= 0) {
      t.hunger = 5;
      // (Hunger alone is a "can wait" change: saved within a few minutes, along with anything
      // else, not on its own every few seconds. That kept a Pi's SD card busy all day.)
      if (this.updateHunger(5)) this.onDirty(true);
    }
    if (t.guardThings <= 0) {
      t.guardThings = 1;
      this.updateGuardThings();
    }
    for (const s of this.saplings.filter(s => s.at <= now)) {
      if (this.growSapling(s)) this.saplings.splice(this.saplings.indexOf(s), 1);
    }
    // New coins to replace the ones picked up, and the town's people going about their day.
    for (const at of this.coinTimers.filter(at => at <= now)) {
      this.coinTimers.splice(this.coinTimers.indexOf(at), 1);
      this.dropCoin();
    }
    if (this.clients.size) {
      this.playground.update(dt);
      this.cargo.carry();
      this.gas.update(dt);
      this.bus.update(dt);
      this.builders.update(dt);
      this.air.update(dt);
      this.city.update(dt);
      this.npcs.update(dt);
    }

    // Where everyone is. Players' and drivers' updates are passed on as soon as they come in
    // (every tick), so none get skipped or bunched up; the town's people go out 15 times a second.
    const slow = t.state <= 0;
    if (slow) t.state = Math.max(0, t.state + 1 / TICK_RATE);
    let joined = 0;
    for (const c of this.clients.values()) if (c.joined) joined++;
    const list = [], cars = [], secret = [];
    for (const c of this.clients.values()) {
      if (c.joined && c.fresh && joined > 1) list.push([c.id, ...c.pos, ...c.rot, c.pet, c.ball, c.flags, c.ts, c.drone || 0, c.size || 1]);
      c.fresh = false;
    }
    for (const v of this.vehicles.values()) {
      // Driven vehicles, plus parked ones that are rolling after being knocked.
      // (A car one of the town's people is driving: everyone sees it, even a player on their own.)
      if ((joined > 1 || ((v.npc || v.landing) && joined)) && (v.driver ? v.fresh : slow && (v.landing || now - (v.nudgedAt || 0) < 1500))) {
        const state = [v.id, v.x, v.y, v.z, v.h, v.speed, v.steer, v.siren, v.pitch, v.roll, v.rotor, v.driver ? v.flags : 0, v.driver ? v.ts : null];
        // (A tunnel borer down in the tunnels: only Tunnel Diggers hear where it is. Everyone
        // else just hears it's gone down out of sight.)
        if (v.y < -0.6 && VEHICLES[v.kind].borer) secret.push(state);
        else cars.push(state);
      }
      v.fresh = false;
    }
    const people = slow && joined && this.npcs.list.length;
    if (!list.length && !cars.length && !secret.length && !people) return;
    const msg = { t: 'states', list, cars };
    if (people) Object.assign(msg, { npcs: this.npcs.states(), ts: Math.round(performance.now()) });
    if (!secret.length) return this.broadcast(msg);
    const hidden = { ...msg, cars: [...cars, ...secret.map(([id]) => [id, 0, -40, 0, 0, 0, 0, 0, 0, 0, 0, 0, null])] }, known = { ...msg, cars: [...cars, ...secret] };
    for (const c of this.clients.values()) if (c.joined) c.send(this.perk(c, 'tunnel') ? known : hidden);
  }
}

// Opening or closing a door is allowed even on someone else's land.
function isDoorToggle(old, b) {
  return shapeOf(old) === 'door' && (old ^ b) === DOOR_OPEN << 8;
}

// How low a vehicle can go: the tunnel borer (and the Nighthawk, in its hangar), down to the bedrock; everything else, the ground.
const lowest = kind => (VEHICLES[kind]?.borer || VEHICLES[kind]?.stealth ? TUNNEL_BOTTOM : 0);

const publicPlayer = c => ({ id: c.id, name: c.name, look: c.look, pos: c.pos, rot: c.rot });
const publicVehicle = ({ id, kind, color, x, y, z, h, driver, passengers, hp, owner, loaded, fuel, dirt, siren, price, paid, aboard, az, cans, hover }) => ({ id, kind, color, x, y, z, h, driver, passengers, hp: Math.round(hp), owner: owner || '', loaded: !!loaded, fuel: round3(fuel), dirt: round3(dirt), siren: siren === 2 ? 2 : siren ? 1 : 0, price: price || 0, paid: paid || 0, aboard: aboard || 0, az: az || 0, cans: cans || 0, hover: hover ? 1 : 0 });
const round3 = n => Math.round(num(n) * 1000) / 1000;
// The world's blocks (as flatBlocks gives them) without the secret tunnels deep underground.
function aboveGround(flat) {
  const out = [];
  for (let i = 0; i < flat.length; i += 4) if (flat[i + 1] >= -1 || SUBWAY.has(tunnelKey(flat[i], flat[i + 1], flat[i + 2]))) out.push(flat[i], flat[i + 1], flat[i + 2], flat[i + 3]); // (the subway's stations: for everyone)
  return out;
}
// A family's members, checked over: names and looks, a few of them.
function cleanFamily(list) {
  if (!Array.isArray(list)) return null;
  const out = list.filter(m => m && typeof m === 'object').slice(0, MAX_FAMILY).map(m => ({ name: cleanName(m.name), look: sanitizeLook(m.look) }));
  return out.length ? out : null;
}
// Saved club progress, checked over: only real clubs and tasks, and sensible counts.
function cleanClubs(saved) {
  const out = {};
  if (!saved || typeof saved !== 'object') return out;
  for (const def of CLUBS) {
    const c = saved[def.id];
    if (!c || typeof c !== 'object') continue;
    for (const t of def.tasks) if (Number.isFinite(c[t.id]) && c[t.id] > 0) (out[def.id] ??= {})[t.id] = Math.min(t.goal, Math.floor(c[t.id]));
  }
  return out;
}
