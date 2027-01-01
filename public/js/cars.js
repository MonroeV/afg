// Cars you can spawn, drive and share with other players.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOCKS, blockId, blockMeta, itemOf, floorOf, isWaterBlock, isSolidBlock, WORLD, ISLE_SIDE, offMap } from './shared/blocks.js';
import { BORE_SLOPE, TUNNEL_TOP, TUNNEL_BOTTOM, borable, earthAt } from './shared/underground.js';
import { PlayClock, Track } from './smooth.js';
import { VEHICLES, MAX_HP, SMOKE_HP, FIRE_HP, PERSON_MASS, outlinePoints, rotorPoints, vehicleBlocked, toWorld, afloat, findVehicleSpot } from './shared/vehicles.js';
import { usesFuel } from './shared/fuel.js';
import { HOLD } from './shared/cargo.js';

export const CAR_SPECS = VEHICLES;

const GRAVITY = 30;
const HELI_GRAVITY = 14;
const TILT_RATE = 0.55; // how fast holding W/S/A/D tilts the helicopter (radians a second)
const MAX_TILT = 0.5; // how far it can tilt forward and back
const STRAFE_LEAN = 0.32; // how far A/D lean it sideways
const STRAFE_EASE = 1.25; // how quickly it leans over, and back to level (half as quick as it used to be)
// The airplane (see flyPlane): blocks a second, and blocks a second each second.
const PLANE = {
  gravity: 9.8,
  thrust: 7.5, // full throttle
  liftSpeed: 21, // how fast it has to go for its wings to hold it up (flying level, nose a bit up)
  stall: 15, // slower than this in the air and the wings stop working: the nose drops
  rotate: 16, // fast enough down the runway to lift the nose
  maxBank: 1.0, // how far it leans over in a turn
  turnBoost: 2.4, // (turns are tighter than a real plane's: the map isn't that big!)
  maxTurn: 1.1, // the fastest it turns (radians a second)
  hardLanding: 6, // coming down faster than this hurts it
  crash: 14, // hitting the ground (or anything) faster than this: a crash
  dragK: 0.004, // air drag (with the thrust, it sets the top speed)
  brakes: 11, // the wheel brakes, on the ground (S): blocks a second slower, each second
};
// (The Sky Cub and the jet have their own: see `flight` in shared/vehicles.js.)
export const planeFlight = spec => (spec.flight ? { ...PLANE, ...spec.flight } : PLANE);
export const SEAT_SCALE = 0.85;
const GOLD = '#d9a21b'; // the color of gold car paint
const LAMP_COLOR = new THREE.Color(0xffe0a8);

// Mud on a dirty vehicle (levels 1 to 4: a few splashes, up to caked on): a picture that's
// white where the paint shows through and brown where there's mud, heaviest low down on the
// sides, like it's been splashed up from the road.
const MUD = [];
function mudTexture(level) {
  if (MUD[level]) return MUD[level];
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, S, S);
  let seed = 7 + level * 13;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const k = level / 4;
  // A band of splashed mud along the bottom.
  const band = ctx.createLinearGradient(0, S, 0, S * (0.45 - 0.25 * k));
  band.addColorStop(0, `rgba(120, 88, 54, ${0.35 + 0.5 * k})`);
  band.addColorStop(1, 'rgba(120, 88, 54, 0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, S, S);
  // Splotches and specks all over (more of them, and bigger, the dirtier it is).
  for (let i = 0; i < 30 + 110 * k; i++) {
    const x = rand() * S, y = S - Math.pow(rand(), 0.6 + k) * S, r = 1 + rand() * (3 + 7 * k);
    ctx.fillStyle = `rgba(${105 + rand() * 30}, ${78 + rand() * 20}, ${48 + rand() * 15}, ${0.25 + 0.45 * rand() * (0.5 + k)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.6 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // A dusty film over everything.
  ctx.fillStyle = `rgba(150, 125, 95, ${0.08 + 0.2 * k})`;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  MUD[level] = tex;
  return tex;
}

// A soft round glow (for the police lights' halos).
let HALO = null;
function haloTexture() {
  if (HALO) return HALO;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  HALO = new THREE.CanvasTexture(c);
  return HALO;
}

// Aircraft lights, like real ones: red on the left wingtip, green on the right, a red beacon and a
// small white strobe on the tail. [x, y, z] of each: left, right, beacon, strobe.
const AIR_LIGHTS = {
  heli: [[-1.05, 1.1, 0.9], [1.05, 1.1, 0.9], [0, 2.56, 5.2], [0, 1.75, 5.4]],
  chinook: [[-2.35, 1.7, 3.9], [2.35, 1.7, 3.9], [0, 4.62, 5.36], [0, 3.5, 5.75]],
  plane: [[-4.28, 2.06, -0.45], [4.28, 2.06, -0.45], [0, 2.75, 3.1], [0, 1.4, 3.6]],
  cub: [[-5.22, 2.1, -0.5], [5.22, 2.1, -0.5], [0, 2.75, 3.0], [0, 1.4, 3.4]],
  jet: [[-3.42, 0.95, 1.55], [3.42, 0.95, 1.55], [0, 2.75, 3.9], [0, 1.3, 4.5]],
  nighthawk: [[-4.18, 0.9, 3.0], [4.18, 0.9, 3.0], [0, 2.3, -0.4], [0, 1.1, 4.0]],
};
const AIR_COLORS = [[1, 0.05, 0.04], [0.03, 0.85, 0.16], [1, 0.05, 0.04], [1, 1, 1]];
const AIR_GLOWS = 24; // (aircraft lit at once: 4 lights each, all drawn together in one go)

// How bright each is at t (0..1): the red and green swell softly, the beacon blinks between them,
// and the strobe gives a quick double wink now and then.
export function airFlash(t, out) {
  const p = ((t % 1.6) + 1.6) % 1.6, w = ((t % 3.2) + 3.2) % 3.2;
  out[0] = out[1] = 0.35 + 0.65 * Math.max(0, Math.sin((p / 1.6) * Math.PI * 2));
  out[2] = 0.9 * Math.max(0, Math.sin(((p - 0.9) / 0.4) * Math.PI)) * (p > 0.9 && p < 1.3 ? 1 : 0);
  out[3] = w < 0.07 || (w > 0.2 && w < 0.27) ? 0.7 : 0;
  return out;
}
const airK = [0, 0, 0, 0], airV = new THREE.Vector3();

// Police lights flash like the real thing: three quick red flashes, then three blue, over and
// over (and a little of the other color glowing in between). 0..1 for each.
export function policeFlash(t) {
  const p = ((t % 0.84) + 0.84) % 0.84, half = p < 0.42, q = (p % 0.42) / 0.14;
  const strobe = q % 1 < 0.55 ? 1 : 0.08;
  return half ? [strobe, 0.08] : [0.08, strobe];
}

function textTexture(text, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = fg;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// "🔑 Mia's Camper Van": a little sign over someone's own vehicle.
function ownerTag(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 30px system-ui, sans-serif';
  const w = Math.min(376, ctx.measureText(text).width + 30);
  ctx.fillStyle = 'rgba(40, 28, 0, 0.6)';
  ctx.beginPath();
  ctx.roundRect((384 - w) / 2, 10, w, 44, 12);
  ctx.fill();
  ctx.fillStyle = '#ffe08a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 192, 33, 360);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(2.4, 0.4, 1);
  sprite.renderOrder = 9;
  return sprite;
}

export function buildCarModel(kind, color) {
  if (kind === 'heli') return buildHeliModel(color);
  if (kind === 'chinook') return buildChinookModel(color);
  if (kind === 'nighthawk') return buildNighthawkModel(color);
  if (kind === 'plane') return buildPlaneModel(color);
  if (kind === 'cub') return buildCubModel(color);
  if (kind === 'jet') return buildJetModel(color);
  if (kind === 'bumper') return buildBumperModel(color);
  if (kind === 'kart') return buildKartModel(color);
  if (kind === 'skateboard') return buildSkateModel(color);
  if (kind === 'bmx') return buildBmxModel(color);
  if (kind === 'boat') return buildBoatModel(color);
  if (kind === 'borer') return buildBorerModel(color);
  const s = CAR_SPECS[kind];
  const g = new THREE.Group();
  const mats = {
    // Car paint with a glossy clear coat on top, so it reflects the world around it.
    // (Vans and trucks have big flat sides: less shiny, so they show their color, not the sky.)
    // (A fire truck: a deep fire-engine red that doesn't wash out in the sun.)
    paint: kind === 'firetruck' || kind === 'bus' || kind === 'citybus' || kind === 'tanker' ? new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.35 }) : ['camper', 'pickup', 'dump', 'rv'].includes(kind)
      ? new THREE.MeshPhysicalMaterial({ color, metalness: 0.1, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.3 })
      : new THREE.MeshPhysicalMaterial({ color, metalness: 0.5, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.06 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.7 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x223344, metalness: 0.2, roughness: 0.02, transparent: true, opacity: 0.5, envMapIntensity: 2 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 0.95, roughness: 0.2 }),
    head: new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.3 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x8a0a0a, emissive: 0xff0000, emissiveIntensity: 0.3 }),
    brake: new THREE.MeshStandardMaterial({ color: 0x5a0808, emissive: 0xff0000, emissiveIntensity: 0.04 }),
    reverse: new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0xffffff, emissiveIntensity: 0.05 }),
    red: new THREE.MeshStandardMaterial({ color: 0x661111, emissive: 0xff1a1a, emissiveIntensity: 0.2 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x112266, emissive: 0x1a5cff, emissiveIntensity: 0.2 }),
    label: kind === 'police' ? new THREE.MeshStandardMaterial({ map: textTexture('POLICE', '#111111', '#ffffff'), roughness: 0.4 }) : kind === 'firetruck' ? new THREE.MeshStandardMaterial({ map: textTexture('FIRE DEPT', '#c62828', '#ffffff'), roughness: 0.4 }) : kind === 'ambulance' ? new THREE.MeshStandardMaterial({ map: textTexture('✚ AMBULANCE', '#ffffff', '#d32f2f'), roughness: 0.4 }) : kind === 'tanker' ? new THREE.MeshStandardMaterial({ map: textTexture('⛽ GAS', '#ffffff', '#d32f2f'), roughness: 0.4 }) : kind === 'citybus' ? new THREE.MeshStandardMaterial({ map: textTexture('CITY BUS', '#1d1f24', '#ffca28'), roughness: 0.4 }) : null,
    flash: new THREE.MeshStandardMaterial({ color: 0x777777, emissive: 0xffffff, emissiveIntensity: 0.2 }),
    cream: new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.5 }),
    wood: new THREE.MeshStandardMaterial({ color: 0xb07a45, roughness: 0.7 }),
    cushion: new THREE.MeshStandardMaterial({ color: 0x5c6bc0, roughness: 0.9 }),
    white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xffe0a8 }),
    screen: new THREE.MeshBasicMaterial({ color: 0x5ec8ff }),
    canvas: new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: 0.9, side: THREE.DoubleSide }),
    dirt: new THREE.MeshStandardMaterial({ color: 0x7a5534, roughness: 1 }),
  };
  // The body is made of many boxes; boxes with the same material are merged into one mesh
  // so each car only costs a handful of draw calls.
  const parts = {};
  const add = (geo, mat, x, y, z, rotY = 0) => {
    (parts[mat] ??= []).push(geo.rotateY(rotY).translate(x, y, z));
  };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const { length: L, width: W, ride, bodyH, cabinH, wheelR } = s;
  const bodyY = s.lightY !== undefined ? ride + s.lightY : ride + bodyH / 2; // (where the lights go)

  const cabinL = L * 0.5, cabinW = W * 0.86, cabinY = ride + bodyH + cabinH / 2;
  const extra = {}; // moving parts: the camper's pop-up roof, the dump truck's bed
  if (kind === 'camper') extra.roof = camperBody(add, B, s, g, mats);
  else if (kind === 'rv') Object.assign(extra, rvBody(add, B, s, g, mats));
  else if (kind === 'sports') sportsBody(add, B, s);
  else if (kind === 'pickup') pickupBody(add, B, s);
  else if (kind === 'dump') extra.bed = dumpBody(add, B, s, g, mats);
  else if (kind === 'firetruck') fireTruckBody(add, B, s);
  else if (kind === 'tanker') tankerBody(add, B, s);
  else if (kind === 'tractor') tractorBody(add, B, s);
  else if (kind === 'ambulance') ambulanceBody(add, B, s);
  else if (kind === 'bus') extra.stopSign = busBody(add, B, s, g);
  else if (kind === 'citybus') cityBusBody(add, B, s);
  else {
    add(B(W, bodyH, L), 'paint', 0, bodyY, 0);
    // Cabin: glass all round with a painted roof and pillars.
    add(B(cabinW, cabinH, cabinL), 'glass', 0, cabinY, 0.15);
    add(B(cabinW + 0.04, 0.07, cabinL + 0.04), 'paint', 0, ride + bodyH + cabinH, 0.15);
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(B(0.07, cabinH, 0.07), 'paint', x * cabinW / 2, cabinY, 0.15 + z * cabinL / 2);
  }
  // Bumpers, grille, lights, mirrors
  const bumper = kind === 'monster' ? 'chrome' : 'dark';
  add(B(W + 0.04, 0.16, 0.14), bumper, 0, ride + 0.1, -L / 2 - 0.04);
  add(B(W + 0.04, 0.16, 0.14), bumper, 0, ride + 0.1, L / 2 + 0.04);
  add(B(W * 0.4, 0.16, 0.03), 'dark', 0, bodyY + 0.05, -L / 2 - 0.01);
  for (const x of [-1, 1]) {
    add(B(0.34, 0.14, 0.04), 'head', x * (W / 2 - 0.3), bodyY + 0.08, -L / 2 - 0.01);
    add(B(0.36, 0.16, 0.04), 'tail', x * (W / 2 - 0.3), bodyY + 0.08, L / 2 + 0.01);
    add(B(0.14, 0.08, 0.04), 'reverse', x * (W / 2 - 0.55), bodyY + 0.08, L / 2 + 0.01);
    if (kind === 'tractor') continue; // (no mirrors)
    const mirrorZ = kind === 'camper' || kind === 'firetruck' || kind === 'ambulance' || kind === 'bus' || kind === 'tanker' || kind === 'citybus' ? -L / 2 + 0.45 : kind === 'dump' ? -L / 2 + 0.35 : kind === 'rv' ? -L / 2 + 0.3 : kind === 'pickup' ? -1.2 : -0.55;
    add(B(0.08, kind === 'rv' ? 0.3 : 0.06, 0.16), kind === 'rv' ? 'dark' : 'paint', x * (W / 2 + (kind === 'rv' ? 0.12 : 0.04)), kind === 'rv' ? ride + 1.5 : ride + bodyH + 0.02, mirrorZ);
  }
  // A third brake light along the top of the back window.
  if (!extra.roof && !extra.bed && !extra.awning && kind !== 'pickup' && kind !== 'sports' && kind !== 'firetruck' && kind !== 'tractor' && kind !== 'ambulance' && kind !== 'bus' && kind !== 'tanker' && kind !== 'citybus') add(B(cabinW * 0.4, 0.05, 0.03), 'brake', 0, ride + bodyH + cabinH - 0.09, 0.15 + cabinL / 2 + 0.03);
  const wz = L / 2 - wheelR - (kind === 'monster' ? 0.05 : 0.3);
  if (kind === 'monster') {
    for (const z of [-1, 1]) add(B(W - 0.2, 0.12, 0.12), 'chrome', 0, wheelR, z * wz);
    add(B(0.2, ride - wheelR + 0.1, L * 0.7), 'dark', 0, (ride + wheelR) / 2, 0);
  }
  if (kind === 'firetruck') {
    // The light bar on the cab (red and white), and lights at the back corners.
    const top = ride + bodyH + 0.08, cz = -L / 2 + 0.9;
    add(B(0.6, 0.16, 0.3), 'red', -0.4, top, cz);
    add(B(0.6, 0.16, 0.3), 'flash', 0.4, top, cz);
    for (const x of [-1, 1]) add(B(0.18, 0.18, 0.18), x < 0 ? 'red' : 'flash', x * (W / 2 - 0.12), ride + 1.45, L / 2 - 0.1);
    for (const x of [-1, 1]) add(new THREE.PlaneGeometry(L * 0.38, 0.4), 'label', x * (W / 2 + 0.005), ride + 0.95, 0.9, x * Math.PI / 2);
  }
  if (kind === 'ambulance') {
    // The light bar on the roof over the cab (red and white), lights at the back corners, and
    // the name down each side.
    const top = ride + bodyH + 0.08, cz = -L / 2 + 0.8;
    add(B(0.7, 0.16, 0.3), 'red', -0.45, top, cz);
    add(B(0.7, 0.16, 0.3), 'flash', 0.45, top, cz);
    for (const x of [-1, 1]) add(B(0.16, 0.16, 0.16), x < 0 ? 'red' : 'flash', x * (W / 2 - 0.1), ride + bodyH - 0.1, L / 2 - 0.08);
    for (const x of [-1, 1]) add(new THREE.PlaneGeometry(L * 0.5, 0.4), 'label', x * (W / 2 + 0.005), ride + 1.25, 0.5, x * Math.PI / 2);
  }
  if (kind === 'police') {
    const top = ride + bodyH + cabinH + 0.1;
    add(B(0.5, 0.14, 0.3), 'red', -0.27, top, 0.15);
    add(B(0.5, 0.14, 0.3), 'blue', 0.27, top, 0.15);
    add(B(W + 0.01, bodyH * 0.45, L * 0.32), 'dark', 0, bodyY - bodyH * 0.2, -L * 0.33);
    for (const x of [-1, 1]) add(new THREE.PlaneGeometry(L * 0.55, 0.32), 'label', x * (W / 2 + 0.005), bodyY, 0.1, x * Math.PI / 2);
  }
  const meshes = mergeParts(g, parts, mats);
  // The police light bar's glow: a big soft red and blue halo that flashes with the lights.
  let halos = null;
  if (kind === 'police' || kind === 'firetruck' || kind === 'ambulance') {
    const fire = kind === 'firetruck' || kind === 'ambulance', top = fire ? ride + bodyH + 0.08 : ride + bodyH + cabinH + 0.1, hz = fire ? -L / 2 + (kind === 'ambulance' ? 0.8 : 0.9) : 0.15;
    halos = ['#ff2020', fire ? '#ffffff' : '#2a5cff'].map((c, i) => {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      halo.position.set(i ? 0.3 : -0.3, top + 0.05, hz);
      halo.scale.setScalar(2.4);
      g.add(halo);
      return halo;
    });
  }

  // Wheels (front ones steer). The six-sided hub shows them spinning.
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, kind === 'monster' ? 0.6 : 0.3, 18).rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(wheelR * 0.55, wheelR * 0.55, kind === 'monster' ? 0.62 : 0.32, 6).rotateZ(Math.PI / 2);
  const wheels = [], steerers = [];
  // (A tractor: great big wheels at the back, with chunky treads, and yellow hubs.)
  const big = kind === 'tractor' ? TRACTOR_WHEELS : null;
  const bigGeo = big && new THREE.CylinderGeometry(big.rear, big.rear, 0.5, 20).rotateZ(Math.PI / 2);
  const bigHub = big && new THREE.CylinderGeometry(big.rear * 0.5, big.rear * 0.5, 0.52, 8).rotateZ(Math.PI / 2);
  const hubMat = big ? new THREE.MeshStandardMaterial({ color: 0xfdd835, roughness: 0.5 }) : mats.chrome;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const pivot = new THREE.Group();
      const rear = big && z > 0, r = rear ? big.rear : wheelR;
      pivot.position.set(x * (W / 2 - (kind === 'monster' ? -0.05 : rear ? -0.05 : 0.12)), r, big ? (rear ? big.rearZ : big.frontZ) : z * wz);
      const wheel = new THREE.Mesh(rear ? bigGeo : wheelGeo, mats.dark);
      wheel.castShadow = true;
      wheel.add(new THREE.Mesh(rear ? bigHub : hubGeo, hubMat));
      if (rear) wheel.userData.turns = wheelR / r; // (big wheels turn slower)
      if (rear) for (let i = 0; i < 10; i++) {
        const tread = new THREE.Mesh(B(0.5, 0.12, 0.16), mats.dark);
        const a = (i / 10) * Math.PI * 2;
        tread.position.set(0, Math.cos(a) * r, Math.sin(a) * r);
        tread.rotation.x = -a;
        wheel.add(tread);
      }
      pivot.add(wheel);
      g.add(pivot);
      wheels.push(wheel);
      if (z < 0) steerers.push(pivot);
    }

  return {
    group: g, wheels, steerers, paint: mats.paint, paintMesh: meshes.paint, baseColor: new THREE.Color(color),
    headMat: mats.head, tailMat: mats.tail, brakeMat: mats.brake, reverseMat: mats.reverse, siren: kind === 'police' ? { red: mats.red, blue: mats.blue, halos } : kind === 'firetruck' || kind === 'ambulance' ? { red: mats.red, blue: mats.flash, halos } : null,
    ...extra,
  };
}

// A camper van: painted below, cream above, windows all round, a spare wheel on the back and a
// roof that pops up (G) with orange canvas sides. Returns the roof's parts, to lift.
function camperBody(add, B, { length: L, width: W, ride, bodyH, cabinH }, g, mats) {
  const top = ride + bodyH;
  add(B(W, bodyH, L), 'paint', 0, ride + bodyH / 2, 0);
  add(B(W + 0.02, 0.09, L + 0.02), 'cream', 0, top - 0.05, 0); // the stripe round the middle
  add(B(W, cabinH, L - 0.35), 'cream', 0, top + cabinH / 2, 0.175);
  add(B(W * 0.84, cabinH * 0.66, 0.04), 'glass', 0, top + cabinH * 0.48, -L / 2 + 0.33); // the windshield
  for (const x of [-1, 1]) {
    add(B(0.04, cabinH * 0.5, 0.75), 'glass', x * (W / 2 + 0.01), top + cabinH * 0.52, -L / 2 + 0.85);
    add(B(0.04, cabinH * 0.5, L * 0.5), 'glass', x * (W / 2 + 0.01), top + cabinH * 0.52, 0.55);
  }
  add(B(W * 0.7, cabinH * 0.45, 0.04), 'glass', 0, top + cabinH * 0.55, L / 2 + 0.01); // the back window
  // A big cream V on the nose, and the spare wheel on the back.
  for (const x of [-1, 1]) add(B(0.12, bodyH * 0.85, 0.03).rotateZ(x * 0.5), 'cream', x * 0.2, ride + bodyH * 0.55, -L / 2 - 0.02);
  add(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 14).rotateX(Math.PI / 2), 'dark', 0, ride + bodyH * 0.55, L / 2 + 0.1);
  // Inside, at the back: the bench seat folds down into a bed (with pillows).
  add(B(W - 0.2, 0.18, 1.5), 'cushion', 0, ride + 0.45, L / 2 - 0.85);
  for (const x of [-0.42, 0.42]) add(B(0.5, 0.1, 0.25), 'white', x, ride + 0.59, L / 2 - 1.45);
  // The pop-up roof: a lid (and the canvas under it, folded away until it's up).
  const roof = new THREE.Group();
  roof.position.y = top + cabinH;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, 0.12, L * 0.62).translate(0, 0.06, 0.2), mats.paint);
  lid.castShadow = true;
  const canvas = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 1, L * 0.58).translate(0, 0.5, 0.2), mats.canvas);
  canvas.scale.y = 0.001;
  canvas.visible = false;
  roof.add(lid);
  g.add(roof, canvas);
  canvas.position.y = top + cabinH;
  return { lid, canvas, base: top + cabinH, lift: 0 };
}

// The RV: a big home on wheels. Walls with real windows (so you see in, and out), cream inside,
// and everything a home needs: two front seats and a dashboard, a dinette table with benches, a
// couch, a kitchen (counter, sink, stove and fridge), a TV, a bathroom, a big bed at the back, and
// lights in the ceiling (they glow at night). G rolls the awning out over the door. Returns the
// awning and the lights.
function rvBody(add, B, { length: L, width: W, ride }, g, mats) {
  const floor = ride + 0.25, sill = 1.5, head = 2.3, top = ride + 2.5, hw = W / 2;
  const t = 0.05; // wall thickness
  // The floor, the roof (with an air conditioner on it) and the chassis under it.
  add(B(W, 0.25, L), 'dark', 0, ride + 0.125, 0);
  add(B(W, 0.08, L), 'cream', 0, top - 0.04, 0);
  add(B(0.9, 0.25, 1.1), 'white', 0, top + 0.12, 0.6);
  add(B(W - 0.1, 0.02, L - 0.1), 'cream', 0, top - 0.09, 0); // the ceiling, seen from inside
  add(B(W - 0.1, 0.02, L - 0.4), 'wood', 0, floor + 0.01, 0.1); // a wooden floor
  // The side walls: solid below the windows and above them, with glass between (and a door on
  // the right). Painted outside, cream inside.
  const windows = { [-1]: [[-3.9, -2.7], [-2.5, -0.7], [0.1, 1.2], [2.3, 3.7]], [1]: [[-3.9, -2.7], [-2.5, -0.9], [2.3, 3.7]] };
  for (const side of [-1, 1]) {
    const x = side * (hw - t / 2), xi = side * (hw - t - 0.012);
    const door = side > 0 ? [-0.6, 0.3] : null;
    const spans = door ? [[-L / 2, door[0]], [door[1], L / 2]] : [[-L / 2, L / 2]];
    for (const [z0, z1] of spans) {
      add(B(t, sill - floor, z1 - z0), 'paint', x, (floor + sill) / 2, (z0 + z1) / 2);
      add(B(0.02, sill - floor, z1 - z0), 'cream', xi, (floor + sill) / 2, (z0 + z1) / 2);
    }
    add(B(t, top - head, L), 'paint', x, (head + top) / 2, 0);
    add(B(0.02, top - head, L), 'cream', xi, (head + top) / 2, 0);
    // The window band: glass in the windows, wall between them.
    let z = -L / 2;
    for (const [w0, w1] of [...windows[side], [L / 2, L / 2]]) {
      const solid0 = z, solid1 = w0;
      if (solid1 - solid0 > 0.01) {
        const [a, b] = door && solid0 < door[1] && solid1 > door[0] ? [[solid0, door[0]], [door[1], solid1]] : [[solid0, solid1], null];
        for (const seg of [a, b].filter(Boolean)) {
          if (seg[1] - seg[0] < 0.01) continue;
          add(B(t, head - sill, seg[1] - seg[0]), 'paint', x, (sill + head) / 2, (seg[0] + seg[1]) / 2);
          add(B(0.02, head - sill, seg[1] - seg[0]), 'cream', xi, (sill + head) / 2, (seg[0] + seg[1]) / 2);
        }
      }
      if (w1 > w0) add(B(0.03, head - sill, w1 - w0), 'glass', side * hw, (sill + head) / 2, (w0 + w1) / 2);
      z = w1;
    }
    if (door) {
      // The door (with a little window) and a step under it.
      add(B(t, head - floor, door[1] - door[0]), 'cream', x + side * 0.01, (floor + head) / 2, (door[0] + door[1]) / 2);
      add(B(0.03, 0.35, 0.4), 'glass', side * (hw + 0.02), head - 0.35, (door[0] + door[1]) / 2);
      add(B(0.35, 0.06, door[1] - door[0]), 'chrome', side * (hw + 0.17), ride + 0.05, (door[0] + door[1]) / 2);
    }
    // A stripe along the side.
    add(B(0.01, 0.16, L - 0.4), 'dark', side * (hw + 0.006), sill - 0.18, 0);
  }
  // The front: the windshield over the dashboard, the cab roof sticking out over it.
  add(B(W, sill - 0.25 - floor, t), 'paint', 0, (floor + sill - 0.25) / 2, -L / 2 + t / 2);
  add(B(W - 0.1, 0.9, 0.04), 'glass', 0, sill + 0.2, -L / 2 + 0.02);
  add(B(W, top - (sill + 0.65), t), 'cream', 0, (sill + 0.65 + top) / 2, -L / 2 + t / 2);
  add(B(W - 0.2, 0.5, 0.6), 'dark', 0, floor + 0.55, -L / 2 + 0.4); // the dashboard
  add(new THREE.TorusGeometry(0.18, 0.03, 6, 16).rotateX(-1.1), 'dark', -0.6, floor + 0.85, -L / 2 + 0.75);
  // The back: a little window, and a ladder up to the roof.
  add(B(W, top - floor, t), 'paint', 0, (floor + top) / 2, L / 2 - t / 2);
  add(B(W - 0.1, top - floor, 0.02), 'cream', 0, (floor + top) / 2, L / 2 - t - 0.012);
  add(B(0.8, 0.35, 0.03), 'glass', 0, head - 0.15, L / 2 + 0.01);
  for (const x of [0.75, 1.1]) add(B(0.04, top - 0.6, 0.04), 'chrome', x, (0.6 + top) / 2, L / 2 + 0.1);
  for (let y = 0.8; y < top; y += 0.35) add(B(0.36, 0.03, 0.03), 'chrome', 0.925, y, L / 2 + 0.1);
  // Inside, front to back. The two front seats:
  for (const x of [-0.6, 0.6]) {
    add(B(0.55, 0.12, 0.55), 'dark', x, floor + 0.36, -3.15);
    add(B(0.55, 0.65, 0.1), 'dark', x, floor + 0.7, -2.85);
  }
  // The dinette (left): a table between two benches.
  add(B(0.75, 0.05, 0.75), 'wood', -0.78, floor + 0.74, -1.55);
  add(B(0.08, 0.7, 0.08), 'chrome', -0.78, floor + 0.37, -1.55);
  for (const z of [-2.2, -0.9]) {
    add(B(0.75, 0.45, 0.45), 'cushion', -0.78, floor + 0.225, z);
    add(B(0.75, 0.6, 0.1), 'cushion', -0.78, floor + 0.7, z + (z < -1.5 ? -0.22 : 0.22));
  }
  // The couch (right).
  add(B(0.55, 0.45, 1.5), 'cushion', 0.95, floor + 0.225, -1.45);
  add(B(0.12, 0.55, 1.5), 'cushion', hw - 0.12, floor + 0.7, -1.45);
  // The kitchen (left, past the dinette): a counter with a sink and a stove, a fridge.
  add(B(0.6, 0.9, 1.3), 'wood', -0.95, floor + 0.45, 0.65);
  add(B(0.62, 0.04, 1.32), 'white', -0.95, floor + 0.92, 0.65);
  add(B(0.35, 0.03, 0.35), 'chrome', -0.95, floor + 0.95, 0.35);
  for (const z of [0.85, 1.1]) add(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 12), 'dark', -0.95, floor + 0.95, z);
  add(B(0.6, 1.75, 0.6), 'white', -0.95, floor + 0.875, 1.65);
  add(B(0.4, 0.5, 1.3), 'wood', -1.05, head - 0.1, 0.65); // cupboards over the counter
  // The TV, up over the windshield (out of everyone's way), facing back.
  add(B(0.9, 0.5, 0.06), 'dark', 0, top - 0.42, -L / 2 + 0.08);
  add(B(0.82, 0.42, 0.01), 'screen', 0, top - 0.42, -L / 2 + 0.115);
  // The bathroom (right, by the bed): a little room with a door.
  add(B(0.06, top - floor - 0.1, 1.2), 'cream', 0.25, (floor + top - 0.1) / 2, 1.3);
  add(B(1.05, top - floor - 0.1, 0.06), 'cream', 0.78, (floor + top - 0.1) / 2, 0.7);
  add(B(1.05, top - floor - 0.1, 0.06), 'cream', 0.78, (floor + top - 0.1) / 2, 1.9);
  add(B(0.03, 0.04, 0.3), 'chrome', 0.21, floor + 1.0, 1.0);
  // The big bed at the back, with a headboard and pillows.
  add(B(W - 0.25, 0.5, 1.8), 'wood', 0, floor + 0.25, 3.1);
  add(B(W - 0.3, 0.2, 1.75), 'cushion', 0, floor + 0.6, 3.1);
  add(B(W - 0.25, 0.6, 0.08), 'wood', 0, floor + 0.85, 2.18);
  for (const x of [-0.45, 0.45]) add(B(0.55, 0.12, 0.3), 'white', x, floor + 0.76, 2.42);
  // Lights in the ceiling (glowing at night).
  for (const z of [-1.5, 0.6, 3.0]) add(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 12), 'lamp', 0, top - 0.11, z);
  // The awning: rolled up along the top of the right side; G rolls it out (striped, on two poles).
  const awning = new THREE.Group();
  awning.position.set(hw + 0.08, top - 0.25, -0.3);
  const stripes = document.createElement('canvas');
  stripes.width = 64;
  stripes.height = 8;
  const ctx = stripes.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#26a69a';
    ctx.fillRect(i * 8, 0, 8, 8);
  }
  const tex = new THREE.CanvasTexture(stripes);
  tex.colorSpace = THREE.SRGBColorSpace;
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.03, 4.2).translate(1.1, 0, 0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  cloth.rotation.z = -0.12;
  cloth.castShadow = true;
  const poles = new THREE.Group();
  for (const z of [-2, 2]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 6).translate(0, -0.5, 0), mats.chrome);
    pole.position.set(2.15, -0.26, z);
    poles.add(pole);
  }
  awning.add(cloth, poles, new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.3, 10).rotateX(Math.PI / 2), mats.dark));
  g.add(awning);
  return { awning: { group: awning, cloth, poles, out: 0, height: top - 0.25 }, lights: mats.lamp, screen: mats.screen };
}

// A sports car: low and sleek, a sloping glass cabin, racing stripes, a spoiler and two exhausts.
function sportsBody(add, B, { length: L, width: W, ride, bodyH, cabinH }) {
  const top = ride + bodyH;
  add(B(W, bodyH, L), 'paint', 0, ride + bodyH / 2, 0);
  add(B(W - 0.1, 0.1, 1.2).rotateX(-0.12), 'paint', 0, top + 0.02, -L / 2 + 0.75); // the hood, sloping down
  // The cabin: a glass bubble set back, with a painted roof, and the windshield leaning back.
  const cz = 0.35, cl = 1.4;
  add(B(W * 0.78, cabinH, cl), 'glass', 0, top + cabinH / 2, cz);
  add(B(W * 0.78 + 0.03, 0.06, cl - 0.25), 'paint', 0, top + cabinH, cz + 0.05);
  add(B(W * 0.78, 0.04, 0.75).rotateX(0.75), 'glass', 0, top + cabinH * 0.55, cz - cl / 2 - 0.12);
  // Racing stripes, front to back.
  for (const x of [-0.14, 0.14]) {
    add(B(0.14, 0.012, L - 0.05), 'cream', x, top + 0.006, 0);
    add(B(0.14, 0.012, cl - 0.3), 'cream', x, top + cabinH + 0.035, cz + 0.05);
  }
  // The spoiler, on two posts.
  add(B(W * 0.92, 0.05, 0.32), 'paint', 0, top + 0.36, L / 2 - 0.2);
  for (const x of [-0.5, 0.5]) add(B(0.06, 0.34, 0.12), 'dark', x, top + 0.18, L / 2 - 0.2);
  // Side skirts, and the exhausts.
  for (const x of [-1, 1]) add(B(0.05, 0.1, L * 0.55), 'dark', x * (W / 2 + 0.02), ride + 0.07, 0);
  for (const x of [-0.35, 0.35]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10).rotateX(Math.PI / 2), 'chrome', x, ride + 0.12, L / 2 + 0.08);
}

// A pickup truck: a cab up front and an open bed at the back (someone can ride in it).
function pickupBody(add, B, { length: L, width: W, ride, bodyH, cabinH }) {
  const top = ride + bodyH, cabL = 1.55, cabZ = -0.45, bedZ0 = cabZ + cabL / 2 + 0.05;
  add(B(W, bodyH, L), 'paint', 0, ride + bodyH / 2, 0);
  add(B(W * 0.86, cabinH, cabL), 'glass', 0, top + cabinH / 2, cabZ);
  add(B(W * 0.86 + 0.04, 0.07, cabL + 0.04), 'paint', 0, top + cabinH, cabZ);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(B(0.08, cabinH, 0.08), 'paint', x * W * 0.43, top + cabinH / 2, cabZ + z * cabL / 2);
  // The bed's walls and tailgate.
  const bedL = L / 2 - bedZ0;
  for (const x of [-1, 1]) add(B(0.08, 0.42, bedL), 'paint', x * (W / 2 - 0.04), top + 0.21, bedZ0 + bedL / 2);
  add(B(W, 0.42, 0.08), 'paint', 0, top + 0.21, bedZ0);
  add(B(W, 0.42, 0.08), 'paint', 0, top + 0.21, L / 2 - 0.04);
  add(B(W - 0.16, 0.02, bedL - 0.1), 'dark', 0, top + 0.01, bedZ0 + bedL / 2); // the bed liner
  add(B(W * 0.5, 0.2, 0.03), 'chrome', 0, ride + bodyH * 0.6, -L / 2 - 0.02); // a shiny grille
}

// A dump truck: a tall cab up front and a big dump bed (with a load of dirt in it) that tips up
// from the back (G). Returns the bed, to tip.
function dumpBody(add, B, { length: L, width: W, ride, bodyH, cabinH }, g, mats) {
  const cabL = 1.55, cabZ = -L / 2 + cabL / 2;
  add(B(W * 0.78, 0.32, L - 0.2), 'dark', 0, ride + 0.16, 0.05); // the chassis
  add(B(W, bodyH, cabL), 'paint', 0, ride + bodyH / 2 + 0.1, cabZ);
  add(B(W * 0.92, cabinH * 0.7, cabL - 0.2), 'glass', 0, ride + bodyH + 0.1 + cabinH * 0.35, cabZ);
  add(B(W + 0.02, 0.12, cabL + 0.02), 'paint', 0, ride + bodyH + 0.1 + cabinH * 0.72, cabZ);
  add(B(W * 0.5, 0.3, 0.03), 'chrome', 0, ride + bodyH * 0.5, -L / 2 - 0.02);
  // The bed: its own group, turning on a hinge at the back.
  const bedL = L - cabL - 0.25, back = L / 2 - 0.05, y0 = ride + 0.36;
  const bed = new THREE.Group();
  bed.position.set(0, y0, back);
  const parts = {};
  const put = (geo, mat, x, y, z) => (parts[mat] ??= []).push(geo.translate(x, y, z));
  put(B(W, 0.12, bedL), 'paint', 0, 0.06, -bedL / 2);
  for (const x of [-1, 1]) put(B(0.1, 0.85, bedL), 'paint', x * (W / 2 - 0.05), 0.48, -bedL / 2);
  put(B(W, 1.15, 0.12), 'paint', 0, 0.62, -bedL + 0.06);
  put(B(W, 0.08, 0.6), 'paint', 0, 1.2, -bedL - 0.2); // a lip that sticks out over the cab
  put(B(W - 0.25, 0.08, 0.1), 'dark', 0, 0.9, -0.05);
  const load = new THREE.Mesh(new THREE.BoxGeometry(W - 0.24, 0.5, bedL - 0.3).translate(0, 0.38, -bedL / 2), mats.dirt);
  bed.add(load);
  mergeParts(bed, parts, mats);
  g.add(bed);
  return { group: bed, load, tip: 0 };
}

// A gas truck: a cab (with its driver at the wheel), and a big shiny round tank behind, with GAS
// down both sides and a walkway and hatches along the top.
function tankerBody(add, B, { length: L, width: W, ride, bodyH }) {
  const cabL = 1.7, cabZ = -L / 2 + cabL / 2, low = 0.85, top = ride + bodyH + 0.1;
  add(B(W * 0.7, 0.3, L - 0.2), 'dark', 0, ride + 0.15, 0); // the chassis
  add(B(W, low, cabL), 'paint', 0, ride + low / 2 + 0.1, cabZ);
  add(B(W * 0.95, top - ride - low - 0.1, cabL - 0.12), 'glass', 0, (top + ride + low + 0.1) / 2, cabZ);
  add(B(W, 0.12, cabL + 0.02), 'paint', 0, top, cabZ);
  add(B(W, top - ride - low - 0.1, 0.1), 'paint', 0, (top + ride + low + 0.1) / 2, cabZ + cabL / 2 - 0.05);
  add(B(W * 0.5, 0.34, 0.03), 'chrome', 0, ride + 0.55, -L / 2 - 0.02); // the grille
  // The driver.
  add(B(0.5, 0.5, 0.3), 'cushion', -0.5, ride + low + 0.2, cabZ + 0.2);
  add(B(0.36, 0.36, 0.36), 'wood', -0.5, ride + low + 0.6, cabZ + 0.2);
  add(B(0.4, 0.1, 0.5), 'dark', -0.5, ride + low + 0.8, cabZ + 0.14);
  // The tank.
  const r = 0.95, tankL = L - cabL - 0.3, z = L / 2 - tankL / 2 - 0.05, y = ride + 0.35 + r;
  add(new THREE.CylinderGeometry(r, r, tankL, 20).rotateX(Math.PI / 2), 'white', 0, y, z);
  for (const e of [-1, 0, 1]) add(new THREE.CylinderGeometry(r + 0.03, r + 0.03, 0.12, 20).rotateX(Math.PI / 2), 'paint', 0, y, z + e * (tankL / 2 - 0.08));
  add(B(0.5, 0.06, tankL - 0.4), 'dark', 0, y + r + 0.01, z);
  for (const e of [-1, 1]) add(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), 'chrome', 0, y + r + 0.08, z + e * tankL / 4);
  for (const x of [-1, 1]) {
    add(B(0.25, 0.4, tankL * 0.4), 'dark', x * (W / 2 - 0.2), ride + 0.2, z - 0.4); // the hose lockers
    add(new THREE.PlaneGeometry(2.0, 0.5), 'label', x * (r + 0.02), y, z - tankL / 4 + 0.05, x * Math.PI / 2);
  }
}

// A fire truck: a tall red cab at the front (big windows), the body behind it with lockers
// down the sides and a white stripe, a ladder along the top, and the water cannon on its turret
// (the water comes out at firehose.js's NOZZLE).
function fireTruckBody(add, B, { length: L, width: W, ride, bodyH }) {
  const cabL = 1.9, cabZ = -L / 2 + cabL / 2, bodyL = L - cabL - 0.1, bodyZ = L / 2 - bodyL / 2;
  add(B(W * 0.8, 0.35, L - 0.2), 'dark', 0, ride + 0.18, 0); // the chassis
  add(B(W, bodyH, cabL), 'paint', 0, ride + bodyH / 2 + 0.1, cabZ);
  add(B(W * 0.94, 0.75, 0.05), 'glass', 0, ride + bodyH - 0.35, -L / 2 - 0.01); // the windshield
  for (const x of [-1, 1]) add(B(0.05, 0.6, cabL * 0.75), 'glass', x * (W / 2 + 0.005), ride + bodyH - 0.4, cabZ);
  add(B(W, bodyH - 0.15, bodyL), 'paint', 0, ride + (bodyH - 0.15) / 2 + 0.1, bodyZ);
  add(B(W + 0.02, 0.14, L - 0.1), 'white', 0, ride + 0.55, 0); // the stripe
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) add(B(0.03, 0.75, bodyL / 3 - 0.2), 'chrome', x * (W / 2 + 0.01), ride + 1.15, bodyZ - bodyL / 3 + (i * bodyL) / 3);
  add(B(W * 0.5, 0.3, 0.03), 'chrome', 0, ride + 0.7, -L / 2 - 0.02); // the grille
  // The ladder, along the top.
  const ly = ride + bodyH + 0.12;
  for (const x of [-0.45, 0.45]) add(B(0.07, 0.07, bodyL - 0.4), 'chrome', x, ly, bodyZ + 0.2);
  for (let z = bodyZ - bodyL / 2 + 0.6; z < L / 2 - 0.1; z += 0.45) add(B(0.85, 0.05, 0.05), 'chrome', 0, ly, z);
  for (const z of [bodyZ - bodyL / 2 + 0.6, L / 2 - 0.4]) add(B(1.0, 0.12, 0.12), 'dark', 0, ly - 0.08, z);
  // The water cannon (turret and nozzle, pointing forward over the cab).
  add(B(0.36, 0.3, 0.36), 'chrome', 0, ride + bodyH + 0.2, -L / 2 + cabL + 0.45);
  add(B(0.14, 0.14, 0.9), 'chrome', 0, ride + bodyH + 0.42, -L / 2 + cabL + 0.05);
}

// A school bus: a long yellow box with black stripes, a row of windows down each side, a big
// windshield, a black bumper, and the red STOP sign on the driver's side (it swings out: G).
function busBody(add, B, { length: L, width: W, ride, bodyH }, g) {
  add(B(W * 0.8, 0.3, L - 0.3), 'dark', 0, ride + 0.15, 0); // the chassis
  add(B(W, bodyH, L - 0.9), 'paint', 0, ride + bodyH / 2 + 0.1, 0.45);
  add(B(W * 0.94, bodyH * 0.45, 0.9), 'paint', 0, ride + bodyH * 0.225 + 0.1, -L / 2 + 0.45); // (the hood)
  add(B(W * 0.92, 0.75, 0.05), 'glass', 0, ride + bodyH - 0.45, -L / 2 + 0.88); // the windshield
  for (const x of [-1, 1]) {
    for (let i = 0; i < 7; i++) add(B(0.03, 0.6, 0.85), 'glass', x * (W / 2 + 0.005), ride + bodyH - 0.45, -L / 2 + 1.5 + i * 1.0);
    for (const y of [0.55, 0.9]) add(B(0.02, 0.06, L - 0.95), 'dark', x * (W / 2 + 0.01), ride + y, 0.45); // (the black stripes)
  }
  add(B(W * 0.5, 0.3, 0.03), 'dark', 0, ride + 0.6, -L / 2 - 0.02); // the grille
  // The STOP sign, on an arm on the driver's side (folded flat against the bus; G swings it out).
  const arm = new THREE.Group();
  arm.position.set(-W / 2 - 0.03, ride + 1.2, -L / 2 + 1.3);
  const sign = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 8).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.5 }));
  sign.position.set(0, 0, 0.35);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.16), new THREE.MeshBasicMaterial({ map: textTexture('STOP', '#d32f2f', '#ffffff') }));
  label.position.set(-0.02, 0, 0.35);
  label.rotation.y = -Math.PI / 2;
  arm.add(sign, label);
  g.add(arm);
  return arm;
}

// A city bus (since v1.62): flat at the front with a great big windshield, windows all along, two
// doors on the right, a white stripe, and CITY BUS in lights over the windshield.
function cityBusBody(add, B, { length: L, width: W, ride, bodyH }) {
  const top = ride + bodyH + 0.1, winY = ride + bodyH - 0.62;
  add(B(W * 0.8, 0.3, L - 0.3), 'dark', 0, ride + 0.15, 0); // the chassis
  add(B(W, bodyH, L), 'paint', 0, ride + bodyH / 2 + 0.1, 0);
  add(B(W * 0.8, 0.16, L * 0.5), 'white', 0, top + 0.08, 0.6); // (on the roof)
  add(B(W * 0.92, 1.0, 0.04), 'glass', 0, winY - 0.08, -L / 2 - 0.01); // the windshield
  add(B(W * 0.7, 0.6, 0.04), 'glass', 0, winY, L / 2 + 0.01);
  add(new THREE.PlaneGeometry(W * 0.8, 0.3), 'label', 0, top - 0.17, -L / 2 - 0.02, Math.PI);
  for (const x of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = -L / 2 + 1.75 + i * 1.2;
      if (x < 0 || (i !== 0 && i !== 3)) add(B(0.03, 0.72, 1.08), 'glass', x * (W / 2 + 0.005), winY, z);
      else add(B(0.04, bodyH - 0.35, 1.02), 'dark', x * (W / 2 + 0.005), ride + bodyH / 2 + 0.05, z); // (the doors)
    }
    add(B(0.02, 0.2, L - 0.05), 'white', x * (W / 2 + 0.004), ride + 0.85, 0);
    add(new THREE.PlaneGeometry(1.7, 0.26), 'label', x * (W / 2 + 0.02), top - 0.17, -0.4, x * Math.PI / 2);
  }
}

// An ambulance: a cab up front (windows all round), a tall box behind it, red stripes along the
// sides, red crosses on the sides and back, and back doors.
function ambulanceBody(add, B, { length: L, width: W, ride, bodyH }) {
  const cabL = 1.5, cabZ = -L / 2 + cabL / 2, boxL = L - cabL, boxZ = L / 2 - boxL / 2;
  add(B(W * 0.8, 0.3, L - 0.2), 'dark', 0, ride + 0.15, 0); // the chassis
  add(B(W * 0.96, bodyH * 0.72, cabL), 'paint', 0, ride + (bodyH * 0.72) / 2 + 0.1, cabZ);
  add(B(W * 0.9, 0.55, 0.05), 'glass', 0, ride + bodyH * 0.72 - 0.25, -L / 2 - 0.01); // the windshield
  for (const x of [-1, 1]) add(B(0.05, 0.5, cabL * 0.7), 'glass', x * (W * 0.48 + 0.005), ride + bodyH * 0.72 - 0.3, cabZ);
  add(B(W, bodyH, boxL), 'paint', 0, ride + bodyH / 2 + 0.1, boxZ);
  for (const x of [-1, 1]) add(B(0.02, 0.18, L - 0.2), 'red', x * (W / 2 + 0.005), ride + 0.55, 0); // (the stripes)
  // Red crosses: on each side and on the back.
  for (const x of [-1, 1]) {
    add(B(0.02, 0.6, 0.18), 'red', x * (W / 2 + 0.01), ride + 1.55, boxZ + 0.9);
    add(B(0.02, 0.18, 0.6), 'red', x * (W / 2 + 0.01), ride + 1.55, boxZ + 0.9);
  }
  add(B(0.18, 0.6, 0.02), 'red', 0, ride + 1.35, L / 2 + 0.01);
  add(B(0.6, 0.18, 0.02), 'red', 0, ride + 1.35, L / 2 + 0.01);
  add(B(0.03, bodyH - 0.3, 0.02), 'dark', 0, ride + bodyH / 2 + 0.1, L / 2 + 0.012); // (between the back doors)
  add(B(W * 0.5, 0.3, 0.03), 'chrome', 0, ride + 0.55, -L / 2 - 0.02); // the grille
}

// A tractor: a long narrow hood out front (with a grille and a chimney), the seat behind it under a
// sunshade roof on four posts, fenders over the big back wheels, and a tow bar.
const TRACTOR_WHEELS = { rear: 0.85, rearZ: 0.85, frontZ: -1.15 };
function tractorBody(add, B, { length: L, width: W, ride, bodyH, cabinH }) {
  const hoodL = L * 0.55, hoodZ = -L / 2 + hoodL / 2;
  add(B(W * 0.4, 0.3, L - 0.3), 'dark', 0, ride + 0.05, 0); // the chassis
  add(B(W * 0.5, bodyH, hoodL), 'paint', 0, ride + bodyH / 2 + 0.1, hoodZ);
  add(B(W * 0.44, bodyH * 0.7, 0.04), 'dark', 0, ride + bodyH / 2 + 0.1, -L / 2 - 0.01); // the grille
  for (let i = 0; i < 4; i++) add(B(0.03, bodyH - 0.12, 0.3), 'dark', W * 0.25 + 0.01, ride + bodyH / 2 + 0.1, hoodZ - 0.6 + i * 0.4); // (vents)
  for (let i = 0; i < 4; i++) add(B(0.03, bodyH - 0.12, 0.3), 'dark', -W * 0.25 - 0.01, ride + bodyH / 2 + 0.1, hoodZ - 0.6 + i * 0.4);
  add(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 8), 'chrome', W * 0.12, ride + bodyH + 0.55, hoodZ - 0.3); // the chimney
  add(B(W * 0.7, bodyH * 0.8, L * 0.45), 'paint', 0, ride + bodyH * 0.4 + 0.1, L / 2 - L * 0.225); // under the seat
  for (const x of [-1, 1]) {
    add(B(0.55, 0.08, 1.9), 'paint', x * (W / 2 + 0.05), TRACTOR_WHEELS.rear * 2 + 0.06, TRACTOR_WHEELS.rearZ); // fenders
    add(B(0.08, 0.5, 0.08), 'dark', x * (W / 2 - 0.25), TRACTOR_WHEELS.rear * 2 - 0.2, TRACTOR_WHEELS.rearZ);
  }
  // The seat, the steering wheel.
  const seatY = ride + bodyH + 0.05;
  add(B(0.6, 0.14, 0.5), 'dark', 0, seatY, 0.5);
  add(B(0.6, 0.5, 0.1), 'dark', 0, seatY + 0.3, 0.78);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6).rotateX(0.6), 'dark', 0, seatY + 0.3, 0.0);
  add(new THREE.TorusGeometry(0.2, 0.03, 6, 16).rotateX(Math.PI / 2 - 0.6), 'dark', 0, seatY + 0.58, -0.12);
  // The sunshade roof, on four posts.
  const roofY = ride + bodyH + cabinH + 0.2;
  for (const x of [-1, 1]) for (const z of [0.0, 1.15]) add(B(0.06, roofY - seatY, 0.06), 'dark', x * 0.62, (roofY + seatY) / 2, z);
  add(B(1.45, 0.08, 1.5), 'white', 0, roofY, 0.58);
  add(B(0.6, 0.08, 0.12), 'dark', 0, ride + 0.05, L / 2 + 0.05); // the tow bar
}

// Boxes with the same material are merged into one mesh, so each vehicle only costs a few draw calls.
// The Tunnel Borer: caterpillar tracks, a big painted nose with a round cutter on the front that
// spins as it digs (its own group, so it can turn), and an open seat under a roof at the back.
function buildBorerModel(color) {
  const s = CAR_SPECS.borer, { length: L, width: W } = s;
  const g = new THREE.Group();
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.1, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.8 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xaeb4bc, metalness: 0.85, roughness: 0.35 }),
    head: new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.3 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x8a0a0a, emissive: 0xff0000, emissiveIntensity: 0.3 }),
    brake: new THREE.MeshStandardMaterial({ color: 0x5a0808, emissive: 0xff0000, emissiveIntensity: 0.04 }),
    reverse: new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0xffffff, emissiveIntensity: 0.05 }),
    amber: new THREE.MeshStandardMaterial({ color: 0x804000, emissive: 0xff9800, emissiveIntensity: 1.2 }),
  };
  const parts = {};
  const add = (geo, mat, x, y, z) => (parts[mat] ??= []).push(geo.translate(x, y, z));
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  // Tracks, with steel wheels along their sides.
  const tw = 0.34, tz0 = -L / 2 + 0.25, tz1 = L / 2 - 0.05, tl = tz1 - tz0, tc = (tz0 + tz1) / 2;
  for (const x of [-1, 1]) {
    add(B(tw, 0.6, tl), 'dark', x * (W / 2 - tw / 2), 0.3, tc);
    for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 12).rotateZ(Math.PI / 2), 'steel', x * (W / 2 + 0.01), 0.3, tz0 + 0.35 + i * (tl - 0.7) / 3);
  }
  // The deck, and the big nose behind the cutter (with headlights on top).
  add(B(W, 0.25, L - 0.35), 'paint', 0, 0.725, (-L / 2 + 0.35 + L / 2) / 2);
  add(B(W, 0.75, 1.05), 'paint', 0, 1.225, -L / 2 + 0.875);
  add(B(W * 0.7, 0.08, 0.08), 'dark', 0, 1.0, -0.33);
  for (const x of [-1, 1]) add(B(0.22, 0.14, 0.12), 'head', x * 0.55, 1.67, -L / 2 + 0.45);
  // The seat, the roof over it on four posts, and a flashing amber light on top.
  add(B(0.6, 0.3, 0.5), 'dark', 0, 1.0, 0.8);
  add(B(0.6, 0.5, 0.12), 'dark', 0, 1.4, 1.1);
  for (const x of [-1, 1]) for (const z of [-0.25, L / 2 - 0.12]) add(B(0.08, 1.02, 0.08), 'paint', x * (W / 2 - 0.06), 1.36, z);
  add(B(W, 0.06, L / 2 + 0.15), 'paint', 0, 1.88, (L / 2 - 0.25) / 2 + 0.1);
  add(B(0.18, 0.12, 0.18), 'amber', 0, 1.97, 0.8);
  // Lights at the back.
  for (const x of [-1, 1]) {
    add(B(0.26, 0.14, 0.04), 'tail', x * (W / 2 - 0.3), 0.72, L / 2 + 0.01);
    add(B(0.12, 0.08, 0.04), 'reverse', x * (W / 2 - 0.55), 0.72, L / 2 + 0.01);
  }
  add(B(0.3, 0.06, 0.04), 'brake', 0, 1.82, L / 2 - 0.1);
  const meshes = mergeParts(g, parts, mats);
  // The cutter: a steel disc with teeth round the edge and a point in the middle.
  const cut = {};
  const r = s.height / 2 - 0.03;
  (cut.steel ??= []).push(new THREE.CylinderGeometry(r, r, 0.22, 24).rotateX(Math.PI / 2));
  (cut.steel).push(new THREE.ConeGeometry(0.2, 0.4, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.3));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    (cut.dark ??= []).push(new THREE.BoxGeometry(0.12, 0.16, 0.14).rotateZ(a).translate(Math.cos(a) * (r - 0.1), Math.sin(a) * (r - 0.1), -0.15));
    if (i % 3 === 0) cut.dark.push(new THREE.BoxGeometry(r * 0.9, 0.08, 0.06).translate(r * 0.45, 0, -0.12).rotateZ(a));
  }
  const cutter = new THREE.Group();
  cutter.position.set(0, s.height / 2, -L / 2 + 0.1);
  mergeParts(cutter, cut, mats);
  g.add(cutter);
  return {
    group: g, wheels: [], steerers: [], paint: mats.paint, paintMesh: meshes.paint, baseColor: new THREE.Color(color),
    headMat: mats.head, tailMat: mats.tail, brakeMat: mats.brake, reverseMat: mats.reverse, siren: null, cutter, beacon: mats.amber,
  };
}

function mergeParts(group, parts, mats) {
  const meshes = {};
  for (const [mat, geos] of Object.entries(parts)) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mats[mat]);
    mesh.castShadow = ['paint', 'dark', 'gear', 'glass', 'chrome', 'cream', 'white'].includes(mat);
    mesh.receiveShadow = true;
    group.add(mesh);
    meshes[mat] = mesh;
    for (const geo of geos) geo.dispose();
  }
  return meshes;
}

function buildHeliModel(color) {
  const s = VEHICLES.heli;
  const g = new THREE.Group();
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.5, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.06 }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xf2f2f2, metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x24272d, roughness: 0.6 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x223344, metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.5 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xaa1111, emissive: 0xff2020, emissiveIntensity: 0.6 }),
  };
  const parts = {};
  const add = (geo, mat, x, y, z) => (parts[mat] ??= []).push(geo.translate(x, y, z));
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(B(1.8, 1.3, 2.4), 'paint', 0, 1.25, 0.2);
  add(B(1.82, 0.35, 2.42), 'white', 0, 0.75, 0.2);
  add(B(1.6, 1.0, 1.0), 'glass', 0, 1.3, -1.45);
  add(B(1.4, 0.3, 0.9), 'paint', 0, 0.75, -1.35);
  for (const x of [-1, 1]) add(B(0.05, 0.7, 1.2), 'glass', x * 0.91, 1.4, -0.1);
  add(B(0.36, 0.36, s.tail), 'paint', 0, 1.55, 1.4 + s.tail / 2);
  add(B(0.08, 0.9, 0.55), 'paint', 0, 2.0, 1.4 + s.tail - 0.1);
  add(B(1.1, 0.06, 0.4), 'white', 0, 1.6, 1.4 + s.tail - 0.5);
  add(B(0.1, 0.1, 0.1), 'tail', 0, 2.48, 1.4 + s.tail - 0.1);
  add(new THREE.CylinderGeometry(0.1, 0.14, 0.45, 8), 'dark', 0, 2.1, 0.1);
  for (const x of [-1, 1]) {
    add(B(0.09, 0.09, 3.0), 'dark', x * 0.85, 0.05, 0.1);
    for (const z of [-0.8, 0.9]) add(B(0.07, 0.6, 0.07), 'dark', x * 0.8, 0.35, z);
  }
  const meshes = mergeParts(g, parts, mats);

  // Main rotor (4 blades) and tail rotor spin separately.
  const rotor = new THREE.Group();
  rotor.position.set(0, s.height - 0.05, 0.1);
  const bladeGeo = new THREE.BoxGeometry(s.rotor * 2, 0.04, 0.22);
  for (const a of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(bladeGeo, mats.dark);
    blade.rotation.y = a;
    blade.castShadow = true;
    rotor.add(blade);
  }
  const blur = new THREE.Mesh(new THREE.CircleGeometry(s.rotor, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0, depthWrite: false }));
  rotor.add(blur);
  g.add(rotor);
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.12, 2.0, 1.4 + s.tail - 0.1);
  tailRotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.1), mats.dark));
  g.add(tailRotor);
  return {
    group: g, wheels: [], steerers: [], rotor, tailRotor, blur, paint: mats.paint, paintMesh: meshes.paint,
    baseColor: new THREE.Color(color), headMat: mats.tail, tailMat: mats.tail, siren: null,
  };
}

// The Chinook: a long hollow body (you can see everyone on the benches through its windows, and in
// at the open ramp at the back), a glass nose, fat fuel tanks along its sides, four wheels, and a
// tall pylon at each end with a big three-bladed rotor on top.
function buildChinookModel(color) {
  const s = VEHICLES.chinook, g = new THREE.Group();
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.1, roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x24272d, roughness: 0.6 }),
    seat: new THREE.MeshStandardMaterial({ color: 0xb5473a, roughness: 0.8 }),
    floor: new THREE.MeshStandardMaterial({ color: 0x7d8590, roughness: 0.8 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x223344, metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.45 }),
    head: new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.4 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xaa1111, emissive: 0xff2020, emissiveIntensity: 0.6 }),
  };
  const parts = {};
  const add = (geo, mat, x, y, z) => (parts[mat] ??= []).push(geo.translate(x, y, z));
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(B(4.1, 0.2, 10.1), 'floor', 0, HOLD.y - 0.1, -0.75); // the floor
  add(B(4.4, 0.25, 9.6), 'paint', 0, 3.3, -0.3); // the roof
  add(B(3.4, 0.25, 1.1), 'paint', 0, 3.3, 5.0);
  for (const x of [-1, 1]) {
    // The sides: solid below and above, a row of windows between.
    add(B(0.12, 1.05, 8.8), 'paint', x * 2.08, 1.1, 0.1);
    add(B(0.12, 0.95, 8.8), 'paint', x * 2.08, 2.72, 0.1);
    for (let i = 0; i <= 6; i++) add(B(0.12, 0.65, 0.5), 'paint', x * 2.08, 1.94, -4.05 + i * 1.383);
    add(B(0.05, 0.65, 8.6), 'glass', x * 2.08, 1.94, 0.1);
    add(new THREE.CapsuleGeometry(0.36, 5.2, 4, 10).rotateX(Math.PI / 2), 'paint', x * 2.2, 0.82, 0.3); // the fuel tanks
    // The benches (the left one's shorter: the gas cans' rack is in that corner).
    const z0 = x > 0 ? -3.5 : -2.65, len = 4.1 - z0;
    add(B(0.48, 0.08, len), 'seat', x * 1.76, 0.98, (z0 + 4.1) / 2);
    add(B(0.06, 0.5, len), 'seat', x * 1.98, 1.3, (z0 + 4.1) / 2);
    add(B(0.56, 0.12, 0.6), 'seat', x * 0.75, 1.08, -4.65); // the pilots' seats
    add(B(0.56, 0.8, 0.12), 'seat', x * 0.75, 1.5, -4.32);
    // The nose's sides, and its window frames.
    add(B(0.12, 0.95, 1.6), 'paint', x * 1.98, 1.05, -5.1);
    add(B(0.1, 1.7, 0.1), 'dark', x * 1.93, 2.3, -5.6);
    add(B(0.07, 1.7, 0.07), 'dark', x * 0.65, 2.3, -5.88);
    // The back: a post either side of the way in, and a strut down to the ramp.
    add(B(0.45, 2.6, 0.2), 'paint', x * 1.92, 1.95, 4.45);
    add(B(0.05, 2.5, 0.05).rotateX(0.35), 'dark', x * 1.72, 1.9, 5.0);
    // An engine either side of the back pylon.
    add(new THREE.CylinderGeometry(0.38, 0.38, 2, 12).rotateX(Math.PI / 2), 'paint', x * 1.05, 3.8, 3.9);
    add(new THREE.CylinderGeometry(0.28, 0.28, 2.06, 12).rotateX(Math.PI / 2), 'dark', x * 1.05, 3.8, 3.9);
    for (const z of [-3.3, 3.2]) {
      add(new THREE.CylinderGeometry(0.34, 0.34, 0.28, 12).rotateZ(Math.PI / 2), 'dark', x * 2.2, 0.34, z);
    }
    add(B(0.24, 0.16, 0.06), 'head', x * 0.8, 0.85, -5.96);
    add(B(0.1, 0.04, 6.5), 'head', x * 0.7, 3.15, 0); // (strip lights along the ceiling)
  }
  // The nose: painted below, the dashboard, glass above.
  add(B(4.05, 0.95, 0.12), 'paint', 0, 1.05, -5.9);
  add(B(3.7, 0.3, 0.5), 'dark', 0, 1.42, -5.6);
  add(B(3.9, 1.65, 1.7), 'glass', 0, 2.34, -5.08);
  add(B(4.0, 0.1, 0.9), 'paint', 0, 3.2, -5.5);
  add(B(0.3, 0.4, 0.1), 'head', 1.3, 1.95, -4.02); // (the intercom: see rvhome.js)
  // The ramp at the back, down to the ground.
  add(B(3.4, 0.08, 1.72).rotateX(0.36), 'dark', 0, 0.33, 5.2);
  // The rack for the gas cans.
  for (const y of [0.95, 1.5]) add(B(0.6, 0.05, 0.86), 'dark', -1.7, y, -3.1);
  for (const z of [-3.52, -2.68]) add(B(0.05, 1.3, 0.05), 'dark', -1.42, 1.3, z);
  // The pylons: a low one in front, a tall one at the back.
  add(B(1.6, 0.65, 2.0), 'paint', 0, 3.65, -4.4);
  add(B(1.05, 1.5, 2.2), 'paint', 0, 4.05, 4.2);
  add(B(0.14, 0.14, 0.14), 'tail', 0, 4.5, 5.36);
  for (const [z, y] of s.rotors) add(new THREE.CylinderGeometry(0.16, 0.22, 0.5, 8), 'dark', 0, y - 0.2, z);
  const meshes = mergeParts(g, parts, mats);
  // The cans on the rack: one mesh, showing as many of them as there are (setDrawRange: showCans).
  const cans = new THREE.Mesh(mergeGeometries(Array.from({ length: s.cans }, (_, i) => B(0.2, 0.4, 0.22).translate(i % 2 ? -1.56 : -1.84, i < 6 ? 1.18 : 1.73, -3.38 + (Math.floor(i / 2) % 3) * 0.28))), new THREE.MeshStandardMaterial({ color: 0xd32f2f, roughness: 0.5 }));
  g.add(cans);
  // The rotors: three blades each, one mesh, turning opposite ways.
  const blurMat = new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0, depthWrite: false });
  const [rotor, tailRotor] = s.rotors.map(([z, y]) => {
    const r = new THREE.Group();
    r.position.set(0, y, z);
    const blades = new THREE.Mesh(mergeGeometries([0, 1, 2].map(i => B(s.rotor, 0.05, 0.26).translate(s.rotor / 2, 0, 0).rotateY((i * Math.PI * 2) / 3))), mats.dark);
    blades.castShadow = true;
    r.add(blades, new THREE.Mesh(new THREE.CircleGeometry(s.rotor, 32).rotateX(-Math.PI / 2), blurMat));
    g.add(r);
    return r;
  });
  return {
    group: g, wheels: [], steerers: [], rotor, tailRotor, tandem: true, cans, blur: rotor.children[1], paint: mats.paint, paintMesh: meshes.paint,
    baseColor: new THREE.Color(color), headMat: mats.head, tailMat: mats.tail, siren: null,
  };
}

// A bumper car: a round shiny tub with a fat black rubber bumper all round, a seat and a steering
// wheel, and a pole up the back with a spark on top (it touches the ceiling at real fairs!).
function buildBumperModel(color) {
  const s = VEHICLES.bumper, g = new THREE.Group();
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.8 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd0d4d8, metalness: 0.9, roughness: 0.2 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.7 }),
    head: new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.3 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x8a0a0a, emissive: 0xff0000, emissiveIntensity: 0.3 }),
    spark: new THREE.MeshStandardMaterial({ color: 0x80d8ff, emissive: 0x80d8ff, emissiveIntensity: 1.5 }),
  };
  const parts = {};
  const add = (geo, mat, x, y, z) => (parts[mat] ??= []).push(geo.translate(x, y, z));
  const hw = s.width / 2, hl = s.length / 2;
  add(new THREE.CylinderGeometry(1, 1, s.bodyH, 20).scale(hw - 0.08, 1, hl - 0.08), 'paint', 0, s.ride + s.bodyH / 2 + 0.05, 0);
  add(new THREE.TorusGeometry(1, 0.16, 8, 24).rotateX(Math.PI / 2).scale(hw - 0.1, 1, hl - 0.1), 'dark', 0, s.ride + 0.12, 0);
  add(new THREE.BoxGeometry(0.8, 0.12, 0.6), 'seat', 0, s.ride + s.bodyH + 0.06, 0.25);
  add(new THREE.BoxGeometry(0.8, 0.5, 0.12), 'seat', 0, s.ride + s.bodyH + 0.3, 0.58);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 6).rotateX(-0.6), 'dark', 0, s.ride + s.bodyH + 0.18, -0.35);
  add(new THREE.TorusGeometry(0.16, 0.025, 6, 14).rotateX(-0.9), 'dark', 0, s.ride + s.bodyH + 0.35, -0.45);
  add(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 6), 'chrome', 0, s.ride + s.bodyH + 0.8, 0.75);
  add(new THREE.SphereGeometry(0.07, 8, 6), 'spark', 0, s.ride + s.bodyH + 1.62, 0.75);
  add(new THREE.BoxGeometry(0.3, 0.08, 0.04), 'head', 0, s.ride + s.bodyH * 0.6, -hl + 0.06);
  add(new THREE.BoxGeometry(0.3, 0.08, 0.04), 'tail', 0, s.ride + s.bodyH * 0.6, hl - 0.06);
  const meshes = mergeParts(g, parts, mats);
  return {
    group: g, wheels: [], steerers: [], paint: mats.paint, paintMesh: meshes.paint, baseColor: new THREE.Color(color),
    headMat: mats.head, tailMat: mats.tail, brakeMat: mats.tail, reverseMat: mats.head, siren: null,
  };
}

// A go-kart: a low flat tray of a chassis, a pointy nose with a number board, side pods, a bucket
// seat, a steering wheel, a roll hoop behind the seat, an engine on the side, and four fat
// little wheels (the front ones steer).
function buildKartModel(color) {
  const s = VEHICLES.kart, g = new THREE.Group();
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.8 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd0d4d8, metalness: 0.9, roughness: 0.2 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.7 }),
    white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    head: new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.3 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x8a0a0a, emissive: 0xff0000, emissiveIntensity: 0.3 }),
  };
  const parts = {};
  const add = (geo, mat, x, y, z) => (parts[mat] ??= []).push(geo.translate(x, y, z));
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const hl = s.length / 2, base = s.ride + 0.1;
  add(B(0.9, 0.05, s.length - 0.2), 'chrome', 0, base, 0); // the chassis tray
  add(B(0.7, 0.16, 0.6), 'paint', 0, base + 0.1, -hl + 0.4); // the nose
  add(B(0.5, 0.2, 0.04), 'white', 0, base + 0.16, -hl + 0.09); // (the number board)
  add(B(1.2, 0.1, 0.18), 'dark', 0, base + 0.02, -hl + 0.02); // the front bumper
  for (const x of [-1, 1]) add(B(0.22, 0.18, 0.75), 'paint', x * 0.52, base + 0.1, 0.05); // side pods
  add(B(1.25, 0.14, 0.14), 'dark', 0, base + 0.05, hl - 0.05); // the rear bumper
  add(B(0.5, 0.08, 0.5), 'seat', 0, base + 0.1, 0.25); // the seat
  add(B(0.5, 0.45, 0.08), 'seat', 0, base + 0.32, 0.5);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 6).rotateX(-0.9), 'dark', 0, base + 0.2, -0.3); // the steering column
  add(new THREE.TorusGeometry(0.13, 0.02, 6, 14).rotateX(-0.6), 'dark', 0, base + 0.34, -0.17);
  add(new THREE.TorusGeometry(0.33, 0.03, 6, 16, Math.PI), 'chrome', 0, base + 0.42, 0.6); // the roll hoop
  add(B(0.28, 0.28, 0.32), 'dark', 0.4, base + 0.2, 0.6); // the engine
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.35, 6).rotateX(Math.PI / 2), 'chrome', 0.4, base + 0.25, 0.92); // (the exhaust)
  add(B(0.12, 0.05, 0.03), 'head', 0, base + 0.14, -hl + 0.1 - 0.03);
  for (const x of [-1, 1]) add(B(0.12, 0.06, 0.03), 'tail', x * 0.4, base + 0.1, hl + 0.03);
  const meshes = mergeParts(g, parts, mats);
  // Wheels: wide and squat, the front pair steers.
  const wheelGeo = new THREE.CylinderGeometry(s.wheelR, s.wheelR, 0.2, 14).rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(s.wheelR * 0.5, s.wheelR * 0.5, 0.21, 6).rotateZ(Math.PI / 2);
  const wheels = [], steerers = [];
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x * (s.width / 2 - 0.08), s.wheelR, z * (hl - 0.32));
      const wheel = new THREE.Mesh(z > 0 ? wheelGeo.clone().scale(1.3, 1, 1) : wheelGeo, mats.dark);
      wheel.castShadow = true;
      wheel.add(new THREE.Mesh(hubGeo, mats.chrome));
      pivot.add(wheel);
      g.add(pivot);
      wheels.push(wheel);
      if (z < 0) steerers.push(pivot);
    }
  return {
    group: g, wheels, steerers, paint: mats.paint, paintMesh: meshes.paint, baseColor: new THREE.Color(color),
    headMat: mats.head, tailMat: mats.tail, brakeMat: mats.tail, reverseMat: mats.head, siren: null,
  };
}

// A skateboard: a deck with its tail and nose kicked up, two trucks and four little wheels.
function buildSkateModel(color) {
  const g = new THREE.Group();
  const mats = {
    paint: new THREE.MeshStandardMaterial({ color, roughness: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xc0c4c8, metalness: 0.8, roughness: 0.3 }),
    wheel: new THREE.MeshStandardMaterial({ color: 0xfff176, roughness: 0.6 }),
    head: new THREE.MeshStandardMaterial({ color: 0xffffff }), tail: new THREE.MeshStandardMaterial({ color: 0xffffff }),
  };
  const parts = {};
  const add = (geo, mat, x, y, z) => (parts[mat] ??= []).push(geo.translate(x, y, z));
  add(new THREE.BoxGeometry(0.34, 0.03, 0.7), 'paint', 0, 0.14, 0);
  add(new THREE.BoxGeometry(0.34, 0.035, 0.7), 'dark', 0, 0.165, 0); // (grip tape on top)
  for (const z of [-1, 1]) {
    add(new THREE.BoxGeometry(0.32, 0.03, 0.16).rotateX(z * 0.45), 'paint', 0, 0.165, z * 0.42); // (the kicked-up nose and tail)
    add(new THREE.BoxGeometry(0.22, 0.04, 0.05), 'chrome', 0, 0.1, z * 0.28); // (the trucks)
  }
  const meshes = mergeParts(g, parts, mats);
  const wheels = [];
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10).rotateZ(Math.PI / 2), mats.wheel);
      w.position.set(x * 0.13, 0.05, z * 0.28);
      g.add(w);
      wheels.push(w);
    }
  return { group: g, wheels, steerers: [], paint: mats.paint, paintMesh: meshes.paint, baseColor: new THREE.Color(color), headMat: mats.head, tailMat: mats.tail, brakeMat: mats.tail, reverseMat: mats.head, siren: null };
}

// A BMX bike: a little painted frame, two knobbly wheels with spokes, high handlebars, a seat
// and pedals. The front wheel and the bars turn as you steer.
function buildBmxModel(color) {
  const g = new THREE.Group();
  const mats = {
    paint: new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.35 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.8 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd0d4d8, metalness: 0.9, roughness: 0.2 }),
    head: new THREE.MeshStandardMaterial({ color: 0xffffff }), tail: new THREE.MeshStandardMaterial({ color: 0xff3333 }),
  };
  const parts = {};
  const add = (geo, mat, x, y, z) => (parts[mat] ??= []).push(geo.translate(x, y, z));
  // A tube from a to b.
  const tube = (a, b, r, mat) => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb);
    const geo = new THREE.CylinderGeometry(r, r, len, 6);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()));
    const mid = va.add(vb).multiplyScalar(0.5);
    add(geo, mat, mid.x, mid.y, mid.z);
  };
  const R = 0.3, rear = [0, R, 0.55], front = [0, R, -0.6], crank = [0, 0.3, 0.05], seat = [0, 0.75, 0.3], head = [0, 0.8, -0.45];
  tube(rear, crank, 0.03, 'paint');
  tube(rear, seat, 0.03, 'paint');
  tube(crank, seat, 0.035, 'paint');
  tube(crank, head, 0.035, 'paint');
  tube(seat, head, 0.035, 'paint');
  tube(head, front, 0.03, 'chrome'); // (the forks)
  tube(head, [0, 1.05, -0.4], 0.025, 'chrome');
  tube([-0.3, 1.05, -0.4], [0.3, 1.05, -0.4], 0.02, 'chrome'); // (the handlebars)
  for (const x of [-0.3, 0.3]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8).rotateZ(Math.PI / 2), 'dark', x, 1.05, -0.4);
  add(new THREE.BoxGeometry(0.14, 0.05, 0.26), 'dark', 0, 0.79, 0.32); // (the seat)
  for (const x of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.03, 0.06), 'dark', x * 0.16, 0.3, 0.05 + x * 0.12); // (pedals)
  add(new THREE.BoxGeometry(0.06, 0.04, 0.02), 'tail', 0, 0.62, 0.6);
  const meshes = mergeParts(g, parts, mats);
  // The wheels (spokes and all).
  const wheels = [], steerers = [];
  for (const z of [rear[2], front[2]]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, R, z);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(R - 0.04, 0.045, 8, 20).rotateY(Math.PI / 2), mats.dark);
    for (let k = 0; k < 6; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.01, (R - 0.05) * 2, 0.01), mats.chrome);
      spoke.rotation.x = (k / 6) * Math.PI;
      wheel.add(spoke);
    }
    pivot.add(wheel);
    g.add(pivot);
    wheels.push(wheel);
    if (z < 0) steerers.push(pivot);
  }
  return { group: g, wheels, steerers, paint: mats.paint, paintMesh: meshes.paint, baseColor: new THREE.Color(color), headMat: mats.head, tailMat: mats.tail, brakeMat: mats.tail, reverseMat: mats.head, siren: null };
}

// A little propeller plane: a round body with a pointed nose and a long tail, wings up on top
// (held up by struts), a tail fin and tailplane, three wheels, a big propeller on the nose, and
// red and green lights on the wingtips. Forward is -z; the wheels stand on y = 0.
function buildPlaneModel(color) {
  const g = new THREE.Group();
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.15, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xe8e8e8, metalness: 0.1, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.25 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x24272d, roughness: 0.6 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x223344, metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.55 }),
    red: new THREE.MeshStandardMaterial({ color: 0xaa1111, emissive: 0xff2020, emissiveIntensity: 0.8 }),
    green: new THREE.MeshStandardMaterial({ color: 0x0a6a14, emissive: 0x20ff50, emissiveIntensity: 0.8 }),
    head: new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.3 }),
  };
  const parts = {};
  const add = (geo, mat, x, y, z) => (parts[mat] ??= []).push(geo.translate(x, y, z));
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const along = (rTop, rBottom, len, seg = 12) => new THREE.CylinderGeometry(rTop, rBottom, len, seg).rotateX(Math.PI / 2); // (top end toward +z)
  // A strut from a to b.
  const strut = (a, b, r = 0.04) => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb);
    const geo = new THREE.CylinderGeometry(r, r, len, 6);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()));
    const mid = va.add(vb).multiplyScalar(0.5);
    add(geo, 'dark', mid.x, mid.y, mid.z);
  };
  add(along(0.7, 0.7, 4.0), 'paint', 0, 1.25, -0.8); // the cabin
  add(along(0.7, 0.36, 0.8), 'paint', 0, 1.25, -3.2); // the nose (round, narrowing)
  add(along(0.26, 0.7, 3.2), 'paint', 0, 1.38, 2.75); // the tail
  add(B(1.0, 0.22, 3.6), 'white', 0, 0.62, -0.8); // (a white belly)
  add(B(1.2, 0.5, 1.0), 'glass', 0, 1.82, -1.6); // the windshield
  for (const x of [-1, 1]) add(B(0.06, 0.45, 1.5), 'glass', x * 0.68, 1.5, -0.9); // side windows
  add(B(8.4, 0.12, 1.3), 'white', 0, 2.06, -0.45); // the wing
  add(B(8.42, 0.13, 0.25), 'paint', 0, 2.06, -1.0); // (a stripe along its front edge)
  add(B(3.2, 0.08, 0.8), 'white', 0, 1.48, 3.65); // the tailplane
  add(B(0.08, 1.25, 0.95), 'paint', 0, 2.05, 3.7); // the tail fin
  for (const x of [-1, 1]) {
    strut([x * 0.62, 0.9, -0.6], [x * 2.4, 2.0, -0.45]);
    // The main wheels on their legs.
    strut([x * 0.5, 0.75, -0.3], [x * 1.1, 0.3, -0.25], 0.05, 'gear');
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 14).rotateZ(Math.PI / 2), 'gear', x * 1.1, 0.3, -0.25);
  }
  strut([0, 0.7, -2.6], [0, 0.25, -2.6], 0.05, 'gear');
  add(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12).rotateZ(Math.PI / 2), 'gear', 0, 0.25, -2.6);
  add(along(0.18, 0.02, 0.4, 10), 'dark', 0, 1.25, -3.82); // the spinner
  add(B(0.12, 0.08, 0.12), 'red', -4.18, 2.06, -0.45); // (left wingtip: red)
  add(B(0.12, 0.08, 0.12), 'green', 4.18, 2.06, -0.45); // (right wingtip: green)
  add(B(0.5, 0.06, 0.06), 'head', -1.6, 2.0, -1.12); // (a landing light in the wing)
  const meshes = mergeParts(g, parts, mats);
  // The propeller: two long blades, spinning (and a blur when it's going fast).
  const prop = new THREE.Group();
  prop.position.set(0, 1.25, -3.75);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.3, 0.05), mats.dark);
  blade.castShadow = true;
  prop.add(blade);
  const blur = new THREE.Mesh(new THREE.CircleGeometry(1.15, 28), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  prop.add(blur);
  g.add(prop);
  return {
    group: g, wheels: [], steerers: [], rotor: prop, tailRotor: null, blur, paint: mats.paint, paintMesh: meshes.paint, gear: meshes.gear,
    baseColor: new THREE.Color(color), headMat: mats.head, tailMat: mats.red, siren: null, plane: true,
  };
}

// The parts every airplane model is made of (merged by material), and the bits they share.
function planeKit(color) {
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.15, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xe8e8e8, metalness: 0.1, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.25 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x24272d, roughness: 0.6 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.8, roughness: 0.3 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x223344, metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.55 }),
    red: new THREE.MeshStandardMaterial({ color: 0xaa1111, emissive: 0xff2020, emissiveIntensity: 0.8 }),
    green: new THREE.MeshStandardMaterial({ color: 0x0a6a14, emissive: 0x20ff50, emissiveIntensity: 0.8 }),
    head: new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.3 }),
  };
  mats.gear = mats.dark; // (the landing gear: its own mesh, so it can fold up: see foldGear)
  const parts = {};
  const add = (geo, mat, x, y, z) => (parts[mat] ??= []).push(geo.translate(x, y, z));
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const along = (rTop, rBottom, len, seg = 12) => new THREE.CylinderGeometry(rTop, rBottom, len, seg).rotateX(Math.PI / 2); // (top end toward +z)
  const strut = (a, b, r = 0.04, mat = 'dark') => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb);
    const geo = new THREE.CylinderGeometry(r, r, len, 6);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()));
    const mid = va.add(vb).multiplyScalar(0.5);
    add(geo, mat, mid.x, mid.y, mid.z);
  };
  const wheel = (r, x, y, z) => add(new THREE.CylinderGeometry(r, r, r * 0.65, 14).rotateZ(Math.PI / 2), 'gear', x, y, z);
  return { mats, parts, add, B, along, strut, wheel };
}

// The landing gear folding up into the plane (G, in the air) and down again: squashed up and in
// toward the belly, then hidden. car.gearUp says which way; it takes about a second.
const GEAR_TOP = 0.8; // (where the legs meet the body)
function foldGear(car, dt) {
  const gear = car.model.gear;
  if (!gear) return;
  const want = car.gearUp ? 1 : 0, was = car.gearK ?? 0;
  if (was === want && gear.userData.k === want) return;
  car.gearK = want > was ? Math.min(want, was + dt * 1.1) : Math.max(want, was - dt * 1.1);
  const k = car.gearK, e = k * k * (3 - 2 * k), sy = 1 - 0.95 * e;
  gear.userData.k = k;
  gear.visible = k < 0.97;
  gear.scale.set(1 - 0.6 * e, sy, 1);
  gear.position.y = GEAR_TOP * (1 - sy);
}

// The Sky Cub: a little slow plane for sightseeing. A short, round body with big windows, a big
// long wing on top (painted, with white tips), a tail wheel instead of a nose wheel and fat tires
// (it lands on grass), a black stripe down its side, and a propeller.
function buildCubModel(color) {
  const g = new THREE.Group(), { mats, parts, add, B, along, strut, wheel } = planeKit(color);
  add(along(0.72, 0.72, 3.0), 'paint', 0, 1.2, -1.0); // the cabin
  add(along(0.72, 0.4, 0.7), 'paint', 0, 1.2, -2.85); // the nose
  add(along(0.2, 0.72, 3.4), 'paint', 0, 1.35, 2.2); // the tail
  for (const x of [-1, 1]) add(B(0.04, 0.16, 6.0), 'dark', x * 0.69, 1.05, 0.3); // (a black stripe)
  add(B(1.25, 0.55, 0.9), 'glass', 0, 1.7, -1.9); // the windshield
  for (const x of [-1, 1]) add(B(0.06, 0.6, 2.0), 'glass', x * 0.7, 1.45, -0.9); // big side windows (to see the view)
  add(B(8.2, 0.12, 1.6), 'paint', 0, 2.1, -0.5); // the wing
  for (const x of [-1, 1]) add(B(1.0, 0.13, 1.6), 'white', x * 4.6, 2.1, -0.5); // (white tips)
  add(B(3.4, 0.08, 0.9), 'paint', 0, 1.42, 3.4); // the tailplane
  add(B(0.08, 1.3, 1.0), 'white', 0, 2.0, 3.45); // the tail fin
  for (const x of [-1, 1]) {
    strut([x * 0.62, 0.85, -0.5], [x * 2.6, 2.04, -0.5]);
    strut([x * 0.5, 0.75, -0.7], [x * 1.1, 0.42, -0.65], 0.05, 'gear');
    wheel(0.42, x * 1.1, 0.42, -0.65); // (fat tires)
  }
  strut([0, 0.85, 3.4], [0, 0.17, 3.55], 0.04, 'gear');
  wheel(0.16, 0, 0.17, 3.55); // (the tail wheel)
  add(along(0.17, 0.02, 0.4, 10), 'dark', 0, 1.2, -3.4); // the spinner
  add(B(0.12, 0.08, 0.12), 'red', -5.12, 2.1, -0.5);
  add(B(0.12, 0.08, 0.12), 'green', 5.12, 2.1, -0.5);
  add(B(0.5, 0.06, 0.06), 'head', -1.6, 2.04, -1.32);
  const meshes = mergeParts(g, parts, mats);
  const prop = new THREE.Group();
  prop.position.set(0, 1.2, -3.35);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.0, 0.05), mats.dark);
  blade.castShadow = true;
  prop.add(blade);
  const blur = new THREE.Mesh(new THREE.CircleGeometry(1.0, 28), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  prop.add(blur);
  g.add(prop);
  return {
    group: g, wheels: [], steerers: [], rotor: prop, tailRotor: null, blur, paint: mats.paint, paintMesh: meshes.paint, gear: meshes.gear,
    baseColor: new THREE.Color(color), headMat: mats.head, tailMat: mats.red, siren: null, plane: true,
  };
}

// A jet: a long sleek body with a pointed nose and a bubble canopy (two seats, one behind the
// other), swept-back wings low down, a tall swept fin, and a jet engine at the back whose
// exhaust glows orange when it's going hard.
function buildJetModel(color) {
  const g = new THREE.Group(), { mats, parts, add, B, along, strut, wheel } = planeKit(color);
  add(along(0.62, 0.62, 6.0), 'paint', 0, 1.1, 0); // the body
  add(along(0.62, 0.04, 2.0), 'paint', 0, 1.1, -4.0); // the pointed nose
  add(along(0.42, 0.62, 1.2), 'metal', 0, 1.1, 3.6); // the engine at the back
  add(B(0.9, 0.2, 5.6), 'white', 0, 0.55, 0); // (a white belly)
  add(new THREE.SphereGeometry(0.5, 14, 10).scale(1, 0.8, 2.8), 'glass', 0, 1.62, -1.7); // the canopy
  // Swept wings (low down), the tailplanes, and the fin.
  for (const x of [-1, 1]) {
    add(B(3.0, 0.12, 1.5).rotateY(x * -0.45), 'paint', x * 1.95, 0.95, 0.75);
    add(B(1.4, 0.08, 0.7).rotateY(x * -0.5), 'paint', x * 0.95, 1.15, 3.55);
    add(B(0.12, 0.06, 0.12), x < 0 ? 'red' : 'green', x * 3.3, 0.95, 1.55);
  }
  add(B(0.1, 1.3, 1.3).rotateX(0.45), 'paint', 0, 1.95, 3.35);
  // Landing gear: a nose wheel and the main wheels.
  strut([0, 0.7, -3.4], [0, 0.2, -3.4], 0.05, 'gear');
  wheel(0.2, 0, 0.2, -3.4);
  for (const x of [-1, 1]) {
    strut([x * 0.9, 0.85, 0.6], [x * 1.1, 0.26, 0.6], 0.05, 'gear');
    wheel(0.26, x * 1.1, 0.26, 0.6);
  }
  add(B(0.4, 0.06, 0.06), 'head', 0, 0.62, -3.6);
  const meshes = mergeParts(g, parts, mats);
  // (The "rotor" is the turbine inside: nothing to see. The exhaust glows instead of a blur.)
  const rotor = new THREE.Group();
  g.add(rotor);
  const blur = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20), new THREE.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  blur.position.set(0, 1.1, 4.22);
  g.add(blur);
  return {
    group: g, wheels: [], steerers: [], rotor, tailRotor: null, blur, paint: mats.paint, paintMesh: meshes.paint, gear: meshes.gear,
    baseColor: new THREE.Color(color), headMat: mats.head, tailMat: mats.red, siren: null, plane: true, jet: true,
  };
}

// The F-117A Nighthawk: flat black panels like a cut gem (that's what hides it from radar), wings
// swept right back from the nose, a V tail, gold-tinted windows, and wide flat exhausts.
function buildNighthawkModel(color) {
  const g = new THREE.Group(), { mats, parts, add, B, strut, wheel } = planeKit(color);
  Object.assign(mats.paint, { roughness: 0.75, clearcoat: 0.15, metalness: 0.2, side: THREE.DoubleSide });
  mats.gold = new THREE.MeshStandardMaterial({ color: 0x8a6a1c, metalness: 0.7, roughness: 0.2, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  // Flat triangles, both halves (x and -x), each facing away from the middle of the body.
  const facets = (mat, tris) => {
    const pos = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), mid = new THREE.Vector3(0, 1.05, 0);
    for (const t of tris)
      for (const side of [1, -1]) {
        const [p, q, r] = t.map(([x, y, z]) => [x * side, y, z]);
        a.set(...p), b.set(...q), c.set(...r);
        n.crossVectors(b.clone().sub(a), c.clone().sub(a));
        pos.push(...p, ...(n.dot(a.clone().sub(mid)) < 0 ? [...r, ...q] : [...q, ...r]));
      }
    const geo = new THREE.BufferGeometry(), count = pos.length / 3;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    geo.setIndex([...Array(count).keys()]);
    geo.computeVertexNormals();
    add(geo, mat, 0, 0, 0);
  };
  const N = [0, 1.0, -4.8], A = [0, 1.95, -1.5], C = [1.79, 0.94, -1.6], T1 = [4.2, 0.85, 2.7], T2 = [4.0, 0.85, 3.4], R = [1.0, 1.4, 0.6];
  const W = [1.5, 0.95, 2.2], Q = [0.7, 1.0, 3.6], Z = [0, 1.05, 3.7], S = [0, 1.75, 0.9], B1 = [0, 0.62, -1.6], B2 = [0, 0.62, 2.0];
  facets('paint', [
    [N, C, A], [A, C, R], [C, T1, R], [T1, T2, R], [T2, W, R], [W, Q, R], [R, Q, S], [Q, Z, S], [A, R, S], // the top
    [N, C, B1], [C, B1, B2], [C, T1, B2], [T1, T2, B2], [T2, W, B2], [W, Q, B2], [Q, Z, B2], // the bottom
  ]);
  // The V tail.
  const V = [[0.2, 1.3, 2.3], [0.3, 1.1, 3.5], [1.5, 2.6, 4.2], [1.4, 2.65, 3.6]];
  facets('paint', [[V[0], V[1], V[2]], [V[0], V[2], V[3]]]);
  // The canopy: gold windows to a point.
  const F = [0, 1.5, -3.1], K = [0, 2.2, -1.75], E = [0.58, 1.62, -2.05], H = [0, 1.92, -0.7];
  facets('gold', [[F, E, K], [E, H, K]]);
  for (const x of [-1, 1]) {
    add(B(0.55, 0.26, 0.7).rotateZ(x * -0.45), 'dark', x * 0.86, 1.5, -0.85); // the air intakes
    add(B(0.62, 0.1, 0.3), 'dark', x * 0.36, 1.1, 3.6); // the exhausts
    add(B(0.14, 0.05, 0.14), x < 0 ? 'red' : 'green', x * 4.05, 0.88, 3.0);
    strut([x * 0.25, 0.98, -4.6], [x * 0.25, 0.98, -5.2], 0.02); // (probes on the nose)
    strut([x * 0.9, 0.85, 0.6], [x * 1.1, 0.26, 0.6], 0.05, 'gear');
    wheel(0.26, x * 1.1, 0.26, 0.6);
  }
  strut([0, 0.8, -3.0], [0, 0.2, -3.0], 0.05, 'gear');
  wheel(0.2, 0, 0.2, -3.0);
  add(B(0.3, 0.06, 0.06), 'head', 0, 0.8, -3.6);
  const meshes = mergeParts(g, parts, mats);
  // (No propeller. The exhausts glow, wide and flat.)
  const rotor = new THREE.Group();
  g.add(rotor);
  const blur = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.1), new THREE.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  blur.position.set(0, 1.1, 3.77);
  g.add(blur);
  return {
    group: g, wheels: [], steerers: [], rotor, tailRotor: null, blur, paint: mats.paint, paintMesh: meshes.paint, gear: meshes.gear,
    baseColor: new THREE.Color(color), headMat: mats.head, tailMat: mats.red, siren: null, plane: true, jet: true,
  };
}

// A little motorboat: a pointed hull, a wooden deck with two benches, a windshield and an
// outboard motor at the back that turns when you steer. The hull sits a little way down in
// the water.
function buildBoatModel(color) {
  const { length: L, width: W } = VEHICLES.boat;
  const g = new THREE.Group();
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.15, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xf3f3f0, roughness: 0.4, clearcoat: 0.6 }),
    deck: new THREE.MeshStandardMaterial({ color: 0x9c6b3f, roughness: 0.85 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x22252b, roughness: 0.55, metalness: 0.3 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x223344, roughness: 0.05, transparent: true, opacity: 0.4 }),
    head: new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.3 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x8a0a0a, emissive: 0xff0000, emissiveIntensity: 0.3 }),
    green: new THREE.MeshStandardMaterial({ color: 0x0a5a14, emissive: 0x20ff50, emissiveIntensity: 0.6 }),
  };
  // The outline of the hull from above: square at the back, pointed at the front. (The shape
  // is drawn with +y as forward, then laid flat.)
  const outline = (w, l) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2, -l / 2);
    sh.lineTo(w / 2, -l / 2);
    sh.lineTo(w / 2, l * 0.1);
    sh.quadraticCurveTo(w / 2, l * 0.38, 0, l / 2);
    sh.quadraticCurveTo(-w / 2, l * 0.38, -w / 2, l * 0.1);
    sh.closePath();
    return sh;
  };
  const solid = (shape, from, to) => new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, from, 0);
  const parts = {};
  const add = (geo, mat) => (parts[mat] ??= []).push(geo.index ? geo.toNonIndexed() : geo);
  const B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const inner = outline(W - 0.2, L - 0.3);
  add(solid(outline(W, L), -0.14, 0.32), 'paint');
  const rim = outline(W, L);
  rim.holes.push(inner);
  add(solid(rim, 0.32, 0.55), 'white');
  add(solid(inner, 0.32, 0.34), 'deck');
  for (const z of [0.8, -0.3]) add(B(W * 0.72, 0.08, 0.36, 0, 0.44, z), 'white');
  add(B(0.5, 0.4, 0.3, 0.25, 0.54, -0.75), 'dark'); // the steering console
  add(B(W * 0.62, 0.32, 0.04, 0, 0.84, -0.82).rotateX(0), 'glass');
  add(B(0.12, 0.06, 0.08, 0, 0.6, -L / 2 + 0.35), 'head');
  add(B(0.06, 0.05, 0.12, -W / 2 + 0.06, 0.58, -0.6), 'tail');
  add(B(0.06, 0.05, 0.12, W / 2 - 0.06, 0.58, -0.6), 'green');
  const meshes = mergeParts(g, parts, mats);
  // The outboard motor swings when you steer: the propeller end goes out the way you're turning
  // (its push shoves the back of the boat the other way, and the bow comes round), so it turns
  // the opposite way to a car's front wheels.
  const motor = new THREE.Group();
  motor.userData.stern = true;
  motor.position.set(0, 0, L / 2);
  motor.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34).translate(0, 0.62, 0.12), mats.dark));
  motor.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1).translate(0, 0.15, 0.14), mats.dark));
  motor.children.forEach(m => (m.castShadow = true));
  g.add(motor);
  return {
    group: g, wheels: [], steerers: [motor], paint: mats.paint, paintMesh: meshes.paint, baseColor: new THREE.Color(color),
    headMat: mats.head, tailMat: mats.tail, brakeMat: new THREE.MeshStandardMaterial(), reverseMat: new THREE.MeshStandardMaterial(), siren: null,
  };
}

// Is the point (x, y, z) inside something solid?
const solidAt = (world, x, y, z) => world.isSolid(Math.floor(x), Math.floor(y), Math.floor(z));
// Ramps for skateboards and bikes: the Stairs block, and which way it goes up for each facing.
const STAIRS = 149;
const NO_GHOST = new Set(['bumper', 'kart']); // (these never pass through other vehicles: bumping and racing are the point)
const STAIR_RISE = [[0, -1], [-1, 0], [0, 1], [1, 0]];
const UP = new THREE.Vector3(0, 1, 0);
const VEHICLE_SHADOWS = 40; // (how far off vehicles still cast shadows: see setShadows)

// Do two vehicles' rectangles (seen from above) overlap? Checks along each car's
// length and width (the "separating axis" test).
function footprintsOverlap(sa, ax, az, ah, sb, bx, bz, bh) {
  const axes = [[-Math.sin(ah), -Math.cos(ah)], [Math.cos(ah), -Math.sin(ah)], [-Math.sin(bh), -Math.cos(bh)], [Math.cos(bh), -Math.sin(bh)]];
  const half = (s, h, [ux, uz]) => {
    const f = [-Math.sin(h), -Math.cos(h)], side = [Math.cos(h), -Math.sin(h)];
    return Math.abs(ux * f[0] + uz * f[1]) * s.length / 2 + Math.abs(ux * side[0] + uz * side[1]) * s.width / 2;
  };
  for (const u of axes) {
    const gap = Math.abs((bx - ax) * u[0] + (bz - az) * u[1]);
    if (gap > half(sa, ah, u) + half(sb, bh, u) - 0.05) return false;
  }
  return true;
}

// A three-speed automatic. Each gear's top speed, as a fraction of the car's top speed:
// 1st is short, 2nd pulls all the way up to top speed, and 3rd is an overdrive that
// would only redline at well over top speed, so it cruises at medium revs.
const GEAR_TOPS = [0, 0.3, 1.0, 1 / 0.58];
const IDLE_RPM = 0.14;
const gearTop = (spec, gear) => spec.maxSpeed * GEAR_TOPS[gear];
const rpmIn = (spec, gear, speed) => IDLE_RPM + (1 - IDLE_RPM) * Math.min(1, Math.max(0, speed) / gearTop(spec, gear));

// The Tunnel Borer: what's in its way (see Cars.boreCell), the cutter's height (3 high tunnels),
// and how much it can dig: cells a second, and all at once.
const BORE_OPEN = 0, BORE_DIG = 1, BORE_STOP = 2;
const BORER_CUT = 2.9;
const BORE_RATE = 24, BORE_BURST = 36;

// The whole-block cells a vehicle's box covers, from y up `height`: [x, y, z] each.
function borerCells(spec, x, y, z, h, height) {
  const out = new Map();
  const hw = spec.width / 2 - 0.02, hl = spec.length / 2 - 0.02;
  const nx = Math.ceil(spec.width / 0.45), nz = Math.ceil(spec.length / 0.45);
  const y0 = Math.floor(y + 0.001), y1 = Math.floor(y + height - 0.001);
  const sin = Math.sin(h), cos = Math.cos(h);
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= nz; j++) {
      const lx = -hw + (2 * hw * i) / nx, lz = -hl + (2 * hl * j) / nz;
      const cx = Math.floor(x + lx * cos + lz * sin), cz = Math.floor(z - lx * sin + lz * cos);
      for (let cy = y0; cy <= y1; cy++) out.set(`${cx},${cy},${cz}`, [cx, cy, cz]);
    }
  return [...out.values()];
}

export const CLOAK_TIME = 15, CLOAK_REST = 20; // seconds the Nighthawk's cloak lasts, and takes to charge up
const CLOAK_BOOST = 1.7;
const hop = new THREE.Vector3(), tilt = new THREE.Euler(); // (scratch, for placeAboard)
// Is it the Nighthawk, down in its hangar under the Secret Agency's base?
export const inHangar = car => !!car.spec.stealth && car.pos.y < -0.5;

export class Cars {
  constructor(scene, world, effects) {
    this.scene = scene;
    this.world = world;
    this.effects = effects;
    this.airport = null; // (the airport's place, for its runway: set by main.js)
    this.list = new Map();
    this.isSolid = (x, y, z) => world.vehicleSolid(x, y, z); // railings stop cars, open garages let them in
    this.isWater = (x, y, z) => isWaterBlock(world.get(x, y, z));
  }

  add(data) {
    this.remove(data.id);
    if (!VEHICLES[data.kind]) return; // a kind of vehicle from a newer version of the game
    const spec = CAR_SPECS[data.kind] || CAR_SPECS.car;
    const model = buildCarModel(data.kind, data.color === 'gold' ? GOLD : data.color);
    const car = {
      ...data,
      passengers: data.passengers || [],
      spec,
      model,
      pos: new THREE.Vector3(data.x, data.y, data.z),
      target: new THREE.Vector3(data.x, data.y, data.z),
      vel: new THREE.Vector3(), // helicopter velocity
      push: new THREE.Vector3(), // a shove from a crash: sideways skid (or rolling, for a loose car)
      loose: false, // true while this game is moving a knocked car that nobody is driving
      h: data.h,
      targetH: data.h,
      hp: data.hp ?? MAX_HP,
      fuel: data.fuel ?? 1, dirt: 0,
      speed: 0, steer: 0, siren: data.siren || 0, vy: 0, spin: 0,
      gear: 1, rpm: 0, shiftT: 0,
      pitch: 0, roll: 0, targetPitch: 0, targetRoll: 0, yawRate: 0, collective: 0.5, rotorSpin: 0, rotorAngle: 0,
      outline: outlinePoints(spec),
      rotorPts: spec.flying && !spec.plane ? rotorPoints(spec) : null,
      fxTimer: 0, strikeTimer: 0,
      // Someone else driving it: their driving, replayed smoothly a moment behind (smooth.js).
      aboard: data.aboard || 0, az: data.az || 0, cargo: [], slide: null, cans: 0, // (in a Chinook's hold, or what's in this one's: cargo.js)
      clock: new PlayClock(), track: new Track(6, { angles: [3, 4, 5], jump: 12 }), trackDriver: null,
    };
    this.list.set(car.id, car);
    if (car.color === 'gold') this.finish(car);
    this.scene.add(model.group);
    car.paid = data.paid || 0; // (yours, bought: what you paid; it sells back for half)
    this.setOwner(car, data.owner || '', data.price || 0);
    // Shiny paint and windows reflect the world around them.
    model.group.traverse(o => {
      if (o.isMesh && o.material.metalness !== undefined && o.material.roughness < 0.5) this.reflections?.addShiny(o.material, o.material.transparent ? 1.4 : 1);
    });
    this.applyHp(car, car.hp);
    this.applyDirt(car, data.dirt || 0);
    this.showCans(car, data.cans || 0);
    this.place(car);
    return car;
  }

  // Someone's own vehicle (or nobody's, with ''): the sign over it.
  setOwner(car, owner, price = car.price) {
    car.owner = owner;
    car.price = price || 0;
    if (car.tag) {
      this.scene.remove(car.tag);
      car.tag.material.map.dispose();
      car.tag.material.dispose();
      car.tag = null;
    }
    if (!owner && !car.price) return;
    // (Someone's own; or for sale at the dealership, with its price.)
    car.tag = ownerTag(owner ? `🔑 ${owner}'s ${car.spec.name}` : `💰 ${car.spec.name} · ${car.price} 🪙`);
    this.scene.add(car.tag);
  }

  remove(id) {
    const car = this.list.get(id);
    if (!car) return;
    this.setOwner(car, '');
    this.scene.remove(car.model.group);
    car.model.group.traverse(o => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      this.reflections?.removeShiny(o.material);
    });
    this.list.delete(id);
  }

  // How many gas cans are on its rack.
  showCans(car, n) {
    car.cans = n;
    car.model.cans?.geometry.setDrawRange(0, 36 * n);
  }

  // Into a Chinook's hold, or out of it (id 0).
  setAboard(car, id, az = 0) {
    if (car.aboard === id) return;
    const was = this.list.get(car.aboard);
    if (was) was.cargo = was.cargo.filter(o => o !== car);
    car.aboard = id;
    car.az = az;
    car.slide = null;
    car.track.clear();
  }

  // In the hold: drawn wherever the Chinook is (rolling up the ramp to its spot, to begin with).
  placeAboard(car, dt) {
    const c = this.list.get(car.aboard), g = car.model.group;
    g.visible = !!c && c.model.group.visible;
    if (!c) return;
    if (!c.cargo.includes(car)) c.cargo.push(car);
    if (!car.slide) {
      const cos = Math.cos(c.h), sin = Math.sin(c.h), dx = car.pos.x - c.pos.x, dz = car.pos.z - c.pos.z;
      const near = Math.hypot(dx, dz) < 14;
      car.slide = near ? { x: dx * cos - dz * sin, y: car.pos.y - c.pos.y, z: dx * sin + dz * cos, h: Math.atan2(Math.sin(car.h - c.h), Math.cos(car.h - c.h)) } : { x: 0, y: HOLD.y, z: car.az, h: 0 };
    }
    const s = car.slide, k = Math.min(1, dt * 3);
    s.x -= s.x * k;
    s.y += (HOLD.y - s.y) * Math.min(1, dt * 5);
    s.z += (car.az - s.z) * k;
    s.h -= s.h * k;
    car.pos.copy(hop.set(s.x, s.y, s.z).applyEuler(tilt.set(c.pitch, c.h, c.roll, 'YXZ')).add(c.pos));
    car.h = car.targetH = c.h + s.h;
    car.pitch = c.pitch;
    car.roll = c.roll;
    car.target.copy(car.pos);
    this.place(car);
    if (car.tag) car.tag.visible = false;
  }

  clear() {
    for (const id of [...this.list.keys()]) this.remove(id);
  }

  setDriver({ id, driver, passengers, x, y, z, h, loaded, fuel, dirt, siren, aboard = 0, az = 0, hover = 0 }) {
    const car = this.list.get(id);
    if (!car) return;
    car.hover = !!hover; // (a Chinook, up in the air with its rope down: waiting for its pilot)
    if (Number.isFinite(fuel)) car.fuel = fuel;
    if (Number.isFinite(dirt)) this.applyDirt(car, dirt);
    car.driver = driver;
    car.passengers = passengers || [];
    if (loaded !== undefined) car.loaded = loaded;
    car.loose = false;
    car.push.set(0, 0, 0);
    if (car.aboard && !aboard) {
      car.pos.set(x, y, z); // (out of the hold: there it is, behind the ramp)
      car.h = h;
      car.pitch = car.roll = car.targetPitch = car.targetRoll = 0;
    }
    this.setAboard(car, aboard, az);
    if (!driver) car.cloaked = false;
    car.target.set(x, y, z);
    car.targetH = h;
    if (!driver) {
      car.speed = car.steer = 0;
      car.siren = (car.kind === 'police' || car.kind === 'firetruck') && siren ? 1 : 0; // (police and fire lights stay on, parked)
    }
  }

  // Positions from the server for vehicles other people are driving.
  applyStates(states, myCarId) {
    for (const [id, x, y, z, h, speed, steer, siren, pitch, roll, rotor, flags, ts] of states) {
      const car = this.list.get(id);
      if (!car || id === myCarId || car.loose || car.aboard) continue;
      if (Number.isFinite(ts) && car.driver) {
        if (car.trackDriver !== car.driver) {
          car.clock.reset();
          car.track.clear();
          car.trackDriver = car.driver;
        }
        car.clock.heard(ts);
        car.track.push(ts, [x, y, z, h, pitch || 0, roll || 0]);
      } else car.track.clear();
      car.braking = !!(flags & 1);
      car.reversing = !!(flags & 2);
      if (car.driver) car.loaded = !!(flags & 4);
      car.gearUp = !!(flags & 8);
      car.cloaked = !!(flags & 16) && !!car.driver; // (the Nighthawk, gone invisible)
      car.target.set(x, y, z);
      car.targetH = h;
      car.speed = speed;
      car.steer = steer;
      car.siren = siren;
      car.targetPitch = pitch || 0;
      car.targetRoll = roll || 0;
      car.rotorSpin = rotor || 0;
    }
  }

  // Health changed: darken the paint, and dent the body where it was hit (or, fixed with the
  // wrench, knock the dents back out: all of them by the time it's good as new).
  applyHp(car, hp, impact) {
    const before = car.hp;
    const lost = before - hp;
    car.hp = hp;
    const k = 1 - hp / MAX_HP;
    car.model.paint.color.copy(car.model.baseColor).lerp(new THREE.Color(0x2a2522), k * 0.75);
    if (impact && lost > 0) this.dent(car, impact, Math.min(1, lost / 25));
    if (lost < 0) this.undent(car, hp >= MAX_HP ? 1 : -lost / Math.max(1, MAX_HP - before));
  }

  // Out of gas? (Boats don't need any.)
  empty(car) {
    return usesFuel(car.kind) && car.fuel <= 0;
  }

  // How dirty it is (0..1): mud on the paint, and the shine dulled.
  applyDirt(car, dirt) {
    car.dirt = dirt;
    const m = car.model.paint;
    const level = dirt < 0.08 ? 0 : Math.min(4, Math.ceil(dirt * 4));
    const tex = level ? mudTexture(level) : null;
    if (m.map !== tex) {
      m.map = tex;
      m.needsUpdate = true;
    }
    this.finish(car);
  }

  // A fresh coat of paint (the Paint Brush).
  setColor(car, color) {
    car.color = color;
    car.model.baseColor.set(color === 'gold' ? GOLD : color);
    this.finish(car);
    this.applyHp(car, car.hp);
  }

  // Gold paint (from the Luxe Store) is real metal: shiny and mirror-like.
  // (Not all metal, so it still looks golden on the Low graphics setting, with no reflections.)
  finish(car) {
    const m = car.model.paint, gold = car.color === 'gold';
    m.userData.normal ??= { metalness: m.metalness, roughness: m.roughness, clearcoat: m.clearcoat ?? 0, env: m.envMapIntensity, strength: m.userData.envStrength };
    const dirt = car.dirt || 0; // (mud dulls the shine)
    m.metalness = (gold ? 0.9 : m.userData.normal.metalness) * (1 - 0.6 * dirt);
    m.roughness = Math.min(1, (gold ? 0.32 : m.userData.normal.roughness) + 0.45 * dirt);
    if ('clearcoat' in m) m.clearcoat = (gold ? 0 : m.userData.normal.clearcoat) * (1 - dirt);
    m.envMapIntensity = gold ? 0.55 : m.userData.normal.env;
    if (m.userData.normal.strength !== undefined) m.userData.envStrength = gold ? m.userData.normal.strength * 0.45 : m.userData.normal.strength;
    m.emissive?.set(gold ? 0x2a1a00 : 0x000000);
  }

  undent(car, k) {
    const geo = car.model.paintMesh?.geometry, smooth = car.model.undented;
    if (!geo || !smooth) return;
    const a = geo.attributes.position.array;
    k = Math.min(1, k);
    for (let i = 0; i < a.length; i++) a[i] += (smooth[i] - a[i]) * k;
    geo.attributes.position.needsUpdate = true;
  }

  dent(car, [ix, iy, iz], strength) {
    const geo = car.model.paintMesh?.geometry;
    if (!geo) return;
    const pos = geo.attributes.position;
    car.model.undented ??= pos.array.slice(); // how it looked before any dents
    const cy = car.spec.height / 2;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const d = Math.hypot(x - ix, y - iy, z - iz);
      if (d > 1) continue;
      // Push the panel in toward the middle of the vehicle.
      const k = (1 - d) * 0.22 * strength;
      pos.setXYZ(i, x - x * k, y + (cy - y) * k * 0.6, z - z * k * 0.5);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  place(car) {
    const g = car.model.group;
    g.position.copy(car.pos);
    g.rotation.order = 'YXZ';
    g.rotation.set(car.pitch, car.h, car.roll);
  }

  // Where the driver sits, in world space. Drivers are drawn a little smaller (SEAT_SCALE)
  // so they fit under the roof.
  // Seat 0 is the driver (front left), 1 is front right, 2 is in the back.
  seat(car, index = 0) {
    const s = car.spec;
    if (s.seats) {
      const [sx, sy, sz, turn = 0] = s.seats[index] || s.seats[0];
      // (On a skateboard or a bike you stand, and stay upright while it flips under you.)
      const local = new THREE.Vector3(sx, sy - 0.72 * SEAT_SCALE, sz).applyEuler(new THREE.Euler(s.skate ? 0 : car.pitch, car.h, s.skate ? 0 : car.roll, 'YXZ'));
      return { position: local.add(car.pos), yaw: car.h + turn, stand: !!s.stand };
    }
    if (s.boat) {
      // The driver sits at the back by the motor; a friend beside them and one up front.
      const [sx, sz] = [[-0.35, 0.8], [0.35, 0.8], [0, -0.3]][index];
      const local = new THREE.Vector3(sx, 0.46 - 0.72 * SEAT_SCALE, sz).applyEuler(new THREE.Euler(car.pitch, car.h, car.roll, 'YXZ'));
      return { position: local.add(car.pos), yaw: car.h };
    }
    const front = s.flying ? -0.75 : 0.25, back = s.flying ? 0.35 : 0.95;
    const sx = [-1, 1, 0][index] * (s.flying ? 0.4 : s.width * 0.22);
    const local = new THREE.Vector3(sx, (s.flying ? 0.62 : s.ride + 0.12) - 0.72 * SEAT_SCALE, index === 2 ? back : front);
    local.applyEuler(new THREE.Euler(car.pitch, car.h, car.roll, 'YXZ'));
    return { position: local.add(car.pos), yaw: car.h };
  }

  // Somebody walking down the Chinook's cabin, (x, z) in its own space: standing on its floor,
  // facing the ramp.
  cabinSpot(car, x, z) {
    const y = z > 4.4 ? Math.max(0.05, HOLD.y * (1 - (z - 4.4) / 1.6)) : HOLD.y;
    const local = new THREE.Vector3(x, y, z).applyEuler(new THREE.Euler(car.pitch, car.h, car.roll, 'YXZ'));
    return { position: local.add(car.pos), yaw: car.h + Math.PI, stand: true, walk: true };
  }

  // Someone on a rope hanging from it (x, z: where from), with `left` still to climb.
  ropeSpot(car, x, z, left) {
    const local = new THREE.Vector3(x, 0, z).applyEuler(new THREE.Euler(car.pitch, car.h, car.roll, 'YXZ')).add(car.pos);
    local.y = Math.max(0, local.y - left);
    return { position: local, yaw: car.h, stand: true, walk: true };
  }

  // Where someone in seat `index` lies down to sleep (campers and the RV): their feet, and the way
  // their head points (to the front).
  bed(car, index = 0) {
    const beds = car.spec.beds;
    const [bx, by, bz] = beds[index % beds.length];
    const local = new THREE.Vector3(bx, by, bz).applyEuler(new THREE.Euler(car.pitch, car.h, car.roll, 'YXZ'));
    return { position: local.add(car.pos), yaw: car.h + Math.PI };
  }

  // Turns a world point into the vehicle's own coordinates (for dents).
  toLocal(car, p) {
    return p.clone().sub(car.pos).applyAxisAngle(UP, -car.h).toArray().map(v => Math.round(v * 100) / 100);
  }

  // Axis-aligned boxes so players can bump into (and stand on) vehicles. near: only those
  // that could touch this region [x0, y0, z0, x1, y1, z1] (the rest aren't worked out at all).
  boxes(exceptId, near = null) {
    const out = [];
    for (const car of this.list.values()) {
      if (car.id === exceptId || car.aboard || car.cloaked) continue;
      if (near) {
        const reach = car.spec.length + car.spec.width;
        if (car.pos.x < near[0] - reach || car.pos.x > near[3] + reach || car.pos.z < near[2] - reach || car.pos.z > near[5] + reach) continue;
      }
      // Three boxes along the car fit a turned car much better than one big box.
      const s = car.spec, c = Math.abs(Math.cos(car.h)), n = Math.abs(Math.sin(car.h));
      const piece = s.length / 3, w = s.plane ? 1.5 : s.width; // (an airplane: its body, and its wing up high)
      const ex = c * w / 2 + n * piece / 2, ez = n * w / 2 + c * piece / 2;
      if (s.plane) {
        const wx = c * s.width / 2 + n * 0.65, wz = n * s.width / 2 + c * 0.65;
        const box = [car.pos.x - wx, car.pos.y + 1.95, car.pos.z - wz, car.pos.x + wx, car.pos.y + 2.15, car.pos.z + wz];
        box.car = car;
        out.push(box);
      }
      const bottom = s.flying ? 0.3 : s.ride * 0.6, top = s.rotors ? 3.4 : s.flying ? 2.0 : s.height;
      const fx = -Math.sin(car.h), fz = -Math.cos(car.h);
      for (const k of [-1, 0, 1]) {
        const px = car.pos.x + fx * piece * k, pz = car.pos.z + fz * piece * k;
        const box = [px - ex, car.pos.y + bottom, pz - ez, px + ex, car.pos.y + top, pz + ez];
        box.car = car; // so a player walking into it can push it
        out.push(box);
      }
    }
    return out;
  }

  // Finds the vehicle a ray points at (for getting in or hitting it).
  raycast(origin, dir, maxDist) {
    let best = null;
    for (const car of this.list.values()) {
      if (car.aboard || car.cloaked) continue;
      const s = car.spec;
      const o = origin.clone().sub(car.pos).applyAxisAngle(UP, -car.h);
      const d = dir.clone().applyAxisAngle(UP, -car.h);
      let tMin = 0, tMax = maxDist;
      const min = [-s.width / 2, 0, -s.length / 2], max = [s.width / 2, s.rotors ? 3.4 : s.flying ? 2.1 : s.height, s.length / 2];
      const oa = [o.x, o.y, o.z], da = [d.x, d.y, d.z];
      let hit = true;
      for (let i = 0; i < 3 && hit; i++) {
        if (Math.abs(da[i]) < 1e-9) {
          if (oa[i] < min[i] || oa[i] > max[i]) hit = false;
          continue;
        }
        let t1 = (min[i] - oa[i]) / da[i], t2 = (max[i] - oa[i]) / da[i];
        if (t1 > t2) [t1, t2] = [t2, t1];
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) hit = false;
      }
      if (hit && (!best || tMin < best.distance)) best = { car, distance: tMin, point: origin.clone().addScaledVector(dir, tMin) };
    }
    return best;
  }

  // Would this vehicle fit here? Also notes which other vehicle it bumped into.
  // Somewhere this vehicle fits, a few steps out from (x, y, z): straight ahead first (so it
  // drives out of a teleporter the way it went in), then to the sides, then behind.
  spotNear(car, x, y, z) {
    for (const d of [3.6, 5, 6.5])
      for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
        const a = car.h + turn, px = x - Math.sin(a) * d, pz = z - Math.cos(a) * d;
        if (!this.blocked(car.spec, px, y, pz, car.h, car.id, car.outline)) return [px, y, pz];
      }
    return null;
  }

  blocked(spec, x, y, z, h, ignoreId, points) {
    this.lastHit = null;
    if (vehicleBlocked(this.isSolid, spec, x, y, z, h, points || outlinePoints(spec))) return true;
    return this.vehicleInWay(spec, x, y, z, h, ignoreId);
  }

  // Another vehicle where this one would be? (Not one it's passing through: see passes.)
  vehicleInWay(spec, x, y, z, h, ignoreId) {
    const mover = this.list.get(ignoreId);
    for (const other of this.list.values()) {
      if (other.id === ignoreId || other.aboard || Math.abs(other.pos.y - y) > 2) continue;
      if (mover && this.passes(mover, other)) continue;
      if (footprintsOverlap(spec, x, z, h, other.spec, other.pos.x, other.pos.z, other.h)) {
        this.lastHit = other;
        if (mover) mover.vehicleHit = { id: other.id, at: performance.now() };
        return true;
      }
    }
    return false;
  }

  // ---------- Passing through other vehicles (since v0.79) ----------
  // Bumping into each other is fun, but two vehicles can end up overlapping (one appears on top of
  // another, one gets shoved into another) and then neither can move. So a vehicle goes right
  // through other vehicles: for the first 10 seconds after you get in (not bumper cars or karts:
  // bumping and racing are the point), through any vehicle it's overlapping until they're apart,
  // and through one it's been stuck against for a second (an airplane can't back up!). It looks
  // see-through while it's passing.
  passes(car, other) {
    if ((car.passing?.get(other.id) || 0) > performance.now()) return true;
    return (car.ghostUntil || 0) > performance.now() && !NO_GHOST.has(car.kind);
  }

  // Each frame for the vehicle you're driving: the ones it overlaps are passed through (for as
  // long as they overlap, and a moment after); the see-through look goes on and off to match.
  updatePassing(car) {
    const now = performance.now(), passing = (car.passing ??= new Map());
    for (const other of this.list.values()) {
      if (other.id === car.id || other.aboard || Math.abs(other.pos.y - car.pos.y) > 2) continue;
      if (footprintsOverlap(car.spec, car.pos.x, car.pos.z, car.h, other.spec, other.pos.x, other.pos.z, other.h)) passing.set(other.id, Math.max(passing.get(other.id) || 0, now + 400));
    }
    for (const [id, until] of passing) if (until <= now) passing.delete(id);
    const ghost = car.cloaked || passing.size > 0 || ((car.ghostUntil || 0) > now && !NO_GHOST.has(car.kind));
    if (ghost !== !!car.ghostLook) this.setGhost(car, ghost);
  }

  // The see-through look (each vehicle has its own materials, so only this one changes).
  setGhost(car, on) {
    car.ghostLook = on;
    car.model.group.traverse(o => {
      if (!o.isMesh && !o.isSprite) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (on) {
          if (m.userData.ghostWas) continue;
          m.userData.ghostWas = { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite };
          m.transparent = true;
          m.opacity = m.opacity * 0.45;
          m.depthWrite = false;
        } else if (m.userData.ghostWas) {
          Object.assign(m, m.userData.ghostWas);
          delete m.userData.ghostWas;
        }
        m.needsUpdate = true;
      }
    });
  }

  // ---------- Momentum ----------

  fwd(car) {
    return new THREE.Vector3(-Math.sin(car.h), 0, -Math.cos(car.h));
  }

  velocityOf(car) {
    if (car.spec.flying || car.spec.boat) return car.vel.clone();
    return this.fwd(car).multiplyScalar(car.speed).add(car.push);
  }

  // Splits a new velocity into "rolling forward/back" (speed) and "skidding" (push).
  setVelocity(car, v) {
    if (car.spec.flying || car.spec.boat) {
      car.vel.copy(v);
      return;
    }
    const f = this.fwd(car);
    const along = v.x * f.x + v.z * f.z;
    if (car.loose) {
      car.push.set(v.x, 0, v.z);
    } else {
      car.speed = along;
      car.push.set(v.x - f.x * along, 0, v.z - f.z * along);
    }
  }

  // Two vehicles bumped: trade momentum (Newton's laws). The heavier one barely moves,
  // the lighter one gets knocked back, both slow down, and off-center hits make things spin.
  collide(a, b) {
    const events = [];
    const va = this.velocityOf(a), vb = this.velocityOf(b);
    const toB = new THREE.Vector3(b.pos.x - a.pos.x, 0, b.pos.z - a.pos.z);
    if (toB.lengthSq() < 1e-6) toB.copy(this.fwd(a));
    toB.normalize();

    // Where they touch: the point of A's body pointing at B, kept inside B's outline.
    const rel = va.clone().sub(vb).setY(0);
    const dir = rel.lengthSq() > 0.01 ? rel.normalize() : toB.clone();
    const fa = this.fwd(a), sa = new THREE.Vector3(-fa.z, 0, fa.x);
    const reach = Math.abs(dir.dot(fa)) * a.spec.length / 2 + Math.abs(dir.dot(sa)) * a.spec.width / 2;
    const contact = a.pos.clone().addScaledVector(dir, reach);
    const local = contact.clone().sub(b.pos).applyAxisAngle(UP, -b.h);
    local.x = Math.max(-b.spec.width / 2, Math.min(b.spec.width / 2, local.x));
    local.z = Math.max(-b.spec.length / 2, Math.min(b.spec.length / 2, local.z));
    // The push goes straight into whichever side of B was hit.
    const sideHit = Math.abs(local.x) / b.spec.width > Math.abs(local.z) / b.spec.length;
    const n = (sideHit ? new THREE.Vector3(-Math.sign(local.x), 0, 0) : new THREE.Vector3(0, 0, -Math.sign(local.z))).applyAxisAngle(UP, b.h);
    if (n.dot(toB) < 0) n.negate();

    const closing = va.clone().sub(vb).dot(n);
    if (closing <= 0.05) return events;
    const ma = a.spec.mass, mb = b.spec.mass, bounce = a.spec.bouncy || b.spec.bouncy ? 0.9 : 0.25; // (bumper cars: BOING)
    const J = ((1 + bounce) * closing) / (1 / ma + 1 / mb);
    const dva = n.clone().multiplyScalar(-J / ma), dvb = n.clone().multiplyScalar(J / mb);
    this.setVelocity(a, va.add(dva));

    // Turning force: lever arm (contact point from B's middle) times the push,
    // divided by how hard a box that size is to spin.
    const r = local.applyAxisAngle(UP, b.h);
    const inertia = (b.spec.length ** 2 + b.spec.width ** 2) / 12;
    const spin = (r.z * dvb.x - r.x * dvb.z) / inertia;
    if (b.id === this.myCarId) {
      this.setVelocity(b, vb.clone().add(dvb)); // a loose car rolled into the car we're driving
    } else if (b.driver) {
      events.push({ type: 'impulse', other: b, dv: dvb, spin });
    } else {
      b.loose = true;
      b.push.add(dvb);
      b.yawRate = (b.yawRate || 0) + spin;
    }
    if (closing > 1.5) events.push({ type: 'bump', power: Math.min(1, closing / 15) });
    if (closing > 7) {
      // The lighter vehicle takes more of the damage.
      const total = (closing - 7) * 3;
      const at = (car, p) => this.toLocal(car, p).map(v => Math.max(-2, Math.min(2, v)));
      events.push({ type: 'damage', amount: total * (2 * mb) / (ma + mb), impact: at(a, b.pos) });
      events.push({ type: 'damage', other: b, amount: total * (2 * ma) / (ma + mb), impact: at(b, a.pos) });
    }
    return events;
  }

  // Bumping into people knocks them back (cartoon style: no harm done).
  // `people` is a list of { id, pos } for other players standing around.
  hitPeople(car, events) {
    if (!this.people) return;
    const s = car.spec, now = performance.now();
    car.bumped ??= {};
    for (const person of this.people()) {
      const local = person.pos.clone().sub(car.pos).applyAxisAngle(UP, -car.h);
      if (Math.abs(local.x) > s.width / 2 + 0.35 || Math.abs(local.z) > s.length / 2 + 0.35) continue;
      if (local.y < -1.5 || local.y > s.height) continue;
      // (Not the people walking about inside the RV: they're coming along for the ride.)
      if (car.kind === 'rv' && local.y > 0.3 && Math.abs(local.x) < s.width / 2 - 0.15 && Math.abs(local.z) < s.length / 2 - 0.15) continue;
      if (now - (car.bumped[person.id] || 0) < 600) continue;
      const n = new THREE.Vector3(person.pos.x - car.pos.x, 0, person.pos.z - car.pos.z).normalize();
      const v = this.velocityOf(car);
      const closing = v.dot(n);
      if (closing < 1) continue;
      car.bumped[person.id] = now;
      const mc = s.mass, mp = PERSON_MASS, bounce = 0.15;
      const J = ((1 + bounce) * closing) / (1 / mc + 1 / mp);
      this.setVelocity(car, v.addScaledVector(n, -J / mc));
      const dv = n.multiplyScalar(Math.min(12, J / mp));
      dv.y = Math.min(9, 3 + closing * 0.4);
      events.push({ type: 'push', id: person.id, dv });
      events.push({ type: 'bump', power: 0.3 });
    }
  }

  // Falling, landing and bounce pads (for cars, driven or loose).
  fall(car, dt, events) {
    const s = car.spec;
    car.vy -= GRAVITY * dt;
    const ny = car.pos.y + car.vy * dt;
    const sin = Math.sin(car.h), cos = Math.cos(car.h);
    const feet = [];
    for (const lx of [-s.width / 2 + 0.2, s.width / 2 - 0.2])
      for (const lz of [-s.length / 2 + 0.3, s.length / 2 - 0.3]) feet.push([car.pos.x + lx * cos + lz * sin, car.pos.z - lx * sin + lz * cos]);
    const landed = car.vy <= 0 && feet.some(([x, z]) => solidAt(this.world, x, ny - 0.001, z));
    if (landed) {
      car.pos.y = Math.floor(ny - 0.001) + 1;
      if (car.vy < -12) {
        events.push({ type: 'land' });
        if (car.vy < -16) events.push({ type: 'damage', amount: (-car.vy - 16) * 3, impact: [0, 0, 0] });
      }
      car.vy = 0;
      const below = Math.floor(car.pos.y - 0.5);
      if (feet.some(([x, z]) => BLOCKS[blockId(this.world.get(Math.floor(x), below, Math.floor(z)))]?.bounce)) {
        car.vy = 17;
        events.push({ type: 'bounce' });
      }
    } else {
      car.pos.y = ny;
    }
  }

  // A car nobody is driving that got knocked: it rolls easily forward and back,
  // skids to a stop sideways, spins a little, and can knock into other cars.
  simulateLoose(car, dt) {
    if (car.spec.boat) return this.driftBoat(car, dt);
    const s = car.spec;
    const events = [];
    const f = this.fwd(car);
    const along = car.push.dot(f);
    const side = car.push.clone().addScaledVector(f, -along);
    const roll = s.flying ? 5 : 1.1, skid = s.flying ? 5 : 5.5;
    car.push.copy(f).multiplyScalar(along * Math.exp(-roll * dt)).addScaledVector(side, Math.exp(-skid * dt));
    car.yawRate = (car.yawRate || 0) * Math.exp(-4.5 * dt); // tires resist spinning

    const nx = car.pos.x + car.push.x * dt, nz = car.pos.z + car.push.z * dt, nh = car.h + car.yawRate * dt;
    if (!this.blocked(s, nx, car.pos.y, nz, nh, car.id, car.outline)) {
      car.pos.x = nx;
      car.pos.z = nz;
      car.h = nh;
    } else if (this.lastHit) {
      events.push(...this.collide(car, this.lastHit));
      car.yawRate *= 0.5;
    } else {
      if (car.push.length() > 4) events.push({ type: 'bump', power: Math.min(1, car.push.length() / 15) });
      car.push.multiplyScalar(-0.3);
      car.yawRate *= -0.3;
    }
    if (!s.flying) this.fall(car, dt, events);
    car.target.copy(car.pos);
    car.targetH = car.h;
    if (car.push.lengthSq() < 0.003 && Math.abs(car.yawRate) < 0.02 && car.vy === 0) {
      car.loose = false;
      car.push.set(0, 0, 0);
      car.yawRate = 0;
      car.settled = true; // tell everyone where it ended up
    }
    return events;
  }

  // Drives the vehicle the local player is in. Returns events for sounds and damage:
  // { type: 'shift' | 'bump' | 'land' | 'bounce' | 'damage', amount, impact, other }
  // aimYaw: for the helicopter, the direction the pilot is looking (it turns to face it).
  drive(car, dt, keys, aimYaw = car.h) {
    this.myCarId = car.id;
    if (inHangar(car)) {
      // (Down in the secret hangar: the engine idles, but it's going nowhere till it's launched.)
      car.rotorSpin += ((this.empty(car) ? 0 : 0.35) - car.rotorSpin) * Math.min(1, dt * 1.5);
      car.vel.set(0, 0, 0);
      car.throttle = car.speed = 0;
      car.onGround = true;
      return [];
    }
    this.updateCloak(car, dt);
    this.updatePassing(car);
    const events = (car.spec.boat ? this.sail(car, dt, keys)
      : car.spec.stealth && this.stunt(car, dt, keys) ? []
      : car.spec.plane ? this.flyPlane(car, dt, keys, aimYaw)
        : car.spec.skate ? this.driveSkate(car, dt, keys)
          : car.spec.borer ? this.driveBorer(car, dt, keys)
            : car.spec.easy ? this.flyEasy(car, dt, keys, aimYaw)
              : car.spec.flying ? this.fly(car, dt, keys, aimYaw) : this.driveCar(car, dt, keys)) || [];
    if (!car.spec.borer) this.rescue(car, dt, keys, events); // (the borer digs its own way out)
    return events;
  }

  // The Nighthawk's launch, up out of the secret hangar: there it is, high over (x, z), already
  // flying flat out, pointing whichever way is clearest (the way it's facing, if it can).
  launch(car, x, z) {
    const D = Math.PI / 4, fits = (y, h) => {
      for (let d = 0; d <= 90; d += 3) if (this.blocked(car.spec, x - Math.sin(h) * d, y, z - Math.cos(h) * d, h, car.id, car.outline)) return false;
      return true;
    };
    let spot = null;
    for (const y of [45, 65, 90, WORLD.maxY + 6]) {
      for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) if (!spot && fits(y, car.h + turn * D)) spot = { x, y, z, h: car.h + turn * D };
      if (spot) break;
    }
    if (!spot) return false;
    this.placeAt(car, spot);
    car.throttle = car.rotorSpin = 1;
    car.vel.set(-Math.sin(car.h) * 42, 3, -Math.cos(car.h) * 42);
    car.pitch = 0.1;
    car.roll = 0;
    car.onGround = false;
    car.gearUp = true;
    return true;
  }

  // The Nighthawk's cloak (G, up in the air): nobody else can see it, and it goes like a rocket,
  // for CLOAK_TIME seconds (car.charge runs down, and fills up again after). Its wheels look after
  // themselves: down when it's coming in to land, up when it's not.
  toggleCloak(car) {
    if (!car.cloaked && (car.onGround || (car.charge ?? 1) < 0.3)) return false;
    car.cloaked = !car.cloaked;
    return true;
  }

  // The Nighthawk's stunts: Space twice, quickly, is a loop; A or D twice, a barrel roll that way.
  // It flies the whole stunt itself and comes out level, going the way it was. (Not close to the
  // ground, too slow, or with something in the way.) True while it's doing one.
  stunt(car, dt, keys) {
    const now = performance.now(), was = (car.held ??= { Space: false, KeyA: false, KeyD: false }), taps = (car.taps ??= {});
    for (const k in was) {
      const down = keys.has(k);
      if (down && !was[k]) {
        if (now - (taps[k] || 0) < 350 && !car.stunting) {
          this.startStunt(car, k);
          taps[k] = 0;
        } else taps[k] = now;
      }
      was[k] = down;
    }
    const st = car.stunting;
    if (!st) return false;
    st.t = Math.min(1, st.t + dt / st.time);
    const a = st.t * Math.PI * 2, sin = Math.sin(car.h), cos = Math.cos(car.h), was_ = hop.copy(car.pos);
    if (st.kind === 'loop') {
      // Round a big circle, standing on its tail, over the top upside down, and down again.
      const flat = Math.cos(a) * st.speed, up = Math.sin(a) * st.speed;
      car.vel.set(-sin * flat, up, -cos * flat);
      car.pitch = a > Math.PI ? a - Math.PI * 2 : a;
      car.roll = 0;
    } else {
      // Over and over once, sliding to that side.
      const slide = Math.sin(st.t * Math.PI) * 11 * st.dir;
      car.vel.set(-sin * st.speed + cos * slide, Math.sin(a) * 5, -cos * st.speed - sin * slide);
      car.pitch = 0;
      car.roll = Math.atan2(Math.sin(-a * st.dir), Math.cos(-a * st.dir));
    }
    car.pos.addScaledVector(car.vel, dt);
    const hit = this.blocked(car.spec, car.pos.x, car.pos.y, car.pos.z, car.h, car.id, car.outline);
    if (hit) car.pos.copy(was_);
    if (hit || st.t >= 1) {
      car.stunting = null;
      car.pitch = car.roll = 0;
      car.vel.set(-sin * st.speed, 0, -cos * st.speed);
    }
    car.speed = st.speed;
    car.target.copy(car.pos);
    car.targetH = car.h;
    return true;
  }

  startStunt(car, key) {
    const v = car.vel.length(), P = planeFlight(car.spec), free = (x, y, z) => !this.blocked(car.spec, x, y, z, car.h, car.id, car.outline);
    if (car.onGround || v < P.stall) return;
    const { x, y, z } = car.pos, sin = Math.sin(car.h), cos = Math.cos(car.h);
    if (!free(x, y - 5, z)) return;
    const speed = Math.max(30, Math.min(48, v));
    let kind = 'roll', time = 1.1, ok = true;
    if (key === 'Space') {
      const r = Math.min(15, (WORLD.maxY + 38 - y) / 2); // (as big as there's sky for)
      for (let i = 1; i < 12 && ok; i++) {
        const a = (i / 12) * Math.PI * 2, f = Math.sin(a) * r;
        ok = r > 5 && free(x - sin * f, y + (1 - Math.cos(a)) * r, z - cos * f);
      }
      [kind, time] = ['loop', (2 * Math.PI * r) / speed];
    } else for (let i = 1; i < 6 && ok; i++) ok = free(x - sin * speed * time * i / 5, y, z - cos * speed * time * i / 5);
    if (ok) car.stunting = { kind, time, speed, dir: key === 'KeyA' ? -1 : 1, t: 0 };
    car.stunted = ok ? kind : 'no'; // (main.js says so)
  }

  updateCloak(car, dt) {
    if (!car.spec.stealth) return;
    car.charge = Math.max(0, Math.min(1, (car.charge ?? 1) + (car.cloaked ? -dt / CLOAK_TIME : dt / CLOAK_REST)));
    if (car.cloaked && (!car.charge || car.onGround)) car.cloaked = false;
    if (car.onGround) return;
    let low = false;
    const x = Math.floor(car.pos.x), z = Math.floor(car.pos.z), y = Math.floor(car.pos.y);
    for (let d = 1; d <= 9 && !low; d++) low = y - d < 0 || this.isSolid(x, y - d, z);
    car.gearUp = !(low && car.vel.y < 1);
  }

  // The Chinook: a helicopter anyone can fly. It goes the way you press (W/S, A/D), turns to where
  // you look, and Space and Shift take it up and down; let go of everything and it stops and
  // hovers. It lifts over things in its way, slows down by itself to land softly, and bumps don't
  // hurt it. autoland: coming down by itself (pressing any of those takes over again).
  flyEasy(car, dt, keys, aimYaw = car.h) {
    const s = car.spec, empty = this.empty(car), v = car.vel;
    car.rotorSpin = empty ? Math.max(0.78, car.rotorSpin - dt / 6) : Math.min(1, car.rotorSpin + dt / 1.6);
    const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), side = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    let up = (keys.has('Space') ? 1 : 0) - (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0);
    if (f || side || up) car.autoland = car.roping = false;
    if (empty && (up > 0 || f) && !(car.noGasT > 0)) {
      car.noGasT = 4;
      car.noGas = true;
    }
    car.noGasT = Math.max(0, (car.noGasT || 0) - dt);
    if (car.autoland) up = -1;
    const grounded = car.onGround, ready = car.rotorSpin > 0.7 && !empty;
    const lifting = grounded && ready && (up > 0 || f || side); // (off the ground first, then off you go)
    const fly = ready && !grounded ? 1 : 0, turbo = this.turbo || 1;

    // Turning to where you're looking, and the speed you're asking for.
    const off = Math.atan2(Math.sin(aimYaw - car.h), Math.cos(aimYaw - car.h));
    const wantRate = grounded ? 0 : Math.max(-1.3, Math.min(1.3, off * 2.4));
    car.yawRate += (wantRate - car.yawRate) * Math.min(1, 5 * dt);
    const turned = car.h + car.yawRate * dt;
    if (!vehicleBlocked(this.isSolid, s, car.pos.x, car.pos.y, car.pos.z, turned, car.outline)) car.h = turned;
    else car.yawRate = 0;
    const sin = Math.sin(car.h), cos = Math.cos(car.h);
    const ahead = (f > 0 ? 21 : 10) * f * fly * turbo, across = 10 * side * fly;
    const wx = -sin * ahead + cos * across, wz = -cos * ahead - sin * across;
    const ease = Math.min(1, (f || side ? 1.3 : 2) * dt);
    v.x += (wx - v.x) * ease;
    v.z += (wz - v.z) * ease;

    // How far down it is to something: softly, softly.
    let room = 0;
    while (room < 8 && !vehicleBlocked(this.isSolid, s, car.pos.x, car.pos.y - room - 0.5, car.pos.z, car.h, car.outline)) room += 0.5;
    let wy = up > 0 ? 8 : up < 0 ? -Math.min(8, 0.8 + room * 1.1) : 0;
    if (empty) wy = -Math.min(4, 0.8 + room);
    if (lifting) wy = Math.max(wy, 4);
    // Something in the way ahead (a second from now)? Up and over it.
    const flat = Math.hypot(v.x, v.z);
    if (fly && flat > 1.5 && !car.autoland) {
      for (const t of [0.35, 0.8, 1.3]) {
        if (!vehicleBlocked(this.isSolid, s, car.pos.x + v.x * t, car.pos.y - 0.3, car.pos.z + v.z * t, car.h, car.outline)) continue;
        wy = Math.max(wy, 9);
        v.x *= Math.exp(-(2.2 - t) * dt);
        v.z *= Math.exp(-(2.2 - t) * dt);
        break;
      }
    } else if (fly && (f || side) && flat < 1.5 && vehicleBlocked(this.isSolid, s, car.pos.x + wx * 0.12, car.pos.y, car.pos.z + wz * 0.12, car.h, car.outline)) wy = Math.max(wy, 7); // (right up against it)
    v.y += (wy - v.y) * Math.min(1, 3.5 * dt);
    if (grounded && wy <= 0) v.y = Math.min(0, v.y);

    // Move (one axis at a time: it slides along things, and just stops against them).
    for (const axis of ['x', 'z', 'y']) {
      const step = v[axis] * dt, was = car.pos[axis];
      if (!step) continue;
      car.pos[axis] += step;
      if (!(axis === 'y' && car.pos.y > WORLD.maxY + 36) && !this.blocked(s, car.pos.x, car.pos.y, car.pos.z, car.h, car.id, car.outline)) continue;
      car.pos[axis] = was;
      if (axis === 'y' && v.y < 0) for (let i = 0; i < 25 && !this.blocked(s, car.pos.x, car.pos.y - 0.02, car.pos.z, car.h, car.id, car.outline); i++) car.pos.y -= 0.02;
      v[axis] = 0;
    }
    car.onGround = this.blocked(s, car.pos.x, car.pos.y - 0.08, car.pos.z, car.h, car.id, car.outline) && v.y < 0.5;
    if (car.onGround) {
      v.x *= Math.exp(-6 * dt);
      v.z *= Math.exp(-6 * dt);
    }
    // It leans the way it's going, for looks (less near the ground, so its nose stays out of it).
    const fwd = -v.x * sin - v.z * cos, right = v.x * cos - v.z * sin;
    car.stickPitch = 0;
    const lean = car.onGround ? 0 : Math.min(1, room / 4);
    car.pitch += (-fwd * 0.013 * lean - car.pitch) * Math.min(1, 3 * dt);
    car.roll += ((-right * 0.022 + car.yawRate * 0.15) * lean - car.roll) * Math.min(1, 3 * dt);
    car.collective = 0.5 + v.y * 0.03;
    car.speed = Math.hypot(v.x, v.z);
    car.target.copy(car.pos);
    car.targetH = car.h;
    car.targetPitch = car.pitch;
    car.targetRoll = car.roll;
    return [];
  }

  // Skateboards and BMX bikes: push off (W), brake (S), steer (A/D). Ride up a ramp (the Stairs
  // block, the way it goes up) fast enough and you fly off the top. In the air A and D spin you
  // round, and Space does a flip; land facing the way you're going (or backwards!) for a trick,
  // or wobble off (a bail). Ramps are only ramps to these: they ride over the stairs' steps.
  driveSkate(car, dt, keys) {
    const s = car.spec, events = [];
    const throttle = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), steerIn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    const max = s.maxSpeed * (this.turbo || 1);
    const free = (x, y, z, h) => !this.skateBlocked(s, x, y, z, h, car.id, car.outline);
    car.gear = 1;
    car.rpm = Math.min(1, Math.abs(car.speed) / max);
    car.braking = throttle < 0 && car.speed > 0.2;
    car.reversing = false;
    car.load = 0;
    if (car.air) {
      // Flying! Spin (A/D) and flip (Space); you keep going the way you took off.
      const a = car.air;
      a.t += dt;
      const turn = steerIn * 7 * dt;
      car.h += turn;
      a.spin += turn;
      if (keys.has('Space') && a.flip === null) a.flip = 0;
      if (a.flip !== null && a.flip < 1) {
        a.flip = Math.min(1, a.flip + dt / 0.45);
        car.roll = a.flip * Math.PI * 2;
        if (a.flip >= 1) {
          a.flips++;
          a.flip = null;
          car.roll = 0;
        }
      }
      const nx = car.pos.x - Math.sin(a.dirH) * car.speed * dt, nz = car.pos.z - Math.cos(a.dirH) * car.speed * dt;
      if (free(nx, car.pos.y, nz, car.h)) {
        car.pos.x = nx;
        car.pos.z = nz;
      } else car.speed *= -0.3;
      this.fall(car, dt, events);
      if (car.vy === 0 && a.t > 0.1) {
        // Down! A trick, if you landed it.
        car.air = null;
        const off = Math.atan2(Math.sin(car.h - a.dirH), Math.cos(car.h - a.dirH));
        const half = Math.round(Math.abs(a.spin) / Math.PI), backwards = Math.abs(Math.abs(off) - Math.PI) < 0.75;
        const clean = (Math.abs(off) < 0.75 || backwards) && a.flip === null;
        car.roll = 0;
        car.h = a.dirH;
        if (!clean) {
          car.speed *= 0.2;
          events.push({ type: 'bail' });
        } else {
          const spin = half * 180, flips = a.flips;
          const name = `${spin ? `${spin} ` : ''}${flips ? (flips > 1 ? `Double ${s.name === 'BMX Bike' ? 'Flip' : 'Kickflip'}` : s.name === 'BMX Bike' ? 'Flip' : 'Kickflip') : spin ? 'Spin' : 'Ollie'}${backwards ? ' Fakie' : ''}`;
          events.push({ type: 'trick', name, spin, flips, points: 50 + spin + flips * 250 });
        }
      }
      return events;
    }
    // Rolling along.
    if (throttle > 0) car.speed = Math.min(max, car.speed + s.accel * dt);
    else if (throttle < 0) car.speed = car.speed > 0 ? Math.max(0, car.speed - s.accel * 2 * dt) : Math.max(-3, car.speed - s.accel * 0.5 * dt);
    else car.speed -= car.speed * Math.min(1, 0.6 * dt);
    if (Math.abs(car.speed) < 0.05 && !throttle) car.speed = 0;
    car.steer += (steerIn * 0.7 - car.steer) * Math.min(1, 8 * dt);
    const newH = car.h + (car.speed * Math.tan(car.steer)) / (s.length * 0.9) * dt;
    const nx = car.pos.x - Math.sin(newH) * car.speed * dt, nz = car.pos.z - Math.cos(newH) * car.speed * dt;
    if (free(nx, car.pos.y, nz, newH)) {
      car.pos.x = nx;
      car.pos.z = nz;
      car.h = newH;
    } else {
      if (this.lastHit) events.push(...this.collide(car, this.lastHit));
      car.speed = -Math.sign(car.speed) * Math.min(1, Math.abs(car.speed) * 0.2);
    }
    // Up a ramp? Then off you fly.
    const cx = Math.floor(car.pos.x), cy = Math.floor(car.pos.y + 0.1), cz = Math.floor(car.pos.z), v = this.world.get(cx, cy, cz);
    if (blockId(itemOf(v)) === STAIRS && car.vy === 0 && car.speed > 3) {
      const rise = STAIR_RISE[blockMeta(itemOf(v)) & 3], along = -Math.sin(car.h) * rise[0] - Math.cos(car.h) * rise[1];
      if (along > 0.6) {
        car.pos.y = cy + 1;
        car.vy = 6 + car.speed * 0.45 * (this.bigAir ? 1.25 : 1);
        car.air = { t: 0, spin: 0, flip: null, flips: 0, dirH: car.h };
        events.push({ type: 'launch' });
        return events;
      }
    }
    this.fall(car, dt, events);
    if (car.vy < -1 && !car.air) car.air = { t: 0.1, spin: 0, flip: null, flips: 0, dirH: car.h }; // (rolled off an edge: airborne too)
    this.checkStuck(car, dt, throttle);
    car.target.copy(car.pos);
    car.targetH = car.h;
    return events;
  }

  // Like blocked(), but a skateboard or a bike rides over ramps (Stairs) rather than into them.
  skateBlocked(spec, x, y, z, h, ignoreId, points) {
    this.lastHit = null;
    const solid = (bx, by, bz) => blockId(itemOf(this.world.get(bx, by, bz))) !== STAIRS && this.isSolid(bx, by, bz);
    if (vehicleBlocked(solid, spec, x, y, z, h, points || outlinePoints(spec))) return true;
    return this.vehicleInWay(spec, x, y, z, h, ignoreId);
  }

  // Boats: the throttle pushes you along and the water slows you down (there are no brakes,
  // just throttle back or reverse). You slide a little sideways in turns, and the rudder
  // works better the faster you go. The shore stops you: you can't drive out of the water.
  sail(car, dt, keys) {
    const s = car.spec, events = [];
    const throttle = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const steerIn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    const boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const health = 0.55 + 0.45 * (car.hp / MAX_HP);
    const wet = afloat(this.isWater, s, car.pos.x, car.pos.y, car.pos.z, car.h);
    const f = this.fwd(car), side = new THREE.Vector3(-f.z, 0, f.x);
    let along = car.vel.dot(f), across = car.vel.dot(side);
    const max = (wet ? s.maxSpeed * (boost ? 1.25 : 1) : 1.5) * health;
    if (throttle > 0 && along < max) along += s.accel * (boost ? 1.3 : 1) * health * dt;
    else if (throttle < 0 && along > -4) along -= s.accel * 0.6 * dt;
    along *= Math.exp(-(throttle ? 0.15 : 0.55) * dt); // water drag
    across *= Math.exp(-2.2 * dt); // the hull resists sliding sideways, but not completely
    if (!wet) along = Math.max(-1.5, Math.min(1.5, along)); // stranded on land: just scraping along
    car.steer += (steerIn * 0.5 - car.steer) * Math.min(1, 4 * dt);
    const rudder = 0.35 + Math.min(1, Math.abs(along) / 6) * 0.85;
    car.yawRate += (car.steer * rudder * 1.6 * (along < -0.3 ? -1 : 1) - car.yawRate) * Math.min(1, 2.5 * dt);
    const newH = car.h + car.yawRate * dt;
    // The velocity keeps pointing where it was going while the bow turns: that's the drift.
    car.vel.copy(f).multiplyScalar(along).addScaledVector(side, across);
    car.speed = along;
    car.rpm = 0.18 + 0.82 * Math.min(1, Math.abs(along) / s.maxSpeed);
    car.load = throttle ? 1 : 0;
    car.braking = car.reversing = false;

    const nx = car.pos.x + car.vel.x * dt, nz = car.pos.z + car.vel.z * dt;
    const stillWet = !wet || afloat(this.isWater, s, nx, car.pos.y, nz, newH);
    if (stillWet && !this.blocked(s, nx, car.pos.y, nz, newH, car.id, car.outline)) {
      car.pos.x = nx;
      car.pos.z = nz;
      car.h = newH;
    } else if (stillWet && this.lastHit) {
      events.push(...this.collide(car, this.lastHit));
    } else {
      // Ran into the shore (or a dock): bump, and bounce back a little.
      const impact = car.vel.length();
      if (impact > 2.5) events.push({ type: 'bump', power: Math.min(1, impact / 15) });
      if (impact > 8) events.push({ type: 'damage', amount: (impact - 8) * 3, impact: [0, 0.3, -s.length / 2] });
      car.vel.multiplyScalar(-Math.min(0.25, 1 / Math.max(1, impact))); // (a small bounce, never a big one)
      car.yawRate *= 0.5;
      if (!this.blocked(s, car.pos.x, car.pos.y, car.pos.z, newH, car.id, car.outline) && (!wet || afloat(this.isWater, s, car.pos.x, car.pos.y, car.pos.z, newH))) car.h = newH;
    }
    // Riding on the water: the bow lifts with speed, it leans a little into turns, and the
    // waves rock it gently.
    const t = performance.now() / 1000, speedK = Math.min(1, Math.abs(along) / s.maxSpeed);
    car.pitch = speedK * 0.09 + Math.sin(t * 1.9 + car.id) * 0.015 * (1 - speedK * 0.5);
    car.roll = -car.yawRate * 0.12 + Math.sin(t * 1.3 + car.id * 2) * 0.02;
    this.hitPeople(car, events);
    car.target.copy(car.pos);
    car.targetH = car.h;
    car.targetPitch = car.pitch;
    car.targetRoll = car.roll;
    return events;
  }

  // A boat nobody's driving that got knocked: it drifts and slowly stops (and can't leave the water).
  driftBoat(car, dt) {
    const s = car.spec;
    car.vel.add(car.push);
    car.push.set(0, 0, 0);
    car.vel.multiplyScalar(Math.exp(-0.8 * dt));
    car.yawRate = (car.yawRate || 0) * Math.exp(-1.5 * dt);
    const nx = car.pos.x + car.vel.x * dt, nz = car.pos.z + car.vel.z * dt, nh = car.h + car.yawRate * dt;
    if (afloat(this.isWater, s, nx, car.pos.y, nz, nh) && !this.blocked(s, nx, car.pos.y, nz, nh, car.id, car.outline)) {
      car.pos.x = nx;
      car.pos.z = nz;
      car.h = nh;
    } else {
      car.vel.multiplyScalar(-0.3);
    }
    if (car.vel.lengthSq() < 0.01) {
      car.vel.set(0, 0, 0);
      car.loose = false;
      car.settled = true;
    }
    car.target.copy(car.pos);
    car.targetH = car.h;
    return [];
  }

  driveCar(car, dt, keys) {
    const s = car.spec;
    let throttle = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    // Out of gas: the engine's dead. You can still steer and brake while you roll to a stop.
    const empty = this.empty(car);
    car.noGasT = Math.max(0, (car.noGasT || 0) - dt);
    if (empty) {
      if (throttle > 0 && !car.noGasT) {
        car.noGasT = 4;
        car.noGas = true; // (the game says so)
      }
      throttle = throttle < 0 && car.speed > 0.2 ? -1 : 0;
    }
    const steerIn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    const boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const max = s.maxSpeed * (boost ? 1.3 : 1) * (this.turbo || 1); // (the Speed Club's turbo)
    const events = [];
    const health = 0.55 + 0.45 * (car.hp / MAX_HP); // wrecked cars are sluggish

    // Automatic gearbox: 1st revs up slowly from a stop, shifts to 2nd at high revs,
    // and drops into overdrive (3rd) once you're near top speed. Gear 0 is reverse.
    car.shiftT = Math.max(0, car.shiftT - dt);
    car.stopTimer = Math.max(0, (car.stopTimer || 0) - dt);
    car.braking = false;
    const fwd = Math.max(0, car.speed);
    if (car.gear > 0) {
      const upshift = car.gear === 1 ? rpmIn(s, 1, fwd) > 0.93 : car.gear === 2 && fwd > s.maxSpeed * 0.93;
      if (upshift && throttle > 0 && !car.shiftT) {
        car.gear++;
        car.shiftT = 0.3;
        events.push({ type: 'shift' });
      } else if (car.gear === 3 && fwd < s.maxSpeed * 0.7 || car.gear === 2 && fwd < gearTop(s, 1) * 0.6) {
        car.gear--;
        if (throttle > 0) events.push({ type: 'shift' });
      }
      car.rpm = rpmIn(s, car.gear, fwd);
    } else {
      car.rpm = IDLE_RPM + (1 - IDLE_RPM) * Math.min(1, -car.speed / 7);
    }
    // Getting going takes effort: in 1st the pull builds up as the revs rise.
    const firstFrac = Math.min(1, fwd / gearTop(s, 1));
    const gearPull = car.gear === 1 ? 0.25 + 0.4 * firstFrac : car.gear === 2 ? 0.8 : car.gear === 3 ? 0.35 : 0.7;
    const pull = s.accel * gearPull * health * (car.shiftT > 0 ? 0.1 : 1) * (boost ? 1.35 : 1);

    // Changing direction: brake to a stop, wait a moment (shifting), then go the other way.
    const brakeTo0 = rate => {
      const before = car.speed;
      car.speed -= Math.sign(car.speed) * rate * dt;
      if (Math.sign(car.speed) !== Math.sign(before)) car.speed = 0;
      car.braking = true;
    };
    if (throttle < 0 && car.gear !== 0) {
      if (car.speed > 0.2) {
        brakeTo0(s.accel * 2.5);
        car.stopTimer = 0.6;
      } else {
        car.speed = 0;
        car.braking = true;
        if (!car.waiting) car.stopTimer = Math.max(car.stopTimer, 0.35);
        car.waiting = true;
        if (car.stopTimer <= 0) {
          car.gear = 0; // into reverse: the reverse lights come on
          car.waiting = false;
          events.push({ type: 'shift' });
        }
      }
    } else if (throttle > 0 && car.gear === 0) {
      if (car.speed < -0.2) {
        brakeTo0(s.accel * 2.5);
        car.stopTimer = 0.4;
      } else {
        car.speed = 0;
        car.braking = true;
        if (!car.waiting) car.stopTimer = Math.max(car.stopTimer, 0.25);
        car.waiting = true;
        if (car.stopTimer <= 0) {
          car.gear = 1;
          car.waiting = false;
          events.push({ type: 'shift' });
        }
      }
    } else {
      car.waiting = false;
      // (Rolling the wrong way, say after bumping into something: the gas stops that first, quickly.)
      if (throttle > 0 && car.speed < 0) car.speed = Math.min(0, car.speed + s.accel * 3 * dt);
      else if (throttle < 0 && car.speed > 0) car.speed = Math.max(0, car.speed - s.accel * 3 * dt);
      else if (throttle > 0) car.speed += pull * dt;
      else if (throttle < 0) car.speed -= s.accel * 0.7 * dt; // reversing
      else car.speed -= car.speed * Math.min(1, 1.2 * dt);
    }
    if (keys.has('Space') && Math.abs(car.speed) > 0.05) {
      car.speed -= car.speed * Math.min(1, 5 * dt);
      car.braking = true;
    }
    // Speed pads: driving over one the way its arrows point gives you a big boost.
    const pad = this.world.get(Math.floor(car.pos.x), Math.floor(car.pos.y + 0.05), Math.floor(car.pos.z));
    const padDef = BLOCKS[blockId(itemOf(pad))]?.speedPad ? itemOf(pad) : BLOCKS[blockId(floorOf(pad))]?.speedPad ? floorOf(pad) : 0;
    if (padDef) {
      const a = (blockMeta(padDef) & 3) * Math.PI / 2;
      const along = -Math.sin(car.h) * Math.sin(a) - Math.cos(car.h) * Math.cos(a);
      if (along > 0.5 && car.speed > -1) {
        if (!car.boostT) events.push({ type: 'boost' });
        car.boostT = 1.2;
      }
    }
    car.boostT = Math.max(0, (car.boostT || 0) - dt);
    let limit = max;
    if (car.boostT > 0) {
      limit = Math.max(max, s.maxSpeed * 1.8);
      if (car.speed < limit) car.speed = Math.min(limit, car.speed + s.accel * 3 * dt);
    } else if (car.speed > max) {
      // After a boost, slow back down to normal top speed gently.
      car.speed = Math.max(max, car.speed - s.accel * 1.5 * dt);
      limit = car.speed;
    }
    car.speed = Math.max(-7, Math.min(limit, car.speed));
    if (Math.abs(car.speed) < 0.05 && !throttle) car.speed = 0;
    car.load = throttle !== 0 && !car.braking && !empty ? 1 : 0;
    car.reversing = car.gear === 0;

    car.steer += (steerIn * 0.6 - car.steer) * Math.min(1, 6 * dt);
    const steer = car.steer * (1 - 0.45 * Math.min(1, Math.abs(car.speed) / s.maxSpeed));
    const newH = car.h + (car.speed * Math.tan(steer) / (s.length * (s.turn ?? 0.62))) * dt; // (turn: the buses' and the RV's, tighter)

    // Any sideways shove from a crash becomes a skid that the tires quickly stop.
    const f0 = this.fwd(car);
    car.speed += car.push.dot(f0);
    car.push.addScaledVector(f0, -car.push.dot(f0)).multiplyScalar(Math.exp(-5 * dt));

    const nx = car.pos.x - Math.sin(newH) * car.speed * dt + car.push.x * dt;
    const nz = car.pos.z - Math.cos(newH) * car.speed * dt + car.push.z * dt;
    if (!this.blocked(s, nx, car.pos.y, nz, newH, car.id, car.outline)) {
      car.pos.x = nx;
      car.pos.z = nz;
      car.h = newH;
    } else if (s.climb && car.vy <= 0 && !this.lastHit && !this.blocked(s, nx, car.pos.y + 1.05, nz, newH, car.id, car.outline)) {
      // Monster trucks can climb up one block.
      car.pos.set(nx, Math.floor(car.pos.y + 1.05), nz);
      car.h = newH;
      car.speed *= 0.8;
    } else if (this.lastHit) {
      // Hit another vehicle: momentum is shared between the two.
      events.push(...this.collide(car, this.lastHit));
    } else {
      const impact = Math.abs(car.speed);
      if (impact > 4) events.push({ type: 'bump', power: Math.min(1, impact / 20) });
      // Hitting walls hard damages the car.
      if (impact > 7) {
        const front = car.speed > 0 ? -1 : 1;
        events.push({ type: 'damage', amount: (impact - 7) * 3, impact: [0, s.ride + s.bodyH * 0.6, front * s.length / 2] });
      }
      // A little bounce back (not much, however hard you hit), so you can soon drive on again.
      car.speed = -Math.sign(car.speed) * Math.min(1.2, impact * 0.08);
      car.push.multiplyScalar(-0.15);
      if (!this.blocked(s, car.pos.x, car.pos.y, car.pos.z, newH, car.id, car.outline)) car.h = newH;
    }
    this.hitPeople(car, events);
    this.fall(car, dt, events);
    this.checkStuck(car, dt, throttle);
    car.target.copy(car.pos);
    car.targetH = car.h;
    return events;
  }

  // ---------- The Tunnel Borer (since v0.90) ----------
  // W and S drive it forward and back (slowly, slower still while it's digging, and slowest in
  // the rock further down), A and D turn it on the spot. Whatever earth its cutter runs into it
  // digs out as it goes, so it makes its own tunnel: 2 wide and 3 high (the cutter's a bit taller
  // than the borer, so there's room to walk). car.mode (G): 0 level, -1 sloping down, 1 sloping up.
  // It never digs anything above the ground, or anything built, or anybody else's land; if the
  // way's blocked when sloping it carries on level, and when it can't go on at all, its cutter
  // grinds. Up top it drives like a little tractor (and climbs one block). cars.canDig(x, z) says
  // whose land it is; cars.onBore(cells) hears what it dug.
  boreCell(x, y, z) {
    const w = this.world;
    if (offMap(x, z) || x > ISLE_SIDE) return BORE_STOP;
    if (y >= 0) return w.vehicleSolid(x, y, z) ? BORE_STOP : BORE_OPEN;
    if (w.openBelow(x, y, z)) return isSolidBlock(w.get(x, y, z)) ? BORE_STOP : BORE_OPEN;
    if (!w.digger || !this.canDig?.(x, z) || !borable((a, b, c) => w.get(a, b, c), x, y, z)) return BORE_STOP;
    return BORE_DIG;
  }

  // Can the borer be at (x, y, z) facing h? null if not; otherwise the cells it would have to dig
  // out first. Its body has to fit (digging if need be); the top of the cutter, above that, digs
  // whatever it can.
  borePlan(car, x, y, z, h, dig = true) {
    const s = car.spec, out = [];
    const body = borerCells(s, x, y, z, h, s.height), top = Math.floor(y + s.height - 0.001);
    for (const [cx, cy, cz] of body) {
      const k = this.boreCell(cx, cy, cz);
      if (k === BORE_STOP || (k === BORE_DIG && !dig)) return null;
      if (k === BORE_DIG) out.push([cx, cy, cz]);
    }
    // (Not the grass, though: only the borer itself comes up through that.)
    if (dig) for (const [cx, cy, cz] of borerCells(s, x, y, z, h, BORER_CUT)) if (cy > top && cy <= TUNNEL_TOP && this.boreCell(cx, cy, cz) === BORE_DIG) out.push([cx, cy, cz]);
    if (this.vehicleInWay(s, x, y, z, h, car.id)) return null;
    return out;
  }

  driveBorer(car, dt, keys) {
    const s = car.spec, events = [];
    const throttle = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const turn = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    car.mode ??= 0;
    // Digging slows it down: earth, and the rock further down even more.
    const rock = car.pos.y < -0.5 && earthAt(Math.floor(car.pos.y)) === 'stone';
    car.digT = Math.max(0, (car.digT || 0) - dt);
    const top = car.digT > 0 ? (rock ? 1.0 : 1.6) : s.maxSpeed; // (still digging if it dug a moment ago)
    car.speed += (throttle * top * (throttle < 0 ? 0.7 : 1) - car.speed) * Math.min(1, dt * 3);
    if (!throttle && Math.abs(car.speed) < 0.05) car.speed = 0;
    car.steer += (turn * 0.5 - car.steer) * Math.min(1, dt * 6);
    car.tokens = Math.min(BORE_BURST, (car.tokens ?? BORE_BURST) + BORE_RATE * dt);
    const x = car.pos.x, y = car.pos.y, z = car.pos.z, h = car.h;
    const dist = car.speed * dt, nh = h + turn * 1.1 * dt;
    const nx = x - Math.sin(nh) * dist, nz = z - Math.cos(nh) * dist;
    // Sloping: down (or up) as it goes forward, back the other way in reverse. Never up out of the
    // ground into the air: up top it's level.
    let dy = car.mode * dist * BORE_SLOPE;
    if (dy > 0) dy = Math.max(0, Math.min(dy, -y));
    if (y + dy < TUNNEL_BOTTOM) dy = Math.min(0, TUNNEL_BOTTOM - y); // (the bedrock)
    const tries = [[nx, y + dy, nz, nh]];
    if (dy) tries.push([nx, y, nz, nh], [x, y + dy, z, nh]); // (then level; then straight down, or up, where it is)
    if (y > -0.01 && dist) tries.push([nx, Math.floor(y + 0.01) + 1, nz, nh]); // (up top: up one block)
    if (turn && dist) tries.push([x, y, z, nh]);
    let moved = false;
    if (dist || turn) {
      for (const [tx, ty, tz, th] of tries) {
        const plan = this.borePlan(car, tx, ty, tz, th);
        if (!plan) continue;
        if (plan.length > car.tokens && car.tokens < BORE_BURST) {
          moved = true; // (it's chewing through: it gets there in a moment)
          car.digT = 0.5;
          break;
        }
        if (plan.length) {
          car.tokens -= plan.length;
          car.digT = 0.5;
          this.onBore?.(plan, car);
        }
        car.pos.set(tx, ty, tz);
        car.h = th;
        moved = true;
        car.sloping = ty !== y && ty < 0;
        break;
      }
    }
    car.boreGrind = Math.max(0, (car.boreGrind || 0) - dt);
    if (!moved && (dist || turn)) {
      car.speed = 0;
      car.sloping = false;
      if (!car.boreGrind) {
        car.boreGrind = 0.6;
        const [gx, gy, gz] = toWorld([0, s.height / 2, -s.length / 2 - 0.2], car.pos.x, car.pos.y, car.pos.z, car.h);
        events.push({ type: 'grind', at: [gx, gy, gz] });
      }
    }
    if (!dist) car.sloping = false;
    // Level (or up top): it settles down onto whatever's under it (into a hole, down a tunnel).
    if (!car.sloping) this.settleBorer(car, dt);
    car.pitch += ((car.sloping ? car.mode * 0.4 : 0) - car.pitch) * Math.min(1, dt * 5);
    car.roll = 0;
    car.braking = !throttle && Math.abs(car.speed) > 0.2;
    car.reversing = car.speed < -0.05;
    car.gear = car.reversing ? 0 : 1;
    car.rpm = IDLE_RPM + (1 - IDLE_RPM) * Math.min(1, Math.abs(car.speed) / s.maxSpeed * 0.7 + (car.digT > 0 ? 0.35 : 0));
    car.load = throttle ? 1 : 0;
    car.target.copy(car.pos);
    car.targetH = car.h;
    return events;
  }

  // Down onto whatever's under it (gently: it's on tracks).
  settleBorer(car, dt) {
    const s = car.spec, y = car.pos.y, floor = Math.floor(y + 0.001);
    const feet = borerCells(s, car.pos.x, floor, car.pos.z, car.h, 0.5);
    const resting = y - floor < 0.002 && feet.some(([cx, , cz]) => this.world.isSolid(cx, floor - 1, cz));
    if (resting) {
      car.pos.y = floor;
      return;
    }
    const to = Math.max(y - 4 * dt, y - floor > 0.002 ? floor : floor - 1);
    if (this.borePlan(car, car.pos.x, to, car.pos.z, car.h, false)) car.pos.y = to;
  }

  // If you're pressing the gas but the car hasn't really moved (its corner is caught
  // on the corner of something), slide it gently to a nearby spot where it can drive.
  checkStuck(car, dt, throttle) {
    const s = car.spec;
    if (car.unstick) {
      const u = car.unstick;
      const k = Math.min(dt / u.duration, 1 - u.done);
      const x = car.pos.x + u.dx * k, z = car.pos.z + u.dz * k, h = car.h + u.dh * k;
      if (!this.blocked(s, x, car.pos.y, z, h, car.id, car.outline)) {
        car.pos.set(x, car.pos.y, z);
        car.h = h;
      }
      u.done += k;
      if (u.done >= 1) car.unstick = null;
      return;
    }
    car.stuckCheck = (car.stuckCheck || 0) + dt;
    if (car.stuckCheck < 0.4) return;
    const moved = car.stuckFrom ? Math.hypot(car.pos.x - car.stuckFrom.x, car.pos.z - car.stuckFrom.z) : 1;
    car.stuckCheck = 0;
    car.stuckFrom = car.pos.clone();
    if (!throttle || moved > 0.15 || car.vy !== 0) return;
    const f = this.fwd(car).multiplyScalar(throttle > 0 ? 1 : -1);
    const side = new THREE.Vector3(-f.z, 0, f.x);
    const tries = [];
    for (const m of [0.12, 0.25, 0.4, 0.6, 0.85])
      for (const sign of [1, -1]) {
        tries.push([side.x * m * sign, side.z * m * sign, 0]);
        tries.push([side.x * m * sign, side.z * m * sign, 0.06 * sign]);
      }
    for (const dh of [0.08, -0.08, 0.16, -0.16]) tries.push([0, 0, dh]);
    for (const [dx, dz, dh] of tries) {
      const x = car.pos.x + dx, z = car.pos.z + dz, h = car.h + dh;
      if (this.blocked(s, x, car.pos.y, z, h, car.id, car.outline)) continue;
      if (this.blocked(s, x + f.x * 0.4, car.pos.y, z + f.z * 0.4, h, car.id, car.outline)) continue;
      car.unstick = { dx, dz, dh, duration: 0.3, done: 0 };
      return;
    }
  }

  // ---------- Getting un-stuck (since v0.78) ----------
  // Every vehicle: if you're trying to go and it can't move at all (not forward, not back, not
  // turning; for a helicopter not up or any way at all), or it's sitting inside something (a
  // block built into it, another car), then after a moment it pops out to the nearest open spot
  // that fits it (solid ground for cars, open water for boats, open air for helicopters), with a
  // sparkle (the same way it would come back if it were lost). Just driving into a wall doesn't count (you can back away), and nor does being out
  // of gas or a helicopter sitting on the ground (it can't move till it lifts off anyway).
  rescue(car, dt, keys, events) {
    car.rescueT = (car.rescueT || 0) + dt;
    if (car.rescueT < 0.25) return;
    const step = car.rescueT;
    car.rescueT = 0;
    const s = car.spec, heli = s.flying && !s.plane;
    const go = keys.has('KeyW') || keys.has('KeyS');
    const trying = !this.empty(car) && (heli ? keys.has('Space') || (!car.onGround && (go || keys.has('KeyA') || keys.has('KeyD'))) : go);
    // Pressing to go but not getting anywhere, with another vehicle in the way: after a second,
    // through it you go (since v0.79).
    const from = car.rescueFrom, moved = from ? car.pos.distanceTo(from) : 1;
    car.rescueFrom = car.pos.clone();
    const hit = car.vehicleHit, now = performance.now();
    if (trying && moved < 0.1 && hit && now - hit.at < 500 && !NO_GHOST.has(car.kind)) {
      car.pushingFor = (car.pushingFor || 0) + step;
      if (car.pushingFor >= 1) {
        (car.passing ??= new Map()).set(hit.id, now + 2000);
        car.pushingFor = 0;
      }
    } else car.pushingFor = 0;
    const inside = this.blockHit(car, car.pos.x, car.pos.y, car.pos.z, car.h); // (in a block: vehicles it overlaps it just goes through)
    // Wedged (since v1.15): pressing to go for a few seconds and it's not got a block away from
    // where it was (just shuffling about), and it can't get a vehicle-length forward or back any
    // way. Just driving into a wall doesn't count: it can back away.
    if (!trying || !car.stillAt || car.pos.distanceTo(car.stillAt) > 1) {
      car.stillAt = car.pos.clone();
      car.stillFor = 0;
    } else car.stillFor += step;
    const wedged = car.stillFor >= 2.5 && !this.canLeave(car);
    if (!inside && !wedged && !(trying && this.trapped(car))) {
      car.trappedFor = 0;
      return;
    }
    car.trappedFor = (car.trappedFor || 0) + step;
    if (car.trappedFor < (s.noDamage ? 0.5 : 1.5)) return; // (small rides: sooner)
    car.trappedFor = 0;
    const spot = this.freeSpot(car);
    if (!spot) return;
    this.placeAt(car, spot);
    events.push({ type: 'freed' });
  }

  // Puts it down at a spot, standing still.
  placeAt(car, spot) {
    car.pos.set(spot.x, spot.y, spot.z);
    car.h = spot.h;
    car.speed = 0;
    car.vy = 0;
    car.vel?.set(0, 0, 0);
    car.push?.set(0, 0, 0);
    car.unstick = null;
    car.air = null;
    car.target?.copy(car.pos);
    car.targetH = car.h;
    car.trappedFor = car.pushingFor = car.stillFor = 0;
  }

  // ---------- The 🆘 button (since v1.14) ----------
  // Wherever it's wedged (in a corner, half up a wall, nose-down in a hole, an airplane on a
  // roof), out it pops to the nearest open spot with room to drive off: ground (or water for a
  // boat) under it, nothing in the way for a vehicle-length ahead (an airplane: a whole takeoff
  // run, down on the ground), facing whichever way is clearest. True if it found somewhere.
  forceFree(car) {
    const spot = (car.spec.plane && this.runwaySpot(car)) || this.escapeSpot(car, car.spec.plane ? 64 : 16) || this.freeSpot(car); // (nowhere roomy: just somewhere it fits)
    if (!spot) return false;
    this.placeAt(car, spot);
    return true;
  }

  // An airplane goes back to the airport (since v1.15): at the nearer end of the runway, nose
  // pointing down it, ready to take off with nothing in the way (even taking off in the middle
  // of town, it'd fly into a building).
  runwaySpot(car) {
    const r = this.airport?.runway;
    if (!Array.isArray(r) || r.length < 4 || !r.every(Number.isFinite)) return null;
    const [x0, z0, x1, z1] = r, len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 20) return null;
    const others = [...this.list.values()].filter(o => o.id !== car.id && !o.aboard).map(o => o.pos);
    const ends = [[x0, z0, x1, z1], [x1, z1, x0, z0]];
    const near = Math.hypot(car.pos.x - x0, car.pos.z - z0) < Math.hypot(car.pos.x - x1, car.pos.z - z1);
    if (!near) ends.reverse();
    for (const [ax, az, bx, bz] of ends) {
      const dx = (bx - ax) / len, dz = (bz - az) / len, h = Math.atan2(-dx, -dz);
      for (const inset of [6, 12, 18, 24]) {
        const x = ax + dx * inset, z = az + dz * inset;
        for (const y of [0, 1]) if (this.roomy(car, x, y, z, h, this.runNeeded(car), others)) return { x, y, z, h };
      }
    }
    return null;
  }

  // How far ahead has to be clear for it to really get going (since v1.15): a vehicle-length,
  // or for an airplane, the run it needs to take off (from its top speed on the ground and
  // its pull, with some to spare).
  runNeeded(car) {
    const s = car.spec, len = Math.max(2, Math.ceil(s.length || 4));
    const f = s.flight;
    return s.plane && f ? len + Math.ceil(((f.rotate * f.rotate) / (2 * f.thrust)) * 2.2) : len;
  }

  // Can it drive (or take off) from there: not in a block, not boxed in, something under it,
  // no other vehicle on top of it, and clear for `run` blocks straight ahead?
  roomy(car, x, y, z, h, run, others) {
    const s = car.spec, heli = s.flying && !s.plane;
    if (this.blockHit(car, x, y, z, h) || this.trappedAt(car, x, y, z, h)) return false;
    if (s.boat ? !afloat(this.isWater, s, x, y, z, h) : !heli && !this.standsOn(car, x, y, z, h)) return false;
    if (others.some(o => Math.abs(o.x - x) < 3.5 && Math.abs(o.z - z) < 3.5 && Math.abs(o.y - y) < 2.5)) return false;
    if (heli) return true;
    const sx = -Math.sin(h), sz = -Math.cos(h);
    for (let d = 1; d <= run; d++) {
      const nx = x + sx * d, nz = z + sz * d;
      if (this.blockHit(car, nx, y, nz, h)) return false;
      // (and the ground keeps going: not off the edge of a roof, or onto land for a boat)
      if (s.boat ? !afloat(this.isWater, s, nx, y, nz, h) : y > 0.01 && d % 2 === 0 && !this.isSolid(Math.floor(nx), y - 1, Math.floor(nz))) return false;
    }
    return true;
  }

  // Is there ground under all of it (its middle and four corners)? Not perched on top of a
  // wall, half over the edge.
  standsOn(car, x, y, z, h) {
    if (y <= 0.01) return true;
    const s = car.spec, w = (s.width || 2) / 3, l = (s.length || 4) / 3, fy = Math.floor(y) - 1;
    for (const [px, pz] of [[0, 0], [-w, -l], [w, -l], [-w, l], [w, l]]) {
      const [wx, , wz] = toWorld([px, 0, pz], x, y, z, h);
      if (!this.isSolid(Math.floor(wx), fy, Math.floor(wz))) return false;
    }
    return true;
  }

  // The nearest roomy spot, a little way out, up to maxR blocks away (further out it looks
  // every other block). An airplane looks only down on the ground (it can't take off from a
  // rooftop), anything else at about the height it's at.
  escapeSpot(car, maxR) {
    const s = car.spec, heli = s.flying && !s.plane, run = this.runNeeded(car);
    const { x: x0, y: y0, z: z0 } = car.pos;
    const others = [...this.list.values()].filter(o => o.id !== car.id && !o.aboard).map(o => o.pos);
    const base = Math.round(y0);
    const heights = heli ? [y0] : s.plane ? [...new Set([0, base])] : [base, base + 1, base - 1, base + 2];
    const turns = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
    for (let r = 1; r <= maxR; r += r < 16 ? 1 : 2)
      for (let dx = -r; dx <= r; dx += r < 16 ? 1 : 2)
        for (let dz = -r; dz <= r; dz += r < 16 ? 1 : 2) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const x = x0 + dx, z = z0 + dz;
          for (const y of heights)
            for (const t of turns) {
              const h = car.h + t;
              if (this.roomy(car, x, y, z, h, run, others)) return { x, y, z, h };
            }
        }
    return null;
  }

  // Can it get a vehicle-length away from here, forward or back (straight or turning a little)?
  canLeave(car) {
    const s = car.spec, { x, y, z } = car.pos;
    if (s.flying && !s.plane) return !this.trapped(car);
    const open = (nx, nz, nh) => !this.blockHit(car, nx, y, nz, nh) && (!s.boat || afloat(this.isWater, s, nx, y, nz, nh));
    const reach = Math.max(3, s.length || 4); // (out of a box a bit bigger than it, too)
    for (const back of s.plane || s.skate ? [1] : [1, -1])
      for (const dh of [0, 0.3, -0.3]) {
        const h = car.h + dh;
        let ok = true;
        for (let d = 0.5; d <= reach && ok; d += 0.5) ok = open(x - Math.sin(h) * d * back, z - Math.cos(h) * d * back, h);
        if (ok) return true;
      }
    return false;
  }

  // Can it go anywhere from here? (A little way forward or back, straight or turning; a
  // helicopter: up, or any way along.) Only blocks count: other vehicles it just goes through.
  trapped(car) {
    return this.trappedAt(car, car.pos.x, car.pos.y, car.pos.z, car.h);
  }

  trappedAt(car, x, y, z, h) {
    const s = car.spec;
    const open = (nx, ny, nz, nh) => !this.blockHit(car, nx, ny, nz, nh) && (!s.boat || afloat(this.isWater, s, nx, ny, nz, nh));
    if (s.flying && !s.plane) {
      if (open(x, y + 0.4, z, h)) return false;
      return ![[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].some(([dx, dz]) => open(x + dx, y, z + dz, h));
    }
    // (Airplanes, skateboards and BMX bikes can't back up: S is just the brakes. So only going
    // forward counts for them.)
    for (const d of s.plane || s.skate ? [0.3] : [0.3, -0.3])
      for (const dh of [0, 0.2, -0.2]) if (open(x - Math.sin(h + dh) * d, y, z - Math.cos(h + dh) * d, h + dh)) return false;
    return true;
  }

  // Would it be in a block there? (Skateboards and bikes ride up ramps, so those don't count.)
  blockHit(car, x, y, z, h) {
    const s = car.spec;
    const solid = s.skate ? (bx, by, bz) => blockId(itemOf(this.world.get(bx, by, bz))) !== STAIRS && this.isSolid(bx, by, bz) : this.isSolid;
    return vehicleBlocked(solid, s, x, y, z, h, car.outline);
  }

  // The nearest spot where it fits (solid ground under it, or water for a boat) and can drive
  // away from.
  freeSpot(car) {
    const s = car.spec, { x, y, z } = car.pos, h = car.h;
    const ok = (nx, ny, nz, nh) => !this.blockHit(car, nx, ny, nz, nh) && !this.trappedAt(car, nx, ny, nz, nh);
    // First, close by: turned round (best for an airplane or a skateboard nose-in to a wall: they
    // can't reverse), or backed out a little at a time.
    const under = (nx, nz, nh) => (s.boat ? afloat(this.isWater, s, nx, y, nz, nh) : s.flying && !s.plane) || y <= 0.01 || this.isSolid(Math.floor(nx), Math.floor(y) - 1, Math.floor(nz));
    const tries = [[x, z, h + Math.PI], [x, z, h + Math.PI / 2], [x, z, h - Math.PI / 2]];
    for (const d of [0.5, 1, 1.5, 2, 3, 4, 6, 8]) tries.push([x + Math.sin(h) * d, z + Math.cos(h) * d, h], [x + Math.sin(h) * d, z + Math.cos(h) * d, h + Math.PI]);
    // (Only a spot with room to really drive off: since v1.15. Before, it could just turn it round
    // on the spot, still stuck.)
    const others0 = [...this.list.values()].filter(o => o.id !== car.id && !o.aboard).map(o => o.pos), run = this.runNeeded(car);
    for (const [nx, nz, nh] of tries) if (under(nx, nz, nh) && this.roomy(car, nx, y, nz, nh, run, others0)) return { x: nx, y, z: nz, h: nh };
    const near = this.escapeSpot(car, 12);
    if (near) return near;
    // Then further: the same search that finds a vehicle a place to (re)appear, from here and
    // from a vehicle-length back (only taking a spot this vehicle can really drive from).
    const others = [...this.list.values()].filter(o => o.id !== car.id && !o.aboard).map(o => ({ x: o.pos.x, y: o.pos.y, z: o.pos.z }));
    for (const back of [0, s.length || 4, 2 * (s.length || 4)]) {
      const home = { x: x + Math.sin(h) * back, y: Math.round(y), z: z + Math.cos(h) * back, h };
      const spot = findVehicleSpot(this.isSolid, s, home, others, this.isWater);
      if (spot && ok(spot.x, spot.y, spot.z, spot.h)) return spot;
    }
    return null;
  }

  // Helicopter flight, a bit like the real thing: W/S move the stick forward and back, and the
  // helicopter stays tilted however far you've pushed it until you push it back to the middle
  // (it doesn't spring back by itself). A/D lean it sideways to slide, and that does ease back
  // to level when you let go (gently). Tilting is what moves you: the further you tilt, and the longer,
  // the faster you go, and you keep drifting until you tilt the other way. Space and Shift
  // climb and descend; let go of both and it holds its height. On the ground it sits level
  // and can't turn or tilt until it lifts off.
  fly(car, dt, keys, aimYaw = car.h) {
    const s = car.spec;
    const events = [];
    const health = 0.6 + 0.4 * (car.hp / MAX_HP);
    // The engine spools up when you get in. Out of gas, the rotor slowly winds down, just enough
    // to float you gently down to the ground (but not to fly).
    const empty = this.empty(car);
    car.rotorSpin = empty ? Math.max(0.78, car.rotorSpin - dt / 6) : Math.min(1, car.rotorSpin + dt / 3.5);
    const lift = car.rotorSpin ** 2;
    const grounded = car.onGround;

    // The stick: held keys keep tilting it further (up to a limit); let go and it stays put.
    car.stickPitch ??= 0;
    if (grounded) {
      car.stickPitch = 0;
    } else {
      const rate = TILT_RATE * dt;
      if (keys.has('KeyW')) car.stickPitch -= rate;
      if (keys.has('KeyS')) car.stickPitch += rate;
      car.stickPitch = Math.max(-MAX_TILT, Math.min(MAX_TILT * 0.8, car.stickPitch));
    }
    // A/D: lean that way while held, easing back to level when you let go.
    const strafeIn = grounded ? 0 : (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    car.pitch += (car.stickPitch - car.pitch) * Math.min(1, 6 * dt);

    // Steering follows the mouse: the nose turns smoothly toward where you're looking (once
    // you're off the ground). While turning it also leans into the turn like a bird, and the
    // tilted rotor pulls it into the curve, so faster flight means wider, swoopier turns.
    const flatSpeed = Math.hypot(car.vel.x, car.vel.z);
    const off = Math.atan2(Math.sin(aimYaw - car.h), Math.cos(aimYaw - car.h));
    const maxRate = grounded ? 0 : 1.5 * lift;
    const wantRate = Math.max(-maxRate, Math.min(maxRate, off * 2.6));
    car.yawRate = grounded ? 0 : car.yawRate + (wantRate - car.yawRate) * Math.min(1, 3 * dt);
    car.h += car.yawRate * dt;
    const turnBank = grounded ? 0 : car.yawRate * (0.06 + Math.min(flatSpeed, 15) / 15 * 0.2) * lift;
    car.roll += (strafeIn * STRAFE_LEAN * lift + turnBank - car.roll) * Math.min(1, STRAFE_EASE * dt);

    // Lift. Space and Shift work the collective as before; with neither held it holds its
    // height (making up for the tilt, and for any damage), so it only sinks very slowly.
    const up = keys.has('Space'), down = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const level = Math.max(0.55, Math.cos(car.pitch) * Math.cos(car.roll));
    const hover = Math.max(0.2, Math.min(1, (0.5 - car.vel.y * 0.05 - 0.004) / (level * health)));
    car.collective += ((up ? 1 : down ? 0.2 : hover) - car.collective) * Math.min(1, (up || down ? 1.6 : 4) * dt);
    if (empty) {
      car.collective = Math.min(car.collective, 0.42);
      if (up && !car.noGasT) {
        car.noGasT = 4;
        car.noGas = true;
      }
      car.noGasT = Math.max(0, (car.noGasT || 0) - dt);
    }
    const thrust = lift * car.collective * 2 * HELI_GRAVITY * health;
    const fwd = new THREE.Vector3(-Math.sin(car.h), 0, -Math.cos(car.h));
    car.vel.addScaledVector(fwd, thrust * Math.sin(-car.pitch) * dt);
    const left = new THREE.Vector3(-Math.cos(car.h), 0, Math.sin(car.h));
    car.vel.addScaledVector(left, thrust * Math.sin(car.roll) * dt);
    car.vel.y += (thrust * Math.cos(car.pitch) * Math.cos(car.roll) - HELI_GRAVITY) * dt;
    // Air drag: gentle at low speed (so you coast), stronger the faster you go.
    const drag = Math.exp(-(0.16 + 0.009 * flatSpeed) * dt);
    car.vel.x *= drag;
    car.vel.z *= drag;
    car.vel.y *= Math.exp(-0.9 * dt);
    if (empty) car.vel.y = Math.max(car.vel.y, -4); // (out of gas: a gentle float down, never a crash)
    // A little wind keeps you on your toes.
    const t = performance.now() / 1000;
    if (car.pos.y > 3) {
      car.vel.x += Math.sin(t * 0.3) * 0.25 * dt;
      car.vel.z += Math.cos(t * 0.23) * 0.25 * dt;
    }

    // Move one axis at a time so we can slide along walls and land on things.
    for (const axis of ['x', 'z', 'y']) {
      const step = car.vel[axis] * dt;
      if (!step) continue;
      const next = car.pos.clone();
      next[axis] += step;
      if (axis === 'y' && next.y > WORLD.maxY + 36) { // (well above the tallest towers)
        car.vel.y = Math.min(car.vel.y, 0);
        continue;
      }
      if (!this.blocked(s, next.x, next.y, next.z, car.h, car.id, car.outline)) {
        car.pos.copy(next);
        continue;
      }
      const speed = Math.abs(car.vel[axis]);
      if (axis === 'y' && car.vel.y < 0) {
        // Touchdown. Land gently or you'll damage the helicopter!
        if (speed > 8) events.push({ type: 'damage', amount: (speed - 8) * 5, impact: [0, 0, 0] });
        if (speed > 4) events.push({ type: 'land' });
        // Settle right down onto whatever we landed on.
        for (let i = 0; i < 25 && !this.blocked(s, car.pos.x, car.pos.y - 0.02, car.pos.z, car.h, car.id, car.outline); i++) car.pos.y -= 0.02;
        car.vel.y = 0;
      } else if (this.lastHit) {
        events.push(...this.collide(car, this.lastHit));
      } else {
        if (speed > 4) {
          events.push({ type: 'bump', power: Math.min(1, speed / 15) });
          events.push({ type: 'damage', amount: (speed - 4) * 4, impact: axis === 'y' ? [0, s.height, 0] : [0, 1.2, -s.length / 2] });
        }
        car.vel[axis] *= -0.3;
      }
    }
    // On the ground: skids grip.
    car.onGround = this.blocked(s, car.pos.x, car.pos.y - 0.08, car.pos.z, car.h, car.id, car.outline);
    if (car.onGround) {
      car.vel.x *= Math.exp(-5 * dt);
      car.vel.z *= Math.exp(-5 * dt);
      car.pitch *= Math.exp(-4 * dt);
      car.roll *= Math.exp(-4 * dt);
      car.yawRate = 0;
    }
    // Rotor strikes hurt.
    car.strikeTimer -= dt;
    if (car.strikeTimer <= 0 && car.rotorSpin > 0.3 && vehicleBlocked(this.isSolid, s, car.pos.x, car.pos.y, car.pos.z, car.h, car.rotorPts)) {
      car.strikeTimer = 0.5;
      car.vel.multiplyScalar(-0.4);
      events.push({ type: 'bump', power: 1 });
      events.push({ type: 'damage', amount: 14, impact: [0, s.height, 0] });
    }

    car.speed = Math.hypot(car.vel.x, car.vel.z);
    car.target.copy(car.pos);
    car.targetH = car.h;
    car.targetPitch = car.pitch;
    car.targetRoll = car.roll;
    return events;
  }

  // The airplane. Like a real one, it needs air flowing over its wings to fly:
  //  - W/S set the throttle (it stays where you leave it): the propeller pulls it along.
  //  - Down the runway it picks up speed; once it's going fast enough, Space lifts the nose and
  //    the wings lift it off (the faster it goes, the more they lift).
  //  - In the air, it turns toward where you're looking, leaning into the turn (A/D lean it more).
  //    Space pulls the nose up (climb), Shift pushes it down (dive); let go and it flies level.
  //  - Too slow in the air and it stalls: the wings stop lifting and the nose drops (dive to
  //    pick up speed again). Throttle right back on the ground (S) and it brakes.
  //  - Land gently: come down slowly, on the wheels. Hitting the ground (or anything) hard is a
  //    crash, and it blows up!
  flyPlane(car, dt, keys, aimYaw = car.h) {
    const P = planeFlight(car.spec), events = [];
    const health = 0.6 + 0.4 * (car.hp / MAX_HP);
    const empty = this.empty(car);
    car.throttle ??= 0;
    if (keys.has('KeyW')) car.throttle = Math.min(1, car.throttle + dt * 0.6);
    if (keys.has('KeyS')) car.throttle = Math.max(0, car.throttle - dt * 0.6);
    // (On the ground S is the brakes: the engine straight back to idle, and the wheel brakes on.)
    const braking = car.onGround && keys.has('KeyS') && !keys.has('KeyW');
    if (braking) car.throttle = 0;
    // (And taxiing: let go of W on the ground and the engine eases back to idle, so a tap of W
    // gives a gentle roll you can steer, instead of speeding up and up.)
    else if (car.onGround && !keys.has('KeyW')) car.throttle = Math.max(0, car.throttle - dt * 0.8);
    if (empty) {
      if (car.throttle > 0 && keys.has('KeyW') && !car.noGasT) {
        car.noGasT = 4;
        car.noGas = true;
      }
      car.noGasT = Math.max(0, (car.noGasT || 0) - dt);
      car.throttle = 0;
    }
    // The propeller spins up when you get in (and runs a little at idle).
    const want = empty ? 0 : 0.3 + 0.7 * car.throttle;
    car.rotorSpin += (want - car.rotorSpin) * Math.min(1, dt * 1.5);
    const v = car.vel.length(), grounded = car.onGround;
    if (grounded) car.gearUp = false; // (the wheels drop down by themselves when it touches down)
    const flow = Math.min(1, v / P.liftSpeed); // (how much the controls bite)

    // Pitch: Space up, Shift down; neither and it eases toward flying level. On the ground it
    // can only lift its nose once it's fast enough.
    const up = keys.has('Space'), down = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const path = v > 1 ? Math.asin(Math.max(-1, Math.min(1, car.vel.y / v))) : 0;
    // (Hands off: it holds its height, nose up just enough for the wings to carry it: see the lift
    // below. Too slow and it can't, and sinks.)
    // (And if it's getting slow, it glides down gently instead, to keep its speed up.)
    const aoaNeed = Math.max(-0.1, Math.min(0.22, ((P.liftSpeed / Math.max(v, 5)) ** 2 - 0.3) / 3.2));
    const hold = aoaNeed + (v < P.stall * 1.4 ? -0.15 : path + Math.max(-0.2, Math.min(0.2, -car.vel.y * 0.03)));
    let pitchRate = (up ? 0.75 : down ? -0.75 : (hold - car.pitch) * 1.5) * flow * flow;
    if (!grounded && v < P.stall) pitchRate = Math.min(pitchRate, 0) - (1 - v / P.stall) * 0.9; // (stalling: the nose drops)
    car.pitch += pitchRate * dt;
    car.pitch = Math.max(-0.75, Math.min(0.6, car.pitch));
    if (grounded) car.pitch = v > P.rotate && up ? Math.max(0, Math.min(0.22, car.pitch)) : Math.max(0, car.pitch - dt * 0.6);

    // Turning: in the air it leans toward where you're looking (and A/D lean it more), and
    // leaning is what turns it. On the ground the nose wheel steers.
    const off = Math.atan2(Math.sin(aimYaw - car.h), Math.cos(aimYaw - car.h));
    const lean = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
    if (grounded) {
      car.roll += (0 - car.roll) * Math.min(1, dt * 6);
      car.yawRate = (Math.max(-0.9, Math.min(0.9, off * 1.5)) + lean * 0.6) * Math.min(1, v / 5);
    } else {
      const bank = Math.max(-P.maxBank, Math.min(P.maxBank, off * 2.2 + lean * 0.9)) * flow;
      car.roll += (bank - car.roll) * Math.min(1, dt * 3);
      const turnRate = (P.turnBoost * P.gravity * Math.tan(car.roll)) / Math.max(v, 10) + lean * 0.25 * flow; // (and a little rudder)
      car.yawRate = Math.max(-P.maxTurn, Math.min(P.maxTurn, turnRate));
    }
    car.h += car.yawRate * dt;
    // The way it's going turns with it (it doesn't skid sideways like a car on ice).
    const c = Math.cos(car.yawRate * dt), sn = Math.sin(car.yawRate * dt);
    [car.vel.x, car.vel.z] = [car.vel.x * c + car.vel.z * sn, -car.vel.x * sn + car.vel.z * c];
    const fwd = new THREE.Vector3(-Math.sin(car.h) * Math.cos(car.pitch), Math.sin(car.pitch), -Math.cos(car.h) * Math.cos(car.pitch));
    const right = new THREE.Vector3(Math.cos(car.h), 0, -Math.sin(car.h));
    car.vel.addScaledVector(right, -car.vel.dot(right) * Math.min(1, dt * 4)); // (no sideways sliding)

    // The forces: the propeller, air drag, the wings' lift, and gravity.
    car.vel.addScaledVector(fwd, P.thrust * (this.jetEngine ? 1.2 : 1) * (car.cloaked ? CLOAK_BOOST : 1) * car.throttle * health * dt); // (Sky Pilots: a jet engine)
    const drag = P.dragK * (car.gearUp ? 0.88 : 1) * v * v + (grounded ? 0.5 + (braking ? P.brakes : 0) : 0);
    if (v > 0.01) car.vel.multiplyScalar(Math.max(0, 1 - (drag * dt) / v));
    const aoa = car.pitch - path; // (the angle the wings meet the air at)
    let cl = 0.3 + aoa * 3.2;
    if (aoa > 0.3) cl = Math.max(0, 1.26 - (aoa - 0.3) * 4); // (too steep: they stall)
    if (v < P.stall) cl *= (v / P.stall) ** 2;
    const lift = Math.min(2.5, Math.max(-0.5, cl * (v / P.liftSpeed) ** 2)) * P.gravity * Math.cos(car.roll * 0.5) * health; // (leaning over loses a little lift)
    // (Lift pushes at right angles to the way it's going: climbing costs speed, diving gains it.)
    if (v > 0.5) {
      const ux = -car.vel.x * car.vel.y / (v * v), uy = 1 - (car.vel.y * car.vel.y) / (v * v), uz = -car.vel.z * car.vel.y / (v * v);
      const ul = Math.hypot(ux, uy, uz) || 1;
      car.vel.x += (ux / ul) * lift * dt;
      car.vel.y += (uy / ul) * lift * dt;
      car.vel.z += (uz / ul) * lift * dt;
    }
    car.vel.y -= P.gravity * dt;
    if (grounded) car.vel.y = Math.max(car.vel.y, 0);

    // Move one axis at a time (to land on things and slide along them).
    const s = car.spec;
    for (const axis of ['x', 'z', 'y']) {
      const step = car.vel[axis] * dt;
      if (!step) continue;
      const next = car.pos.clone();
      next[axis] += step;
      if (axis === 'y' && next.y > WORLD.maxY + 36) {
        car.vel.y = Math.min(car.vel.y, 0);
        continue;
      }
      if (!this.blocked(s, next.x, next.y, next.z, car.h, car.id, car.outline)) {
        car.pos.copy(next);
        continue;
      }
      const speed = Math.abs(car.vel[axis]);
      if (axis === 'y' && car.vel.y < 0) {
        // Touching down: gently, or it hurts (and too hard is a crash).
        const hard = speed > P.crash || Math.abs(car.roll) > 0.5 || car.pitch < -0.3 && speed > 3;
        if (hard) events.push({ type: 'damage', amount: 100, impact: [0, 0, -3], crash: true });
        else if (speed > P.hardLanding) events.push({ type: 'damage', amount: (speed - P.hardLanding) * 8, impact: [0, 0, 0] });
        if (speed > 2) events.push({ type: 'land' });
        for (let i = 0; i < 25 && !this.blocked(s, car.pos.x, car.pos.y - 0.02, car.pos.z, car.h, car.id, car.outline); i++) car.pos.y -= 0.02;
        car.vel.y = 0;
      } else if (this.lastHit) {
        events.push(...this.collide(car, this.lastHit));
        car.vel[axis] *= -0.2;
      } else {
        // Flying into something.
        if (v > P.crash) events.push({ type: 'damage', amount: 100, impact: [0, 1.2, -3.5], crash: true });
        else if (speed > 3) events.push({ type: 'damage', amount: (speed - 3) * 5, impact: [0, 1.2, -3.5] });
        if (speed > 2) events.push({ type: 'bump', power: Math.min(1, speed / 15) });
        car.vel[axis] *= -0.2;
      }
    }
    car.onGround = this.blocked(s, car.pos.x, car.pos.y - 0.08, car.pos.z, car.h, car.id, car.outline);
    car.speed = car.vel.length();
    car.target.copy(car.pos);
    car.targetH = car.h;
    car.targetPitch = car.pitch;
    car.targetRoll = car.roll;
    return events;
  }

  // An airplane with nobody flying it (they jumped out!): it carries on the way it was going,
  // nose dropping and slowly rolling over, down and down… The server says when it hits.
  fallPlane(car, dt) {
    const f = car.falling;
    f.vy -= PLANE.gravity * 0.8 * dt;
    f.vx *= Math.exp(-0.15 * dt);
    f.vz *= Math.exp(-0.15 * dt);
    const nx = car.pos.x + f.vx * dt, ny = car.pos.y + f.vy * dt, nz = car.pos.z + f.vz * dt;
    if (ny < 0 || this.blocked(car.spec, nx, ny, nz, car.h, car.id, car.outline)) {
      f.vx = f.vy = f.vz = 0; // (down: the server will say it's blown up)
    } else car.pos.set(nx, ny, nz);
    car.pitch += (-0.9 - car.pitch) * Math.min(1, dt * 0.6);
    car.roll += f.spin * dt;
    car.rotorSpin = Math.max(0, car.rotorSpin - dt / 3);
    car.target.copy(car.pos);
    car.targetPitch = car.pitch;
    car.targetRoll = car.roll;
    if (this.effects && Math.random() < 0.6) this.effects.smokePuff(car.pos.x, car.pos.y + 1.3, car.pos.z, 0.7);
  }

  update(dt, time, nightK, myCarId) {
    this.myCarId = myCarId;
    const k = 1 - Math.exp(-10 * dt);
    this.events = [];
    const flashing = []; // police cars with their lights on
    for (const car of this.list.values()) {
      if (car.aboard) continue; // (in a Chinook's hold: below, once that's moved)
      if (car.loose || car.id === myCarId) car.track.clear();
      if (car.loose && !car.driver) {
        this.events.push(...this.simulateLoose(car, dt).map(e => ({ ...e, other: e.other || car })));
      } else if (car.id !== myCarId) {
        const s = car.track.sample(car.clock.tick(dt));
        if (s) {
          car.pos.set(s[0], s[1], s[2]);
          car.h = s[3];
          car.pitch = s[4];
          car.roll = s[5];
          // They got out a while ago: we've shown everything, so let go.
          if (car.clock.play - car.track.newest().ts > 1000) car.track.clear();
        } else {
          car.pos.lerp(car.target, k);
          let dh = car.targetH - car.h;
          dh = Math.atan2(Math.sin(dh), Math.cos(dh));
          car.h += dh * k;
          car.pitch += (car.targetPitch - car.pitch) * k;
          car.roll += (car.targetRoll - car.roll) * k;
        }
        if (car.hover) car.rotorSpin = Math.min(1, car.rotorSpin + dt / 2);
        else if (car.spec.flying && !car.driver) car.rotorSpin = Math.max(0, car.rotorSpin - dt / 6);
        if (car.falling) this.fallPlane(car, dt);
      }
      const s = car.spec;
      if (s.boat && !car.driver && !car.loose) {
        // A boat tied up at the dock rocks gently on the water.
        car.pitch = Math.sin(time * 1.4 + car.id) * 0.02;
        car.roll = Math.sin(time * 1.1 + car.id * 2) * 0.035;
      }
      this.place(car);
      if (s.boat) {
        car.model.group.position.y += Math.sin(time * 1.6 + car.id) * 0.035;
        this.wake(car, dt);
      }

      // Smoke when badly damaged, fire when it's about to blow.
      car.fxTimer -= dt;
      if (car.hp < SMOKE_HP && car.fxTimer <= 0 && this.effects && !car.cloaked) {
        car.fxTimer = car.hp < FIRE_HP ? 0.04 : 0.12;
        const [x, y, z] = toWorld(s.flying ? [0, 2.2, 0.6] : [0, s.ride + s.bodyH, -s.length / 2 + 0.6], car.pos.x, car.pos.y, car.pos.z, car.h);
        this.effects.smokePuff(x, y, z, car.hp < FIRE_HP ? 0.9 : 0.4);
        if (car.hp < FIRE_HP) for (let i = 0; i < 3; i++) this.effects.flame(x, y, z, 1.4);
      }

      const d2 = this.viewer ? car.pos.distanceToSquared(this.viewer) : 0;
      // (A tunnel borer down in its tunnels: only Tunnel Diggers know it's there.)
      const far = (this.viewer && d2 > this.viewDistance ** 2) || (car.pos.y < -0.6 && !(s.stealth ? this.viewer?.y < 0 : this.world.digger)) || (car.cloaked && car.id !== myCarId); // (and the Nighthawk in its hangar: only from down there)
      car.model.group.visible = !far;
      const shade = d2 < VEHICLE_SHADOWS ** 2;
      if (!far && (car.shadows !== shade || car.shadowsFor !== car.model)) this.setShadows(car, shade);
      if (car.tag) {
        car.tag.visible = !far && !car.driver && !!this.viewer && car.pos.distanceToSquared(this.viewer) < 30 * 30;
        car.tag.position.set(car.pos.x, car.pos.y + s.height + (s.flying ? 0.9 : 0.55), car.pos.z);
      }
      if (far) continue;
      if (s.plane) {
        // The propeller (and its blur when it's going fast); lights on the wingtips.
        car.rotorAngle += car.rotorSpin * 40 * dt;
        car.model.rotor.rotation.z = car.rotorAngle;
        car.model.blur.material.opacity = car.model.jet ? Math.max(0, car.rotorSpin - 0.3) * 1.4 : Math.max(0, car.rotorSpin - 0.4) * 0.45;
        car.model.headMat.emissiveIntensity = car.driver ? 0.6 + nightK * 2 : 0.2;
        foldGear(car, dt);
        this.airGlow(car, time, nightK);
        continue;
      }
      if (s.flying) {
        car.rotorAngle += car.rotorSpin * 28 * dt;
        car.model.rotor.rotation.y = car.rotorAngle;
        if (car.model.tandem) car.model.tailRotor.rotation.y = -car.rotorAngle; // (the Chinook's back rotor: the other way round)
        else car.model.tailRotor.rotation.x = car.rotorAngle * 1.7;
        car.model.blur.material.opacity = Math.max(0, car.rotorSpin - 0.5) * 0.35;
        this.airGlow(car, time, nightK);
        continue;
      }
      if (car.model.cutter) {
        // The borer's cutter spins while someone's in it (fast while it's going), and its light flashes.
        car.cutterSpin = (car.cutterSpin || 0) + dt * (car.driver ? 2.5 + Math.min(1, Math.abs(car.speed)) * 6 : 0) * (car.reversing ? -1 : 1);
        car.model.cutter.rotation.z = car.cutterSpin;
        car.model.beacon.emissiveIntensity = car.driver ? (Math.sin(time * 9) > 0 ? 2.5 : 0.2) : 0.2;
      }
      car.spin -= (car.speed * dt) / s.wheelR;
      for (const w of car.model.wheels) w.rotation.x = car.spin * (w.userData.turns ?? 1);
      for (const p of car.model.steerers) p.rotation.y = p.userData.stern ? -car.steer : car.steer;
      // Headlights glow at night or while someone is driving.
      const lit = car.driver ? 0.5 + nightK * 1.5 : 0.15;
      car.model.headMat.emissiveIntensity = lit;
      // Brake lights burn bright red; reverse lights come on in reverse.
      car.model.tailMat.emissiveIntensity = car.braking ? 2 : car.driver ? 0.45 + nightK * 0.6 : 0.12;
      car.model.brakeMat.emissiveIntensity = car.braking ? 2 : 0.04;
      car.model.reverseMat.emissiveIntensity = car.driver && (car.reversing || car.gear === 0 && car.id === myCarId) ? 3 : 0.05;
      if (car.model.siren) {
        // (Each car's lights flash a little out of step with the others, like real ones.)
        const [r, b] = car.siren ? policeFlash(time + car.id * 0.37) : [0, 0];
        const sr = car.model.siren;
        sr.red.emissiveIntensity = car.siren ? 0.3 + 9 * r : 0.2;
        sr.blue.emissiveIntensity = car.siren ? 0.3 + 9 * b : 0.2;
        sr.halos[0].material.opacity = r * (0.55 + 0.45 * nightK);
        sr.halos[1].material.opacity = b * (0.55 + 0.45 * nightK);
        if (car.siren) flashing.push(car);
      }
      // G: the camper's roof pops up, the dump truck's bed tips.
      const roof = car.model.roof;
      if (roof) {
        roof.lift += ((car.siren ? 0.5 : 0) - roof.lift) * Math.min(1, dt * 3);
        roof.lid.position.y = roof.lift;
        roof.canvas.visible = roof.lift > 0.01;
        roof.canvas.scale.y = Math.max(0.001, roof.lift);
      }
      const awning = car.model.awning;
      if (awning) {
        awning.out += ((car.siren ? 1 : 0) - awning.out) * Math.min(1, dt * 2);
        awning.cloth.scale.x = Math.max(0.02, awning.out);
        awning.poles.position.x = 2.15 * (awning.out - 1);
        awning.poles.visible = awning.out > 0.9; // (the poles go down to the ground once it's out)
        awning.poles.scale.y = awning.height - 0.26;
      }
      if (car.model.lights) car.model.lights.color.copy(LAMP_COLOR).multiplyScalar(0.35 + 0.65 * nightK);
      // (the school bus's STOP sign swings out from its side)
      const stop = car.model.stopSign;
      if (stop) stop.rotation.y += ((car.siren ? -Math.PI / 2 : 0) - stop.rotation.y) * Math.min(1, dt * 5);
      const bed = car.model.bed;
      if (bed) {
        bed.tip += ((car.siren ? 0.8 : 0) - bed.tip) * Math.min(1, dt * 2);
        bed.group.rotation.x = bed.tip;
        bed.load.visible = !!car.loaded;
      }
    }
    for (const car of this.list.values()) if (car.aboard) this.placeAboard(car, dt);
    this.flashLights(flashing, time, nightK);
    this.showAirGlows();
  }

  // Real red and blue light from the police car nearest you with its lights on, splashing over
  // the road, the buildings and everything round it as the lights flash. (Two lights that are
  // always there, dark when not needed: adding and removing lights makes the graphics stutter.)
  setPoliceLights(on) {
    if (!!this.policeLights === on) return;
    if (!on) {
      for (const l of this.policeLights) this.scene.remove(l);
      this.policeLights = null;
      return;
    }
    this.policeLights = [0xff1a1a, 0x2255ff].map(c => {
      const l = new THREE.PointLight(c, 0, 30, 1.1);
      this.scene.add(l);
      return l;
    });
  }

  // An aircraft someone's flying: its lights go in the list of glows (none while it's cloaked).
  airGlow(car, time, nightK) {
    const at = AIR_LIGHTS[car.kind];
    if (!at || !car.driver || car.cloaked) return;
    const g = (this.airGlows ||= this.makeAirGlows());
    if (g.n >= AIR_GLOWS * 4) return;
    airFlash(time + car.id * 0.37, airK);
    const pos = g.points.geometry.attributes.position, col = g.points.geometry.attributes.color, m = car.model.group;
    for (let i = 0; i < 4; i++, g.n++) {
      airV.set(at[i][0], at[i][1], at[i][2]).applyQuaternion(m.quaternion).add(m.position);
      pos.setXYZ(g.n, airV.x, airV.y, airV.z);
      const c = AIR_COLORS[i];
      col.setXYZW(g.n, c[0], c[1], c[2], airK[i] * (0.8 + 0.2 * nightK));
    }
  }

  makeAirGlows() {
    const geo = new THREE.BufferGeometry();
    // (The color's 4th number is how strong it is. Not added to what's behind like the police
    // lights' glow: against a bright sky, that comes out white.)
    for (const [name, size] of [['position', 3], ['color', 4]]) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(AIR_GLOWS * 4 * size), size).setUsage(THREE.DynamicDrawUsage));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ map: haloTexture(), size: 1.1, vertexColors: true, transparent: true, depthWrite: false, fog: false }));
    points.frustumCulled = false;
    this.scene.add(points);
    return { points, n: 0 };
  }

  showAirGlows() {
    const g = this.airGlows;
    if (!g) return;
    g.points.visible = g.n > 0;
    if (g.n) {
      g.points.geometry.setDrawRange(0, g.n);
      g.points.geometry.attributes.position.needsUpdate = g.points.geometry.attributes.color.needsUpdate = true;
    }
    g.n = 0;
  }

  flashLights(flashing, time, nightK) {
    if (!this.policeLights) return;
    let best = null, bestD = 70 * 70;
    for (const car of flashing) {
      const d = this.viewer ? car.pos.distanceToSquared(this.viewer) : 0;
      if (d < bestD) [best, bestD] = [car, d];
    }
    const [r, b] = best ? policeFlash(time + best.id * 0.37) : [0, 0];
    this.policeLights.forEach((l, i) => {
      if (!best) {
        l.intensity = 0;
        return;
      }
      const s = best.spec, side = i ? 1.1 : -1.1;
      l.position.set(best.pos.x + Math.cos(best.h) * side, best.pos.y + s.ride + s.bodyH + s.cabinH + 1, best.pos.z - Math.sin(best.h) * side);
      l.intensity = (i ? b : r) * (10 + 26 * nightK);
    });
  }

  // White water behind a moving boat (and spray off the bow when it's going fast).
  wake(car, dt) {
    const speed = Math.abs(car.speed || 0);
    if (!this.effects || speed < 1.2 || (this.viewer && car.pos.distanceToSquared(this.viewer) > 60 * 60)) return;
    const s = car.spec, f = this.fwd(car), side = new THREE.Vector3(-f.z, 0, f.x);
    car.wakeT = (car.wakeT || 0) + dt * speed * 4;
    for (; car.wakeT >= 1; car.wakeT--) {
      const off = (Math.random() - 0.5) * s.width * 0.8;
      const [x, , z] = toWorld([off, 0, s.length / 2], car.pos.x, car.pos.y, car.pos.z, car.h);
      const out = off >= 0 ? 1 : -1;
      this.effects.smoke.spawn({
        x, y: car.pos.y + 0.08, z, vx: side.x * out * (0.6 + Math.random()) - f.x * 0.5, vy: 0.15, vz: side.z * out * (0.6 + Math.random()) - f.z * 0.5,
        life: 1.4 + Math.random() * 0.6, size: 0.45, grow: 1.4, color: [0.94, 0.97, 1], alpha: 0.6, drag: 1.8,
      });
    }
    if (speed > 6 && Math.random() < dt * speed * 1.5) {
      for (const out of [-1, 1]) {
        const [x, , z] = toWorld([out * s.width * 0.35, 0.1, -s.length * 0.3], car.pos.x, car.pos.y, car.pos.z, car.h);
        this.effects.smoke.spawn({ x, y: car.pos.y + 0.2, z, vx: side.x * out * 2.5, vy: 1.6, vz: side.z * out * 2.5, life: 0.6, size: 0.28, grow: 0.6, color: [0.92, 0.96, 1], alpha: 0.75, gravity: 6, drag: 0.5 });
      }
    }
  }

  // Cars further away than this from `viewer` aren't drawn.
  setView(viewer, distance) {
    this.viewer = viewer;
    this.viewDistance = distance;
  }

  // Only vehicles near you cast shadows (since v0.86: each is lots of parts, and further off
  // their shadows are a few dots). Each part remembers whether it casts one at all.
  setShadows(car, on) {
    car.shadows = on;
    car.shadowsFor = car.model; // (a new model, after a repaint or a dent: set it up again)
    car.model.group.traverse(o => {
      if (!o.isMesh) return;
      o.userData.casts ??= o.castShadow;
      o.castShadow = on && o.userData.casts;
    });
  }
}
