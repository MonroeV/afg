// BuildZone: game setup, input and the main loop.
import * as THREE from 'three';
import {
  BLOCKS, WORLD, ISLE_SIDE, offMap, inBounds, blockId, blockMeta, shapeOf, isReplaceable, makeBlock, doorFacingFromYaw, paintOf, withPaint,
  railMask, railBoxes, nearestRailEdge, canHoldItem, stack, itemOf, floorOf, turnLine, blockKey, faceIndex, hexToRgb,
  switchable, lightOff, toggleLight, setDoorOpen, isWaterBlock, facingTowards,
  PAINT_COLORS, PAINT_NAMES, DOOR_OPEN, DOOR_TOP, BED_FOOT, NOTE_NAMES, NOTE_FREQS, PICTURES, isSnowyAt, SNOW_LINE, SIGN, SIGN_LENGTH,
  GOLD_PAINT, GOLD_HEX, ELEVATOR, isCrop, isFlower, flowerFits, cropStage, cropWet, CROP_RIPE, WATER_DEPTH,
  SHOP_TOOLS,
} from './shared/blocks.js';
import { generateWorld } from './shared/worldgen.js';
import { randomLook, sanitizeLook, cleanName, LOOK_OPTIONS, premiumOf } from './shared/avatar.js';
import { WEEKDAYS, weekday, isTacoTuesday } from './shared/seasons.js';
import { FiestaBand } from './fiesta.js';
import { ChurchMeeting } from './churchui.js';
import { HopperWindow } from './tvgame.js';
import { PalAsk } from './palui.js';
import { LoopExpress } from './trainui.js';
import { FunRides } from './funrides.js';
import { ZooAnimals } from './zooanimals.js';
import { FarmAnimals } from './farmanimals.js';
import { KartUI } from './kartui.js';
import { RocketUI } from './rocketui.js';
import { StadiumUI } from './stadiumui.js';
import { GolfUI } from './golfui.js';
import { TempleView } from './templeview.js';
import { CinemaUI } from './cinemaui.js';
import { FireHose, steam } from './firehose.js';
import { AirportLights } from './airportlights.js';
import { ANIMALS } from './shared/zoo.js';
import { FARM_ANIMALS } from './shared/farm.js';
import { GATE_BLOCK } from './shared/funland.js';
import { gameTime, STOP_BLOCK, subwayCells } from './shared/train.js';
import { DRAWBRIDGE, LEVER } from './shared/drawbridge.js';
import { meetingAt, meetingOn, isSunday, MEETING_COINS, GIFT_COINS } from './shared/church.js';
import { generateTextures } from './textures.js';
import { World, createBlockMaterials, blockMaterial, RAILING, WIND, rayBox } from './world.js';
import { Player, EYE_HEIGHT, CROUCH_DROP } from './player.js';
import { Network } from './network.js';
import { Avatar, Avatars, FLAG } from './avatars.js';
import { Cars, SEAT_SCALE, planeFlight, inHangar } from './cars.js';
import { MAX_HP, FIRE_HP, SMOKE_HP, PERSON_MASS, seatCount, toWorld } from './shared/vehicles.js';
import { landKind, normalizeRect, claimSizeOk, rectsOverlap, canBuild, claimAt, nameKey, CLAIM_MAX, landMax, isleMax, growRect, possessive } from './shared/claims.js';
import { Structures } from './structures.js';
import { TVs, CHANNELS, LIVE_ASPECT } from './tv.js';
import { Reflections, Glow } from './lighting.js';
import { LightPools } from './lightpools.js';
import { Minimap } from './minimap.js';
import { AirlineUI } from './airlineui.js';
import { LandView, describeSize } from './landview.js';
import { Ball, PetBrain } from './pets.js';
import { PetNav } from './petmove.js';
import { DayNight } from './daynight.js';
import { Editor } from './editor.js';
import { CharacterClient, Gallery, Thumbnails } from './gallery.js';
import { QuestHud, showTodo, pointTo } from './questui.js';
import { MysteryUI } from './mysteryui.js';
import { MAX_CHARACTERS } from './shared/characters.js';
import { Hud, renderControls, CUSTOM_PAINT } from './hud.js';
import {
  HAMMER, FIREWORKS, BALL, CLAIM, VACATION, BRUSH, SCRAPER, WRENCH, SKIS, GOGGLES, GOLDPAINT, SNEAKERS, WEBSHOOTER, TELEPORT, MAPWARP, FLIGHTCAPE, LIGHTNING, LADDER, WATER_BALLOON, SNOWBALL, SLED, BUBBLES, BALLOON, FILL, COPY, CAMERA, JETPACK, TRAIL, SHOWTIME, WATERING_CAN, TREATS,
  ALL_ITEMS, ICON_ITEMS, GEAR, DEFAULT_HOTBAR, FAMILIES, itemName, makeIcon, ViewModel,
} from './items.js';
import { MAX_MANY, sellPrice } from './shared/game.js';
import { Garage } from './garage.js';
import { BuilderUI } from './builderui.js';
import { Passengers } from './passengers.js';
import { AirRadar } from './radar.js';
import { SecretSpots } from './secretsui.js';
import { LibraryPanel } from './libraryui.js';
import { bookOnShelf } from './shared/library.js';
import { ERRAND_COINS } from './shared/outings.js';
import { CHUTE } from './shared/farcountry.js';
import { NPC_ACT, NPC_POSE } from './shared/npcs.js';
import { ShowerRain, WeatherMast } from './tacos.js';
import { WeatherPicker } from './weatherui.js';
import { SHOWERS } from './shared/weather.js';
import { SeasonLook } from './seasonlook.js';
import { Shop } from './shop.js';
import { PetMenu } from './petmenu.js';
import { ChallengeCards } from './challengeui.js';
import { GameUI } from './gameui.js';
import { ChinookUI } from './chinookui.js';
import { fitsHold } from './shared/cargo.js';
import { GuardCatch, GuardVoices } from './guardcatch.js';
import { GuardAsk } from './guardui.js';
import { TRICKS, trickIndex, PET_HATS, hatItem } from './shared/tricks.js';
import { Particles, Fireworks, Sounds, Effects } from './effects.js';
import { Ground } from './ground.js';
import { SkiLifts, along } from './lifts.js';
import { SignTexts } from './signs.js';
import { Contraptions } from './contraptions.js';
import { TouchControls, IS_TOUCH } from './touch.js';
import { Toddler } from './toddler.js';
import { BLUEPRINTS, designSize, designAxes } from './shared/toys.js';
import { RVHome, RV_FLOOR } from './rvhome.js';
import { Elevators } from './elevator.js';
import { liftDoors } from './shared/elevator.js';
import { SecretAgency } from './spy.js';
import { Weather } from './weather.js';
import { GasPumps } from './gaspumps.js';
import { usesFuel, fillPrice, GAS_CAN_PRICE, PUMP_REACH } from './shared/fuel.js';
import { TURBO, MAGNET } from './shared/clubs.js';
import { isTunnelY, earthAt, setSubway } from './shared/underground.js';
import { hangarCells } from './shared/secretbase.js';
import { BadgeBook } from './badges.js';
import { Voices } from './voices.js';
import { voiceOf, CHURCH_CAST } from './shared/voicecast.js';
import { detectPower, lowerOf, AutoLevel, LEVELS, LEVEL_NAMES } from './power.js';
import { HOLIDAYS } from './shared/holidays.js';
import { Lunchbox } from './lunchbox.js';
import { FarCull, FAR_LAYER } from './farcull.js';
import { FOODS, HUNGER_FULL, FREE_TACOS, ISLE_BOOST, hungerSpeed } from './shared/food.js';

const $ = id => document.getElementById(id);
const REACH = 7;
const DEFAULT_FOV = 80;
const fov = () => settings.fov; // (how wide you see: a setting, since a narrow or wide view makes some people feel sick)
const FIREWORK_COLORS = ['#ff4d4d', '#ffd84a', '#4dd2ff', '#7dff6a', '#ff7af0', '#ffffff', '#ff9a3c', '#b388ff'];
const DOOR = 21;
const DIRT = 2;
const BED = 64;

// ---------- Saved settings ----------

const settings = { name: '', look: null, sensitivity: 1, volume: 0.4, nightLight: 0.5, quality: 'high', voices: 'auto', fps: 60, paint: 1, customColor: '#ff9ec7', hotbar: DEFAULT_HOTBAR.slice() };
let savedSettings = {};
try {
  savedSettings = JSON.parse(localStorage.getItem('buildzone') || '{}') || {};
} catch { /* storage unavailable */ }
Object.assign(settings, savedSettings);
delete settings.canFly; // (flying isn't remembered: the magic words only last while you're connected)
// Graphics (since v0.78): on Auto (the default) the game picks the level itself. It starts at
// what this computer looks able for (see power.js; phones and slow computers start lower), or
// lower if it had to turn things down here before, then keeps an eye on how smoothly it's really
// running (watchSpeed). Picking a level in the menu yourself turns Auto off.
if (settings.qualityMode !== 'manual') settings.qualityMode = 'auto';
if (!LEVELS.includes(settings.quality)) settings.quality = 'high';
const power = detectPower(IS_TOUCH);
if (settings.qualityMode === 'auto') settings.quality = lowerOf(settings.quality, power.level);
if (!Array.isArray(settings.hotbar) || settings.hotbar.length !== 9) settings.hotbar = DEFAULT_HOTBAR.slice();
// Gear (sneakers, jetpack, rainbow trail, skis) used to be held, and Gold Car Paint was a tool: now
// gear is worn (🎒 Gear, in the Fun tab) and gold is a Paint Brush color. Slots that had them
// get the brush, or whatever a new player has there.
settings.gearMoved = Array.isArray(settings.gearMoved) ? settings.gearMoved : [];
settings.hotbar = settings.hotbar.map((i, n) => {
  if (ALL_ITEMS.includes(i)) return i;
  if (i === GOLDPAINT) {
    settings.paint = GOLD_PAINT;
    return settings.hotbar.includes(BRUSH) ? DEFAULT_HOTBAR[n] : BRUSH;
  }
  if (GEAR.includes(i) && !settings.gearMoved.includes(i)) settings.gearMoved.push(i);
  return DEFAULT_HOTBAR[n] === HAMMER ? BRUSH : DEFAULT_HOTBAR[n];
});
// The hammer always lives in slot 1.
if (settings.hotbar[0] !== HAMMER) {
  const at = settings.hotbar.indexOf(HAMMER);
  if (at > 0) settings.hotbar[at] = settings.hotbar[0];
  settings.hotbar[0] = HAMMER;
}
if (!PAINT_COLORS[settings.paint] && settings.paint !== CUSTOM_PAINT && settings.paint !== GOLD_PAINT) settings.paint = 1;
// Which style of each family you used last, and the gear you have on.
settings.styles = Object.fromEntries(FAMILIES.filter(f => f.items.includes(settings.styles?.[f.id])).map(f => [f.id, settings.styles[f.id]]));
settings.gear = Object.fromEntries(GEAR.filter(g => settings.gear?.[g] === true).map(g => [g, true]));
if (!/^#[0-9a-f]{6}$/i.test(settings.customColor)) settings.customColor = '#ff9ec7';
if (![0, 30, 60].includes(settings.fps)) settings.fps = 60;
if (!(settings.nightLight >= 0 && settings.nightLight <= 1)) settings.nightLight = 0.5;
if (!(settings.fov >= 55 && settings.fov <= 110)) settings.fov = DEFAULT_FOV;
settings.recent = Array.isArray(settings.recent) ? settings.recent.filter(i => ALL_ITEMS.includes(i)).slice(0, 12) : [];
// The brush's color: a palette color, or your own.
const paintHex = () => (settings.paint === CUSTOM_PAINT ? settings.customColor : settings.paint === GOLD_PAINT ? GOLD_HEX : PAINT_COLORS[settings.paint]);
const paintName = () => (settings.paint === CUSTOM_PAINT ? 'your color' : settings.paint === GOLD_PAINT ? 'gold' : PAINT_NAMES[settings.paint]);
settings.look = settings.look ? sanitizeLook(settings.look) : randomLook();
function saveSettings() {
  try {
    localStorage.setItem('buildzone', JSON.stringify(settings));
  } catch { /* storage unavailable */ }
}

// ---------- Renderer, scene and sky ----------

const canvas = $('game');
// (The browser picks the graphics chip: on laptops that's usually the cooler, battery-friendly one.)
// (No smoothing of edges on Lowest: that's a lot of extra work for a slow computer.)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.quality !== 'lowest' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false; // shadows are redrawn every few frames (see frame())
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.8;
renderer.autoClear = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(fov(), window.innerWidth / window.innerHeight, 0.05, 1000);
camera.rotation.order = 'YXZ';
const sky = new DayNight(renderer, scene);
sky.nightLight = settings.nightLight;
const reflections = new Reflections(renderer, scene);
const farCull = new FarCull(scene); // (things far beyond the haze aren't drawn: farcull.js)
const glow = new Glow(renderer, scene, camera);

let weather; // the rain (made once the world is)
let seasonLook = null, worldDay = 0; // the seasons (the server counts the days)

// Graphics settings. Live reflections and glow look great but need a good graphics card.
// shadowEvery: shadows are redrawn every this many frames (they barely change between two).
// view: how far you can see (the haze comes in to there); live: how many times a second the BZ
// Live camera's picture on the TVs is drawn (it's the whole town drawn a second time).
// windows: the same for the airliner's cabin windows, and aloft: how far you can see out of them.
// Lowest is for slow computers (since v0.78). props, things, people (since v0.83): how far off
// small things (lamps, furniture, flowers), vehicles and people are drawn, on the lower settings:
// they're most of what there is to draw.
const QUALITY = {
  high: { pixelRatio: 1.5, shadowMap: 2048, shadowSoftness: 3, shadowEvery: 2, lamps: 8, bloom: true, reflections: 128, reflectEvery: 2, live: 12, windows: 30, aloft: 400 },
  medium: { pixelRatio: 1, shadowMap: 1024, shadowSoftness: 2, shadowEvery: 3, lamps: 6, bloom: true, reflections: 64, reflectEvery: 4, live: 8, windows: 30, aloft: 400 },
  low: { pixelRatio: 0.75, shadowMap: 0, shadowSoftness: 1, shadowEvery: 4, lamps: 3, bloom: false, reflections: 0, view: 140, live: 6, windows: 20, aloft: 330, props: 70, things: 90, people: 90 },
  lowest: { pixelRatio: 0.6, shadowMap: 0, shadowSoftness: 1, shadowEvery: 4, lamps: 2, bloom: false, reflections: 0, view: 90, live: 3, windows: 12, aloft: 280, props: 40, things: 55, people: 55 },
};
const quality = () => QUALITY[settings.quality] || QUALITY.high;
function applyQuality() {
  const q = quality();
  const pixelRatio = Math.min(window.devicePixelRatio, q.pixelRatio);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  glow.enabled = sky.glowOn = q.bloom;
  glow.setSize(window.innerWidth, window.innerHeight, pixelRatio);
  reflections.configure(q.reflections, q.reflectEvery);
  sky.liveReflections = reflections.live;
  sky.sun.shadow.radius = q.shadowSoftness;
  sky.sun.castShadow = q.shadowMap > 0;
  if (q.shadowMap && sky.sun.shadow.mapSize.x !== q.shadowMap) {
    sky.sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    sky.sun.shadow.map?.dispose();
    sky.sun.shadow.map = null;
  }
  if (sky.lampLights.length !== q.lamps) sky.setLampLightCount(q.lamps);
  weather?.setQuality(RAINDROPS[settings.quality] || RAINDROPS.high);
  if (seasonLook) seasonLook.lite = settings.quality === 'lowest'; // (no wildflowers or blowing leaves)
  showQuality();
}
// How many raindrops there are at most, for each graphics setting.
const RAINDROPS = { high: 1400, medium: 1000, low: 500, lowest: 250 };

// The Graphics setting in the menu: Auto shows the level it's on.
function showQuality() {
  const sel = document.getElementById('quality');
  if (!sel) return;
  const auto = sel.querySelector('option[value="auto"]');
  if (auto) auto.textContent = `Auto (${LEVEL_NAMES[settings.quality] || 'High'})`;
  sel.value = settings.qualityMode === 'auto' ? 'auto' : settings.quality;
}

// Auto: while you're really playing (not in a menu, the tab showing), after a little warm-up, the
// game counts the frames it manages every 5 seconds, and turns the graphics down a step (and
// remembers that for next time) when it's struggling:
// - really struggling (most frames slower than 15 a second): after those 5 seconds;
// - too slow (fewer than 24 a second, counting any freezes): after two of them in a row.
// (Since v0.89: it was a 15 second warm-up, then twice 15 seconds too slow, at least 45 seconds
// of a struggling game before anything changed.) "Most frames" is so that one long pause (a big
// build appearing, say) doesn't count as a slow computer: the frames round it were fine. And
// since v1.57 it turns them back up, a step at a time, after a minute of running smoothly with time
// to spare (AutoLevel in power.js). If that turns out to be too much, it's back down again, and it
// doesn't try that level again for a day.
const speed = { last: 0, warm: 0, frames: 0, ms: 0, work: 0, playing: false, gaps: new Float32Array(1024) };
document.addEventListener('visibilitychange', () => (speed.playing = false));
const SPEED_WARMUP = 8000, SPEED_WINDOW = 5000, SETTLE = 5000; // (ms)
const autoLevel = new AutoLevel();
function watchSpeed(now) {
  const gap = now - speed.last;
  speed.last = now;
  const playing = inGame && settings.qualityMode === 'auto' && frameRateNow() >= 30 && !document.hidden;
  // (Going slowly on purpose doesn't count: in a menu, or when nobody's touched anything for a minute.
  // Before v1.57 that last one did, so a computer left alone went all the way down to Lowest.)
  // (Only time spent really playing counts: not the first frame back from a menu or another tab.
  // A slow frame, even a few seconds long, does count: that's what it's watching for.)
  const was = speed.playing;
  speed.playing = playing;
  if (!playing || !was || gap > 10000) {
    speed.warm = speed.frames = speed.ms = speed.work = 0;
    if (!playing) autoLevel.slow = 0;
    return;
  }
  speed.warm += gap;
  if (speed.warm < SPEED_WARMUP) return void (speed.work = 0);
  if (speed.frames < speed.gaps.length) speed.gaps[speed.frames] = gap;
  speed.frames++;
  speed.ms += gap;
  if (speed.ms < SPEED_WINDOW) return;
  const at30 = settings.fps === 30;
  const rate = (speed.frames * 1000) / speed.ms;
  const typical = speed.gaps.subarray(0, Math.min(speed.frames, speed.gaps.length)).sort()[Math.floor(Math.min(speed.frames, speed.gaps.length) / 2)];
  const busy = speed.work / speed.frames / (1000 / (at30 ? 30 : 60)); // (how much of each frame's time it's working)
  speed.frames = speed.ms = speed.work = 0;
  const before = settings.quality, to = autoLevel.next({ rate, typical, busy, at30, level: before, max: power.level, tooMuch: settings.tooMuch, now: Date.now() });
  if (!to) return;
  speed.warm = SPEED_WARMUP - SETTLE; // (a few seconds to settle before counting again)
  settings.quality = to.level;
  settings.tooMuch = to.tooMuch || null;
  saveSettings();
  applyQuality();
  hud.toast(`${lowerOf(before, to.level) === before ? '🚀 ➡️ ✨' : '🐢 ➡️ ⚡'} ${LEVEL_NAMES[to.level]}`);
}
applyQuality();

// Block highlight under the crosshair.
const highlight = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
  new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.65 }),
);
highlight.visible = false;
scene.add(highlight);

// Headlights for the car you're driving (always in the scene so shaders don't recompile).
const headlight = new THREE.SpotLight(0xfff2d0, 0, 50, 0.62, 0.85, 1.2); // a wide, soft-edged beam
scene.add(headlight, headlight.target);

const view = new ViewModel();
const tmpColor = new THREE.Color();
const particles = new Particles(scene);
const effects = new Effects(scene);
const fireworks = new Fireworks(scene, effects);
fireworks.viewer = camera.position;
const tvs = new TVs(scene);

// ---------- BZ Live ----------
// A live camera follows Skye Summers, the roving reporter, and TVs on BZ Live show its picture.
const REPORTER = -6;
const newsCam = new THREE.PerspectiveCamera(58, LIVE_ASPECT, 0.1, 300);
newsCam.layers.enable(FAR_LAYER); // (Skye is often far from you: her camera sees what's beyond your haze)
const liveTarget = new THREE.WebGLRenderTarget(320, 180, { type: THREE.HalfFloatType });
tvs.setLive(liveTarget.texture);
const news = { on: false, place: '', guest: 0, caption: '', captionT: 0, cut: true };
let liveTimer = 0;
const lightPools = new LightPools(); // (every lamp lights the area round it)
let minimap = null; // the map in the corner (M: the big map)
let secretSpots = null; // the ✨ secret spots (secretsui.js)
let library = null; // the library's books, and reading them (libraryui.js)
let libraryRect = null; // where the library is: pull a book off one of its shelves
const BOOKSHELF = 63;
const onLibraryShelf = hit => !!(libraryRect && hit && !hit.ground && blockId(hit.value) === BOOKSHELF && hit.block[0] >= libraryRect[0] && hit.block[0] <= libraryRect[2] && hit.block[2] >= libraryRect[1] && hit.block[2] <= libraryRect[3]);
let passengers = null; // passenger jobs: 🤒 and 🙋 waiting for a ride (passengers.js)
const mapLook = new THREE.Vector3();
const landView = new LandView(scene);
const sounds = new Sounds();
sounds.volume = settings.volume;
const voices = new Voices(sounds, settings); // (people talking out loud)

// ---------- Game state ----------

let world, player, materials, textures, icons, hud, cars, myBody, editor, gallery, structures, ball, shop, ground, lifts, signs, contraptions;
let elevators, agency; // elevators (riding them), and the Secret Agency (its base and gadgets)
const npcs = new Map(); // the town's people (run by the server): id -> Avatar
const coinMap = new Map(); // gold coins lying about: id -> { x, y, z, value, asked }
let holiday = null; // the holiday today (see shared/holidays.js), or null
const treatMap = new Map(); // its treats lying about: id -> { x, y, z, value, sprite, asked }
let wallet = { coins: 0, owned: [] };
let petMenu = null; // your pet's menu (tricks and hats): see petmenu.js
let cards = null; // Builder Bea's picture cards: see challengeui.js
let gameUI = null; // Coach Kai's games (tag, hide-and-seek): see gameui.js
let guardCatch = null, guardAsk = null; // bodyguards keeping you off their land, and someone asking yours to let them in
let carryingCan = false; // a gas can bought at a gas station, to carry to a vehicle that's out of gas
let gasStations = []; // where the gas stations are: [name, x, z]
let airportPlace = null; // (the airport: aircraft fill up at its pumps)
let landmarks = []; // where the town's places are: [name, x, z]
let shopOpen = false;
let book = null; // the badge book (clubs)
let perks = new Set(); // the clubs whose badges you have (their perks are yours)
let signOpen = null; // [x, y, z] of the sign being written on
let askOpen = null; // a yes/no question on screen: { yes, no }
let claims = [];
const net = new Network();
const avatars = new Avatars(scene);
let myId = null;
let online = false;
let inGame = false;
let showers = null, weatherMast = null; // it's raining tacos (or ice cream, or cats and dogs…)! (and the weather station's mast)
let weatherPicker = null; // Stormy's menu: what shall it rain?
let lunchbox = null; // your lunchbox 🍱 (L): food to eat
let funRides = null; // Fun Land's roller coaster and Ferris wheel
let builderUI = null; // (👷 builders for hire: see builderui.js)
let garage = null; // (🔑 My vehicles: see garage.js)
let mallPlace = null, cinemaUI = null, castlePlace = null; // (the mall: its escalators carry you up and down)
let hurt = 0, hurtNag = 0, hospitalPlace = null; // (ouch: a big fall or a crash 🤕; the hospital makes you better)
let zooAnimals = null, farmAnimals = null, kartUI = null, rocketUI = null, airlineUI = null, spaceGate = null, stadiumUI = null, golfUI = null, templeView = null; // the zoo's animals, the farm's, and the go-kart track's lights and lap times
let zooAim = null; // (the one under the crosshair)
let fireHose = null; // fires in town, and the fire trucks' hoses
let airportLights = null; // the airport's runway, taxiway and approach lights
let loopExpress = null; // the Loop Express (the train round the Outer Loop)
let palAsk = null; // a kid at Friendship Park asking to be your best friend
let flightLog = { air: 0, was: true }; // (for the Sky Pilots: how long we've been up, and were we on the ground)
let hopper = null, hopperTV = null; // playing Block Hopper on a TV (and which TV)
let hunger = HUNGER_FULL; // how full you are (out of 100: the server counts it down as you play)
let tacoTuesday = { day: -1, n: 0 }; // free tacos had (on which Tuesday)
let churchPlace = null, churchMeeting = null, churchHello = ''; // the church, its meetings, and the last meeting we said hello at
let fiestaBand = null, tacoToldDay = -1; // Mateo's band at Casa Fiesta; the last Taco Tuesday we said so
let autoJoin = false; // joining by itself (back after a lost connection, or an update)
let myCar = null; // the vehicle we're driving
let myRide = null; // the vehicle we're riding in as a passenger
const riding = () => myCar || myRide;
// Seat 0 is the driver's; passengers sit in seats 1 and 2 in the order they got in.
const mySeat = () => (myCar ? 0 : 1 + Math.max(0, myRide.passengers.indexOf(myId)));
let viewMode = 0; // 0 first person, 1 behind, 2 in front
let carView = 1;
const carCam = { yaw: 0, pitch: -0.15 };
let danceView = 0;

// The town behind the main menu: the server's own (since v1.24), coming while the textures are
// made. Without a server (or one that doesn't answer in time), one's made here instead, as it
// always used to be.
async function townPreview() {
  try {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
    const res = await fetch('./api/preview', { signal: stop.signal, cache: 'no-store' });
    const town = res.ok ? await res.json() : null;
    clearTimeout(timer);
    if (Array.isArray(town?.blocks) && Array.isArray(town.cars)) return town;
  } catch { /* no server here */ }
  const gen = generateWorld();
  return { blocks: gen.blocks.flat(), cars: gen.cars };
}

// The loading bar (while the page starts, and again while you join): what's happening just now,
// and how far along it is (0 to 1). Wait for it, and it's on the screen before the work starts.
// (Not for ever: a tab that's put away draws nothing.)
function loading(text, k) {
  $('loading-text').textContent = text;
  $('loading-fill').style.width = `${Math.round(k * 100)}%`;
  $('menu').classList.remove('hidden');
  $('loading').classList.remove('hidden');
  $('join-form').classList.add('hidden');
  return new Promise(done => {
    const t = setTimeout(done, 100);
    requestAnimationFrame(() => setTimeout(() => {
      clearTimeout(t);
      done();
    }, 0));
  });
}
function loadingDone() {
  $('loading').classList.add('hidden');
  $('join-form').classList.remove('hidden');
}

async function load() {
  const town = townPreview(); // (on its way while the textures are made)
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  textures = await generateTextures(anisotropy, p => void loading('🎨 Painting the blocks…', p * 0.5));
  await loading('🧱 Stacking the blocks…', 0.52);
  materials = createBlockMaterials(textures);
  for (const m of new Set(Object.values(materials).flat())) if (m.userData.shine) reflections.addShiny(m, m.userData.shine);
  // Lamp models' glowing parts get brighter at night (indoor ones stay on all day).
  sky.glowMaterials = Object.entries(BLOCKS).filter(([, d]) => d.shape === 'model').map(([id, d]) => ({ material: materials[id][1], always: !!d.light?.always }));
  view.materials = materials;
  icons = Object.fromEntries(ICON_ITEMS.map(i => [i, makeIcon(i, textures, paintHex())]));
  view.setPaint(paintHex());
  await loading('🔊 Loading the sounds…', 0.58);
  await Promise.race([Promise.all([sounds.loadInfo(), voices.on && voices.loadList()]), new Promise(r => setTimeout(r, 2500))]); // (they can come later, too)
  world = new World(scene, materials);
  structures = new Structures(world);
  minimap = new Minimap({ world, textures, small: $('minimap'), big: $('bigmap-canvas'), bigBox: $('bigmap') });
  // (Tap the map for the big map, tap again to close it.)
  $('minimap').addEventListener('pointerdown', e => {
    e.stopPropagation();
    if (hud.item === MAPWARP || (toddler.on && hud.owned.has(MAPWARP))) openWarp(); // (Map Warp: tap the map, then where to go)
    else minimap.toggle();
  });
  $('bigmap-rides').addEventListener('pointerdown', e => {
    e.stopPropagation();
    showRides(!settings.rides);
  });
  $('bigmap').addEventListener('pointerdown', e => {
    e.stopPropagation();
    if (!warpOpen) return minimap.toggle(false);
    const at = minimap.worldAt(e.clientX, e.clientY);
    closeWarp();
    if (at) warpTo(at[0], at[1]);
  });
  lifts = new SkiLifts(scene, world);
  contraptions = new Contraptions({ scene, world, structures, effects, sounds });
  // (A rocket: everyone sees it take off, and fireworks at the top. A wish: what you wished for.)
  contraptions.onLaunch = s => net.send({ t: 'fx', kind: 'rocket', x: s.x, y: s.y, z: s.z });
  contraptions.onApex = (x, y, z) => {
    const color = `#${new THREE.Color().setHSL(Math.random(), 1, 0.6).getHexString()}`, seed = Math.random();
    if (fireworks.launch(x, y - 26, z, color, seed)) sounds.launch(1);
    net.send({ t: 'fx', kind: 'firework', x, y: y - 26, z, color, seed });
  };
  contraptions.onSay = text => hud.toast(text);
  showers = new ShowerRain(scene, world, sounds);
  showers.onCatch = (kind, n, pet) => {
    if (pet) sounds.pet(pet); // (a cat or a dog, safe in your arms)
    hud.toast(pet ? `${pet === 'cat' ? '🐱' : '🐶'} 💕 × ${n}` : `${SHOWERS[kind].icon} × ${n}`);
    if (!pet) net.send({ t: 'snack' }); // (yum: a little bite)
  };
  signs = new SignTexts(scene, world);
  world.onChange = (x, y, z) => {
    structures.changed(x, y, z);
    signs.changed(x, y, z);
    minimap.changed(x, y, z);
  };
  world.onLoad = () => {
    structures.scan();
    minimap.rebuild();
    ground?.setWater(world.water); // (deep water: the sandy bottoms and banks)
  };
  world.onWater = (x, z, on) => ground?.setWaterCell(x, z, on);
  sky.extraLights = structureLights;
  player = new Player(world);
  player.hungerMul = hungerSpeed(hunger);
  player.bouncePower = trampolineBounce;
  player.onBoost = () => sounds.zoom();
  player.onHardLanding = () => ouch();
  // Into the water: splash!
  player.onSplash = k => {
    sounds.splash(0.35 + k * 0.65);
    for (let i = 0; i < 4 + Math.round(k * 8); i++) effects.splash(player.pos.x + (Math.random() - 0.5) * 1.2, 0.15, player.pos.z + (Math.random() - 0.5) * 1.2);
  };
  player.onLanded = () => {
    net.send({ t: 'flight', what: 'chute' });
    sounds.land();
    hud.toast('🪂 👍 Safe landing!');
  };
  cars = new Cars(scene, world, effects);
  cars.reflections = reflections;
  cars.canDig = (x, z) => canBuildAt(x, z); // (the tunnel borer: whose land is it?)
  cars.onBore = bored;
  player.extraBoxes = r => [...cars.boxes(myCar?.id, r), ...(loopExpress?.boxes(player.pos) || [])]; // (cars, and trains stopped at stations)
  player.onPushCar = pushCar;
  cars.people = () => [...avatars.list.values()].filter(a => !a.seat && !a.lying).map(a => ({ id: a.id, pos: a.pos }));
  ball = new Ball(scene);
  ball.onBounce = (p, k, axis) => {
    sounds.ballBounce(k * loudness(p.x, p.y, p.z, 30));
    if (axis === 'y' && k > 0.3) for (let i = 0; i < 2; i++) effects.smokePuff(p.x, p.y - 0.15, p.z, 0);
  };
  ground = new Ground(scene, textures);

  // Show the town behind the main menu.
  await loading('🗺️ Unrolling the map…', 0.64);
  const preview = await town;
  await loading('🏙️ Drawing the town…', 0.72);
  world.load(preview.blocks);
  await loading('🚗 Parking the cars…', 0.86);
  preview.cars.forEach((c, i) => cars.add({ ...c, id: -1 - i, driver: 0, color: c.color || FIREWORK_COLORS[i % FIREWORK_COLORS.length] }));

  await loading('🎒 Packing your backpack…', 0.94);
  hud = new Hud({
    icons, settings, sounds, onPaint: choosePaint, onGear: gearChanged,
    onChange: item => {
      showHeld(item);
      if (fillable(item)) lastBlock = item;
    },
  });
  passengers = new Passengers({ scene, minimap, hud, sounds, effects, shown: !!settings.rides });
  showRides(!!settings.rides, true); // (after the hud: it shows the jobs' toasts)
  secretSpots = new SecretSpots({ scene, hud, sounds, effects });
  library = new LibraryPanel({
    sounds,
    onOut: id => net.send({ t: 'book_out', id }),
    onBack: id => net.send({ t: 'book_back', id }),
    onClose: () => {
      lock();
      updateOverlays();
    },
  });
  // Your checked-out books, in the 🎒 Fun tab: tap one to read it.
  hud.onBook = id => {
    toggleInventory(false);
    keys.clear();
    unlock();
    library.read(id);
    updateOverlays();
  };
  book = new BadgeBook({
    sounds,
    onOpen: () => {
      keys.clear();
      unlock();
      updateOverlays();
    },
    onClose: () => {
      lock();
      updateOverlays();
    },
  });
  shop = new Shop({
    icons, sounds,
    onBuy: item => net.send({ t: 'buy', item }),
    onClose: () => {
      shopOpen = false;
      lock();
      updateOverlays();
    },
  });
  elevators = new Elevators(scene, world, sounds);
  weather = new Weather(scene, world, sounds, () => cars.boxes());
  seasonLook = new SeasonLook({ scene, textures, ground, effects, world, claimed: (x, z) => !!claimAt(claims, x, z) });
  seasonLook.lite = settings.quality === 'lowest';
  weather.setQuality(RAINDROPS[settings.quality] || RAINDROPS.high);
  agency = new SecretAgency({
    scene, world, sounds, effects, hud, net, headlight,
    others: () => [...avatars.list.values()],
    people: spyTargets,
    vehicles: () => [...cars.list.values()],
    me: () => settings.name,
    mePos: () => player.pos,
    nightK: () => 1 - sky.dayK,
    avoidWalls: (focus, want) => avoidWalls(focus, want),
  });
  guardCatch = makeGuardCatch();
  editor = new Editor();
  gallery = new Gallery(new CharacterClient(), sounds);
  myBody = new Avatar(scene, { id: 0, name: '', look: settings.look }, { tag: false });
  myBody.snap = true;
  myBody.root.visible = false;
  myBody.brain = new PetBrain();
  myBody.ball = ball;
  myBody.petNav = new PetNav(world);
  // Your pet doesn't go into the Secret Agency's base unless you've got clearance.
  myBody.petNav.forbid = (x, y, z) => (!!agency?.base && !agency.clear && agency.inside({ x: x + 0.5, y, z: z + 0.5 })) || !!agency?.keptOut(x + 0.5, z + 0.5);
  myBody.petBoxes = () => cars.boxes(); // pets bump into cars too
  // Other players' pets (out and about, not riding in something), for ours to play with, and
  // the clock their games go by (the world's time of day: everyone's game has the same).
  myBody.petFriends = () => {
    const out = [];
    for (const a of avatars.list.values()) if (a.pet && !a.seat && !a.petAboard) out.push({ id: a.id, pos: a.pet.pos, name: a.name, kind: a.pet.kind });
    return out;
  };
  myBody.playClock = () => sky.time;
  myBody.petId = () => myId || 0;
  const playToast = new Map(); // (who your pet last played with, so it's only said now and then)
  myBody.onPetEvent = (kind, what) => {
    const pet = myBody.pet;
    if (!pet) return;
    if (kind === 'dropped') {
      sounds.pet(pet.kind);
      effects.heartsAt(pet.pos.x, pet.pos.y + 0.6, pet.pos.z);
    } else if (kind === 'play') {
      // Playing with someone else's pet: a happy bark (or meow, or oink), and hearts between them.
      sounds.pet(pet.kind);
      effects.heartsAt((pet.pos.x + what.pos.x) / 2, pet.pos.y + 0.8, (pet.pos.z + what.pos.z) / 2);
      const now = performance.now();
      if (now - (playToast.get(what.id) || -1e9) > 120000) {
        playToast.set(what.id, now);
        hud.toast(`🐾 Your pet is playing with ${what.name ? `${what.name}'s` : 'another'} ${what.kind || 'pet'}!`);
      }
    } else if (kind === 'tag') {
      if (Math.random() < 0.5) sounds.pet(pet.kind); // ("Tag, you're it!")
    } else if (kind === 'whine') {
      sounds.pet(pet.kind);
    } else if (kind === 'respawn') {
      // It was stuck (or left far behind): it pops back in beside you, with a little sparkle.
      effects.sparkle(what.x, what.y + 0.4, what.z, 10);
      effects.sparkle(pet.pos.x, pet.pos.y + 0.4, pet.pos.z, 16);
      sounds.pet(pet.kind);
    } else if (kind === 'giveup') {
      // It couldn't get to the ball (or back to you): the ball pops back into your hand.
      if (ball.active) effects.sparkle(ball.pos.x, ball.pos.y, ball.pos.z, 14);
      ball.active = ball.carried = false;
      sounds.pet(pet.kind);
      hud.toast(what === 'ball'
        ? "🐾 Your pet can't find a way to the ball, so it's back in your hand."
        : "🐾 Your pet can't find a way up to you, so it's waiting below. (The ball is back in your hand.)");
    }
  };
  renderControls($('menu-controls'));
  renderControls($('pause-controls'));

  $('name').value = settings.name;
  $('sensitivity').value = settings.sensitivity;
  $('volume').value = settings.volume;
  $('night-light').value = settings.nightLight;
  $('fov').value = settings.fov;
  showQuality();
  $('fps').value = String(settings.fps);
  $('voices').value = settings.voices;
  loadingDone();
  if (!IS_TOUCH) $('name').focus();
  requestAnimationFrame(frame);
  // Coming back after a lost connection (or an update): straight back into the game.
  let soloAgain = false; // ("Play again" after being sent home from single player)
  try {
    const again = sessionStorage.getItem('buildzone-autojoin');
    autoJoin = again === '1';
    soloAgain = again === 'solo';
    sessionStorage.removeItem('buildzone-autojoin');
  } catch { /* storage unavailable */ }
  if (soloAgain) {
    $('play').disabled = true;
    sounds.ensure();
    playSolo();
    return;
  }
  // (Opening the game always starts at the menu, to pick or make a character: since v1.24 there's
  // no jumping straight back in, which put a brother or sister in as whoever played last.)
  if (autoJoin) $('join-form').requestSubmit();
}

// Going back to the menu on purpose: nothing more to tell the game when the page goes.
let noResume = false;

// ---------- Idle ----------
// Not doing anything for a long while (see updateIdle in game.js): a "Still there?" box with a
// countdown (any key, click or tap and you're still here), then you're sent back to the menu
// ("Play again" puts you right back).

const idle = { lastInput: performance.now(), sent: 0, warnTimer: null, kicked: false, box: false };
function noteInput() {
  idle.lastInput = performance.now();
  if (idle.box && !idle.kicked) {
    net.send({ t: 'awake' });
    hideIdle();
  }
}
for (const ev of ['keydown', 'mousedown', 'mousemove', 'wheel', 'touchstart', 'pointerdown']) window.addEventListener(ev, noteInput, { passive: true, capture: true });

function showIdle(kicked, seconds = 60) {
  idle.box = true;
  clearInterval(idle.warnTimer);
  $('idle-title').textContent = kicked ? 'See you soon!' : 'Still there?';
  $('idle-text').textContent = kicked ? 'You were away for a while, so we saved your game.' : '';
  $('idle-count').textContent = kicked ? '' : `⏰ ${seconds}`;
  $('idle-here').classList.toggle('hidden', kicked);
  $('idle-again').classList.toggle('hidden', !kicked);
  $('idle-menu').classList.toggle('hidden', !kicked);
  $('idle').classList.remove('hidden');
  sounds.tone?.(660, 880, 0.25, 0.08, 'sine');
  if (!kicked) {
    let left = seconds;
    idle.warnTimer = setInterval(() => {
      left = Math.max(0, left - 1);
      $('idle-count').textContent = `⏰ ${left}`;
    }, 1000);
  }
}
function hideIdle() {
  idle.box = false;
  clearInterval(idle.warnTimer);
  $('idle').classList.add('hidden');
}
net.on('idle_warn', ({ seconds }) => showIdle(false, seconds || 60));
net.on('idle_ok', () => !idle.kicked && hideIdle());
net.on('idle_kick', () => {
  // (The server's about to hang up: that's not a lost connection, so no reconnecting.)
  idle.kicked = true;
  net.leaving = true;
  keys.clear();
  unlock();
  showIdle(true);
});
$('idle-here').addEventListener('click', () => noteInput());
$('idle-again').addEventListener('click', () => {
  sounds.click();
  rejoin();
});
$('idle-menu').addEventListener('click', () => {
  sounds.click();
  location.reload();
});

// ---------- Joining ----------

// Before playing: if your character isn't saved in the Character Gallery (nothing there looks
// just like it), ask whether to save it, so you can pick it again later. (Saving under your name
// updates your old one, if there is one.)
const menuGallery = new CharacterClient();
// Pressing Play with a character that isn't in the Character Gallery: one click saves it. It goes
// over the gallery's character with your name if there is one; otherwise in a free spot; and if
// the gallery's full, over the character you're playing as (the one you last picked or saved,
// even if you've renamed it since). Only if there's none of those does the gallery open, to pick
// which one to replace.
async function offerToSaveCharacter() {
  let saved = [];
  try {
    saved = await menuGallery.list();
  } catch {
    return; // (no gallery to save to)
  }
  const look = JSON.stringify(sanitizeLook(settings.look)), name = cleanName(settings.name);
  const named = n => n && saved.find(c => nameKey(c.name) === nameKey(n));
  // Already saved: this look's in the gallery (or it's what was saved last time, and that's there).
  if (saved.some(c => JSON.stringify(sanitizeLook(c.look)) === look)) return;
  if (settings.savedAs?.look === look && named(settings.savedAs.name)) return;
  const full = saved.length >= MAX_CHARACTERS;
  const target = named(name) || (full ? named(settings.savedAs?.name) : null);
  const yes = await new Promise(done => ask(`💾 Save ${name}?`, target && nameKey(target.name) !== nameKey(name) ? `🔁 ${target.name}` : '',
    '💾 Save', 'Not now', () => done(true), () => done(false), { menu: true }));
  if (!yes) return;
  if (full && !target) return replaceInGallery();
  $('status').textContent = '💾…';
  const result = await menuGallery.save({ name, look: settings.look, replaceId: target && nameKey(target.name) !== nameKey(name) ? target.id : undefined });
  if (result.error === 'full') return replaceInGallery();
  if (result.error) {
    $('status').textContent = '💾 ✗';
    return;
  }
  settings.savedAs = { name, look };
  saveSettings();
  sounds.spawnCar?.();
  hud?.toast(`💾 ✓ ${name}`);
}

// The ⭐ button in the editor: into the gallery now, under your name (over your old one if
// there is one; if the gallery's full, over the one you're playing as). True if it worked.
async function saveToGallery(look) {
  const name = cleanName($('name').value.trim() || settings.name || 'Builder');
  let saved = [];
  try {
    saved = await menuGallery.list();
  } catch {
    return false;
  }
  const named = n => n && saved.find(c => nameKey(c.name) === nameKey(n));
  const target = named(name) || (saved.length >= MAX_CHARACTERS ? named(settings.savedAs?.name) : null);
  const result = await menuGallery.save({ name, look, replaceId: target && nameKey(target.name) !== nameKey(name) ? target.id : undefined });
  if (result?.error) return false;
  settings.name = name;
  settings.savedAs = { name, look: JSON.stringify(sanitizeLook(look)) };
  saveSettings();
  sounds.spawnCar?.();
  return true;
}

// The gallery's full and it's not clear which character to save over: pick one.
async function replaceInGallery() {
  galleryOpen = true;
  updateOverlays();
  await gallery.show({ name: settings.name, look: settings.look, onSaved: savedName => setIdentity(savedName, settings.look), replace: true });
  galleryOpen = false;
  updateOverlays();
}

$('join-form').addEventListener('submit', async e => {
  e.preventDefault();
  if ($('play').disabled) return;
  settings.name = $('name').value.trim() || 'Builder';
  saveSettings();
  $('play').disabled = true;
  if (!autoJoin) await offerToSaveCharacter();
  autoJoin = false;
  goFullscreen();
  sounds.ensure();
  await joinServer();
});

// ---------- Connecting (and losing the connection) ----------
// Can't reach the server, or lost it while playing: a box says so (with pictures, not much to
// read), with three choices: try again, play by yourself (your own world, saved on this
// device), or go back to the menu. While the connection's lost it keeps trying by itself, and
// carries on as soon as the server's back.

async function joinServer() {
  loading('📡 Calling the town…', 0.05);
  let welcome;
  try {
    welcome = await net.connect(settings.name, settings.look, { onOpen: () => void loading('🗺️ Getting the map…', 0.2) });
  } catch (err) {
    net.drop();
    loadingDone();
    return connectionTrouble(err?.message === 'full' ? 'full' : 'start');
  }
  online = true;
  await startGame(welcome);
}

// Play by yourself: the world that's saved in this browser.
async function playSolo() {
  net.drop();
  leaveWorld();
  await loading('📖 Opening your world…', 0.1);
  const welcome = await net.connectOffline(settings.name, settings.look);
  online = false;
  await startGame(welcome);
}

// Out of the game we were in (before starting another one without reloading the page).
function leaveWorld() {
  stopReconnecting();
  stopFlying();
  showers?.stop();
  if (!inGame) return;
  try {
    getOut();
    wakeUp(true);
  } catch { /* nothing to get out of */ }
  seated = null;
  for (const a of npcs.values()) a.dispose();
  npcs.clear();
  coinMap.clear();
  clearTreats();
  avatars.clear();
  $('banner').classList.add('hidden');
}

let conn = null; // the connection box, while it's up: { kind, retry }

function connectionTrouble(kind) {
  if (conn) return;
  conn = { kind };
  keys.clear();
  unlock();
  const lost = kind === 'lost';
  $('conn-icon').textContent = kind === 'full' ? '🚫' : '📡';
  $('conn-title').textContent = kind === 'full' ? 'The server is full' : lost ? 'Lost the connection' : "Can't reach the server";
  $('conn-text').textContent = lost ? 'Trying to reconnect…' : kind === 'full' ? 'Try again in a little while.' : 'Is it switched on?';
  $('conn-status').textContent = '';
  $('conn').classList.remove('hidden');
  updateOverlays();
  sounds.tone?.(330, 220, 0.35, 0.1, 'sine');
  // Lost while playing: keep trying, and carry on as soon as the server answers.
  if (lost) conn.retry = setInterval(async () => {
    if (conn?.kind === 'lost' && !conn.busy && (await net.reachable(2500))) rejoin();
  }, 4000);
}

function closeConnection() {
  if (!conn) return;
  clearInterval(conn.retry);
  conn = null;
  $('conn').classList.add('hidden');
  updateOverlays();
}

// Back into the online game: a fresh start of the page that joins straight away (the page
// comes from the server, so it's the newest one, too).
function rejoin() {
  try {
    sessionStorage.setItem('buildzone-autojoin', inGame && !online ? 'solo' : '1');
  } catch { /* storage unavailable */ }
  net.leave?.();
  location.reload();
}

$('conn-retry').addEventListener('click', async () => {
  if (!conn || conn.busy) return;
  sounds.click();
  if (conn.kind !== 'lost') {
    closeConnection();
    $('play').disabled = true;
    return joinServer();
  }
  conn.busy = true;
  $('conn-status').textContent = '🔄';
  const ok = await net.reachable();
  if (ok) return rejoin();
  if (!conn) return;
  conn.busy = false;
  $('conn-status').textContent = '❌ Not yet';
});
$('conn-solo').addEventListener('click', async () => {
  if (!conn) return;
  sounds.click();
  closeConnection();
  await playSolo();
});
$('conn-menu').addEventListener('click', async () => {
  if (!conn) return;
  sounds.click();
  const lost = conn.kind === 'lost';
  noResume = true;
  closeConnection();
  $('play').disabled = false;
  if (!lost) return;
  // (Starting the page again when we can: it's the tidiest way back. If the server's gone,
  // the page can't be loaded again, so just show the menu.)
  if (await net.reachable(2000)) {
    net.leave?.();
    location.reload();
    return;
  }
  backToMenuHere();
});

// The menu, without starting the page again.
function backToMenuHere() {
  net.drop();
  leaveWorld();
  inGame = false;
  unlock();
  $('hud').classList.add('hidden');
  $('pause').classList.add('hidden');
  $('menu').classList.remove('hidden');
  loadingDone();
  $('status').textContent = '';
  $('play').disabled = false;
  updateOverlays();
}

// Playing by yourself: the server's back? Go and play online (from the pause menu).
$('pause-online').addEventListener('click', async () => {
  sounds.click();
  $('pause-online').innerHTML = '<span>🔄</span>…';
  if (await net.reachable()) return rejoin();
  $('pause-online').innerHTML = '<span>📡</span>❌';
  setTimeout(() => ($('pause-online').innerHTML = '<span>📡</span>ONLINE'), 2500);
});

// Everything that comes with arriving in a world (from the server, or our own).
// resume: back after the connection cut out for a moment: carry on just where you are (only
// the blocks that changed meanwhile are redrawn, and nobody says welcome again).
// (Since v1.62 it stops for a moment between the big jobs, so the loading bar can say what it's
// doing. Messages from the server wait meanwhile: see hold in network.js. Not when resuming: that's
// done all at once, as it always was.)
async function startGame(welcome, resume = false) {
  try {
    await putUpWorld(welcome, resume);
  } finally {
    net.release();
    if (!resume) loadingDone();
  }
}

async function putUpWorld(welcome, resume) {
  if (!resume) stopFlying(); // (the magic words only last while you're connected)
  // The server has a newer version of the game than this page (it was updated while this
  // tab was open): load the new version (and go straight back in). Only once, so it can never
  // keep reloading.
  const pageBuild = document.querySelector('meta[name="build"]')?.content;
  if (online && welcome.build && pageBuild && pageBuild !== '%BUILD%' && welcome.build !== pageBuild) {
    let tried = null;
    try {
      tried = sessionStorage.getItem('buildzone-update');
      sessionStorage.setItem('buildzone-update', welcome.build);
    } catch { /* storage unavailable */ }
    if (tried !== welcome.build) {
      loading('🎁 New version! Getting it…', 0.5);
      rejoin();
      return;
    }
  }

  if (resume) {
    // (The server let go of us when the connection went: out of any car, out of bed, and the
    // town's people and coins come again with the rest.)
    try {
      getOut();
      wakeUp(true);
    } catch { /* nothing to get out of */ }
    coinMap.clear();
    clearTreats();
  }
  myId = welcome.id;
  setSubway(subwayCells(welcome.train), hangarCells(welcome.base)); // (the subway's stations, and the secret hangar: open underground for everyone)
  if (!resume) await loading('🏙️ Drawing the town…', 0.45);
  if (resume) world.sync(welcome.world);
  else world.load(welcome.world);
  if (!resume) await loading('🌱 Planting the grass…', 0.65);
  world.loadPaints(welcome.paints);
  world.setHoles(welcome.holes || []);
  world.setTunnels(welcome.tunnels || []); // (secret: only Tunnel Diggers get these)
  signs.load(welcome.signs || []);
  ground.set(welcome.holes || []);
  ground.setSubway();
  ground.setTunnels(world.tunnels);
  if (!resume) await loading('👋 Waking everybody up…', 0.72);
  onRope = null;
  if (job?.kind === 'detective') mystery.quit();
  if (job) endJob(); // (the server forgets it when we go)
  avatars.clear();
  for (const p of welcome.players) avatars.add(p);
  for (const a of npcs.values()) a.dispose(); // (always: anyone left over would just stand there, and couldn't be talked to)
  npcs.clear();
  for (const n of welcome.npcs || []) addNpc(n);
  Object.assign(news, { on: !!welcome.news, place: welcome.news?.place || '', guest: welcome.news?.guest || 0, caption: '', cut: true });
  for (const [id, x, y, z, value] of welcome.coins || []) coinMap.set(id, { x, y, z, value });
  setHoliday(welcome.holiday || null, true);
  for (const [id, x, y, z, value] of welcome.treats || []) addTreat(id, x, y, z, value);
  $('coins').classList.remove('hidden');
  $('hunger-chip').classList.remove('hidden');
  if (!resume) await loading('🚗 Parking the cars…', 0.8);
  cars.clear();
  for (const c of welcome.cars) cars.add(c);
  setClaims(welcome.claims || []);
  agency.setWorld({ base: welcome.base, files: welcome.files, landmarks: welcome.landmarks });
  gasStations = (welcome.landmarks || []).filter(([k]) => /^gas\d/.test(k));
  landmarks = welcome.landmarks || [];
  minimap.setPlaces(landmarks);
  passengers?.clear();
  passengers?.setFares(welcome.fares);
  gasPumps.set(welcome.homePumps);
  setAlong(0); // (they went home if we were cut off)
  secretSpots?.set(welcome.secrets);
  hud.books = welcome.books || [];
  worldDay = welcome.day || 0;
  churchPlace = welcome.church || null;
  loopExpress.setStations(welcome.train);
  funRides.setPlace(welcome.funland);
  zooAnimals.setPlace(welcome.zoo);
  farmAnimals.setPlace(welcome.farm);
  kartUI.setPlace(welcome.raceway, welcome.laps);
  rocketUI.setPlace(welcome.space, welcome.rocket);
  airlineUI.setPlace(welcome.intl, welcome.airport);
  minimap.planes = airlineUI.sky.marks;
  templeView.setPlace(welcome.temple);
  stadiumUI.setPlace(welcome.stadium, welcome.sball);
  golfUI.setPlace(welcome.golf, welcome.golfBoard);
  hospitalPlace = welcome.hospital || null;
  mallPlace = welcome.mall || null;
  libraryRect = Array.isArray(welcome.library) ? welcome.library : null;
  cinemaUI.setPlace(welcome.cinema);
  castlePlace = welcome.castle || null;
  spaceGate = welcome.space?.gate || null;
  fireHose.setFires(welcome.fires);
  airportLights.setPlace(welcome.airport);
  airportPlace = welcome.airport || null;
  cars.airport = airportPlace; // (where a stuck airplane goes: see Cars.forceFree)
  weather.set(welcome.rain || 0, welcome.snow);
  agency.setGuards(welcome.guards);
  if (guardCatch) guardCatch.cooldown = 1.5; // (not until the server knows where we are)
  weather.rain = weather.target; // (if it's raining when you arrive, it already is)
  sky.time = welcome.time;
  if (welcome.shower?.left > 0) showers.start(welcome.shower.kind, welcome.shower.left);
  else showers.stop();
  if (welcome.mast && !weatherMast) weatherMast = new WeatherMast(scene, welcome.mast);
  if (resume) {
    $('pause-online').classList.toggle('hidden', online);
    net.stillListening();
    return;
  }
  hud.addChat({ system: true, text: online
    ? `Welcome, ${settings.name}! ${welcome.players.length} other builder(s) online.`
    : 'Playing single player. Your world saves in this browser. Run "npm start" to play with friends!' });
  hud.addChat({ system: true, text: touch
    ? 'Tip: look at a car or the helicopter and tap ✋ to drive it. Tap 🎒 to see the Build Book!'
    : 'Tip: right-click a car or the helicopter to drive it. Press E to see the Build Book!' });

  await loading('✨ Switching on the lights…', 0.9);
  templeView.build();
  warmUpShaders();
  await loading('🎉 Ready!', 1);
  inGame = true;
  $('pause-online').classList.toggle('hidden', online);
  respawn(true, welcome.resume);
  $('menu').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('play').disabled = false;
  $('status').textContent = '';
  net.stillListening(); // (setting up the world took a while: we've not been listening)
  // Joining takes a few seconds, and a browser only hands over the mouse right after a click
  // or key, so this usually isn't allowed yet. Since v1.23 that's not the pause menu (little
  // kids hated it): the game's just there, with a pulsing 👆, and any click or key starts.
  starting = true;
  lock();
}

// Every shader the world needs is made now, while it's starting (since v0.86), not the first
// time each thing comes into view: on some laptops' graphics that froze the game for a moment,
// each time. (It's everything in the world, hidden or far away too.)
function warmUpShaders() {
  const t = performance.now();
  try {
    renderer.compile(scene, camera);
    renderer.compile(view.scene, view.camera);
  } catch { /* (drawing makes them anyway) */ }
  window.buildzone && (window.buildzone.warmUpMs = Math.round(performance.now() - t));
}

// Holes dug in the ground (and the grass growing back over them).
function setHoleHere(x, z, on) {
  world.setHole(x, z, on);
  ground.setHole(x, z, on);
  if (on) return;
  // Nothing gets stuck in the ground when it grows back: up they pop.
  unstick(x, -1, z);
}

// A spot under the ground filled back in: anything in it pops up out of it.
function unstick(x, y, z) {
  const up = y === -1 ? 0 : y + 1;
  const inside = p => p.y < y + 1 && p.y > y - 1.6 && Math.floor(p.x) === x && Math.floor(p.z) === z;
  if (inside(player.pos)) {
    player.pos.y = up;
    player.vel.y = Math.max(0, player.vel.y);
  }
  if (ball.active && inside(ball.pos)) ball.pos.y = up + 0.3;
  const m = myBody.pet?.mover;
  if (m && inside(m.pos)) m.place(m.pos.clone().setY(up));
}
net.on('hole', ({ x, z, on, grow }) => {
  setHoleHere(x, z, on);
  if (grow) {
    effects.sparkle(x + 0.5, 0.1, z + 0.5, 6);
    particles.burst(x, -0.6, z, blockMaterial(materials, GRASS_BLOCK), 5);
  }
});

// Secret tunnels (we only hear about them as Tunnel Diggers).
net.on('tunnel', ({ x, y, z, on }) => {
  if (world.setTunnel(x, y, z, on)) ground.tunnelChanged(x, y, z);
  if (!on) unstick(x, y, z);
});
// Someone else's tunnel borer, digging along.
net.on('tunnels', ({ cells }) => {
  for (const [x, y, z] of cells || []) if (world.setTunnel(x, y, z, true)) ground.tunnelChanged(x, y, z);
});
net.on('underground', ({ tunnels, blocks }) => {
  world.setTunnels(tunnels);
  for (let i = 0; i + 3 < blocks.length; i += 4) world.set(blocks[i], blocks[i + 1], blocks[i + 2], blocks[i + 3]);
  ground.setTunnels(world.tunnels);
});

const myToys = new Set(); // 🧸 my toy builds' blocks ('x,y,z'): see toddlerBuild
net.on('set', ({ x, y, z, b }) => {
  if (!b) myToys.delete(`${x},${y},${z}`);
  const old = world.get(x, y, z);
  if (world.set(x, y, z, b) && !b && old) particles.burst(x, y, z, blockMaterial(materials, old), 6);
});
net.on('paint', ({ x, y, z, floor, faces }) => world.setPaint(blockKey(x, y, z) + (floor ? '|f' : ''), faces));
net.on('states', ({ list, cars: carStates, npcs: npcStates, ts }) => {
  avatars.applyStates(list || [], myId);
  cars.applyStates(carStates || [], myCar?.id);
  // The town's people: where they are and what they're doing.
  for (const [id, x, y, z, yaw, action, pose, ride, cabin] of npcStates || []) {
    const a = npcs.get(id);
    if (!a || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue; // (nowhere: they stay where they were)
    a.ride = ride || 0; // (a passenger, in a vehicle: they sit in its seat, below)
    // (One of a family off for a parachute jump: walking down the Chinook, then falling, then 🪂.)
    // (Or climbing a rope: its place and how far to go under a helicopter, or its two ends.)
    a.rope = cabin?.length > 2 ? cabin : null;
    a.climbing = pose === NPC_POSE.climb;
    if (!cabin || cabin.length > 3) a.cabin = null;
    else if (a.cabin) [a.cabin.tx, a.cabin.tz] = cabin;
    else a.cabin = { x: cabin[0], z: cabin[1], tx: cabin[0], tz: cabin[1] };
    a.stepping = action === NPC_ACT.walk;
    a.flying = pose === NPC_POSE.fall;
    if (action === NPC_ACT.build && a.swing >= 1) a.swing = 0; // (👷 a block goes in)
    // Sitting on a chair or the couch (maybe with a book), lying in bed, reading at a bookshelf.
    const flags = (pose === NPC_POSE.lie ? FLAG.sleeping : pose === NPC_POSE.sit || pose === NPC_POSE.read ? FLAG.sitting : 0) | (action === NPC_ACT.pet ? FLAG.crouching : 0) | (pose === NPC_POSE.chute ? FLAG.parachute : 0) | (pose === NPC_POSE.build ? FLAG.jet : 0);
    a.setState(x, y, z, yaw, 0, Number.isFinite(ts) ? ts : null, flags);
    if (!Number.isFinite(ts)) a.applyFlags(flags);
    a.reading = pose === NPC_POSE.read || pose === NPC_POSE.readStanding;
    a.holding = pose === NPC_POSE.hold;
    if (action === NPC_ACT.upset || action === NPC_ACT.aim) a.setMood(action === NPC_ACT.aim ? 'aim' : 'upset');
    else if (a.mood && action !== NPC_ACT.build) a.setMood(null); // (build: throwing it)
    else if (a.mood) a.moodStuff.ball.visible = false;
    if (action === NPC_ACT.wave && a.wave <= 0) a.emote('wave');
    if (action === NPC_ACT.dance || action === NPC_ACT.cheer) a.dance = Math.max(a.dance, 0.6);
  }
});
net.on('news', ({ place, guest }) => Object.assign(news, { on: true, place, guest, caption: '', cut: true }));
net.on('zoo_hungry', () => hud.toast('🍱❓ ➡ 🛒'));
const playerNames = () => [settings.name, ...[...avatars.list.values()].map(a => a.name)]; // (nobody's name is recorded)
// Somebody in town's been hit with a snowball (or a water balloon), and they're not happy about it!
net.on('npc_upset', ({ id, color }) => {
  const a = npcs.get(id);
  if (!a) return;
  a.ballColor = color;
  const loud = loudness(a.pos.x, a.pos.y, a.pos.z, 26);
  if (loud > 0) for (let i = 0; i < 4; i++) sounds.noiseHit(170, 0.12, 0.9 * loud, 'lowpass', 0.3 + i * 0.29); // (stamp, stamp, stamp!)
});
net.on('npc_say', ({ id, text, voice, loud }) => {
  const a = npcs.get(id);
  if (!a) return;
  a.say(text);
  const far = a.pos.distanceTo(player.pos) * (loud ? 0.55 : 1); // (loud: shouting, so you hear it from farther off)
  if (voice && far < 24) guardVoices.play(voice); // (a bodyguard's line, out loud: guardlines.js)
  else if (far < 15) voices.say(id, text, far, { voice: a.voice, names: playerNames() });
  if (id === REPORTER) Object.assign(news, { on: true, caption: text, captionT: timer.getElapsed() });
  // (Skye, the reporter: only in your chat when you're close by. Since v0.81.)
  if (far < (id === REPORTER ? 10 : 16)) hud.addChat({ name: a.name, color: '#ffd54f', text });
});
// Somebody paid Stormy: it's raining tacos (or ice cream, or pizza…)!
net.on('shower', ({ kind, seconds }) => showers.start(kind, seconds)); // (and its song plays, if it has one)
// Talking to Stormy at the weather station: what shall it rain?
weatherPicker = new WeatherPicker({
  onPick: kind => net.send({ t: 'shower', kind }),
  onClose: () => {
    lock();
    updateOverlays();
  },
});
net.on('weather_open', ({ coins }) => {
  keys.clear();
  unlock();
  weatherPicker.show(coins);
  updateOverlays();
});
net.on('npc_pet', () => myBody.brain?.cheer()); // somebody petted our pet: it's so happy!
// Someone who lives in a tower riding its elevator: its doors slide open (ding!) and shut.
net.on('lift_doors', ({ x, z, y, open, ding }) => {
  if (![x, y, z].every(Number.isFinite)) return;
  for (const yy of [y, y + 1]) {
    const k = blockKey(x, yy, z);
    if (open) world.liftOpen.add(k);
    else world.liftOpen.delete(k);
    world.rerender(x, yy, z);
  }
  if (ding && Math.hypot(player.pos.x - x - 0.5, player.pos.z - z - 0.5) < 14 && Math.abs(player.pos.y - y) < 3) {
    sounds.tone(1318, 1318, 0.45, 0.1, 'sine');
    sounds.tone(1046, 1046, 0.7, 0.09, 'sine', 0.22);
  }
});
net.on('weather', ({ rain, snow }) => weather.set(rain, snow));
// Bodyguards: whose land they guard (and who may go in), and the town's people coming and going.
net.on('guards', ({ lands }) => {
  agency.setGuards(lands);
  myBody.petNav?.cache.clear();
});
net.on('fares', ({ list }) => passengers?.setFares(list));
net.on('secret_found', msg => secretSpots?.found(msg));
net.on('library_open', ({ books }) => {
  keys.clear();
  unlock();
  library.show(books);
  updateOverlays();
});
net.on('books', ({ books, got }) => {
  hud.books = books || [];
  library.setBooks(hud.books, got);
  if (got) hud.toast(`📖 ${hud.books.length}/3 · 🎒`);
});
net.on('fare_on', msg => passengers?.start(msg));
net.on('fare_gone', ({ id }) => passengers?.gone(id));
// 🤒 and 🙋 (people waiting for a ride) on the map and over their heads: only if you want them (N).
function showRides(on, quiet = false) {
  settings.rides = on;
  passengers?.show(on);
  $('bigmap-rides').classList.toggle('on', on);
  if (quiet) return;
  saveSettings();
  sounds.click();
  minimap.bigTimer = 0;
  hud.toast(on ? '🤒 🙋 🗺️ ✓' : '🤒 🙋 🗺️ ✕');
}
net.on('fare_need', ({ kind }) => hud.toast(kind === 'sick' ? '🤒 ➡️ 🚁 🚑 🚌' : '🙋 ➡️ 🚗'));
net.on('fare_done', msg => {
  passengers?.done(msg);
  if (myCar) effects.sparkle(myCar.pos.x, myCar.pos.y + 2, myCar.pos.z, 30);
});
net.on('npcs', ({ list }) => {
  const ids = new Set(list.map(n => n.id));
  for (const [id, a] of npcs) if (!ids.has(id)) {
    a.dispose();
    npcs.delete(id);
  }
  for (const n of list) if (!npcs.has(n.id)) addNpc(n);
});
// One of the town's people, standing where they are now (not in the middle of town till we hear).
function addNpc(n) {
  const a = new Avatar(scene, { id: n.id, name: n.name, look: n.look, pos: Array.isArray(n.pos) && n.pos.every(Number.isFinite) ? n.pos : undefined });
  a.voice = voiceOf(n.id, n.look);
  a.holdMic = n.id === REPORTER;
  npcs.set(n.id, a);
}
net.on('guests_open', ({ guests, skye, visit }) => !toddler.on && openGuestList(guests, skye, visit));
// A TOP SECRET file (and maybe Top Secret clearance).
net.on('secret_file', ({ again, found, need, clear, left = [] }) => {
  if (again) return hud.toast(clear ? '🗂️ You\'ve read this one, agent. Your clearance is good!' : `🗂️ You've already found this one (${found} of ${need}). ${need - found} to go!`);
  sounds.coin();
  effects.sparkle(player.pos.x, player.pos.y + 1, player.pos.z, 24);
  if (clear) {
    book.win({ club: 'agency', coins: 0 });
    sounds.party?.();
    effects.sparkle(player.pos.x, player.pos.y + 2, player.pos.z, 60);
    hud.addChat({ system: true, text: '🕶️ TOP SECRET CLEARANCE GRANTED! You\'re a Secret Agency agent now. The base is hidden out in the south-east, past the campground: the guards will let you in.' });
    hud.toast('🕶️ TOP SECRET CLEARANCE GRANTED! The secret base is out in the south-east. 🤫');
  } else {
    hud.toast(`🗂️ TOP SECRET file found! (${found} of ${need}) Still to find: ${left.join(', and ')}.`);
  }
});
net.on('shop_open', ({ store }) => openShop(store));
net.on('wallet', ({ coins, owned, vacation, found = [], land = 0, isleLand = 0, agent, can, clubs, badges, tricks, hunger: h, pantry, tacoDay, tacos }) => {
  setHunger(h);
  lunchbox.set({ pantry });
  if (Number.isInteger(tacoDay)) tacoTuesday = { day: tacoDay, n: tacos || 0 };
  shop.freeTacos = freeTacos();
  editor.owned = new Set(owned); // (premium hairdos you've bought: unlocked in the editor)
  // Just bought a new hairdo at the salon, a costume hat, or something to wear from round town?
  // On it goes!
  const put = {};
  if (wallet.loaded)
    for (const option of ['hair', 'hat', 'face', 'shirt', 'pants', 'extra'])
      for (const style of LOOK_OPTIONS[option]) {
        const p = premiumOf(option, style);
        if (p && owned.includes(p.item) && !wallet.owned.includes(p.item)) put[option] = style;
      }
  if (Object.keys(put).length) {
    settings.look = { ...settings.look, ...put };
    saveSettings();
    myBody.setLook(settings.look);
    net.send({ t: 'look', look: settings.look });
    sounds.magic();
    effects.sparkle(player.pos.x, player.pos.y + 2, player.pos.z, 30);
  }
  if (tricks) myTricks = { ...tricks };
  // Just bought a hat for your pet? It puts it straight on.
  const newHat = wallet.loaded && PET_HATS.find(h => owned.includes(hatItem(h)) && !wallet.owned.includes(hatItem(h)));
  if (newHat) petMenu.onHat(newHat);
  const more = coins > wallet.coins;
  // Club badges, and what they give you: a turbo in everything you drive, a coin magnet.
  perks = new Set(badges || []);
  cars.turbo = perks.has('speed') ? TURBO : 1;
  cars.bigAir = perks.has('skate'); // (the Skaters' big air)
  cars.jetEngine = perks.has('pilot'); // (the Sky Pilots' badge: faster airplanes)
  world.digger = perks.has('tunnel'); // (Tunnel Diggers can dig down into the earth)
  book.set({ clubs, badges, agent });
  if (!!can !== carryingCan) {
    carryingCan = !!can;
    showHeld();
  }
  if (agent) {
    if (agent.clear !== agency.agent.clear) myBody.petNav?.cache.clear(); // (your pet may go in now)
    agency.agent = agent;
  }
  wallet = { coins, owned, land, isleLand, loaded: true };
  hud.setOwned(owned, found);
  // (Gold paint is only for those who bought it.)
  if (settings.paint === GOLD_PAINT && !owned.includes(GOLDPAINT)) {
    settings.paint = 1;
    icons[BRUSH] = makeIcon(BRUSH, textures, paintHex());
    view.setPaint(paintHex());
    hud.refreshIcon(BRUSH);
  }
  // Gear that used to be in the hotbar: say where it is now (once).
  const moved = settings.gearMoved.filter(g => hud.hasGear(g));
  if (moved.length) {
    hud.toast(`🎒 Gear is worn now, not held! Put on your ${moved.map(itemName).join(' and ')} in the 🎉 Fun tab (press E).`);
  }
  if (settings.gearMoved.length) {
    settings.gearMoved = [];
    saveSettings();
  }
  shop.update(coins, owned, !!vacation, !!agent?.clear, land, isleLand);
  // A Vacation Flag that's been planted is used up: the Land Flag takes its place.
  if (!owned.includes(VACATION) && hud.settings.hotbar.includes(VACATION)) {
    hud.settings.hotbar = hud.settings.hotbar.map(i => (i === VACATION ? CLAIM : i));
    hud.buildHotbar();
    saveSettings();
  }
  const el = $('coins');
  el.textContent = `🪙 ${coins}`;
  if (more) {
    el.classList.add('bump');
    setTimeout(() => el.classList.remove('bump'), 180);
  }
});
net.on('city_order', ({ icon, who, wait }) => {
  if (wait) return hud.toast(`👷${icon} ⏳`);
  sounds.party();
  hud.toast(`👷⚡ ➡️ ${icon} (${who})`);
});
net.on('land_more', ({ max, isle }) => {
  sounds.claim();
  hud.toast(`${isle ? '🏝️' : '🏡'} ➡️ ${max} × ${max}! 🚩`);
});
net.on('coin_new', ({ id, x, y, z, value }) => coinMap.set(id, { x, y, z, value }));
// Hunger: the server counts it down as you play, and back up when you eat.
function setHunger(h) {
  if (!Number.isFinite(h)) return;
  const was = hunger;
  hunger = Math.max(0, Math.min(HUNGER_FULL, h));
  if (player) player.hungerMul = hungerSpeed(hunger); // (hungry: a bit slower, never less than 3/4 speed)
  const chip = $('hunger-chip');
  chip.querySelector('i').style.width = `${(hunger / HUNGER_FULL) * 100}%`;
  chip.classList.toggle('low', hunger < 35);
  chip.classList.toggle('hungry', hunger < 20);
  lunchbox.set({ hunger });
  // Getting hungry: a hint (once each time), with what to do.
  for (const at of [35, 15]) if (was >= at && hunger < at) hud.toast(`🍽️ ${at < 20 ? '😩' : '😋'} ➡ 🍱 (L)`);
}
net.on('hunger', ({ h }) => setHunger(h));
net.on('church_thanks', ({ coins }) => {
  sounds.magic();
  effects.heartsAt(player.pos.x, player.pos.y + 1.6, player.pos.z, 6);
  hud.toast(`⛪ 😊 Thanks for coming! +${coins} 🪙`);
});
// Somebody found one of Youth Night's gifts (maybe you!).
net.on('church_gift', ({ day, i, id, coins }) => {
  churchMeeting?.giftFound(day, i);
  if (id !== myId || !coins) return;
  sounds.magic();
  hud.toast(`🎁 +${coins} 🪙`);
});
net.on('food_got', ({ food, n }) => {
  sounds.pop();
  hud.toast(`${FOODS[food]?.icon || '🍽️'} ➡ 🍱 × ${n}`);
  $('hunger-chip').classList.add('bump');
  setTimeout(() => $('hunger-chip').classList.remove('bump'), 200);
});
net.on('ate', ({ food }) => {
  sounds.munch();
  const p = player.pos;
  effects.heartsAt(p.x, p.y + 1.6, p.z, 3);
  hud.toast(`${FOODS[food]?.icon || '🍽️'} 😋`);
  // From the Coconut Hut, on Paradise Island: a power for a minute.
  const boost = FOODS[food]?.boost;
  if (!boost) return;
  if (p.x < ISLE_SIDE) return hud.toast(`${FOODS[food].icon} ⚡ ➡️ 🏝️`);
  const until = performance.now() / 1000 + ISLE_BOOST;
  if (boost !== 'high') islePower.fast = until;
  if (boost !== 'fast') islePower.high = until;
  sounds.magic();
  hud.toast(`${FOODS[food].icon} ➡️ ${{ fast: '🏃💨', high: '🦘', both: '🏃💨🦘' }[boost]} ⏱️`);
});
const islePower = { fast: 0, high: 0 }; // (till when)
// The Loop Express: the trains on their two tracks (walk on and off at the stations).
loopExpress = new LoopExpress({ scene, sounds, hud: { toast: text => hud.toast(text) } });
funRides = new FunRides({ scene, sounds, hud: { toast: text => hud.toast(text) } });
zooAnimals = new ZooAnimals({ scene, effects, sounds });
farmAnimals = new FarmAnimals({ scene, effects, sounds });
// (The HUD is made later, when the game starts: they ask for it when they need it.)
const lateHud = { toast: (...a) => hud?.toast(...a) };
kartUI = new KartUI({ scene, sounds, hud: lateHud });
rocketUI = new RocketUI({ scene, sounds, effects, hud: lateHud });
templeView = new TempleView({ scene, materials: () => materials });
stadiumUI = new StadiumUI({ scene, sounds, effects, hud: lateHud, net });
net.on('sball', msg => stadiumUI.serverBall(msg));
net.on('goal', msg => stadiumUI.goal(msg));
golfUI = new GolfUI({ scene, sounds, effects, hud: lateHud, net });
cinemaUI = new CinemaUI({ scene, sounds });
net.on('golf_board', ({ board }) => golfUI.setBoard(board));
net.on('golf_round', msg => golfUI.round(msg));
net.on('rocket', msg => rocketUI.setState(msg));
// The airline to Paradise Island (airlineui.js, shared/airline.js).
airlineUI = new AirlineUI({
  scene, sounds, voices, effects, net, hud: lateHud, me: () => ({ name: settings.name, look: settings.look }),
  arrived: ([x, y, z, yaw]) => {
    player.pos.set(x, y, z);
    player.vel.set(0, 0, 0);
    player.yaw = yaw;
    player.pitch = 0;
  },
});
net.on('air_sky', msg => airlineUI.tookOff(msg));
net.on('air_trip', msg => airlineUI.trip(msg));
net.on('air_scan', () => airlineUI.scan());
net.on('air_flight', msg => {
  wakeUp(true);
  standUp(true);
  move = null;
  airlineUI.setFlight(msg);
});
net.on('air_fed', msg => airlineUI.ate(msg));
net.on('air_busy', () => hud.toast('✈️✈️✈️ ⏳'));
net.on('air_land', msg => airlineUI.land(msg));
// (Somewhere we couldn't have got to, over the sea: back to where we were.)
net.on('air_stay', ({ at }) => {
  if (airlineUI.riding || !player) return;
  player.pos.set(at[0], at[1], at[2]);
  player.vel.set(0, 0, 0);
});
net.on('rocket_busy', ({ phase, since }) => hud.toast(`🚀 ⏳ ${phase === 'boarding' ? '👩‍🚀👩‍🚀👩‍🚀👩‍🚀' : `${Math.max(1, Math.ceil(64 - since))}s`}`));
net.on('kart_board', ({ board }) => kartUI.setBoard(board));
net.on('kart_go', () => kartUI.go());
net.on('kart_cp', ({ i, of }) => kartUI.checkpoint(i, of));
net.on('kart_lap', msg => kartUI.lap(msg));
fireHose = new FireHose({ effects, sounds, net, hud: { toast: text => hud.toast(text) }, touch: IS_TOUCH });
airportLights = new AirportLights(scene);
net.on('fires', ({ list }) => fireHose.setFires(list));
net.on('fire_hp', ({ id, hp }) => fireHose.fireHp(id, hp));
net.on('fire_alarm', () => fireHose.alarm());
// A Loop Express ticket machine (the old ones): when the next trains come to the station by it.
function trainTimes([x, , z]) {
  const st = loopExpress.stationNear(x + 0.5, z + 0.5, 80);
  hud.toast(st ? `🚉 ${st.icon} ${st.name} · ${loopExpress.times(st, gameTime(worldDay, sky.time))}` : '🚉 ❓');
}

// Friendship Park: a kid asking to be your best friend.
palAsk = new PalAsk({
  onAnswer: (id, yes) => net.send({ t: 'pal', id, yes }),
  onClose: () => {
    lock();
    updateOverlays();
  },
});
net.on('pal_open', msg => {
  keys.clear();
  unlock();
  palAsk.show(msg);
  updateOverlays();
});

// Block Hopper, the video game on the TV's Game channel.
hopper = new HopperWindow({
  sounds,
  onClose: () => {
    lock();
    updateOverlays();
  },
  onChannel: () => {
    const name = hopperTV && tvs.nextChannel(hopperTV);
    if (name) hud.toast(`📺 ${name}`);
  },
});
function playHopper(tv) {
  hopperTV = tv;
  keys.clear();
  unlock();
  hopper.show();
  updateOverlays();
}
lunchbox = new Lunchbox({
  onEat: food => net.send({ t: 'eat', food }),
  onClose: () => {
    lock();
    updateOverlays();
  },
});
function openLunchbox() {
  keys.clear();
  unlock();
  lunchbox.show();
  updateOverlays();
}
$('hunger-chip').addEventListener('click', () => inGame && openLunchbox());
// Flying an airplane: a big note in the middle of the screen when it's fast enough down the
// runway to take off (push Space!), and when it's going too slow in the air and is about to stall
// and drop out of the sky (nose down to speed up!). (Each kind of airplane has its own speeds.)
const flightNote = document.createElement('div');
flightNote.id = 'flight-alert';
Object.assign(flightNote.style, { position: 'fixed', top: '30%', left: '50%', transform: 'translate(-50%, -50%)', padding: '8px 20px', borderRadius: '14px', font: 'bold 30px system-ui, sans-serif', color: '#fff', textShadow: '0 2px 4px rgba(0,0,0,0.5)', pointerEvents: 'none', zIndex: 6, display: 'none' });
document.body.appendChild(flightNote);
function flightAlert(car) {
  let text = '', kind = '';
  if (car) {
    const P = planeFlight(car.spec), v = car.vel.length(), up = car.pos.y - groundBelow(car.pos.x, car.pos.y, car.pos.z);
    // (How fast it's losing speed, smoothed: so it warns a couple of seconds before a stall, even
    // when it's slowing down fast, climbing steeply.)
    const now = performance.now() / 1000;
    if (car.alertT !== undefined && now > car.alertT) car.alertRate = (car.alertRate ?? 0) * 0.85 + ((v - car.alertV) / (now - car.alertT)) * 0.15;
    [car.alertV, car.alertT] = [v, now];
    const soon = v + Math.min(0, car.alertRate ?? 0) * 2.5 < P.stall;
    // (Or the nose is up too high for the way it's going: the wings stall, and it drops.)
    const path = v > 1 ? Math.asin(Math.max(-1, Math.min(1, car.vel.y / v))) : 0, mushing = car.pitch - path > 0.28 && car.vel.y < -2;
    if (!car.onGround) car.airborneAt = now;
    const landed = car.onGround && now - (car.airborneAt ?? -99) < 30; // (just touched down)
    if (landed && v > 3) [text, kind] = [touch?.enabled ? '🛑 Pull the joystick ⬇ to brake!' : '🛑 Hold S to brake!', 'brake'];
    else if (car.onGround && v > P.rotate && car.pitch < 0.05) [text, kind] = [touch?.enabled ? '🛫 Push ⬆!' : '🛫 Push SPACE!', 'go'];
    else if (!car.onGround && up > 2 && (v < P.stall * 1.25 || soon || mushing)) [text, kind] = [touch?.enabled ? '⚠️ Stalling! Nose down ⬇!' : '⚠️ Stalling! Nose down (Shift)!', 'stall'];
  }
  if (flightNote.textContent !== text) flightNote.textContent = text;
  flightNote.style.display = text ? 'block' : 'none';
  if (!text) return;
  flightNote.style.background = kind === 'go' ? 'rgba(46, 160, 67, 0.85)' : kind === 'brake' ? 'rgba(239, 108, 0, 0.9)' : 'rgba(211, 47, 47, 0.9)';
  flightNote.style.opacity = kind === 'stall' ? (Math.sin(performance.now() / 120) > -0.3 ? '1' : '0.35') : '1'; // (the stall warning blinks)
}

// Starving, with food in your lunchbox? A little note, now and then, saying how to eat it.
let lunchNudged = 0;
function lunchboxNudge() {
  const food = Object.values(lunchbox.pantry || {}).some(n => n > 0);
  if (!inGame || hunger > 0 || !food || lunchbox.open || performance.now() - lunchNudged < 45000) return;
  lunchNudged = performance.now();
  hud.toast(touch?.enabled ? '🍱 Tap the 🍱 bar (top left) to open your lunchbox and eat!' : '🍱 Press L to open your lunchbox and eat!');
  $('hunger-chip').classList.add('bump');
  setTimeout(() => $('hunger-chip').classList.remove('bump'), 300);
}
setInterval(lunchboxNudge, 1000);
net.on('coin_gone', ({ id }) => {
  const c = coinMap.get(id);
  if (c) effects.sparkle(c.x, c.y + 0.4, c.z, 16);
  coinMap.delete(id);
});
// Holidays (since v0.80): which one it is, its treats, and New Year's countdown.
net.on('holiday', ({ id }) => setHoliday(id || null, true));
net.on('treat_new', ({ id, x, y, z, value }) => addTreat(id, x, y, z, value));
net.on('treat_gone', ({ id }) => {
  const t = treatMap.get(id);
  if (!t) return;
  effects.sparkle(t.x, t.y + 0.6, t.z, 16);
  scene.remove(t.sprite);
  treatMap.delete(id);
});
net.on('treat_got', ({ value, n, big }) => {
  const h = HOLIDAYS[holiday];
  if (big) sounds.magic();
  else sounds.coin();
  hud.toast(`${h?.treat.icon || '🎁'}${big ? '✨' : ''} +${value} 🪙 (${n})`);
});
net.on('countdown', ({ n, icon }) => {
  hud.toast(n ? `${icon || '🎆'} ${n}…` : '🎆 HAPPY NEW YEAR! 🎉');
  if (!n) sounds.magic();
});
net.on('coin_got', ({ value }) => {
  if (value >= 5) sounds.magic();
  else sounds.coin();
  hud.toast(`${COIN_ICON[value] || '🥉'} +${value} 🪙`);
});
net.on('join', info => avatars.add(info));
net.on('leave', ({ id }) => avatars.remove(id));
net.on('chat', msg => hud.addChat(msg));
// (Single player: the browser wouldn't save the world. Said, rather than nothing at all.)
net.on('save_failed', () => hud.toast("💾⚠️ Couldn't save your world in this browser!"));
net.on('look', ({ id, look, name }) => {
  const a = avatars.list.get(id);
  a?.setLook(look);
  if (name) a?.setName(name);
});
net.on('emote', ({ id, kind }) => avatars.list.get(id)?.emote(kind));
net.on('fx', ({ kind, x, y, z, color, seed, dir, id, animal, i, liked }) => {
  if (kind === 'hearts') effects.heartsAt(x, y, z);
  else if (kind === 'doused' || kind === 'wreckout') {
    // A fire put out (by a fire truck's hose): a big puff of steam.
    steam(effects, x, y, z);
    sounds.tone(900, 300, 0.5, 0.1, 'sine');
    if (kind === 'wreckout') for (const w of wrecks) if (Math.hypot(w.x - x, w.z - z) < 8) w.t = Math.min(w.t, 0.5);
    if (kind === 'doused' && id === myId) hud.toast('💦🔥 ✅');
  } else if (kind === 'zoofed') {
    zooAnimals.fed(animal, i, liked, gameTime(worldDay, sky.time));
    sounds.tone(500, 900, 0.15, 0.12, 'sine');
  } else if (kind === 'drawbridge') {
    // The drawbridge going up (or down): the clank of the chains.
    if (loudness(x, y, z, 60) > 0) for (let i = 0; i < 8; i++) sounds.tone(140 - i * 6, 120 - i * 6, 0.08, 0.15 * loudness(x, y, z, 60), 'square', i * 0.12);
    effects.smokePuff?.(x, y, z, 0.3);
  } else if (kind === 'farmpet') {
    // (Petted at the farm: hearts, and a happy little noise.)
    farmAnimals.fed(animal, i, liked, gameTime(worldDay, sky.time));
    const voice = { cow: [180, 120, 0.6], horse: [700, 400, 0.4], sheep: [420, 380, 0.45], pig: [300, 500, 0.25], chicken: [900, 1200, 0.12] }[animal] || [500, 900, 0.15];
    sounds.tone(voice[0], voice[1], voice[2], 0.12, animal === 'cow' || animal === 'sheep' ? 'sawtooth' : 'triangle');
  }
  else if (kind === 'bubbles') effects.blowBubbles(x, y, z, dir || [0, 0.3, 0], 4);
  else if (kind === 'balloon') letBalloonGo(x, y, z, color);
  else if (kind === 'sparkle') effects.sparkle(x, y, z, 30);
  else if (kind === 'water') effects.splash(x, y, z);
  else if (kind === 'slam') sounds.door(false); // (a bodyguard slamming a door shut)
  else if (kind === 'harvest') effects.sparkle(x + 0.5, y + 0.5, z + 0.5, 14);
  else if (kind === 'crash') {
    // An airplane crashing: a huge ball of fire, and the wreck burns.
    for (let i = 0; i < 3; i++) effects.explosion(x + (Math.random() - 0.5) * 3, y + 1 + i, z + (Math.random() - 0.5) * 3);
    sounds.explode(loudness(x, y, z, 200));
    wrecks.push({ x, y, z, t: 20 });
    if (Math.hypot(player.pos.x - x, player.pos.z - z) < 150) hud.toast('💥🔥 ✈️');
  }
  else if (kind === 'eat') {
    const a = avatars.list.get(id); // (somebody having a snack)
    if (a) effects.heartsAt(a.pos.x, a.pos.y + 1.6, a.pos.z, 3);
  }  else if (['volcano', 'feed', 'wish', 'rocket'].includes(kind)) contraptions.remote(kind, x, y, z);
  else if (fireworks.launch(x, y, z, color, seed)) {
    sounds.launch(loudness(x, y, z, 80));
  }
});
// A vehicle (re)appeared.
// Picked a crop (or tried to pick someone else's).
net.on('harvested', ({ x, y, z, mine, icon, coins }) => {
  if (!mine) return hud.toast('🙅🌱');
  effects.sparkle(x + 0.5, y + 0.5, z + 0.5, 24);
  sounds.coin();
  hud.toast(coins ? `${icon} +${coins} 🪙` : `${icon} ➡ 🍱`);
});
net.on('car', ({ car }) => {
  cars.add(car);
  if (loudness(car.x, car.y, car.z, 40) > 0) {
    sounds.spawnCar();
    effects.sparkle(car.x, car.y, car.z, 40);
  }
});
net.on('car_color', ({ id, color }) => {
  const car = cars.list.get(id);
  if (car && car.color !== color) cars.setColor(car, color);
});
net.on('car_hp', ({ id, hp, impact, fixer }) => {
  const car = cars.list.get(id);
  if (!car) return;
  if (fixer) {
    // Someone's fixing it with the wrench.
    const was = car.hp;
    cars.applyHp(car, hp);
    const near = loudness(car.pos.x, car.pos.y, car.pos.z, 30);
    if (fixer !== myId && near > 0) sounds.wrench(near);
    if (hp >= MAX_HP && was < MAX_HP) {
      effects.sparkle(car.pos.x, car.pos.y + 0.3, car.pos.z, 30);
      if (near > 0) sounds.magic();
      if (fixer === myId) hud.toast('✨ Good as new!');
    } else if (fixer === myId && was < SMOKE_HP && hp >= SMOKE_HP) hud.toast('🔧 No more smoke! Keep going to make it good as new.');
    else if (fixer === myId && was < FIRE_HP && hp >= FIRE_HP) hud.toast('🧯 The fire is out!');
    return;
  }
  const hurt = hp < car.hp;
  if (hurt && car.hp >= FIRE_HP && hp < FIRE_HP && riding() === car) hud.addChat({ system: true, text: '🔥 Your vehicle is on fire! Get out (E) before it blows up!' });
  cars.applyHp(car, hp, impact);
  if (hurt && impact && riding() !== car) sounds.crash(loudness(car.pos.x, car.pos.y, car.pos.z, 40) * 0.6);
});
// ---------- Residents' quests ----------
const questHud = new QuestHud(scene);
// 🔍 Inspector Ivy's cases (since v1.30): the clue to find, and the scenes (mysteryui.js).
const mystery = new MysteryUI({
  scene, camera, sounds, effects,
  get world() { return world; },
  send: msg => net.send(msg),
  myLook: () => settings.look,
  // A scene started (you stand still, and the screen's just the scene), or it's all over.
  onBusy: busy => {
    keys.clear();
    document.body.classList.toggle('cutscene', busy);
    if (!busy && inGame && !locked) starting = true; // (a click or a key carries on playing)
    updateOverlays();
  },
  // Solved! (After the last scene.)
  coins: ({ coins }) => {
    sounds.coin();
    effects.sparkle(player.pos.x, player.pos.y + 1, player.pos.z, 60);
    effects.heartsAt(player.pos.x, player.pos.y + 2, player.pos.z, 8);
    hud.toast(`🔍🎉 Case closed! +${coins} 🪙`);
  },
});
net.on('quest', info => questHud.set(info));
net.on('quest_done', ({ coins, type }) => {
  sounds.coin();
  sounds.magic();
  hud.toast(`${{ deliver: '📦', fetch: '🎁', visit: '📍' }[type] || '💌'} Job done! +${coins} 🪙`);
  effects.heartsAt(player.pos.x, player.pos.y + 1.6, player.pos.z);
});
net.on('quest_visited', () => {
  sounds.magic();
  hud.toast('📍 Seen it! Now go back and tell them 💬');
  effects.sparkle(player.pos.x, player.pos.y + 1, player.pos.z, 30);
});

// ---------- Your family (from the Luxe Store) ----------
let familyEdit = null; // the members, while you're changing them
const familyThumbs = new Thumbnails();
net.on('family_open', msg => !toddler.on && openFamily(msg.members, msg));
// (since v1.3, `out`: who's out, whether someone's already shopping for you, and your coins:
// for the 🛒 buttons. See outings.js.)
let familyOut = { away: [], errand: false, coins: 0 };
function openFamily(members, out = {}) {
  if (familyEdit || !inGame) return;
  familyOut = { away: out.away || [], errand: !!out.errand, coins: out.coins || 0 };
  setAlong(out.along || 0);
  $('family-along').textContent = familyAlong ? '👋' : '🚶';
  familyEdit = members.map((m, i) => ({ name: m.name, look: sanitizeLook(m.look), orig: i }));
  keys.clear();
  unlock();
  renderFamily();
  $('family').classList.remove('hidden');
  updateOverlays();
}
function renderFamily() {
  const list = $('family-list');
  list.textContent = '';
  familyEdit.forEach((m, i) => {
    const row = document.createElement('div');
    row.className = 'family-row';
    const img = document.createElement('img');
    img.src = familyThumbs.get(m.look);
    const name = document.createElement('input');
    name.maxLength = 16;
    name.value = m.name;
    name.addEventListener('input', () => (m.name = name.value));
    const paint = document.createElement('button');
    paint.textContent = '🎨';
    paint.title = 'Change how they look';
    paint.addEventListener('click', async () => {
      $('family').classList.add('hidden');
      editorOpen = true;
      updateOverlays();
      m.look = await editor.show(m.look);
      editorOpen = false;
      $('family').classList.remove('hidden');
      renderFamily();
      updateOverlays();
    });
    const out = document.createElement('button');
    out.className = 'secondary';
    out.textContent = '✕';
    out.disabled = familyEdit.length <= 1;
    out.addEventListener('click', () => {
      familyEdit.splice(i, 1);
      renderFamily();
    });
    // 🛒: give them some coins and they go shopping for you.
    const shop = document.createElement('button');
    shop.textContent = '🛒';
    shop.title = 'Send them shopping';
    shop.disabled = m.orig === undefined || familyOut.errand || familyOut.away.includes(m.orig);
    shop.addEventListener('click', () => {
      row.textContent = '';
      row.classList.add('errand');
      const label = document.createElement('b');
      label.textContent = `🛒 ${m.name}`;
      row.append(img, label);
      for (const coins of ERRAND_COINS) {
        const b = document.createElement('button');
        b.textContent = `🪙 ${coins}`;
        b.disabled = familyOut.coins < coins;
        b.addEventListener('click', () => {
          net.send({ t: 'family_errand', i: m.orig, coins });
          sounds.coin();
          closeFamily(false);
        });
        row.append(b);
      }
      const back = document.createElement('button');
      back.className = 'secondary';
      back.textContent = '✕';
      back.addEventListener('click', renderFamily);
      row.append(back);
    });
    row.append(img, name, paint, shop, out);
    list.append(row);
  });
  $('family-add').disabled = familyEdit.length >= 5;
}
function closeFamily(save) {
  if (!familyEdit) return;
  if (save) {
    net.send({ t: 'family', members: familyEdit.map(m => ({ name: cleanName(m.name), look: m.look })) });
    sounds.magic();
  }
  familyEdit = null;
  $('family').classList.add('hidden');
  lock();
  updateOverlays();
}
$('family-add').addEventListener('click', () => {
  if (familyEdit.length >= 5) return;
  familyEdit.push({ name: ['Buddy', 'Sunny', 'Pip', 'Max', 'Lulu'][familyEdit.length % 5], look: randomLook() });
  renderFamily();
});
$('family-along').addEventListener('click', () => {
  callFamily(!familyAlong);
  closeFamily(false);
});
$('family-save').addEventListener('click', () => closeFamily(true));
$('family-cancel').addEventListener('click', () => closeFamily(false));

// Someone in your family back from shopping for you: what did they get? (outings.js)
net.on('family_gift', ({ who, item, change }) => {
  sounds.party?.();
  effects.sparkle(player.pos.x, player.pos.y + 1.5, player.pos.z, 40);
  hud.toast(`🏡🎁 ${who}: ${itemName(item)}!${change > 0 ? ` +${change} 🪙` : ''}`);
});

// A Mystery Box from the Luxe Store: what's inside?
net.on('mystery', ({ item }) => {
  sounds.party?.();
  effects.sparkle(player.pos.x, player.pos.y + 1.5, player.pos.z, 60);
  hud.toast(`🎁 ✨ ${itemName(item)}! ✨`);
});

// ---------- Clubs and badges ----------
net.on('club_step', msg => book.step(msg));
net.on('club_open', ({ club }) => book.show(club));
net.on('badge', msg => {
  book.win(msg);
  sounds.party?.();
  sounds.coin();
  effects.sparkle(player.pos.x, player.pos.y + 1.5, player.pos.z, 80);
  for (let i = 0; i < 3; i++) setTimeout(() => fireworks.launch(player.pos.x + (i - 1) * 4, player.pos.y, player.pos.z - 6, FIREWORK_COLORS[i % FIREWORK_COLORS.length], Math.random()), 400 + i * 350);
});
// The daily bonus (bigger every day in a row you play).
net.on('daily', ({ coins, streak }) => {
  sounds.coin();
  hud.toast(`🪙 +${coins}${streak > 1 ? `   🔥 ${streak}` : ''}`);
});

// ---------- Gas and the car wash ----------

// Gas in a vehicle's tank: used up as it's driven, or filled at a pump or from a gas can.
net.on('car_fuel', ({ id, fuel, filled, can }) => {
  const car = cars.list.get(id);
  if (!car) return;
  const was = car.fuel;
  car.fuel = fuel;
  if (filled) {
    const near = loudness(car.pos.x, car.pos.y, car.pos.z, 25);
    if (near > 0) {
      if (can) sounds.glug();
      else sounds.pump();
    }
    if (filled === myId) {
      effects.sparkle(car.pos.x, car.pos.y + 1, car.pos.z, 20);
      if (can) hud.toast(`⛽ Glug, glug… a quarter of a tank! The ${car.spec.name}'s at ${Math.round(fuel * 100)}%. Hop in and drive to a gas station to fill it up.`);
    }
  }
  if (car === myCar) gasWarning(was, fuel);
});
// How dirty a vehicle is (and, in the car wash, getting clean).
net.on('car_dirt', ({ id, dirt, wash }) => {
  const car = cars.list.get(id);
  if (!car) return;
  const was = car.dirt;
  cars.applyDirt(car, dirt);
  if (wash) {
    effects.washSpray(car.pos.x, car.pos.y, car.pos.z, car.spec.height);
    const near = loudness(car.pos.x, car.pos.y, car.pos.z, 30);
    if (near > 0) sounds.wash(near);
    if (!dirt && was > 0) {
      effects.sparkle(car.pos.x, car.pos.y + car.spec.height / 2, car.pos.z, 40);
      if (riding() === car) {
        sounds.magic();
        hud.toast(`✨ Squeaky clean! Your ${car.spec.name} is sparkling.`);
      }
    }
  } else if (car === myCar && was < 0.5 && dirt >= 0.5) {
    hud.toast(`🟫 Your ${car.spec.name} is getting muddy! The gas stations have a car wash (it's free).`);
  }
});
net.on('gas_can', () => {
  sounds.click();
  hud.toast('⛽ You got a gas can! Carry it to your vehicle and right-click the vehicle to pour it in.');
});

// The pumps people have at home, and the trucks that fill them (gaspumps.js).
const gasPumps = new GasPumps({
  sounds,
  toast: text => hud.toast(text),
  chat: text => hud.addChat({ system: true, text }),
  guide: spot => findSpot(spot),
  forget: () => findingSpot && stopFinding(),
  words: (x, z) => wordsTo(x, z),
});
net.on('home_pumps', ({ list }) => gasPumps.set(list));
net.on('gas_note', msg => gasPumps.note(msg));

// Where the nearest gas station is from here, in words (" 120 blocks north-east").
function nearestGas(from = player.pos) {
  let best = null, bestD = Infinity;
  for (const [, x, z] of gasStations) {
    const d = Math.hypot(x - from.x, z - from.z);
    if (d < bestD) [best, bestD] = [[x, z], d];
  }
  return best ? wordsTo(best[0], best[1], from) : '';
}

// " 120 blocks north-east of here" (or " right here").
function wordsTo(x, z, from = player.pos) {
  const d = Math.hypot(x - from.x, z - from.z);
  if (d < 20) return ' right here';
  const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const dir = dirs[(Math.round(Math.atan2(x - from.x, -(z - from.z)) / (Math.PI / 4)) + 8) % 8];
  return ` ${Math.round(d / 10) * 10} blocks ${dir} of here`;
}

// Running low (or out) of gas while you drive: say so, and where to get more.
function gasWarning(was, fuel) {
  if (!myCar || !usesFuel(myCar.kind) || !(was > fuel)) return;
  const where = nearestGas();
  if (was > 0 && fuel <= 0) {
    sounds.tone(320, 110, 0.6, 0.3, 'sawtooth');
    hud.toast('⛽ Out of gas!');
    hud.addChat({ system: true, text: `⛽ Out of gas! ${myCar.spec.flying ? 'You\'ll float gently down.' : 'The engine has stopped.'} Walk to the gas station${where ? ` (${where.trim()})` : ''}, right-click a pump to buy a gas can (${GAS_CAN_PRICE} coins), then carry it back and right-click your ${myCar.spec.name} to pour it in.` });
    return;
  }
  // (In the air: the airport has pumps for aircraft, since v0.75.)
  const airport = myCar.spec.flying && airportPlace ? wordsTo(airportPlace.x, airportPlace.z) : '';
  for (const k of [0.25, 0.1]) {
    if (was > k && fuel <= k) {
      sounds.tone(880, 660, 0.18, 0.2, 'triangle');
      hud.toast(`⛽ ${k < 0.2 ? 'Very low' : 'Low'} on gas: ${Math.round(fuel * 100)}% left! ${airport ? `Land at the airport${airport} and park by a ⛽ pump.` : where ? `The nearest gas station is${where}.` : 'Find a gas station!'}`);
    }
  }
}

// Right-clicking a gas pump: fill up the vehicle parked beside it, or buy a gas can.
function usePump(x, y, z) {
  const me = nameKey(settings.name);
  let best = null, bestD = Infinity;
  for (const c of cars.list.values()) {
    if (c.aboard || !usesFuel(c.kind) || (c.driver && c.driver !== myId) || (c.owner && nameKey(c.owner) !== me)) continue;
    const d = Math.hypot(c.pos.x - x - 0.5, c.pos.z - z - 0.5);
    if (d < bestD && d < PUMP_REACH + (c.spec.cans ? 5 : 0)) [best, bestD] = [c, d];
  }
  // Your own pump at home: free, while there's gas in it.
  const own = gasPumps.at(x, y, z);
  if (own) {
    if (own.fuel < 0.01) return hud.toast(own.stuck ? '⛽ 0 · 🚛❌ 🛣️🔨' : '⛽ 0 · 🚛⏳');
    if (best && best.fuel < 0.995) return net.send({ t: 'pump', x, y, z, id: best.id });
    if (carryingCan || own.fuel < 0.25) return hud.toast(`${gasPumps.gauge(own)} · 🚗 ➡️ ⛽`);
    return ask('⛽ 🏡', `${gasPumps.gauge(own)} A gas can to carry (a quarter of a tank)?`, '⛽ 🆓', '✕', () => net.send({ t: 'pump', x, y, z, can: true }));
  }
  // (The Chinook, all filled up: cans for its rack, to take places.)
  if (best?.spec.cans && best.fuel >= 0.995 && best.cans < best.spec.cans && !carryingCan) {
    const each = perks.has('mechanic') ? Math.ceil(GAS_CAN_PRICE / 2) : GAS_CAN_PRICE, n = Math.min(best.spec.cans - best.cans, Math.floor(wallet.coins / each));
    if (n > 0) return ask('🚁 ⛽', `⛽ × ${n} = ${n * each} 🪙`, '✓', '✕', () => net.send({ t: 'pump', x, y, z, id: best.id, rack: true }));
  }
  if (best && best.fuel < 0.995) {
    const price = fillPrice(best.fuel, perks.has('mechanic')), afford = wallet.coins >= price;
    const text = `The ${best.spec.name}'s tank is ${Math.round(best.fuel * 100)}% full. Filling it up costs ${price} coin${price > 1 ? 's' : ''}`
      + (afford ? ` (you have ${wallet.coins}).` : wallet.coins > 0 ? `, and you have ${wallet.coins}: you'll get as much gas as that buys.` : ", and you don't have any coins yet. Find some around town!");
    if (!wallet.coins) return ask('⛽ Fill it up?', text, 'OK', 'Close', () => {});
    return ask('⛽ Fill it up?', text, `⛽ Fill up (${Math.min(price, wallet.coins)} 🪙)`, 'Not now', () => net.send({ t: 'pump', x, y, z, id: best.id }));
  }
  if (carryingCan) return hud.toast('⛽ You\'re already carrying a gas can! Take it to your vehicle and right-click the vehicle to pour it in.');
  const canPrice = perks.has('mechanic') ? Math.ceil(GAS_CAN_PRICE / 2) : GAS_CAN_PRICE;
  const why = best ? `The ${best.spec.name}'s tank is already full. ` : 'Park a vehicle right beside the pump to fill it up. ';
  ask('⛽ Buy a gas can?', `${why}Or buy a gas can: it holds a quarter of a tank, for a vehicle that's run out of gas somewhere. Carry it there and right-click the vehicle to pour it in. It costs ${canPrice} coins (you have ${wallet.coins}).`,
    `⛽ Buy a gas can (${canPrice} 🪙)`, 'Not now', () => net.send({ t: 'pump', x, y, z, can: true }));
}

// What's in your hand: the fishing rod while you fish, a gas can while you carry one, or your item.
function showHeld(item = hud.item) {
  view.setItem(rodOut ? 'rod' : carryingCan ? 'gascan' : item);
}

// An airplane nobody's flying any more (its pilot jumped!): it falls out of the sky.
net.on('plane_fall', ({ id, x, y, z, h, p, vx, vy, vz, spin }) => {
  const car = cars.list.get(id);
  if (!car) return;
  car.track.clear();
  car.pos.set(x, y, z);
  car.h = car.targetH = h;
  car.pitch = p;
  car.falling = { vx, vy, vz, spin };
});
// Where airplanes crashed: burning wreckage for a while (fire and smoke).
const wrecks = [];
function updateWrecks(dt) {
  for (let i = wrecks.length - 1; i >= 0; i--) {
    const w = wrecks[i];
    w.t -= dt;
    if (w.t <= 0) {
      wrecks.splice(i, 1);
      continue;
    }
    const k = Math.min(1, w.t / 6); // (dying down at the end)
    if (Math.random() < 0.8 * k) effects.flame(w.x + (Math.random() - 0.5) * 3, w.y + 0.3, w.z + (Math.random() - 0.5) * 3, 1.6 * k + 0.4);
    if (Math.random() < 0.35) effects.smokePuff(w.x, w.y + 1.5, w.z, 1.2);
  }
  const near = wrecks.reduce((m, w) => Math.max(m, loudness(w.x, w.y, w.z, 40) * Math.min(1, w.t / 6)), 0);
  return near;
}
net.on('car_destroy', ({ id, x, y, z }) => {
  const car = cars.list.get(id);
  const p = car ? car.pos : new THREE.Vector3(x, y, z);
  effects.explosion(p.x, p.y + 1, p.z);
  sounds.explode(loudness(p.x, p.y, p.z, 120));
  if (car) particles.burst(p.x - 0.5, p.y + 0.5, p.z - 0.5, car.model.paint, 20);
  if (riding()?.id === id) {
    if (myCar) leaveCar();
    else leaveRide();
    player.vel.set(0, 12, 0); // blown clear!
    const back = car?.spec.respawn || 30;
    hud.addChat({ system: true, text: `💥 Boom! It'll be back in ${back >= 60 ? `${Math.round(back / 60)} minute${back >= 120 ? 's' : ''}` : `${back} seconds`}.` });
  }
  cars.remove(id);
});
net.on('claims', ({ claims: list }) => setClaims(list));
net.on('many', ({ cells, city }) => {
  if (city) return applyCity(cells);
  if (myToys.size && Array.isArray(cells)) for (let i = 0; i + 3 < cells.length; i += 4) if (!cells[i + 3]) myToys.delete(`${cells[i]},${cells[i + 1]},${cells[i + 2]}`);
  applyMany(cells);
});
net.on('throw', ({ id, p, v, color }) => launchWater(new THREE.Vector3(...p), new THREE.Vector3(...v), color, id));
net.on('splash_hit', ({ name }) => hud.toast(`💦 You splashed ${name}!`));
net.on('race_board', ({ board }) => {
  hud.addChat({ system: true, text: `🏆 Best times here: ${board.map(([name, time], i) => `${i + 1}. ${name} ${time.toFixed(2)} s`).join('   ')}` });
});
// Someone crashed into the car we're driving.
net.on('car_impulse', ({ id, vx, vz, spin }) => {
  if (myCar?.id !== id) return;
  cars.setVelocity(myCar, cars.velocityOf(myCar).add(new THREE.Vector3(vx, 0, vz)));
  myCar.h += spin * 0.25; // spun by the hit (the driver feels it as a sudden turn)
  sounds.crash(Math.min(1, Math.hypot(vx, vz) / 10));
});
// A vehicle bumped into us.
net.on('push', ({ vx, vy, vz }) => {
  if (riding() || rv.inside) return;
  wakeUp(true);
  standUp(true);
  player.vel.add(new THREE.Vector3(vx, vy, vz));
  player.launched = true;
  player.onGround = false;
  player.flying = false;
  sounds.crash(0.3);
});
net.on('wake', () => {
  wakeUp();
  wakeInVan();
  rvWake();
});
net.on('car_driver', msg => {
  const car = cars.list.get(msg.id);
  if (myCar?.id === msg.id && msg.driver === myId) {
    // That's us driving, we already know. Somebody may have hopped in with us, though.
    if (car) car.passengers = msg.passengers || [];
    return;
  }
  cars.setDriver(msg);
  if (msg.driver === myId) enterCar(car);
  else if (msg.passengers?.includes(myId) && myRide !== car) enterRide(car);
});
net.on('horn', ({ id }) => {
  const car = cars.list.get(id);
  if (car) sounds.horn(loudness(car.pos.x, car.pos.y, car.pos.z, 60), hornPitch(car), hornStyle(car));
});
net.on('time', ({ time, day }) => {
  if (Number.isInteger(day)) worldDay = day;
  // (A big jump, like everyone sleeping through the night: retake the reflections right away,
  // instead of the world snapping brighter a few seconds later.)
  if (Math.abs(time - sky.time) > 5) reflections.timer = 0;
  sky.time = time;
});
net.on('disconnect', () => {
  online = false;
  console.info(`BuildZone: the connection cut out (${net.why || 'closed'}): reconnecting…`); // (for grown-ups, in the browser's console)
  quietlyReconnect();
});

// The connection cut out: keep playing, and quietly get back on the server (no box, no
// reloading, you stay where you are). Only if it's not back within half a minute does the box
// come up (and then it's a real goodbye: flying's off, the other players go).
const QUIET_FOR = 30000;
let reconnecting = null; // { since, timer, giveUp }

function quietlyReconnect() {
  if (reconnecting || conn) return;
  const r = (reconnecting = { since: performance.now() });
  r.giveUp = setTimeout(() => {
    if (reconnecting !== r) return;
    stopReconnecting();
    net.drop();
    stopFlying();
    avatars.clear();
    connectionTrouble('lost');
  }, QUIET_FOR);
  const attempt = async () => {
    if (reconnecting !== r) return;
    let welcome;
    try {
      welcome = await net.connect(settings.name, settings.look, { openMs: 5000 });
    } catch {
      net.drop();
      if (reconnecting === r) r.timer = setTimeout(attempt, 2000);
      return;
    }
    if (reconnecting !== r) return net.drop(); // (too late: the box is up, or we've moved on)
    stopReconnecting();
    online = true;
    startGame(welcome, true);
  };
  r.timer = setTimeout(attempt, 500);
}

function stopReconnecting() {
  if (!reconnecting) return;
  clearTimeout(reconnecting.timer);
  clearTimeout(reconnecting.giveUp);
  reconnecting = null;
}

function loudness(x, y, z, range) {
  const d = camera.position.distanceTo(new THREE.Vector3(x, y, z));
  return Math.max(0, 1 - d / range);
}

// ---------- Pointer lock and overlays ----------

let locked = false;
let starting = false; // just joined, waiting for a first click or key to take the mouse
let inventoryOpen = false;
let warpOpen = false; // (the big map, open to pick where Map Warp takes you)
let editorOpen = false;
let galleryOpen = false;

function lock() {
  if (conn) return; // (not while the connection box is up)
  if (touch) {
    // Phones have no mouse to lock: just start taking touches.
    locked = true;
    touch.show(true);
    updateOverlays();
    return;
  }
  const req = canvas.requestPointerLock?.();
  if (req?.catch) req.catch(() => updateOverlays());
}

// Stop playing for a moment (the pause menu, the item menu…).
function unlock() {
  if (!touch) {
    document.exitPointerLock();
    return;
  }
  locked = false;
  keys.clear();
  mouse.clear();
  touch.show(false);
  updateOverlays();
}

// On phones: fill the whole screen, sideways.
function goFullscreen() {
  if (!touch || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    .then(() => screen.orientation?.lock?.('landscape'))
    .catch(() => { /* not allowed here: that's fine */ });
}

function updateOverlays() {
  if (locked || !inGame) starting = false;
  $('tap-to-play').classList.toggle('hidden', !starting || idle.kicked || !!conn || mystery.busy);
  const wasPaused = !$('pause').classList.contains('hidden');
  $('pause').classList.toggle('hidden', starting || !inGame || locked || mystery.busy || inventoryOpen || hud?.chatOpen || editorOpen || galleryOpen || shopOpen || book?.open || !!familyEdit || !!signOpen || !!askOpen || !!elevators?.panel || !!guestPanel || !!petMenu?.open || !!cards?.open || !!gameUI?.pickerOpen || !!chinookUI?.open || !!weatherPicker?.open || !!library?.open || !!lunchbox?.open || !!hopper?.open || !!palAsk?.open || !!guardAsk?.open || !!garage?.isOpen || !!builderUI?.open || warpOpen || !!conn || idle.kicked);
  $('inventory').classList.toggle('hidden', !inventoryOpen);
  if (!wasPaused && !$('pause').classList.contains('hidden')) pauseTodo();
}

// The 📋 To do list on the pause screen too (since v1.29): a copy of the one on the left (its ✕
// still gives the job up), or, with nothing to do, where to find something.
function pauseTodo() {
  const list = $('pause-todo-list');
  list.textContent = '';
  for (const row of $('todo').querySelectorAll('.todo-row:not(.hidden)')) {
    const copy = row.cloneNode(true);
    copy.removeAttribute('id');
    for (const el of copy.querySelectorAll('[id]')) el.removeAttribute('id');
    list.append(copy);
  }
  $('pause-todo-none').classList.toggle('hidden', !!list.childElementCount);
}
$('pause-todo-list').addEventListener('click', e => {
  if (!e.target.closest('.todo-quit')) return;
  ({ find: findRow, family: familyRow }[e.target.closest('.todo-row')?.dataset.row] || jobBanner).querySelector('.todo-quit').click();
  pauseTodo();
});

document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!locked) {
    keys.clear();
    mouse.clear();
    if (hud?.chatOpen) closeChat();
  }
  updateOverlays();
});
document.addEventListener('pointerlockerror', updateOverlays);
// Just joined: a key (not Esc) counts as "let's play" too, as well as a click.
window.addEventListener('keydown', e => {
  if (starting && inGame && !locked && !conn && e.key !== 'Escape') lock();
});

$('pause-badges').addEventListener('click', () => book.show());
$('resume').addEventListener('click', () => {
  goFullscreen();
  lock();
});
$('go-home').addEventListener('click', () => {
  respawn();
  lock();
});
// Back to the main menu: get out of any vehicle, save, and start the page fresh.
$('exit-menu').addEventListener('click', () => {
  noResume = true; // (chose the menu: no jumping straight back in)
  getOut();
  wakeUp(true);
  saveSettings();
  setTimeout(() => {
    net.leave();
    location.reload();
  }, 150); // a moment for "I got out of the car" to reach the server
});
canvas.addEventListener('click', () => inGame && !conn && !locked && !inventoryOpen && !editorOpen && !galleryOpen && !shopOpen && !signOpen && !askOpen && !elevators?.panel && !guestPanel && !petMenu?.open && !cards?.open && !gameUI?.pickerOpen && !chinookUI?.open && !weatherPicker?.open && !library?.open && !lunchbox?.open && !hopper?.open && !palAsk?.open && !guardAsk?.open && !builderUI?.open && !familyEdit && lock());
$('sensitivity').addEventListener('input', e => {
  settings.sensitivity = Number(e.target.value);
  saveSettings();
});
$('volume').addEventListener('input', e => {
  settings.volume = sounds.volume = Number(e.target.value);
  if (sounds.master) sounds.master.gain.value = settings.volume;
  saveSettings();
});
// How wide you see (field of view).
$('fov').addEventListener('input', e => {
  settings.fov = Number(e.target.value);
  camera.fov = settings.fov;
  camera.updateProjectionMatrix();
  saveSettings();
});
// How bright the nights are: darker or lighter than usual (the days stay the same).
$('night-light').addEventListener('input', e => {
  settings.nightLight = sky.nightLight = Number(e.target.value);
  saveSettings();
});
$('quality').addEventListener('change', e => {
  if (e.target.value === 'auto') {
    // Auto again: start over from what this computer looks able for.
    settings.qualityMode = 'auto';
    settings.quality = power.level;
    speed.warm = speed.frames = speed.ms = speed.work = 0;
    autoLevel.reset();
    settings.tooMuch = null;
  } else {
    settings.qualityMode = 'manual';
    settings.quality = e.target.value;
  }
  saveSettings();
  applyQuality();
});
// (Opening the settings: are the voices on, and if not, why not?)
document.querySelector('.pause-settings').addEventListener('toggle', () => ($('voices').options[0].textContent = `On ${voices.why || '✅'}`));
$('voices').addEventListener('change', e => {
  settings.voices = e.target.value;
  saveSettings();
});
$('fps').addEventListener('change', e => {
  settings.fps = Number(e.target.value);
  saveSettings();
});

// (Since v1.16 every change is saved as you go, and you see it on yourself in the game too.)
let lookSendTimer = null;
function liveLook(look) {
  settings.look = look;
  saveSettings();
  myBody?.setLook(look);
  if (!inGame) return;
  clearTimeout(lookSendTimer);
  lookSendTimer = setTimeout(() => net.send({ t: 'look', look: settings.look }), 1500);
}
async function customize() {
  editorOpen = true;
  updateOverlays();
  const savedLook = settings.savedAs?.look && cleanName(settings.savedAs.name) === cleanName(settings.name) ? settings.savedAs.look : null;
  const look = await editor.show(settings.look, liveLook, { gallery: saveToGallery, savedLook });
  clearTimeout(lookSendTimer);
  editorOpen = false;
  settings.look = look;
  saveSettings();
  myBody.setLook(look);
  if (inGame) net.send({ t: 'look', look });
  updateOverlays();
}
$('customize').addEventListener('click', customize);
$('pause-customize').addEventListener('click', customize);

// Becomes a character: a new name and look (from the gallery).
function setIdentity(name, look) {
  settings.name = name;
  settings.look = sanitizeLook(look);
  settings.savedAs = { name: cleanName(name), look: JSON.stringify(settings.look) }; // (who you're playing as, from the gallery)
  $('name').value = name;
  saveSettings();
  myBody.setLook(settings.look);
  landView.set(claims, name);
  if (inGame) net.send({ t: 'look', look: settings.look, name });
}

async function openGallery() {
  galleryOpen = true;
  updateOverlays();
  const name = inGame ? settings.name : $('name').value.trim() || settings.name || 'Builder';
  const picked = await gallery.show({
    name,
    look: settings.look,
    onSaved: savedName => setIdentity(savedName, settings.look),
  });
  galleryOpen = false;
  if (picked) {
    setIdentity(picked.name, picked.look);
    if (inGame) hud.addChat({ system: true, text: `You are now playing as ${picked.name}!` });
  }
  updateOverlays();
}
$('gallery-open').addEventListener('click', openGallery);
$('pause-gallery').addEventListener('click', openGallery);
// Debug: the showroom, every object in the game to look at (in a tab of its own: the game carries on here).
$('pause-showroom').addEventListener('click', () => window.open('showroom.html', '_blank'));

// The Build Book: every special thing you can make out of blocks.
function openBuildBook() {
  toggleInventory(true);
  hud.showTab('book');
  sounds.click();
}

function toggleInventory(open) {
  inventoryOpen = open;
  if (open) {
    hud.renderGrid();
    hud.renderStyles();
  }
  if (open) unlock();
  else lock();
  updateOverlays();
}
$('inventory-done').addEventListener('click', () => {
  saveSettings();
  toggleInventory(false);
});

// ---------- Chat ----------

// Quick chat: phrases you can say with one tap (no typing needed).
const QUICK_CHAT = ['👋 Hi!', '😀 Follow me!', '🏠 Nice house!', '🏁 Wanna race?', '🎮 Let\'s play!', '🆘 Help!', '🙏 Thanks!', '👍 Yes', '👎 No', '👋 Bye!'];
for (const text of QUICK_CHAT) {
  const b = document.createElement('button');
  b.textContent = text;
  // (pointerdown, so the chat box doesn't lose focus and close first)
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    net.send({ t: 'chat', text });
    sounds.click();
    closeChat();
  });
  $('quick-chat').append(b);
}

// ---------- Yes or no? ----------
// A question that needs a proper answer (like "move your land here?"), with two big buttons.

function ask(title, text, yesLabel, noLabel, onYes, onNo = () => {}, { menu = false } = {}) {
  askOpen = { yes: onYes, no: onNo, menu };
  keys.clear();
  if (!menu) unlock();
  $('ask-title').textContent = title;
  $('ask-text').textContent = text;
  $('ask-yes').textContent = yesLabel;
  $('ask-no').textContent = noLabel;
  $('ask').classList.remove('hidden');
  updateOverlays();
}

function answer(yes) {
  if (!askOpen) return;
  const { yes: onYes, no: onNo, menu } = askOpen;
  askOpen = null;
  $('ask').classList.add('hidden');
  if (!menu) lock();
  updateOverlays();
  (yes ? onYes : onNo)();
}
$('ask-yes').addEventListener('click', () => answer(true));
// The elevator panel's Close, and the spy screens' buttons (for phones, and mice).
$('lift-close').addEventListener('click', () => elevators.closePanel(true));
$('spy-prev').addEventListener('click', () => agency.mode === 'cams' && agency.nextTarget(-1));
$('spy-next').addEventListener('click', () => agency.mode === 'cams' && agency.nextTarget(1));
$('spy-stop').addEventListener('click', () => agency.stop());
$('radar-close').addEventListener('click', () => agency.stop());
$('ask-no').addEventListener('click', () => answer(false));
window.addEventListener('keydown', e => {
  if (!askOpen) return;
  if (e.key === 'Enter') answer(true);
  else if (e.key === 'Escape') answer(false);
});

// ---------- Signs ----------


function openSign(x, y, z) {
  if (!canBuildAt(x, z)) return notifyLand(x, z);
  signOpen = [x, y, z];
  keys.clear();
  unlock();
  const box = $('sign-text');
  box.value = signs.get(x, y, z);
  showSignCount();
  drawSignColors();
  $('sign-editor').classList.remove('hidden');
  updateOverlays();
  setTimeout(() => box.focus(), 50);
}

function drawSignColors() {
  const wrap = $('sign-colors');
  wrap.textContent = '';
  const v = world.get(...signOpen), now = (blockMeta(v) >> 2) & 3;
  ['#c8975a', '#f4f1e8', '#1f7a45', '#2463b8'].forEach((color, i) => {
    const b = document.createElement('button');
    b.style.background = color;
    b.title = PICTURES.sign[i];
    if (i === now) b.classList.add('on');
    b.addEventListener('click', () => {
      const cur = world.get(...signOpen);
      if (blockId(cur) !== SIGN) return;
      setBlock(...signOpen, withMeta(cur, (blockMeta(cur) & 3) | (i << 2)));
      sounds.click();
      drawSignColors();
    });
    wrap.append(b);
  });
}

function showSignCount() {
  const n = $('sign-text').value.length;
  $('sign-count').textContent = `${n} / ${SIGN_LENGTH} letters`;
}

function closeSign(save) {
  if (!signOpen) return;
  const [x, y, z] = signOpen;
  if (save && blockId(world.get(x, y, z)) === SIGN) {
    const text = $('sign-text').value.replace(/\s+/g, ' ').trim().slice(0, SIGN_LENGTH);
    signs.set(x, y, z, text);
    net.send({ t: 'sign', x, y, z, text });
    sounds.place();
  }
  signOpen = null;
  $('sign-editor').classList.add('hidden');
  $('sign-text').blur();
  lock();
  updateOverlays();
}

$('sign-text').addEventListener('input', showSignCount);
$('sign-text').addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter') {
    e.preventDefault();
    closeSign(true);
  } else if (e.key === 'Escape') closeSign(false);
});
$('sign-done').addEventListener('click', () => closeSign(true));
$('sign-cancel').addEventListener('click', () => closeSign(false));
net.on('sign', ({ x, y, z, text }) => signs?.set(x, y, z, text));

function closeChat() {
  hud.closeChat();
  updateOverlays();
}

$('chat-input').addEventListener('blur', () => {
  if (touch && hud.chatOpen) closeChat();
});
$('chat-input').addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter') {
    const text = e.target.value.trim();
    if (cheat(text)) e.target.value = '';
    else if (text) net.send({ t: 'chat', text });
    closeChat();
  } else if (e.key === 'Escape') {
    closeChat();
  }
});

// ---------- Secret cheat codes ----------
// Typed in the chat (and never sent to anybody, so they stay secret). Flying is one: the
// magic words switch it on (F, or tapping jump twice, then flies) and off again. Nothing on the
// screen says so: the words just show in your own chat like anything you say, and you have to
// work out the rest. It only lasts while you're connected: it's off again after you leave or
// lose the connection (or reload). Captain Leo, the pilot who lives in town, drops a hint about
// the words once you've done three of his jobs (quests.js).

const FLY_CODE = 'upupandaway';
let canFly = false;
// Teeny-weeny (since v1.0): you shrink to a third of your size, small enough to walk under a
// table, through a one-block gap or into a mouse hole, and the world looks enormous. Just for
// you (everyone else sees you as usual, and nothing changes for them). Again: back to your size
// (once there's room). Its words are harder to find: a riddle in the cave behind the waterfall
// sends you to a book in the library, and the book has them (secrets.js).
const TINY_CODE = 'teenyweenyme';
const TINY = 0.34;
// Ginormous (since v1.32): the other way, two and a half times your size. Big strides, big
// jumps, a longer reach, and you step right over a block like it's a curb, but doors, tunnels
// and every vehicle's seat are too small for you now. Again: back to your size. (Since v1.33
// everyone else sees you tiny or giant too: your size goes with your state, sendState.)
// Its words are in a library book too: the one about the littlest giant (library.js).
const GIANT_CODE = 'ginormousme';
const GIANT = 2.5;

// The secret hangar (since v1.37), under the Secret Agency's base, with the F-117A Nighthawk in
// it. Said by an agent in the gadget vault (past the lasers), down you go; anywhere else, 🦇❓.
// The words are in the library book about the bird nobody saw (library.js).
const NIGHT_CODE = 'flybynight';
net.on('hangar', ({ to }) => {
  if (!to) return hud.toast('🦇❓');
  if (!player || riding()) return;
  standUp(true);
  player.pos.set(to[0], to[1] + 0.02, to[2]);
  player.vel.set(0, 0, 0);
  player.flying = false;
  player.yaw = to[3];
  player.pitch = 0;
  sounds.whoosh();
  effects.sparkle(to[0], to[1] + 1, to[2], 24);
  hud.toast(to[1] < 0 ? '🦇⬇️🤫' : '⬆️🕶️');
});

// The Nighthawk's launch (G down in its hangar): 3, 2, 1, and out it shoots, high over the base.
let launchIn = 0;
function launchNighthawk() {
  if (launchIn > 0) return;
  if (cars.empty(myCar)) return hud.toast('⛽❌');
  launchIn = 3;
  hud.toast('3️⃣');
  sounds.tone(440, 440, 0.15, 0.12, 'square');
}
function updateLaunch(dt) {
  if (!launchIn) return;
  if (!myCar || !inHangar(myCar)) return void (launchIn = 0);
  const was = Math.ceil(launchIn);
  launchIn = Math.max(0, launchIn - dt);
  const now = Math.ceil(launchIn);
  if (now === was) return;
  if (now) {
    hud.toast(now === 2 ? '2️⃣' : '1️⃣');
    sounds.tone(440, 440, 0.15, 0.12, 'square');
    return;
  }
  const { x, z } = myCar.pos;
  if (!cars.launch(myCar, x, z)) return hud.toast('🦇❌');
  carCam.yaw = 0;
  sounds.whoosh();
  sounds.boom(0.4);
  effects.sparkle(myCar.pos.x, myCar.pos.y, myCar.pos.z, 30);
  hud.toast('🦇🚀');
  sendCarState();
}

// Change size, if there's room for it (shrinking always fits). Growing up against a wall, you're
// nudged out from it a little (or up onto it), so you only need room nearby.
// (Nearest first, so you're never nudged through a wall when there's room on this side of it.)
const GROW_NUDGES = [];
for (const dy of [0, 1, 2]) for (let dx = -1.5; dx <= 1.5; dx += 0.5) for (let dz = -1.5; dz <= 1.5; dz += 0.5) GROW_NUDGES.push([dx, dy, dz]);
GROW_NUDGES.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
function resize(size) {
  const was = player.size ?? 1;
  if (size > 1 && riding()) return hud.toast('🗻🙅🚗'); // (no growing giant in a vehicle: out first)
  player.size = size;
  if (size <= was || !player.overlapsSomething()) return;
  const p = player.pos, x0 = p.x, y0 = p.y, z0 = p.z;
  for (const [dx, dy, dz] of GROW_NUDGES) {
    p.set(x0 + dx, y0 + dy, z0 + dz);
    if (!player.overlapsSomething()) return;
  }
  p.set(x0, y0, z0);
  player.size = was;
  hud.toast('🧱🙅');
}

function cheat(text) {
  const said = text.toLowerCase().replace(/[^a-z]/g, '');
  if (said === TINY_CODE || said === GIANT_CODE) {
    const want = said === TINY_CODE ? TINY : GIANT;
    resize((player.size ?? 1) === want ? 1 : want);
    sounds.magic();
    hud.addChat({ name: settings.name, color: settings.look?.shirtColor, text });
    return true;
  }
  if (said === NIGHT_CODE) {
    hud.addChat({ name: settings.name, color: settings.look?.shirtColor, text });
    if (!riding() && !rv.inside) {
      sendState(); // (so the server knows just where you're standing)
      net.send({ t: 'hangar' });
    }
    return true;
  }
  if (said !== FLY_CODE) return false;
  canFly = !canFly;
  if (!canFly) stopFlying();
  hud.addChat({ name: settings.name, color: settings.look?.shirtColor, text }); // (as if it was sent)
  return true;
}

function toggleFly() {
  if (riding() || rv.inside || !canFly) return;
  if (inTag()) return noPowersToast();
  player.flying = !player.flying;
  player.vel.y = 0;
}

// No more flying (and down you come).
function stopFlying() {
  canFly = false;
  if (player?.flying) {
    player.flying = false;
    player.vel.y = 0;
  }
}

// ---------- Input ----------

const keys = new Set();
// 🧸 Little Kid Mode (since v1.16): see toddler.js.
const toddler = new Toddler({
  get player() { return player; },
  keys,
  solid: (x, y, z) => world.isSolid(x, y, z),
  riding: () => riding() || !!seated || sleeping,
  vehicle: () => riding(),
  inside: () => !!rv.inside,
  spying: () => !!agency.active,
  canFly: () => canFly,
  menu: () => shopOpen || !!(book?.open || cards?.open || gameUI?.pickerOpen || library?.open || weatherPicker?.open || lunchbox?.open || hopper?.open || palAsk?.open || guardAsk?.open),
  fun: toddlerFun,
  build: toddlerBuild,
  pop: toddlerPop,
  use: () => toddlerUse(),
  mapWarp: () => hud.owned.has(MAPWARP) && (openWarp(), true), // (Map Warp works in Little Kid Mode too: M, then click)
});
// 🧸 Toy builds (shared/toys.js): a left click builds one, a right click on one of yours pops it.
net.on('toy', ({ cells }) => {
  if (!cells?.length) return toddlerFun('hop'); // (no room there)
  for (const c of cells) myToys.add(c.join(','));
  const c = cells[Math.floor(cells.length / 2)];
  effects.sparkle(c[0] + 0.5, c[1] + 1, c[2] + 0.5, 50);
  sounds.magic?.();
});
// A right click: pop the build of yours they're looking at (since v1.25: before, a click on one of
// yours popped it, whichever button). Nothing of theirs there? A hop.
function toddlerPop() {
  if (!player || riding() || rv.inside) return;
  if (target && toddlerUse()) return; // (a right click on a vehicle: in you get; on a person: hello)
  if (target) return toddlerFun('wave'); // (a person, a pet or a car: hello!)
  // Looking at one of yours (anywhere along the way, through a doorway too)?
  let mine = hit && !hit.ground && myToys.has(hit.block.join(',')) ? hit.block : null;
  for (let d = 0.5; !mine && myToys.size && d < 14; d += 0.35) {
    const cell = [Math.floor(eye.x + lookDir.x * d), Math.floor(eye.y + lookDir.y * d), Math.floor(eye.z + lookDir.z * d)];
    if (myToys.has(cell.join(','))) mine = cell;
  }
  if (mine) {
    const [x, y, z] = mine;
    net.send({ t: 'toy_pop', x, y, z });
    effects.sparkle(x + 0.5, y + 0.5, z + 0.5, 40);
    sounds.pop();
    return;
  }
  toddlerFun('hop');
}
// Space (or the ✋ on a touch screen, since v1.29): use what they're looking at, but only the safe
// things: vehicles (since v1.47), doors, seats, teddies, pianos, music blocks, light switches and
// pictures (on land you can build on), pets, farm animals, the Build Park's toys and slides, and
// (since v1.48) everything that earns or spends coins: people, tills, gas pumps, ovens, ripe crops
// and treasures. True if it did something (else it's a hop).
function toddlerUse() {
  if (!player || riding() || seated || sleeping || sliding || rv.inside) return false;
  // A vehicle: straight into the driver's seat (the RV's and the Chinook's too), or a passenger's.
  // (One that's for sale: buy it?)
  if (target?.car) return requestEnter(target.car), true;
  if (target?.npc) return net.send({ t: 'npc_talk', id: target.npc.id }), true;
  if (target?.pet) return petThePet(target), true;
  const farmAnimal = farmAnimals.aimed(camera);
  if (farmAnimal) return net.send({ t: 'farm_pet', kind: farmAnimal.kind, i: farmAnimal.i }), true;
  if (target) return false;
  const toy = contraptions.pick(camera.position, lookDir, hit && !hit.ground ? camera.position.distanceTo(new THREE.Vector3(hit.block[0] + 0.5, hit.block[1] + 0.5, hit.block[2] + 0.5)) + 0.5 : 7);
  if (toy && toy.type !== 'rocket') return playWith(toy), true;
  // A door: the nearest one along the way (an open one has swung aside, so you're looking straight
  // through the doorway, not at it), before whatever's behind it.
  const upTo = Math.min(4, hit && !hit.ground ? hit.distance + 0.3 : 4);
  for (let d = 0.4; d < upTo; d += 0.3) {
    const dx = Math.floor(eye.x + lookDir.x * d), dy = Math.floor(eye.y + lookDir.y * d), dz = Math.floor(eye.z + lookDir.z * d);
    if (shapeOf(world.get(dx, dy, dz)) !== 'door' || agency.lockedDoor(dx, dy, dz)) continue;
    toggleDoor(dx, dy, dz);
    return true;
  }
  if (!hit || hit.ground || hit.part === 'floor') return false;
  const [x, y, z] = hit.block, v = hit.value, def = BLOCKS[blockId(itemOf(v))];
  const mine = canBuildAt(x, z);
  if (switchable(v) && mine) return setBlock(x, y, z, toggleLight(v)) && sounds.click(), true;
  if (def?.seat) return sitOn(x, y, z, itemOf(v)), true;
  if (def?.hug) return hugTeddy(x, y, z), true;
  if (def?.piano) return playPiano(x, y, z), true;
  if (def?.music && mine) return changeNote(x, y, z, v), true;
  if (def?.shape === 'picture' && mine) return nextPicture(x, y, z, v), true;
  if (BLOCKS[blockId(v)]?.slide) return startSlide(x, y, z), true;
  // Coins: a till, a gas pump, the pizza oven, a ripe crop, the castle's treasures.
  if (def?.shop) return openShop(storeAt(x, z)), true;
  if (def?.gasPump) return usePump(x, y, z), true;
  if (def?.oven) return net.send({ t: 'job' }), true;
  if (isCrop(v) && cropStage(v) >= CROP_RIPE) return net.send({ t: 'harvest', x, y, z }), true;
  const treasure = castlePlace ? castlePlace.treasures.findIndex(t => t[0] === x && t[1] === y && t[2] === z) : -1;
  if (treasure >= 0) return net.send({ t: 'treasure', i: treasure }), true;
  return false;
}
// A left click: build something. Mostly a whole building; now and then a little toy.
function toddlerBuild() {
  if (!player || riding() || rv.inside) return;
  if (target) return toddlerFun('wave'); // (a person, a pet or a car: hello!)
  const little = Math.random() < 0.25;
  // Where it goes: where they're looking (if it's not right on top of them), or just ahead.
  let x, y, z;
  if (hit?.place && hit.distance > 2.5) [x, y, z] = hit.place;
  else {
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    x = Math.floor(player.pos.x + fx * 3.5);
    y = Math.floor(player.pos.y + 0.01);
    z = Math.floor(player.pos.z + fz * 3.5);
  }
  net.send({ t: 'toy_build', x, y, z, yaw: player.yaw, little });
  sounds.place?.();
  effects.sparkle(x + 0.5, y + 0.5, z + 0.5, 12);
}
function toddlerFun(kind) {
  if (!player || riding()) return;
  const { x, y, z } = player.pos;
  if (kind === 'hop') {
    toddler.hop();
    effects.sparkle(x, y + 0.4, z, 10);
  } else if (kind === 'wave') {
    emote('wave');
    effects.sparkle(x, y + 1.8, z, 16);
  } else if (kind === 'dance') {
    emote('dance');
  } else if (kind === 'hearts') {
    effects.heartsAt(x, y + 2, z, 8);
    sounds.magic?.();
  } else {
    effects.sparkle(x, y + 1.4, z, 30);
    sounds.pop();
  }
}
// ---------- 📐 Blueprints (since v1.19) ----------
// Hold one (bought from Architect Archie at the Build Park) and an outline shows where the whole
// building will go: its front where you're looking (or just ahead). Click and up it goes (the
// server builds it: blueprint in game.js, the designs are in shared/toys.js).
const blueprintBox = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5)),
  new THREE.LineBasicMaterial({ color: 0x40c4ff, transparent: true, opacity: 0.9, depthTest: false }),
);
blueprintBox.renderOrder = 11;
blueprintBox.visible = false;
scene.add(blueprintBox);
const bpSpot = [0, 0, 0];
function blueprintSpot() {
  if (hit?.place && hit.distance > 3) {
    bpSpot[0] = hit.place[0];
    bpSpot[1] = hit.place[1];
    bpSpot[2] = hit.place[2];
  } else {
    bpSpot[0] = Math.floor(player.pos.x - Math.sin(player.yaw) * 4);
    bpSpot[1] = Math.floor(player.pos.y + 0.01);
    bpSpot[2] = Math.floor(player.pos.z - Math.cos(player.yaw) * 4);
  }
  // (Down onto whatever's under it, like the server does.)
  for (let i = 0; i < 8 && bpSpot[1] > 0 && !world.isSolid(bpSpot[0], bpSpot[1] - 1, bpSpot[2]); i++) bpSpot[1]--;
  return bpSpot;
}
function updateBlueprint() {
  const id = SHOP_TOOLS[hud.item]?.blueprint;
  blueprintBox.visible = !!(id && locked && !riding() && !toddler.on && player);
  if (!blueprintBox.visible) return;
  const [x, y, z] = blueprintSpot(), [a0, a1, y0, y1, b0, b1] = designSize(BLUEPRINTS[id][0]), [sx, sz, ax, az] = designAxes(player.yaw);
  // (The corners, turned the way you're facing.)
  const xa = x + a0 * sx + b0 * ax, xb = x + a1 * sx + b1 * ax, za = z + a0 * sz + b0 * az, zb = z + a1 * sz + b1 * az;
  blueprintBox.position.set(Math.min(xa, xb), y + y0, Math.min(za, zb));
  blueprintBox.scale.set(Math.abs(xb - xa) + 1, y1 - y0 + 1, Math.abs(zb - za) + 1);
}
function useBlueprint(item) {
  const [x, y, z] = blueprintSpot();
  net.send({ t: 'blueprint', item, x, y, z, yaw: player.yaw });
  sounds.swing();
}
net.on('blueprint_built', ({ n, at, wait }) => {
  if (!n) return hud.toast(wait ? '📐⏳' : '📐🚫'); // (too soon, or no room there)
  sounds.magic?.();
  if (at) effects.sparkle(at[0] + 0.5, at[1] + 2, at[2] + 0.5, 60);
  hud.toast('📐✨');
});

function setToddler(on, quiet = false) {
  if (on === toddler.on) return;
  toddler.set(on);
  settings.toddler = on;
  saveSettings();
  for (const b of document.querySelectorAll('.toddler-toggle')) showToddlerButton(b);
  if (!quiet) hud?.toast(on ? (riding() && !touch ? '🧸✅ E 🚪' : '🧸✅') : '🧸👋');
}
// The switch (on the menu and the pause screen): a tap turns it on; turning it off is
// press-and-hold (a toddler can't do it by accident).
function showToddlerButton(b) {
  b.classList.toggle('on', toddler.on);
  b.innerHTML = toddler.on ? '🧸 LITTLE KID MODE: ON<small>✋ hold to turn off</small>' : '🧸 LITTLE KID MODE<small>for little ones: easy, nothing breaks</small>';
}
for (const b of document.querySelectorAll('.toddler-toggle')) {
  let timer = null;
  const stop = () => {
    clearTimeout(timer);
    timer = null;
    b.classList.remove('holding');
  };
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    if (!toddler.on) return setToddler(true);
    b.classList.add('holding');
    timer = setTimeout(() => {
      stop();
      setToddler(false);
    }, 1500);
  });
  b.addEventListener('click', e => e.stopPropagation());
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
  showToddlerButton(b);
}
if (settings.toddler) {
  toddler.set(true);
  for (const b of document.querySelectorAll('.toddler-toggle')) showToddlerButton(b);
}
// How fast the mouse turns you in Little Kid Mode (its own slider, on its pause screen).
toddler.sens = Number.isFinite(settings.toddlerSens) ? settings.toddlerSens : toddler.sens;
$('toddler-sens').value = toddler.sens;
$('toddler-sens').addEventListener('input', e => {
  toddler.sens = settings.toddlerSens = Number(e.target.value);
  saveSettings();
});
// And how fast you go (since v1.66).
toddler.speed = Number.isFinite(settings.toddlerSpeed) ? Math.max(1, Math.min(2, settings.toddlerSpeed)) : toddler.speed;
$('toddler-speed').value = toddler.speed;
$('toddler-speed').addEventListener('input', e => {
  toddler.speed = settings.toddlerSpeed = Number(e.target.value);
  saveSettings();
});
// (Paused in Little Kid Mode: a click anywhere plays again.)
$('pause').addEventListener('click', e => {
  if (!toddler.on || e.target.closest('.toddler-toggle, .toddler-only')) return;
  goFullscreen();
  lock();
});
const noKeys = new Set();
const mouse = new Set();
let useCooldown = 0;

window.addEventListener('keydown', e => {
  if (!inGame || hud.chatOpen || editorOpen || galleryOpen || signOpen || askOpen) return;
  if (warpOpen) {
    // (The Map Warp map: Esc or M closes it.)
    if (e.code === 'Escape' || e.code === 'KeyM') closeWarp();
    return;
  }
  if (mystery.key(e)) return; // (a mystery's scene: on to the next line, or skip it)
  if (toddler.key(e)) return; // (Little Kid Mode: only walking, hopping and fun: no menus)
  if (guestPanel) {
    if (e.code === 'Escape') closeGuestList(false);
    return;
  }
  if (builderUI?.open) {
    if (e.code === 'Escape') builderUI.close();
    return;
  }
  if (garage?.isOpen) {
    if (e.code === 'Escape') garage.close();
    return;
  }
  if (petMenu?.open) {
    if (e.code === 'Escape') petMenu.close();
    return;
  }
  if (cards?.open) {
    if (e.code === 'Escape') cards.close();
    return;
  }
  if (gameUI?.pickerOpen) {
    if (e.code === 'Escape') gameUI.closePicker();
    return;
  }
  if (chinookUI?.open) {
    if (e.code === 'Escape' || e.code === 'KeyG') chinookUI.close();
    return;
  }
  if (library?.open) {
    library.key(e);
    return;
  }
  if (weatherPicker?.open) {
    if (e.code === 'Escape') weatherPicker.close();
    return;
  }
  if (lunchbox?.open) {
    if (e.code === 'Escape' || e.code === 'KeyL') lunchbox.close();
    return;
  }
  if (hopper?.open) return hopper.key(e);
  if (palAsk?.open) {
    if (e.code === 'Escape') palAsk.close();
    return;
  }
  if (guardAsk?.open) return; // (answer it with the buttons)
  if (elevators.panel) {
    elevators.panelKey(e);
    return;
  }
  if (agency.keydown(e)) {
    e.preventDefault();
    keys.clear();
    return;
  }
  if (shopOpen) {
    if (e.code === 'Escape' || e.code === 'KeyE') shop.close();
    return;
  }
  if (book?.open) {
    if (e.code === 'Escape' || e.code === 'KeyJ' || e.code === 'KeyE') book.close();
    return;
  }
  if (familyEdit) {
    if (e.code === 'Escape' && !editorOpen) closeFamily(false);
    return;
  }
  if (e.code === 'KeyJ' && inGame && !inventoryOpen) {
    book.show();
    return;
  }
  if (e.code === 'KeyL' && inGame && !inventoryOpen) {
    openLunchbox();
    return;
  }
  if (inventoryOpen) {
    if (e.code === 'Escape') {
      saveSettings();
      toggleInventory(false);
      return;
    }
    if (hud.inventoryKey(e)) {
      saveSettings();
      return;
    }
  }
  if (e.code === 'KeyE') {
    if (rv.inside) stepOutside();
    else if (riding()) hopOut();
    else if (locked && useRope()) return;
    else if (target?.car?.spec.walkIn && locked) enterRV(target.car);
    else if (target?.car && locked) requestEnter(target.car);
    else toggleInventory(!inventoryOpen);
    return;
  }
  if (!locked) return;
  // (Ctrl is crouch: stop Ctrl+S, Ctrl+D and friends from opening browser windows.)
  if (['Space', 'Tab', 'ControlLeft', 'ControlRight'].includes(e.code) || e.ctrlKey || e.metaKey) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyM') {
    if (hud.item === MAPWARP) openWarp(); // (holding Map Warp: the map to warp with)
    else minimap?.toggle(); // (the big map)
    return;
  }
  if (e.code === 'KeyN') return showRides(!settings.rides);
  if (e.code === 'KeyK' && familyAlong) return callFamily(false);
  if (e.code === 'Space') capeTap();
  keys.add(e.code);
  if (vanSleep && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(e.code)) {
    keys.delete(e.code);
    wakeInVan();
    return;
  }
  if ((sleeping || seated) && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(e.code)) {
    // Get up (once you've finished getting in).
    if (!move) {
      wakeUp();
      standUp();
    }
    return;
  }

  if (e.code === 'KeyT' || e.code === 'Enter') {
    e.preventDefault();
    keys.clear();
    hud.openChat();
  } else if (e.code.startsWith('Digit') && e.code !== 'Digit0') {
    hud.select(Number(e.code.slice(5)) - 1);
    saveSettings();
  } else if (e.code === 'KeyV') {
    if (riding()) carView = (carView + 1) % 3;
    else viewMode = (viewMode + 1) % 3;
    danceView = 0;
  } else if (e.code === 'KeyF') {
    toggleFly();
  } else if (e.code === 'KeyR') {
    respawn();
  } else if (e.code === 'KeyX' && riding()) {
    hopOut();
  } else if (e.code === 'KeyX') {
    if (hud.nextStyle(e.shiftKey ? -1 : 1) !== null) saveSettings();
    else if (hud.item === CLAIM) hud.toast('🏖️ With a Vacation Flag from the Luxe Store, X switches the Land Flag to vacation land.');
  } else if (e.code === 'KeyH' && myCar) {
    honk();
  } else if (e.code === 'KeyU' && myCar) {
    unstuck();
  } else if (e.code === 'KeyG') {
    if (chinookHere()) openChinook();
    else if (myCar) carSpecial();
    else if (!myRide && golfUI.press(player)) {
      // (mini golf: the ball, the power meter, the putt)
    } else if (!myRide) emote('dance');
  } else if (e.code === 'KeyB' && rv.inside) {
    rvSleep();
  } else if (e.code === 'KeyB' && !riding()) {
    emote('wave');
  } else if (e.code === 'KeyB' && bedVehicle()) {
    sleepInVan();
  } else if (e.code === 'KeyQ' && !riding()) {
    hud.select(hud.prevSelected ?? 0);
    saveSettings();
  } else if (e.code === 'KeyP') {
    takePhoto();
  } else if (e.code === 'KeyH' && !myCar) {
    toggleHud();
  } else if (e.code === 'KeyZ' && !riding()) {
    undo();
  }
});
// Closing the browser (or the tab, or switching away on a tablet): tell the game exactly where
// we are right now, so next time we start right here (after picking a character on the menu).
function leavingPage() {
  if (!inGame || idle.kicked || noResume) return;
  sendState();
  net.checkpoint();
}
window.addEventListener('pagehide', leavingPage);
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && leavingPage());
window.addEventListener('keyup', e => {
  keys.delete(e.code);
  toddler.keyUp(e);
});
window.addEventListener('blur', () => {
  keys.clear();
  mouse.clear();
});

// Turning your head (or the camera, in a vehicle) with the mouse or a finger.
function lookBy(dx, dy) {
  if (mystery.busy) return; // (a scene: the camera's the scene's)
  const sens = 0.0022 * settings.sensitivity;
  if (toddler.on && !riding()) return player.look(toddler.look(dx), toddler.tilt(dy), sens); // (gently, and only a little up and down)
  if (riding()) {
    carCam.yaw -= dx * sens;
    carCam.pitch = Math.max(-1.2, Math.min(0.5, carCam.pitch - dy * sens));
  } else {
    player.look(dx, dy, sens);
  }
}
document.addEventListener('mousemove', e => {
  if (locked && !touch) lookBy(e.movementX, e.movementY);
});

// ---------- Phone controls ----------

const touch = IS_TOUCH ? new TouchControls({
  look: (dx, dy) => locked && lookBy(dx * 2.3, dy * 2.3),
  tap: () => {
    if (!locked || hud.chatOpen) return;
    if (myCar) {
      if (!myCar.spec.flying) honk();
    } else if (!myRide) {
      useItem();
      useCooldown = hud.item === HAMMER ? 0.25 : 0.28;
    }
  },
  // Holding a finger still keeps hammering.
  hold: () => {
    if (locked && !riding() && !rodOut && (hud.item === HAMMER || (hud.item === WRENCH && target?.car)) && useCooldown <= 0) {
      useItem();
      useCooldown = hud.item === WRENCH ? 0.3 : 0.25;
    } else if (locked && !riding() && hud.item === BUBBLES) {
      blowBubbles(1 / 30);
    }
  },
  interact: () => {
    if (!locked) return;
    if (riding()) hopOut();
    else interact();
  },
  flyToggle: () => toggleFly(),
  pause: () => unlock(),
  items: () => toggleInventory(true),
  camera: () => {
    if (riding()) carView = (carView + 1) % 3;
    else viewMode = (viewMode + 1) % 3;
    danceView = 0;
  },
  chat: () => {
    keys.clear();
    hud.openChat();
  },
  dance: () => (myCar ? carSpecial() : !riding() && !golfUI.press(player) && emote('dance')),
  sleep: () => sleepInVan(),
  unstuck: () => unstuck(),
}) : null;
if (touch) {
  document.body.classList.add('touch');
  $('sensitivity').parentElement.firstChild.textContent = 'Look sensitivity ';
}
canvas.addEventListener('mousedown', e => {
  if (!locked) return;
  if (mystery.next()) return; // (a mystery's scene: on to the next line)
  if (myCar) {
    if (!myCar.spec.flying) honk();
    return;
  }
  if (myRide) return;
  if (toddler.click(e.button)) return; // (Little Kid Mode: hold to walk, click to build a toy)
  mouse.add(e.button);
  if (e.button === 1) {
    e.preventDefault();
    pickBlock();
  } else if (e.button === 2) {
    interact();
  } else {
    useItem();
    useCooldown = hud.item === HAMMER ? 0.25 : 0.28;
  }
});
window.addEventListener('mouseup', e => {
  mouse.delete(e.button);
  if (e.button === 0) player?.letGoWeb(); // (🕸️ let go of the web: fly on!)
  toddler.release();
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('wheel', e => {
  if (!locked || hud.chatOpen || riding() || !e.deltaY || toddler.on) return;
  if (!wandWheel(Math.sign(e.deltaY))) hud.select(hud.selected + Math.sign(e.deltaY));
}, { passive: true });

// ---------- Emotes and fun ----------

function emote(kind) {
  myBody.emote(kind);
  net.send({ t: 'emote', kind });
  if (kind === 'dance') {
    if (onDanceFloor(player.pos)) {
      sounds.party();
      myBody.dance = 8;
      hud.toast('🪩 Dance party!');
    } else {
      sounds.tune();
    }
    // Turn the camera around so you can see yourself dance. (Not in Little Kid Mode: that would
    // be confusing, walking along.)
    if (viewMode === 0 && !toddler.on) {
      viewMode = 2;
      danceView = myBody.dance;
    }
  }
}

// Every vehicle's horn has its own note.
function hornPitch(car) {
  return { police: 1.06, monster: 0.95, dump: 0.88, rv: 1.05, pickup: 0.88, camper: 0.94, boat: 1 }[car.kind] ?? 0.92 + ((car.id * 0.618) % 1) * 0.16;
}

// Big trucks have air horns, boats a foghorn; everything else a two-tone car horn.
function hornStyle(car) {
  return car.kind === 'boat' ? 'boat' : car.kind === 'dump' || car.kind === 'monster' || car.kind === 'rv' || car.kind === 'borer' ? 'air' : 'car';
}

// G while driving: the police car's siren, the camper van's pop-up roof, the dump truck's bed.
function carSpecial() {
  if (inHangar(myCar)) return launchNighthawk();
  if (myCar.spec.stealth) {
    // The Nighthawk's special trick: gone! Nobody can see it, and it flies much faster (for a bit).
    if (!cars.toggleCloak(myCar)) return hud.toast(myCar.onGround ? '👻 🛫' : `👻 ⏳ ${Math.round((myCar.charge ?? 1) * 100)}%`);
    if (myCar.cloaked) sounds.whoosh();
    else sounds.click();
    effects.sparkle(myCar.pos.x, myCar.pos.y, myCar.pos.z, 30);
    hud.toast(myCar.cloaked ? '👻 🚀' : '👀');
    return;
  }
  if (myCar.spec.plane) {
    // The landing gear: up and in once you're flying (and it drops by itself when you land).
    if (myCar.onGround) return hud.toast('🛬');
    myCar.gearUp = !myCar.gearUp;
    sounds.click();
    hud.toast(myCar.gearUp ? '🛞⬆️' : '🛞⬇️');
    return;
  }
  const special = myCar.kind === 'police' ? 'siren' : myCar.spec.special;
  if (!special) return;
  if (special === 'bore') {
    // The tunnel borer: level, then sloping down, then up (and level again).
    myCar.mode = myCar.mode === 0 ? -1 : myCar.mode === -1 ? 1 : 0;
    sounds.click();
    hud.toast(`⛏️ ${borerIcon(myCar)}`);
    return;
  }
  // (A fire truck: lights and siren, then the hose too, then off.)
  myCar.siren = special === 'hose' ? (myCar.siren + 1) % 3 : myCar.siren ? 0 : 1;
  if (special === 'hose') hud.toast(['🚒', '🚨', '🚨💦'][myCar.siren]);
  sounds.click();
  if (special === 'roof') hud.toast(myCar.siren ? '⛺ Pop! The roof is up.' : '⛺ Roof down. Ready to drive!');
  if (special === 'awning') hud.toast(myCar.siren ? '⛱️ The awning rolls out. Time to relax!' : '⛱️ Awning rolled up. Ready to drive!');
  if (special === 'tip' && myCar.siren) dumpLoad(myCar);
  if (special === 'stop') hud.toast(myCar.siren ? '🛑 STOP!' : '🚌 ➡');
}

// The tunnel borer dug its way along (see Cars.driveBorer): out they go here straight away, and
// the server hears about them with the borer's next move.
const borePending = [];
let boreFx = 0;
function bored(cells) {
  for (const [x, y, z] of cells) {
    if (y === -1) setHoleHere(x, z, true);
    else if (world.setTunnel(x, y, z, true)) ground.tunnelChanged(x, y, z);
  }
  borePending.push(...cells);
  const now = performance.now();
  if (now - boreFx < 150) return;
  boreFx = now;
  const [x, y, z] = cells[cells.length >> 1];
  particles.burst(x, y, z, blockMaterial(materials, earthAt(y) === 'stone' ? STONE_BLOCK : DIRT_BLOCK), 4);
  sounds.crack();
}

const borerIcon = car => ({ '-1': '⬇️', 0: '➡️', 1: '⬆️' })[car.mode || 0];

// The dump truck: drive under the chute at Big Rock Quarry to fill it with dirt, then tip it
// out (G) anywhere you're allowed to build: a big heap of dirt behind the truck. (Z undoes it.)
let loadTimer = 0;
function dumpLoad(car) {
  if (!car.loaded) {
    hud.toast(underChute(car) ? '🪨 Hold still under the chute to load up!' : '🚚 The bed is empty! Load up under the chute at Big Rock Quarry (out east).');
    return;
  }
  const [bx, , bz] = toWorld([0, 0, car.spec.length / 2 + 1.7], car.pos.x, car.pos.y, car.pos.z, car.h);
  const cx = Math.floor(bx), cz = Math.floor(bz), base = Math.floor(car.pos.y + 0.3);
  const changes = [];
  for (const [dx, dz, h] of [[0, 0, 3], [1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [2, 0, 1], [-2, 0, 1], [0, 2, 1]]) {
    const x = cx + dx, z = cz + dz;
    // On whatever's there (the ground, or the top of something low).
    let y = base + 2;
    while (y > 0 && !world.isSolid(x, y - 1, z)) y--;
    if (y > base + 2) continue;
    for (let k = 0; k < h; k++) {
      const v = world.get(x, y + k, z);
      if (v && !isReplaceable(v)) break;
      changes.push([x, y + k, z, DIRT]);
    }
  }
  if (!changeMany(changes, 'dirt dump')) return;
  car.loaded = false;
  for (let i = 0; i < 8; i++) effects.smokePuff(bx + (Math.random() - 0.5) * 2, car.pos.y + 1, bz + (Math.random() - 0.5) * 2, 0.3);
  sounds.crash(0.4);
  hud.toast('🚚 Whoosh! A big heap of dirt. (Z takes it back)');
}

const underChute = car => Math.abs(car.pos.x - CHUTE.x) < 3.5 && Math.abs(car.pos.z - CHUTE.z) < 3.5;
function updateDumpTruck(dt) {
  if (myCar?.spec.special !== 'tip' || myCar.loaded || !underChute(myCar) || Math.abs(myCar.speed) > 1 || myCar.siren) {
    loadTimer = 0;
    return;
  }
  loadTimer += dt;
  if (Math.random() < dt * 20) effects.splash(CHUTE.x + 0.5 + (Math.random() - 0.5), CHUTE.y, CHUTE.z + 0.5 + (Math.random() - 0.5), [0.45, 0.32, 0.2]);
  if (loadTimer > 1.5) {
    myCar.loaded = true;
    loadTimer = 0;
    sounds.crash(0.5);
    hud.toast('🪨 Loaded up with dirt! Drive anywhere you can build and press G to dump it.');
  }
}

// ---------- Owning a vehicle ----------
// Buy one at BuildZone Motors (or a board or bike at Sporty Sam's) to keep it. The town's own are
// for everyone (since v0.95 the Land Flag can't claim them; ones claimed before then are still
// yours). Your vehicles: ⏸ 🔑 My vehicles, to sell one (or give it back) from anywhere.

const myVehicles = () => [...cars.list.values()].filter(c => c.owner && nameKey(c.owner) === nameKey(settings.name));

function claimVehicleClick(car) {
  if (car.owner && nameKey(car.owner) !== nameKey(settings.name)) return hud.toast(`🔑 ${car.owner}`);
  if (car.owner) return openGarage();
  hud.toast('🚗🪙 BuildZone Motors');
}

garage = new Garage({
  list: () => myVehicles().map(c => ({ id: c.id, name: c.spec.name, color: c.color, where: whereVehicle(c), sell: sellPrice(c.paid), busy: !!c.driver || c.passengers?.length > 0 })),
  sell: id => net.send({ t: 'car_sell', id }),
  giveBack: id => net.send({ t: 'car_unclaim', id }),
  find: id => {
    garage.close();
    findVehicle(id);
  },
  onClose: () => {
    updateOverlays();
    if (inGame) lock();
  },
  click: () => sounds.click(),
});
function openGarage() {
  garage.open();
  unlock();
  updateOverlays();
}
$('pause-garage').addEventListener('click', openGarage);

// 👷 Builders for hire (since v1.44): the menu, the outline where a building will go, how it's going.
builderUI = new BuilderUI(scene, {
  claims: () => claims,
  me: () => settings.name,
  coins: () => wallet.coins,
  colors: () => minimap?.colors || [],
  blockAt: (x, y, z) => world.get(x, y, z),
  net,
  sounds,
  ask,
  toast: text => hud?.toast(text),
  guide: spot => findSpot(spot),
  onChange: () => showTodo(),
  onOpen: () => {
    unlock();
    updateOverlays();
  },
  onClose: () => {
    updateOverlays();
    if (inGame) lock();
  },
});
net.on('site', msg => builderUI.set(msg));
net.on('hired', msg => builderUI.answer(msg));
net.on('builders_open', () => !toddler.on && builderUI.show()); // (Little Kid Mode: just a hello, like the guest list and the family)
$('pause-builders').addEventListener('click', () => builderUI.show());

// Where your own vehicles are, from here: "Camper Van 85 m north-east".
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
function whereVehicle(c) {
  const dx = c.pos.x - player.pos.x, dz = c.pos.z - player.pos.z, d = Math.hypot(dx, dz);
  if (d < 6) return 'right here';
  return `${Math.round(d)} m ${DIRS[(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8]}`;
}
function whereMyVehicles() {
  return myVehicles().map(c => `${c.spec.name} ${whereVehicle(c)}`).join(' · ');
}

// 🔑 Find your vehicle (since v1.31): a row in the 📋 To do list with an arrow and how far, and a
// beam of light over it, till you get there. It comes up when you buy one (an airplane waits out
// on the airport's apron, a long way from the hangar's counter), or from 🧭 in 🔑 My vehicles.
let finding = null; // (the vehicle's id)
const findRow = document.createElement('div');
findRow.className = 'todo-row hidden';
findRow.dataset.row = 'find';
findRow.innerHTML = '<span class="todo-icon">🔑</span><span class="todo-body"><span class="todo-what"></span>'
  + '<span class="todo-sub"><span class="todo-arrow">⬆</span><span class="todo-far"></span></span></span>'
  + '<button class="todo-quit" title="Stop showing the way">✕</button>';
const findIcon = findRow.querySelector('.todo-icon');
let findingSpot = null; // (or a spot, not a vehicle: { x, z, icon, what })
const [findArrow, findFar] = ['.todo-arrow', '.todo-far'].map(sel => findRow.querySelector(sel));
findRow.querySelector('.todo-quit').addEventListener('click', () => stopFinding());
$('todo').append(findRow);
const findBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 60, 12, 1, true).translate(0, 30, 0),
  new THREE.MeshBasicMaterial({ color: 0x66e0ff, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false }));
findBeam.visible = false;
scene.add(findBeam);
function findVehicle(id, bought = false) {
  const car = cars.list.get(id);
  if (!car) return;
  finding = id;
  findingSpot = null;
  findIcon.textContent = '🔑';
  findRow.querySelector('.todo-what').textContent = `Find your ${bought ? 'new ' : ''}${car.spec.name}`;
  findRow.classList.remove('hidden');
  showTodo();
}
// The same, to a spot (where the road to your gas pump stops).
function findSpot(spot) {
  finding = null;
  findingSpot = spot;
  findIcon.textContent = spot.icon;
  findRow.querySelector('.todo-what').textContent = spot.what;
  findRow.classList.remove('hidden');
  showTodo();
}
function stopFinding() {
  findingSpot = null;
  finding = null;
  findBeam.visible = false;
  findRow.classList.add('hidden');
  showTodo();
}
function updateFinding() {
  if (findingSpot) {
    // (It stays till the road's built, or ✕: the beam just gets out of the way.)
    const d = pointTo(findArrow, findFar, findingSpot.x, findingSpot.z, player, camera, 5);
    findBeam.visible = d > 6;
    findBeam.position.set(findingSpot.x, 0, findingSpot.z);
    return;
  }
  if (finding === null) return;
  const car = cars.list.get(finding);
  if (!car || myCar === car) return stopFinding();
  const d = pointTo(findArrow, findFar, car.pos.x, car.pos.z, player, camera, 5);
  findBeam.visible = d > 8;
  findBeam.position.copy(car.pos);
  if (d < 5) {
    effects.sparkle(car.pos.x, car.pos.y + car.spec.height, car.pos.z, 30);
    sounds.coin();
    stopFinding();
  }
}
net.on('car_find', ({ id, bought }) => findVehicle(id, !!bought));

net.on('car_owner', ({ id, owner, price, paid }) => {
  const car = cars.list.get(id);
  if (!car) return;
  car.paid = paid || 0;
  cars.setOwner(car, owner, price ?? car.price);
  if (owner && nameKey(owner) === nameKey(settings.name)) {
    sounds.coin();
    effects.sparkle(car.pos.x, car.pos.y + car.spec.height, car.pos.z, 24);
  }
});

// Given back to the town: it's off (the town has its own already).
net.on('car_gone', ({ id }) => {
  const car = cars.list.get(id);
  if (!car) return;
  effects.sparkle(car.pos.x, car.pos.y + 1, car.pos.z, 30);
  for (let i = 0; i < 6; i++) effects.smokePuff(car.pos.x + (Math.random() - 0.5) * 2, car.pos.y + 0.5, car.pos.z + (Math.random() - 0.5) * 2, 0.3);
  cars.remove(id);
});

function honk() {
  sounds.horn(1, hornPitch(myCar), hornStyle(myCar));
  net.send({ t: 'horn' });
}

function launchFirework() {
  let x, y, z;
  if (hit) {
    [x, y, z] = hit.place;
    x += 0.5;
    z += 0.5;
  } else {
    x = player.pos.x - Math.sin(player.yaw) * 4;
    y = player.pos.y;
    z = player.pos.z - Math.cos(player.yaw) * 4;
  }
  const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
  const seed = Math.random();
  if (!fireworks.launch(x, y, z, color, seed)) {
    hud.toast('🎆 The sky is full of fireworks! Wait a moment.');
    return;
  }
  sounds.launch(1);
  net.send({ t: 'fx', kind: 'firework', x, y, z, color, seed });
}

function throwBall() {
  ball.throw(eye, lookDir);
  sounds.swing();
  if (myBody.pet) setTimeout(() => sounds.pet(myBody.pet?.kind), 250);
}

// Everything the ball can bounce off: blocks, railings, cars and people (including you,
// once it's out of your hand).
function ballBoxes(r) {
  const out = [];
  for (let x = Math.floor(r[0]); x <= Math.floor(r[3]); x++)
    for (let y = Math.floor(r[1]) - 1; y <= Math.floor(r[4]); y++)
      for (let z = Math.floor(r[2]); z <= Math.floor(r[5]); z++) world.cellBoxes(x, y, z, out);
  const people = [...avatars.list.values()].filter(a => !a.seat && !a.lying).map(a => a.pos);
  if (ball.age > 0.4 && !riding()) people.push(player.pos);
  for (const p of people) out.push([p.x - 0.3, p.y, p.z - 0.3, p.x + 0.3, p.y + 1.8, p.z + 0.3]);
  for (const b of cars.boxes()) if (b[0] < r[3] && b[3] > r[0] && b[1] < r[4] && b[4] > r[1] && b[2] < r[5] && b[5] > r[2]) out.push(b);
  out.push(...contraptions.boxes(r)); // (basketball backboards)
  return out;
}

// Rays against pets (yours and everyone else's).
function petRaycast(origin, dir, max) {
  let best = null;
  const check = avatar => {
    const p = avatar.pet;
    if (!p || !p.group.visible) return;
    const c = p.pos.clone();
    c.y += p.kind === 'dragon' ? 1.1 : 0.35;
    const oc = origin.clone().sub(c);
    const b = oc.dot(dir), disc = b * b - (oc.lengthSq() - 0.45 * 0.45);
    if (disc < 0) return;
    const t = -b - Math.sqrt(disc);
    if (t > 0 && t < max && (!best || t < best.distance)) best = { pet: p, avatar, distance: t, point: c };
  };
  check(myBody);
  for (const a of avatars.list.values()) check(a);
  return best;
}

// ---------- Your pet's menu: tricks and hats ----------

let myTricks = {}; // how many tries at each trick (from the server)
let petTarget = null;
petMenu = new PetMenu({
  onPet: () => petTarget && petThePet(petTarget),
  onTrick: trick => {
    if (!trick) return hud.toast('🦴❓ 🛍️🐾'); // (practicing needs Pet Treats, from the Pet Shop)
    net.send({ t: 'trick', trick });
  },
  onHat: hat => {
    settings.look = { ...settings.look, petHat: hat };
    saveSettings();
    myBody.setLook(settings.look);
    if (inGame) net.send({ t: 'look', look: settings.look });
    sounds.pop();
  },
  onClose: () => {
    lock();
    updateOverlays();
  },
});

function openPetMenu(t) {
  petTarget = t;
  keys.clear();
  unlock();
  petMenu.show({ tricks: myTricks, treats: hud.item === TREATS && hud.usable(TREATS), owned: hud.owned, hat: settings.look.petHat || 'none' });
  updateOverlays();
}

// ---------- Builder Bea's picture cards (build challenges) ----------

cards = new ChallengeCards({
  onCheck: () => net.send({ t: 'challenges' }),
  onClose: () => {
    lock();
    updateOverlays();
  },
});
net.on('challenges', msg => {
  if (!cards.open) {
    keys.clear();
    unlock();
  }
  cards.show(msg);
  updateOverlays();
  if (msg.won?.length) {
    sounds.coin();
    effects.sparkle(player.pos.x, player.pos.y + 1, player.pos.z, 40);
    hud.toast(`🏗️ ${'⭐'.repeat(msg.won.length)} 🪙`);
  }
});

// ---------- Coach Kai's games: tag and hide-and-seek ----------

gameUI = new GameUI({
  onPick: kind => net.send({ t: 'game_start', kind }),
  onQuit: () => net.send({ t: 'game_quit' }),
  onClose: () => {
    lock();
    updateOverlays();
  },
});
net.on('games_open', () => {
  keys.clear();
  unlock();
  gameUI.openPicker();
  updateOverlays();
});
// Who's it (or seeking): a red ring and 👉 (or 👀) over them, for everyone to see.
function markGame() {
  const s = gameUI.state;
  const markOf = id => (!s || s.phase === 'over' ? null : s.kind === 'tag' ? (s.it === id ? 'it' : null) : s.seeker === id ? 'seeker' : null);
  myBody.setGameMark(markOf(myId));
  for (const [id, a] of avatars.list) a.setGameMark(markOf(id));
  for (const [id, a] of npcs) a.setGameMark(markOf(id));
}
net.on('game', msg => {
  const was = gameUI.state;
  gameUI.set(msg, myId);
  markGame();
  const s = gameUI.state;
  if (!s || !gameUI.playing) return;
  if (!was || was.kind !== s.kind || (was.phase !== s.phase)) {
    if (s.phase === 'play') {
      gameUI.shout(s.it === myId ? '👉 YOU\'RE IT!' : '🏃 RUN!');
      hud.toast('🏷️ No powers in tag! ⚡👟🚀🚫'); // (see inTag)
    }
    else if (s.phase === 'hide') gameUI.shout(s.seeker === myId ? '🙈 ...' : '🙈 HIDE!');
    else if (s.phase === 'seek') gameUI.shout(s.seeker === myId ? '👀 GO FIND THEM!' : '🤫 SHHH!');
    else if (s.phase === 'over') {
      const won = (s.winners || []).includes(settings.name);
      gameUI.shout(won ? '🏆 YOU WIN! 🪙' : `🏆 ${(s.winners || []).join(' & ')}`, 3);
      if (won) {
        sounds.coin();
        fireworks.launch(player.pos.x, player.pos.y + 1, player.pos.z, '#ffd54f');
      }
    }
  }
});
net.on('game_tag', ({ it, by }) => {
  if (it === myId) {
    gameUI.shout('👉 YOU\'RE IT!');
    sounds.tone(660, 330, 0.25, 0.2, 'square');
  } else if (by === myId) {
    gameUI.shout('✋ TAG!');
    sounds.pop();
  }
});
net.on('game_found', ({ id, by }) => {
  if (id === myId) gameUI.shout('👀 FOUND YOU!');
  else if (by === myId) {
    gameUI.shout('👀 FOUND!');
    sounds.pop();
  }
});

// ---------- Bodyguards: asking to come in, and keeping you out ----------

// (Made once the game's set up: see where the Secret Agency's made.)
const guardVoices = new GuardVoices(sounds);
const makeGuardCatch = () => new GuardCatch({
  agency, player, hud, sounds, effects, net, npcAt: id => npcs.get(id), voices: guardVoices, get: (x, y, z) => world.get(x, y, z),
  shout: text => gameUI.shout(text, 1.6),
  splash: () => {
    const el = $('splash');
    el.classList.remove('snow', 'show');
    void el.offsetWidth;
    el.classList.add('show');
    sounds.splash(1.4);
  },
});
net.on('guard_caught', msg => guardCatch?.caught(msg));
net.on('guard_shoo', () => guardCatch?.shoo());
net.on('guard_release', () => guardCatch?.release());
net.on('guard_putdown', msg => guardCatch?.putDown(msg));
// Not on the list: shall the bodyguard ask the owner?
net.on('guard_offer', ({ key, owner }) => ask('🛡️🔔', `${owner} 🚪❓`, '🔔 Ask!', 'No thanks', () => net.send({ t: 'guard_ask', key })));
net.on('guard_reply', ({ answer, owner }) => {
  const text = { list: `✅ ${owner} put you on the guest list! Come on in! 🏡`, visit: `🚪 ${owner} says come on in (just this visit)! 🏡`, no: `❌ ${owner} said no. 🙁`, block: '🙅', none: '🤷 No answer.' }[answer];
  if (text) hud.toast(text);
  if (answer === 'list' || answer === 'visit') sounds.coin();
});
// Someone's asking your bodyguards to let them in.
guardAsk = new GuardAsk({
  onAnswer: (id, answer) => net.send({ t: 'guard_answer', id, answer }),
  onClose: () => {
    lock();
    updateOverlays();
  },
});
net.on('guard_request', msg => {
  keys.clear();
  unlock();
  guardAsk.show(msg);
  sounds.tone(880, 880, 0.15, 0.15, 'sine');
  sounds.tone(1175, 1175, 0.25, 0.15, 'sine', 0.18); // (ding-dong!)
  updateOverlays();
});
net.on('guard_request_gone', ({ id }) => guardAsk.close(id));

// The pet does the trick (or has a go at it, while it's still learning).
net.on('trick', ({ trick, n, learned, fresh }) => {
  myTricks[trick] = n;
  myBody.doTrick(trickIndex(trick), learned);
  const icon = TRICKS.find(t => t.id === trick)?.icon || '';
  const pet = myBody.pet;
  setTimeout(() => {
    if (!myBody.pet) return;
    const p = myBody.pet.pos;
    if (fresh) {
      effects.sparkle(p.x, p.y + 0.5, p.z, 30);
      effects.heartsAt(p.x, p.y + 0.7, p.z, 10);
      sounds.coin();
      hud.toast(`⭐ ${icon} ⭐`);
    } else if (learned) {
      effects.heartsAt(p.x, p.y + 0.7, p.z, 5);
      sounds.pet(pet.kind);
    } else {
      hud.toast(`${icon} ${'🐾'.repeat(n)}${'⚪'.repeat(Math.max(0, 3 - n))}`);
    }
  }, learned ? 2000 : 1300);
});

function petThePet(t) {
  sounds.pet(t.pet.kind);
  effects.heartsAt(t.point.x, t.point.y + 0.4, t.point.z);
  net.send({ t: 'fx', kind: 'hearts', x: t.point.x, y: t.point.y + 0.4, z: t.point.z });
  if (t.avatar === myBody) myBody.brain.cheer();
}

// ---------- Vehicles ----------

// Climb in: you drive if the seat is free, otherwise you ride along (two passengers at most).
function requestEnter(car) {
  // For sale at the dealership: buy it?
  if (car.price && !car.driver) {
    const name = car.spec.name;
    ask(`🚗 ${name}`, `Buy this ${name} for ${car.price} 🪙? It'll be yours: only you can drive it, and it stays where you park it. (You have ${wallet.coins} 🪙.)`, `💰 Buy it! (${car.price} 🪙)`, 'Not now', () => net.send({ t: 'car_buy', id: car.id }));
    return;
  }
  if ((player.size ?? 1) > 1) {
    hud.toast('🗻🙅🚗'); // (ginormous: far too big for any seat; teeny-weeny drives fine)
    return;
  }
  if (inTag()) {
    hud.toast('🏷️🚗🚫 Tag is on foot!'); // (playing tag: everyone runs)
    return;
  }
  if (car.spec.borer && !world.digger) {
    hud.toast('⛏️🔒 Digger Dot 🚚'); // (Tunnel Diggers only: see the club at Big Rock Quarry)
    return;
  }
  if (car.spec.stealth && !agency.clear) return hud.toast('🕶️🔒'); // (the Nighthawk: agents only)
  if (car.driver && car.passengers.length + npcsIn(car.id) >= seatCount(car.spec) - 1) {
    hud.addChat({ system: true, text: "It's full! Every seat is taken." });
    return;
  }
  if (!car.driver && car.owner && nameKey(car.owner) !== nameKey(settings.name)) {
    hud.toast(`🔑 This ${car.spec.name} is ${possessive(car.owner)}. Only ${car.owner} can drive it, but you can ride along when they do!`);
    return;
  }
  net.send({ t: 'car_enter', id: car.id });
}

function enterCar(car) {
  contraptions.end();
  if (!car) return;
  rv.leave(); // (from inside the RV, into its driver's seat)
  wakeUp(true);
  standUp(true);
  myCar = car;
  car.hover = car.roping = false;
  onRope = null;
  car.ghostUntil = performance.now() + 10000; // (10 seconds to get clear of anything it's parked in: see Cars.passes)
  flightLog = { air: 0, was: true };
  car.driver = myId;
  car.gear = 1;
  car.vel.set(0, 0, 0);
  player.flying = false;
  carCam.yaw = 0;
  carCam.pitch = car.spec.flying ? -0.25 : -0.15;
  danceView = 0;
  hud.setCarHelp(car.spec.stealth ? 'stealth' : car.spec.easy ? 'chinook' : car.spec.plane ? 'plane' : car.spec.flying ? 'heli' : car.kind);
  if (inHangar(car)) hud.toast(touch ? '🦇 ⭐ 🚀' : '🦇 G: 🚀');
  if (car.spec.easy) hud.toast(`🚁 ${touch ? '⭐' : 'G:'} ${wallet.owned.includes('family') ? '👨‍👩‍👧 ' : ''}🚗 ⛽`);
  if (car.kind === 'kart') hud.toast('🏎️ ➡ 🏁 · ⏱️ 🏆');
  if (car.spec.borer) {
    car.mode = 0;
    hud.toast(touch ? '⛏️ ⭐ ➡️ ⬇️ ⬆️' : '⛏️ G: ➡️ ⬇️ ⬆️');
  }
  if (car.spec.skate) hud.toast(touch ? '🛹 Ramp ➡ 🕹️ spin · ⬆ flip!' : '🛹 Up a ramp! In the air: A/D spin · Space flip');
  if (car.kind === 'firetruck') hud.toast(touch ? '🚒 ⭐ 🚨 lights · again: 💦 hose' : '🚒 G: 🚨 lights & siren · G again: 💦 water hose');
  if (toddler.on && !touch) hud.toast('E 🚪'); // (how to get out: the help bar's hidden)
  sounds.setEngineVoice(car.id, car.kind);
  if ((!car.spec.flying || car.spec.plane) && !car.spec.skate) sounds.engine(0.15, 0);
  sounds.spawnCar();
  if (car.spec.plane && settings.planeTip !== 1) {
    hud.addChat({ system: true, text: touch
      ? '✈️ Push the joystick up to open the throttle and roll down the runway. Fast enough? Hold ⬆ to lift off! Drag to look: it turns where you look. ⬆ climbs, ⬇ dives. Too slow and it stalls! Land gently on the runway, and pull the joystick down to brake.'
      : '✈️ W opens the throttle (S closes it, and brakes on the ground). Roll down the runway, and when you\'re fast enough hold Space to lift off! It turns to where you look. Space climbs, Shift dives. Too slow and it stalls! Land gently on the runway, then hold S to brake. (Jump out up high and your parachute opens!)' });
    settings.planeTip = 1;
    saveSettings();
  } else if (car.spec.flying && !car.spec.plane && !car.spec.easy && settings.heliTip !== 3) { // shown again when the controls change (or there's something new)
    hud.addChat({ system: true, text: touch
      ? '🚁 Wait for the rotor to spin up, then hold ⬆ to lift off and ⬇ to come down. It turns to face where you look (drag on the right side). The joystick tilts it forward and back (it stays tilted until you push the other way) and slides it sideways. Land gently! Jump out up high and your parachute opens 🪂'
      : '🚁 Wait for the rotor to spin up, then hold Space to lift off. Steer with the mouse (it turns to where you look). W/S tilt it forward and back, and it stays tilted until you tilt it back (watch "Tilt" at the top). A/D slide sideways. Shift goes down. Land gently! Jump out (E) up high and your parachute opens 🪂' });
    settings.heliTip = 3;
    saveSettings();
  }
}

// Hop in as a passenger: someone else drives, you look around and enjoy the ride.
function enterRide(car) {
  if (!car) return;
  wakeUp(true);
  standUp(true);
  rv.leave();
  myRide = car;
  player.flying = false;
  carCam.yaw = 0;
  carCam.pitch = car.spec.flying ? -0.25 : -0.15;
  danceView = 0;
  hud.setCarHelp(car.spec.beds ? 'passenger-bed' : 'passenger');
  sounds.spawnCar();
  const driver = avatars.list.get(car.driver);
  hud.toast(`🚗 Riding along${driver ? ` with ${driver.name}` : ''}! Press E to get out.`);
}

// (Right out, not to be left standing inside the RV or the Chinook: see hopOut for that.)
function getOut() {
  wakeInVan();
  if (myCar) leaveCar(true);
  else if (myRide) leaveRide(true);
  leaveRV(true);
}

// E: out of your seat. In the RV or the Chinook you're still inside, on your feet; but up in the air
// in the Chinook (since v1.62), it stops, a rope drops and down you slide, and it hovers there till
// you climb back up (just off the ground, it lands itself instead).
function hopOut() {
  wakeInVan();
  if (myCar?.spec.easy && !myCar.onGround && !myCar.autoland) {
    if (myCar.pos.y - ropeEnd(myCar) < ROPE_LEAST || cars.empty(myCar)) {
      myCar.autoland = true;
      hud.toast('🛬');
    } else if (!myCar.roping) {
      myCar.roping = true; // (once it's stopped: see the frame loop)
      hud.toast('🪢 ⬇️');
    }
    return;
  }
  if (myCar) leaveCar(true);
  else if (myRide) leaveRide(true);
  if (toddler.on && rv.inside) stepOutside(); // (Little Kid Mode: right out, not left standing inside)
}

// E inside the RV or the Chinook: outside (up in the air, out you jump: 🪂).
function stepOutside() {
  const car = rv.car;
  if (!car.spec.flying || car.pos.y - groundBelow(car.pos.x, car.pos.y, car.pos.z) < 1.5) return leaveRV();
  leaveRV(true);
  if (car.spec.easy && (car.hover || (car.speed || 0) < 3)) return startRope(car, -1);
  bailOut(car);
}

// ---------- The Chinook's rope (since v1.62) ----------
// Down it, and back up: you slide along by yourself, and E turns you round. While it's hovering with
// its rope down, anybody can climb up it.
const ROPE_LEAST = 4; // (nearer the ground than this, it just lands)
const ROPE_REACH = 2.5; // how near the rope you have to be to grab it
let onRope = null; // { id, dir: -1 down, 1 up }
const ropeCars = []; // (the Chinooks with a rope down just now: see drawRopes)

// What a rope from it would reach: the highest thing under the four corners of you.
function ropeEnd(car) {
  let y = 0;
  for (const dx of [-0.3, 0.3]) for (const dz of [-0.3, 0.3]) y = Math.max(y, groundBelow(car.pos.x + dx, car.pos.y - 0.5, car.pos.z + dz));
  return y;
}

function startRope(car, dir) {
  onRope = { id: car.id, dir };
  if (dir < 0) player.pos.set(car.pos.x, car.pos.y - 1.5, car.pos.z);
  player.vel.set(0, 0, 0);
  player.flying = player.parachute = false;
  sounds.whoosh();
}

// The Chinook whose rope you could grab from here.
function ropeNear() {
  if (riding() || rv.inside) return null;
  for (const car of ropeCars) if (car.hover && Math.hypot(player.pos.x - car.pos.x, player.pos.z - car.pos.z) < ROPE_REACH && player.pos.y < car.pos.y - 2 && player.pos.y > ropeEnd(car) - 1.5) return car;
  return null;
}

// E (or ✋): grab the rope, or turn round on it. True if there was one.
function useRope() {
  if (onRope) {
    onRope.dir *= -1;
    return true;
  }
  const car = !sleeping && !seated && ropeNear();
  if (!car) return false;
  startRope(car, 1);
  return true;
}

// On the rope, every frame. True while you are.
function updateRope(dt) {
  if (!onRope) return false;
  const car = cars.list.get(onRope.id);
  if (!car || Math.hypot(player.pos.x - car.pos.x, player.pos.z - car.pos.z) > 6) {
    // (It's gone, or you are: warped away, say.)
    onRope = null;
    if (!car && player.pos.y - groundBelow(player.pos.x, player.pos.y, player.pos.z) > 4) player.parachute = true;
    return false;
  }
  const end = ropeEnd(car), high = car.pos.y - end;
  player.pos.set(car.pos.x, player.pos.y + onRope.dir * Math.max(4.5, high / 4) * dt, car.pos.z);
  player.vel.set(0, 0, 0);
  if (onRope.dir < 0 && player.pos.y <= end) {
    player.pos.y = end;
    onRope = null;
    sounds.land();
    if (car.hover) hud.toast(touch ? '🪢 ✋ ⬆️ 🚁' : '🪢 E ⬆️ 🚁');
  } else if (onRope.dir > 0 && player.pos.y >= car.pos.y - 1.5) {
    onRope = null;
    enterRV(car, 'cab');
    if (!car.driver) requestEnter(car); // (back in the pilot's seat)
  }
  return true;
}

// Ouch! A big fall or a hard crash: you're hurt (🤕: a bit slower) till you get better at the
// hospital (lie in one of its beds, or a friend drives you there in an ambulance).
function ouch() {
  if (!inGame) return;
  // (Not again straight away: one ouch a minute at most.)
  const now = performance.now();
  if (now - lastOuch < 60000) return;
  lastOuch = now;
  hurt = Math.min(3, hurt + 1);
  hurtNag = 0;
  sounds.tone(500, 250, 0.25, 0.2, 'triangle');
  hud.toast('🤕 Ouch! ➡ 🏥🛏️');
  net.send({ t: 'hurt' });
  updateHurt();
}

let lastOuch = -Infinity;
function updateHurt() {
  let chip = document.getElementById('hurt-chip');
  if (!chip) {
    // (In the row with your coins, after them: never over them.)
    chip = document.createElement('div');
    chip.id = 'hurt-chip';
    Object.assign(chip.style, { padding: '2px 10px', borderRadius: '12px', background: 'rgba(211, 47, 47, 0.85)', color: '#fff', font: 'bold 16px system-ui, sans-serif', pointerEvents: 'none', whiteSpace: 'nowrap' });
    (document.getElementById('purse') || document.body).appendChild(chip);
  }
  chip.textContent = `🤕${hurt > 1 ? ` ×${hurt}` : ''} ➡ 🏥`;
  chip.style.display = hurt ? 'block' : 'none';
  if (player) player.hurtMul = hurt ? 0.85 : 1;
}

net.on('healed', ({ coins }) => {
  hurt = 0;
  updateHurt();
  sounds.magic();
  effects.heartsAt(player.pos.x, player.pos.y + 1.6, player.pos.z, 10);
  hud.toast(`💖 All better! 🩹 +${coins} 🪙`);
});
// Ms. Lee's quiz: a question with two answers (the left button, or the right).
net.on('quiz', ({ q, a }) => {
  ask('🍎 Quiz!', q, a[1], a[0], () => net.send({ t: 'quiz_answer', pick: 1 }), () => net.send({ t: 'quiz_answer', pick: 0 }));
});
net.on('quiz_result', ({ right, answer, coins }) => {
  if (right) {
    sounds.magic();
    effects.sparkle(player.pos.x, player.pos.y + 1.8, player.pos.z, 24);
    hud.toast(`✅ ⭐${coins ? ` +${coins} 🪙` : ''}`);
  } else {
    sounds.tone(300, 200, 0.2, 0.15, 'triangle');
    hud.toast(`❌ ➡ ${answer}`);
  }
});
// Found one of the castle's treasures (or one you'd found before).
net.on('treasure', ({ n, of, coins, again }) => {
  if (again) return hud.toast(`🏆 ✓ ${n}/${of}`);
  sounds.magic();
  effects.sparkle(player.pos.x, player.pos.y + 1.5, player.pos.z, 40);
  hud.toast(`🏆 Treasure! ${n}/${of} +${coins} 🪙`);
});
net.on('rescued', ({ name, coins }) => {
  sounds.magic();
  hud.toast(`🚑 ${name} 💖 +${coins} 🪙`);
});

// Gets out of the vehicle. `tell` sends the news to the server.
function leaveCar(tell = false, rope = false) {
  const car = myCar;
  if (!car) return;
  wakeInVan();
  // Up in the air: out you jump, and your parachute opens (out of an airplane, or a helicopter
  // high enough up: since v0.72). A helicopter you jump out of lands itself, gently.
  const heli = car.spec.flying && !car.spec.plane;
  const bail = tell && !rope && car.spec.flying && !car.onGround && car.pos.y - groundBelow(car.pos.x, car.pos.y, car.pos.z) > (heli ? HELI_JUMP : 2);
  if (bail && heli) bailOut(car);
  if (tell && heli && !rope && !car.onGround) dropHelicopter(car, bail || car.spec.easy);
  if (tell) {
    sendCarState();
    net.send(bail && !heli ? { t: 'car_exit', id: car.id, vel: [car.vel.x, car.vel.y, car.vel.z].map(v => Math.round(v * 100) / 100) } : { t: 'car_exit', id: car.id, ...(rope && { rope: true }) });
  }
  car.roping = false;
  if (rope) {
    car.hover = true;
    car.vel.set(0, 0, 0);
  }
  myCar = null;
  kartUI?.reset();
  car.driver = 0;
  car.speed = car.steer = 0;
  car.siren = car.siren && (car.kind === 'police' || car.kind === 'firetruck') ? 1 : 0; // (police and fire lights stay on: just the siren and hose stop)
  car.braking = car.reversing = car.autoland = car.cloaked = false;
  car.stunting = null;
  if (car.ghostLook) cars.setGhost(car, false);
  if (rope) startRope(car, -1);
  else if (car.spec.walkIn && tell && !bail) enterRV(car, 'cab'); // (out of the RV's driver's seat: still inside it)
  else if (bail && !heli) bailOut(car);
  else if (!bail) stepOut(car, -1); // the driver's door is on the left
  hud.setCarHelp(null);
  hud.setVehicleInfo(null);
  sounds.engine(null);
}

const HELI_JUMP = 5; // (how high up a helicopter has to be for a parachute jump)

// Jumping out of an airplane in the air: you tumble out of the door, and your parachute pops
// open (you float gently down, and can steer). The plane flies on without you… and crashes.
function bailOut(car) {
  const right = new THREE.Vector3(Math.cos(car.h), 0, -Math.sin(car.h));
  const side = car.spec.walkIn ? car.spec.width / 2 + 0.8 : 1.8;
  player.pos.set(car.pos.x - right.x * side, car.pos.y + 0.6, car.pos.z - right.z * side);
  player.vel.set(car.vel.x * 0.3 - right.x * 3, 2, car.vel.z * 0.3 - right.z * 3);
  player.flying = false;
  player.yaw = car.h;
  player.pitch = -0.2;
  player.parachute = true;
  sounds.whoosh();
  hud.toast('🪂 Parachute open! Steer with WASD and float down…');
}

function leaveRide(tell = false) {
  const car = myRide;
  if (!car) return;
  wakeInVan();
  const seat = mySeat();
  if (tell) net.send({ t: 'car_exit', id: car.id });
  myRide = null;
  car.passengers = car.passengers.filter(id => id !== myId);
  if (car.spec.easy && tell) enterRV(car, 'cab'); // (off the bench, on your feet)
  // (Riding along in something flying, up high: jump, and the parachute opens.)
  else if (car.spec.flying && car.pos.y - groundBelow(car.pos.x, car.pos.y, car.pos.z) > HELI_JUMP) bailOut(car);
  else stepOut(car, seat === 1 ? 1 : Math.random() < 0.5 ? -1 : 1);
  hud.setCarHelp(null);
  hud.setVehicleInfo(null);
}

// Climb out beside the vehicle: your own door first, then the other side, then behind and
// in front. Spots with ground to stand on win; the roof is only for when you're boxed in.
function stepOut(car, side) {
  const s = car.spec;
  const right = new THREE.Vector3(Math.cos(car.h), 0, -Math.sin(car.h));
  const forward = new THREE.Vector3(-Math.sin(car.h), 0, -Math.cos(car.h));
  const w = s.width / 2 + 0.55, l = s.length / 2 + 0.55;
  const spots = [];
  for (const along of [0, -0.6, 0.6]) {
    spots.push(right.clone().multiplyScalar(side * w).addScaledVector(forward, along));
    spots.push(right.clone().multiplyScalar(-side * w).addScaledVector(forward, along));
  }
  spots.push(forward.clone().multiplyScalar(-l), forward.clone().multiplyScalar(l));
  // (Out of a boat, dry land beats stepping onto the water.)
  const dry = p => !car.spec.boat || !isWaterBlock(world.get(Math.floor(p.x), Math.floor(p.y + 0.05), Math.floor(p.z)));
  const grounded = p => dry(p) && (p.y < 0.05 || world.isSolid(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z)) ||
    world.isSolid(Math.floor(p.x), Math.floor(p.y - 1.05), Math.floor(p.z)));
  const fits = (off, dy) => {
    player.pos.set(car.pos.x + off.x, (car.spec.borer || inHangar(car) ? car.pos.y : Math.max(0, car.pos.y)) + dy, car.pos.z + off.z); // (the borer: maybe down a tunnel)
    return !player.overlapsSomething();
  };
  let found = false;
  for (const needGround of [true, false]) {
    for (const off of spots) {
      for (const dy of [0, 0.5, 1]) {
        if (fits(off, dy) && (!needGround || grounded(player.pos))) {
          found = true;
          break;
        }
      }
      if (found) break;
    }
    if (found) break;
  }
  if (!found) player.pos.set(car.pos.x, car.pos.y + (s.flying ? 2.1 : s.height) + 0.05, car.pos.z);
  player.vel.set(0, 0, 0);
  player.yaw = car.h;
  player.pitch = 0;
}

// Nobody's flying it any more: it falls to the ground (and gets hurt if it was high up).
function dropHelicopter(car, gently = false) {
  const start = car.pos.y;
  for (let i = 0; i < 400 && !cars.blocked(car.spec, car.pos.x, car.pos.y - 0.25, car.pos.z, car.h, car.id, car.outline); i++) car.pos.y -= 0.25;
  car.pitch = car.roll = 0;
  const fall = start - car.pos.y;
  if (fall > 3 && !gently) net.send({ t: 'car_damage', id: car.id, amount: Math.min(45, fall * 3), impact: [0, 0, 0] });
}

function sendCarState() {
  if (!myCar) return;
  while (borePending.length) net.send({ t: 'bore', cells: borePending.splice(0, 60) }); // (what the tunnel borer dug)
  const r = v => Math.round(v * 100) / 100;
  net.send({
    t: 'car_state', id: myCar.id, ts: Math.round(performance.now()), x: r(myCar.pos.x), y: r(myCar.pos.y), z: r(myCar.pos.z), h: r(myCar.h),
    speed: r(myCar.speed), steer: r(myCar.steer), siren: myCar.siren, p: r(myCar.pitch), r: r(myCar.roll), rs: r(myCar.rotorSpin),
    f: (myCar.braking ? 1 : 0) | (myCar.reversing ? 2 : 0) | (myCar.loaded ? 4 : 0) | (myCar.gearUp ? 8 : 0) | (myCar.cloaked ? 16 : 0),
  });
}

// The 🆘 button (U on a keyboard, since v1.14): your vehicle's wedged somewhere and won't come
// out? Pop! It's on open ground nearby, with room to drive away (Cars.forceFree).
let unstuckAt = -1e9;
function unstuck() {
  if (!myCar) return;
  const now = performance.now();
  if (now - unstuckAt < 2000) return; // (not a teleporter: once every couple of seconds)
  unstuckAt = now;
  if (inHangar(myCar)) return launchNighthawk(); // (the only way out of there)
  if (!cars.forceFree(myCar)) return hud.toast('🆘❌');
  vehicleEvent({ type: 'freed' }, myCar);
  sendCarState();
}

// Things that happen to vehicles: sounds, damage, and shoves to pass on to other players.
function vehicleEvent(ev, car) {
  const volume = car === myCar ? 1 : loudness(car.pos.x, car.pos.y, car.pos.z, 50);
  if (ev.type === 'freed') {
    // It was stuck: popped out to the nearest open spot (see Cars.rescue).
    effects.sparkle(car.pos.x, car.pos.y + 1, car.pos.z, 24);
    sounds.pop();
    if (car === myCar) hud.toast('✨🚗✨');
  } else if (ev.type === 'grind') {
    // The tunnel borer's cutter against something it can't dig (the bedrock, someone's land, a road…).
    effects.sparkle(ev.at[0], ev.at[1], ev.at[2], 10);
    sounds.crash(0.25 * volume);
  } else if (ev.type === 'shift') sounds.shift();
  else if (ev.type === 'bump') sounds.crash(ev.power * volume);
  else if (ev.type === 'land') sounds.land();
  else if (ev.type === 'bounce') sounds.bounce();
  else if (ev.type === 'boost') sounds.zoom();
  else if (ev.type === 'damage') {
    reportDamage(ev.other || car, ev.amount, ev.impact);
    if (car === myCar && !ev.other && ev.amount > 45 && !car.spec.noDamage && !['bumper', 'kart'].includes(car.kind)) ouch(); // (a really hard crash)
  }
  else if (ev.type === 'impulse') net.send({ t: 'car_impulse', id: ev.other.id, vx: ev.dv.x, vz: ev.dv.z, spin: ev.spin });
  else if (ev.type === 'push') net.send({ t: 'push', id: ev.id, vx: ev.dv.x, vy: ev.dv.y, vz: ev.dv.z });
  // Skateboards and bikes: up off a ramp, a trick landed, or a bail.
  else if (ev.type === 'launch') sounds.whoosh();
  else if (ev.type === 'trick' && car === myCar) {
    sounds.magic();
    effects.sparkle(car.pos.x, car.pos.y + 1, car.pos.z, ev.spin >= 360 || ev.flips ? 30 : 12);
    hud.toast(`🛹 ${ev.name}! +${ev.points}`);
    net.send({ t: 'skate_trick', spin: ev.spin, flips: ev.flips });
  } else if (ev.type === 'bail' && car === myCar) {
    sounds.crash(0.3);
    hud.toast('🛹💥 Oops!');
  }
}

// Walking into a parked car pushes it. People are much lighter than cars, so it moves
// slowly, and it rolls forward and back much more easily than sideways.
function pushCar(car, axis, speed) {
  if (car.driver || Math.abs(speed) < 0.5) return;
  const dv = new THREE.Vector3();
  dv[axis] = speed * (PERSON_MASS / (PERSON_MASS + car.spec.mass)) * 0.35;
  car.loose = true;
  car.push.add(dv);
}

// The ball gets kicked when you run into it (or drive into it).
function kickBall() {
  if (!ball.active || ball.carried) return;
  let center, vel, radius;
  if (myCar) {
    center = myCar.pos;
    vel = cars.velocityOf(myCar);
    radius = Math.max(myCar.spec.width, myCar.spec.length) / 2;
  } else {
    center = player.pos;
    vel = player.vel;
    radius = 0.5;
  }
  const n = new THREE.Vector3(ball.pos.x - center.x, 0, ball.pos.z - center.z);
  const dist = n.length();
  if (dist > radius || ball.pos.y < center.y - 0.3 || ball.pos.y > center.y + 1.2 || dist < 1e-4) return;
  n.normalize();
  const closing = vel.dot(n) - ball.vel.dot(n);
  if (closing <= 0.3) return;
  // A ball is so light that it flies off at about twice your speed.
  ball.vel.addScaledVector(n, closing * 1.6);
  ball.vel.y = Math.max(ball.vel.y, 2 + closing * 0.3);
  ball.restTime = 0;
  ball.age = 0;
  sounds.swing();
}

function reportDamage(car, amount, impact) {
  if (amount < 1 || car.spec.noDamage) return; // (bumper cars never get hurt)
  net.send({ t: 'car_damage', id: car.id, amount: Math.round(amount), impact });
}

function hitVehicle(t) {
  sounds.crack();
  particles.burst(t.point.x - 0.5, t.point.y - 0.5, t.point.z - 0.5, t.car.model.paint, 4);
  reportDamage(t.car, 8, cars.toLocal(t.car, t.point));
}

// The Wrench: each turn fixes some of the damage (the server says how much).
function fixVehicle(t) {
  if (t.car.hp >= MAX_HP) {
    sounds.click();
    hud.toast('🔧 This one is good as new!');
    return;
  }
  sounds.wrench();
  effects.sparks(t.point.x, t.point.y, t.point.z);
  net.send({ t: 'car_fix', id: t.car.id });
}

// The Paint Brush on a vehicle: a whole new color (it keeps it, even after it comes back).
function paintVehicle(t, color = paintHex()) {
  if (t.car.color?.toLowerCase() === color.toLowerCase()) {
    hud.toast(color === 'gold' ? '✨ It\'s already solid gold!' : `🎨 It's already ${paintName()}! Pick another color in the 🎨 Paint tab.`);
    return;
  }
  cars.setColor(t.car, color);
  sounds.paint();
  particles.burst(t.point.x - 0.5, t.point.y - 0.5, t.point.z - 0.5, t.car.model.paint, 10);
  net.send({ t: 'car_paint', id: t.car.id, color });
}

// ---------- Helicopter downwash ----------
// A helicopter flying low blows things around under it: dust (or sand, or spray off the
// water) rushing outward, leaves torn off the trees, flowers bending flat, the ball rolling
// away and people pushed back a little.

const WASH_HEIGHT = 12; // how low it has to be
let washTimer = 0;

// The top of whatever is under (x, z), at or below height y.
function groundBelow(x, y, z) {
  const fx = Math.floor(x), fz = Math.floor(z);
  for (let gy = Math.min(WORLD.maxY, Math.floor(y)); gy >= 0; gy--) if (world.isSolid(fx, gy, fz)) return gy + 1;
  return 0;
}

// What the wind kicks up from the ground at (x, z): its color and how it flies.
function washDebris(x, gy, z) {
  const fx = Math.floor(x), fz = Math.floor(z);
  const on = blockId(floorOf(world.get(fx, gy, fz)) || itemOf(world.get(fx, gy, fz))), under = gy > 0 ? blockId(world.get(fx, gy - 1, fz)) : 0;
  if (on === 36) return { color: [0.88, 0.95, 1], up: 2.5, size: 0.7, alpha: 0.7 }; // spray
  if (under === 10) return { color: [0.9, 0.8, 0.56], up: 0.8, size: 0.85, alpha: 0.7 }; // sand
  if ([22, 23, 24, 55, 56, 57].includes(on) || [3, 4, 13].includes(under)) return { color: [0.72, 0.71, 0.68], up: 0.6, size: 0.85, alpha: 0.6 };
  return { color: [0.66, 0.62, 0.46], up: 0.7, size: 0.8, alpha: 0.65 }; // grass and dirt
}

function updateDownwash(dt, time) {
  let wash = null;
  for (const car of cars.list.values()) {
    if (!car.spec.flying || car.spec.plane || car.rotorSpin < 0.3) continue;
    const ground = groundBelow(car.pos.x, car.pos.y, car.pos.z);
    const height = car.pos.y - ground;
    if (height > WASH_HEIGHT) continue;
    const s = (1 - Math.max(0, height) / WASH_HEIGHT) * Math.min(1, (car.rotorSpin - 0.3) / 0.5);
    if (!wash || s > wash.s) wash = { car, ground, s };
  }
  WIND.time.value = time;
  WIND.strength.value += ((wash?.s ?? 0) - WIND.strength.value) * Math.min(1, dt * 4);
  sounds.wind(wash ? wash.s * Math.max(riding() === wash.car ? 0.5 : 0, loudness(wash.car.pos.x, wash.ground, wash.car.pos.z, 40)) : 0);
  if (!wash) return;
  const { car, ground, s } = wash;
  const cx = car.pos.x, cz = car.pos.z;
  WIND.center.value.set(cx, ground, cz);
  // Dust rushing outward in a ring.
  washTimer += dt * 160 * s;
  for (; washTimer >= 1; washTimer--) {
    const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 4.5;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    const gy = groundBelow(x, ground + 1.5, z);
    if (Math.abs(gy - ground) > 2) continue;
    const d = washDebris(x, gy, z), speed = (4 + 7 * s) * (0.7 + Math.random() * 0.6);
    effects.smoke.spawn({
      x, y: gy + 0.15, z, vx: Math.cos(a) * speed, vy: d.up * (0.5 + Math.random()), vz: Math.sin(a) * speed,
      life: 0.8 + Math.random() * 0.8, size: d.size, grow: 1.8, color: d.color, alpha: d.alpha * (0.6 + s * 0.4), drag: 1.3,
    });
  }
  // Leaves blown off the trees underneath.
  if (Math.random() < s * dt * 20) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 5;
    const x = Math.floor(cx + Math.cos(a) * r), z = Math.floor(cz + Math.sin(a) * r);
    for (let y = Math.floor(car.pos.y) - 1; y >= ground; y--) {
      if (blockId(world.get(x, y, z)) !== 8) continue;
      for (let i = 0; i < 3; i++) {
        effects.smoke.spawn({
          x: x + Math.random(), y: y + Math.random(), z: z + Math.random(),
          vx: Math.cos(a) * (3 + Math.random() * 4), vy: -1 + Math.random() * 2, vz: Math.sin(a) * (3 + Math.random() * 4),
          life: 1.4 + Math.random(), size: 0.22, grow: 0, color: [0.25 + Math.random() * 0.15, 0.55, 0.18], alpha: 0.95, drag: 0.8, gravity: 1.5,
        });
      }
      break;
    }
  }
  // Shove the ball and anyone standing underneath out from the middle.
  const push = (pos, vel, power) => {
    const dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
    if (d > 6.5 || pos.y - ground > 3 || d < 0.05) return false;
    const k = power * s * (1 - d / 6.5) * dt;
    vel.x += (dx / d) * k;
    vel.z += (dz / d) * k;
    return true;
  };
  if (ball.active && !ball.carried && push(ball.pos, ball.vel, 22)) ball.restTime = 0;
  if (!riding() && !sleeping) push(player.pos, player.vel, 14);
}

// ---------- Land claims ----------

const claimTool = { a: null, rect: null, live: null, confirm: false, unclaimAsk: 0 };
let lastLandKey = null, landMsgTime = 0;

function setClaims(list) {
  claims = list;
  landView.set(claims, settings.name);
  minimap?.setClaims(claims, settings.name);
  seasonLook?.refresh();
}

const canBuildAt = (x, z) => canBuild(claims, settings.name, x, z);

function notifyLand(x, z) {
  if (performance.now() - landMsgTime < 2000) return;
  landMsgTime = performance.now();
  hud.toast(`🚧 This is ${possessive(claimAt(claims, x, z).owner)} land. You can visit, but not build.`);
}

// The two Land Flags: the plain one (your home land) and the Vacation Flag (a second piece of
// land, from the Luxe Store).
const isFlag = item => item === CLAIM || item === VACATION;
const landHere = () => (player.pos.x > ISLE_SIDE ? 'isle' : 'home'); // (what a plain flag claims: on Paradise Island, a piece of land of its own)
const myLand = (kind = 'home') => claims.find(c => c.key === nameKey(settings.name) && landKind(c) === kind) || null;

// How long a side of your land can be (More Land, from the Luxe Store: home land only), and the
// land being marked out: from the first corner to here, with the land you have (see growRect).
const claimMax = kind => (kind === 'home' ? landMax(wallet.land) : kind === 'isle' ? isleMax(wallet.isleLand) : CLAIM_MAX);
function claimRect(cell) {
  const rect = normalizeRect(claimTool.a[0], claimTool.a[1], cell[0], cell[1]);
  if (claimTool.kind === 'vacation') return rect;
  const both = growRect(rect, myLand(claimTool.kind), claimMax(claimTool.kind));
  return claimProblem(both, claimTool.kind) ? rect : both; // (somebody's in the way of the two together)
}

function claimProblem(rect, kind) {
  const max = claimMax(kind);
  if (!claimSizeOk(rect, max)) return `🚩 Too big! Land can be at most ${max} × ${max} blocks.${kind === 'home' && max < landMax(Infinity) ? ' 🏡🛍️' : ''}`;
  if ([rect.x0, rect.x1].some(x => [rect.z0, rect.z1].some(z => offMap(x, z)))) return '🚩 🌊🚫';
  const me = nameKey(settings.name);
  const clash = claims.find(c => (c.key !== me || landKind(c) !== kind) && rectsOverlap(c, rect));
  if (!clash) return null;
  return clash.key === me ? `🚩 That overlaps your ${clash.vacation ? 'vacation ' : ''}land.` : `🚩 That overlaps ${possessive(clash.owner)} land.`;
}

function claimCell() {
  if (!hit) return null;
  const [x, , z] = hit.ground ? hit.place : hit.block;
  return [x, z];
}

function resetClaimTool() {
  claimTool.a = claimTool.rect = claimTool.live = null;
  claimTool.confirm = false;
  landView.preview(null);
}

function claimClick() {
  const cell = claimCell();
  if (!cell) return;
  const vacation = hud.item === VACATION, kind = vacation ? 'vacation' : landHere();
  if (!claimTool.a) {
    if (vacation && myLand('vacation')) {
      hud.toast('🏖️ You already have vacation land. It stays where it is!');
      return;
    }
    claimTool.a = cell;
    claimTool.kind = kind;
    sounds.click();
    hud.toast(vacation ? '🏖️ Now click the opposite corner of your vacation land.'
      : kind === 'isle' ? '🏝️🚩 ↘️' : myLand() ? '🚩 Now click the opposite corner. (Start on your land to make it bigger. Anywhere else, your land moves there.)'
        : '🚩 Now click the opposite corner of your land.');
    return;
  }
  if (!claimTool.confirm) {
    const rect = claimRect(cell);
    const problem = claimProblem(rect, claimTool.kind);
    if (problem) {
      hud.toast(problem);
      return;
    }
    claimTool.rect = rect;
    claimTool.confirm = true;
    landView.preview(rect, true);
    sounds.click();
    hud.toast(`${claimTool.kind === 'vacation' ? '🏖️' : '🚩'} Click once more to claim this ${describeSize(rect)} land! (Right-click to cancel)`);
    return;
  }
  const rect = claimTool.rect, size = describeSize(rect);
  const send = () => {
    net.send({ t: 'claim', ...rect, vacation: claimTool.kind === 'vacation' });
    sounds.claim();
    resetClaimTool();
  };
  if (claimTool.kind === 'vacation') {
    ask('🏖️ Claim your vacation land here?',
      `This ${size} spot becomes your vacation land, and it stays here for good: it can't be moved later. You can give it up, but then you'd need a new Vacation Flag to claim somewhere else.`,
      '🏖️ Claim it!', 'Not yet', send, resetClaimTool);
  } else if (claimTool.kind === 'home' && myLand() && !(rect.x0 <= myLand().x0 && rect.z0 <= myLand().z0 && rect.x1 >= myLand().x1 && rect.z1 >= myLand().z1)) {
    // You already have land, and it's not all in this (that's just making it bigger): this would give it up, for anyone to build on or claim.
    ask('⚠️ Move your land here?',
      `You already have land. If you claim this ${size} spot instead, your old land is given up, and anyone could build there or claim it. (Everything you built stays, but it won't be protected any more.)`,
      '🚩 Move my land here', 'Keep my old land', send, () => {
        resetClaimTool();
        hud.toast('🚩 OK! Your land stays where it is.');
      });
  } else if (claimTool.kind === 'isle' && myLand('isle') && !(rect.x0 <= myLand('isle').x0 && rect.z0 <= myLand('isle').z0 && rect.x1 >= myLand('isle').x1 && rect.z1 >= myLand('isle').z1)) {
    ask('🏝️🏠 ➡️ 🏝️🏡 Move your island land here?', '👷🏗️ The city builders will take down what you built in the old spot!', '🚩 Move it here', 'Keep my old spot', send, resetClaimTool);
  } else {
    send();
  }
}

function unclaimClick() {
  // Standing on your vacation land: give that up (with a proper question first).
  const here = claimAt(claims, Math.floor(player.pos.x), Math.floor(player.pos.z)), trip = myLand('vacation'), isle = myLand('isle');
  if (hud.item === VACATION) {
    hud.toast('🏖️ Plant your Vacation Flag first: click two corners where you want your vacation land.');
    return;
  }
  // (On the island: from anywhere, not just standing on it.)
  if (isle && landHere() === 'isle') {
    ask('🏳️🏝️ Give up your island land?', '👷🏗️ The city builders will take down what you built!', '🏳️ Give it up', 'Keep it', () => net.send({ t: 'unclaim', isle: true }));
    return;
  }
  if (landHere() === 'isle') return hud.toast('🏝️🚩 ↖️ ↘️ 🏠');
  if (trip && here === trip) {
    ask('🏳️ Give up your vacation land?',
      "Anyone could build there again. To get vacation land again, you'd have to buy a new Vacation Flag at the Luxe Store.",
      '🏳️ Give it up', 'Keep it', () => net.send({ t: 'unclaim', vacation: true }));
    return;
  }
  if (!myLand()) {
    hud.toast(trip ? '🚩 To give up your vacation land, stand on it and right-click with the Land Flag.' : "🚩 You don't own any land yet. Click two corners to claim some!");
  } else if (performance.now() - claimTool.unclaimAsk < 4000) {
    net.send({ t: 'unclaim' });
    claimTool.unclaimAsk = 0;
  } else {
    claimTool.unclaimAsk = performance.now();
    hud.toast('🏳️ Right-click again to give up your land.');
  }
}

// ---------- Special structures ----------

let fxTimer = 0, teleCharge = 0, teleCooldown = 0, trampCombo = 0, lastBounceTramp = false;
let sleeping = null; // { bed, standAt }
let snoreTimer = 0;

function structureLights() {
  const out = [];
  if (!structures) return out;
  const t = performance.now() / 1000;
  for (const s of structures.near(camera.position, 60)) {
    if (s.type === 'campfire') out.push({ x: s.x, y: s.y + 1, z: s.z, color: new THREE.Color(0xff8a3c), intensity: 10 });
    if (s.type === 'disco') {
      // (live: the color goes round the rainbow smoothly, frame by frame.)
      const color = new THREE.Color().setHSL((t * 0.7) % 1, 1, 0.55);
      out.push({ x: s.x, y: s.y + 2.5, z: s.z, color, intensity: 30, always: true, live: now => (color.setHSL((now * 0.7) % 1, 1, 0.55), 1) });
    }
    if (s.type === 'tv') {
      // The screen softly lights up a dark room in the color of the show, flickering a little.
      const sc = tvs.find(s);
      out.push({ x: s.x + s.ax * s.width / 2 - 0.5 * s.ax, y: s.y, z: s.z + s.az * s.width / 2 - 0.5 * s.az, color: new THREE.Color(CHANNELS[sc?.channel || 0].glow), intensity: 7, live: now => 0.85 + Math.sin(now * 7) * 0.1 + Math.sin(now * 13) * 0.05 });
    }
  }
  return out;
}

function trampolineBounce(x, y, z, held) {
  const t = structures?.trampolineAt(x, y, z);
  lastBounceTramp = !!t;
  if (!t) {
    trampCombo = 0;
    return 19;
  }
  // Hold Space as you land to bounce higher each time.
  trampCombo = held.has('Space') ? Math.min(trampCombo + 1, 5) : 0;
  return 21 + trampCombo * 5;
}

function onDanceFloor(pos) {
  return structures.ofType('disco').some(s => Math.abs(pos.x - s.x - 0.5) < 1.6 && Math.abs(pos.z - s.z - 0.5) < 1.6 && Math.abs(pos.y - s.y - 1) < 0.5);
}

function fireCannon(s) {
  player.flying = false;
  player.launched = true;
  player.vel.copy(lookDir).multiplyScalar(26);
  player.vel.y = Math.max(player.vel.y, 4) + 8;
  player.onGround = false;
  sounds.cannon();
  for (let i = 0; i < 12; i++) effects.smokePuff(s.x + 0.5, s.y + 2, s.z + 0.5, 0.2);
  hud.toast('💥 WHEEEE!');
}

let helping = null; // helping someone out of bed (then it's our turn): { bed, until }

function goToBed(bed) {
  if (riding() || sleeping || helping || loopExpress.riding) return;
  const px = bed.x + 0.5, pz = bed.z + 0.5, bx = bed.x + bed.dx + 0.5, bz = bed.z + bed.dz + 0.5;
  const dir = { x: px - bx, z: pz - bz };
  const top = bed.top ?? bed.y + 1;
  const lie = new THREE.Vector3(bx - dir.x * 0.45, bed.lieY ?? top + 0.15, bz - dir.z * 0.45);
  // Somebody in it already (one of the family)? Go round to the side, help them up, and then
  // climb in yourself.
  for (const [id, a] of npcs) {
    if (!a.lying || a.pos.distanceTo(lie) > 0.9) continue;
    const at = bedsideSpot(bed) || [bx, top, bz];
    helping = { bed };
    keys.clear();
    net.send({ t: 'npc_bed', id });
    const mid = new THREE.Vector3(bx + dir.x * 0.5, 0, bz + dir.z * 0.5); // (the middle of the bed)
    scriptMove(at, Math.atan2(-(mid.x - at[0]), -(mid.z - at[2])), 0.6, { then: () => myBody.emote('wave') });
    setTimeout(() => {
      const ok = helping?.bed === bed && inGame && !riding() && player.pos.distanceTo(new THREE.Vector3(...at)) < 2.5;
      helping = null;
      if (ok) goToBed(bed);
    }, 2600);
    return;
  }
  const yaw = Math.atan2(dir.x, dir.z); // (lying with your head on the pillow)
  sleeping = { bed, standAt: bedsideSpot(bed) || [bx, top, bz], yaw, lie };
  // Climb in and lie back, head on the pillow (the body tips back as it goes, see avatars.js).
  // Then the mouse just moves the camera (round the bed): you stay lying where you are.
  player.vel.set(0, 0, 0);
  player.flying = false;
  scriptMove(lie.toArray(), yaw, 1.1, { arc: 0.45, then: () => {
    player.yaw = yaw + Math.PI; // (the camera starts off past your feet, looking up the bed at you)
    player.pitch = -0.75;
  } });
  myBody.lying = true;
  // (A hospital bed: lie down to get better. It's not your home bed.)
  const b = hospitalPlace?.building, inHospital = b && bed.x >= b[0] && bed.x <= b[2] && bed.z >= b[1] && bed.z <= b[3];
  if (inHospital) {
    net.send({ t: 'sleep', on: true });
    if (hurt) net.send({ t: 'hospital_bed' });
    else hud.toast('🛏️ 😊');
    return;
  }
  settings.bed = { x: bed.x, y: bed.y, z: bed.z };
  saveSettings();
  net.send({ t: 'sleep', on: true });
  hud.toast(sky.isNight ? '😴 Zzz… When everyone is asleep, the sun comes up!' : '🛏️ This bed is your home now. Press R to come back here. (Move to get up)');
}

// A free spot on the floor beside a Bed block to get up onto: off the foot end, or either
// side. (Build Book beds are solid blocks, so you just stand up on them.)
function bedsideSpot(bed) {
  if (bed.top === undefined) return null;
  const { x, y, z, dx, dz } = bed, fx = x + dx, fz = z + dz;
  const room = (cx, cz) => !world.isSolid(cx, y, cz) && !world.isSolid(cx, y + 1, cz) && (y === 0 || world.isSolid(cx, y - 1, cz));
  for (const [cx, cz] of [[fx + dx, fz + dz], [fx + dz, fz - dx], [fx - dz, fz + dx], [x + dz, z - dx], [x - dz, z + dx]]) {
    if (room(cx, cz)) return [cx + 0.5, y, cz + 0.5];
  }
  return null;
}

// Getting up: sit up, swing round and stand beside the bed (or straight away, when being
// sent home or shoved).
function wakeUp(instant = false) {
  if (!sleeping) return;
  const [x, y, z] = sleeping.standAt, yaw = sleeping.yaw;
  sleeping = null;
  myBody.lying = false;
  net.send({ t: 'sleep', on: false });
  if (instant) {
    move = null;
    player.pos.set(x, y, z);
  } else {
    scriptMove([x, y, z], yaw + Math.PI, 0.9, { arc: 0.35 });
  }
}

// In bed (not climbing in): you lie still; the mouse only moves the camera.
const inBed = () => !!sleeping && !move;

// ---------- Sleeping in a camper van (or the RV) ----------
// Parked in one, press B (or tap 🛏️) to lie down in its bed. It counts just like a bed for
// sleeping through the night, and if it's your own van it's your home: Go Home (R) brings you
// back to it. Moving (or B again) wakes you up.

let vanSleep = null; // { car } while asleep in one
const bedVehicle = () => (riding()?.spec.beds ? riding() : null);

function sleepInVan() {
  const car = bedVehicle();
  if (!car) return;
  if (vanSleep) return wakeInVan();
  if (Math.abs(car.speed) > 0.6) return hud.toast(`🚐 Park the ${car.spec.name} first, then you can sleep in it!`);
  vanSleep = { car };
  myBody.lying = true;
  if (myCar) myCar.speed = myCar.steer = 0;
  net.send({ t: 'sleep', on: true });
  const mine = car.owner && nameKey(car.owner) === nameKey(settings.name);
  if (mine) {
    settings.bed = { van: true };
    saveSettings();
  }
  sounds.click();
  hud.toast(sky.isNight ? `😴 Zzz… cozy in the ${car.spec.name}. When everyone is asleep, the sun comes up!`
    : mine ? `🛏️ A nap in your ${car.spec.name}! It's your home now: Go Home (R) brings you back to it. (Move to wake up)`
      : `🛏️ A nap in the ${car.spec.name}! (Make it yours with the Land Flag and it can be your home.) Move to wake up.`);
}

function wakeInVan() {
  if (!vanSleep) return;
  vanSleep = null;
  myBody.lying = false;
  net.send({ t: 'sleep', on: false });
}

// ---------- Inside the RV ----------
// Right-click the RV to step inside: walk about (WASD), point at things and right-click them:
// the driver's seat (to drive), the front seat, the dinette and the couch (to sit), the big bed
// (to sleep, B too), the kitchen, the fridge, the sink, the TV, the table (a game), the bathroom,
// and the door (or walk out of it, or E) to go back outside.

const rv = new RVHome();
let rvSpot = null; // what you're pointing at in there
let rvTV = 0;
const RV_SHOWS = [['📺 Cartoons!', 0xffb74d], ['📺 A nature show: look, a bear! 🐻', 0x81c784], ['📺 BZ News, with Skye Summers 🎤', 0x5ec8ff], ['📺 A cooking show: pancakes! 🥞', 0xffe082], ['📺 Off', 0x111111]];

function enterRV(car, at = 'door', x = 0) {
  if (riding() || sleeping || seated) return;
  wakeUp(true);
  standUp(true);
  contraptions.end();
  rv.enter(car, at, x, player.yaw);
  net.send({ t: 'inside', id: car.id });
  player.flying = false;
  player.vel.set(0, 0, 0);
  player.yaw = rv.turnWith(player.yaw);
  if (at !== 'ramp') {
    player.pitch = -0.1;
    sounds.click();
  }
  if (car.spec.easy) {
    if (at !== 'cab') hud.toast('🚁 💺 🚗 ⛽');
  } else if (at === 'door') hud.toast(`🚐 Welcome aboard! Walk around, and right-click things (the couch, the bed, the kitchen, the TV, the driver's seat…). Walk out the door (or press E) to leave.`);
}

function leaveRV(instant = false) {
  if (!rv.inside) return;
  const car = rv.car;
  if (rv.bed >= 0) net.send({ t: 'sleep', on: false });
  const [x, , z] = rv.exitSpot();
  rv.leave();
  net.send({ t: 'inside', id: 0 });
  myBody.lying = false;
  // Step out by the door (or somewhere else round it, if that's blocked).
  for (const [dx, dz] of [[0, 0], [0, 1.5], [0, -1.5], [1, 0], [0, 3], [0, -3]]) {
    player.pos.set(x + dx * Math.cos(car.h) + dz * Math.sin(car.h), car.pos.y, z - dx * Math.sin(car.h) + dz * Math.cos(car.h));
    if (!player.overlapsSomething()) break;
  }
  player.vel.set(0, 0, 0);
  if (!instant) sounds.land();
}

function rvAct(spot) {
  const car = rv.car;
  if (!spot) return;
  if (spot.id === 'drive') {
    if (car.driver && car.spec.easy) return hud.toast('🚁 👋 💺');
    if (car.driver) return hud.toast("🚐 Somebody's driving! Sit on the couch and enjoy the ride.");
    requestEnter(car);
  } else if (spot.id === 'panel') {
    openChinook();
  } else if (spot.id === 'rack') {
    net.send({ t: 'can_rack', id: car.id });
  } else if (spot.id === 'cargo') {
    net.send({ t: 'load_out', id: spot.car.id, drive: true });
  } else if (spot.id === 'sit') {
    // (Somebody flying the Chinook: a proper passenger, so everyone sees you in a seat.)
    if (car.spec.easy && car.driver) return requestEnter(car);
    rv.sitOn(spot);
    sounds.land();
    hud.toast('🛋️ Comfy! (Move to get up)');
  } else if (spot.id === 'sleep') {
    rvSleep();
  } else if (spot.id === 'out') {
    leaveRV();
  } else if (spot.id === 'tv') {
    rvTV = (rvTV + 1) % RV_SHOWS.length;
    const [show, color] = RV_SHOWS[rvTV];
    car.model.screen?.color.setHex(color);
    sounds.click();
    hud.toast(show);
  } else if (spot.id === 'cook') {
    const food = ['🥞 Pancakes! Yum!', '🍳 Fried eggs, sunny side up!', '🌭 Hot dogs for everyone!', '🍪 Fresh cookies!', '🍝 Spaghetti!'][Math.floor(Math.random() * 5)];
    const [x, y, z] = rv.toWorld(-0.95, RV_FLOOR + 1.1, 0.95);
    for (let i = 0; i < 6; i++) setTimeout(() => effects.smokePuff(x, y, z, 0.15), i * 150);
    sounds.noiseHit(5000, 0.9, 0.18, 'highpass');
    hud.toast(food);
  } else if (spot.id === 'juice') {
    sounds.click();
    hud.toast(['🧃 A juice box! Slurp!', '🥛 A big glass of milk!', '🍦 Ice cream from the freezer!', '🍎 A crunchy apple!'][Math.floor(Math.random() * 4)]);
  } else if (spot.id === 'wash') {
    sounds.splash(0.35);
    hud.toast('💧 You wash your hands. Squeaky clean!');
  } else if (spot.id === 'game') {
    sounds.click();
    hud.toast(`🎲 You rolled a ${1 + Math.floor(Math.random() * 6)}! ${Math.random() < 0.5 ? 'You win! 🎉' : 'So close!'}`);
  } else if (spot.id === 'bath') {
    hud.toast('🚿 The bathroom: a shower, a sink, and everything sparkling clean!');
  }
}

// Off to bed in the RV: it counts like any bed for sleeping through the night, and if the RV is
// yours it's your home (Go Home brings you back to it).
function rvSleep() {
  if (!rv.inside || !rv.map.beds.length) return;
  if (rv.bed >= 0) return rvWake();
  rv.lieDown(0);
  myBody.lying = true;
  net.send({ t: 'sleep', on: true });
  const car = rv.car, mine = car.owner && nameKey(car.owner) === nameKey(settings.name);
  if (mine) {
    settings.bed = { van: true };
    saveSettings();
  }
  hud.toast(sky.isNight ? '😴 Zzz… snug in the big bed. When everyone is asleep, the sun comes up!'
    : mine ? '🛏️ A nap in your RV! It\'s your home now: Go Home (R) brings you back to it. (Move to get up)' : '🛏️ A nap in the big bed! (Move to get up)');
}

function rvWake() {
  if (rv.bed < 0) return;
  net.send({ t: 'sleep', on: false });
  myBody.lying = false;
  rv.standUp();
}

// Each frame inside: walking (or sitting, or asleep), your view turning with the RV, and what
// you're pointing at.
function updateRV(dt, held) {
  const car = rv.car;
  if (!cars.list.has(car.id)) {
    leaveRV(true); // (it blew up, or went back to the town)
    if (car.spec.flying && player.pos.y > 6) player.parachute = true;
    return;
  }
  if (car.spec.easy) {
    if (rv.sit && car.driver && car.passengers.length + npcsIn(car.id) < seatCount(car.spec) - 1 && !(rv.askedAt > performance.now() - 2000)) {
      rv.askedAt = performance.now();
      requestEnter(car); // (sitting down when somebody takes off: along for the ride)
    }
    rv.shut = car.pos.y - groundBelow(car.pos.x, car.pos.y, car.pos.z) > 0.8;
  }
  player.yaw = rv.turnWith(player.yaw);
  const stick = touch?.enabled ? touch.stick : { x: 0, y: 0 };
  const fwd = (held.has('KeyW') ? 1 : 0) - (held.has('KeyS') ? 1 : 0) + (stick.y || 0);
  const right = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0) + (stick.x || 0);
  if ((rv.sit || rv.bed >= 0) && (Math.abs(fwd) > 0.3 || Math.abs(right) > 0.3 || held.has('Space'))) {
    if (rv.bed >= 0) rvWake();
    else rv.standUp();
  }
  if (rv.walk(dt, [Math.max(-1, Math.min(1, fwd)), Math.max(-1, Math.min(1, right))], held.has('ShiftLeft') || held.has('ShiftRight')) === 'out') return leaveRV();
  const [x, y, z] = rv.toWorld(rv.local.x, rv.local.y, rv.local.z);
  player.pos.set(x, y, z);
  player.vel.set(0, 0, 0);
  player.onGround = true;
  rvSpot = rv.sit || rv.bed >= 0 ? null : rv.aim(eye, lookDir);
}

// ---------- The Chinook: its panel (G), and driving into it ----------
const airRadar = new AirRadar(() => sounds.tone(1200, 1200, 0.08, 0.08, 'sine')); // (the Nighthawk's)
let familyAlong = false; // (your family's out with you)
const chinookHere = () => (rv.car?.spec.easy ? rv.car : riding()?.spec.easy ? riding() : null);
// The ropes people are climbing (all drawn together, and only made the first time there's one).
let ropes = null;
const ROPES = 12, ropeM = new THREE.Matrix4();
function drawRopes() {
  let k = 0;
  for (const a of npcs.values()) {
    const p = a.rope;
    if (!p || k >= ROPES) continue;
    ropes ||= makeRopes();
    const car = p.length === 3 && cars.list.get(a.ride);
    if (p.length === 3 && !car) continue;
    let x = p[0], z = p[1], hi = Math.max(p[2], p[3]) + 1.2, lo = Math.min(p[2], p[3]);
    if (car) {
      const s = cars.ropeSpot(car, p[0], p[1], 0).position;
      [x, z, hi] = [s.x, s.z, s.y + 0.3];
      lo = Math.max(0, Math.min(a.pos.y - 1, hi - 0.5));
      for (let y = lo; y > 0 && y > a.pos.y - 60; y--, lo = Math.max(0, y)) if (world.isSolid(Math.floor(x), Math.floor(y - 0.5), Math.floor(z))) break;
    }
    ropeM.makeScale(1, hi - lo, 1).setPosition(x, lo, z);
    ropes.setMatrixAt(k++, ropeM);
  }
  // The Chinook's own: hovering with nobody at the controls, or somebody's on their way up or down.
  ropeCars.length = 0;
  for (const car of cars.list.values()) {
    if (!car.spec.easy) continue;
    let down = car.hover || onRope?.id === car.id;
    for (const a of avatars.list.values()) {
      a.climbing &&= a.climbs !== car.id;
      if (a.seat || Math.abs(a.pos.x - car.pos.x) > 0.3 || Math.abs(a.pos.z - car.pos.z) > 0.3 || a.pos.y > car.pos.y - 1 || a.pos.y < groundBelow(a.pos.x, a.pos.y, a.pos.z) + 0.3) continue;
      a.climbing = down = true;
      a.climbs = car.id;
    }
    if (!down || k >= ROPES) continue;
    ropeCars.push(car);
    ropes ||= makeRopes();
    const lo = ropeEnd(car);
    ropeM.makeScale(1, Math.max(0.1, car.pos.y + 0.3 - lo), 1).setPosition(car.pos.x, lo, car.pos.z);
    ropes.setMatrixAt(k++, ropeM);
  }
  if (!ropes) return;
  ropes.count = k;
  ropes.visible = k > 0;
  if (k) ropes.instanceMatrix.needsUpdate = true;
}
function makeRopes() {
  const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xc8a468, roughness: 0.9 }), ROPES);
  m.frustumCulled = false;
  scene.add(m);
  return m;
}
const npcsIn = id => {
  let k = 0;
  for (const a of npcs.values()) if (a.ride === id && !a.cabin) k++;
  return k;
};
const callFamily = on => net.send({ t: 'family_along', on });
const chinookUI = new ChinookUI({
  onFamily: callFamily,
  onUnload: car => net.send({ t: 'load_out', id: car.id, drive: !myCar }),
  onRack: () => {
    const car = chinookHere();
    if (car) net.send({ t: 'can_rack', id: car.id });
  },
  onClose: () => {
    lock();
    updateOverlays();
  },
});
function openChinook() {
  const car = chinookHere();
  if (!car) return;
  keys.clear();
  unlock();
  chinookUI.show({ family: wallet.owned.includes('family'), along: familyAlong, cargo: car.cargo, cans: car.cans, max: car.spec.cans, carrying: carryingCan });
  updateOverlays();
}
// The note in the 📋 list all the while they're with you: how many, and 👋 (or K) to let them go.
const familyRow = document.createElement('div');
familyRow.className = 'todo-row hidden';
familyRow.dataset.row = 'family';
familyRow.innerHTML = `<span class="todo-icon">👨‍👩‍👧</span><span class="todo-body"><span class="todo-what"></span><span class="todo-sub">${touch ? '' : 'K: '}👋 🏡</span></span>`
  + '<button class="todo-quit" title="Bye for now! (K)">👋</button>';
familyRow.querySelector('.todo-quit').addEventListener('click', () => callFamily(false));
$('todo').append(familyRow);
function setAlong(n) {
  familyAlong = n > 0;
  familyRow.querySelector('.todo-what').textContent = `×${n} following you`;
  familyRow.classList.toggle('hidden', !n);
  showTodo();
}
net.on('family_along', ({ on, n, quiet, jump }) => {
  setAlong(on ? n : 0);
  if (quiet) return;
  sounds.magic();
  hud.toast(on ? `👨‍👩‍👧 ×${n} 🏃` : n ? (jump ? '👋 🪂' : '👋 🏡') : '👨‍👩‍👧 ❓ 🚩🏡');
});
// The hold: in you go (you're standing in the cabin now, your car behind you), or why not.
net.on('hold', ({ into, no }) => {
  if (no) {
    sounds.tone(220, 180, 0.2, 0.2, 'square');
    return hud.toast({ big: '🚁 🚚 🙅', full: '🚁 🚗🚗 🈵', air: '🚁 🛬❗', blocked: '🚁 ⬇️ 🚫', cans: '⛽ 🈵', nocans: '⛽ 0' }[no] || '🚫');
  }
  const car = cars.list.get(into);
  if (myCar) leaveCar();
  else if (myRide) leaveRide();
  if (car) enterRV(car, 'cab');
  sounds.land();
  hud.toast('🚗 ➡️ 🚁 ✓');
});
net.on('car_cans', ({ id, cans, by, poured }) => {
  const car = cars.list.get(id);
  if (!car) return;
  cars.showCans(car, cans);
  if (car !== chinookHere() && by !== myId) return;
  if (poured) sounds.glug();
  else sounds.click();
  hud.toast(`${poured ? '⛽ ➡️ 🚁 · ' : ''}⛽ ${cans} / ${car.spec.cans}`);
});
// Walking up to the ramp of a Chinook that's on the ground: on you go, no buttons.
function tryWalkOn(held) {
  if (player.flying || (player.size ?? 1) > 1 || player.parachute) return;
  for (const c of cars.list.values()) {
    if (!c.spec.cans) continue;
    const dx = player.pos.x - c.pos.x, dz = player.pos.z - c.pos.z;
    if (dx * dx + dz * dz > 64 || Math.abs(player.pos.y - c.pos.y) > 0.8) continue;
    const cos = Math.cos(c.h), sin = Math.sin(c.h), x = dx * cos - dz * sin, z = dx * sin + dz * cos;
    if (Math.abs(x) > 1.6 || z < 5.4 || z > 6.6) continue;
    // (Only walking in, not away from it or past it.)
    const stick = touch?.enabled ? touch.stick : null, rel = player.yaw - c.h;
    const fwd = (held.has('KeyW') ? 1 : 0) - (held.has('KeyS') ? 1 : 0) + (stick?.y || 0), right = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0) + (stick?.x || 0);
    if (Math.cos(rel) * fwd + Math.sin(rel) * right < 0.35 || c.pos.y - groundBelow(c.pos.x, c.pos.y, c.pos.z) > 0.8) continue;
    enterRV(c, 'ramp', x);
    return;
  }
}
// Driving slowly up to the ramp of a Chinook that's on the ground, pressing W: in it goes.
let loadAt = 0;
function tryLoad() {
  const now = performance.now();
  if (now < loadAt || !keysHeldGo()) return;
  const s = myCar.spec;
  if (s.flying || s.boat || s.borer) return;
  for (const c of cars.list.values()) {
    if (!c.spec.cans || c.aboard || Math.abs(c.pos.y - myCar.pos.y) > 1.5) continue;
    const dx = myCar.pos.x - c.pos.x, dz = myCar.pos.z - c.pos.z, cos = Math.cos(c.h), sin = Math.sin(c.h);
    const x = dx * cos - dz * sin, z = dx * sin + dz * cos - (c.spec.length + s.length) / 2; // (z: how far its nose is from the end of the ramp)
    if (Math.abs(x) > 1.5 || z > 0.9 || z < -3 || Math.cos(myCar.h - c.h) < 0.8) continue;
    loadAt = now + 1200;
    if (fitsHold(myCar.kind)) sendCarState();
    net.send({ t: 'load_in', id: c.id });
    return;
  }
}
const keysHeldGo = () => keys.has('KeyW') || !!touch?.keys?.has('KeyW');

// Go Home to your own camper van or RV (the one you last slept in): beside its door.
function vanHome() {
  if (!settings.bed?.van) return null;
  const van = myVehicles().filter(c => c.spec.beds).sort((a, b) => b.spec.beds.length - a.spec.beds.length)[0];
  if (!van) return null;
  const s = van.spec;
  for (const [lx, lz] of [[s.width / 2 + 1, 0], [-s.width / 2 - 1, 0], [0, s.length / 2 + 1.2], [0, -s.length / 2 - 1.2]]) {
    const [x, , z] = toWorld([lx, 0, lz], van.pos.x, van.pos.y, van.pos.z, van.h);
    player.pos.set(x, van.pos.y, z);
    if (!player.overlapsSomething()) return van;
  }
  return null;
}

// ---------- Little scripted moves ----------
// Sitting down, getting up, climbing into bed and out again: you glide there along a gentle
// curve (eased in and out) while your body bends into the new pose.

let move = null; // { from, to, fromYaw, toYaw, t, dur, arc, then }

function scriptMove(to, toYaw, dur, { arc = 0, then = null } = {}) {
  move = { from: player.pos.clone(), to: new THREE.Vector3(...to), fromYaw: player.yaw, toYaw, t: 0, dur, arc, then };
}

// Returns true while a scripted move is happening (you can't walk about meanwhile).
function updateMove(dt) {
  if (!move) return false;
  move.t = Math.min(1, move.t + dt / move.dur);
  const k = move.t * move.t * (3 - 2 * move.t); // ease in and out
  player.pos.lerpVectors(move.from, move.to, k);
  player.pos.y += Math.sin(Math.PI * k) * move.arc;
  let dy = move.toYaw - move.fromYaw;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  player.yaw = move.fromYaw + dy * k;
  player.vel.set(0, 0, 0);
  if (move.t >= 1) {
    const then = move.then;
    move = null;
    then?.();
  }
  return true;
}

// A safe place to stand on your own land: open ground nearest its middle,
// or else on top of whatever has been built there.
function landSpawn() {
  const mine = player.pos.x > ISLE_SIDE ? myLand('isle') : myLand() || myLand('vacation'); // (your home land first; on Paradise Island, your land there)
  if (!mine) return null;
  const cx = (mine.x0 + mine.x1) / 2, cz = (mine.z0 + mine.z1) / 2;
  const cells = [];
  for (let x = mine.x0; x <= mine.x1; x++) for (let z = mine.z0; z <= mine.z1; z++) cells.push([x, z, Math.hypot(x + 0.5 - cx, z + 0.5 - cz)]);
  cells.sort((a, b) => a[2] - b[2]);
  const roomAt = (x, y, z) => !world.isSolid(x, y, z) && !world.isSolid(x, y + 1, z);
  for (const [x, z] of cells) if (roomAt(x, 0, z)) return [x + 0.5, 0, z + 0.5];
  for (const [x, z] of cells) {
    let top = 62;
    while (top >= 0 && !world.isSolid(x, top, z)) top--;
    if (roomAt(x, top + 1, z)) return [x + 0.5, top + 1, z + 0.5];
  }
  return null;
}

// Back home: your bed if you have one, then your land, then the town square.
function respawn(joining = false, resume = null) {
  if (airlineUI.riding) return hud.toast('✈️💺'); // (not till we've landed)
  elevators?.stop();
  agency?.stop();
  leaveRV(true);
  wakeUp(true);
  standUp(true);
  move = null;
  liftRide = null;
  contraptions.end();
  getOut();
  // Coming back: right where you were when you left, if there's room for you there.
  if (joining && resume && resumeAt(resume)) {
    hud.toast('👋 Welcome back! You\'re right where you left off.');
    return;
  }
  // On Paradise Island (nothing brings you home but the airliner): your land there, or the airport.
  if ((joining ? resume?.[0] : player.pos.x) > ISLE_SIDE && airlineUI.places) {
    player.pos.x = ISLE_SIDE + 1;
    player.pos.set(...(landSpawn() || airlineUI.places[1].arrive.slice(0, 3)));
    player.vel.set(0, 0, 0);
    player.flying = false;
    hud.toast('🏝️👋');
    return;
  }
  const blocked = joining && resume; // (there was a spot to go back to, but no room there now)
  const b = settings.bed;
  const van = vanHome();
  if (van) {
    player.vel.set(0, 0, 0);
    hud.toast(joining ? `🚐 Welcome back! You woke up by your ${van.spec.name}.` : `🚐 Back to your ${van.spec.name}!`);
    return;
  }
  const bed = b && !b.van && structures.ofType('bed').find(s => s.x === b.x && s.y === b.y && s.z === b.z);
  const land = !bed && landSpawn();
  player.vel.set(0, 0, 0);
  if (bed) {
    player.pos.set(bed.x + bed.dx + 0.5, bed.y + 1, bed.z + bed.dz + 0.5);
    hud.toast(joining ? '🛏️ Welcome back! You woke up next to your bed.' : '🛏️ Back to your bed!');
  } else if (land) {
    player.pos.set(...land);
    hud.toast(joining ? '🏠 Welcome back to your land!' : '🏠 Home sweet home: back on your land!');
  } else {
    player.respawn();
    if (blocked) hud.toast('👋 Welcome back! Something is in the way where you left off, so here you are at the town square.');
  }
  if (blocked && (bed || land)) hud.toast(`👋 Welcome back! Something is in the way where you left off, so you're ${bed ? 'next to your bed' : 'on your land'}.`);
}

// Puts you back at a spot you left the game at: on the ground under it (if you left in mid air),
// and only if you fit there (nothing built in the way, no car parked on it). Returns whether
// it worked; if not, you go to your usual spawn spot instead.
function resumeAt([x, y, z, yaw]) {
  if (![x, y, z, yaw].every(Number.isFinite)) return false;
  if (offMap(Math.floor(x), Math.floor(z)) || y < -1 || y > WORLD.maxY) return false;
  // Find the ground under the spot (all the way down, if they left from a helicopter up high).
  const cx = Math.floor(x), cz = Math.floor(z);
  let ground = null;
  for (let gy = Math.floor(y + 0.05); gy >= -2; gy--) {
    if (world.isSolid(cx, gy - 1, cz)) {
      ground = gy;
      break;
    }
  }
  if (ground === null) return false;
  const before = player.pos.clone();
  // (Standing on something low, like a step or a chair, stays as it was; in mid air, you land.)
  player.pos.set(x, y - ground <= 0.6 ? Math.max(y, ground) : ground, z);
  if (player.overlapsSomething()) {
    player.pos.copy(before);
    return false;
  }
  player.vel.set(0, 0, 0);
  player.flying = false;
  player.yaw = yaw;
  player.pitch = 0;
  return true;
}

// How big we look (teeny-weeny, ginormous), here and to everyone else: in a seat, never bigger
// than usual.
const bodySize = () => (riding() ? Math.min(1, player.size ?? 1) : player.size ?? 1);

// Where we are and what we're doing, for everyone else (and for picking up here next time).
function sendState() {
  const r = v => Math.round(v * 100) / 100;
  const rot = myCar ? [r(myCar.h), 0] : inBed() ? [r(sleeping.yaw), 0] : [r(player.yaw), r(player.pitch)];
  const ballPos = ball.active && !ball.carried ? [r(ball.pos.x), r(ball.pos.y), r(ball.pos.z)] : 0;
  const balloon = hud.item === BALLOON && !riding() && !sleeping;
  const flags = (sleeping || vanSleep || rv.bed >= 0 ? FLAG.sleeping : 0) | (seated || sliding || loopExpress?.sitting || funRides?.riding || airlineUI.riding || rv.sit || liftRide || contraptions.riding === 'swing' || contraptions.riding === 'zip' || contraptions.riding === 'carousel' ? FLAG.sitting : 0) | (job && job.kind !== 'bus' ? FLAG.pizza : 0) | (contraptions.riding === 'balloon' ? FLAG.hotair : 0) | (player.crouching && !riding() ? FLAG.crouching : 0) |
    (player.jetting && !riding() ? FLAG.jet : 0) | (hud.wearing(TRAIL) && !riding() ? FLAG.trail : 0) | (sledding && !balloon ? FLAG.sled : 0) | (player.parachute && !balloon ? FLAG.parachute : 0) | (player.swimming && !balloon && !riding() ? FLAG.swim : 0) | (perks.has('zoo') && !balloon ? FLAG.parrot : 0) | (perks.has('fire') && !balloon ? FLAG.helmet : 0) |
    (balloon ? FLAG.balloon | (hexToRgb(paintHex()) << 8) : 0);
  const act = idle.lastInput > idle.sent ? 1 : 0; // (pressed a key, moved the mouse, touched the screen since last time: see updateIdle in game.js)
  idle.sent = performance.now();
  net.send({ t: 'state', ts: Math.round(performance.now()), pos: [r(player.pos.x), r(player.pos.y), r(player.pos.z)], rot, pet: myBody.petState(), ball: ballPos, flags, hold: riding() ? '' : hud.item, drone: agency.droneState(player.yaw), act, size: bodySize() });
}

// The blue look under the water (see the render loop).
const underwater = { on: false, el: document.getElementById('underwater') };

// Lamps with real flames (tiki torches and candles), refreshed when the world changes.
let flameLamps = [], flameVersion = -1;

// Effects for structures near you, and teleporting. Returns how loud nearby fires are.
function updateStructures(dt, time) {
  fxTimer -= dt;
  const emit = fxTimer <= 0;
  if (emit) fxTimer = 0.06;
  let fire = 0;
  if (flameVersion !== structures.version) {
    flameVersion = structures.version;
    flameLamps = [...world.lamps].map(k => k.split(',').map(Number)).filter(([x, y, z]) => BLOCKS[world.get(x, y, z) & 255]?.light?.flame);
  }
  if (emit) {
    for (const [x, y, z] of flameLamps) {
      const flame = BLOCKS[world.get(x, y, z) & 255]?.light;
      if (!flame || lightOff(world.get(x, y, z)) || (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 > 30 * 30) continue;
      effects.flame(x + 0.5, y + flame.y + 0.05, z + 0.5, flame.flame);
      if (flame.flame > 0.5) fire = Math.max(fire, loudness(x, y, z, 8) * 0.4);
    }
  }
  for (const s of structures.near(camera.position, 45)) {
    const cx = s.x + 0.5, cz = s.z + 0.5;
    if (s.type === 'campfire') {
      if (emit) {
        effects.flame(cx, s.y + 1.05, cz, 0.9);
        if (Math.random() < 0.3) effects.smokePuff(cx, s.y + 1.8, cz, 0.3);
      }
      fire = Math.max(fire, loudness(cx, s.y, cz, 14) * 0.6);
    } else if (s.type === 'fountain' && emit) {
      for (let i = 0; i < 3; i++) effects.spray(cx, s.y + 0.1, cz);
    } else if (s.type === 'teleporter' && emit && Math.random() < 0.5) {
      effects.sparkle(cx, s.y + 1, cz, 2);
    } else if (s.type === 'disco' && emit && Math.random() < 0.25) {
      const dancers = [myBody, ...avatars.list.values()].filter(a => a.dance > 0 && Math.abs(a.pos.x - cx) < 1.6 && Math.abs(a.pos.z - cz) < 1.6);
      for (const a of dancers) effects.note(a.pos.x, a.pos.y + 2.2, a.pos.z);
    }
  }

  // Stand on a teleporter's lamp for a moment to zoom to the next one.
  teleCooldown -= dt;
  const p = player.pos;
  const tp = !riding() && !sleeping && teleCooldown <= 0 && teleporterAt(p, 0.2);
  if (tp) {
    teleCharge += dt;
    if (emit) effects.sparkle(p.x, p.y, p.z, 3);
    if (teleCharge > 0.6) {
      teleCharge = 0;
      const next = structures.nextTeleporter(tp);
      if (next) {
        const from = p.clone();
        // Your pet comes along too, if it's close by.
        if (myBody.pet?.mover && myBody.pet.mover.pos.distanceTo(p) < 14) petPortal = { t: 0.35, to: next };
        player.pos.set(next.x + 0.5, next.y + 1, next.z + 0.5);
        player.vel.set(0, 0, 0);
        teleportFx(from, player.pos);
        teleCooldown = 2.5;
      } else {
        hud.toast('🌀 Build another teleporter somewhere to travel to it!');
        teleCooldown = 4;
      }
    }
  } else {
    teleCharge = 0;
  }
  teleportThings(dt);

  // Snoring sleepers.
  snoreTimer -= dt;
  if (snoreTimer <= 0) {
    snoreTimer = 1.2;
    for (const a of [myBody, ...avatars.list.values()]) {
      if (a.lying && !(a === myBody && (vanSleep || rv.inside))) effects.snore(a.pos.x + Math.sin(a.yaw) * 1.6, a.pos.y + 0.4, a.pos.z + Math.cos(a.yaw) * 1.6);
    }
    if (vanSleep) effects.snore(vanSleep.car.pos.x, vanSleep.car.pos.y + vanSleep.car.spec.height + 0.3, vanSleep.car.pos.z);
    if (rv.bed >= 0) effects.snore(rv.car.pos.x, rv.car.pos.y + rv.car.spec.height + 0.3, rv.car.pos.z);
  }
  if (sleeping && !structures.ofType('bed').some(b => b === sleeping.bed || (b.x === sleeping.bed.x && b.y === sleeping.bed.y && b.z === sleeping.bed.z))) wakeUp(true);
  return fire;
}

// ---------- The ski lift ----------

let liftRide = null; // { pts, length, d, to }

function rideLift(x, y, z) {
  if (riding() || sleeping || seated || liftRide) return;
  const ride = lifts.ride(x, y, z);
  if (!ride) {
    hud.toast('🚡 A ski lift needs a second Ski Lift chair to ride to (put one at the top of a hill!)');
    return;
  }
  player.flying = false;
  player.vel.set(0, 0, 0);
  liftRide = { ...ride, d: 0 };
  const a = ride.pts[0], b = ride.pts[ride.pts.length - 1];
  player.yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z));
  sounds.click();
  hud.toast(ride.to[1] > y ? '🚡 Up we go! Enjoy the view. (Space to hop off)' : '🚡 Down we go! (Space to hop off)');
}

// Carried along the cable, sitting in the chair (you can look around; Space hops off).
function updateLift(dt, keys) {
  if (!liftRide) return false;
  if (keys.has('Space') && liftRide.d > 1.5) {
    liftRide = null;
    return false;
  }
  liftRide.d += dt * lifts.speed;
  const p = along(liftRide.pts, liftRide.d);
  player.pos.set(p.x, p.y - 0.72, p.z);
  player.vel.set(0, 0, 0);
  if (liftRide.d >= liftRide.length) {
    // Off at the other end: step out beside the chair.
    const [x, y, z] = liftRide.to;
    liftRide = null;
    for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      player.pos.set(x + 0.5 + dx * 1.2, y, z + 0.5 + dz * 1.2);
      if (!player.overlapsSomething()) break;
    }
    sounds.land();
    if (!hud.wearing(SKIS) && isSnowyAt(x, z)) {
      hud.toast(hud.hasGear(SKIS) ? '⛷️ Put your skis on (🎒 Gear, in the 🎉 Fun tab) and ski down!' : '⛷️ No skis? Pick up a pair from the rack in the ski lodge!');
    }
  }
  return true;
}

// ---------- Swings, zip lines, balloons and hoops ----------

function startContraption(s) {
  if (riding() || sleeping || seated || liftRide) return;
  const msg = contraptions.start(s, player);
  if (msg) hud.toast(msg);
}

// A rocket or the merry-go-round: ride it. A volcano, a fish tank, a wishing well: play with it
// (and everyone nearby sees it too).
function playWith(s) {
  if (s.type === 'rocket' || s.type === 'carousel') return startContraption(s);
  const msg = contraptions.use(s);
  if (msg) hud.toast(msg);
  const kind = { volcano: 'volcano', fishtank: 'feed', well: 'wish' }[s.type];
  if (kind) net.send({ t: 'fx', kind, x: s.x, y: s.y, z: s.z });
}

function rideContraption(dt, keys) {
  const on = contraptions.updateRide(dt, keys, player);
  if (contraptions.said) hud.toast(contraptions.said);
  return on;
}

// The ball went through a hoop!
function scored({ item, streak }) {
  const c = item.center;
  effects.sparkle(c.x, c.y, c.z, 30);
  net.send({ t: 'fx', kind: 'sparkle', x: c.x, y: c.y, z: c.z });
  sounds.score(loudness(c.x, c.y, c.z, 30));
  hud.toast(streak >= 3 ? `🏀 SWISH! ${streak} in a row! You're on fire! 🔥` : streak === 2 ? '🏀 SWISH! Two in a row!' : '🏀 SWISH! Score!');
}

// ---------- The live camera ----------

// Where the camera stands: in front of Skye (close up, then a wider shot every few seconds), or
// off to the side when she's talking to someone, so both are in the picture.
function aimNewsCam(dt, time) {
  const rep = npcs.get(REPORTER);
  if (!rep) return;
  const head = rep.pos.clone().setY(rep.pos.y + 1.5);
  const fwd = new THREE.Vector3(-Math.sin(rep.yaw), 0, -Math.cos(rep.yaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const guest = news.guest ? (news.guest === myId ? myBody : avatars.list.get(news.guest)) : null;
  let want, look;
  if (guest && guest.pos.distanceTo(rep.pos) < 9) {
    const g = guest.pos.clone().setY(guest.pos.y + 1.5), mid = head.clone().add(g).multiplyScalar(0.5);
    const across = g.clone().sub(head).setY(0).normalize(), side = new THREE.Vector3(-across.z, 0, across.x);
    const a = clearShot(mid, mid.clone().addScaledVector(side, 4.2)), b = clearShot(mid, mid.clone().addScaledVector(side, -4.2));
    want = a.distanceTo(mid) >= b.distanceTo(mid) ? a : b;
    look = mid;
  } else {
    const wide = Math.floor(time / 9) % 2 === 1;
    want = clearShot(head, head.clone().addScaledVector(fwd, wide ? 4.8 : 2.7).addScaledVector(right, wide ? 1.3 : 0.6).setY(head.y + (wide ? 0.5 : 0.05)));
    look = head.clone().addScaledVector(right, wide ? 0.9 : 0.3).setY(head.y - (wide ? 0.3 : 0.05));
  }
  if (news.cut || newsCam.position.distanceTo(want) > 15) {
    newsCam.position.copy(want);
    news.cut = false;
  } else {
    newsCam.position.lerp(want, 1 - Math.exp(-2.5 * dt));
  }
  // A little hand-held wobble.
  newsCam.lookAt(look.x + Math.sin(time * 1.3) * 0.03, look.y + Math.sin(time * 1.7) * 0.02, look.z + Math.cos(time * 1.1) * 0.03);
}

// From a point toward where the camera wants to be, stopping short of any wall in the way.
function clearShot(from, to) {
  const d = to.distanceTo(from), dir = to.clone().sub(from).normalize();
  let ok = 0;
  for (let s = 0.25; s <= d; s += 0.25) {
    const p = from.clone().addScaledVector(dir, s);
    if (world.isSolid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) break;
    ok = s;
  }
  return from.clone().addScaledVector(dir, Math.max(0.8, ok - 0.3));
}

// The extra pictures (the reflections, the TV news) only show what's near them, and not the
// little things (lamps, flowers, furniture) further than a few steps: they're small pictures,
// and drawing it all was most of their work. showMine puts back what you see yourself.
const REFLECT_VIEW = 64, LIVE_VIEW = 70, EXTRA_PROPS = 24;
function showNear(at, distance) {
  world.propView = EXTRA_PROPS;
  world.updateVisibility(at, distance);
}
function showMine(viewDist) {
  world.propView = quality().props || Infinity;
  world.updateVisibility((airlineUI?.outsideCamera || camera).position, viewDist);
}

// Draws the live picture (several times a second, small, and only while a TV nearby shows it).
// busy: something else heavy is being drawn this frame: the next frame, then.
function renderLive(dt, time, viewDist, busy = false) {
  liveTimer -= dt;
  if (!tvs.wantsLive || !npcs.has(REPORTER)) return;
  aimNewsCam(dt, time);
  if (liveTimer > 0 || busy) return;
  liveTimer = 1 / quality().live;
  // What's drawn (and the sky) goes with the news camera for a moment, and so does your own
  // body, in case you're the one on TV.
  showNear(newsCam.position, LIVE_VIEW);
  sky.sky.position.copy(newsCam.position);
  const bodyShown = myBody.root.visible;
  myBody.root.visible = inGame && !riding();
  tvs.hideLive(true);
  // (The TV camera's picture mustn't redraw the shadows: with only the blocks round the
  // reporter showing, the shadows round you would vanish for a moment, and the whole picture
  // flash brighter. Your own picture redraws them, right after.)
  const shadowsDue = renderer.shadowMap.needsUpdate;
  renderer.shadowMap.needsUpdate = false;
  renderer.setRenderTarget(liveTarget);
  renderer.clear();
  renderer.render(scene, newsCam);
  renderer.setRenderTarget(null);
  renderer.shadowMap.needsUpdate = shadowsDue;
  tvs.hideLive(false);
  myBody.root.visible = bodyShown;
  sky.sky.position.copy(camera.position);
  showMine(viewDist);
}

// ---------- Pizza delivery ----------
// Chef Rosa (or the oven) gives you a pizza and a house to take it to: a glowing marker shows
// where. Get there and you're paid, with a tip if you were quick.

// Since v1.19 the same banner and marker do Dash's 📦 courier routes (a stop at a time, against
// the clock) and Inspector Ivy's 🔍 mysteries (no marker: a warmer/colder meter finds the clue).
// Since v1.28 it's a row in the 📋 To do list, in words (what to do, which way, how long, the pay)
// instead of a strip of pictures that sat on top of the residents' quest card.
let job = null; // { kind, x, z, reward, par, start, sent, ... }
const jobBanner = document.createElement('div');
jobBanner.id = 'job';
jobBanner.className = 'todo-row hidden';
jobBanner.innerHTML = '<span class="todo-icon"></span><span class="todo-body"><span class="todo-what"></span>'
  + '<span class="todo-sub"><span class="todo-arrow">⬆</span><span class="todo-far"></span><span class="todo-how"></span></span></span>'
  + '<span class="todo-pay"></span><button class="todo-quit" title="Give up this job">✕</button>';
const jobRow = sel => jobBanner.querySelector(sel);
const [jobArrow, jobFar, jobHow] = ['.todo-arrow', '.todo-far', '.todo-how'].map(jobRow);
const setText = (el, text) => el.textContent !== text && (el.textContent = text);
jobRow('.todo-quit').addEventListener('click', () => {
  const icon = jobIcon(job?.kind);
  net.send({ t: 'job_quit' });
  if (job?.kind === 'detective') mystery.quit();
  endJob();
  hud.toast(`${icon} Job given up`);
});
const jobIcon = kind => (kind === 'bus' ? '🚌' : kind === 'courier' ? '📦' : kind === 'detective' ? '🔍' : '🍕');
document.getElementById('todo').append(jobBanner);
// What the row says (not every frame: updateJob does the arrow, distance and clock).
function showJobRow() {
  jobRow('.todo-icon').textContent = jobIcon(job.kind);
  jobRow('.todo-what').textContent = job.kind === 'bus' ? `${job.last ? '🏁' : '🚏'} ${job.stop}/${job.of} · ${job.icon} ${job.name}` : job.kind === 'courier' ? `Deliver package ${job.stop} of ${job.of} to the 📦 house`
    : job.kind === 'detective' ? (job.accuse ? 'Go back to the ❓ and say who did it!' : `Find clue ${job.clue} of ${job.of} near ${job.icon} ${job.name}`)
      : 'Take the pizza to the 🍕 house';
  jobRow('.todo-pay').textContent = job.reward ? `🪙 ${job.reward}` : '';
  jobBanner.classList.remove('hidden');
  showTodo();
}

const jobMarker = (() => {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 40, 12, 1, true).translate(0, 20, 0),
    new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  // (What's drawn on it: 🍕 or 📦. Only redrawn when that changes.)
  g.setIcon = icon => {
    if (g.icon === icon) return;
    g.icon = icon;
    ctx.clearRect(0, 0, 128, 128);
    ctx.font = '100px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, 64, 70);
    tex.needsUpdate = true;
  };
  g.setIcon('🍕');
  const pizza = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, fog: false }));
  pizza.scale.setScalar(1.6);
  pizza.renderOrder = 12;
  g.add(beam, pizza);
  g.pizza = pizza;
  g.visible = false;
  scene.add(g);
  return g;
})();

// 🚌 The way to the next stop (since v1.62; the rules are in shared/busline.js): a blue line along
// the road, and on the map. One flat strip, made again at each stop.
const busLine = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x2196f3, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
busLine.visible = false;
busLine.frustumCulled = false;
busLine.renderOrder = 2;
scene.add(busLine);
function drawBusLine(path) {
  busLine.visible = !!path;
  if (minimap) minimap.route = path;
  if (!path) return;
  const pos = [], W = 0.45, Y = 0.14;
  for (let i = 0; i + 3 < path.length; i += 2) {
    const [ax, az, bx, bz] = path.slice(i, i + 4), d = Math.hypot(bx - ax, bz - az) || 1, ux = ((bx - ax) / d) * W, uz = ((bz - az) / d) * W;
    const c = [[ax - ux - uz, az - uz + ux], [ax - ux + uz, az - uz - ux], [bx + ux - uz, bz + uz + ux], [bx + ux + uz, bz + uz - ux]];
    for (const k of [0, 1, 2, 2, 1, 3]) pos.push(c[k][0], Y, c[k][1]);
  }
  busLine.geometry.dispose();
  busLine.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}
const inBus = () => !!myCar && (myCar.kind === 'citybus' || myCar.kind === 'bus');
// The nearest bus nobody's driving (to point the way to).
let freeBus = null, freeBusAt = 0;
function nearestBus() {
  const now = performance.now();
  if (now < freeBusAt) return freeBus;
  freeBusAt = now + 500;
  freeBus = null;
  let best = Infinity;
  for (const c of cars.list.values()) {
    if ((c.kind !== 'citybus' && c.kind !== 'bus') || c.driver || c.aboard) continue;
    const d = c.pos.distanceTo(player.pos);
    if (d < best) [best, freeBus] = [d, c];
  }
  return freeBus;
}
net.on('bus_note', ({ what, paid }) => {
  if (what === 'doors') {
    sounds.pop();
    hud.toast('🚏 🚪 ⏳');
  } else if (what === 'wait') hud.toast('🚏 ✋ ⏳');
  else if (what === 'route') hud.toast('🗺️ ↩️ 🟦');
  else if (what === 'bump') hud.toast('💥 🚌 😬');
  else if (what === 'paid') {
    sounds.coin();
    hud.toast(`🚏 ✓ +${paid} 🪙`);
  }
});

function endJob() {
  job = null;
  drawBusLine(null);
  jobMarker.visible = false;
  jobBanner.classList.add('hidden');
  showTodo();
}

net.on('job', msg => {
  const { x, z, reward, par, again, kind } = msg;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return;
  if (kind === 'bus') {
    // 🚌 The next stop on the route, and the way there.
    job = { kind, x, z, stop: msg.stop, of: msg.of, last: !!msg.last, icon: msg.icon, name: msg.name, reward, end: performance.now() + (msg.left || 0) * 1000, left: msg.left || 0, going: !!msg.going };
    jobMarker.setIcon(msg.last ? '🏁' : '🚏');
    drawBusLine(Array.isArray(msg.path) && msg.path.length >= 4 && msg.path.every(Number.isFinite) ? msg.path : null);
    if (msg.paid) {
      sounds.coin();
      if (myCar) effects.sparkle(myCar.pos.x, myCar.pos.y + 3, myCar.pos.z, 24);
      hud.toast(`${msg.good ? '⭐' : '🚏'} +${msg.paid} 🪙${msg.off ? ` · 👋 ${msg.off}` : ''}${msg.on ? ` · 🧍 +${msg.on}` : ''}`);
    } else if (!again) {
      sounds.magic();
      hud.toast(`🚌 ➡️ 🚏 × ${msg.of - 1} ➡️ 🏁 🪙🪙🪙`);
    }
  } else if (kind === 'courier') {
    // 📦 The next stop on the route (and the route's clock: msg.left seconds).
    job = { kind, x, z, reward, bonus: msg.bonus, stop: msg.stop, of: msg.of, end: performance.now() + (msg.left || 0) * 1000, sent: false };
    jobMarker.setIcon('📦');
    if (msg.delivered) {
      sounds.coin();
      effects.sparkle(player.pos.x, player.pos.y + 1, player.pos.z, 20);
      hud.toast(`📦 Delivered! +${msg.delivered} 🪙  Next: package ${msg.stop} of ${msg.of}`);
    } else if (!again) {
      sounds.magic();
      hud.toast(`📦 ${msg.of} packages to deliver! All in ${Math.floor(msg.left / 60)}:${String(msg.left % 60).padStart(2, '0')} for +${msg.bonus} 🪙 extra`);
    }
  } else if (kind === 'detective') {
    // 🔍 A case (since v1.30, a whole story: mysteryui.js plays its scenes and shows the clue).
    job = { kind, x, z, place: msg.place, icon: msg.icon, name: msg.name, clue: msg.clue, of: msg.of, accuse: !!msg.accuse, sent: false };
    if (msg.next) {
      sounds.magic();
      effects.sparkle(player.pos.x, player.pos.y + 1, player.pos.z, 30);
      mystery.found(msg, player);
    } else if (again) mystery.resume(msg);
    else {
      sounds.magic();
      mystery.start(msg, player);
    }
  } else {
    job = { x, z, reward, par, start: performance.now(), sent: false };
    jobMarker.setIcon('🍕');
    if (!again) {
      sounds.magic();
      hud.toast(`🍕 Take this pizza to the house with the 🍕 marker! (${reward} coins, and a tip if you're quick)`);
    }
  }
  showJobRow();
});
net.on('job_done', msg => {
  const { coins, fast, kind, total } = msg;
  const at = player.pos;
  effects.sparkle(at.x, at.y + 1, at.z, kind ? 60 : 30);
  sounds.coin();
  if (kind === 'bus') {
    if (fast) effects.heartsAt(at.x, at.y + 3, at.z, 10);
    sounds.party?.();
    hud.toast(`🚌🏁 ${fast ? '⭐ ' : ''}+${total} 🪙 🎉`);
  } else if (kind === 'courier') {
    if (fast) effects.heartsAt(at.x, at.y + 2, at.z, 8);
    hud.toast(fast ? `📦🏁 All delivered, in time! +${coins} 🪙 (${total} 🪙 in all) 🎉` : `📦🏁 All delivered! +${coins} 🪙 (${total} 🪙 in all)`);
  } else if (kind === 'detective') {
    // (After they own up: mysteryui.js plays that, then says how many coins.)
    sounds.party?.();
    mystery.solved(msg, player);
  } else hud.toast(fast ? `🍕 Delivered, and fast! +${coins} coins (with a tip)! Get another one at the Pizza Palace.` : `🍕 Delivered! +${coins} coins. Get another one at the Pizza Palace.`);
  endJob();
});

// 🔍 Not that one! They say why (and you can guess again).
net.on('case_wrong', msg => mystery.wrong(msg));

function updateJob(dt, time) {
  if (!job) return;
  if (job.kind === 'detective') {
    jobMarker.visible = false;
    const toPlace = Math.hypot(player.pos.x - job.place[0], player.pos.z - job.place[1]);
    const d = Math.hypot(player.pos.x - job.x, player.pos.z - job.z);
    // (Far away, the arrow points to the place; close by, straight to the clue: a big glowing
    // thing under a ❓, with a beam of light.)
    const far = toPlace > 60 && d > 40;
    pointTo(jobArrow, jobFar, far ? job.place[0] : job.x, far ? job.place[1] : job.z, player, camera, 2);
    setText(jobHow, far ? '' : job.accuse ? '🔍 Everybody\'s waiting!' : '🔍 Look for the ❓');
    if (mystery.busy) return;
    // (Back after the scenes were cut short: everybody gathers again.)
    if (job.accuse) {
      if (d < 6) mystery.lineup(undefined, player);
      return;
    }
    if (d < 2.5 && !job.sent) {
      job.sent = true;
      net.send({ t: 'job_done' });
      setTimeout(() => job && (job.sent = false), 2000);
    }
    return;
  }
  if (job.kind === 'bus') {
    // (Not in a bus? The way to one.)
    const bus = inBus(), to = bus ? null : nearestBus();
    jobMarker.visible = true;
    jobMarker.position.set(job.x, 0, job.z);
    jobMarker.pizza.position.y = 5 + Math.sin(time * 2.5) * 0.25;
    jobMarker.pizza.material.rotation = 0;
    pointTo(jobArrow, jobFar, to ? to.pos.x : job.x, to ? to.pos.z : job.z, player, camera, 3);
    const s = job.going ? Math.max(0, (job.end - performance.now()) / 1000) : job.left;
    setText(jobHow, bus ? (s > 0 ? `⏱ ${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')} ⭐` : '⏱ 🐢') : '➡️ 🚌');
    return;
  }
  // The spot is on the ground just outside the door (under any roof that hangs over the step):
  // the lowest open space there, from the ground up.
  let ground = 0;
  while (ground < 60 && (world.isSolid(Math.floor(job.x), ground, Math.floor(job.z)) || world.isSolid(Math.floor(job.x), ground + 1, Math.floor(job.z)))) ground++;
  jobMarker.visible = true;
  jobMarker.position.set(job.x, ground, job.z);
  jobMarker.pizza.position.y = 3.2 + Math.sin(time * 2.5) * 0.25;
  jobMarker.pizza.material.rotation = Math.sin(time * 1.5) * 0.3;
  const d = Math.hypot(player.pos.x - job.x, player.pos.z - job.z);
  const left = job.kind === 'courier' ? Math.max(0, (job.end - performance.now()) / 1000) : Math.max(0, job.par - (performance.now() - job.start) / 1000);
  const clock = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
  pointTo(jobArrow, jobFar, job.x, job.z, player, camera, 3);
  if (job.kind === 'courier') setText(jobHow, left > 0 ? `⏱ ${clock} left for +${job.bonus || 0} 🪙 extra` : '⏱ too late for the extra');
  else setText(jobHow, left > 0 ? `⏱ ${clock} for a tip` : 'no tip now, but they\'re still hungry!');
  if (d < 3 && Math.abs(player.pos.y - ground) < 3 && !job.sent) {
    job.sent = true;
    net.send({ t: 'job_done' });
    setTimeout(() => job && (job.sent = false), 2000);
  }
}

// ---------- Snow ----------
// Snowflakes drift down around you up in the snowy country, skis throw up powder, and hot tubs
// bubble.

const snowfall = (() => {
  const n = 700, pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pos[i] = (Math.random() - 0.5) * 50;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.14, transparent: true, opacity: 0, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  return pts;
})();
let powderTimer = 0, fizzTimer = 0;

function updateSnow(dt, time) {
  const c = camera.position;
  const cold = Math.max(0, Math.min(1, (SNOW_LINE - c.z) / 12));
  snowfall.material.opacity = cold * 0.85;
  snowfall.visible = cold > 0;
  if (cold > 0) {
    const a = snowfall.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      a[i + 1] -= dt * (1.2 + (i % 7) * 0.12);
      a[i] += Math.sin(time * 0.7 + i) * dt * 0.3;
      // (Not indoors: a flake that's under a roof goes back up to the sky.)
      if (a[i + 1] < -12 || weather?.sheltered(c.x + a[i], c.y + a[i + 1], c.z + a[i + 2])) a[i + 1] = 12 - Math.random() * 2;
    }
    snowfall.geometry.attributes.position.needsUpdate = true;
    snowfall.position.set(c.x, c.y, c.z);
  }
  // Powder spraying up behind the skis.
  powderTimer -= dt;
  if (player.skiing && powderTimer <= 0) {
    powderTimer = 0.05;
    effects.powder(player.pos.x, player.pos.y + 0.1, player.pos.z, Math.hypot(player.vel.x, player.vel.z) / 20);
  }
  // Bubbles in hot tubs nearby.
  fizzTimer -= dt;
  if (fizzTimer <= 0) {
    fizzTimer = 0.12;
    for (const [x, y, z] of hotTubs()) {
      if ((x - c.x) ** 2 + (z - c.z) ** 2 > 400) continue;
      effects.fizz(x + 0.2 + Math.random() * 0.6, y + 0.55, z + 0.2 + Math.random() * 0.6);
    }
  }
}

// Someone far off isn't drawn (on the lower settings), and only people near you cast shadows
// (since v0.86: each person is a dozen parts, and with 60 people about town their shadows were
// most of the work of drawing the shadows in the town square). Each part remembers whether it
// casts one at all.
const PEOPLE_SHADOWS = 30;
function showPerson(a, viewSq) {
  const d2 = a.pos.distanceToSquared(camera.position);
  a.root.visible = d2 < viewSq && !a.cloaked;
  const shade = d2 < PEOPLE_SHADOWS * PEOPLE_SHADOWS;
  if (a.shadows === shade && a.shadowParts === a.root.children.length) return;
  a.shadows = shade;
  a.shadowParts = a.root.children.length; // (dressed differently: set up again)
  a.root.traverse(o => {
    if (!o.isMesh) return;
    o.userData.casts ??= o.castShadow;
    o.castShadow = shade && o.userData.casts;
  });
}

// Where the hot tubs are (worked out again only when the world changes: there are thousands of
// lights to look through).
let tubCache = { revision: -1, list: [] };
function hotTubs() {
  if (tubCache.revision === world.revision) return tubCache.list;
  const list = [];
  for (const k of world.lamps) {
    const [x, y, z] = k.split(',').map(Number);
    if (BLOCKS[blockId(world.get(x, y, z))]?.hotTub) list.push([x, y, z]);
  }
  return (tubCache = { revision: world.revision, list }).list;
}

// ---------- Teleporters ----------
// Not just people: the ball, pets, vehicles and water balloons zoom through them too.

let tpCache = { version: -1, list: [] };
let ballTele = 0, carTele = 0, petOnTele = 0, petPortal = null;

function teleporters() {
  if (tpCache.version !== structures.version) tpCache = { version: structures.version, list: structures.ofType('teleporter') };
  return tpCache.list;
}

// The teleporter whose lamp `p` is on top of (no higher than `above` over it).
function teleporterAt(p, above = 0.25) {
  const x = Math.floor(p.x), z = Math.floor(p.z);
  return teleporters().find(t => t.x === x && t.z === z && p.y > t.y + 0.9 && p.y < t.y + 1 + above) || null;
}

// Sparkles where something went in and where it came out (`share`: everyone sees them; things
// everyone's game moves by itself, like water balloons, don't need to tell anyone).
function teleportFx(a, b, share = true) {
  effects.sparkle(a.x, a.y, a.z, 25);
  effects.sparkle(b.x, b.y, b.z, 35);
  if (Math.max(loudness(a.x, a.y, a.z, 30), loudness(b.x, b.y, b.z, 30)) > 0) sounds.whoosh();
  if (!share) return;
  const r = v => Math.round(v * 100) / 100;
  for (const q of [a, b]) net.send({ t: 'fx', kind: 'sparkle', x: r(q.x), y: r(q.y), z: r(q.z) });
}

function teleportThings(dt) {
  if (teleporters().length < 2) return;
  ballTele -= dt;
  carTele -= dt;

  // The ball: it pops out of the next one and rolls off (and a pet fetching it dives in after it).
  if (ball.active && !ball.carried && ballTele <= 0) {
    const tp = teleporterAt(ball.pos, 0.6), next = tp && structures.nextTeleporter(tp);
    if (next) {
      const from = ball.pos.clone();
      const a = Math.random() * Math.PI * 2, sp = Math.max(2.5, Math.hypot(ball.vel.x, ball.vel.z));
      ball.pos.set(next.x + 0.5, next.y + 1.5, next.z + 0.5);
      ball.vel.set(Math.cos(a) * sp, 3.5, Math.sin(a) * sp);
      ball.trailPts.length = 0;
      ball.restTime = 0;
      ballTele = 1.5;
      teleportFx(from, ball.pos);
      const m = myBody.pet?.mover;
      if (m && myBody.brain?.state === 'fetch' && m.pos.distanceTo(from) < 25) petPortal = { t: 0.8, to: next };
    }
  }

  // Our pet: when it walks onto one, or comes along after us (or after the ball).
  const m = myBody.pet?.mover;
  if (m && !myBody.seat) {
    if (petPortal) {
      petPortal.t -= dt;
      if (petPortal.t <= 0) {
        movePetTo(petPortal.to);
        petPortal = null;
      }
    } else {
      const tp = teleporterAt(m.pos, 0.3);
      petOnTele = tp ? petOnTele + dt : 0;
      const next = tp && petOnTele > 0.4 && structures.nextTeleporter(tp);
      if (next) {
        petOnTele = 0;
        movePetTo(next);
      }
    }
  }

  // The vehicle we're driving: drive into one (or land on it) and it comes out of the next one,
  // still going the same way.
  if (myCar && carTele <= 0) {
    const p = myCar.pos;
    const tp = teleporters().find(t => Math.hypot(t.x + 0.5 - p.x, t.z + 0.5 - p.z) < 2.3 && p.y > t.y - 0.6 && p.y < t.y + 1.8);
    const next = tp && structures.nextTeleporter(tp);
    if (next) {
      const spot = cars.spotNear(myCar, next.x + 0.5, next.y, next.z + 0.5);
      carTele = 3;
      if (!spot) hud.toast('🌀 There\'s no room for your vehicle at the next teleporter!');
      else {
        const from = p.clone();
        p.set(...spot);
        myCar.target.copy(p);
        myCar.vel.y = 0;
        teleportFx(from, p);
        sendCarState();
      }
    }
  }

}

// A water balloon flying into a teleporter comes out of the next one (every game moves water
// balloons the same way by itself, so nobody needs telling).
function teleportBalloon(f) {
  if ((f.tele || 0) > f.age || teleporters().length < 2) return false;
  const tp = teleporterAt(f.pos, 0.7), next = tp && structures.nextTeleporter(tp);
  if (!next) return false;
  const from = f.pos.clone();
  f.pos.set(next.x + 0.5, next.y + 1.6, next.z + 0.5);
  f.vel.y = Math.abs(f.vel.y) * 0.6 + 4;
  f.tele = f.age + 0.6;
  teleportFx(from, f.pos, false);
  return true;
}

// Puts our pet beside a teleporter's lamp (not on it, or it would go straight back).
function movePetTo(t) {
  const m = myBody.pet.mover, from = m.pos.clone();
  const side = Math.random() < 0.5 ? 1 : -1;
  const spot = new THREE.Vector3(t.x + 0.5 + side, t.y + 1, t.z + 0.5);
  m.place(spot);
  myBody.pet.pos.copy(spot);
  teleportFx(from, spot);
}

// ---------- Building ----------

let hit = null;
let target = null; // { car } or { pet } when looking at one
const lookDir = new THREE.Vector3();
const eye = new THREE.Vector3();
let hitState = { key: null, count: 0, timer: 0 };
const GRASS_BLOCK = 1, DIRT_BLOCK = 2, STONE_BLOCK = 3;
let treeTipShown = false;

// Cracks on a block you're hammering (it breaks on the third hit).
const crack = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = 'rgba(0,0,0,0.9)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 7; i++) {
    let x = 32, y = 32;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const a = (i / 7) * Math.PI * 2 + Math.random() * 0.5;
    for (let j = 0; j < 4; j++) {
      x += Math.cos(a + (Math.random() - 0.5)) * 9;
      y += Math.sin(a + (Math.random() - 0.5)) * 9;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.012, 1.012, 1.012), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
})();

function setBlock(x, y, z, b) {
  if (!world.set(x, y, z, b)) return false;
  net.send({ t: 'set', x, y, z, b });
  return true;
}

function blockedByPlayer(x, y, z) {
  if (player.overlapsBlock(x, y, z)) return true;
  for (const a of avatars.list.values()) {
    const p = a.pos;
    if (x + 1 > p.x - 0.3 && x < p.x + 0.3 && y + 1 > p.y && y < p.y + 1.8 && z + 1 > p.z - 0.3 && z < p.z + 0.3) return true;
  }
  return false;
}

// Makes every column of the garage door at (x, y, z) the same height: at least 3 blocks, as
// tall as its tallest column, plus `extra` rows. Only builds where there's room.
function growGarage(x, y, z, extra) {
  const columns = world.doorRow(x, y, z).cells.map(([cx, cy, cz]) => ({ cx, cz, ...world.doorColumn(cx, cy, cz) }));
  const tall = Math.max(3, ...columns.map(c => c.hi - c.lo + 1 + extra));
  const open = blockMeta(world.get(x, y, z)) & DOOR_OPEN;
  for (const c of columns) {
    const top = world.get(c.cx, c.hi, c.cz);
    for (let yy = c.hi + 1; yy < c.lo + tall; yy++) {
      const here = world.get(c.cx, yy, c.cz);
      if (!inBounds(c.cx, yy, c.cz) || (here && !isReplaceable(here)) || !canBuildAt(c.cx, c.cz)) break;
      setBlock(c.cx, yy, c.cz, makeBlock(DOOR, (blockMeta(top) & 3) | DOOR_TOP | open));
    }
  }
}

// Opens or closes a door, together with the doors next to it (double doors and garage doors).
function toggleDoor(x, y, z) {
  const parts = world.doorGroup(x, y, z);
  if (!parts.length) return;
  const opening = !(blockMeta(world.get(x, y, z)) & DOOR_OPEN);
  // Everything in the group ends up the same way (open or closed).
  const changes = parts.map(([px, py, pz, v]) => [px, py, pz, v, setDoorOpen(v, opening)]).filter(c => c[3] !== c[4]);
  // Vehicles parked in the doorway (that would be shut in by closing it).
  const near = [...cars.list.values()].filter(c => c.pos.distanceTo(new THREE.Vector3(x, y, z)) < 12);
  const inDoorway = () => near.filter(c => cars.blocked(c.spec, c.pos.x, c.pos.y, c.pos.z, c.h, c.id, c.outline));
  const stuckBefore = new Set(inDoorway());
  for (const [px, py, pz, , nv] of changes) world.set(px, py, pz, nv);
  if (player.overlapsSomething() || (!opening && inDoorway().some(c => !stuckBefore.has(c)))) {
    // Don't close a door on yourself (or on a car).
    for (const [px, py, pz, v] of changes) world.set(px, py, pz, v);
    return;
  }
  for (const [px, py, pz, , nv] of changes) net.send({ t: 'set', x: px, y: py, z: pz, b: nv });
  if (world.doorRole(x, y, z).kind === 'garage') {
    const { lo, hi } = world.doorColumn(x, y, z);
    sounds.garage(opening, World.rollSeconds(hi - lo + 1));
  }
  else sounds.door(opening);
}

// What a click on this block affects: a whole door (or one column of a garage door), a
// whole ladder, or just the block.
function blockGroup(x, y, z, v) {
  if (shapeOf(v) === 'door') return world.doorColumnCells(x, y, z);
  if (shapeOf(v) === 'ladder' || blockId(v) === ELEVATOR) return world.ladderCells(x, y, z);
  if (blockId(itemOf(v)) === BED) return bedCells(x, y, z, v);
  return [[x, y, z, v]];
}

// Hammer hits: blocks crack on the first two hits and break on the third.
function hitBlock() {
  if (hit?.ground && hit.dig) return digGround(...hit.dig);
  if (hit?.bedrock) {
    sounds.crack();
    // (Under a hole: the earth. Only Tunnel Diggers can dig into it. Further down: the bedrock.)
    if (hit.deep && isTunnelY(hit.block[1]) && !world.digger) hud.toast('⛏️🔒 Digger Dot 🚚');
    else hud.toast("🪨 That's bedrock, the very bottom of the world. Nothing can break it!");
    return;
  }
  if (!hit || hit.ground) {
    sounds.swing();
    return;
  }
  const [x, y, z] = hit.block;
  if (BLOCKS[blockId(itemOf(hit.value))]?.secretFile) {
    sounds.crack();
    hud.toast('🔒 It\'s TOP SECRET: it can\'t be broken! Right-click it to read it.');
    return;
  }
  if (!canBuildAt(x, z)) {
    notifyLand(x, z);
    return;
  }
  const key = hit.block.join(',');
  if (hitState.key !== key) hitState = { key, count: 0, timer: 0 };
  hitState.count++;
  hitState.timer = 2.5;
  // Glass and carpet break with one hit; everything else takes three.
  const hits = BLOCKS[blockId(hit.value)]?.fragile || perks.has('builder') ? 1 : 3; // (Master Builders: one hit)
  if (hitState.count < hits) {
    sounds.crack();
    particles.burst(x, y, z, blockMaterial(materials, hit.value), 3);
    crack.position.set(x + 0.5, y + 0.5, z + 0.5);
    crack.material.opacity = hitState.count === 1 ? 0.45 : 0.9;
    crack.visible = true;
    return;
  }
  hitState.key = null;
  crack.visible = false;
  if (floorOf(hit.value) && (hit.part === 'floor' || shapeOf(hit.value) !== 'door')) {
    // A torch on a sidewalk (or among railings): knock off the part you hit, keep the rest.
    // Hitting the floor takes its railings off first, then the floor itself.
    const item = itemOf(hit.value), floor = floorOf(hit.value);
    const rest = hit.part !== 'floor' ? floor : railMask(floor) && shapeOf(floor) === 'flat' ? stack(item, blockId(floor)) : item;
    setBlock(x, y, z, rest);
    particles.burst(x, y, z, hit.part === 'floor' ? blockMaterial(materials, floor) : blockMaterial(materials, item));
    sounds.break();
    return;
  }
  if (shapeOf(hit.value) === 'flat' && railMask(hit.value)) {
    // A railing on a sidewalk (or carpet…): take the railing (and its paint) off and leave the floor.
    setBlock(x, y, z, blockId(hit.value));
    particles.burst(x, y, z, materials[RAILING]);
    sounds.break();
    return;
  }
  const parts = blockGroup(x, y, z, hit.value);
  for (const [px, py, pz, v] of parts) {
    // Anything standing on a carpet (like a door) leaves the carpet behind.
    if (setBlock(px, py, pz, floorOf(v))) particles.burst(px, py, pz, blockMaterial(materials, v));
  }
  sounds.break();
}

// The hammer on the ground: three hits dig out the grass, down to the bedrock. (Tunnel Diggers:
// further down too, into the earth, to make secret tunnels.)
function digGround(x, y, z) {
  if (x > ISLE_SIDE) return hud.toast('🏝️🌊🚫⛏️');
  if (!canBuildAt(x, z)) {
    notifyLand(x, z);
    return;
  }
  const key = `ground:${x},${y},${z}`;
  if (hitState.key !== key) hitState = { key, count: 0, timer: 0 };
  hitState.count++;
  hitState.timer = 2.5;
  const dirt = blockMaterial(materials, DIRT_BLOCK);
  if (hitState.count < 3) {
    sounds.crack();
    particles.burst(x, y, z, dirt, 3);
    crack.position.set(x + 0.5, y + 0.5, z + 0.5);
    crack.material.opacity = hitState.count === 1 ? 0.45 : 0.9;
    crack.visible = true;
    return;
  }
  hitState.key = null;
  crack.visible = false;
  if (y === -1) setHoleHere(x, z, true);
  else if (world.setTunnel(x, y, z, true)) ground.tunnelChanged(x, y, z);
  net.send({ t: 'dig', x, y, z });
  particles.burst(x, y, z, dirt, 8);
  sounds.break();
  if (y < -1) return;
  if (!digTipShown) {
    digTipShown = true;
    hud.toast('🕳️ You dug down to the bedrock! The grass grows back by itself in a couple of minutes (or fill it with Grass or Dirt).');
  }
}
let digTipShown = false;

// Grass or Dirt put into a hole (or a tunnel) fills it back in with earth. Anything else goes in
// it like anywhere else: a pond, a glass floor, a lamp in the ground… (and then it stays).
function fillHole(item, x, y, z) {
  if (!world.openBelow(x, y, z)) return false;
  if (item !== GRASS_BLOCK && item !== DIRT_BLOCK) return false; // (place it as usual)
  if (!canBuildAt(x, z)) {
    notifyLand(x, z);
    return true;
  }
  if (world.get(x, y, z) || blockedByPlayer(x, y, z)) return true;
  if (y === -1) setHoleHere(x, z, false);
  else if (world.setTunnel(x, y, z, false)) ground.tunnelChanged(x, y, z);
  net.send({ t: 'fill', x, y, z });
  sounds.place();
  return true;
}

// ---------- Slides ----------
// Slide blocks go down in a line, a step lower each. A new one placed just below and beside
// another lines up with it (it carries on the way that one goes); otherwise it slopes down away
// from you.
const FACE_DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // (which way each facing points)
const isSlide = (x, y, z) => !!BLOCKS[blockId(world.get(x, y, z))]?.slide;
function slideFacing(x, y, z) {
  for (let f = 0; f < 4; f++) {
    const [dx, dz] = FACE_DIRS[f];
    if (isSlide(x - dx, y + 1, z - dz)) return f; // (one above, behind: carry on its way)
  }
  return null;
}
// The whole slide a block is part of, top to bottom: [[x, y, z], ...].
function slideChain(x, y, z) {
  const step = (cx, cy, cz, up) => {
    for (const [dx, dz] of FACE_DIRS) if (isSlide(cx + dx, cy + (up ? 1 : -1), cz + dz)) return [cx + dx, cy + (up ? 1 : -1), cz + dz];
    return null;
  };
  let top = [x, y, z];
  for (let i = 0; i < 64; i++) {
    const up = step(...top, true);
    if (!up) break;
    top = up;
  }
  const chain = [top];
  for (let i = 0; i < 64; i++) {
    const down = step(...chain.at(-1), false);
    if (!down || chain.some(c => c[0] === down[0] && c[1] === down[1] && c[2] === down[2])) break;
    chain.push(down);
  }
  return chain;
}
// Whee! Down the slide (sitting, faster and faster), and off the end.
let sliding = null;
function startSlide(x, y, z) {
  const chain = slideChain(x, y, z);
  if (riding() || sliding) return;
  const last = chain.at(-1), prev = chain.at(-2) || [last[0], last[1] + 1, last[2]];
  const dir = [last[0] - prev[0], last[2] - prev[2]];
  // The path: from the top of the first block's high end, down each one, and out past the end.
  const pts = chain.map(([cx, cy, cz], i) => {
    const next = chain[i + 1] || [cx + dir[0], cy - 1, cz + dir[1]];
    const dx = next[0] - cx, dz = next[2] - cz;
    return new THREE.Vector3(cx + 0.5 - dx * 0.5, cy + 1, cz + 0.5 - dz * 0.5);
  });
  pts.push(new THREE.Vector3(last[0] + 0.5 + dir[0] * 0.5, last[1] + 0.12, last[2] + 0.5 + dir[1] * 0.5));
  sliding = { pts, i: 0, speed: 3, dir };
  player.vel.set(0, 0, 0);
  player.pos.copy(pts[0]);
  sounds.whoosh();
  net.send({ t: 'slid' });
}
function updateSlide(dt) {
  const s = sliding;
  s.speed = Math.min(11, s.speed + dt * 9);
  let left = s.speed * dt;
  while (left > 0 && s.i < s.pts.length - 1) {
    const to = s.pts[s.i + 1], d = player.pos.distanceTo(to);
    if (d <= left) {
      player.pos.copy(to);
      left -= d;
      s.i++;
    } else {
      player.pos.lerp(to, left / d);
      left = 0;
    }
  }
  player.vel.set(0, 0, 0);
  if (s.i >= s.pts.length - 1) {
    // Off the end, still going!
    sliding = null;
    player.vel.set(s.dir[0] * s.speed * 0.6, 1.5, s.dir[1] * s.speed * 0.6);
    hud.toast('🎢 Wheee!');
  }
}

function placeBlock(item) {
  const def = BLOCKS[item];
  if (hit.place[1] < 0 && fillHole(item, ...hit.place)) return;
  if (def.shape === 'rail') return placeRail();
  if (def.shape === 'picture') return placePicture(item);
  // Furniture turns to face you, speed pads point the way you're looking, and each new
  // music block plays the next note up.
  const placed = def.slide ? makeBlock(item, slideFacing(...hit.place) ?? facingTowards(player.yaw + Math.PI))
    : def.speedPad ? makeBlock(item, facingTowards(player.yaw + Math.PI))
    : def.facing ? makeBlock(item, facingTowards(player.yaw)) : def.music ? makeBlock(item, nextNote) : item;
  if (def.crop) {
    // Seeds: in grass or dirt (the ground, or a Grass or Dirt block), with nothing there yet.
    const [x, y, z] = hit.place;
    const below = y === 0 ? (world.isSolid(x, -1, z) ? 1 : 0) : blockId(world.get(x, y - 1, z));
    if (below !== 1 && below !== 2) return hud.toast('🌱👉 🟩🟫');
  }
  if (isFlower(placed)) {
    // Flowers only grow in the earth (the ground, or a Grass or Dirt block), not on a floor or a
    // table: there, a Flower Pot. (The server checks too.)
    const [x, y, z] = hit.value && isReplaceable(hit.value) ? hit.block : hit.place;
    const under = world.get(x, y - 1, z);
    const below = y === 0 ? (world.isSolid(x, -1, z) ? (under ? blockId(under) : 1) : 0) : blockId(under);
    if (!flowerFits(placed, below) || floorOf(world.get(x, y, z))) return hud.toast('🌷👉 🟩🟫');
  }
  if (def.shape === 'model' && item !== BED && !def.crop && !isFlower(placed) && placeOnFloor(placed)) return;
  if (def.shape === 'flat' && placeUnder(item)) return;
  let [x, y, z] = hit.value && isReplaceable(hit.value) ? hit.block : hit.place;
  if (!canBuildAt(x, z)) {
    notifyLand(x, z);
    return;
  }
  const shape = BLOCKS[item].shape || 'cube';
  const existing = world.get(x, y, z);
  if (!(inBounds(x, y, z) || world.openBelow(x, y, z)) || (existing && !isReplaceable(existing))) return;
  if (railMask(existing)) {
    hud.toast('🚧 There\'s a railing there. Take it off with the hammer first.');
    return;
  }
  if (shape === 'ladder') {
    placeLadder();
    return;
  }
  if (BLOCKS[item]?.isleOnly && x < ISLE_SIDE) return hud.toast('🏝️👈'); // (from Tiki Treasures: it only goes on the island)
  if (BLOCKS[item]?.elevator) {
    placeElevator();
    return;
  }
  if (item === BED) {
    placeBed(item, x, y, z);
    return;
  }
  if (shape === 'door') {
    // A door on top of a garage door makes the whole garage door one row taller.
    const below = world.get(x, y - 1, z);
    if (shapeOf(below) === 'door' && world.doorRole(x, y - 1, z).kind === 'garage') {
      growGarage(x, y - 1, z, 1);
      sounds.place();
      return;
    }
    const above = world.get(x, y + 1, z);
    if (!inBounds(x, y + 1, z) || (above && !isReplaceable(above))) return;
    if (blockedByPlayer(x, y, z) || blockedByPlayer(x, y + 1, z)) return;
    // Next to another door? Line up with it so they work as double (or garage) doors.
    let facing = doorFacingFromYaw(player.yaw);
    for (const [dx, dz, parity] of [[1, 0, 0], [-1, 0, 0], [0, 1, 1], [0, -1, 1]]) {
      const n = world.get(x + dx, y, z + dz);
      if (shapeOf(n) === 'door' && (blockMeta(n) & 3) % 2 === parity) {
        facing = blockMeta(n) & 3;
        break;
      }
    }
    // On a carpet (or any floor), the door stands on it.
    setBlock(x, y, z, canHoldItem(existing) ? stack(makeBlock(DOOR, facing), existing) : makeBlock(DOOR, facing));
    setBlock(x, y + 1, z, makeBlock(DOOR, facing | DOOR_TOP));
    // Three in a row make a garage door: 3 blocks tall (so cars fit under it when it's
    // rolled up), or as tall as the garage door it joins.
    if (world.doorRole(x, y, z).kind === 'garage') growGarage(x, y, z, 0);
  } else {
    if ((shape === 'cube' || (shape === 'model' && def.box)) && blockedByPlayer(x, y, z)) return;
    // Road and parking lines run the way you're facing.
    const along = Math.abs(Math.sin(player.yaw)) > Math.abs(Math.cos(player.yaw)) ? 'x' : 'z';
    const v = def.turns && def.along !== along ? def.turns : placed;
    if (!setBlock(x, y, z, v)) return;
  }
  sounds.place();
  if (def.music) {
    playMusic(x, y, z);
    nextNote = (nextNote + 1) % 16;
    if (!musicTipShown) {
      musicTipShown = true;
      hud.toast('🎵 Each Music Block you put down plays the next note up. Walk on them to play a tune! Right-click to change a note, paint it for a new sound.');
    }
  }
  if (item === 7 && !treeTipShown && (y === 0 || [1, 2].includes(world.get(x, y - 1, z) & 255))) {
    treeTipShown = true;
    hud.toast('🌱 A lone log on the grass grows into a tree! Give it a minute.');
  }
}

// Torches, lamps and other small things stand on a sidewalk, road or carpet (or in the
// middle of railings) without replacing it.
function placeOnFloor(item) {
  const cell = canHoldItem(hit.value) ? hit.block : canHoldItem(world.get(...hit.place)) ? hit.place : null;
  if (!cell) return false;
  const [x, y, z] = cell;
  if (!canBuildAt(x, z)) notifyLand(x, z);
  else if (setBlock(x, y, z, stack(item, world.get(x, y, z)))) sounds.place();
  return true;
}

// A carpet (or any floor) slides in under a door or a standing lamp: click the door (or
// lamp), or the floor right under it.
function placeUnder(item) {
  if (!canHoldItem(item)) return false;
  const standing = v => v && !floorOf(v) && ((shapeOf(v) === 'door' && !(blockMeta(v) & DOOR_TOP)) || (shapeOf(v) === 'model' && BLOCKS[blockId(v)].box));
  let cell = null;
  if (hit.value && shapeOf(hit.value) === 'door') cell = [hit.block[0], world.doorColumn(...hit.block).lo, hit.block[2]];
  else if (standing(hit.value)) cell = hit.block;
  else if (standing(world.get(...hit.place))) cell = hit.place;
  if (!cell || !standing(world.get(...cell))) return false;
  const [x, y, z] = cell;
  if (!canBuildAt(x, z)) notifyLand(x, z);
  else if (setBlock(x, y, z, stack(world.get(x, y, z), item))) sounds.place();
  return true;
}

// Left click: use whatever you're holding.
function useItem() {
  if (toddler.on) return; // (Little Kid Mode: nothing gets broken or built)
  const item = hud.item;
  if (builderUI.placing && !riding()) return builderUI.choose(); // (📍 here's where the builders build)
  if (agency.click()) return; // (flying a drone: sparkles!)
  if (SHOP_TOOLS[item]?.blueprint) return useBlueprint(item); // (📐 a whole building)
  if (agency.active || elevators.riding) return;
  if (rv.inside) return rvAct(rvSpot); // (no hammering the RV from inside)
  if (fishingStool()) return fishClick();
  view.swing();
  myBody.swing = 0;
  // Things you throw, blow or point work wherever you're looking.
  if (item === WATER_BALLOON) return throwWaterBalloon();
  if (item === SNOWBALL) return throwSnowball();
  if (item === SLED) return sled();
  if (item === BUBBLES) return blowBubbles(1);
  if (item === CAMERA) return takePhoto();
  if (item === WEBSHOOTER) return shootWeb();
  if (item === TELEPORT) return teleport();
  if (item === MAPWARP) return openWarp();
  if (item === SHOWTIME) return fireworkShow();
  if (item === WATERING_CAN) return waterPlants();
  if (target?.npc) return;
  if (item === BALLOON) {
    const p = eye.clone().addScaledVector(lookDir, 0.8);
    letBalloonGo(p.x, p.y + 0.8, p.z, paintHex());
    net.send({ t: 'fx', kind: 'balloon', x: p.x, y: p.y + 0.8, z: p.z, color: paintHex() });
    hud.toast('🎈 Bye bye, balloon! (Pick another color in the 🎨 Paint tab)');
    return;
  }
  if (target?.car) {
    if (item === HAMMER) hitVehicle(target);
    else if (item === WRENCH) fixVehicle(target);
    else if (item === BRUSH) paintVehicle(target, settings.paint === GOLD_PAINT ? 'gold' : paintHex());
    else if (isFlag(item)) claimVehicleClick(target.car);
    else if (item === SCRAPER) hud.toast('🎨 To give it a new color, use the Paint Brush (pick the color in the 🎨 Paint tab)');
    else requestEnter(target.car);
    return;
  }
  if (item === WRENCH) {
    sounds.swing();
    hud.toast('🔧 Point the wrench at a smoking car, boat or helicopter and click (or hold) to fix it.');
    return;
  }
  if (target?.pet) {
    if (item === BALL && target.avatar === myBody) throwBall();
    else if (item !== HAMMER) petThePet(target);
    return;
  }
  if (item === HAMMER) {
    hitBlock();
    return;
  }
  if (item === BRUSH || item === SCRAPER) {
    paintBlock(item === BRUSH ? paintHex() : null);
    return;
  }
  if (item === FIREWORKS) launchFirework();
  else if (item === BALL) throwBall();
  else if (isFlag(item)) claimClick();
  else if (item === FILL) fillClick();
  else if (item === COPY) copyClick();
  else if (!hit) sounds.swing();
  else placeBlock(item);
}

// Right click: interact with things (never breaks anything).
function interact() {
  if (toddler.on) {
    if (agency.active) return agency.stop();
    if (rv.inside) return stepOutside();
    if (useRope()) return;
    return toddlerUse() || toddlerFun('wave'); // (vehicles, doors, chairs, teddies...: no shops or menus)
  }
  if (builderUI.placing && !riding()) {
    builderUI.stopPlacing();
    return hud.toast('📍❌');
  }
  if (agency.active) return agency.stop();
  if (elevators.riding) return;
  if ((onRope || (!target?.npc && !target?.car)) && useRope()) return;
  // On a train: sit down on a bench.
  const trainSeat = loopExpress.pickSeat(eye, lookDir);
  if (trainSeat) return loopExpress.sit(trainSeat, player);
  if (rv.inside) return rvAct(rvSpot);
  // Wands: right-click empties the Fill box, or forgets what was copied.
  if (hud.item === FILL && wand.b) return fillClick(true);
  if ((hud.item === FILL || hud.item === COPY) && (wand.a || wand.clip)) {
    resetWand(false);
    hud.toast('✨ Cancelled.');
    return;
  }
  if (claimTool.a) {
    resetClaimTool();
    hud.toast('🚩 Claiming cancelled.');
    return;
  }
  // Carrying a gas can to a vehicle that needs gas: pour it in.
  if (target?.car && carryingCan && usesFuel(target.car.kind) && target.car.fuel < 0.995) return net.send({ t: 'pour', id: target.car.id });
  if (target?.car?.spec.walkIn && !riding()) return enterRV(target.car);
  if (target?.car) return requestEnter(target.car);
  if (target?.pet) return target.avatar === myBody ? openPetMenu(target) : petThePet(target);
  if (target?.npc) {
    net.send({ t: 'npc_talk', id: target.npc.id });
    return;
  }
  // A zoo animal: feed it (something from your lunchbox).
  const animal = !riding() && zooAnimals.aimed(camera);
  if (animal) return net.send({ t: 'zoo_feed', kind: animal.kind, i: animal.i });
  // A farm animal: pet it (and feed it, if you've got what it likes).
  const farmAnimal = !riding() && farmAnimals.aimed(camera);
  if (farmAnimal) return net.send({ t: 'farm_pet', kind: farmAnimal.kind, i: farmAnimal.i });
  // Pointing at a rocket, a volcano, a merry-go-round… (their models, not just their blocks).
  const toy = contraptions.pick(camera.position, lookDir, hit && !hit.ground ? camera.position.distanceTo(new THREE.Vector3(hit.block[0] + 0.5, hit.block[1] + 0.5, hit.block[2] + 0.5)) + 0.5 : 7);
  if (toy) return playWith(toy);
  if (hit && !hit.ground) {
    if (shapeOf(hit.value) === 'door' && hit.part !== 'floor') {
      if (agency.lockedDoor(...hit.block)) {
        sounds.tone(220, 180, 0.2, 0.2, 'square');
        return hud.toast('🔒 Locked! TOP SECRET: agents with clearance only. (Agent Shadow on the town square can tell you how to get it. 🕶️)');
      }
      return toggleDoor(...hit.block);
    }
    if (isCrop(hit.value) && hit.part !== 'floor') {
      if (cropStage(hit.value) >= CROP_RIPE) return net.send({ t: 'harvest', x: hit.block[0], y: hit.block[1], z: hit.block[2] });
      if (hud.item === WATERING_CAN) return waterPlants();
      return hud.toast(cropWet(hit.value) ? '💧🌱⏳' : '🌱💧❓');
    }
    if (switchable(hit.value) && hit.part !== 'floor') {
      // Light switch: off, and on again.
      if (!canBuildAt(hit.block[0], hit.block[2])) return notifyLand(hit.block[0], hit.block[2]);
      if (setBlock(...hit.block, toggleLight(hit.value))) sounds.click();
      return;
    }
    const def = BLOCKS[blockId(itemOf(hit.value))];
    if (hit.part !== 'floor') {
      if (def?.seat) return sitOn(...hit.block, itemOf(hit.value));
      if (def?.hug) return hugTeddy(...hit.block);
      // (The Build Park's signs open the Build Book: everything you can build.)
      if (def?.art === 'sign' && /BUILD PARK|ROCKET|VOLCANO|FISH TANK|MERRY-GO-ROUND|WISHING WELL|RAINBOW/.test(signs.get(...hit.block))) return openBuildBook();
      if (def?.art === 'sign') return openSign(...hit.block);
      if (def?.shape === 'picture') return nextPicture(...hit.block, hit.value);
      if (def?.music) return changeNote(...hit.block, hit.value);
      if (def?.shop) return openShop(storeAt(hit.block[0], hit.block[2]));
      if (def?.gasPump) return usePump(...hit.block);
      if (def?.piano) return playPiano(...hit.block);
      if (def?.oven) return net.send({ t: 'job' });
      if (def?.lift) return rideLift(...hit.block);
      if (def?.elevator) return callElevator(...hit.block);
      if (def?.secretFile) return net.send({ t: 'secret_file', x: hit.block[0], y: hit.block[1], z: hit.block[2] });
      if (def?.spy) {
        if (def.spy === 'drone' || def.spy === 'cams' || def.spy === 'radar') {
          keys.clear();
          player.vel.set(0, 0, 0);
        }
        return agency.use(def.spy, ...hit.block);
      }
      if (def?.skiRack) {
        const [x, y, z] = hit.block;
        return net.send({ t: 'take_skis', x, y, z });
      }
    }
    if (BLOCKS[blockId(hit.value)]?.turns && !floorOf(hit.value)) {
      // Turn a road line (or parking line) to run the other way.
      if (!canBuildAt(hit.block[0], hit.block[2])) return notifyLand(hit.block[0], hit.block[2]);
      if (setBlock(...hit.block, turnLine(hit.value))) sounds.click();
      return;
    }
    if (BLOCKS[blockId(hit.value)]?.slide) return startSlide(...hit.block);
    if (blockId(hit.value) === STOP_BLOCK) return trainTimes(hit.block);
    // A bookshelf in the library: pull a book off it and read it (since v1.9).
    if (onLibraryShelf(hit)) {
      keys.clear();
      unlock();
      library.pull(bookOnShelf(...hit.block).id, hud.books);
      updateOverlays();
      return;
    }
    // Someone's own drawbridge: its lever.
    if (blockId(itemOf(hit.value)) === LEVER) return net.send({ t: 'lever', x: hit.block[0], y: hit.block[1], z: hit.block[2] });
    // The castle: a lever (the drawbridge), or one of the hidden golden trophies.
    if (castlePlace && !hit.ground) {
      const at = ([x, y, z]) => hit.block[0] === x && hit.block[1] === y && hit.block[2] === z;
      if (castlePlace.levers.some(([x, y, z]) => at([x, y, z]) || at([x, y - 1, z]))) return net.send({ t: 'drawbridge' });
      const ti = castlePlace.treasures.findIndex(at);
      if (ti >= 0) return net.send({ t: 'treasure', i: ti });
    }
    if (blockId(hit.value) === GATE_BLOCK && spaceGate && Math.hypot(hit.block[0] + 0.5 - spaceGate[0], hit.block[2] + 0.5 - spaceGate[1]) < 6) return net.send({ t: 'rocket_board' });
    if (blockId(hit.value) === GATE_BLOCK && airlineUI.gateAt(hit.block[0] + 0.5, hit.block[2] + 0.5)) return airlineUI.boardGate();
    if (blockId(hit.value) === GATE_BLOCK) return funRides.board(hit.block[0] + 0.5, hit.block[2] + 0.5, player, gameTime(worldDay, sky.time));
    const s = structures.at(...hit.block);
    if (s?.type === 'bed') return goToBed(s);
    if (s?.type === 'cannon') return fireCannon(s);
    if (s && ['swing', 'zipline', 'balloon'].includes(s.type)) return startContraption(s);
    if (s && ['rocket', 'carousel', 'volcano', 'fishtank', 'well', 'snowman'].includes(s.type)) return playWith(s);
    if (s?.type === 'tv' && tvs.onGame(s)) return playHopper(s); // (the Game channel: play!)
    if (s?.type === 'tv') {
      const name = tvs.nextChannel(s);
      if (name) {
        sounds.click();
        hud.toast(`📺 ${name}`);
      }
      return;
    }
  }
  if (isFlag(hud.item)) unclaimClick();
}

// ---------- Ladders ----------

// A ladder goes on the side of a wall and reaches from the bottom of the wall to the top.
function placeLadder() {
  if (!hit || hit.ground || hit.normal[1] !== 0 || shapeOf(hit.value) !== 'cube') {
    hud.toast('🪜 Ladders go on the side of a wall. Point at a wall and click!');
    return;
  }
  const [bx, by, bz] = hit.block, [nx, , nz] = hit.normal;
  const lx = bx + nx, lz = bz + nz;
  if (!canBuildAt(lx, lz)) {
    notifyLand(lx, lz);
    return;
  }
  const facing = nz === 1 ? 0 : nx === 1 ? 1 : nz === -1 ? 2 : 3; // the ladder leans on the wall behind it
  const free = y => {
    const v = world.get(lx, y, lz);
    return inBounds(lx, y, lz) && (!v || isReplaceable(v));
  };
  const wall = y => {
    const v = world.get(bx, y, bz);
    return y >= 0 && v !== 0 && shapeOf(v) === 'cube';
  };
  if (!free(by)) return;
  let lo = by, hi = by;
  while (lo > 0 && wall(lo - 1) && free(lo - 1)) lo--;
  while (wall(hi + 1) && free(hi + 1)) hi++;
  for (let y = lo; y <= hi; y++) setBlock(lx, y, lz, makeBlock(LADDER, facing));
  sounds.place();
  if (hi > lo) hud.toast(`🪜 ${hi - lo + 1} blocks tall! Walk into it and hold W or Space to climb.`);
}

// Everybody the spy cameras (and the radar) can watch: other players, and the town's people.
function spyTargets() {
  const out = [];
  const doing = a => (a.seat ? 'riding in a vehicle 🚗' : a.lying ? 'fast asleep 😴' : a.sitting ? 'sitting down 🪑' : a.flying ? 'flying ✈️'
    : a.pizza ? 'delivering a pizza 🍕' : a.dance > 0 ? 'dancing 💃' : (a.speed || 0) > 0.3 ? 'walking about 🚶' : 'standing around');
  for (const a of avatars.list.values()) out.push({ name: a.name, short: a.name, pos: a.pos, doing: doing(a), npc: false });
  for (const a of npcs.values()) out.push({ name: a.name, short: a.name.replace(/\s*[^\w\s.'-].*$/u, ''), pos: a.pos, doing: doing(a), npc: true });
  return out;
}

// ---------- Bodyguards' guest list ----------
// Right-click one of your bodyguards: tick who may come onto your land (the names saved in the
// Character Gallery, plus anyone else you type in).

let guestPanel = null; // { names: Set } while it's open
const guestClient = new CharacterClient();

async function openGuestList(guests, skye = false, visit = []) {
  keys.clear();
  unlock();
  guestPanel = { picked: new Set(guests), skye: !!skye, visit: new Set(Array.isArray(visit) ? visit : []) };
  const list = $('guest-names');
  list.textContent = 'Loading…';
  $('guest-panel').classList.remove('hidden');
  updateOverlays();
  let names = [];
  try {
    names = (await guestClient.list()).map(c => c.name);
  } catch { /* no gallery */ }
  const me = nameKey(settings.name);
  showGuestNames([...new Set([...names, ...guests.map(k => names.find(n => nameKey(n) === k) || k)])].filter(n => nameKey(n) !== me));
}

function showGuestNames(names) {
  const list = $('guest-names');
  list.textContent = '';
  // (Skye Summers, the reporter: kept out unless ticked here.)
  const skye = document.createElement('label');
  skye.className = 'skye';
  const skyeBox = document.createElement('input');
  skyeBox.type = 'checkbox';
  skyeBox.checked = guestPanel.skye;
  skyeBox.addEventListener('change', () => (guestPanel.skye = skyeBox.checked));
  skye.append(skyeBox, '🎤 Skye Summers (BZ News)');
  list.append(skye);
  if (!names.length) {
    const none = document.createElement('div');
    none.className = 'none';
    none.textContent = 'Nobody in the Character Gallery yet: type a name below to add someone.';
    list.append(none);
  }
  for (const name of names.sort((a, b) => a.localeCompare(b))) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = guestPanel.picked.has(nameKey(name));
    box.addEventListener('change', () => (box.checked ? guestPanel.picked.add(nameKey(name)) : guestPanel.picked.delete(nameKey(name))));
    label.append(box, guestPanel.visit.has(nameKey(name)) ? `${name} 🚪` : name); // (🚪 just this visit: untick to end it)
    label.dataset.name = name;
    list.append(label);
  }
}

function closeGuestList(save) {
  if (!guestPanel) return;
  if (save) {
    const labels = [...$('guest-names').querySelectorAll('label[data-name]')];
    const names = labels.filter(l => guestPanel.picked.has(nameKey(l.dataset.name))).map(l => l.dataset.name);
    net.send({ t: 'guests', names, skye: guestPanel.skye });
    sounds.click();
  }
  guestPanel = null;
  $('guest-panel').classList.add('hidden');
  lock();
  updateOverlays();
}
$('guest-save').addEventListener('click', () => closeGuestList(true));
$('guest-cancel').addEventListener('click', () => closeGuestList(false));
$('guest-add').addEventListener('click', () => {
  const name = $('guest-other').value.replace(/[^\w \-.]/g, '').trim().slice(0, 16);
  if (!name || !guestPanel) return;
  guestPanel.picked.add(nameKey(name));
  const names = [...$('guest-names').querySelectorAll('label[data-name]')].map(l => l.dataset.name);
  if (!names.some(n => nameKey(n) === nameKey(name))) names.push(name);
  showGuestNames(names);
  $('guest-other').value = '';
});

// ---------- Elevators ----------

// An elevator goes against a wall, like a ladder, and its shaft runs from the bottom of the wall
// all the way up to the top (up through your floors: the shaft goes through them). It stops at
// every floor where there's somewhere to step out in front of its doors (see elevator.js).
function placeElevator() {
  if (!hit || hit.ground || hit.normal[1] !== 0 || shapeOf(hit.value) !== 'cube') {
    hud.toast('🛗 Elevators go against a wall, like ladders: point at the bottom of a wall and click. It goes all the way up!');
    return;
  }
  const [bx, by, bz] = hit.block, [nx, , nz] = hit.normal;
  const lx = bx + nx, lz = bz + nz;
  if (!canBuildAt(lx, lz)) return notifyLand(lx, lz);
  const facing = nz === 1 ? 0 : nx === 1 ? 1 : nz === -1 ? 2 : 3; // the doors face away from the wall
  const wall = y => {
    const v = world.get(bx, y, bz);
    return y >= 0 && v !== 0 && shapeOf(v) === 'cube';
  };
  // The shaft can go where there's nothing (or something you'd walk through), and up through
  // floors (plain blocks): not through doors, furniture, lamps and the like.
  const room = y => {
    const v = world.get(lx, y, lz);
    if (!inBounds(lx, y, lz)) return false;
    return !v || isReplaceable(v) || (shapeOf(v) === 'cube' && !floorOf(v) && !BLOCKS[blockId(v)]?.price && !BLOCKS[blockId(v)]?.worldOnly);
  };
  const v0 = world.get(lx, by, lz);
  if (v0 && !isReplaceable(v0)) return hud.toast("🛗 There's something in the way there.");
  let lo = by, hi = by;
  while (lo > 0 && wall(lo - 1) && room(lo - 1)) lo--;
  while (wall(hi + 1) && room(hi + 1)) hi++;
  if (hi - lo < 2) return hud.toast('🛗 Elevators go up tall walls: this one\'s only ' + (hi - lo + 1) + ' block' + (hi > lo ? 's' : '') + ' high. Build it taller (with floors to stop at)!');
  for (let y = lo; y <= hi; y++) setBlock(lx, y, lz, makeBlock(ELEVATOR, facing));
  sounds.place();
  const info = fitElevatorDoors(lx, lo, lz);
  const floors = info && typeof info === 'object' ? info.stops.length : 0;
  hud.toast(floors >= 2 ? `🛗 An elevator, ${hi - lo + 1} blocks tall, with ${floors} floors! Right-click its doors to ride it.`
    : `🛗 An elevator, ${hi - lo + 1} blocks tall! It stops at floors you can step out onto in front of its doors: build some floors (or a roof) and it'll stop there.`);
}

// Puts the elevator's doors at the floors it stops at now (floors may have come or gone since
// it was built). Returns its info, or a message if there's no riding it.
function fitElevatorDoors(x, y, z) {
  const info = elevators.lookUp(x, y, z, y);
  const col = typeof info === 'object' && info ? info : null;
  if (col && canBuildAt(x, z)) {
    for (const [yy, v] of liftDoors((a, b, c) => world.get(a, b, c), x, z, col.lo, col.hi, col.facing, col.stops)) setBlock(x, yy, z, v);
  }
  return info;
}

// Right-click an elevator: its panel of floor buttons (if you're at its doors).
function callElevator(x, y, z) {
  if (riding() || sleeping || seated || elevators.riding) return;
  const feet = Math.floor(player.pos.y + 0.05);
  const info = elevators.lookUp(x, y, z, feet);
  if (!info) return;
  if (typeof info === 'string') return hud.toast(info);
  fitElevatorDoors(x, y, z);
  // You need to be in front of its doors (not round the side of it).
  const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][info.facing];
  const fx = x + 0.5 + dx, fz = z + 0.5 + dz;
  if (Math.hypot(player.pos.x - fx, player.pos.z - fz) > 2.2) return hud.toast('🛗 Stand in front of the elevator\'s doors to call it!');
  sounds.click();
  keys.clear();
  unlock();
  elevators.showPanel(info, i => {
    lock();
    updateOverlays();
    if (!elevators.start(info, i, player)) return;
    player.flying = false;
    player.vel.set(0, 0, 0);
    contraptions.end();
  }, cancelled => {
    if (cancelled) lock();
    updateOverlays();
  });
  updateOverlays();
}

// ---------- Railings ----------

// Where a railing would go: click near an edge on top of a block (or the ground, or a
// sidewalk) to put one along that edge, or click the side of a block to put one along
// its top edge on that side. Clicking again adds more sides to the same spot.
function railSpot() {
  if (!hit) return null;
  const [bx, by, bz] = hit.block;
  const v = hit.value || 0, shape = shapeOf(v), n = hit.normal;
  // Where the look ray meets the floor of a cell (or the hit point, if it doesn't).
  const floorPoint = y => {
    const t = lookDir.y < -0.01 ? (y - eye.y) / lookDir.y : -1;
    return t > 0 && t < REACH + 2 ? eye.clone().addScaledVector(lookDir, t) : hit.point;
  };
  const edgeAt = (p, cx, cz) => nearestRailEdge(Math.min(1, Math.max(0, p.x - cx)), Math.min(1, Math.max(0, p.z - cz)));
  if (hit.ground) return { cell: [bx, 0, bz], edge: edgeAt(hit.point, bx, bz) };
  if (['rail', 'flat', 'plant', 'model'].includes(shape)) return { cell: [bx, by, bz], edge: edgeAt(floorPoint(by), bx, bz) };
  if (shape !== 'cube') return null;
  if (n[1] === 1) return { cell: [bx, by + 1, bz], edge: edgeAt(hit.point, bx, bz) };
  if (n[1] === 0) {
    // The side of a wall: the railing goes along the top of the wall, on this side.
    let top = by;
    while (top < by + 8 && shapeOf(world.get(bx, top + 1, bz)) === 'cube' && world.get(bx, top + 1, bz)) top++;
    return { cell: [bx, top + 1, bz], edge: n[0] === 1 ? 2 : n[0] === -1 ? 8 : n[2] === 1 ? 4 : 1 };
  }
  return null;
}

// The block a railing spot would become (or null if a railing can't go there).
function withRail(spot) {
  const [x, y, z] = spot.cell;
  if (!inBounds(x, y, z)) return null;
  const v = world.get(x, y, z), shape = shapeOf(v);
  if (!v || shape === 'plant') return makeBlock(RAILING, spot.edge);
  if (railMask(v) & spot.edge) return null;
  if (shape === 'rail' || shape === 'flat') return v | (spot.edge << 8);
  // A torch (or lamp) gets railings around it: they go in the floor part of the spot.
  if (shape === 'model') return stack(itemOf(v), floorOf(v) ? floorOf(v) | (spot.edge << 8) : makeBlock(RAILING, spot.edge));
  return null;
}

function placeRail() {
  const spot = railSpot();
  const b = spot && withRail(spot);
  if (!b) {
    const there = spot && railMask(world.get(...spot.cell)) & spot.edge;
    hud.toast(there ? '🚧 There\'s already a railing there.' : spot ? '🚧 There\'s no room for a railing there.' : '🚧 Click near the edge of a floor, or the side of a block, to put a railing there.');
    return;
  }
  const [x, y, z] = spot.cell;
  if (!canBuildAt(x, z)) {
    notifyLand(x, z);
    return;
  }
  // Don't trap anyone inside the new railing.
  const [r] = railBoxes(spot.edge, 1);
  const box = [x + r[0], y + r[1], z + r[2], x + r[3], y + r[4], z + r[5]];
  const people = [player.pos, ...[...avatars.list.values()].map(a => a.pos)];
  if (people.some(p => box[0] < p.x + 0.3 && box[3] > p.x - 0.3 && box[1] < p.y + 1.8 && box[4] > p.y && box[2] < p.z + 0.3 && box[5] > p.z - 0.3)) {
    hud.toast('🚧 Step back a little first: you\'re standing where the railing goes.');
    return;
  }
  if (setBlock(x, y, z, b)) sounds.place();
}

// ---------- Gear ----------
// Things you wear (put on and taken off in the item menu's 🎒 Gear, in the Fun tab).

const GEAR_ON = {
  sneakers: '👟 Super Sneakers on! Super fast running, super high jumps!',
  jetpack: '🚀 Jetpack on! Hold Space to blast off.',
  trail: '🌈 Rainbow Trail on! Run around to leave sparkles.',
  skis: '⛷️ Skis on! They work on snow: point downhill and go!',
  lightning: '⚡⚡⚡',
  flightcape: '🦸 Space Space = fly!',
};
function gearChanged(g, on) {
  hud.toast(on ? GEAR_ON[g] : `🎒 ${itemName(g)} off.`);
  saveSettings();
}

// Picked up skis at the lodge's ski rack (or, already having some, put them on or off there).
net.on('gear_found', ({ gear, again }) => {
  if (again) return hud.toggleGear(gear);
  settings.gear[gear] = true;
  hud.foundGear.add(gear);
  hud.renderGearHud();
  sounds.coin();
  effects.sparkle(player.pos.x, player.pos.y + 1, player.pos.z, 20);
  hud.toast(gear === GOGGLES ? "🥽 Night-vision goggles! They're on: at night, everything glows green and bright. (Take them off in 🎒 Gear, in the 🎉 Fun tab.)"
    : "🎿 You've got skis! They're on: ride the lift and ski down. (They're in 🎒 Gear, in the 🎉 Fun tab.)");
  saveSettings();
});

// ---------- Paint ----------

const paintMaterials = {};
function choosePaint(i) {
  settings.paint = i;
  icons[BRUSH] = makeIcon(BRUSH, textures, paintHex());
  view.setPaint(paintHex());
  hud.refreshIcon(BRUSH);
  hud.takeItem(BRUSH);
  saveSettings();
}

// Which side of the thing you're pointing at the crosshair is on (0-5: +x, -x, +y, -y,
// +z, -z). Doors count their sides as they're turned, so the paint swings open with them.
function hitSide(h, part) {
  const n = h.normal.some(c => c) ? h.normal : [0, 1, 0];
  if (shapeOf(part) !== 'door') return faceIndex(n);
  const meta = blockMeta(part);
  const swung = meta & DOOR_OPEN && world.doorRole(...h.block).kind !== 'garage';
  const a = (meta & 3) * Math.PI / 2 + (swung ? Math.PI / 2 : 0), c = Math.cos(a), s = Math.sin(a);
  return faceIndex([Math.round(n[0] * c - n[2] * s), n[1], Math.round(n[0] * s + n[2] * c)]);
}

// The paint on the side you're pointing at (-1 if none).
function sidePaint(h) {
  const floor = h.part === 'floor', part = floor ? floorOf(h.value) : itemOf(h.value);
  const faces = world.facePaint(blockKey(...h.block) + (floor ? '|f' : ''));
  const side = faces?.[hitSide(h, part)] ?? -1;
  return side >= 0 ? side : paintOf(part) ? hexToRgb(PAINT_COLORS[paintOf(part)]) : -1;
}

// Paints the side of the block you're looking at, and only that side (color null = scrape
// that side back to its own colors). A door's whole side is painted at once, and so is a
// whole garage door or ladder.
function paintBlock(color) {
  if (!hit || hit.ground) {
    sounds.swing();
    return;
  }
  const [x, y, z] = hit.block;
  if (!canBuildAt(x, z)) {
    notifyLand(x, z);
    return;
  }
  const floor = hit.part === 'floor';
  const part = floor ? floorOf(hit.value) : itemOf(hit.value);
  const side = hitSide(hit, part);
  const cells = floor ? [[x, y, z]]
    : shapeOf(part) === 'door' && world.doorRole(x, y, z).kind === 'garage' ? world.doorGroup(x, y, z) : blockGroup(x, y, z, hit.value);
  let changed = false;
  for (const [cx, cy, cz] of cells) changed = paintSide(cx, cy, cz, floor, side, color) || changed;
  if (!changed) {
    if (!color) hud.toast("🧽 That side isn't painted.");
    return;
  }
  const shown = color || '#dddddd';
  paintMaterials[shown] ??= new THREE.MeshStandardMaterial({ color: shown, roughness: 0.6 });
  const p = hit.point;
  particles.burst(p.x - 0.5 + hit.normal[0] * 0.2, p.y - 0.5 + hit.normal[1] * 0.2, p.z - 0.5 + hit.normal[2] * 0.2, paintMaterials[shown], 6);
  sounds.paint();
}

function paintSide(x, y, z, floor, side, color) {
  const v = world.get(x, y, z);
  const part = floor ? floorOf(v) : itemOf(v);
  const key = blockKey(x, y, z) + (floor ? '|f' : '');
  let faces = (world.facePaint(key) || Array(6).fill(-1)).slice();
  // Painted all over the old way? Put that color on every side first (and take the
  // all-over paint off), so painting one side leaves the others as they were.
  const all = paintOf(part);
  if (all) {
    faces = faces.map(c => (c >= 0 ? c : hexToRgb(PAINT_COLORS[all])));
    setBlock(x, y, z, floor ? stack(itemOf(v), withPaint(part, 0)) : withPaint(v, 0));
  }
  const want = color ? hexToRgb(color) : -1;
  if (faces[side] === want && !all) return false;
  faces[side] = want;
  world.setPaint(key, faces);
  net.send({ t: 'paint', x, y, z, floor, faces: faces.every(c => c < 0) ? null : faces });
  return true;
}

// Middle click: the block you're pointing at, in your hand (another style of it in the hotbar
// changes to this one).
function pickBlock() {
  if (toddler.on) return;
  if (!hit?.id) return;
  let id = hit.id;
  if (BLOCKS[id].hidden) id = BLOCKS[id].turns ?? null; // (a road line turned the other way)
  if (!id) return;
  hud.takeItem(id);
  saveSettings();
}

// ---------- Furniture ----------

let seated = null; // { x, y, z, standAt } while sitting on a chair or couch
let pictureCount = 0;

// Sit down on a chair or couch, facing out of it.
function sitOn(x, y, z, v) {
  if (riding() || sleeping || seated || loopExpress.riding) return;
  const def = BLOCKS[blockId(v)], a = (blockMeta(v) & 3) * Math.PI / 2;
  const fx = Math.sin(a), fz = Math.cos(a);
  // Get up in front of it, or else behind or beside it: somewhere with ground (not water) to
  // stand on. (A fishing stool on a dock faces the water.)
  const dx = Math.round(fx), dz = Math.round(fz);
  const ground = (cx, cz) => !world.isSolid(cx, y, cz) && !world.isSolid(cx, y + 1, cz) && world.isSolid(cx, y - 1, cz) && !isWaterBlock(world.get(cx, y - 1, cz)) && !isWaterBlock(world.get(cx, y, cz));
  const [sx, sz] = [[dx, dz], [-dx, -dz], [dz, -dx], [-dz, dx]].find(([ox, oz]) => ground(x + ox, z + oz)) || [dx, dz];
  seated = { x, y, z, standAt: [x + 0.5 + sx, y, z + 0.5 + sz] };
  // (The castle's throne: a royal moment.)
  if (blockId(v) === 83 && castlePlace) {
    const [x0, z0, x1, z1] = castlePlace.rect;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) {
      net.send({ t: 'throne' });
      hud.toast('👑 Your Majesty! 👑');
    }
  }
  player.vel.set(0, 0, 0);
  player.flying = false;
  // Turn round and lower yourself onto the seat (hips on the seat).
  scriptMove([x + 0.5 - fx * 0.06, y + def.seat - 0.72, z + 0.5 - fz * 0.06], a + Math.PI, 0.55, { arc: 0.06, then: () => sounds.land() });
  player.pitch = Math.max(player.pitch, -0.3);
  hud.toast(def.fishing ? '🎣 Click to cast your line! (Move or jump to get up)' : '🛋️ Comfy! Move or jump to get up.');
}

// ---------- Fishing ----------
// Sit on a fishing stool by the water and click to cast. When the bobber dips, click again
// (quick!) to reel the fish in. The server decides when they bite and what's on the line.

let fishing = null; // { phase: 'fly' | 'wait' | 'bite' | 'reel', from, to, t, sent }
let caught = null; // a fish (or a boot) flying out of the water to you: { mesh, from, t }
let rodOut = false; // holding the rod (sitting on a fishing stool)
let bobber = null, fishLine = null;
const LINE_POINTS = 14;

// The fishing stool we're sitting on, if we are.
function fishingStool() {
  if (!seated) return null;
  return BLOCKS[blockId(itemOf(world.get(seated.x, seated.y, seated.z)))]?.fishing ? seated : null;
}

// Where the end of the rod is, in the world (the one in your hand, or your body's in 3rd person).
function rodTip(out) {
  if (viewMode === 0 && view.rodTip && view.item === 'rod') {
    view.holder.updateMatrixWorld(true);
    view.rodTip.getWorldPosition(out).project(view.camera);
    return out.set(out.x, out.y, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(1.4).add(camera.position);
  }
  if (myBody.rodTip) return myBody.rodTip.getWorldPosition(out);
  return out.copy(player.pos).add(new THREE.Vector3(lookDir.x, 0, lookDir.z).setLength(1.5)).setY(player.pos.y + 2.2);
}

function fishBits() {
  if (bobber) return;
  bobber = new THREE.Group();
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe53935, roughness: 0.4 }));
  const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4 }));
  bobber.add(top, bottom);
  fishLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: LINE_POINTS }, () => new THREE.Vector3())),
    new THREE.LineBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.75 }));
  fishLine.frustumCulled = false;
  bobber.visible = fishLine.visible = false;
  scene.add(bobber, fishLine);
}

function fishClick() {
  if (!fishing) return castLine();
  if (fishing.phase === 'reel') return;
  // Reeling in: right after a bite, you've got it! (Before it, too soon: the server says so.)
  fishing.phase = 'reel';
  fishing.sent = performance.now();
  sounds.click();
  net.send({ t: 'fish_reel' });
}

function castLine() {
  const s = fishingStool();
  // It lands on the water out in front, as far out as there's water (up to 6 blocks).
  const dir = new THREE.Vector3(lookDir.x, 0, lookDir.z);
  if (dir.lengthSq() < 1e-4) return;
  dir.normalize();
  let to = null;
  for (let d = 6; d >= 1.5 && !to; d -= 0.5) {
    const x = player.pos.x + dir.x * d, z = player.pos.z + dir.z * d;
    for (let y = s.y; y >= s.y - 2 && !to; y--) if (isWaterBlock(world.get(Math.floor(x), y, Math.floor(z)))) to = new THREE.Vector3(x, y + 0.06, z);
  }
  if (!to) return hud.toast('🎣 Turn to face the water, then click to cast!');
  fishBits();
  fishing = { phase: 'fly', from: rodTip(new THREE.Vector3()), to, t: 0 };
  sounds.swing();
  net.send({ t: 'fish_cast', x: s.x, y: s.y, z: s.z });
}

function stopFishing(tell = false) {
  if (fishing && tell) net.send({ t: 'fish_stop' });
  fishing = null;
  if (bobber) bobber.visible = fishLine.visible = false;
}

net.on('fish_bite', () => {
  if (!fishing || fishing.phase === 'reel') return;
  fishing.phase = 'bite';
  const p = fishing.to;
  sounds.splash(0.5);
  effects.splash(p.x, p.y, p.z);
  hud.toast('❗ A bite! Click, quick!');
});

net.on('fish_caught', ({ name, icon, coins, isNew, kinds, of }) => {
  const from = (fishing?.to || player.pos).clone();
  stopFishing();
  // It flies up out of the water to you.
  const boot = name === 'Old Boot';
  const mesh = new THREE.Group();
  const color = { 'Golden Koi': 0xffc83d, 'Rainbow Trout': 0x7ec8e3, Sunfish: 0xffa726, 'Puffer Fish': 0xf3d27a, Crab: 0xe5533d, 'Giant Catfish': 0x6d7a84 }[name] || 0x9fb4c0;
  if (boot) mesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.12).translate(0, 0.13, 0), new THREE.MeshStandardMaterial({ color: 0x5d4037 })), new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.3).translate(0, 0.04, 0.09), new THREE.MeshStandardMaterial({ color: 0x5d4037 })));
  else {
    const size = name === 'Giant Catfish' ? 1.8 : name === 'Minnow' ? 0.7 : 1;
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: name === 'Golden Koi' ? 0.6 : 0.1 });
    mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8).scale(0.6, 0.8, 1.6), mat));
    mesh.add(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.16, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.25), mat));
    mesh.scale.setScalar(size);
  }
  mesh.position.copy(from);
  scene.add(mesh);
  caught = { mesh, from, t: 0 };
  sounds.splash(0.6);
  effects.splash(from.x, from.y, from.z);
  if (coins) sounds.coin();
  const a = /^[AEIOU]/.test(name) ? 'an' : 'a';
  hud.toast(boot ? '👢 An old boot! Better luck next time. Click to cast again.'
    : `${icon} You caught ${a} ${name}! +${coins} 🪙${isNew ? `  ·  New! ${kinds} of ${of} kinds caught` : ''}`);
});

net.on('fish_gone', ({ why }) => {
  stopFishing();
  hud.toast(why === 'soon' ? '🎣 Too soon! Wait until the bobber dips, then click.'
    : why === 'dry' ? "🎣 There's no water near this stool!" : '💨 It got away! Click to cast again.');
});

const tmpTip = new THREE.Vector3(), tmpBob = new THREE.Vector3();
function updateFishing(dt, time) {
  // The rod comes out when you sit on a fishing stool (and goes away when you get up).
  const stool = !!fishingStool();
  if (stool !== rodOut) {
    rodOut = stool;
    showHeld();
    if (!rodOut) stopFishing(true);
  }
  myBody.fishing = rodOut;
  if (caught) {
    caught.t += dt / 0.7;
    const k = Math.min(1, caught.t);
    caught.mesh.position.lerpVectors(caught.from, eye, k).setY(caught.from.y + (eye.y - caught.from.y) * k + Math.sin(k * Math.PI) * 1.4);
    caught.mesh.rotation.set(Math.sin(time * 20) * 0.4, time * 4, 0);
    if (k >= 1) {
      scene.remove(caught.mesh);
      effects.sparkle(eye.x, eye.y - 0.3, eye.z, 14);
      caught = null;
    }
  }
  if (!fishing) return;
  if (fishing.phase === 'reel' && performance.now() - fishing.sent > 4000) return stopFishing(); // (no answer)
  rodTip(tmpTip);
  const p = fishing.to;
  if (fishing.phase === 'fly') {
    fishing.t += dt / 0.6;
    const k = Math.min(1, fishing.t);
    tmpBob.lerpVectors(fishing.from, p, k).setY(fishing.from.y + (p.y - fishing.from.y) * k + Math.sin(k * Math.PI) * 1.2);
    if (k >= 1) {
      fishing.phase = 'wait';
      sounds.splash(0.3);
      effects.splash(p.x, p.y, p.z);
    }
  } else if (fishing.phase === 'bite' || fishing.phase === 'reel') {
    tmpBob.copy(p).setY(p.y - 0.05 - Math.abs(Math.sin(time * 16)) * 0.05); // tugging under!
  } else {
    tmpBob.copy(p).setY(p.y + Math.sin(time * 2.5) * 0.015);
  }
  bobber.position.copy(tmpBob);
  bobber.visible = fishLine.visible = true;
  // The line, sagging a little between the rod and the bobber.
  const pos = fishLine.geometry.attributes.position, sag = fishing.phase === 'fly' ? 0 : 0.35;
  for (let i = 0; i < LINE_POINTS; i++) {
    const k = i / (LINE_POINTS - 1);
    pos.setXYZ(i, tmpTip.x + (tmpBob.x - tmpTip.x) * k, tmpTip.y + (tmpBob.y - tmpTip.y) * k - Math.sin(k * Math.PI) * sag, tmpTip.z + (tmpBob.z - tmpTip.z) * k);
  }
  pos.needsUpdate = true;
}

function standUp(instant = false) {
  if (!seated) return;
  const { x, y, z, standAt } = seated;
  seated = null;
  // Step out in front, or (no room there) climb out over the top.
  const from = player.pos.clone();
  player.pos.set(...standAt);
  const to = player.overlapsSomething() ? [x + 0.5, y + 1, z + 0.5] : standAt;
  player.pos.copy(from);
  player.vel.set(0, 0, 0);
  if (instant) {
    move = null;
    player.pos.set(...to);
  } else {
    scriptMove(to, player.yaw, 0.45, { arc: 0.12 });
  }
}

function hugTeddy(x, y, z) {
  effects.heartsAt(x + 0.5, y + 0.7, z + 0.5, 8);
  sounds.squeak();
  net.send({ t: 'fx', kind: 'hearts', x: x + 0.5, y: y + 0.7, z: z + 0.5 });
}

// A new value for a block with different meta bits (keeping its paint).
const withMeta = (v, meta) => (v & ~(15 << 8)) | (meta << 8);

// Right-click a picture to hang a different one.
function nextPicture(x, y, z, v) {
  if (!canBuildAt(x, z)) return notifyLand(x, z);
  const meta = blockMeta(v), design = ((meta >> 2) + 1) % 4;
  if (setBlock(x, y, z, withMeta(v, (meta & 3) | (design << 2)))) {
    sounds.click();
    hud.toast(`🖼️ ${PICTURES[BLOCKS[blockId(v)].art][design]}`);
  }
}

// Pictures hang on the side of a block, like ladders.
function placePicture(item) {
  if (!hit || hit.ground || hit.normal[1] !== 0 || shapeOf(hit.value) !== 'cube') {
    hud.toast(item === SIGN ? '🪧 Signs go on walls. Point at the side of a block and click!' : '🖼️ Pictures go on walls. Point at the side of a block and click!');
    return;
  }
  const [bx, by, bz] = hit.block, [nx, , nz] = hit.normal;
  const x = bx + nx, z = bz + nz;
  if (!canBuildAt(x, z)) return notifyLand(x, z);
  if (!inBounds(x, by, z) || world.get(x, by, z)) return;
  const facing = nz === 1 ? 0 : nx === 1 ? 1 : nz === -1 ? 2 : 3;
  if (item === SIGN) {
    if (setBlock(x, by, z, makeBlock(item, facing))) {
      sounds.place();
      openSign(x, by, z);
    }
    return;
  }
  const design = pictureCount++ % 4;
  if (setBlock(x, by, z, makeBlock(item, facing | (design << 2)))) {
    sounds.place();
    hud.toast(`🖼️ ${PICTURES[BLOCKS[item].art][design]}. Right-click it to hang a different one.`);
  }
}

// A bed is two blocks long: the foot where you click, the head one further away.
function placeBed(item, x, y, z) {
  const q = facingTowards(player.yaw), a = q * Math.PI / 2;
  const dx = Math.round(Math.sin(a)), dz = Math.round(Math.cos(a));
  const hx = x - dx, hz = z - dz;
  const free = (cx, cz) => {
    const v = world.get(cx, y, cz);
    return inBounds(cx, y, cz) && (!v || (isReplaceable(v) && !railMask(v))) && !blockedByPlayer(cx, y, cz);
  };
  if (!canBuildAt(x, z) || !canBuildAt(hx, hz)) return notifyLand(x, z);
  if (!free(x, z) || !free(hx, hz)) {
    hud.toast('🛏️ A bed needs two empty spaces in a row.');
    return;
  }
  setBlock(hx, y, hz, makeBlock(item, q));
  setBlock(x, y, z, makeBlock(item, q | BED_FOOT));
  sounds.place();
}

// The other half of a bed.
function bedCells(x, y, z, v) {
  const a = (blockMeta(v) & 3) * Math.PI / 2, dx = Math.round(Math.sin(a)), dz = Math.round(Math.cos(a));
  const s = blockMeta(v) & BED_FOOT ? -1 : 1;
  const ox = x + dx * s, oz = z + dz * s, other = world.get(ox, y, oz);
  return blockId(itemOf(other)) === blockId(itemOf(v)) ? [[x, y, z, v], [ox, y, oz, other]] : [[x, y, z, v]];
}

// ---------- Music blocks ----------

let nextNote = 0, musicTipShown = false;
const musicCells = new Map(); // who -> the music block they're standing on

// The instrument comes from the paint on the block: none is a piano, dark is a drum,
// white or gray is a bell, red and orange are video game beeps, yellow and green a flute,
// blue and purple a bell.
function instrumentAt(x, y, z) {
  const faces = world.facePaint(blockKey(x, y, z));
  const c = faces ? [faces[2], ...faces].find(f => f >= 0) : undefined;
  if (c === undefined) return 'piano';
  const hsl = new THREE.Color(c).getHSL({});
  if (hsl.l < 0.22) return 'drum';
  if (hsl.s < 0.2) return 'bell';
  if (hsl.h < 0.11 || hsl.h > 0.9) return 'game';
  if (hsl.h < 0.45) return 'flute';
  return 'bell';
}

function playMusic(x, y, z, volume = 1) {
  const v = world.get(x, y, z);
  if (!BLOCKS[blockId(itemOf(v))]?.music) return;
  sounds.note(NOTE_FREQS[blockMeta(v)], instrumentAt(x, y, z), volume);
  effects.note(x + 0.5, y + 1.3, z + 0.5);
}

// Stepping onto a music block plays its note (anyone's steps, not just yours).
function stepMusic(id, pos) {
  const x = Math.floor(pos.x), y = Math.floor(pos.y - 0.05), z = Math.floor(pos.z);
  const above = pos.y - (y + 1); // how far above the top of that block our feet are
  const v = above > -0.1 && above < 0.25 ? world.get(x, y, z) : 0;
  const key = BLOCKS[blockId(itemOf(v))]?.music ? `${x},${y},${z}` : null;
  if (key === (musicCells.get(id) ?? null)) return;
  musicCells.set(id, key);
  if (key) playMusic(x, y, z, id === myId ? 1 : loudness(x, y, z, 30));
}

function changeNote(x, y, z, v) {
  if (!canBuildAt(x, z)) return notifyLand(x, z);
  const n = (blockMeta(v) + 1) % 16;
  if (setBlock(x, y, z, withMeta(v, n))) {
    playMusic(x, y, z);
    hud.toast(`🎵 ${NOTE_NAMES[n]}`);
  }
}

// ---------- Races ----------
// Step off a Race Start line and the clock starts; cross a Race Finish line to stop it.
// Works on foot and in cars. The server keeps the best times for each finish line.

const race = { running: false, t0: 0, line: null };

function updateRace() {
  const now = performance.now();
  const p = myCar ? myCar.pos : player.pos;
  const x = Math.floor(p.x), y = Math.floor(p.y + 0.05), z = Math.floor(p.z);
  const v = inGame ? world.get(x, y, z) : 0;
  const kind = [itemOf(v), floorOf(v)].map(u => BLOCKS[blockId(u)]?.race).find(Boolean) || null;
  const line = kind ? `${kind}:${x},${y},${z}` : null;
  if (kind === 'start') {
    // On the start line: ready… (the clock starts as you leave it)
    if (!race.running) sounds.beep();
    race.running = true;
    race.t0 = now;
  } else if (kind === 'finish' && line !== race.line && race.running) {
    const time = (now - race.t0) / 1000;
    race.running = false;
    sounds.claim();
    if (time >= 1) net.send({ t: 'race', x, y, z, time });
    hud.toast(`🏁 ${time.toFixed(2)} seconds!`);
  }
  if (race.running && kind !== 'start' && race.line?.startsWith('start')) sounds.beep(true); // GO!
  race.line = line;
  if (race.running && now - race.t0 > 600000) race.running = false; // gave up?
  const el = $('race');
  el.classList.toggle('hidden', !race.running);
  if (race.running) el.textContent = kind === 'start' ? '🏁 Ready… GO!' : `⏱️ ${((now - race.t0) / 1000).toFixed(2)}`;
}

// ---------- Things flying through the air ----------
// Water balloons (thrown by anyone: every game works out who gets splashed) and balloons
// that were let go (they float up and away, then pop).

const flying = [];
const balloonGeo = new THREE.SphereGeometry(0.14, 12, 9).scale(1, 1.15, 1);
const BALLOON_COLORS = ['#42a5f5', '#ec407a', '#66bb6a', '#ffca28', '#ab47bc', '#ff7043'];

function launchWater(p, v, color, by) {
  const mesh = new THREE.Mesh(balloonGeo, new THREE.MeshStandardMaterial({ color, roughness: 0.15, transparent: true, opacity: 0.9 }));
  mesh.position.copy(p);
  scene.add(mesh);
  flying.push({ kind: 'water', mesh, pos: p.clone(), vel: v.clone(), by, age: 0, color });
}

// ---------- Snow day ----------
// Snowballs and sledding: in winter (when there's snow all over), and up north any time.

const SNOW_COLOR = '#f4f8ff'; // (a snowball: thrown like a water balloon, but white)
let sledding = false;

function snowyHere() {
  return !!seasonLook?.winter || isSnowyAt(player.pos.x, player.pos.z);
}

function throwSnowball() {
  if (!snowyHere()) return hud.toast('❄️❓');
  const p = eye.clone().addScaledVector(lookDir, 0.6);
  p.y -= 0.15;
  const v = lookDir.clone().multiplyScalar(18).add(new THREE.Vector3(0, 2.5, 0)).addScaledVector(player.vel, 0.5);
  launchWater(p, v, SNOW_COLOR, myId);
  const r = n => Math.round(n * 100) / 100;
  net.send({ t: 'throw', p: [r(p.x), r(p.y), r(p.z)], v: [r(v.x), r(v.y), r(v.z)], color: SNOW_COLOR });
  sounds.swing();
}

// The Watering Can: a shower of water where you're pointing, and (on the server) the crops in a
// little patch round there are watered.
function waterPlants() {
  const cell = hit && (hit.ground || !isCrop(hit.value) ? hit.place : hit.block);
  if (!cell || eye.distanceTo(new THREE.Vector3(cell[0] + 0.5, cell[1] + 0.5, cell[2] + 0.5)) > 6.5) return hud.toast('💧👉🌱');
  for (let i = 0; i < 3; i++) effects.splash(cell[0] + 0.2 + Math.random() * 0.6, cell[1] + 0.5, cell[2] + 0.2 + Math.random() * 0.6);
  sounds.noiseHit(1200, 0.35, 0.25, 'highpass');
  net.send({ t: 'water', x: cell[0], y: cell[1], z: cell[2] });
}

// Hop on your sled (or off again). It slides like skis (downhill gets faster and faster; W steers
// toward where you look, S slows down) and you sit on it. Space hops off.
function sled(on = !sledding) {
  if (on && (riding() || sleeping || seated)) return;
  if (on && !(player.onGround && snowyHere())) return hud.toast('🛷❄️❓');
  sledding = on;
  player.vel.y = 0;
  if (on) sounds.whoosh?.();
}

function throwWaterBalloon() {
  const color = BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)];
  const p = eye.clone().addScaledVector(lookDir, 0.6);
  p.y -= 0.15;
  const v = lookDir.clone().multiplyScalar(17).add(new THREE.Vector3(0, 2.5, 0)).addScaledVector(player.vel, 0.5);
  launchWater(p, v, color, myId);
  const r = n => Math.round(n * 100) / 100;
  net.send({ t: 'throw', p: [r(p.x), r(p.y), r(p.z)], v: [r(v.x), r(v.y), r(v.z)], color });
  sounds.swing();
}

function letBalloonGo(x, y, z, color) {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10).scale(1, 1.2, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.25 }));
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.2, 4).translate(0, -0.9, 0), new THREE.MeshBasicMaterial({ color: 0xeeeeee }));
  g.add(ball, string);
  g.position.set(x, y, z);
  scene.add(g);
  flying.push({ kind: 'float', mesh: g, pos: g.position, vel: new THREE.Vector3(0, 1.8, 0), age: 0, seed: Math.random() * 10, color });
}

// Is a point inside someone standing at `feet`?
const touches = (p, feet, crouch = false) => Math.abs(p.x - feet.x) < 0.45 && Math.abs(p.z - feet.z) < 0.45 && p.y > feet.y - 0.1 && p.y < feet.y + (crouch ? 1.5 : 1.9);

function updateFlying(dt) {
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i];
    f.age += dt;
    let done = false;
    if (f.kind === 'float') {
      f.pos.x += Math.sin(f.age * 1.3 + f.seed) * 0.4 * dt;
      f.pos.y += f.vel.y * dt;
      f.mesh.rotation.z = Math.sin(f.age * 1.7 + f.seed) * 0.12;
      if (f.age > 9) {
        done = true;
        sounds.pop();
        effects.sparkle(f.pos.x, f.pos.y, f.pos.z, 12);
      }
    } else {
      f.vel.y -= 20 * dt;
      const steps = Math.max(1, Math.ceil((f.vel.length() * dt) / 0.2));
      for (let s = 0; s < steps && !done; s++) {
        f.pos.addScaledVector(f.vel, dt / steps);
        if (teleportBalloon(f)) continue;
        if (world.isSolid(Math.floor(f.pos.x), Math.floor(f.pos.y), Math.floor(f.pos.z))) done = true;
        else if (f.by !== myId && !riding() && touches(f.pos, player.pos, player.crouching)) {
          done = true;
          splashed(f.by, f.color === SNOW_COLOR);
        } else if ([...avatars.list.values(), ...npcs.values()].some(a => a.id !== f.by && !a.seat && touches(f.pos, a.pos))) done = true;
      }
      f.mesh.position.copy(f.pos);
      if (done || f.age > 6) {
        done = true;
        const c = new THREE.Color(f.color);
        if (f.color === SNOW_COLOR) {
          // A snowball: a white puff.
          for (let k = 0; k < 6; k++) effects.powder(f.pos.x, Math.max(0.1, f.pos.y), f.pos.z, 1.2);
          sounds.noiseHit?.(900, 0.12, 0.25 * loudness(f.pos.x, f.pos.y, f.pos.z, 30));
        } else {
          effects.splash(f.pos.x, Math.max(0.1, f.pos.y), f.pos.z, [0.4 + c.r * 0.3, 0.6 + c.g * 0.3, 0.9 + c.b * 0.1]);
          sounds.splash(loudness(f.pos.x, f.pos.y, f.pos.z, 30));
        }
      }
    }
    if (done) {
      scene.remove(f.mesh);
      flying.splice(i, 1);
    }
  }
}

// We got hit by somebody's water balloon!
function splashed(by, snow = false) {
  const el = $('splash');
  el.classList.toggle('snow', snow);
  el.classList.remove('show');
  void el.offsetWidth; // restart the animation
  el.classList.add('show');
  sounds.splash(1.2);
  const who = (avatars.list.get(by) || npcs.get(by))?.name; // (the people in town throw them back)
  if (snow) hud.toast(who ? `❄️ SPLAT! ${who} got you!` : '❄️ SPLAT!');
  else hud.toast(who ? `💦 SPLASH! ${who} got you!` : '💦 SPLASH!');
  net.send({ t: 'splashed', by });
}

// ---------- Bubbles ----------

let bubbleTimer = 0, bubbleSendTimer = 0, popTimer = 0;

function blowBubbles(dt) {
  bubbleTimer -= dt;
  bubbleSendTimer -= dt;
  if (bubbleTimer > 0) return;
  bubbleTimer = 0.12;
  const p = eye.clone().addScaledVector(lookDir, 0.8);
  p.y -= 0.1;
  const dir = [lookDir.x, lookDir.y, lookDir.z];
  effects.blowBubbles(p.x, p.y, p.z, dir, 2);
  if (bubbleSendTimer <= 0) {
    bubbleSendTimer = 0.3;
    const r = n => Math.round(n * 100) / 100;
    net.send({ t: 'fx', kind: 'bubbles', x: r(p.x), y: r(p.y), z: r(p.z), dir: dir.map(r) });
  }
}

// Little pops now and then while there are bubbles about.
function popBubbles(dt) {
  popTimer -= dt;
  if (popTimer > 0 || !effects.bubbles.count) return;
  popTimer = 0.15 + Math.random() * 0.5;
  sounds.pop();
}

// ---------- Builder wands ----------
// The Fill Wand fills a box with a block (or empties it), and the Copy Wand copies a box of
// blocks and pastes it somewhere else. Z undoes the last one.

const wand = { a: null, b: null, raise: 0, clip: null };
const undoStack = [];
let lastBlock = 5; // the Fill Wand fills with the last block you held

const wandBox = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
  new THREE.LineBasicMaterial({ color: 0xffca28, transparent: true, opacity: 0.95, depthTest: false }),
);
wandBox.renderOrder = 6;
wandBox.visible = false;
scene.add(wandBox);

const wandCell = () => (hit ? (hit.ground ? [hit.place[0], Math.max(0, hit.place[1]), hit.place[2]] : hit.block.slice()) : null);

function resetWand(keepClip = true) {
  wand.a = wand.b = null;
  wand.raise = 0;
  if (!keepClip) wand.clip = null;
}

// The selected box: [x0, y0, z0, x1, y1, z1] (inclusive).
function wandRange() {
  if (!wand.a || !wand.b) return null;
  const [a, b] = [wand.a, wand.b];
  const y0 = Math.min(a[1], b[1]), y1 = Math.max(y0, Math.min(WORLD.maxY, Math.max(a[1], b[1]) + wand.raise));
  return [Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2])];
}
const rangeSize = r => (r[3] - r[0] + 1) * (r[4] - r[1] + 1) * (r[5] - r[2] + 1);

function showWandBox(r, color) {
  wandBox.visible = !!r;
  if (!r) return;
  wandBox.material.color.set(color);
  wandBox.position.set((r[0] + r[3] + 1) / 2, (r[1] + r[4] + 1) / 2, (r[2] + r[5] + 1) / 2);
  wandBox.scale.set(r[3] - r[0] + 1.02, r[4] - r[1] + 1.02, r[5] - r[2] + 1.02);
}

// Changes lots of blocks at once (here and for everyone), and remembers how to undo it.
function changeMany(changes, label) {
  if (!changes.length) {
    hud.toast('✨ Nothing to change there.');
    return false;
  }
  const cells = [], undo = [];
  let blocked = 0;
  for (const [x, y, z, v] of changes) {
    if (!inBounds(x, y, z)) continue;
    if (!canBuildAt(x, z)) {
      blocked++;
      continue;
    }
    const old = world.get(x, y, z);
    if (old === v) continue;
    cells.push(x, y, z, v);
    undo.push(x, y, z, old);
  }
  if (!cells.length) {
    hud.toast(blocked ? `🚧 That's ${possessive(claimAt(claims, changes[0][0], changes[0][2])?.owner || 'someone')} land.` : '✨ Nothing to change there.');
    return false;
  }
  applyMany(cells);
  net.send({ t: 'many', cells });
  if (label) {
    undoStack.push({ cells: undo, label });
    if (undoStack.length > 10) undoStack.shift();
  }
  sounds.magic();
  return true;
}

// The city builders on Paradise Island: a few blocks at a time, several times a second.
function applyCity(cells) {
  const onChange = world.onChange;
  world.onChange = null; // (what they make is looked for a bit at a time: see Structures.later)
  for (let i = 0; i + 3 < cells.length; i += 4) {
    const x = cells[i], y = cells[i + 1], z = cells[i + 2], v = cells[i + 3], old = world.get(x, y, z);
    if (!world.set(x, y, z, v)) continue;
    structures.later(x, y, z, old, v);
    signs.changed(x, y, z);
    minimap.changed(x, y, z);
  }
  world.onChange = onChange;
  if (player && player.pos.x > ISLE_SIDE && player.overlapsSomething()) player.unstick();
}

function applyMany(cells) {
  const onChange = world.onChange;
  world.onChange = null; // look for structures once at the end, not after every block
  let changed = 0;
  for (let i = 0; i + 3 < cells.length; i += 4) if (world.set(cells[i], cells[i + 1], cells[i + 2], cells[i + 3])) changed++;
  world.onChange = onChange;
  if (changed) structures.scan();
  for (let i = 0; i + 3 < cells.length; i += 4) {
    signs.changed(cells[i], cells[i + 1], cells[i + 2]);
    minimap.changed(cells[i], cells[i + 1], cells[i + 2]);
  }
  if (player && player.overlapsSomething()) player.unstick();
}

function undo() {
  const last = undoStack.pop();
  if (!last) {
    hud.toast('↩️ Nothing to undo.');
    return;
  }
  applyMany(last.cells);
  net.send({ t: 'many', cells: last.cells });
  sounds.magic();
  hud.toast(`↩️ Undid the ${last.label}.`);
}

// Blocks that can't fill a box: they need a wall or a partner block.
const fillable = item => typeof item === 'number' && !['door', 'ladder', 'picture'].includes(BLOCKS[item].shape) && item !== 64;

function fillClick(empty = false) {
  const cell = wandCell();
  if (!wand.a) {
    if (!cell) return;
    wand.a = cell;
    sounds.click();
    hud.toast('✨ Now click the opposite corner.');
    return;
  }
  if (!wand.b) {
    if (!cell) return;
    wand.b = cell;
    sounds.click();
    const r = wandRange();
    hud.toast(`✨ ${r[3] - r[0] + 1} × ${r[4] - r[1] + 1} × ${r[5] - r[2] + 1}. Scroll to make it taller, click to fill it, right-click to empty it.`);
    return;
  }
  const r = wandRange();
  if (rangeSize(r) > MAX_MANY) {
    hud.toast(`✨ Too big! A box can have up to ${MAX_MANY} blocks (that one has ${rangeSize(r)}).`);
    return;
  }
  if (!empty && !fillable(lastBlock)) {
    hud.toast('✨ Hold a block for a moment first (like Brick), then come back to the Fill Wand.');
    return;
  }
  const v = empty ? 0 : lastBlock;
  const changes = [];
  for (let x = r[0]; x <= r[3]; x++) for (let y = r[1]; y <= r[4]; y++) for (let z = r[2]; z <= r[5]; z++) changes.push([x, y, z, v]);
  if (changeMany(changes, empty ? 'emptied box' : 'fill')) {
    hud.toast(empty ? '✨ Emptied! (Press Z to undo)' : `✨ Filled with ${BLOCKS[v].name}! (Press Z to undo)`);
    resetWand();
  }
}

// Turns a block a quarter turn (for pasting a copy turned around).
function turnValue(v) {
  if (!v) return v;
  if (floorOf(v)) return stack(turnValue(itemOf(v)), turnValue(floorOf(v)));
  const def = BLOCKS[blockId(v)];
  if (!def) return v;
  const meta = blockMeta(v), shape = def.shape || 'cube';
  if (shape === 'door' || shape === 'ladder' || shape === 'picture' || def.facing) return withMeta(v, (meta & ~3) | ((meta + 1) & 3));
  if (shape === 'rail' || shape === 'flat') {
    const turned = withMeta(v, ((meta >> 1) | (meta << 3)) & 15);
    return def.turns ? turnLine(turned) : turned;
  }
  return v;
}

function turnClip() {
  const c = wand.clip;
  c.cells = c.cells.map(([dx, dy, dz, v]) => [dz, dy, c.w - 1 - dx, turnValue(v)]);
  [c.w, c.d] = [c.d, c.w];
  sounds.click();
}

function copyClick() {
  if (wand.clip) {
    // Paste, with its bottom corner where you point.
    const o = hit?.place;
    if (!o) return;
    const changes = wand.clip.cells.map(([dx, dy, dz, v]) => [o[0] + dx, o[1] + dy, o[2] + dz, v]);
    if (changeMany(changes, 'paste')) hud.toast('📋 Pasted! Click again for another copy. (Z to undo, right-click to forget it)');
    return;
  }
  const cell = wandCell();
  if (!cell) return;
  if (!wand.a) {
    wand.a = cell;
    sounds.click();
    hud.toast('📋 Now click the opposite corner of what you want to copy.');
    return;
  }
  wand.b = cell;
  const r = wandRange();
  if (rangeSize(r) > MAX_MANY * 4) {
    hud.toast('📋 That\'s too big to copy. Try a smaller piece!');
    resetWand();
    return;
  }
  const cells = [];
  for (let x = r[0]; x <= r[3]; x++) for (let y = r[1]; y <= r[4]; y++) for (let z = r[2]; z <= r[5]; z++) {
    const v = world.get(x, y, z);
    if (v) cells.push([x - r[0], y - r[1], z - r[2], v]);
  }
  resetWand();
  if (!cells.length) {
    hud.toast('📋 There\'s nothing there to copy.');
    return;
  }
  if (cells.length > MAX_MANY) {
    hud.toast(`📋 That has ${cells.length} blocks: the most you can copy is ${MAX_MANY}.`);
    return;
  }
  wand.clip = { w: r[3] - r[0] + 1, h: r[4] - r[1] + 1, d: r[5] - r[2] + 1, cells };
  sounds.magic();
  hud.toast(`📋 Copied ${cells.length} blocks! Point somewhere and click to paste. Scroll to turn it around.`);
}

// While holding a wand: show the box, and what the mouse wheel does.
function updateWand() {
  const item = hud.item;
  if (item !== FILL && item !== COPY) {
    if (wand.a) resetWand();
    wandBox.visible = false;
    return;
  }
  if (item === COPY && wand.clip && hit && !wand.a) {
    const o = hit.place, c = wand.clip;
    showWandBox([o[0], o[1], o[2], o[0] + c.w - 1, o[1] + c.h - 1, o[2] + c.d - 1], 0x4dd0e1);
    return;
  }
  const cell = wandCell();
  const r = wandRange() || (wand.a && cell ? [Math.min(wand.a[0], cell[0]), Math.min(wand.a[1], cell[1]), Math.min(wand.a[2], cell[2]), Math.max(wand.a[0], cell[0]), Math.max(wand.a[1], cell[1]), Math.max(wand.a[2], cell[2])] : null);
  showWandBox(r, item === FILL ? 0xffca28 : 0x4dd0e1);
}

// The mouse wheel: taller or shorter Fill box, or turn the copy around. Returns true if used.
function wandWheel(dir) {
  if (hud.item === FILL && wand.b) {
    // (Scrolling up makes it taller; it can't get shorter than one block.)
    wand.raise = Math.max(-Math.abs(wand.a[1] - wand.b[1]), Math.min(40, wand.raise - dir));
    sounds.click();
    return true;
  }
  if (hud.item === COPY && wand.clip) {
    turnClip();
    return true;
  }
  return false;
}

// ---------- Photos ----------

let photoPending = false, hudHidden = false;

function takePhoto() {
  photoPending = true;
}

// Called right after drawing a frame, while the picture is still there.
function savePhoto() {
  photoPending = false;
  sounds.shutter();
  const flash = $('flash');
  flash.classList.remove('show');
  void flash.offsetWidth;
  flash.classList.add('show');
  canvas.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    a.download = `BuildZone ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}.png`;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    hud.toast('📸 Photo saved! (Look in your Downloads)');
  }, 'image/png');
}

function toggleHud() {
  hudHidden = !hudHidden;
  $('hud').classList.toggle('photo-mode', hudHidden);
  hud.toast(hudHidden ? '🙈 HUD hidden. Press H to bring it back.' : '👀 HUD is back.');
}

// ---------- Coins, the Luxe Store, and the town's people ----------

// Coins: they spin and bob, and you pick one up by walking (or driving) into it. What it's worth
// is what it's made of: bronze 1, silver 2, gold 3, and now and then a sparkly diamond worth 5!
const COIN_LOOK = { 1: 0xcd7f32, 2: 0xd8dde3, 3: 0xffc83d };
const COIN_ICON = { 1: '🥉', 2: '🥈', 3: '🥇', 5: '💎' };
const coinMesh = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(0.3, 0.3, 0.07, 20).rotateX(Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.85, roughness: 0.25, emissive: 0x2a2418 }),
  64,
);
// Diamonds: a cut gem (two pyramids), icy blue, glinting.
const gemMesh = new THREE.InstancedMesh(
  new THREE.OctahedronGeometry(0.3, 0).scale(1, 1.35, 1),
  new THREE.MeshStandardMaterial({ color: 0xb8f6ff, metalness: 0.3, roughness: 0.05, emissive: 0x2e7a8c, flatShading: true, transparent: true, opacity: 0.88 }),
  32,
);
for (const m of [coinMesh, gemMesh]) {
  m.count = 0;
  m.frustumCulled = false;
  m.castShadow = true;
  scene.add(m);
}
const coinMatrix = new THREE.Matrix4(), coinQuat = new THREE.Quaternion(), coinScale = new THREE.Vector3(), coinPos = new THREE.Vector3();

function updateCoins(dt, time) {
  let i = 0, g = 0;
  for (const [id, c] of coinMap) {
    const gem = c.value >= 5;
    if (gem ? g >= 32 : i >= 64) continue;
    coinQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, time * (gem ? 1.4 : 2.2) + id);
    coinPos.set(c.x, c.y + 0.75 + Math.sin(time * 2 + id) * 0.12, c.z);
    if (gem) {
      gemMesh.setMatrixAt(g++, coinMatrix.compose(coinPos, coinQuat, coinScale.setScalar(1)));
      if (Math.random() < dt * 1.5) effects.sparkle(c.x, c.y + 0.8, c.z, 3); // (glint!)
    } else {
      const s = c.value === 3 ? 1.15 : c.value === 2 ? 1.05 : 1;
      coinMesh.setMatrixAt(i, coinMatrix.compose(coinPos, coinQuat, coinScale.setScalar(s)));
      coinMesh.setColorAt(i++, tmpColor.set(COIN_LOOK[c.value] || COIN_LOOK[1]));
    }
    // Close enough to grab? Ask the server (once every couple of seconds).
    const p = player.pos;
    if (Math.hypot(p.x - c.x, p.z - c.z) < (myCar ? 2 : 1.1) * (perks.has('gold') ? MAGNET : 1) && Math.abs(p.y - c.y) < 2 && time - (c.asked ?? -9) > 2) {
      c.asked = time;
      net.send({ t: 'coin', id });
    }
  }
  coinMesh.count = i;
  gemMesh.count = g;
  coinMesh.instanceMatrix.needsUpdate = true;
  gemMesh.instanceMatrix.needsUpdate = true;
  if (coinMesh.instanceColor) coinMesh.instanceColor.needsUpdate = true;
}

// ---------- Holidays (since v0.80) ----------
// The holiday's look: the street lamps in its colors (and Halloween's darker nights), and its
// treats (a present, candy, an egg…) bobbing about town to pick up by walking into them.
const treatMaterials = new Map(); // icon -> sprite material (its picture drawn from the emoji)
function treatMaterial(icon) {
  if (!treatMaterials.has(icon)) {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d');
    g.font = '76px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(icon, 48, 54);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    treatMaterials.set(icon, new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  }
  return treatMaterials.get(icon);
}

function setHoliday(id, announce) {
  if (id === holiday) return;
  holiday = id;
  const h = HOLIDAYS[id];
  sky.holidayLamps = h?.lamps || null;
  sky.spooky = !!h?.spooky;
  lightPools.holiday = h?.lamps || null;
  lightPools.version = null; // (the light on the ground under the lamps: redrawn in the new colors)
  if (h && announce) {
    hud.toast(`${h.icon} ${h.greeting} ${h.treat.icon}🔍`);
    sounds.magic();
  }
}

function addTreat(id, x, y, z, value) {
  const h = HOLIDAYS[holiday];
  if (!h || treatMap.has(id)) return;
  const sprite = new THREE.Sprite(treatMaterial(h.treat.icon));
  sprite.position.set(x, y + 0.7, z);
  scene.add(sprite);
  treatMap.set(id, { x, y, z, value, sprite, big: value >= 10 });
}

function clearTreats() {
  for (const t of treatMap.values()) scene.remove(t.sprite);
  treatMap.clear();
}

function updateTreats(dt, time) {
  const p = player.pos;
  for (const [id, t] of treatMap) {
    const s = (t.big ? 1.4 : 0.8) * (1 + 0.08 * Math.sin(time * 3 + id));
    t.sprite.scale.set(s, s, s);
    t.sprite.position.y = t.y + 0.7 + Math.sin(time * 2 + id) * 0.15;
    if (t.big && Math.random() < dt * 2) effects.sparkle(t.x, t.y + 0.9, t.z, 3);
    // Close enough to grab? Ask the server (once every couple of seconds).
    if (Math.hypot(p.x - t.x, p.z - t.z) < (myCar ? 2 : 1.2) && Math.abs(p.y - t.y) < 2 && time - (t.asked ?? -9) > 2) {
      t.asked = time;
      net.send({ t: 'treat', id });
    }
  }
}

// Jetpack flames and rainbow trails (yours and everyone else's).
// ---------- Superpowers (since v1.19, from Captain Comet's Hero HQ) ----------
// 🕸️ The Web Shooter: click somewhere up to WEB_REACH away and the web pulls you there (player.js
// does the pulling); let go of the button and you fly on. One line, drawn from your hand.
const WEB_REACH = 40, TELEPORT_REACH = 60, TELEPORT_WAIT = 1.5;
const webLine = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffffff, fog: false }));
  line.frustumCulled = false;
  line.visible = false;
  scene.add(line);
  return line;
})();
function shootWeb() {
  if (riding() || player.flying) return;
  if (inTag()) return noPowersToast();
  const h = world.raycast(eye, lookDir, WEB_REACH);
  if (!h) {
    sounds.click();
    return;
  }
  player.shootWeb(h.point.x, h.point.y, h.point.z);
  sounds.zoom();
}
function updateWeb() {
  if (player.web && riding()) player.letGoWeb();
  webLine.visible = !!player.web;
  if (!player.web) return;
  const p = webLine.geometry.attributes.position;
  // (From your hand: a little in front of you, down and to the right.)
  const rx = Math.cos(player.yaw) * 0.3, rz = -Math.sin(player.yaw) * 0.3;
  p.setXYZ(0, eye.x + lookDir.x * 0.6 + rx, eye.y - 0.35, eye.z + lookDir.z * 0.6 + rz);
  p.setXYZ(1, player.webAt.x, player.webAt.y, player.webAt.z);
  p.needsUpdate = true;
}
// ✨ Teleport: ZAP to where you're looking (on top of it), every TELEPORT_WAIT seconds. Looking at
// the side of a wall (since v1.34), right through it: to the first space on the other side, up to
// TELEPORT_WALL blocks thick (a thicker wall: in front of it, as before). Not onto guarded land, of
// course, and the Secret Agency's base still sends anyone without clearance back out (spy.js).
const TELEPORT_WALL = 8;
let teleportAt = -Infinity;
// Somewhere to stand at (x, y, z): down onto whatever's under it, and up out of anything in the
// way (or null).
function teleportSpot(x, y, z) {
  for (let i = 0; i < 40 && y > -1 && !world.isSolid(x, y - 1, z); i++) y--;
  for (let i = 0; i < 8 && (world.isSolid(x, y, z) || world.isSolid(x, y + 1, z)); i++) y++;
  if (world.isSolid(x, y, z) || world.isSolid(x, y + 1, z) || agency.keptOut(x + 0.5, z + 0.5)) return null;
  return [x, y, z];
}
function teleport() {
  if (riding() || performance.now() - teleportAt < TELEPORT_WAIT * 1000) return;
  if (inTag()) return noPowersToast();
  const h = world.raycast(eye, lookDir, TELEPORT_REACH);
  if (!h) return sounds.click();
  let to = null;
  const [bx, by, bz] = h.block || h.place, [nx, ny, nz] = h.normal || [0, 1, 0];
  if (ny === 0 && !h.ground && by >= 0) {
    for (let k = 1; k <= TELEPORT_WALL && !to; k++) {
      const x = bx - nx * k, z = bz - nz * k;
      if (!world.isSolid(x, by, z) && !world.isSolid(x, by + 1, z)) to = teleportSpot(x, by, z);
    }
  }
  if (!to) {
    if (agency.keptOut(h.place[0] + 0.5, h.place[2] + 0.5)) return hud.toast('🛡️🚫');
    to = teleportSpot(...h.place);
  }
  if (!to) return sounds.click();
  const from = player.pos.clone();
  player.pos.set(to[0] + 0.5, to[1], to[2] + 0.5);
  if (player.overlapsSomething()) {
    // (Not enough room for all of you: a giant, say.)
    player.pos.copy(from);
    return sounds.click();
  }
  teleportAt = performance.now();
  effects.sparkle(from.x, from.y + 1, from.z, 30);
  player.letGoWeb();
  player.vel.set(0, 0, 0);
  effects.sparkle(to[0] + 0.5, to[1] + 1, to[2] + 0.5, 40);
  sounds.magic();
}
// 🗺️✨ Map Warp (since v1.35): hold it and click (or press M), and the big map opens with the
// mouse free: click anywhere on it and you're there, on top of whatever's at that spot (or the
// nearest dry land, for water). Once every WARP_WAIT seconds. Never during a job (pizza, a
// courier route, a mystery: it'd be no race at all), never in tag, and not onto guarded land.
// Little Kid Mode too: M, or a tap on the little map, if you have it (toddler.js).
const WARP_WAIT = 60, WARP_DRY = 12;
let warpAt = -Infinity;
function openWarp() {
  if (riding() || seated || sleeping || rv.inside || elevators.riding || sliding || guardCatch?.frozen) return sounds.click();
  if (job) return hud.toast('💼 Finish your job first! Then 🗺️✨');
  if (inTag()) return noPowersToast();
  const left = Math.ceil(WARP_WAIT - (performance.now() - warpAt) / 1000);
  if (left > 0) return hud.toast(`🗺️✨ ⏳ ${left}`);
  warpOpen = true;
  $('bigmap').classList.add('warp');
  minimap.toggle(true);
  keys.clear();
  unlock();
  updateOverlays();
}
function closeWarp() {
  if (!warpOpen) return;
  warpOpen = false;
  $('bigmap').classList.remove('warp');
  minimap.toggle(false);
  lock();
  updateOverlays();
}
// Somewhere to land at (x, z): on top of the highest thing there. Water: the nearest dry spot.
function warpSpot(x, z) {
  for (let r = 0; r <= WARP_DRY; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; // (just this ring)
        const cx = x + dx, cz = z + dz;
        if (offMap(cx, cz)) continue;
        let y = WORLD.maxY;
        while (y >= 0 && !world.isSolid(cx, y, cz)) y--;
        y++;
        if (isWaterBlock(world.get(cx, y, cz)) || isWaterBlock(world.get(cx, y - 1, cz)) || (y === 0 && world.deepWater(cx, cz))) continue;
        if (agency.keptOut(cx + 0.5, cz + 0.5)) continue;
        return [cx, y, cz];
      }
    }
  }
  return null;
}
function warpTo(wx, wz) {
  const x = Math.floor(wx), z = Math.floor(wz);
  if (agency.keptOut(x + 0.5, z + 0.5)) return hud.toast('🛡️🚫');
  const to = warpSpot(x, z);
  if (!to) return hud.toast('🌊🚫');
  const from = player.pos.clone();
  warpAt = performance.now();
  effects.sparkle(from.x, from.y + 1, from.z, 40);
  player.letGoWeb();
  player.flying = false;
  player.pos.set(to[0] + 0.5, to[1], to[2] + 0.5);
  player.vel.set(0, 0, 0);
  if (player.overlapsSomething()) player.unstick();
  effects.sparkle(to[0] + 0.5, to[1] + 1, to[2] + 0.5, 60);
  sounds.magic();
}

// Playing tag (since v1.35): no powers, no special shoes, no jetpack, no vehicles. Everyone runs,
// and only how hungry you are makes a difference (player.noPowers).
const inTag = () => !!gameUI?.playing && gameUI.state?.kind === 'tag' && gameUI.state.phase === 'play';
function noPowersToast() {
  hud.toast('🏷️ No powers in tag! 🏃');
}

// 🦸 The Super Flight Cape: double-tap Space to fly, and again to stop.
let capeTapAt = -Infinity;
function capeTap() {
  if (!hud.wearing(FLIGHTCAPE) || riding()) return;
  if (inTag()) return noPowersToast();
  const now = performance.now();
  if (now - capeTapAt > 450) {
    capeTapAt = now;
    return;
  }
  capeTapAt = -Infinity;
  player.flying = !player.flying;
  if (player.flying) {
    player.letGoWeb();
    effects.sparkle(player.pos.x, player.pos.y + 1, player.pos.z, 20);
    sounds.zoom();
  }
}

let sparkleTimer = 0, jetSoundTimer = 0;
function updateSparkly(dt, time) {
  sparkleTimer -= dt;
  jetSoundTimer -= dt;
  const trailNow = sparkleTimer <= 0;
  if (trailNow) sparkleTimer = 0.035;
  if (player.jetting && !riding()) {
    effects.jet(player.pos.x, player.pos.y + 0.35, player.pos.z);
    if (jetSoundTimer <= 0) {
      jetSoundTimer = 0.12;
      sounds.jet();
    }
  }
  if (trailNow && hud.wearing(TRAIL) && !riding() && Math.hypot(player.vel.x, player.vel.z) > 1) effects.trail(player.pos.x, player.pos.y, player.pos.z, time * 0.5);
  // ⚡ Lightning Speed: sparks at your feet when you're running.
  if (trailNow && hud.wearing(LIGHTNING) && !riding() && player.onGround && Math.hypot(player.vel.x, player.vel.z) > 6) effects.sparks(player.pos.x, player.pos.y + 0.1, player.pos.z, 2);
  updateWeb();
  for (const a of avatars.list.values()) {
    if (a.seat) continue;
    if (a.jet) effects.jet(a.pos.x, a.pos.y + 0.35, a.pos.z);
    if (a.trail && trailNow && a.speed > 0.15) effects.trail(a.pos.x, a.pos.y, a.pos.z, time * 0.5 + a.id);
  }
}

// The town's people, under the crosshair.
function npcRaycast(origin, dir, max) {
  let best = null;
  for (const a of npcs.values()) {
    const p = a.pos;
    if (!Number.isFinite(p.x + p.y + p.z)) continue; // (nowhere would be right in front of you, wherever you look)
    const h = rayBox(origin, dir, [p.x - 0.4, p.y, p.z - 0.4, p.x + 0.4, p.y + 1.95, p.z + 0.4]);
    if (h && h.t < max && (!best || h.t < best.distance)) best = { npc: a, distance: h.t };
  }
  return best;
}

// Taco Tuesday: how many free tacos you've still got today (0 on other days).
function freeTacos() {
  if (!isTacoTuesday(worldDay)) return 0;
  return tacoTuesday.day === worldDay ? Math.max(0, FREE_TACOS - tacoTuesday.n) : FREE_TACOS;
}

// Mateo's band at Casa Fiesta: you hear it near him (the whole band on Taco Tuesday), with music
// notes floating up, and everybody there dancing.
function updateFiesta(dt) {
  fiestaBand ??= new FiestaBand(sounds);
  const tuesday = isTacoTuesday(worldDay), mateo = npcs.get(-27);
  const d = mateo ? mateo.pos.distanceTo(camera.position) : 999;
  fiestaBand.update(sounds.ctx && !document.hidden ? Math.max(0, 1 - d / 36) * (tuesday ? 1 : 0.6) : 0, tuesday);
  if (mateo && d < 60 && Math.random() < dt * (tuesday ? 3 : 1)) effects.note(mateo.pos.x, mateo.pos.y + 2.2, mateo.pos.z);
  if (tuesday && d < 40) for (const id of [-25, -27]) if (Math.random() < dt * 0.25) npcs.get(id)?.emote('dance');
  // It's Taco Tuesday! (Said once, when it starts or when you join.)
  if (tuesday && tacoToldDay !== worldDay) {
    tacoToldDay = worldDay;
    hud.toast('🌮🎉 TACO TUESDAY! 🆓🌮 ➡ Casa Fiesta 🎸');
  }
}

// Sunday at the church: the meeting (everyone sees the same one), and a hello as you come in.
function updateChurch(dt, time) {
  churchMeeting ??= new ChurchMeeting({ scene, sounds, effects, say: (who, text, pos) => voices.say(`church-${who}`, text, pos.distanceTo(player.pos), { voice: CHURCH_CAST[who] }), onGift: i => net.send({ t: 'church_gift', i }) });
  churchMeeting.update(dt, time, { place: churchPlace, day: worldDay, now: sky.time, camera: camera.position, player: player.pos });
  const c = churchPlace?.chapel, p = player.pos, m = c && meetingAt(worldDay, sky.time);
  const key = m ? `${worldDay}:${m.meeting.key}` : '';
  if (m && churchHello !== key && p.x >= c[0] && p.x <= c[2] + 1 && p.z >= c[1] && p.z <= c[3] + 1 && p.y < 6) {
    churchHello = key;
    hud.toast(`${m.meeting.icon} 😊 🤝 ⏳ 🪙 ${MEETING_COINS}${m.meeting.key === 'youth' ? ` · 🎁 🔎 +${GIFT_COINS} 🪙` : ''}`);
  }
}

function openShop(store = 'luxe') {
  if (shopOpen || !inGame) return;
  shopOpen = true;
  shop.freeTacos = freeTacos();
  unlock();
  shop.open(store);
  updateOverlays();
}

// Which store this spot is in (by the cash register): the nearest store, or the Luxe Store.
function storeAt(x, z) {
  let best = 'luxe', bestD = 16;
  for (const [k, lx, lz] of landmarks) {
    const id = k === 'store' ? 'luxe' : k.startsWith('shop_') ? k.slice(5) : null;
    const d = Math.hypot(lx - x, lz - z);
    if (id && d < bestD) [best, bestD] = [id, d];
  }
  return best;
}

// The Firework Show: rockets all around you, one after another.
function fireworkShow() {
  const p = player.pos.clone();
  sounds.launch(1);
  hud.toast('🎇 SHOWTIME!');
  for (let i = 0; i < 8; i++) {
    setTimeout(() => {
      const a = (i / 8) * Math.PI * 2, r = 4 + (i % 2) * 3;
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = p.y;
      const color = FIREWORK_COLORS[i % FIREWORK_COLORS.length], seed = Math.random();
      if (!fireworks.launch(x, y, z, color, seed)) return;
      sounds.launch(0.7);
      net.send({ t: 'fx', kind: 'firework', x, y, z, color, seed });
    }, i * 380);
  }
}

// The grand piano plays a little tune (a different one each time).
const TUNES = [[0, 2, 4, 0, 0, 2, 4, 0], [4, 4, 5, 7, 7, 5, 4, 2], [7, 4, 4, 5, 2, 2, 0, 4, 7], [0, 4, 7, 11, 9, 7, 4, 2, 0]];
let tuneIndex = 0;
function playPiano(x, y, z) {
  const tune = TUNES[tuneIndex++ % TUNES.length];
  tune.forEach((n, i) => setTimeout(() => {
    sounds.note(NOTE_FREQS[n], 'piano', 0.9);
    effects.note(x + 0.5, y + 1.3, z + 0.5);
  }, i * 230));
}

// ---------- Camera ----------

const tmp = new THREE.Vector3();
const tmpMatrix = new THREE.Matrix4();
const sleepCam = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
const cockpitTurn = new THREE.Euler();
let propHidden = null; // (the airplane whose propeller is hidden: see updateCamera)
let camSleepK = 0;

// Moves `desired` closer to `focus` if a wall is in the way.
function avoidWalls(focus, desired) {
  const dir = tmp.copy(desired).sub(focus);
  const dist = dir.length();
  dir.normalize();
  const h = world.raycast(focus, dir, dist);
  if (h && !h.ground && isReplaceable(h.value)) return desired;
  if (h) desired.copy(focus).addScaledVector(dir, Math.max(0.3, h.distance - 0.3));
  return desired;
}

// Asleep in a camper van or the RV: the camera looks at it from outside.
function vanSleepView(car) {
  const s = car.spec;
  const focus = car.pos.clone().add(new THREE.Vector3(0, s.height * 0.7, 0));
  const yaw = car.h + 2.3;
  const desired = focus.clone().add(new THREE.Vector3(Math.sin(yaw) * (s.length + 3), s.height + 2.5, Math.cos(yaw) * (s.length + 3)));
  sleepCam.pos.copy(avoidWalls(focus, desired));
  sleepCam.quat.setFromRotationMatrix(tmpMatrix.lookAt(sleepCam.pos, focus, camera.up));
}

function updateCamera(dt) {
  // A mystery's scene: its own camera.
  if (mystery.view(camera, dt)) {
    camera.fov += (fov() - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();
    return;
  }
  // Watching through a spy camera, or flying a drone.
  if (agency.view(camera, dt, player.pitch, player.yaw)) {
    camera.fov += (fov() - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();
    return;
  }
  const car = riding();
  // (In an airplane's cockpit view, its spinning propeller would be right in front of you: it's
  // hidden, for you only, while you look from there.)
  const noProp = car && carView === 0 && car.spec.eye && car.spec.plane ? car : null;
  if (noProp !== propHidden) {
    if (propHidden?.model?.rotor) propHidden.model.rotor.visible = true;
    if (noProp?.model?.rotor) noProp.model.rotor.visible = false;
    propHidden = noProp;
  }
  camSleepK += ((sleeping || vanSleep || rv.bed >= 0 ? 1 : 0) - camSleepK) * Math.min(1, dt * 2.4);
  if (car) {
    const s = car.spec;
    if (carView === 0 && s.eye) {
      // (An aircraft's cockpit view: from up front, where you can see out, since v0.97. From the
      // seat you'd be looking at the inside of its nose.)
      camera.position.set(...s.eye).applyEuler(cockpitTurn.set(car.pitch, car.h, car.roll, 'YXZ')).add(car.pos);
      camera.rotation.set(carCam.pitch * 0.6 + car.pitch, car.h + carCam.yaw, car.stunting ? car.roll : 0); // (a barrel roll: over you go)
    } else if (carView === 0) {
      const seat = cars.seat(car, mySeat());
      camera.position.copy(seat.position).y += EYE_HEIGHT * (seat.stand ? 0.85 : SEAT_SCALE);
      camera.rotation.set(carCam.pitch * 0.6 + (s.skate ? 0 : car.pitch), car.h + carCam.yaw, 0);
    } else {
      if (Math.abs(car.speed) > 2 && !(car === myCar && s.flying)) carCam.yaw *= Math.exp(-1.5 * dt);
      const yaw = car.h + carCam.yaw + (carView === 2 ? Math.PI : 0);
      const deep = s.borer && car.pos.y < -0.5; // (down a tunnel: low and close, under the roof)
      const dist = s.plane ? 15 : s.rotors ? 21 : s.flying ? 12 : deep ? 5 : s.length + 3.5;
      const focus = car.pos.clone().add(new THREE.Vector3(0, s.height * 0.8, 0));
      const lift = deep ? 0.5 - carCam.pitch * 1.5 : (s.plane ? 3.5 : s.flying ? 3 : s.height + 1.2) - carCam.pitch * 4;
      const desired = focus.clone().add(new THREE.Vector3(Math.sin(yaw) * dist, lift, Math.cos(yaw) * dist));
      camera.position.copy(avoidWalls(focus, desired));
      camera.lookAt(focus);
    }
    if (camSleepK > 0.002 && car.spec.beds) {
      // Asleep in it: a view of the van from outside, the night sky over it.
      vanSleepView(car);
      camera.position.lerp(sleepCam.pos, camSleepK);
      camera.quaternion.slerp(sleepCam.quat, camSleepK);
    }
    camera.fov += (fov() - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();
    return;
  }
  player.eye(eye);
  eye.y -= CROUCH_DROP * crouchK * (player.size ?? 1) + (sledding ? 0.5 : 0);
  lookDir.set(-Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), -Math.cos(player.yaw) * Math.cos(player.pitch));
  if (rv.bed >= 0) {
    // Asleep in the RV: a view of it from outside, under the night sky.
    vanSleepView(rv.car);
  } else if (sleeping) {
    // Looking at yourself sleeping. Climbing in: from above the foot of the bed (beds have
    // headboards), worked out from where you'll be lying. Then the mouse moves the camera round
    // the bed (you stay lying where you are).
    const lie = sleeping.lie, dir = new THREE.Vector3(Math.sin(sleeping.yaw), 0, Math.cos(sleeping.yaw)); // feet to head
    const middle = lie.clone().addScaledVector(dir, 0.8).add(new THREE.Vector3(0, 0.3, 0));
    if (move) {
      const above = lie.clone().addScaledVector(dir, 0.9).add(new THREE.Vector3(0, 0.8, 0));
      sleepCam.pos.copy(avoidWalls(above, lie.clone().addScaledVector(dir, -0.7).add(new THREE.Vector3(0, 2.1, 0))));
    } else {
      const up = Math.max(0.12, Math.min(1.35, -player.pitch)), R = 2.6;
      const want = middle.clone().add(new THREE.Vector3(Math.sin(player.yaw) * Math.cos(up) * R, Math.sin(up) * R, Math.cos(player.yaw) * Math.cos(up) * R));
      sleepCam.pos.copy(avoidWalls(middle, want));
    }
    sleepCam.quat.setFromRotationMatrix(tmpMatrix.lookAt(sleepCam.pos, middle, camera.up));
  }
  if (viewMode === 0 || rv.inside || elevators.riding || airlineUI.riding) {
    camera.position.copy(eye);
    camera.rotation.set(player.pitch, player.yaw, 0);
  } else if (viewMode === 1) {
    const big = Math.max(1, player.size ?? 1); // (ginormous: the camera stands further back)
    const desired = eye.clone().addScaledVector(lookDir, -4 * big).add(new THREE.Vector3(0, 0.5 * big, 0));
    camera.position.copy(avoidWalls(eye, desired));
    camera.rotation.set(player.pitch, player.yaw, 0);
  } else {
    const flat = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const big = Math.max(1, player.size ?? 1);
    const desired = eye.clone().addScaledVector(flat, 3.2 * big).add(new THREE.Vector3(0, 0.3 * big, 0));
    camera.position.copy(avoidWalls(eye, desired));
    camera.lookAt(eye.x, eye.y - 0.4 * big, eye.z);
  }
  // Glide over to the sleeping view (and back again when you get up).
  if (camSleepK > 0.002) {
    camera.position.lerp(sleepCam.pos, camSleepK);
    camera.quaternion.slerp(sleepCam.quat, camSleepK);
  }
  const targetFov = fov() + (player.sprinting && player.moving ? 6 : 0);
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
  camera.updateProjectionMatrix();
}

// ---------- Main loop ----------

const timer = new THREE.Timer();
timer.connect(document);
let sendTimer = 0, hudTimer = 0, fpsFrames = 0, fpsTime = 0, fps = 0, landTimer = 0, vehicleHudTimer = 0;
let menuSpin = 0, lastFrame = 0, frameCount = 0, crouchK = 0;

// How many frames a second to draw. Fewer frames means a cooler, quieter computer: the
// frame rate setting while playing, and much less while the game is paused or behind a
// menu (nothing much is moving then).
// 0: nothing is drawn at all (the graphics card rests): sent back to the menu for being away
// (the "See you soon!" box stays on the last picture), or on the menu with nobody touching
// anything for 2 minutes. Any key, click, tap or mouse move and it carries on.
function frameRateNow() {
  if (idle.kicked) return 0;
  if (!inGame) return performance.now() - idle.lastInput > 120000 ? 0 : 30;
  if (starting) return settings.fps || 1000; // (the game's just there, so moving smoothly)
  if (!locked || inventoryOpen || editorOpen || galleryOpen || shopOpen || signOpen || askOpen || elevators?.panel || guestPanel || petMenu?.open || cards?.open || gameUI?.pickerOpen || weatherPicker?.open || library?.open || lunchbox?.open || hopper?.open || palAsk?.open || guardAsk?.open) return 12;
  // Nobody's touched anything for a minute (walked off and left it on): a slow, gentle 20
  // frames a second until the next key, click, tap or mouse move. (Not when riding along.)
  if (!myCar && !myRide && performance.now() - idle.lastInput > 60000) return Math.min(20, settings.fps || 1000);
  return settings.fps || 1000;
}

let lastFrameAt = 0;
let groundFlushT = 0; // (see ground.flush)
function frame(timestamp) {
  requestAnimationFrame(frame);
  // Nothing from the server for a while: the connection's lost. (Unless we've been too busy to
  // listen, or the tab was put away: then give it a fresh chance.)
  if (timestamp - lastFrameAt > 2000) net.stillListening();
  lastFrameAt = timestamp;
  if (inGame && online && net.silent()) net.lost();
  // Skip this screen refresh if it's too soon for the next frame. (A little slack, so a
  // 60 Hz screen doesn't drop to 30 frames a second when it's a touch early.)
  // The next frame is due one interval after the last one was, which keeps fast (120 Hz)
  // screens at a steady 60, and never tries to catch up on frames that were skipped.
  const rate = frameRateNow();
  if (!rate) return;
  const interval = 1000 / rate;
  if (timestamp - lastFrame < interval - 2) return;
  lastFrame = Math.max(lastFrame + interval, timestamp - interval);
  frameCount++;
  watchSpeed(timestamp);
  const began = performance.now();
  if (rate >= 30) voices.frame(timestamp);
  timer.update(timestamp);
  const dt = Math.min(timer.getDelta(), 0.05);
  const time = timer.getElapsed();
  const active = locked && !hud.chatOpen && !mystery.busy;
  // Keys held on the keyboard, plus the ones the touch joystick and pads are pressing.
  const held = touch?.enabled ? new Set([...keys, ...touch.keys]) : keys;
  if (touch) {
    touch.setMode(myCar ? (myCar.spec.flying ? 'heli' : 'car') : myRide ? 'ride' : player?.flying ? 'fly' : 'walk', myCar?.kind === 'firetruck' ? (myCar.siren === 1 ? '💦' : '🚨') : myCar?.spec.borer ? borerIcon(myCar) : myCar && inHangar(myCar) ? '🚀' : myCar?.spec.stealth ? '👻' : myCar?.spec.easy ? '📻' : myCar?.spec.plane ? (myCar.gearUp ? '🛬' : '🛫') : '⭐');
    touch.update();
    if ((sleeping || seated) && !move && (touch.stick.x || touch.stick.y || touch.keys.has('Space'))) {
      wakeUp();
      standUp();
    }
  }
  const nightK = 1 - sky.dayK;
  let fire = 0;

  if (inGame) {
    updateLaunch(dt);
    if (myCar) {
      // The helicopter turns to face where you're looking, so keep the camera pointing there.
      const aim = myCar.h + carCam.yaw;
      for (const ev of cars.drive(myCar, dt, active && !vanSleep ? held : noKeys, aim)) vehicleEvent(ev, myCar);
      if (myCar.stunted) {
        const what = myCar.stunted;
        myCar.stunted = null;
        if (what === 'no') hud.toast('🌀 🚫');
        else {
          sounds.whoosh();
          hud.toast(what === 'loop' ? '➰ 🤩' : '🌀 🤩');
        }
      }
      if (active && !myCar.spec.flying) tryLoad();
      if (myCar.spec.flying) carCam.yaw = Math.atan2(Math.sin(aim - myCar.h), Math.cos(aim - myCar.h));
      if (myCar.spec.plane) {
        // The Sky Pilots: taking off, and landing (in one piece) after a proper flight.
        if (!myCar.onGround) flightLog.air += dt;
        if (flightLog.was && !myCar.onGround && myCar.speed > 12) net.send({ t: 'flight', what: 'takeoff' });
        if (!flightLog.was && myCar.onGround && flightLog.air > 6 && myCar.hp > 0) {
          net.send({ t: 'flight', what: 'land' });
          hud.toast('🛬 👍');
        }
        if (myCar.onGround) flightLog.air = 0;
        flightLog.was = myCar.onGround;
      }
      player.pos.copy(vanSleep ? cars.bed(myCar, 0).position : cars.seat(myCar).position);
      player.vel.set(0, 0, 0);
      if (myCar.noGas) {
        myCar.noGas = false;
        hud.toast(myCar.spec.plane ? '⛽ Out of gas! Glide down gently and land on something flat.' : myCar.spec.flying ? "⛽ Out of gas! You can't fly up without any: float down and land." : `⛽ Out of gas! Get out (E) and fetch a gas can from a gas station${nearestGas() ? ` (${nearestGas().trim()})` : ''}.`);
      }
      if (myCar.spec.plane) sounds.engine(cars.empty(myCar) ? null : 0.2 + 0.75 * myCar.rotorSpin, myCar.throttle || 0); // (the propeller's engine)
      else if (myCar.spec.flying || myCar.spec.skate || cars.empty(myCar)) sounds.engine(null); // (no engine on a skateboard!)
      else {
        // The engine note follows the revs smoothly (so you hear each gear change).
        myCar.rpmShown = (myCar.rpmShown ?? myCar.rpm) + (myCar.rpm - (myCar.rpmShown ?? myCar.rpm)) * Math.min(1, dt * 9);
        sounds.engine(myCar.rpmShown, myCar.load);
      }
      if (myCar.autoland && myCar.onGround) {
        carCam.yaw = 0;
        hopOut(); // (landed by itself: up out of your seat)
      } else if (myCar.roping && myCar.speed < 0.6 && Math.abs(myCar.vel.y) < 0.6) {
        carCam.yaw = 0;
        leaveCar(true, true); // (stopped: down the rope)
      }
    } else if (myRide) {
      player.pos.copy(vanSleep ? cars.bed(myRide, mySeat()).position : cars.seat(myRide, mySeat()).position);
      player.vel.set(0, 0, 0);
      // (A touch joystick push wakes you up, like a key.)
      if (vanSleep && touch?.enabled && Math.hypot(touch.stick.x, touch.stick.y) > 0.5) wakeInVan();
    } else if (rv.inside) {
      updateRV(dt, active ? held : noKeys);
    } else if (updateRope(dt)) {
      // On the Chinook's rope.
    } else if (elevators.update(dt, player)) {
      // Riding an elevator.
    } else if (agency.active === 'drone' && agency.flyDrone(dt, active ? held : noKeys, player.yaw, touch?.enabled && active ? touch.stick : null)) {
      player.vel.set(0, 0, 0); // (flying a drone: you stay by its pad)
    } else if (agency.active === 'cams' || agency.active === 'radar') {
      player.vel.set(0, 0, 0); // (watching the spy screens)
    } else if (updateLift(dt, active ? held : noKeys)) {
      // Riding the ski lift.
    } else if (contraptions.riding && rideContraption(dt, active ? held : noKeys)) {
      // On a swing, a zip line or up in a balloon.
    } else if (updateMove(dt)) {
      // Gliding into (or out of) a seat or a bed.
    } else if (seated) {
      // Sitting still. (If the chair gets broken, you stand up.)
      player.vel.set(0, 0, 0);
      if (!BLOCKS[blockId(itemOf(world.get(seated.x, seated.y, seated.z)))]?.seat) standUp(true);
    } else if (!sleeping) {
      if (active) tryWalkOn(held);
      const wasOnGround = player.onGround;
      const vyBefore = player.vel.y;
      player.stick = touch?.enabled && active ? touch.stick : null;
      // (Playing tag: no powers, no special shoes, no jetpack: only food counts. See inTag.)
      const tag = inTag();
      player.noPowers = tag;
      if (tag && player.flying) player.flying = false;
      if (tag && player.web) player.letGoWeb();
      player.balloon = hud.item === BALLOON;
      player.jetpack = !tag && hud.wearing(JETPACK);
      if (sledding && (hud.item !== SLED || (held.has('Space') && active) || player.flying)) sled(false);
      player.skis = (!tag && hud.wearing(SKIS)) || sledding;
      player.sledding = sledding;
      player.winter = !!seasonLook?.winter;
      player.sneakers = !tag && hud.wearing(SNEAKERS);
      const onIsle = !tag && player.pos.x > ISLE_SIDE, secs = performance.now() / 1000;
      player.isleFast = onIsle && secs < islePower.fast; // (🍹 and 🥥, from the Coconut Hut)
      player.isleHigh = onIsle && secs < islePower.high;
      player.lightning = !tag && hud.wearing(LIGHTNING);
      player.kidSpeed = toddler.on ? toddler.speed : 1;
      player.explorerBoots = !tag && perks.has('explorer'); // (the Explorer Club's boots: a bit faster)
      player.moonBoots = !tag && perks.has('space'); // (the Space Cadets' moon boots: jump higher)
      if (sliding) updateSlide(dt); // (whee: down a slide)
      else if (loopExpress.step(dt, gameTime(worldDay, sky.time), player, active && !guardCatch?.frozen ? held : noKeys)) {
        // (Riding a train: you walk about in your car as it goes.)
      }
      else if (rocketUI.updateRide(dt, player, myId)) player.flying = false; // (aboard the rocket: off to space!)
      else if (airlineUI.updateRide(dt, player)) player.flying = false; // (in our seat on the airliner)
      else if (funRides.updateRide(dt, gameTime(worldDay, sky.time), player)) player.flying = false; // (on a ride at Fun Land)
      else player.update(dt, active && !guardCatch?.frozen ? held : noKeys); // (not while the bodyguards have hold of you)
      if (sledding && player.onGround && !player.surface()) sled(false); // (off the snow: off the sled)
      // The mall's escalators: stand on one and it carries you along (up the steps, or down).
      if (mallPlace?.escalators && !riding() && !player.flying)
        for (const e of mallPlace.escalators) {
          const [x0, z0, x1, z1] = e.rect;
          if (player.pos.x < x0 || player.pos.x > x1 || player.pos.z < z0 || player.pos.z > z1 || player.pos.y > 7) continue;
          player.moveAxis('x', e.dir[0] * 2.2 * dt, true);
          player.moveAxis('z', e.dir[1] * 2.2 * dt, true);
          break;
        }
      // (Never inside the ground, even if a hole grew back over us a moment ago. Deep water's fine:
      // that's swimming. So is a subway train, in its tunnel.)
      if (player.pos.y < 0 && !loopExpress.riding && !(player.pos.y >= -WATER_DEPTH - 0.01 && world.deepWater(Math.floor(player.pos.x), Math.floor(player.pos.z))) && world.isSolid(Math.floor(player.pos.x), Math.floor(player.pos.y + 0.05), Math.floor(player.pos.z))) {
        let y = Math.floor(player.pos.y + 0.05);
        while (y < 0 && world.isSolid(Math.floor(player.pos.x), y, Math.floor(player.pos.z))) y++;
        player.pos.y = y;
        player.vel.y = Math.max(0, player.vel.y);
      }
      if (player.springed) {
        player.springed = false;
        sounds.boing();
      } else if (player.bounced) {
        player.bounced = false;
        if (lastBounceTramp) sounds.boing();
        else sounds.bounce();
      } else if (!wasOnGround && player.onGround && vyBefore < -8) {
        sounds.land();
      } else if (wasOnGround && !player.onGround && player.vel.y > 0) {
        sounds.jump();
      }
    }

    if (danceView > 0) {
      danceView -= dt;
      if (danceView <= 0 && viewMode === 2) viewMode = 0;
    }
    crouchK += ((player.crouching && !riding() ? 1 : 0) - crouchK) * Math.min(1, dt * 12);
    agency.frame(dt, time, player, !!riding() || elevators.riding || rv.inside);
    guardCatch?.frame(dt, { driving: myCar && !rv.inside ? myCar : null, busy: !!riding() || elevators.riding || rv.inside || !!sleeping || !!seated });
    agency.nightVision(hud.wearing(GOGGLES));
    sky.nightVision += ((hud.wearing(GOGGLES) ? 1 : 0) - (sky.nightVision || 0)) * Math.min(1, dt * 3); // (the goggles light up the dark)
    updateCamera(dt);

    // What are we looking at? Vehicles and pets count if they're closer than the nearest block.
    hit = null;
    target = null;
    if (locked && !riding() && !sleeping) {
      const reach = REACH * Math.max(1, (player.size ?? 1) * 0.6); // (ginormous: long arms, to reach the ground from way up there)
      hit = world.raycast(eye, lookDir, reach);
      const carHit = cars.raycast(eye, lookDir, reach);
      const petHit = petRaycast(eye, lookDir, reach);
      const npcHit = npcRaycast(eye, lookDir, reach);
      const nearest = [carHit, petHit, npcHit].filter(Boolean).sort((a, b) => a.distance - b.distance)[0];
      if (nearest && (!hit || nearest.distance < hit.distance)) {
        target = nearest;
        hit = null;
      }
      // (A train's walls are in the way: nothing past them can be reached, from inside or out.)
      const wall = loopExpress.wallDistance(eye, lookDir);
      if (hit && hit.distance > wall) hit = null;
      if (target && target.distance > wall) target = null;
    }
    const item = hud.item;
    const railPreview = item === RAILING && hit && railSpot();
    const showHighlight = hit && !(hit.ground && (item === HAMMER || item === BALL || item === FIREWORKS)) && (item !== RAILING || railPreview);
    highlight.visible = !!showHighlight;
    updateBlueprint();
    builderUI.update(player, locked && !riding() && !toddler.on);
    if (railPreview) {
      // Outline the railing that a click would build.
      const [r] = railBoxes(railPreview.edge, 1), [x, y, z] = railPreview.cell;
      highlight.position.set(x + (r[0] + r[3]) / 2, y + 0.5, z + (r[2] + r[5]) / 2);
      highlight.scale.set(r[3] - r[0], 1, r[5] - r[2]);
    } else if (showHighlight) {
      if (hit.ground) {
        highlight.position.set(hit.place[0] + 0.5, 0.003, hit.place[2] + 0.5);
        highlight.scale.set(1, 0.001, 1);
      } else {
        // Outline exactly what you're pointing at (a carpet, a door, a lamp…), or the whole block.
        const b = hit.box || [...hit.block, hit.block[0] + 1, hit.block[1] + 1, hit.block[2] + 1];
        highlight.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
        highlight.scale.set(Math.max(0.02, b[3] - b[0]), Math.max(0.02, b[4] - b[1]), Math.max(0.02, b[5] - b[2]));
      }
    }
    if (hitState.key && (!hit || hit.block.join(',') !== hitState.key)) hitState.timer = Math.min(hitState.timer, 0.3);
    hitState.timer -= dt;
    if (hitState.timer <= 0 && hitState.key) {
      hitState.key = null;
      crack.visible = false;
    }

    // A hint under the crosshair about what you can do.
    let hint = '', trainHint = '';
    if (builderUI.placing && !riding()) hint = builderUI.hint();
    else if (agency.active) {
      hint = agency.hint();
    } else if (elevators.riding) {
      hint = elevators.hint();
    } else if ((loopExpress.riding || !riding()) && (trainHint = loopExpress.hint(player, gameTime(worldDay, sky.time), eye, lookDir))) { // (not while driving over a station)
      hint = trainHint;
    } else if (rv.inside) {
      hint = rv.bed >= 0 ? '😴 Zzz… (move to get up)' : rv.sit ? '🛋️ Move to get up' : rvSpot?.hint || (rv.car.spec.easy ? '🚁 G: 👨‍👩‍👧 🚗 ⛽ · E: 🚪' : '') || '🚐 Walk around (WASD) · Right-click things · E: go outside';
    } else if (onRope || ropeNear()) {
      hint = onRope ? '🪢 E: ⬆️ / ⬇️' : '🪢 E: ⬆️ 🚁';
    } else if (rodOut) {
      hint = !fishing ? '🎣 Click to cast · Move to get up' : fishing.phase === 'bite' ? '❗ A bite! Click, quick!' : fishing.phase === 'reel' ? '🎣 Reeling in…' : '🎣 Wait for the bobber to dip…';
    } else if (target?.car) {
      const what = target.car.spec.easy ? '🚁 Right-click or E to go inside' : target.car.spec.flying ? '🚁 Right-click or E to fly' : target.car.spec.boat ? '🚤 Right-click or E to drive the boat' : '🚗 Right-click or E to drive';
      const forSale = target.car.price && !target.car.driver ? `💰 Right-click to buy this ${target.car.spec.name}: ${target.car.price} 🪙` : '';
      const full = target.car.driver && target.car.passengers.length >= seatCount(target.car.spec) - 1;
      const owner = target.car.owner, mine = owner && nameKey(owner) === nameKey(settings.name);
      const health = Math.max(0, Math.round((target.car.hp / MAX_HP) * 100));
      const state = target.car.hp < FIRE_HP ? '🔥 On fire! ' : target.car.hp < SMOKE_HP ? '💨 Smoking! ' : '';
      if (forSale && item !== WRENCH) hint = forSale;
      else if (item === WRENCH) hint = health >= 100 ? '🔧 Good as new!' : `🔧 ${state}Click (or hold) to fix it · ${health}%`;
      else if (item === BRUSH) hint = `🎨 Click to paint it ${paintName()}`;
      else if (isFlag(item)) hint = mine ? `🔑 Your ${target.car.spec.name} · Click to give it back` : owner ? `🔑 ${owner}'s ${target.car.spec.name}` : `🔑 Click to make this ${target.car.spec.name} yours!`;
      else if (carryingCan && usesFuel(target.car.kind) && target.car.fuel < 0.995) hint = `⛽ Right-click to pour your gas can into the ${target.car.spec.name} (${Math.round(target.car.fuel * 100)}% full)`;
      else if (owner && !mine && !target.car.driver) hint = `🔑 ${owner}'s ${target.car.spec.name} (only ${owner} can drive it)`;
      else if (item === HAMMER && state) hint = `${state}Fix it with the 🔧 Wrench (Tools tab) · Click to whack it`;
      else {
        const noGas = !target.car.driver && cars.empty(target.car) ? `⛽ Out of gas! (Bring a gas can from a gas station) · ` : '';
        hint = target.car.driver < 0 ? '🚗👋' : target.car.spec.easy ? noGas + what : full ? "🚗 It's full" : target.car.driver ? '🚗 Right-click or E to ride along' : noGas + (mine ? `🔑 Your ${target.car.spec.name}! ` : '') + what + (item === HAMMER && !owner ? ' · Click to whack it' : '');
      }
    } else if (target?.pet) {
      hint = item === BALL && target.avatar === myBody ? '🎾 Click to throw the ball · Right-click to pet' : '🐾 Right-click to pet';
    } else if (!target && !riding() && (zooAim = zooAnimals.aimed(camera))) {
      const like = ANIMALS[zooAim.kind];
      hint = `${like.icon} Right-click to feed · ❤️ ${FOODS[like.likes]?.icon || ''}`;
    } else if (!target && !riding() && (zooAim = farmAnimals.aimed(camera))) {
      const like = FARM_ANIMALS[zooAim.kind];
      hint = `${like.icon} Right-click to pet · ❤️ ${FOODS[like.likes]?.icon || ''}${like.gives ? ` · ${FOODS[like.gives].icon}` : ''}`;
    } else if (target?.npc) {
      hint = target.npc.id === -1 ? '🛍️ Right-click to shop at the Luxe Store' : `💬 Right-click to talk to ${target.npc.name.replace(/ \S+$/, '')}`;
    } else if (hitState.key) {
      hint = `🔨 Hit ${hitState.count} of 3`;
    } else if (player.climbing) {
      hint = '🪜 W / Space: up · S: down';
    } else if (isFlag(item) && claimTool.a) {
      hint = claimTool.confirm ? '🚩 Click to claim · Right-click to cancel'
        : `🚩 Click the opposite corner${claimTool.live ? ` (${describeSize(claimTool.live)}, max ${claimMax(claimTool.kind)} × ${claimMax(claimTool.kind)})` : ''}`;
    } else if (item === FILL) {
      hint = wand.b ? `✨ Click: fill with ${BLOCKS[lastBlock]?.name} · Scroll: taller / shorter · Right-click: empty it`
        : wand.a ? '✨ Click the opposite corner · Right-click to cancel' : `✨ Click a corner of the box to fill (with ${BLOCKS[lastBlock]?.name}, the last block you held)`;
    } else if (item === COPY) {
      hint = wand.clip ? '📋 Click to paste · Scroll to turn it · Right-click to forget it · Z to undo'
        : wand.a ? '📋 Click the opposite corner · Right-click to cancel' : '📋 Click one corner of what you want to copy';
    } else if (seated) {
      hint = '🛋️ Move or jump to get up';
    } else {
      const s = hit && !hit.ground ? structures.at(...hit.block) : null;
      const def = hit && !hit.ground && hit.part !== 'floor' ? BLOCKS[blockId(itemOf(hit.value))] : null;
      const tool = item === HAMMER || item === BRUSH || item === SCRAPER;
      if (item === BRUSH && hit && !hit.ground) hint = `🎨 Click to paint this side ${paintName()}`;
      else if (item === SCRAPER && hit && !hit.ground) hint = sidePaint(hit) >= 0 ? '🧽 Click to scrape the paint off this side' : '';
      else if (hit && shapeOf(hit.value) === 'door') hint = agency.lockedDoor(...hit.block) ? '🔒 TOP SECRET: agents with clearance only' : '🚪 Right-click to open / close';
      else if (hit && switchable(hit.value) && hit.part !== 'floor' && item !== HAMMER) hint = lightOff(hit.value) ? '💡 Right-click to turn it on' : '💡 Right-click to turn it off';
      else if (hit && blockId(hit.value) === 46 && item !== HAMMER) hint = '🌙 Street lamps turn on by themselves at night';
      else if (hit && BLOCKS[blockId(hit.value)]?.turns && !floorOf(hit.value) && item !== HAMMER) hint = '↻ Right-click to turn the line';
      else if (hit && shapeOf(hit.value) === 'ladder' && item !== HAMMER) hint = '🪜 Walk into it and hold W or Space to climb';
      else if (item === RAILING && hit) hint = railPreview && withRail(railPreview) ? '🚧 Click to add a railing here' : '🚧 Point near the edge of a floor, or at the side of a block';
      else if (s?.type === 'bed') hint = '🛏️ Right-click to sleep · Jump on it to bounce!';
      else if (def?.fishing && !tool) hint = '🎣 Right-click to sit and fish';
      else if (def?.elevator) hint = '🛗 Right-click its doors to take the elevator';
      else if (def?.secretFile) hint = '🗂️ TOP SECRET! Right-click to read it';
      else if (def?.spy && !agency.clear) hint = '🔒 TOP SECRET: agents only';
      else if (def?.spy) hint = { cams: '📹 Right-click: spy cameras (watch anyone!)', radar: '📡 Right-click: the radar (where is everybody?)', drone: '🚁 Right-click to fly the drone', button: '🔴 DO NOT PRESS (right-click)', goggles: hud.hasGear(GOGGLES) ? '🥽 Right-click to put your goggles on or off' : '🥽 Right-click to take night-vision goggles' }[def.spy];
      else if (def?.skiRack && !tool) hint = hud.wearing(SKIS) ? '🎿 Right-click to put your skis back' : hud.hasGear(SKIS) ? '🎿 Right-click to put your skis on' : '🎿 Right-click to take a pair of skis';
      else if (def?.homePump) hint = gasPumps.hint(...hit.block);
      else if (def?.gasPump) hint = `⛽ Right-click to fill up a vehicle parked here (or buy a gas can)`;
      else if (def?.carWash) hint = '🧽 The car wash: drive through it slowly to wash your vehicle';
      else if (def?.seat && !tool) hint = '🛋️ Right-click to sit down';
      else if (def?.hug && !tool) hint = '🧸 Right-click for a hug';
      else if (def?.art === 'sign' && !tool) hint = signs.get(...hit.block) ? `🪧 "${signs.get(...hit.block)}" · Right-click to change it` : '🪧 Right-click to write on it';
      else if (def?.shape === 'picture' && !tool) hint = '🖼️ Right-click to hang a different picture';
      else if (def?.crop) hint = cropStage(hit.value) >= CROP_RIPE ? `${def.crop.icon} Right-click to pick it!` : cropWet(hit.value) ? '💧🌱 Growing…' : item === WATERING_CAN ? '💧 Click to water it!' : '🌱 It needs water! (Watering Can 💧, or rain)';
      else if (def?.music && !tool) hint = `🎵 ${NOTE_NAMES[blockMeta(hit.value)]} · Walk on it to play · Right-click: next note`;
      else if (def?.speedPad && item !== HAMMER) hint = '⚡ Run (or drive) over it the way the arrows point!';
      else if (def?.shop && !tool) hint = '🛍️ Right-click to open the Luxe Store';
      else if (def?.piano && !tool) hint = '🎹 Right-click to play a tune';
      else if (def?.oven && !tool) hint = job ? '🍕 You have a pizza to deliver! Follow the 🍕 marker' : '🍕 Right-click to take a pizza out for delivery (earn coins!)';
      else if (def?.lift && !tool) hint = '🚡 Right-click to ride the ski lift';
      else if (def?.hotTub && !tool) hint = '🛁 Right-click to sit in the hot tub';
      else if (def?.race === 'start' && item !== HAMMER) hint = '🏁 Start line: step off it to start the clock, then race to a Finish line!';
      else if (def?.race === 'finish' && item !== HAMMER) hint = '🏁 Finish line: cross it after a Start line to set a time';
      else if (s?.type === 'cannon') hint = '💥 Right-click to launch yourself!';
      else if (s?.type === 'swing') hint = '🛝 Right-click to have a swing!';
      else if (s?.type === 'zipline') hint = '🧗 Right-click to zip down the line!';
      else if (s?.type === 'balloon') hint = '🎈 Right-click to fly the balloon!';
      else if (s?.type === 'hoop') hint = '🏀 Throw the Pet Ball through the hoop!';
      else if (hit && blockId(hit.value) === STOP_BLOCK && !tool) hint = '🚉 Right-click: when do the trains come?';
      else if (onLibraryShelf(hit) && !tool) hint = `📖 ${bookOnShelf(...hit.block).icon} Right-click to read`;
      else if (hit && blockId(hit.value) === LEVER && item !== HAMMER) hint = '🕹️ Right-click to raise or lower the drawbridge!';
      else if (item === DRAWBRIDGE) hint = '🌉 A row of Drawbridge blocks across a moat or gap, and a 🕹️ Lever right by one end';
      else if (item === LEVER) hint = '🕹️ Put the Lever right next to one end of your Drawbridge blocks';
      else if (hit && blockId(hit.value) === GATE_BLOCK) hint = spaceGate && Math.hypot(hit.block[0] + 0.5 - spaceGate[0], hit.block[2] + 0.5 - spaceGate[1]) < 6 ? '🚀 Right-click to fly to space!' : airlineUI.gateAt(hit.block[0] + 0.5, hit.block[2] + 0.5) ? '✈️ Right-click to board!' : '🎟️ Right-click to ride!';
      else if (s?.type === 'tv') hint = tvs.onGame(s) ? '🎮 Right-click to play Block Hopper!' : '📺 Right-click to change the channel';
      else if (item === CLAIM) hint = `🚩 Click a corner to start claiming land (max ${claimMax(landHere())}×${claimMax(landHere())})` + (myVehicles().length ? ` · 🔑 ${whereMyVehicles()}` : '');
      else if (item === VACATION) hint = myLand('vacation') ? '🏖️ You have vacation land already' : `🏖️ Click a corner to claim your vacation land (max ${CLAIM_MAX}×${CLAIM_MAX}). It stays put for good!`;
      else if (item === WATER_BALLOON) hint = '💦 Click to throw a water balloon!';
      else if (item === BUBBLES) hint = '🫧 Hold the mouse button to blow bubbles';
      else if (item === BALLOON) hint = player.onGround ? '🎈 Jump off something high and float down! Click to let a balloon go' : '🎈 Wheee!';
      else if (item === CAMERA) hint = '📸 Click (or press P) to take a photo · H hides the HUD';
      else if (item === SHOWTIME) hint = '🎇 Click for a fireworks show! (Best at night)';
      else if (item === WATERING_CAN) hint = '💧 Click on your seeds to water them!';
      else if (item === TREATS) hint = myBody.pet ? '🦴 Right-click your pet to teach it tricks!' : '🦴 Get a pet first (🎨 Customize → Pet)';
      else if (BLOCKS[item]?.crop) hint = `🌱 Plant ${BLOCKS[item].crop.icon} on grass or dirt, then water it 💧`;
      else if (player.swimming) hint = touch ? '🏊 ⬆ swim up (or climb out at the edge) · ⬇ dive' : '🏊 Space: swim up (or climb out at the edge) · C: dive';
      else if (player.jetting) hint = '🚀 WHOOSH!';
      else if (hud.wearing(SKIS) && player.skiing) hint = '⛷️ W: carve where you look · S: slow down · Space: jump';
      else if (hud.wearing(SKIS) && player.onGround && player.surface()) hint = '⛷️ Point downhill and go! (W carves, S slows)';
    }
    hud.setHint(hint);

    // Live preview while picking the second corner of a land claim.
    if (claimTool.a && (!isFlag(item) || (item === VACATION) !== (claimTool.kind === 'vacation'))) resetClaimTool();
    if (isFlag(item) && claimTool.a && !claimTool.confirm) {
      const cell = claimCell();
      if (cell) {
        const rect = claimRect(cell);
        claimTool.live = rect;
        landView.preview(rect, !claimProblem(rect, claimTool.kind));
      }
    }

    // Holding the mouse button keeps hammering or building.
    useCooldown -= dt;
    if (locked && !riding() && !rodOut && !rv.inside && useCooldown <= 0 && mouse.has(0) && (item === HAMMER || typeof item === 'number' || (item === WRENCH && target?.car))) {
      useItem();
      useCooldown = item === HAMMER ? 0.25 : item === WRENCH ? 0.3 : 0.2;
    }
    if (locked && !riding() && mouse.has(0) && item === BUBBLES) blowBubbles(dt);

    // Music blocks play under anyone's feet; races, flying balloons and the wands' boxes.
    if (!riding() && (player.onGround || seated)) stepMusic(myId, player.pos);
    for (const a of avatars.list.values()) if (!a.seat) stepMusic(a.id, a.pos);
    updateRace();
    lifts.update(time);
    contraptions.update(dt, time, [...avatars.list.values()], player.pos);
    showers.update(dt, player.pos, settings.volume);
    seasonLook.update(dt, worldDay, sky.time, player.pos);
    weatherMast?.update(dt, time);
    updateJob(dt, time);
    updateFinding();
    mystery.update(dt, time, player);
    updateFishing(dt, time);
    updateDumpTruck(dt);
    touch?.showSleep(!!bedVehicle());
    toddler.update(dt);
    touch?.showUnstuck(!!myCar);
    updateSnow(dt, time);
    updateFlying(dt);
    popBubbles(dt);
    updateWand();

    kickBall();
    updateDownwash(dt, time);
    const ballBefore = ball.pos.clone();
    ball.update(dt, ballBoxes);
    if (ball.active && !ball.carried) {
      const goal = contraptions.checkBall(ballBefore, ball.pos, performance.now());
      if (goal) scored(goal);
    }
    // No pet to fetch it? It pops back into your hand after a while.
    if (ball.active && !myBody.pet && ball.restTime > 4) ball.active = false;
    fire = Math.max(updateStructures(dt, time), updateWrecks(dt), ...fireHose.fires.map(f => loudness(f.x, 0, f.z, 40) * Math.max(0.3, f.hp / 100)));
    const look = camera.getWorldDirection(new THREE.Vector3());
    fireHose.update(dt, camera.position, Math.atan2(-look.x, -look.z), [...cars.list.values()], myCar, perks, wrecks);

    sendTimer -= dt;
    if (sendTimer <= 0) {
      // 20 times a second, evenly, each stamped with the time so others can replay it smoothly.
      sendTimer = Math.max(0, sendTimer + 1 / 20);
      sendState();
      sendCarState();
      // Parked cars we knocked (or pushed): tell everyone where they are.
      const r = v => Math.round(v * 100) / 100;
      for (const car of cars.list.values()) {
        if (car.aboard || (!car.loose && !car.settled)) continue;
        car.settled = false;
        net.send({ t: 'car_nudge', id: car.id, x: r(car.pos.x), y: r(car.pos.y), z: r(car.pos.z), h: r(car.h) });
      }
    }

    // Headlights on the car we're driving.
    if (myCar && !myCar.spec.flying && nightK > 0.2) {
      const s = myCar.spec, f = new THREE.Vector3(-Math.sin(myCar.h), 0, -Math.cos(myCar.h));
      headlight.position.copy(myCar.pos).addScaledVector(f, s.length / 2).y += s.ride + s.bodyH * 0.6;
      headlight.target.position.copy(headlight.position).addScaledVector(f, 12).y -= 2;
      headlight.intensity = 70 * nightK;
    } else {
      headlight.intensity = 0;
    }

    // Our own body, seen in the third-person views.
    // (Getting into bed, you see yourself once the camera has pulled back out of your head.)
    myBody.root.visible = mystery.busy ? false : riding() ? carView !== 0 : agency.active === 'drone' || agency.active === 'cams' || (viewMode !== 0 && !elevators.riding && !airlineUI.riding) || camSleepK > 0.3;
    myBody.seat = riding() ? cars.seat(riding(), mySeat()) : null;
    myBody.size = bodySize();
    myBody.petAboard = (rv.inside && !!rv.car.driver) || elevators.riding; // (your pet comes along in the RV while it's driven, and in elevators)
    myBody.target.copy(player.pos);
    myBody.targetYaw = inBed() ? sleeping.yaw : player.yaw;
    myBody.targetPitch = inBed() ? 0 : player.pitch;
    myBody.flying = player.flying;
    myBody.climbing = !!onRope;
    myBody.swing = view.swingT;
    myBody.sitting = !!seated || !!sliding || loopExpress.sitting || funRides.riding || rocketUI.riding || airlineUI.riding || !!liftRide || contraptions.riding === 'swing' || contraptions.riding === 'zip' || contraptions.riding === 'carousel';
    myBody.hotair = contraptions.riding === 'balloon';
    myBody.sledding = sledding;
    myBody.parachute = !!player.parachute && !riding();
    myBody.swimming = !!player.swimming && !riding();
    myBody.parrot = perks.has('zoo');
    myBody.helmet = perks.has('fire');
    myBody.crouching = player.crouching && !riding();
    myBody.pizza = !!job && job.kind !== 'bus';
    myBody.balloon = hud.item === BALLOON && !riding() && !sleeping ? paintHex() : null;
    myBody.update(dt, time);

    // Say whose land you just walked onto.
    landTimer -= dt;
    if (landTimer <= 0) {
      landTimer = 0.3;
      const c = claimAt(claims, Math.floor(player.pos.x), Math.floor(player.pos.z));
      const key = c ? c.key : null;
      if (key !== lastLandKey) {
        lastLandKey = key;
        if (c?.key === 'intlair' || c?.key === 'isleair') hud.toast(airlineUI.justLanded ? '🛬👉 📘' : '🛫 🎫👉');
        else if (c) hud.toast(c.key === nameKey(settings.name) ? (c.isle ? '🏝️🏠💖' : c.vacation ? '🏖️ Welcome to your vacation land!' : '🏠 Welcome home! This is your land.') : `${c.isle ? '🏝️' : c.vacation ? '🏖️' : '🏠'} ${possessive(c.owner)} ${c.vacation ? 'vacation ' : ''}land. You can visit, but not build.`);
      }
    }

    vehicleHudTimer -= dt;
    if (vehicleHudTimer <= 0) {
      vehicleHudTimer = 0.1;
      if (myCar) {
        const kmh = Math.round(Math.abs(myCar.speed) * 3.6);
        const health = `❤️ ${Math.max(0, Math.round((myCar.hp / MAX_HP) * 100))}%`;
        let ground = Math.floor(myCar.pos.y);
        while (ground > 0 && !world.isSolid(Math.floor(myCar.pos.x), ground - 1, Math.floor(myCar.pos.z))) ground--;
        // How it's tilted (forward and back stays where you leave it), so you can tell when it's level.
        const deg = v => Math.round(Math.abs(v) * 180 / Math.PI);
        const sp = myCar.stickPitch || 0, sr = myCar.roll || 0;
        const tilt = myCar.onGround ? '🛬 On the ground' : deg(sp) < 2 && deg(sr) < 2 ? '🎯 Level'
          : [deg(sp) >= 2 ? `${sp < 0 ? '⬆' : '⬇'} ${deg(sp)}°` : '', deg(sr) >= 2 ? `${sr > 0 ? '⬅' : '➡'} ${deg(sr)}°` : ''].filter(Boolean).join(' ');
        // The gas gauge (five bars), and a note if it's muddy.
        const pct = Math.round(myCar.fuel * 100);
        const gas = usesFuel(myCar.kind) ? ` · ⛽ ${'▮'.repeat(Math.ceil(myCar.fuel * 5))}${'▯'.repeat(5 - Math.ceil(myCar.fuel * 5))} ${pct}%${pct <= 0 ? ' OUT OF GAS' : pct <= 10 ? ' LOW!' : ''}` : '';
        const mud = myCar.dirt >= 0.5 ? ' · 🟫 Muddy' : '';
        hud.setVehicleInfo(myCar.spec.plane
          ? `✈️ ⬆️ ${Math.max(0, Math.round(myCar.pos.y - ground))} m · ${kmh} km/h · 🔥 ${Math.round((myCar.throttle || 0) * 100)}% · ${myCar.spec.stealth ? `👻 ${Math.round((myCar.charge ?? 1) * 100)}% · ` : ''}${health}${gas}`
          : myCar.spec.easy
          ? `⬆️ ${Math.max(0, Math.round(myCar.pos.y - ground))} m · ${kmh} km/h${myCar.autoland ? ' · 🛬' : myCar.roping ? ' · 🪢' : ''} · 🧍 ${1 + myCar.passengers.length + npcsIn(myCar.id)}${myCar.cargo.length ? ` · 🚗 ${myCar.cargo.length}` : ''} · ${health}${gas} · 🛢️ ${myCar.cans}`
          : myCar.spec.flying
          ? `⬆️ ${Math.max(0, Math.round(myCar.pos.y - ground))} m · ${kmh} km/h · Tilt: ${tilt} · Rotor ${Math.round(myCar.rotorSpin * 100)}% · ${health}${gas}`
          : myCar.spec.boat ? `🚤 ${kmh} km/h · ${health}`
            : `Gear ${myCar.gear === 0 ? 'R' : myCar.gear === 3 ? '3 (overdrive)' : myCar.gear} · ${kmh} km/h · ${health}${gas}${mud}`);
      } else if (myRide) {
        const driver = avatars.list.get(myRide.driver);
        hud.setVehicleInfo(`🧍 Passenger${driver ? ` · ${driver.name} is driving` : ' · Waiting for a driver'} · ${Math.round(Math.abs(myRide.speed) * 3.6)} km/h`);
      }
    }

    flightAlert(myCar?.spec.plane ? myCar : null);

    fpsFrames++;
    fpsTime += dt;
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.5;
      fps = Math.round(fpsFrames / Math.max(fpsTime, 1e-3));
      fpsFrames = fpsTime = 0;
      hud.updateInfo({ online: online || (reconnecting ? 'reconnecting' : false), fps, pos: player.pos, flying: player.flying, clock: `${HOLIDAYS[holiday] ? `${HOLIDAYS[holiday].icon} ` : ''}${seasonLook.season.icon} ${WEEKDAYS[weekday(worldDay)]}${isTacoTuesday(worldDay) ? ' 🌮' : isSunday(worldDay) || meetingOn(worldDay, sky.time) ? ` ${meetingOn(worldDay, sky.time)?.icon || '⛪'}` : ''} ${sky.clockText()}` });
      hud.updatePlayers([{ name: settings.name + ' (you)', color: settings.look.shirtColor }, ...[...avatars.list.values()].map(a => ({ name: a.name, color: a.color }))]);
    }
    hud.update(dt);
  } else {
    // Slow orbit over the town behind the main menu.
    menuSpin += dt * 0.04;
    camera.position.set(Math.sin(menuSpin) * 34, 16, Math.cos(menuSpin) * 34);
    camera.lookAt(0, 2, 0);
  }

  // Other players sit in the vehicles they drive or ride in.
  for (const a of avatars.list.values()) {
    a.seat = null;
    a.cloaked = false;
  }
  for (const car of cars.list.values()) {
    [car.driver, ...car.passengers].forEach((id, seat) => {
      const a = id && id !== myId && avatars.list.get(id);
      if (a) a.cloaked = car.cloaked;
      if (a) a.seat = a.lying && car.spec.beds ? cars.bed(car, seat) : cars.seat(car, seat);
    });
  }
  // Passengers (passenger jobs): in the next free seat.
  // (One of a family driving: in the driver's seat. Since v1.10.)
  // (Since v1.38 there can be lots of them, a whole family: each in the next seat along, and
  // never in the one you're sitting in.)
  for (const car of cars.list.values()) car.npcSeats = 0;
  for (const [id, a] of npcs) {
    if (!a.ride && !a.seat) continue;
    const car = a.ride && cars.list.get(a.ride);
    if (!car) {
      a.seat = null;
      continue;
    }
    if (a.cabin && a.rope) {
      a.ropeLeft = (a.ropeLeft ?? a.rope[2]) + (a.rope[2] - (a.ropeLeft ?? a.rope[2])) * Math.min(1, dt * 12);
      a.seat = cars.ropeSpot(car, a.rope[0], a.rope[1], a.ropeLeft);
      continue;
    }
    a.ropeLeft = undefined;
    if (a.cabin) {
      const c = a.cabin, e = Math.min(1, dt * 12);
      c.x += (c.tx - c.x) * e;
      c.z += (c.tz - c.z) * e;
      a.seat = cars.cabinSpot(car, c.x, c.z);
      continue;
    }
    let k = car.driver === id ? 0 : 1 + (car.passengers?.length || 0) + car.npcSeats++;
    const mine = rv.car === car && rv.sit?.seat;
    if (mine && k && car.spec.seats?.[k]?.[0] === mine[0] && car.spec.seats[k][2] === mine[2]) k = 1 + (car.passengers?.length || 0) + car.npcSeats++;
    a.seat = cars.seat(car, Math.min((car.spec.seats?.length || 3) - 1, k));
  }
  drawRopes();

  // Other people's vehicles nearby: their engines (the nearest two that are being driven).
  if (inGame) {
    const near = [];
    for (const car of cars.list.values()) {
      if (!car.driver || car.driver === myId || car === riding() || car.cloaked || car.spec.flying && !car.spec.plane) continue;
      const level = loudness(car.pos.x, car.pos.y, car.pos.z, 45);
      if (level > 0.02) near.push({ car, level });
    }
    near.sort((a, b) => b.level - a.level);
    sounds.nearbyEngines(near.slice(0, 2).map(({ car, level }) => {
      // (We don't hear their revs, so they're made up from their speed, a gear at a time.)
      const k = Math.min(1, Math.abs(car.speed || 0) / (car.spec.maxSpeed || 45));
      const frac = k < 0.3 ? k / 0.3 : k < 0.65 ? (k - 0.3) / 0.35 : (k - 0.65) / 0.35;
      return { id: car.id, kind: car.kind, seed: car.id, rpm: k < 0.02 ? 0.14 : 0.3 + 0.65 * frac, load: k < 0.02 ? 0 : 0.6, level };
    }));
  }

  // Loudest nearby siren, fire and helicopter.
  let siren = 0, rotor = 0, rotorSpin = 0, rotorEffort = 0.5;
  for (const car of cars.list.values()) {
    if (car.siren && (car.kind === 'police' || car.kind === 'firetruck' || car.kind === 'ambulance') && car.driver) siren = Math.max(siren, loudness(car.pos.x, car.pos.y, car.pos.z, 70)); // (G on other vehicles isn't a siren)
    if (car.hp < FIRE_HP) fire = Math.max(fire, loudness(car.pos.x, car.pos.y, car.pos.z, 35));
    if (car.spec.flying && !car.spec.plane && car.rotorSpin > 0.02) {
      const level = car === riding() ? 1 : loudness(car.pos.x, car.pos.y, car.pos.z, 120);
      if (level > rotor) {
        rotor = level;
        rotorSpin = car.rotorSpin;
        rotorEffort = car === myCar ? car.collective : 0.5 + Math.max(-0.3, Math.min(0.4, (car.target.y - car.pos.y) * 0.5));
      }
    }
  }
  if (inGame) {
    sounds.siren(siren);
    sounds.fire(fire);
    sounds.rotor(rotor * Math.min(1, rotorSpin * 3), rotorSpin, rotorEffort);
  }

  if (weather) {
    weather.dayK = sky.dayK;
    weather.indoors = !!airlineUI?.riding;
    sky.rain = weather.update(dt, camera);
  }
  // Where the world's seen from: your own eyes, or, on the airliner, out of its windows (the sky,
  // the town's blocks, cars and people are drawn round there). In the cabin itself nothing's more
  // than a few steps off, so your own picture is hardly any work, and the windows' gets the rest.
  const lookout = airlineUI?.outsideCamera || camera, seenFrom = lookout.position, aloft = lookout !== camera;
  if (camera.far !== (aloft ? 40 : 1000)) {
    camera.far = aloft ? 40 : 1000;
    camera.updateProjectionMatrix();
  }
  sky.update(dt, lookout, world, materials);
  if (structures) {
    lightPools.update(world, structures.version, sky.lampK || 0, seenFrom);
    camera.getWorldDirection(mapLook);
    passengers.update(dt, myCar, time);
    airRadar.update(dt, myCar?.spec.stealth && myCar.pos.y > 0 ? myCar : null, cars.list.values());
    secretSpots?.update(dt, camera.position);
    gasPumps.update(dt, cars, minimap);
    const flying = airlineUI.riding ? airlineUI.sky.where(airlineUI.flight.id) : null; // (on the airliner: our map goes along with it)
    minimap.update(dt, flying ? flying.at : myCar ? myCar.pos : player.pos, flying ? flying.angle : Math.atan2(mapLook.x, -mapLook.z), avatars.list);
    tvs.sync(structures);
    const phase = sky.phase;
    tvs.update(dt, time, camera.position, { players: avatars.list.size + 1, clock: sky.clockText(), night: sky.isNight, dayPhase: phase < 0.62 ? phase / 0.62 : 0, news: { ...news, on: news.on && npcs.has(REPORTER) } });
  }
  // On the lower settings you can't see as far: the haze comes in to there, so the town fades out
  // instead of stopping (and fewer cars are drawn).
  if (aloft) { // (further from up in the airliner, or the town would be lost in the haze)
    scene.fog.near *= quality().aloft / 110;
    scene.fog.far *= quality().aloft / 230;
  } else if (quality().view && scene.fog.far > quality().view) scene.fog.far = quality().view;
  const viewDist = scene.fog.far;
  world.propView = Math.min(quality().props || Infinity, aloft ? 110 : Infinity); // (too small to see from up there)
  world.updateVisibility(seenFrom, viewDist);
  world.update(dt);
  for (const a of avatars.list.values()) a.fishing = a.sitting && !!BLOCKS[blockId(itemOf(world.get(Math.floor(a.pos.x), Math.floor(a.pos.y + 0.5), Math.floor(a.pos.z))))]?.fishing;
  avatars.update(dt, time);
  for (const a of npcs.values()) {
    a.update(dt, time);
    if (a.jet) effects.jet(a.pos.x, a.pos.y + 0.35, a.pos.z); // (👷)
  }
  // (On the lower settings, people far off aren't drawn: each is a lot of little parts.)
  const peopleView = (quality().people || Infinity) ** 2;
  for (const a of npcs.values()) showPerson(a, peopleView);
  for (const id of mystery.hiddenIds) { // (acting in a scene: their stand-in is)
    const a = npcs.get(id);
    if (a) a.root.visible = false;
  }
  for (const a of avatars.list.values()) showPerson(a, peopleView);
  gameUI.update(); // (the game's countdown)
  if (inGame) {
    updateCoins(dt, time);
    updateTreats(dt, time);
    updateSparkly(dt, time);
    updateFiesta(dt);
    loopExpress.update(dt, gameTime(worldDay, sky.time), seenFrom);
    funRides.update(dt, gameTime(worldDay, sky.time), seenFrom);
    zooAnimals.update(dt, gameTime(worldDay, sky.time), seenFrom);
    farmAnimals.update(dt, gameTime(worldDay, sky.time), seenFrom);
    kartUI.update(gameTime(worldDay, sky.time), myCar, camera.position);
    rocketUI.update(dt, camera.position);
    airlineUI.update(dt, time, player, camera.position);
    ground.showIsle(airlineUI.outsideCamera?.position.x ?? player.pos.x, dt);
    structures.drain(dt);
    stadiumUI.update(dt, time, player, camera.position, !riding() && !rocketUI.riding && !player.flying);
    golfUI.update(dt, gameTime(worldDay, sky.time), player);
    templeView.update(seenFrom, sky.dayK, quality().things);
    cinemaUI.update(dt, gameTime(worldDay, sky.time), camera.position);
    // Hurt: a reminder now and then (or, with the Paramedics' first aid, better by yourself).
    if (hurt) {
      hurtNag += dt;
      if (perks.has('medic') && hurtNag > 40) {
        hurt = 0;
        updateHurt();
        hud.toast('🩹 💖');
      } else if (hurtNag > 90) {
        hurtNag = 30;
        hud.toast('🤕 ➡ 🏥🛏️');
      }
    }
    airportLights.update(performance.now() / 1000, seenFrom, 1 - sky.dayK);
    updateChurch(dt, time);
  }
  cars.setView(seenFrom, Math.min(scene.fog.far, quality().things || Infinity));
  if (inGame) questHud.update(time, player, camera, npcs);
  cars.setPoliceLights(quality().lamps >= 6); // (police lights light up the street, except on Low)
  cars.update(dt, time, nightK, myCar?.id);
  if (inGame) for (const ev of cars.events) vehicleEvent(ev, ev.other);
  particles.update(dt, world);
  effects.update(dt, camera, renderer.domElement.height);
  for (const p of fireworks.update(dt)) sounds.boom(loudness(p.x, p.y, p.z, 160));
  // Bursts light up the whole night sky in their color.
  if (fireworks.flash > 0.01 && nightK > 0.2) {
    // The whole town is bathed in the burst's color: the sky light, the light bouncing off
    // the ground, the moonlight and the haze all take on its hue.
    const f = Math.min(1, fireworks.flash) * nightK, c = fireworks.flashColor;
    sky.hemi.intensity += f * 0.7;
    sky.hemi.color.lerp(c, Math.min(1, f * 1.1));
    sky.hemi.groundColor.lerp(c, f * 0.7);
    sky.sun.color.lerp(c, f * 0.9);
    sky.sun.intensity += f * 0.4;
    scene.fog.color.lerp(tmpColor.copy(c).multiplyScalar(0.35), f * 0.6);
  }
  const firstPerson = inGame && !riding() && viewMode === 0 && !sleeping && !agency.active && !airlineUI.riding;
  // Hanging on to something (a parachute, a zip line, a swing, a ride's bar…) or swimming: both
  // hands on it, nothing in them. While the ball is off being thrown (or fetched), it isn't in
  // your hand either.
  const grip = player.parachute ? 'chute' : contraptions.riding === 'zip' ? 'zip' : contraptions.riding === 'swing' ? 'swing'
    : contraptions.riding === 'balloon' ? 'basket' : liftRide || funRides?.riding || contraptions.riding === 'carousel' ? 'bar'
      : sledding ? 'sled' : player.swimming ? 'swim' : null;
  view.setGrip(grip, settings.look);
  view.holder.visible = !grip && !(hud?.item === BALL && ball?.active);
  // Under the water: everything looks blue.
  const under = !riding() && camera.position.y < -0.02 && world.deepWater(Math.floor(camera.position.x), Math.floor(camera.position.z));
  if (under !== underwater.on) {
    underwater.on = under;
    underwater.el.classList.toggle('hidden', !under);
  }
  view.update(dt, player.moving && player.onGround, camera.aspect, scene.environment, sky.dayK);

  // Water ripples drift slowly.
  const water = materials?.[36];
  if (water) {
    water.normalMap.offset.x += dt * 0.02;
    water.normalMap.offset.y += dt * 0.013;
    water.map.offset.x += dt * 0.006;
  }

  // Holes and tunnels dug (or filled) since last time: drawn again a few times a second.
  groundFlushT -= dt;
  if (groundFlushT <= 0) {
    groundFlushT = 0.1;
    ground.flush();
  }

  // Shadows only need redrawing every couple of frames. The other extra pictures (the
  // reflections, one side a frame, and the TV news) take turns on the frames in between: never
  // two heavy ones in the same frame (since v0.86: when they all came together, that frame took
  // several times as long, and the game stuttered).
  farCull.update(dt, seenFrom, viewDist, camera.position);
  const shadowsNow = quality().shadowMap > 0 && frameCount % quality().shadowEvery === 0;
  if (shadowsNow) renderer.shadowMap.needsUpdate = true;
  let busy = shadowsNow;
  if (!aloft) busy = reflections.update(dt, camera, { // (nothing in the airliner's cabin reflects)
    hide: [highlight, crack], hold: fireworks.flash * nightK > 0.03, busy,
    near: at => showNear(at, REFLECT_VIEW), mine: () => showMine(viewDist),
  }) || busy;
  reflections.refresh(sky.dayK);
  if (!aloft) renderLive(dt, time, viewDist, busy);
  if (inGame) airlineUI.drawOutside(renderer, dt, camera, 1 / quality().windows, quality().view ? 640 : 1280);
  if (glow.enabled) {
    glow.render(sky.dayK, sky.glare);
  } else {
    renderer.clear();
    renderer.render(scene, camera);
  }
  if (firstPerson && !photoPending && !mystery.busy) {
    renderer.clearDepth();
    renderer.render(view.scene, view.camera);
  }
  if (photoPending) savePhoto();
  speed.work += performance.now() - began;
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  glow.setSize(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
});

load();

// Handy for poking at the game from the browser console.
window.buildzone = {
  toddler, setToddler, lookBy, mystery,
  tvs, news, newsCam, farCull, keys, getOut, playHopper, startSlide, slideChain, trainTimes,
  get loopExpress() { return loopExpress; },
  get minimap() { return minimap; },
  get passengers() { return passengers; },
  airRadar,
  get funRides() { return funRides; },
  get zooAnimals() { return zooAnimals; },
  get farmAnimals() { return farmAnimals; },
  get kartUI() { return kartUI; },
  get rocketUI() { return rocketUI; },
  get airlineUI() { return airlineUI; },
  get stadiumUI() { return stadiumUI; },
  get golfUI() { return golfUI; },
  get hospitalPlace() { return hospitalPlace; },
  get mallPlace() { return mallPlace; },
  get cinemaUI() { return cinemaUI; },
  get castlePlace() { return castlePlace; },
  get viewMode() { return viewMode; },
  set viewMode(v) { viewMode = v; },
  get hurt() { return hurt; },
  get airportLights() { return airportLights; },
  get fireHose() { return fireHose; },
  get builderUI() { return builderUI; },
  requestEnter: car => requestEnter(car),
  teleport: () => teleport(),
  gameNow: () => gameTime(worldDay, sky.time),
  voices, scene, camera, sky, net, avatars, renderer, fireworks, effects, glow, reflections, view, sounds,
  get world() { return world; },
  get player() { return player; },
  get cars() { return cars; },
  get myCar() { return myCar; },
  get myRide() { return myRide; },
  get hit() { return hit; },
  get touch() { return touch; },
  get target() { return target; },
  get hud() { return hud; },
  get structures() { return structures; },
  get myBody() { return myBody; },
  get ball() { return ball; },
  get claims() { return claims; },
  get sleeping() { return sleeping; },
  goToBed: bed => goToBed(bed),
  get seated() { return seated; },
  get npcs() { return npcs; },
  get coinMap() { return coinMap; },
  get coinCount() { return coinMap.size; },
  get npcNames() { return [...npcs.values()].map(a => a.name).join(', '); },
  get wallet() { return wallet; },
  get wand() { return wand; },
  get flying() { return flying; },
  get wrecks() { return wrecks; },
  get race() { return race; },
  get undoStack() { return undoStack; },
  undo: () => undo(),
  useItem: () => useItem(),
  respawn: () => respawn(),
  get liftRide() { return liftRide; },
  get job() { return job; },
  get signs() { return signs; },
  get contraptions() { return contraptions; },
  get showers() { return showers; },
  get weatherPicker() { return weatherPicker; },
  get churchPlace() { return churchPlace; },
  get churchMeeting() { return churchMeeting; },
  get worldDay() { return worldDay; },
  set worldDay(d) { worldDay = d; },
  get lunchbox() { return lunchbox; },
  get hunger() { return hunger; },
  get guardCatch() { return guardCatch; },
  get guardAsk() { return guardAsk; },
  get seasonLook() { return seasonLook; },
  get holiday() { return holiday; },
  get treats() { return treatMap; },
  get power() { return { ...power, quality: settings.quality, mode: settings.qualityMode, speed: { ...speed } }; },
  get petMenu() { return petMenu; },
  openPetMenu: () => myBody.pet && openPetMenu({ avatar: myBody, pet: myBody.pet, point: myBody.pet.pos.clone() }),
  setDay: d => (worldDay = d), // (for trying out the seasons)
  kickBall: () => kickBall(),
  usePump: (x, y, z) => usePump(x, y, z),
  get book() { return book; },
  get perks() { return perks; },
  leaveCar: () => leaveCar(true),
  get carryingCan() { return carryingCan; },
  hopOut: () => hopOut(),
  enterRV: car => enterRV(car),
  openChinook: () => openChinook(),
  carSpecial: () => carSpecial(),
  rv,
  get elevators() { return elevators; },
  get agency() { return agency; },
  get weather() { return weather; },
  callElevator: (x, y, z) => callElevator(x, y, z),
  get rvSpot() { return rvSpot; },
  rvAct: spot => rvAct(spot),
  sleepInVan: () => sleepInVan(),
  get vanSleep() { return vanSleep; },
  setCarView: v => (carView = v),
  carCam,
  throwBall: () => throwBall(),
  ballBoxes: r => ballBoxes(r),
  interact: () => interact(),
  setView: v => (viewMode = v),
  toggleInventory: open => toggleInventory(open),
  get fishing() { return fishing; },
  get rodOut() { return rodOut; },
  get settings() { return settings; },
};
