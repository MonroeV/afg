// Blowing bubbles, and their little pops (part of main.js: see SPLIT-PLAN.md).
import { g } from './g.js';

let bubbleTimer = 0, bubbleSendTimer = 0, popTimer = 0;

export function blowBubbles(dt) {
  bubbleTimer -= dt;
  bubbleSendTimer -= dt;
  if (bubbleTimer > 0) return;
  bubbleTimer = 0.12;
  const p = g.eye.clone().addScaledVector(g.lookDir, 0.8);
  p.y -= 0.1;
  const dir = [g.lookDir.x, g.lookDir.y, g.lookDir.z];
  g.effects.blowBubbles(p.x, p.y, p.z, dir, 2);
  if (bubbleSendTimer <= 0) {
    bubbleSendTimer = 0.3;
    const r = n => Math.round(n * 100) / 100;
    g.net.send({ t: 'fx', kind: 'bubbles', x: r(p.x), y: r(p.y), z: r(p.z), dir: dir.map(r) });
  }
}

// Little pops now and then while there are bubbles about.
export function popBubbles(dt) {
  popTimer -= dt;
  if (popTimer > 0 || !g.effects.bubbles.count) return;
  popTimer = 0.15 + Math.random() * 0.5;
  g.sounds.pop();
}
