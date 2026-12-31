// Things far beyond the haze aren't drawn (since v0.87). The world's blocks, vehicles and people
// already stopped being drawn out there, but everything else was drawn wherever it was: a
// carousel at Fun Land (52 pieces) from the airport 400 blocks away, the farm's animals and a
// snowman from everywhere in town. You couldn't see any of it (the haze hides it), but drawing
// it all was hundreds of extra things to draw each frame, on the slowest computers too.
//
// Each piece's place and size is checked (a quarter of them each frame), and one lying wholly
// beyond the haze goes on a layer of its own that your camera doesn't draw. Its own `visible`
// is never touched (the game uses that for its own reasons). Left alone: things that look
// after their own distance or are meant to be seen from afar (the sky, the moon and stars,
// glows, fireworks: anything the haze doesn't cover), particles and other things drawn many at
// once (InstancedMesh, Points), and anything that asked not to be checked (frustumCulled off).
import * as THREE from 'three';

export const FAR_LAYER = 30;
const MARGIN = 8; // (a little past the haze, so nothing pops out where it could still be seen)
const COLLECT_EVERY = 2; // seconds between looking for new things in the scene

export class FarCull {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.timer = 0;
    this.next = 0;
    this.sphere = new THREE.Sphere();
    this.hidden = 0; // (how many are on the far layer just now: for checking)
  }

  // Everything that could be checked.
  collect() {
    const list = [];
    this.scene.traverse(o => {
      if (!(o.isMesh || o.isLine || o.isSprite) || o.isInstancedMesh || o.isSkinnedMesh || !o.frustumCulled) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (mats.some(m => !m || m.fog === false)) return; // (meant to show through the haze)
      list.push(o);
    });
    // Anything no longer in the scene goes back to normal, in case it's added again.
    const now = new Set(list);
    for (const o of this.list) {
      if (!now.has(o) && o.userData.farCulled) {
        this.show(o);
        this.hidden--;
      }
    }
    this.list = list; // (checking carries on where it was: on a slow computer it might not have reached the end yet)
  }

  show(o) {
    o.layers.set(0);
    o.userData.farCulled = false;
  }

  // viewer: where you're looking from; distance: how far the haze reaches; also: somewhere else
  // that's being looked from too (on the airliner: the cabin, and the world out of its windows).
  update(dt, viewer, distance, also = viewer) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = COLLECT_EVERY;
      this.collect();
    }
    const list = this.list, n = Math.ceil(list.length / 4), limit = distance + MARGIN, s = this.sphere;
    for (let k = 0; k < n && list.length; k++) {
      if (this.next >= list.length) this.next = 0;
      const o = list[this.next++], geo = o.geometry;
      if (!geo) continue;
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      s.copy(geo.boundingSphere).applyMatrix4(o.matrixWorld);
      const far = Math.min(s.center.distanceTo(viewer), s.center.distanceTo(also)) - s.radius > limit;
      if (far === !!o.userData.farCulled) continue;
      if (far) {
        o.layers.set(FAR_LAYER);
        o.userData.farCulled = true;
        this.hidden++;
      } else {
        this.show(o);
        this.hidden--;
      }
    }
  }

  // (Graphics settings changed, or leaving the game: everything back to normal.)
  reset() {
    for (const o of this.list) if (o.userData.farCulled) this.show(o);
    this.hidden = 0;
    this.timer = 0;
  }
}
