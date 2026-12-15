// Fancy lighting: live reflections of the world around you, and a soft glow (bloom)
// around bright things like lamps, fireworks, headlights and the sun.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Every so often a little 6-sided camera takes a picture of everything around you.
// Shiny things (cars, glass, metal, water, mirrors) then reflect that picture, so they
// show the real buildings, sky, sunset and street lamps instead of a plain sky.
export class Reflections {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.size = 0;
    this.interval = 1.5;
    this.timer = 0;
    this.lastPos = new THREE.Vector3(1e9, 0, 0);
    this.staticEnv = scene.environment;
    this.envTarget = null;
    this.side = null; // (which side of the picture is next, while one is being taken)
    // Shiny materials get the reflection picture directly, at full strength, while
    // everything else only gets a gentle amount of it as soft light.
    this.shiny = new Set();
  }

  addShiny(material, strength) {
    material.userData.envStrength = strength;
    this.shiny.add(material);
  }

  removeShiny(material) {
    this.shiny.delete(material);
  }

  // Called every frame. With the plain sky picture (no live reflections), shiny
  // things are dimmed at night so they don't reflect a daytime sky.
  refresh(dayK) {
    const tex = this.scene.environment;
    for (const m of this.shiny) {
      if (m.envMap !== tex) {
        if (!m.envMap) m.needsUpdate = true;
        m.envMap = tex;
      }
      m.envMapIntensity = m.userData.envStrength * (this.live ? 1 : 0.1 + 0.9 * dayK);
    }
  }

  // size 0 turns live reflections off (and goes back to the plain sky).
  configure(size, interval) {
    this.interval = interval;
    if (size === this.size) return;
    this.size = size;
    this.cubeTarget?.dispose();
    this.cubeTarget = null;
    if (!size) {
      this.scene.environment = this.staticEnv;
      this.envTarget?.dispose();
      this.envTarget = null;
      return;
    }
    this.cubeTarget = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType });
    this.cubeCamera = new THREE.CubeCamera(0.3, 500, this.cubeTarget);
    this.timer = 0;
    this.side = null;
  }

  get live() {
    return this.size > 0;
  }

  // Takes the picture a bit at a time, so no one frame has to draw the world over and over
  // (since v0.86). It used to take all six sides at once and blur them, in a single frame: six
  // extra drawings of everything round you, out to 500 blocks, every couple of seconds (or
  // every second, driving): about 15,000 extra things to draw in that one frame, and the game
  // froze for a moment each time. Now each side is its own frame, then the blur, and each
  // side only shows what's nearby (see near: at 64 pixels across, nobody can tell).
  //
  // hold: don't take a picture just now (fireworks are lighting up the sky: a picture taken
  // then would keep everything tinted and bright for seconds after the flash had gone).
  // busy: something else heavy is being drawn this frame (the shadows): wait for the next.
  // near(position) shows only what's near there; mine() puts back what you see.
  // Returns whether it drew anything this frame.
  update(dt, camera, { hide = [], hold = false, busy = false, near = null, mine = null } = {}) {
    if (!this.size) return false;
    this.timer -= dt;
    if (hold || busy) return false;
    if (this.side === null) {
      // Retake the picture every so often, or sooner after moving a good way (but not more
      // than about once a second, even when driving fast).
      const moved = camera.position.distanceTo(this.lastPos) > 8 && this.timer < this.interval - 1;
      if (this.timer > 0 && !moved) return false;
      this.timer = this.interval;
      this.lastPos.copy(camera.position);
      this.cubeCamera.position.copy(camera.position);
      this.cubeCamera.updateMatrixWorld();
      this.side = 0;
    }
    if (this.side < 6) {
      near?.(this.cubeCamera.position);
      this.drawSide(this.side++, hide);
      mine?.();
      return true;
    }
    // All six sides taken: blur it for rough surfaces (that's what PMREM does), then use it
    // everywhere. (Into the same picture as last time, when it's the same size: no new one.)
    this.side = null;
    const reuse = this.envTarget && this.envSize === this.size ? this.envTarget : null;
    const env = this.pmrem.fromCubemap(this.cubeTarget.texture, reuse);
    this.scene.environment = env.texture;
    if (env !== this.envTarget) this.envTarget?.dispose();
    this.envTarget = env;
    this.envSize = this.size;
    return true;
  }

  // One side of the picture (what CubeCamera.update does for all six at once).
  drawSide(i, hide) {
    const r = this.renderer, cube = this.cubeCamera, target = this.cubeTarget;
    if (cube.coordinateSystem !== r.coordinateSystem) {
      cube.coordinateSystem = r.coordinateSystem;
      cube.updateCoordinateSystem();
    }
    const { autoClear } = r;
    const shadows = r.shadowMap.needsUpdate;
    const before = [r.getRenderTarget(), r.getActiveCubeFace(), r.getActiveMipmapLevel()];
    r.autoClear = true;
    r.shadowMap.needsUpdate = false; // (reuse the shadows already drawn)
    const wasVisible = hide.map(o => o.visible);
    for (const o of hide) o.visible = false;
    // Take the picture without any reflections in it. Otherwise mirrors would reflect
    // the last picture, which showed the mirrors... and it gets brighter every time.
    const ambient = this.scene.environmentIntensity;
    this.scene.environmentIntensity = 0;
    const strength = [];
    for (const m of this.shiny) {
      strength.push(m.envMapIntensity);
      m.envMapIntensity = 0;
    }
    const mips = target.texture.mipmapsAutoUpdate;
    target.texture.mipmapsAutoUpdate = i === 5 && mips; // (made once the last side is in)
    r.setRenderTarget(target, i, 0);
    r.render(this.scene, cube.children[i]);
    target.texture.mipmapsAutoUpdate = mips;
    r.setRenderTarget(...before);
    let k = 0;
    for (const m of this.shiny) m.envMapIntensity = strength[k++];
    this.scene.environmentIntensity = ambient;
    hide.forEach((o, j) => (o.visible = wasVisible[j]));
    r.autoClear = autoClear;
    r.shadowMap.needsUpdate = shadows;
  }
}

// Bloom: bright things get a soft glow. Stronger at night, when lamps and fireworks pop.
export class Glow {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.4, 0.25, 2.5);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.enabled = false;
  }

  setSize(w, h, pixelRatio) {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
  }

  // dayK: 1 in the day, 0 at night. glare: 0..1, how low the sun is (mornings and evenings).
  render(dayK, glare = 0) {
    // In daylight only really bright things (like the sun) glow; at night lamps,
    // headlights, TVs and fireworks do too. While the sun is low the sky stays out of it
    // (the sunset glow smeared over everything made it hard to see).
    const k = Math.max(dayK, glare);
    this.bloom.threshold = 3.2 + 7 * k; // only really bright things glow, and gently
    this.bloom.strength = (0.22 - 0.12 * dayK) * (1 - 0.5 * glare);
    this.composer.render();
  }
}
