// Which people are drawn, and which cast shadows (part of main.js: see SPLIT-PLAN.md).
import { g } from './g.js';

// Someone far off isn't drawn (on the lower settings), and only people near you cast shadows
// (since v0.86: each person is a dozen parts, and with 60 people about town their shadows were
// most of the work of drawing the shadows in the town square). Each part remembers whether it
// casts one at all.
const PEOPLE_SHADOWS = 30;
export function showPerson(a, viewSq) {
  const d2 = a.pos.distanceToSquared(g.camera.position);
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
