// The showroom (since v0.88; Esc menu, Debug): every object in the game lined up on the grass,
// drawn by the game's own code (its blocks, sky, ground and lights), to look at one by one:
// every block and piece of furniture (and the ways each can look: lamps off, doors open, crops
// growing...), the vehicles, every hair, hat, face and outfit, the pets and the animals.
// Nothing here touches a saved world: it's all made in this page and gone when it's closed.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BLOCKS, makeBlock, switchable, toggleLight, DOOR_TOP, DOOR_OPEN, BED_FOOT, LIFT_DOOR, LIFT_DOOR_TOP, DAY_LENGTH,
} from './shared/blocks.js';
import { generateTextures } from './textures.js';
import { World, createBlockMaterials } from './world.js';
import { DayNight } from './daynight.js';
import { Glow } from './lighting.js';
import { Ground } from './ground.js';
import { buildCarModel } from './cars.js';
import { VEHICLES, VEHICLE_KINDS } from './shared/vehicles.js';
import { buildCharacter, buildPet, setPetHat } from './character.js';
import { LOOK_OPTIONS, OPTION_LABELS, DEFAULT_LOOK } from './shared/avatar.js';
import { animalModel } from './zooanimals.js';
import { ANIMALS } from './shared/zoo.js';
import { FARM_ANIMALS } from './shared/farm.js';
import { CAR_COLORS } from './shared/dealership.js';

const $ = id => document.getElementById(id);

// ---------- The scene: the game's own renderer settings, sky and ground ----------

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.8;
renderer.autoClear = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 1000);
const sky = new DayNight(renderer, scene);
sky.sun.shadow.mapSize.set(2048, 2048);
const glow = new Glow(renderer, scene, camera);
glow.setSize(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.495; // (not under the ground)
controls.autoRotateSpeed = 1.5;

// ---------- What's on show ----------

const exhibits = []; // { section, icon, name, note, x, z, size, height }
const sections = []; // { icon, title, first }
const blockCells = []; // every block put down (for the paint button)
let world, materials, rowZ = 90; // (starting well south: north of z = -138 the ground is snowy)

// A section: its things in rows (along x), one row behind another (toward -z). Each thing is
// put down by its place(x, z), centred on that spot.
function section(icon, title, items, spacing, perRow) {
  sections.push({ icon, title, first: exhibits.length });
  items.forEach((item, i) => {
    const x = Math.round(((i % perRow) - (perRow - 1) / 2) * spacing), z = Math.round(rowZ - Math.floor(i / perRow) * spacing);
    const at = item.place(x, z) || { x, z };
    exhibits.push({ section: title, icon, name: item.name, note: item.note || '', x: at.x, z: at.z, size: item.size ?? spacing * 0.5, height: item.height ?? 1 });
  });
  rowZ -= Math.ceil(items.length / perRow) * spacing + spacing + 4;
}

function setBlock(x, y, z, v) {
  world.set(x, y, z, v);
  blockCells.push([x, y, z]);
}

// A block (in the middle of its spot: blocks sit in whole cells, the cell's corner at x, z).
const block = (name, note, put, size = 1, height = 1) => ({
  name, note, size, height,
  place: (x, z) => {
    put(x, z);
    return { x: x + 0.5, z: z + 0.5 };
  },
});

// Every block, and the other ways it can look, one after another.
function blockItems() {
  const items = [];
  for (const id of Object.keys(BLOCKS).map(Number).sort((a, b) => a - b)) {
    const def = BLOCKS[id], name = def.name, note = `#${id}${def.hidden ? ' · 🔒' : ''}`;
    const shape = def.shape || 'cube';
    if (shape === 'door') {
      items.push(block(name, note, (x, z) => { setBlock(x, 0, z, id); setBlock(x, 1, z, makeBlock(id, DOOR_TOP)); }, 1, 2));
      items.push(block(`${name} · open`, note, (x, z) => { setBlock(x, 0, z, makeBlock(id, DOOR_OPEN)); setBlock(x, 1, z, makeBlock(id, DOOR_TOP | DOOR_OPEN)); }, 1, 2));
      // Three or more doors side by side are a garage door.
      items.push(block(`${name} · garage`, note, (x, z) => {
        for (let dx = -1; dx <= 1; dx++) {
          setBlock(x + dx, 0, z, id);
          setBlock(x + dx, 1, z, makeBlock(id, DOOR_TOP));
        }
      }, 2, 2));
      continue;
    }
    if (shape === 'rail') {
      for (const [mask, what] of [[15, 'all round'], [5, 'two sides'], [1, 'one side']]) items.push(block(`${name} · ${what}`, note, (x, z) => setBlock(x, 0, z, makeBlock(id, mask))));
      continue;
    }
    if (shape === 'picture') {
      // (On a wall, the way they go up in the game: a block behind, the picture on its front.)
      for (let i = 0; i < 4; i++) items.push(block(`${name} · ${i + 1}`, note, (x, z) => { setBlock(x, 0, z - 1, 5); setBlock(x, 0, z, makeBlock(id, i << 2)); }));
      continue;
    }
    if (def.crop) {
      for (let stage = 0; stage < 4; stage++) {
        items.push(block(`${name} · 🌱${stage + 1}`, note, (x, z) => setBlock(x, 0, z, makeBlock(id, stage))));
        items.push(block(`${name} · 🌱${stage + 1} 💧`, note, (x, z) => setBlock(x, 0, z, makeBlock(id, stage | 4))));
      }
      continue;
    }
    if (def.model === 'bed') { // (the head, and the foot nearer you)
      items.push(block(name, note, (x, z) => { setBlock(x, 0, z - 1, makeBlock(id, 0)); setBlock(x, 0, z, makeBlock(id, BED_FOOT)); }, 1.5));
      continue;
    }
    if (def.elevator) {
      for (const [role, what] of [[0, ''], [LIFT_DOOR, ' · door'], [LIFT_DOOR_TOP, ' · door top']]) items.push(block(name + what, note, (x, z) => setBlock(x, 0, z, makeBlock(id, role << 2))));
      items.push(block(`${name} · door open`, note, (x, z) => { world.liftOpen.add(`${x},0,${z}`); setBlock(x, 0, z, makeBlock(id, LIFT_DOOR << 2)); }));
      continue;
    }
    items.push(block(name, note, (x, z) => setBlock(x, 0, z, makeBlock(id, 0))));
    if (def.connects) items.push(block(`${name} · ×3`, note, (x, z) => { for (let dx = -1; dx <= 1; dx++) setBlock(x + dx, 0, z, makeBlock(id, 0)); }, 2));
    if (switchable(id)) items.push(block(`${name} · 💡 off`, note, (x, z) => setBlock(x, 0, z, toggleLight(makeBlock(id, 0)))));
  }
  return items;
}

// A model made by the game (a vehicle, a character, a pet, an animal), standing on the grass
// and turned to face you (they're all made facing -z).
const model = (name, note, make, size, height, turn = Math.PI) => ({
  name, note, size, height,
  place: (x, z) => {
    const group = make();
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    scene.add(group);
  },
});

function vehicleItems() {
  return VEHICLE_KINDS.map((kind, i) => {
    const spec = VEHICLES[kind];
    const size = Math.max(spec.length || 3, spec.width || 2, spec.wingspan || 0, (spec.rotor || 0) * 2) / 2 + 0.5;
    return model(spec.name || kind, kind, () => buildCarModel(kind, CAR_COLORS[i % CAR_COLORS.length]).group, size, spec.height || 2, Math.PI * 0.8);
  });
}

function peopleItems() {
  const items = [model('Everyone starts like this', '', () => buildCharacter(DEFAULT_LOOK).group, 0.6, 1.9)];
  for (const key of ['hair', 'hat', 'face', 'shirt', 'pants', 'extra']) {
    for (const option of LOOK_OPTIONS[key]) {
      if (option === DEFAULT_LOOK[key] || option === 'none') continue;
      const look = { ...DEFAULT_LOOK, [key]: option };
      items.push(model(`${OPTION_LABELS[option] || option}`, key, () => buildCharacter(look).group, 0.6, 1.9));
    }
  }
  return items;
}

function petItems() {
  const items = [];
  for (const kind of LOOK_OPTIONS.pet) if (kind !== 'none') items.push(model(OPTION_LABELS[kind] || kind, 'pet', () => buildPet(kind, DEFAULT_LOOK.petColor).group, 0.5, 0.6));
  for (const hat of LOOK_OPTIONS.petHat) {
    if (hat === 'none') continue;
    items.push(model(OPTION_LABELS[hat] || hat[0].toUpperCase() + hat.slice(1), 'pet hat', () => {
      const pet = buildPet('dog', DEFAULT_LOOK.petColor);
      setPetHat(pet, hat);
      return pet.group;
    }, 0.5, 0.6));
  }
  return items;
}

function animalItems() {
  return [...Object.keys(ANIMALS), ...Object.keys(FARM_ANIMALS)].map(kind => {
    let made;
    const make = () => (made = animalModel(kind)).group;
    const item = model(kind[0].toUpperCase() + kind.slice(1), ANIMALS[kind] ? 'zoo' : 'farm', make, 2, 2);
    const place = item.place;
    // (How big it is is only known once it's made.)
    item.place = (x, z) => {
      place(x, z);
      item.size = Math.max(1.2, made.radius || 1);
      item.height = made.height || 1.5;
    };
    return item;
  });
}

function build() {
  section('🧱', 'Blocks', blockItems(), 3, 14);
  section('🚗', 'Vehicles', vehicleItems(), 14, 5);
  section('🧑', 'People', peopleItems(), 3, 16);
  section('🐶', 'Pets', petItems(), 3, 10);
  section('🐘', 'Animals', animalItems(), 7, 6);
}

// ---------- Looking round ----------

let here = 0;
const goal = { target: new THREE.Vector3(), position: new THREE.Vector3(), t: 0 };
const marker = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb321, transparent: true, opacity: 0.85, depthWrite: false }));
marker.position.y = 0.02;
scene.add(marker);

function show(i, jump = false) {
  here = (i + exhibits.length) % exhibits.length;
  const e = exhibits[here];
  const target = new THREE.Vector3(e.x, Math.min(e.height, 4) * 0.5, e.z);
  // From the same direction as now (or from the front, to start with), far enough to see it all.
  const dir = jump ? new THREE.Vector3(0.35, 0.6, 1) : camera.position.clone().sub(controls.target);
  if (dir.lengthSq() < 1e-6) dir.set(0.35, 0.6, 1);
  const distance = Math.max(2.5, (e.size * 2 + Math.min(e.height, 6)) * 1.25);
  goal.target.copy(target);
  goal.position.copy(target).addScaledVector(dir.normalize(), distance);
  goal.t = jump ? 0 : 0.5;
  if (jump) {
    controls.target.copy(goal.target);
    camera.position.copy(goal.position);
  }
  marker.position.set(e.x, 0.02, e.z);
  marker.scale.setScalar(Math.max(0.6, e.size * 1.15));
  $('name').innerHTML = '';
  const title = document.createElement('span');
  title.textContent = `${e.icon} ${e.name}`;
  const small = document.createElement('small');
  small.textContent = `${e.note ? `${e.note} · ` : ''}${here + 1} / ${exhibits.length}`;
  $('name').append(title, small);
  for (const b of $('sections').children) b.classList.toggle('on', b.dataset.title === e.section);
  try { history.replaceState(null, '', `#${here}`); } catch { /* (fine without) */ }
  if (!$('list').classList.contains('hidden')) fillList();
}

// The list: everything (or what matches the search), to jump to.
function fillList() {
  const words = $('search').value.trim().toLowerCase();
  const list = $('list');
  list.innerHTML = '';
  exhibits.forEach((e, i) => {
    if (words && !`${e.name} ${e.note} ${e.section}`.toLowerCase().includes(words)) return;
    const row = document.createElement('div');
    row.textContent = `${e.icon} ${e.name} `;
    const small = document.createElement('small');
    small.textContent = e.note;
    row.append(small);
    if (i === here) row.className = 'here';
    row.onclick = () => show(i);
    list.append(row);
  });
  list.querySelector('.here')?.scrollIntoView({ block: 'nearest' });
}

// Click on something to look at it.
const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
let downAt = null;
renderer.domElement.addEventListener('pointerdown', e => (downAt = [e.clientX, e.clientY]));
renderer.domElement.addEventListener('pointerup', e => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(pointer, camera);
  const things = [...world.layerList.map(l => l.mesh), ...scene.children.filter(o => o.isGroup)];
  const hit = ray.intersectObjects(things, true)[0];
  if (!hit) return;
  let best = -1, bestD = Infinity;
  exhibits.forEach((ex, i) => {
    const d = Math.hypot(ex.x - hit.point.x, ex.z - hit.point.z) - ex.size;
    if (d < bestD) [best, bestD] = [i, d];
  });
  if (best >= 0 && bestD < 2) show(best);
});

// ---------- The buttons ----------

let time = 0.31, painted = false;
function controlsUi() {
  for (const s of sections) {
    const b = document.createElement('button');
    b.textContent = s.icon;
    b.title = s.title;
    b.dataset.title = s.title;
    b.onclick = () => show(s.first, true);
    $('sections').append(b);
  }
  $('prev').onclick = () => show(here - 1);
  $('next').onclick = () => show(here + 1);
  $('show-list').onclick = () => {
    $('list').classList.toggle('hidden');
    if (!$('list').classList.contains('hidden')) fillList();
  };
  $('search').oninput = () => {
    $('list').classList.remove('hidden');
    fillList();
  };
  $('search').onkeydown = e => {
    if (e.key !== 'Enter') return;
    $('list').querySelector('div')?.click();
    $('search').blur();
  };
  $('back').onclick = e => {
    // (Opened from the game, in a tab of its own: close it, and you're back in the game.)
    if (window.opener) {
      e.preventDefault();
      window.close();
    }
  };
  for (const b of document.querySelectorAll('[data-time]')) b.onclick = () => setTime(Number(b.dataset.time));
  $('time').oninput = () => setTime(Number($('time').value));
  $('paint').onclick = () => {
    painted = !painted;
    // Each side its own color: +x red, -x orange, top yellow, bottom green, +z blue, -z purple.
    const faces = painted ? [0xe53935, 0xff9800, 0xfdd835, 0x43a047, 0x1e88e5, 0x8e24aa] : null;
    for (const [x, y, z] of blockCells) if (world.get(x, y, z)) world.setPaint(`${x},${y},${z}`, faces);
    $('paint').classList.toggle('on', painted);
  };
  $('glow').onclick = () => {
    glow.enabled = sky.glowOn = !glow.enabled;
    $('glow').classList.toggle('on', glow.enabled);
  };
  $('shadows').onclick = () => {
    sky.sun.castShadow = !sky.sun.castShadow;
    $('shadows').classList.toggle('on', sky.sun.castShadow);
  };
  $('spin').onclick = () => {
    controls.autoRotate = !controls.autoRotate;
    $('spin').classList.toggle('on', controls.autoRotate);
  };
  window.addEventListener('keydown', e => {
    if (e.target === $('search')) return;
    if (e.key === 'ArrowRight') show(here + 1);
    if (e.key === 'ArrowLeft') show(here - 1);
  });
}

function setTime(t) {
  time = t;
  $('time').value = t;
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  glow.setSize(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
});

// ---------- Go ----------

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (goal.t > 0) {
    // Gliding over to the next thing.
    const k = 1 - Math.exp(-dt * 9);
    controls.target.lerp(goal.target, k);
    camera.position.lerp(goal.position, k);
    goal.t -= dt;
  }
  controls.update(dt);
  // The time of day stays where it's put (the sky's clock is set back each frame).
  sky.time = time * DAY_LENGTH - dt;
  sky.update(dt, camera, world, materials);
  if (glow.enabled) {
    glow.render(sky.dayK, sky.glare);
  } else {
    renderer.clear();
    renderer.render(scene, camera);
  }
}

async function start() {
  const textures = await generateTextures(renderer.capabilities.getMaxAnisotropy(), p => ($('loading-fill').style.width = `${p * 100}%`));
  materials = createBlockMaterials(textures);
  sky.glowMaterials = Object.entries(BLOCKS).filter(([, d]) => d.shape === 'model').map(([id, d]) => ({ material: materials[id][1], always: !!d.light?.always }));
  new Ground(scene, textures);
  world = new World(scene, materials);
  build();
  controlsUi();
  setTime(time);
  $('loading').classList.add('hidden');
  const from = Number(location.hash.slice(1));
  show(Number.isInteger(from) && from >= 0 && from < exhibits.length ? from : 0, true);
  window.showroom = { exhibits, show, world, scene, renderer, camera, sky, setTime }; // (for checking)
  requestAnimationFrame(frame);
}

start().catch(err => {
  $('loading').textContent = `⚠️ ${err.message}`;
  console.error(err);
});
