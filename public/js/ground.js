// The ground: a big grassy plane (snowy up north), with holes where it's been dug out down to
// the bedrock, and the soft force field around the edge of the world.
import * as THREE from 'three';
import { lampLit } from './lightpools.js';
import { WORLD, ISLE, ISLE_SIDE, SNOW_LINE, WATER_DEPTH, isleEdge } from './shared/blocks.js';
import { TUNNEL_TOP, TUNNEL_BOTTOM, tunnelKey, earthAt, SUBWAY, SUBWAY_PORTALS, HANGAR } from './shared/underground.js';

// The six sides of an underground cell: the direction to the neighbor, and the face's corners
// (seen from inside the cell, so the tunnel's walls face into it).
const SIDES = [
  [[0, 1, 0], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]]],
  [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]],
  [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
  [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]],
];

const SIZE = WORLD.max - WORLD.min + 1;
const TUNNEL_CHUNK = 32;
const tunnelChunk = (x, z) => `${Math.floor(x / TUNNEL_CHUNK)},${Math.floor(z / TUNNEL_CHUNK)}`;
// In the hole map: a hole, and deep water (the grass isn't drawn at either; under deep water,
// the sandy bottom is).
const HOLE = 255, WATER = 128;
// The banks of deep water: [dx, dz, geometry] (from the bottom up to the ground).
const BANKS = [
  [0, -1, new THREE.PlaneGeometry(1, WATER_DEPTH).translate(0.5, -WATER_DEPTH / 2, 0)],
  [0, 1, new THREE.PlaneGeometry(1, WATER_DEPTH).rotateY(Math.PI).translate(0.5, -WATER_DEPTH / 2, 1)],
  [-1, 0, new THREE.PlaneGeometry(1, WATER_DEPTH).rotateY(Math.PI / 2).translate(0, -WATER_DEPTH / 2, 0.5)],
  [1, 0, new THREE.PlaneGeometry(1, WATER_DEPTH).rotateY(-Math.PI / 2).translate(1, -WATER_DEPTH / 2, 0.5)],
];
// Where a hole's walls go (and which neighbor has to be ground for there to be one):
// [dx, dz, geometry].
const WALLS = [
  [0, -1, new THREE.PlaneGeometry(1, 1).translate(0.5, -0.5, 0)],
  [0, 1, new THREE.PlaneGeometry(1, 1).rotateY(Math.PI).translate(0.5, -0.5, 1)],
  [-1, 0, new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2).translate(0, -0.5, 0.5)],
  [1, 0, new THREE.PlaneGeometry(1, 1).rotateY(-Math.PI / 2).translate(1, -0.5, 0.5)],
];

export class Ground {
  constructor(scene, textures) {
    this.scene = scene;
    this.holes = new Set();
    // One byte per cell of the world: 255 where there's a hole (the grass isn't drawn there).
    this.holeData = new Uint8Array(SIZE * SIZE);
    this.holeMap = new THREE.DataTexture(this.holeData, SIZE, SIZE, THREE.RedFormat, THREE.UnsignedByteType);
    this.holeMap.magFilter = this.holeMap.minFilter = THREE.NearestFilter;
    this.holeMap.needsUpdate = true;
    this.buildPlane(textures);
    this.buildEdge();
    // Inside the holes: dirt walls (grassy along the top) and the bedrock at the bottom.
    this.wallMaterial = new THREE.MeshStandardMaterial({ map: textures.grass_side.map, normalMap: textures.grass_side.normalMap, roughness: 0.95 });
    this.floorMaterial = new THREE.MeshStandardMaterial({ map: textures.bedrock.map, normalMap: textures.bedrock.normalMap, roughness: 0.9 });
    this.floorGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, -1, 0.5);
    this.meshes = [];
    this.capacity = 0;
    // Secret tunnels (only Tunnel Diggers have any): earth walls up top, rock further down, the
    // bedrock at the bottom. A little darker than outside: it's underground.
    this.tunnels = new Set();
    this.tunnelMaterials = {
      dirt: new THREE.MeshStandardMaterial({ map: textures.dirt.map, normalMap: textures.dirt.normalMap, roughness: 0.95, color: 0xb8a898, side: THREE.DoubleSide }),
      stone: new THREE.MeshStandardMaterial({ map: textures.stone.map, normalMap: textures.stone.normalMap, roughness: 0.9, color: 0xa8a8b0, side: THREE.DoubleSide }),
      bedrock: new THREE.MeshStandardMaterial({ map: textures.bedrock.map, normalMap: textures.bedrock.normalMap, roughness: 0.9, side: THREE.DoubleSide }),
    };
    this.tunnelMaterials.lamp = new THREE.MeshBasicMaterial({ color: 0xfff2c4, side: THREE.DoubleSide });
    // The subway's stations (since v1.4: open for everyone, see SUBWAY in underground.js): tiled
    // walls and ceiling, a concrete floor.
    this.tunnelMaterials.tile = new THREE.MeshStandardMaterial({ map: textures.subway_tile.map, normalMap: textures.subway_tile.normalMap, roughness: 0.5, color: 0xffffff, side: THREE.DoubleSide });
    this.tunnelMaterials.floor = new THREE.MeshStandardMaterial({ map: textures.concrete.map, normalMap: textures.concrete.normalMap, roughness: 0.9, color: 0x9a9ea4, side: THREE.DoubleSide });
    // The secret hangar's walls (since v1.37): dark steel.
    this.tunnelMaterials.steel = new THREE.MeshStandardMaterial({ map: textures.concrete.map, normalMap: textures.concrete.normalMap, roughness: 0.6, color: 0x4a5564, side: THREE.DoubleSide });
    this.subwayHoles = new Set(); // "x,z": the tops of the subway's stairs (the grass isn't drawn there)
    this.tunnelChunks = new Map(); // chunk -> its meshes
    this.tunnelIndex = new Map(); // chunk -> the tunnels in it ("x,y,z")
    this.dirtyChunks = new Set(); // chunks to draw again
    // Deep water (since v0.73): a sandy bottom down below, and sandy banks round the edge.
    this.water = new Set();
    this.bankMaterial = new THREE.MeshStandardMaterial({ map: textures.sand.map, normalMap: textures.sand.normalMap, roughness: 0.95, color: 0xb8b0a0 });
    this.bankMeshes = [];
    this.bankCapacity = 0;
    this.buildBottom(textures);
    this.buildIsle(textures);
  }

  // Paradise Island (since v1.49; the blocks on it: shared/isle.js), far out in the sea: grass, a
  // sandy beach all round that slopes down into the water, and the sea as far as you can see.
  // Two meshes, drawn only when you're over there (see showIsle).
  buildIsle(textures) {
    this.isle = new THREE.Group();
    this.isle.visible = false;
    const span = ISLE.size + 60, geo = new THREE.PlaneGeometry(span, span, 126, 126).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, shore = new Float32Array(pos.count), uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + ISLE.cx, z = pos.getZ(i) + ISLE.cz, e = isleEdge(x, z);
      pos.setY(i, -2.2 * Math.min(1, Math.max(0, (e - 0.94) / 0.35)));
      shore[i] = Math.min(2, e);
      uv.setXY(i, x, -z);
    }
    geo.setAttribute('shore', new THREE.BufferAttribute(shore, 1));
    geo.computeVertexNormals();
    const tile = t => {
      const c = t.clone();
      c.needsUpdate = true;
      return c;
    };
    // (Hazy far out, but it's still an island in the sea, all the way to the horizon.)
    const hazy = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('fogColor, fogFactor', 'fogColor, fogFactor * 0.5'));
    };
    const sand = tile(textures.sand.map), material = new THREE.MeshStandardMaterial({ map: tile(textures.grass_top.map), normalMap: tile(textures.grass_top.normalMap), roughness: 0.95 });
    material.onBeforeCompile = shader => {
      shader.uniforms.sandMap = { value: sand };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float shore;\nvarying float vShore;\nvarying vec2 vGround;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShore = shore;\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vShore;\nvarying vec2 vGround;\nuniform sampler2D sandMap;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float big = sin(vGround.x * 0.07) * cos(vGround.y * 0.05) * 0.5 + sin(vGround.x * 0.023 + vGround.y * 0.031) * 0.5;
          diffuseColor.rgb *= 0.92 + big * 0.1;
          float beach = smoothstep(0.7, 0.8, vShore + sin(vGround.x * 0.3) * cos(vGround.y * 0.27) * 0.03);
          vec3 sandy = texture2D(sandMap, vMapUv).rgb * mix(1.08, 0.62, smoothstep(0.93, 1.04, vShore)); // (wet, by the water)
          diffuseColor.rgb = mix(diffuseColor.rgb, sandy, beach);`);
      lampLit(shader);
      hazy(shader);
    };
    const land = new THREE.Mesh(geo, material);
    land.position.set(ISLE.cx, 0, ISLE.cz);
    land.receiveShadow = true;
    const wide = 1800, waves = textures.water?.normalMap ? tile(textures.water.normalMap) : null;
    if (waves) waves.repeat.set(wide / 6, wide / 6);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x35a9cf, roughness: 0.22, metalness: 0.1, normalMap: waves, transparent: true, opacity: 0.9 }));
    sea.position.set(ISLE.cx, -0.5, ISLE.cz);
    sea.material.onBeforeCompile = hazy;
    this.waves = waves;
    this.isle.add(land, sea);
    this.scene.add(this.isle);
  }

  // (Every frame: x is where the camera is.)
  showIsle(x, dt) {
    this.isle.visible = x > ISLE_SIDE;
    this.plane.visible = this.bottom.visible = !this.isle.visible; // (the main world's a long way off)
    if (!this.isle.visible || !this.waves) return;
    this.waves.offset.x = (this.waves.offset.x + dt * 0.12) % 1;
    this.waves.offset.y = (this.waves.offset.y + dt * 0.07) % 1;
  }

  setTunnels(set) {
    this.tunnels = set;
    this.rebuild();
    this.rebuildTunnels();
  }

  // The subway's stations (from SUBWAY, once it's set): drawn like tunnels, for everyone.
  setSubway() {
    this.subwayHoles = new Set();
    for (const k of SUBWAY) {
      const [x, y, z] = k.split(',').map(Number);
      if (y === -1) this.subwayHoles.add(`${x},${z}`);
    }
    this.remark();
    this.rebuild();
    this.rebuildTunnels();
  }
  isHole(k) {
    return this.holes.has(k) || this.subwayHoles.has(k);
  }
  isTunnel(k) {
    return this.tunnels.has(k) || SUBWAY.has(k);
  }

  // ---------- Tunnels ----------
  // Drawn in chunks (32 x 32 blocks: since v0.90, when the tunnel borer came, digging along fast),
  // so digging or filling a spot only draws its own chunk again. The chunks to draw again are
  // gathered up (tunnelChanged) and drawn a few times a second (flush, from the main loop).

  // Every tunnel, drawn again from scratch (a whole new set of them).
  rebuildTunnels() {
    for (const k of [...this.tunnelChunks.keys()]) this.dropTunnelChunk(k);
    this.tunnelIndex = new Map();
    for (const k of [...this.tunnels, ...SUBWAY]) {
      const [x, y, z] = k.split(',').map(Number);
      if (y > TUNNEL_TOP) continue; // (the tops of the stairs: holes)
      const c = tunnelChunk(x, z);
      if (!this.tunnelIndex.has(c)) this.tunnelIndex.set(c, new Set());
      this.tunnelIndex.get(c).add(k);
    }
    for (const c of this.tunnelIndex.keys()) this.buildTunnelChunk(c);
  }

  // (x, y, z) underground was dug out or filled in (it's already in, or out of, this.tunnels; y -1:
  // the ground over a tunnel). Its chunk, and the next one if it's on the edge, get drawn again.
  tunnelChanged(x, y, z) {
    if (y < -1) {
      const k = tunnelKey(x, y, z), c = tunnelChunk(x, z);
      if (!this.tunnelIndex.has(c)) this.tunnelIndex.set(c, new Set());
      if (this.isTunnel(k)) this.tunnelIndex.get(c).add(k);
      else this.tunnelIndex.get(c).delete(k);
      if (y === TUNNEL_TOP && this.holes.has(`${x},${z}`)) this.holesDirty = true; // (a hole's floor, over the tunnel)
    }
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) this.dirtyChunks.add(tunnelChunk(x + dx, z + dz));
  }

  // Draws whatever's changed: the holes, and the tunnel chunks.
  flush() {
    if (this.holesDirty) {
      this.holesDirty = false;
      this.rebuild();
    }
    if (!this.dirtyChunks.size) return;
    for (const c of this.dirtyChunks) this.buildTunnelChunk(c);
    this.dirtyChunks.clear();
  }

  dropTunnelChunk(c) {
    for (const m of this.tunnelChunks.get(c) || []) {
      this.scene.remove(m);
      m.geometry.dispose();
    }
    this.tunnelChunks.delete(c);
  }

  // The inside of the tunnels in one chunk: a face wherever a tunnel meets solid earth, and little
  // lamps along the walls (every few blocks, up off the floor).
  buildTunnelChunk(c) {
    this.dropTunnelChunk(c);
    const cells = this.tunnelIndex.get(c);
    if (!cells?.size) {
      this.tunnelIndex.delete(c);
      return;
    }
    const parts = { dirt: { pos: [], uv: [], idx: [] }, stone: { pos: [], uv: [], idx: [] }, bedrock: { pos: [], uv: [], idx: [] }, lamp: { pos: [], uv: [], idx: [] }, tile: { pos: [], uv: [], idx: [] }, floor: { pos: [], uv: [], idx: [] }, steel: { pos: [], uv: [], idx: [] } };
    // (Where the trains' tunnels go on out of a station: no wall there.)
    const solid = (x, y, z) => (y === -1 ? !this.isHole(`${x},${z}`) : y < TUNNEL_BOTTOM || (y <= TUNNEL_TOP && !this.isTunnel(tunnelKey(x, y, z)) && !SUBWAY_PORTALS.has(tunnelKey(x, y, z))));
    const quad = (p, corners) => {
      const base = p.pos.length / 3;
      for (const c of corners) p.pos.push(c[0], c[1], c[2]);
      p.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      p.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    for (const k of cells) {
      const [x, y, z] = k.split(',').map(Number);
      const station = SUBWAY.has(k) && !this.tunnels.has(k);
      for (const [[dx, dy, dz], corners] of SIDES) {
        const ny = y + dy;
        if (!solid(x + dx, ny, z + dz)) continue;
        quad(parts[station ? (dy < 0 ? 'floor' : HANGAR.has(k) ? 'steel' : 'tile') : ny < TUNNEL_BOTTOM ? 'bedrock' : earthAt(ny)], corners.map(([cx, cy, cz]) => [x + cx, y + cy, z + cz]));
        if (station) continue; // (lit by its own lights)
        // A lamp on the wall: one block up off the floor, every 5 blocks along.
        const along = dx ? z : x;
        if (dy || ((along % 5) + 5) % 5 || !this.isTunnel(tunnelKey(x, y - 1, z))) continue;
        const cx = x + 0.5 + dx * 0.47, cz = z + 0.5 + dz * 0.47, tx = dz ? 0.12 : 0, tz = dx ? 0.12 : 0;
        quad(parts.lamp, [[cx - tx, y + 0.3, cz - tz], [cx + tx, y + 0.3, cz + tz], [cx + tx, y + 0.62, cz + tz], [cx - tx, y + 0.62, cz - tz]]);
      }
    }
    const meshes = [];
    for (const [name, p] of Object.entries(parts)) {
      if (!p.idx.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
      geo.setIndex(p.idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, this.tunnelMaterials[name]);
      mesh.receiveShadow = name !== 'lamp';
      this.scene.add(mesh);
      meshes.push(mesh);
    }
    this.tunnelChunks.set(c, meshes);
  }

  // The season (see seasons.js): snow (0..1) all over, and a tint for the grass.
  setSeason(snow, tint) {
    this.seasonSnow ??= { value: 0 };
    this.seasonTint ??= { value: new THREE.Color(1, 1, 1) };
    this.seasonSnow.value = snow;
    this.seasonTint.value.copy(tint);
  }

  buildPlane(textures) {
    this.seasonSnow ??= { value: 0 };
    this.seasonTint ??= { value: new THREE.Color(1, 1, 1) };
    const groundTex = textures.grass_top;
    const repeat = Math.ceil((WORLD.max - WORLD.min + 1) / 100) * 100 + 160; // (the whole world, and a bit past the edge)
    const map = groundTex.map.clone();
    const normalMap = groundTex.normalMap.clone();
    for (const t of [map, normalMap]) {
      t.repeat.set(repeat, repeat);
      t.needsUpdate = true;
    }
    const geo = new THREE.PlaneGeometry(repeat, repeat, 240, 240).rotateX(-Math.PI / 2);
    // Gentle large-scale color variation hides the texture repeating.
    const colors = [];
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const n = Math.sin(x * 0.07) * Math.cos(z * 0.05) * 0.5 + Math.sin(x * 0.023 + z * 0.031) * 0.5;
      const k = 0.9 + n * 0.1;
      colors.push(k * (0.97 + n * 0.03), k, k * (0.95 - n * 0.05));
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const material = new THREE.MeshStandardMaterial({ map, normalMap, vertexColors: true, roughness: 0.95 });
    const holeMap = this.holeMap;
    material.onBeforeCompile = shader => {
      shader.uniforms.holeMap = { value: holeMap };
      shader.uniforms.holeRect = { value: new THREE.Vector3(WORLD.min, WORLD.min, SIZE) };
      shader.uniforms.snowLine = { value: SNOW_LINE };
      shader.uniforms.seasonSnow = this.seasonSnow; // (winter: snow everywhere)
      shader.uniforms.seasonTint = this.seasonTint; // (spring greener, fall golden)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vGround;\nuniform sampler2D holeMap;\nuniform vec3 holeRect;\nuniform float snowLine;\nuniform float seasonSnow;\nuniform vec3 seasonTint;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          vec2 huv = (vGround - holeRect.xy) / holeRect.z;
          if (huv.x >= 0.0 && huv.y >= 0.0 && huv.x < 1.0 && huv.y < 1.0 && texture2D(holeMap, huv).r > 0.25) discard;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          // Up north the grass is under snow (with a wavy edge, not a straight line).
          diffuseColor.rgb *= seasonTint;
          float snowK = max(seasonSnow, smoothstep(snowLine + 5.0, snowLine - 5.0, vGround.y + sin(vGround.x * 0.09) * 4.0 + sin(vGround.x * 0.27) * 1.5));
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.85, 0.93) * (0.82 + lum * 0.7), snowK);`);
  lampLit(shader); // (lamps light up the grass round them: see lightpools.js)
    };
    const ground = new THREE.Mesh(geo, material);
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.plane = ground;
  }

  // A soft force-field marks the edge of the world.
  buildEdge() {
    const fc = document.createElement('canvas');
    fc.width = 4;
    fc.height = 64;
    const g = fc.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(90,180,255,0)');
    grad.addColorStop(1, 'rgba(90,180,255,0.55)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 64);
    const fieldMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fc), transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const span = WORLD.max - WORLD.min + 1, h = 4, mid = (WORLD.min + WORLD.max + 1) / 2;
    for (const [x, z, ry] of [[mid, WORLD.min, 0], [mid, WORLD.max + 1, 0], [WORLD.min, mid, Math.PI / 2], [WORLD.max + 1, mid, Math.PI / 2]]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(span, h), fieldMat);
      wall.position.set(x, h / 2, z);
      wall.rotation.y = ry;
      this.scene.add(wall);
    }
  }

  // ---------- Deep water ----------

  // The sandy bottom: one big plane down below the whole world, only drawn under deep water.
  buildBottom(textures) {
    const repeat = Math.ceil((WORLD.max - WORLD.min + 1) / 100) * 100 + 160;
    const map = textures.sand.map.clone(), normalMap = textures.sand.normalMap.clone();
    for (const t of [map, normalMap]) {
      t.repeat.set(repeat, repeat);
      t.needsUpdate = true;
    }
    const material = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.95, color: 0xc8c0a8 });
    const holeMap = this.holeMap;
    material.onBeforeCompile = shader => {
      shader.uniforms.holeMap = { value: holeMap };
      shader.uniforms.holeRect = { value: new THREE.Vector3(WORLD.min, WORLD.min, SIZE) };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vGround;\nuniform sampler2D holeMap;\nuniform vec3 holeRect;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          vec2 huv = (vGround - holeRect.xy) / holeRect.z;
          if (huv.x < 0.0 || huv.y < 0.0 || huv.x >= 1.0 || huv.y >= 1.0) discard;
          float hm = texture2D(holeMap, huv).r;
          if (hm < 0.25 || hm > 0.75) discard;`);
    };
    const bottom = new THREE.Mesh(new THREE.PlaneGeometry(repeat, repeat).rotateX(-Math.PI / 2), material);
    bottom.position.y = -WATER_DEPTH;
    bottom.receiveShadow = true;
    this.scene.add(bottom);
    this.bottom = bottom;
  }

  // Where the deep water is ("x,z" cells: see World.water).
  setWater(cells) {
    this.water = new Set(cells);
    this.remark();
    this.rebuildBanks();
  }

  setWaterCell(x, z, on) {
    const k = `${x},${z}`;
    if (on === this.water.has(k)) return;
    if (on) this.water.add(k);
    else this.water.delete(k);
    this.mark(k);
    clearTimeout(this.bankTimer); // (lots of water at once, like a lake being filled in: once, after)
    this.bankTimer = setTimeout(() => this.rebuildBanks(), 50);
  }

  // The banks: a sandy wall wherever deep water meets the ground.
  rebuildBanks() {
    const cells = [];
    for (const k of this.water) {
      const [x, z] = k.split(',').map(Number);
      BANKS.forEach(([dx, dz], i) => {
        const nk = `${x + dx},${z + dz}`;
        if (!this.water.has(nk) && !this.isHole(nk)) cells.push([i, x, z]);
      });
    }
    if (cells.length > this.bankCapacity) {
      for (const m of this.bankMeshes) {
        this.scene.remove(m);
        m.dispose();
      }
      this.bankCapacity = Math.max(256, cells.length * 2);
      this.bankMeshes = BANKS.map(([, , geo]) => {
        const mesh = new THREE.InstancedMesh(geo, this.bankMaterial, this.bankCapacity);
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        return mesh;
      });
    }
    if (!this.bankMeshes.length) return;
    const m = new THREE.Matrix4(), counts = [0, 0, 0, 0];
    for (const [i, x, z] of cells) this.bankMeshes[i].setMatrixAt(counts[i]++, m.makeTranslation(x, 0, z));
    this.bankMeshes.forEach((mesh, i) => {
      mesh.count = counts[i];
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  // ---------- Holes ----------

  set(list) {
    this.holes = new Set(list.map(([x, z]) => `${x},${z}`));
    this.remark();
    this.rebuild();
  }

  remark() {
    this.holeData.fill(0);
    for (const k of this.water) this.mark(k);
    for (const k of this.holes) this.mark(k);
    for (const k of this.subwayHoles) this.mark(k);
  }

  setHole(x, z, on) {
    const k = `${x},${z}`;
    if (on === this.holes.has(k)) return;
    if (on) this.holes.add(k);
    else this.holes.delete(k);
    this.mark(k);
    this.holesDirty = true; // (drawn on the next flush)
    if (this.tunnels.size || SUBWAY.size) this.tunnelChanged(x, -1, z); // (a tunnel's roof opened, or closed)
  }

  mark(k) {
    const v = this.isHole(k) ? HOLE : this.water.has(k) ? WATER : 0;
    const [x, z] = k.split(',').map(Number);
    if (x < WORLD.min || x > WORLD.max || z < WORLD.min || z > WORLD.max) return;
    this.holeData[(z - WORLD.min) * SIZE + (x - WORLD.min)] = v;
    this.holeMap.needsUpdate = true;
  }

  // Draws every hole again (there are never very many, and they don't change often).
  rebuild() {
    const all = this.subwayHoles.size ? [...this.holes, ...this.subwayHoles] : this.holes;
    const n = this.holes.size + this.subwayHoles.size;
    if (n > this.capacity) {
      for (const m of this.meshes) {
        this.scene.remove(m);
        m.dispose();
      }
      this.capacity = Math.max(64, n * 2);
      this.meshes = [this.floorGeometry, ...WALLS.map(w => w[2])].map((geo, i) => {
        const mesh = new THREE.InstancedMesh(geo, i ? this.wallMaterial : this.floorMaterial, this.capacity);
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        return mesh;
      });
    }
    if (!this.meshes.length) return;
    const m = new THREE.Matrix4();
    const counts = [0, 0, 0, 0, 0];
    for (const k of all) {
      const [x, z] = k.split(',').map(Number);
      m.makeTranslation(x, 0, z);
      if (!this.isTunnel(tunnelKey(x, TUNNEL_TOP, z))) this.meshes[0].setMatrixAt(counts[0]++, m); // (no floor over a tunnel)
      WALLS.forEach(([dx, dz], i) => {
        if (!this.isHole(`${x + dx},${z + dz}`)) this.meshes[i + 1].setMatrixAt(counts[i + 1]++, m);
      });
    }
    this.meshes.forEach((mesh, i) => {
      mesh.count = counts[i];
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
}
