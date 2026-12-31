// The movie on the plane to Paradise Island (airlineui.js): "Pip the Little Cloud", a story with
// no words in it. All the big clouds can rain, but Pip's too little: just one drop. A flower in the
// desert is thirsty. So Pip flies to the sea, drinks and drinks, gets big, and comes back to rain
// on the whole desert, till it's full of flowers and there's a rainbow.
//
// drawMovie(ctx, W, H, t): t seconds in (LENGTH of them). It's all worked out from t, so everyone
// aboard sees the same moment. MovieSound plays its tune.
export const LENGTH = 54;

const TAU = Math.PI * 2;
const clamp = v => Math.max(0, Math.min(1, v));
const ease = v => (v = clamp(v), v * v * (3 - 2 * v));
const mix = (a, b, k) => a + (b - a) * k;

function sky(ctx, W, H, top, bottom) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

// A cloud with a face. mood: -1 sad … 1 happy. s: how big.
function cloud(ctx, x, y, s, t, mood = 1, color = '#ffffff', eyes = true) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 2 + x * 0.01) * s * 0.06);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const [cx, cy, r] of [[-0.62, 0.1, 0.38], [-0.2, -0.18, 0.5], [0.3, -0.1, 0.44], [0.68, 0.14, 0.33], [0, 0.18, 0.42]]) {
    ctx.moveTo(cx + r, cy);
    ctx.arc(cx, cy, r, 0, TAU);
  }
  ctx.fill();
  if (eyes) {
    const blink = t % 3.1 < 0.12 ? 0.15 : 1;
    ctx.fillStyle = '#263238';
    for (const ex of [-0.2, 0.2]) {
      ctx.beginPath();
      ctx.ellipse(ex, 0, 0.07, 0.1 * blink, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,120,150,0.5)';
    for (const ex of [-0.38, 0.38]) {
      ctx.beginPath();
      ctx.arc(ex, 0.13, 0.08, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = '#263238';
    ctx.lineWidth = 0.045;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-0.11, 0.17);
    ctx.quadraticCurveTo(0, 0.17 + mood * 0.13, 0.11, 0.17);
    ctx.stroke();
  }
  ctx.restore();
}

function rain(ctx, x, y, w, h, t, n) {
  ctx.strokeStyle = '#4fc3f7';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const dx = ((i * 0.618) % 1 - 0.5) * w, dy = ((t * 1.5 + i * 0.37) % 1) * h;
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + dx - 1.5, y + dy + 9);
  }
  ctx.stroke();
}

// grow: 0 (drooping) … 1 (standing up tall, smiling).
function flower(ctx, x, y, s, grow, t, color = '#ff5fa2') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const bend = (1 - grow) * 0.75 + Math.sin(t * 2 + x) * 0.04, tx = Math.sin(bend) * 0.9, ty = -Math.cos(bend) * (0.7 + grow * 0.4);
  ctx.strokeStyle = grow > 0.4 ? '#43a047' : '#9e9d24';
  ctx.lineWidth = 0.1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(0, ty * 0.8, tx, ty);
  ctx.stroke();
  ctx.translate(tx, ty);
  ctx.rotate(bend);
  ctx.fillStyle = grow > 0.4 ? color : '#c98aa4';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, r = 0.17 + grow * 0.06;
    ctx.moveTo(Math.cos(a) * 0.24 + r, Math.sin(a) * 0.24);
    ctx.arc(Math.cos(a) * 0.24, Math.sin(a) * 0.24, r, 0, TAU);
  }
  ctx.fill();
  ctx.fillStyle = '#ffd54f';
  ctx.beginPath();
  ctx.arc(0, 0, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#4e342e';
  for (const ex of [-0.07, 0.07]) ctx.fillRect(ex - 0.02, -0.06, 0.04, 0.07);
  ctx.strokeStyle = '#4e342e';
  ctx.lineWidth = 0.03;
  ctx.beginPath();
  ctx.moveTo(-0.07, 0.07);
  ctx.quadraticCurveTo(0, 0.07 + (grow - 0.5) * 0.12, 0.07, 0.07);
  ctx.stroke();
  ctx.restore();
}

function desert(ctx, W, H, green = 0) {
  sky(ctx, W, H, green > 0.5 ? '#4fc3f7' : '#ffb74d', green > 0.5 ? '#e1f5fe' : '#fff3c4');
  const hill = (y, h, c, k) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) ctx.lineTo(x, y - Math.sin(x * k + y) * h);
    ctx.lineTo(W, H);
    ctx.fill();
  };
  hill(H * 0.72, 12, green > 0.5 ? '#81c784' : '#f0c27b', 0.013);
  hill(H * 0.8, 8, green > 0.5 ? '#4caf50' : '#e0a458', 0.02);
}

function sun(ctx, x, y, r, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.2);
  ctx.fillStyle = '#ffd54f';
  for (let i = 0; i < 10; i++) {
    ctx.rotate(TAU / 10);
    ctx.fillRect(r * 1.15, -r * 0.09, r * 0.4, r * 0.18);
  }
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function bird(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#ff7043';
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.5, 0.36, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffa270';
  ctx.beginPath();
  ctx.ellipse(-0.05, -0.12, 0.3, 0.32 * Math.abs(Math.sin(t * 9)) + 0.06, -0.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffca28';
  ctx.beginPath();
  ctx.moveTo(0.45, -0.08);
  ctx.lineTo(0.75, 0.02);
  ctx.lineTo(0.45, 0.1);
  ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath();
  ctx.arc(0.25, -0.1, 0.06, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawMovie(ctx, W, H, t) {
  const u = H / 180; // (everything's drawn as if the screen were 180 high)
  if (t < 4) {
    sky(ctx, W, H, '#1a237e', '#5c6bc0');
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.6 * Math.abs(Math.sin(t * 2 + i))})`;
      ctx.fillRect((i * 97) % W, (i * 53) % (H * 0.8), 2, 2);
    }
    cloud(ctx, W / 2, H * 0.68, 34 * u * ease(t), t, 1);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = `bold ${26 * u}px system-ui, sans-serif`;
    ctx.fillText('Pip the Little Cloud', W / 2, H * 0.32);
  } else if (t < 13) {
    // The big clouds all rain. Pip tries: one little drop.
    const s = t - 4;
    sky(ctx, W, H, '#64b5f6', '#e3f2fd');
    ctx.fillStyle = '#66bb6a';
    ctx.fillRect(0, H * 0.84, W, H);
    for (const [k, x] of [[0, 0.16], [1, 0.42], [2, 0.88]]) {
      if (s > 1.2 + k * 0.6 && s < 6) rain(ctx, W * x, H * 0.36, 66 * u, H * 0.46, t, 18);
      cloud(ctx, W * x, H * 0.27, 42 * u, t + k, 1, '#b0bec5');
    }
    const squeeze = s > 5.5 && s < 7 ? Math.sin(s * 20) * 1.5 : 0;
    cloud(ctx, W * 0.66 + squeeze, H * 0.45, 17 * u, t, s > 7 ? -1 : 0.6);
    if (s > 7) {
      ctx.fillStyle = '#4fc3f7';
      ctx.beginPath();
      ctx.arc(W * 0.66, Math.min(H * 0.84, H * 0.52 + (s - 7) ** 2 * 60 * u), 3.5 * u, 0, TAU);
      ctx.fill();
    }
  } else if (t < 23) {
    // Over the desert: a thirsty flower. Pip's one drop isn't enough.
    const s = t - 13, x = mix(-0.1, 0.52, ease(s / 3)) * W;
    desert(ctx, W, H);
    sun(ctx, W * 0.86, H * 0.2, 20 * u, t);
    const drop = s > 4 ? (s - 4) ** 2 * 50 * u : 0, landed = H * 0.38 + drop > H * 0.62;
    flower(ctx, W * 0.52, H * 0.86, 38 * u, landed ? 0.18 + 0.12 * Math.sin(clamp(s - 6) * Math.PI) : 0.05, t);
    if (s > 4 && !landed) {
      ctx.fillStyle = '#4fc3f7';
      ctx.beginPath();
      ctx.arc(W * 0.52, H * 0.38 + drop, 3.5 * u, 0, TAU);
      ctx.fill();
    }
    cloud(ctx, x, H * 0.3, 17 * u, t, s > 6.4 ? -1 : 0.8);
  } else if (t < 34) {
    // A bird knows what to do: this way, to the sea! Pip drinks, and grows and grows.
    const s = t - 23, sea = ease((s - 3.4) / 1.4);
    desert(ctx, W, H);
    ctx.fillStyle = '#4dd0e1';
    ctx.globalAlpha = sea;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0288d1';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, H * 0.7 + Math.sin(x * 0.05 + t * 3) * 4 * u);
    ctx.lineTo(W, H);
    ctx.fill();
    ctx.globalAlpha = 1;
    const big = 17 + 36 * ease((s - 5) / 5), y = mix(0.3, 0.4, sea) * H;
    if (s > 4.8 && s < 10) {
      // (Slurp: water going up, like up a straw.)
      ctx.strokeStyle = '#81d4fa';
      ctx.lineWidth = 7 * u;
      ctx.setLineDash([9 * u, 7 * u]);
      ctx.lineDashOffset = t * 60;
      ctx.beginPath();
      ctx.moveTo(W / 2, H * 0.74);
      ctx.lineTo(W / 2, y + big * 0.4 * u);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    cloud(ctx, W / 2, y, big * u * (1 + (s > 5 && s < 10 ? Math.sin(t * 9) * 0.04 : 0)), t, 1, s > 9 ? '#cfd8dc' : '#ffffff');
    bird(ctx, mix(1.1, 0.74, ease(s / 1.6)) * W, H * 0.3 + Math.sin(t * 4) * 5 * u, 22 * u, t);
  } else if (t < 45) {
    // Back to the desert, and it rains, and rains, and everything grows.
    const s = t - 34, grow = ease((s - 3) / 5), x = mix(-0.2, 0.5, ease(s / 2.5)) * W;
    desert(ctx, W, H, 0);
    ctx.globalAlpha = grow;
    desert(ctx, W, H, 1);
    ctx.globalAlpha = 1;
    if (s > 2.2) rain(ctx, x, H * 0.36, W * 0.9, H * 0.5, t, 50);
    const colors = ['#ff5fa2', '#7e57c2', '#ff7043', '#29b6f6', '#ffee58'];
    for (let i = 0; i < 9; i++) if (i !== 4) flower(ctx, W * (0.07 + i * 0.108), H * (0.9 + (i % 2) * 0.05), 24 * u * ease((s - 4 - (i % 4) * 0.7) / 2), 1, t, colors[i % 5]);
    flower(ctx, W * 0.52, H * 0.86, 38 * u, Math.max(0.05, grow), t);
    cloud(ctx, x, H * 0.27, 53 * u, t, 1, '#cfd8dc');
  } else {
    // A rainbow, and everyone's friends. The end.
    const s = t - 45;
    desert(ctx, W, H, 1);
    ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'].forEach((c, i) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = 7 * u;
      ctx.beginPath();
      ctx.arc(W / 2, H * 0.95, (125 - i * 7) * u, Math.PI, Math.PI + Math.PI * ease(s / 2));
      ctx.stroke();
    });
    sun(ctx, W * 0.88, H * 0.2, 18 * u, t);
    const colors = ['#ff5fa2', '#7e57c2', '#ff7043', '#29b6f6', '#ffee58'];
    for (let i = 0; i < 9; i++) flower(ctx, W * (0.07 + i * 0.108), H * (0.92 + (i % 2) * 0.04), (i === 4 ? 36 : 24) * u, 1, t, colors[i % 5]);
    cloud(ctx, W / 2, H * 0.42 - Math.abs(Math.sin(t * 3)) * 6 * u, 26 * u, t, 1);
    bird(ctx, W * 0.72, H * 0.4 + Math.sin(t * 4) * 5 * u, 20 * u, t);
    if (s > 4) {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(0,40,80,0.6)';
      ctx.lineWidth = 5 * u;
      ctx.textAlign = 'center';
      ctx.font = `bold ${30 * u}px system-ui, sans-serif`;
      ctx.strokeText('💙 The End', W / 2, H * 0.2);
      ctx.fillText('💙 The End', W / 2, H * 0.2);
    }
  }
  // (Fades between the scenes.)
  for (const cut of [4, 13, 23, 34, 45, LENGTH]) {
    const d = Math.abs(t - cut);
    if (d < 0.35) {
      ctx.fillStyle = `rgba(0,0,0,${1 - d / 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
}

// ---------- The tune ----------
// Four notes a second or so on a soft music box, a different little pattern for each scene (sad,
// hopeful, happy), quiet enough to talk over.
const N = n => 261.63 * 2 ** (n / 12);
const SCENES = [
  [0, [0, 4, 7, 12, 7, 4]], [4, [0, 4, 7, 9, 7, 4, 2, 7]], [11, [0, 3, 7, 3]], [13, [-3, 0, 4, 0, -5, -1, 2, -1]],
  [23, [0, 7, 4, 7, 5, 9, 7, 12]], [34, [0, 4, 7, 12, 5, 9, 12, 17, 7, 11, 14, 19]], [45, [12, 16, 19, 24, 19, 16, 14, 17]],
];
export class MovieSound {
  constructor(sounds) {
    this.sounds = sounds;
    this.beat = -1;
  }

  update(t) {
    if (t < 0 || t > LENGTH) return void (this.beat = -1);
    const beat = Math.floor(t / 0.3);
    if (beat === this.beat) return;
    this.beat = beat;
    const [, tune] = SCENES.findLast(([at]) => t >= at), note = N(tune[beat % tune.length]);
    this.sounds.together(() => {
      this.sounds.tone(note, note, 0.45, 0.05, 'triangle');
      if (beat % 4 === 0) this.sounds.tone(note / 2, note / 2, 0.9, 0.045, 'sine');
      if (t > 35.5 && t < 44) this.sounds.noiseHit(3000, 0.3, 0.05, 'highpass'); // (the rain)
    });
  }
}
