// Light from every lamp, lighting up the area round it. Real lights are costly, so only the
// closest few lamps get one (daynight.js); everything else comes from a small "light map": a
// picture of the 256×256 blocks round you, one pixel per block, holding how much lamp light
// falls there (and how high the lamp is). Blocks and the grass read it in their shaders and
// light up by it: every lamp you can see brightens the ground, walls and floors round it,
// for one texture lookup (no extra lights or draw calls). Since v0.92 (before that, these were
// glowing circles painted on the floor).
import * as THREE from 'three';
import { BLOCKS, blockId, lightOff } from './shared/blocks.js';

const SIZE = 256; // blocks across (one pixel each)
const STEP = 32; // the map moves in steps this big as you walk
const REACH = 0.42; // how far a lamp's light spreads, as a part of its range (street lamp: 14 blocks)
const REACH_INDOOR = 0.3; // (indoors less, so less light shows through the walls outside)
const GLOW = 0.32; // how bright the middle of a lamp's pool is
const SCALE = 2; // pixel 255 = this much light
const N = SIZE * SIZE;

const data = new Uint8Array(N * 4);
const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
texture.magFilter = texture.minFilter = THREE.LinearFilter;
texture.generateMipmaps = false;
texture.needsUpdate = true;

// Shared by every material that's lit by it (world.js, ground.js). rect = left x, top z, size.
export const LAMP_MAP = { lampMap: { value: texture }, lampRect: { value: new THREE.Vector3(0, 0, SIZE) } };

// Add the lamp light to a MeshStandardMaterial's shader (call from its onBeforeCompile).
// The light is for things near the lamp's height: a lamp on the ground lights the walls round
// it, not the roof 10 blocks up.
export function lampLit(shader) {
  shader.uniforms.lampMap = LAMP_MAP.lampMap;
  shader.uniforms.lampRect = LAMP_MAP.lampRect;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLampAt;')
    .replace('#include <project_vertex>', `{
        vec4 lampAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          lampAt = instanceMatrix * lampAt;
        #endif
        vLampAt = (modelMatrix * lampAt).xyz;
      }
      #include <project_vertex>`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLampAt;\nuniform sampler2D lampMap;\nuniform vec3 lampRect;')
    .replace('#include <aomap_fragment>', `{
        vec2 luv = (vLampAt.xz - lampRect.xy) / lampRect.z;
        if (luv.x > 0.0 && luv.y > 0.0 && luv.x < 1.0 && luv.y < 1.0) {
          vec4 lm = texture2D(lampMap, luv);
          float dy = vLampAt.y - lm.a * 127.5;
          float near = 1.0 - smoothstep(dy < 0.0 ? 5.0 : 3.5, dy < 0.0 ? 10.0 : 7.0, abs(dy));
          reflectedLight.indirectDiffuse += material.diffuseColor * lm.rgb * ${SCALE.toFixed(1)} * near;
        }
      }
      #include <aomap_fragment>`);
}

export class LightPools {
  constructor() {
    this.version = -1;
    this.holiday = null;
    this.cx = null; // the map's left-top corner
    this.cz = null;
    this.lampK = -1;
    this.dirty = false;
    this.lastBuild = 0;
    // Light from outdoor lamps (on at night) and indoor ones (always on), kept apart so dusk
    // only has to mix them again, not redraw every lamp.
    this.outdoor = new Float32Array(N * 3);
    this.indoor = new Float32Array(N * 3);
    this.weight = new Float32Array(N); // (the brightest lamp on each pixel sets its height)
    this.height = new Uint8Array(N);
    this.color = new THREE.Color();
    this.white = new THREE.Color(1, 1, 1);
  }

  // The floor under a lamp: for lamps you can bump into, look beside them (not under
  // their own post); for hanging lights, straight down.
  floorFor(world, x, y, z, def) {
    const [cx, cz] = def.box || def.shape !== 'model' ? [x + 1, z] : [x, z];
    for (let fy = y - (cx === x ? 1 : 0); fy >= 0; fy--) if (world.isSolid(cx, fy, cz)) return fy + 1;
    return 0;
  }

  rebuild(world) {
    const { outdoor, indoor, weight, height, color, white, cx, cz } = this;
    outdoor.fill(0);
    indoor.fill(0);
    weight.fill(0);
    height.fill(0);
    for (const k of world.lamps) {
      const [x, y, z] = k.split(',').map(Number);
      const v = world.get(x, y, z);
      const block = BLOCKS[blockId(v)];
      const light = block?.light;
      if (!light || lightOff(v)) continue;
      const x0 = x + 0.5 - cx, z0 = z + 0.5 - cz;
      if (x0 < -20 || z0 < -20 || x0 > SIZE + 20 || z0 > SIZE + 20) continue;
      // Lamps under a roof are indoor lamps: on in the daytime too, a bit brighter.
      const inside = light.always || world.isCovered(x, y, z);
      const r = light.range * (inside ? REACH_INDOOR : REACH);
      // (A holiday: outdoor lamps' light takes turns in its colors. Since v0.80.)
      color.set((!inside && this.holiday?.[Math.abs(x * 7 + z * 13) % this.holiday.length]) || world.lightTint(k, v) || light.color);
      color.lerp(white, 0.35).multiplyScalar(GLOW * light.power * (inside ? 1.3 : 1));
      const to = inside ? indoor : outdoor;
      // The light's height: halfway between the lamp and the floor it shines on.
      const ly = Math.max(0, Math.min(255, Math.round((y + (light.y ?? 0.5) + this.floorFor(world, x, y, z, block)) / 2 * 2)));
      const reach = r + 1.5; // (a little past the light, so the height blends smoothly at the edge)
      for (let pz = Math.max(0, Math.floor(z0 - reach)); pz < Math.min(SIZE, Math.ceil(z0 + reach)); pz++) {
        const dz = pz + 0.5 - z0;
        for (let px = Math.max(0, Math.floor(x0 - reach)); px < Math.min(SIZE, Math.ceil(x0 + reach)); px++) {
          const dx = px + 0.5 - x0, d2 = dx * dx + dz * dz;
          if (d2 >= reach * reach) continue;
          // (Bright near the lamp with a long soft edge, so each lamp makes a pool of light.)
          const i = pz * SIZE + px, t = Math.min(1, d2 / (r * r)), s = Math.sqrt(t), f = (1 - t) * (1 - t) * (0.3 + 0.7 * (1 - s) * (1 - s));
          if (f > 0) {
            to[i * 3] += color.r * f;
            to[i * 3 + 1] += color.g * f;
            to[i * 3 + 2] += color.b * f;
          }
          if (f + 1e-4 > weight[i]) {
            weight[i] = f + 1e-4;
            height[i] = ly;
          }
        }
      }
    }
  }

  // Mix outdoor and indoor light for how dark it is, into the picture the shaders read.
  mix(lampK) {
    const { outdoor, indoor, height } = this, k = 255 / SCALE;
    for (let i = 0, j = 0; i < N; i++, j += 3) {
      data[i * 4] = Math.min(255, (outdoor[j] * lampK + indoor[j]) * k);
      data[i * 4 + 1] = Math.min(255, (outdoor[j + 1] * lampK + indoor[j + 1]) * k);
      data[i * 4 + 2] = Math.min(255, (outdoor[j + 2] * lampK + indoor[j + 2]) * k);
      data[i * 4 + 3] = height[i];
    }
    texture.needsUpdate = true;
  }

  // version changes whenever the world does; lampK is 0 by day, 1 at night; at = the camera.
  update(world, version, lampK, at) {
    const cx = Math.floor(at.x / STEP) * STEP + STEP / 2 - SIZE / 2, cz = Math.floor(at.z / STEP) * STEP + STEP / 2 - SIZE / 2;
    if (cx !== this.cx || cz !== this.cz) {
      this.cx = cx;
      this.cz = cz;
      this.dirty = true;
    }
    if (version !== this.version) {
      this.version = version;
      this.dirty = true;
    }
    const now = performance.now();
    let changed = false;
    // (Building lots of blocks quickly: redraw the lamps' light at most 4 times a second.)
    if (this.dirty && now - this.lastBuild > 250) {
      this.dirty = false;
      this.lastBuild = now;
      this.rebuild(world);
      LAMP_MAP.lampRect.value.set(cx, cz, SIZE);
      changed = true;
    }
    if (changed || Math.abs(lampK - this.lampK) > 0.03 || (lampK !== this.lampK && (lampK === 0 || lampK === 1))) {
      this.lampK = lampK;
      this.mix(lampK);
    }
  }
}
