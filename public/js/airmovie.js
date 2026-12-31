// The movie on the plane to Paradise Island (airlineui.js): "Pip the Little Cloud". All the big clouds
// can rain, but Pip's too little: just one drop. Rosie the flower, in the desert, is thirsty. So
// Captain Beaky shows Pip the way to the sea, Pip drinks and drinks, gets ENORMOUS, and comes back
// to rain on the whole desert. Then everybody sings.
//
// Since v1.53 they talk, out loud: SCRIPT is what they say and when (recorded with VoiceStudio by
// tools/record-people.py, in sounds/pip/<n>.m4a), and the music was made with ACE-Step
// (tools/make-movie-music.py). A computer that isn't up to playing them (see voices.js) gets the
// little music box tune instead, and what they're saying along the bottom.
//
// drawMovie(ctx, W, H, t, words): t seconds in (LENGTH of them). It's all worked out from t, so
// everyone aboard sees the same moment.
export const LENGTH = 54;

export const CAST = { pip: 'Baby Carrot', boomer: 'Celery', rosie: 'Kale', beaky: 'Sir Broccoli', whale: 'Mr. Grumbleton', big: 'Deep Voice (Qwen ref)' };
const FACE = { pip: '☁️', boomer: '⛈️', rosie: '🌸', beaky: '🐦', whale: '🐋', big: '☁️' };
// [when, who, what they say, how long the recording is]
export const SCRIPT = [
  [0.5, 'pip', "Hi! I'm Pip! I'm a very little cloud!", 3.04],
  [4.8, 'boomer', 'Rain is easy, kid. Watch this!', 2.27],
  [8.7, 'pip', 'My turn! Ready, steady, rain!', 2.17],
  [11.4, 'boomer', 'Ha ha ha! One drop? How cute!', 2.82],
  [14.4, 'rosie', "Water! I'm a flower, not a cactus!", 3.17],
  [17.8, 'pip', "I'll save you! Here it comes!", 1.85],
  [20.9, 'rosie', 'Um... was that it?', 1.58],
  [22.6, 'pip', 'That was it.', 0.76],
  [24.4, 'beaky', 'Captain Beaky, at your service! To the sea! Hold on to your fluff!', 4.43],
  [29.9, 'whale', 'Thirsty? Drink all you like!', 1.68],
  [33.0, 'big', 'I feel... big!', 1.70],
  [35.2, 'big', 'Did somebody order rain?', 1.25],
  [37.4, 'big', 'Ah! Ah! Ah! Choo!', 2.09],
  [40.4, 'rosie', "Woo hoo! Look at me! I'm gorgeous!", 4.00],
  [45.6, 'boomer', 'Wow, kid. Teach me that!', 1.86],
  [52.2, 'pip', 'Hic! Excuse me!', 1.29],
];
// [from, to, sounds/pip/<name>.m4a, how far into it to start]
export const MUSIC = [[0, 24, 'theme', 0], [24, 45.2, 'quest', 0], [45.2, LENGTH, 'song', 11]];
const DROPS = [10.8, 20.3, 53.3], SNEEZE = 39.1, BOOM = 7.3; // (plip! ATCHOO! and thunder)

const lineAt = t => SCRIPT.find(([at, , , dur]) => t >= at && t < at + dur);
// How wide open somebody's mouth is (0: they're not talking).
function mouth(who, t) {
  const l = lineAt(t);
  if (!l || (l[1] !== who && !(who === 'pip' && l[1] === 'big'))) return 0;
  return 0.35 + 0.65 * Math.abs(Math.sin(t * 13) * Math.cos(t * 5.3));
}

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

// A cloud with a face. mood: -1 sad … 1 happy. s: how big. talk: how wide its mouth is open.
const PUFFS = [[-0.62, 0.1, 0.38], [-0.2, -0.18, 0.5], [0.3, -0.1, 0.44], [0.68, 0.14, 0.33], [0, 0.18, 0.42]];
function puffs(ctx, dy, grow) {
  ctx.beginPath();
  for (const [cx, cy, r] of PUFFS) {
    ctx.moveTo(cx + r + grow, cy + dy);
    ctx.arc(cx, cy + dy, r + grow, 0, TAU);
  }
  ctx.fill();
}
function cloud(ctx, x, y, s, t, mood = 1, color = '#ffffff', talk = 0, cool = false) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 2 + x * 0.01) * s * 0.06);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(60,90,140,0.35)';
  puffs(ctx, 0.05, 0.035);
  ctx.fillStyle = color;
  puffs(ctx, 0, 0);
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; // (the light on top)
  ctx.beginPath();
  ctx.ellipse(-0.24, -0.42, 0.26, 0.12, -0.3, 0, TAU);
  ctx.fill();
  {
    const blink = t % 3.1 < 0.12 ? 0.15 : 1;
    ctx.fillStyle = '#263238';
    for (const ex of [-0.2, 0.2]) {
      ctx.beginPath();
      ctx.ellipse(ex, 0, 0.075, 0.11 * blink, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    if (blink === 1) for (const ex of [-0.18, 0.22]) ctx.fillRect(ex - 0.02, -0.06, 0.045, 0.045);
    if (cool) { // (sunglasses)
      ctx.fillStyle = '#111827';
      ctx.fillRect(-0.4, -0.13, 0.33, 0.2);
      ctx.fillRect(0.07, -0.13, 0.33, 0.2);
      ctx.fillRect(-0.45, -0.13, 0.9, 0.055);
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
    if (talk) {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(0, 0.22, 0.11, 0.02 + 0.13 * talk, 0, 0, TAU);
      ctx.fill();
    }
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
function flower(ctx, x, y, s, grow, t, color = '#ff5fa2', talk = 0) {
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
  if (talk) {
    ctx.beginPath();
    ctx.ellipse(0, 0.09, 0.05, 0.015 + 0.06 * talk, 0, 0, TAU);
    ctx.fill();
  }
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

// Captain Beaky, in his pilot's cap.
function bird(ctx, x, y, s, t, talk = 0, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(tilt);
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
  ctx.moveTo(0.42, -0.12);
  ctx.lineTo(0.82, -0.02 - talk * 0.12);
  ctx.lineTo(0.42, 0.02);
  ctx.moveTo(0.42, 0.02);
  ctx.lineTo(0.74, 0.04 + talk * 0.16);
  ctx.lineTo(0.42, 0.12);
  ctx.fill();
  ctx.fillStyle = '#1a237e'; // (his cap)
  ctx.fillRect(-0.02, -0.5, 0.44, 0.2);
  ctx.fillRect(0.2, -0.34, 0.38, 0.07);
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(0.14, -0.45, 0.1, 0.09);
  ctx.fillStyle = '#263238';
  ctx.beginPath();
  ctx.arc(0.25, -0.1, 0.06, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function cactus(ctx, x, y, s, t, dance = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(Math.sin(t * 6) * 0.16 * dance);
  ctx.strokeStyle = '#2e7d32';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.34;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -1.3);
  ctx.stroke();
  ctx.lineWidth = 0.2;
  const up = Math.sin(t * 6) * 0.2 * dance;
  ctx.beginPath();
  ctx.moveTo(0, -0.5);
  ctx.lineTo(-0.42, -0.55);
  ctx.lineTo(-0.42, -0.95 - up);
  ctx.moveTo(0, -0.7);
  ctx.lineTo(0.42, -0.72);
  ctx.lineTo(0.42, -1.1 + up);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const ex of [-0.08, 0.08]) ctx.fillRect(ex - 0.045, -1.2, 0.09, 0.12);
  ctx.fillStyle = '#111111';
  for (const ex of [-0.08, 0.08]) ctx.fillRect(ex - 0.02, -1.17, 0.045, 0.07);
  ctx.restore();
}

function whale(ctx, x, y, s, t, talk = 0, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(s, s);
  ctx.fillStyle = '#3949ab';
  ctx.beginPath();
  ctx.ellipse(0, 0, 1, 0.55, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath(); // (the tail)
  ctx.moveTo(0.8, 0);
  ctx.quadraticCurveTo(1.3, -0.1, 1.35, -0.5);
  ctx.quadraticCurveTo(1.5, -0.25, 1.75, -0.35);
  ctx.quadraticCurveTo(1.5, 0.3, 0.8, 0.3);
  ctx.fill();
  ctx.fillStyle = '#c5cae9';
  ctx.beginPath();
  ctx.ellipse(-0.1, 0.26, 0.8, 0.28, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-0.52, -0.12, 0.12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(-0.55, -0.11, 0.065, 0, TAU);
  ctx.fill();
  if (talk) {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(-0.74, 0.14, 0.16, 0.03 + 0.13 * talk, 0.3, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// Whoosh: streaks going by.
function streaks(ctx, W, H, t, a) {
  ctx.strokeStyle = `rgba(255,255,255,${a})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const x = W * 1.3 - ((t * 2.6 + i * 0.618) % 1) * W * 1.6, y = ((i * 0.381) % 1) * H;
    ctx.moveTo(x, y);
    ctx.lineTo(x + W * 0.16, y);
  }
  ctx.stroke();
}

function bolt(ctx, x, y, h) {
  ctx.fillStyle = '#ffee58';
  ctx.beginPath();
  for (const [i, [bx, by]] of [[0.1, 0], [-0.16, 0.55], [0, 0.55], [-0.1, 1], [0.24, 0.42], [0.07, 0.42], [0.26, 0]].entries()) ctx[i ? 'lineTo' : 'moveTo'](x + bx * h, y + by * h);
  ctx.fill();
}

function plip(ctx, x, y0, y1, s, u) {
  if (s < 0) return;
  const y = y0 + s * s * 130 * u;
  ctx.fillStyle = '#29b6f6';
  if (y < y1) {
    ctx.beginPath();
    ctx.arc(x, y, 4 * u, 0, TAU);
    ctx.moveTo(x - 3.4 * u, y - 2 * u);
    ctx.lineTo(x, y - 10 * u);
    ctx.lineTo(x + 3.4 * u, y - 2 * u);
    ctx.fill();
  } else if (s < 1.6) for (const k of [-1, 0, 1]) ctx.fillRect(x + k * 8 * u * (s - 0.3), y1 - 6 * u * Math.max(0, Math.sin((s - 0.6) * 4)), 2 * u, 2 * u);
}

const PETALS = ['#ff5fa2', '#7e57c2', '#ff7043', '#29b6f6', '#ffee58'];
const RAINBOW = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'];
function bigText(ctx, text, x, y, size, color) {
  ctx.textAlign = 'center';
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.22;
  ctx.strokeStyle = '#1a237e';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

const CUTS = [4.5, 14, 24, 34.7, 45.2, LENGTH];
export function drawMovie(ctx, W, H, t, words = false) {
  const u = H / 180; // (everything's drawn as if the screen were 180 high)
  ctx.save();
  // (The picture shakes for the thunder, and the sneeze.)
  const shake = Math.max(0, 1 - Math.abs(t - BOOM - 0.4) / 0.6, 1 - Math.abs(t - SNEEZE - 0.5) / 0.9) * 5 * u;
  if (shake) {
    ctx.translate(Math.sin(t * 71) * shake - W * 0.04, Math.cos(t * 83) * shake - H * 0.04);
    ctx.scale(1.08, 1.08); // (so its edges don't show)
  }
  if (t < 4.5) {
    // Pip bounces in, over the title.
    sky(ctx, W, H, '#1e88e5', '#b3e5fc');
    ctx.save();
    ctx.translate(W / 2, H * 0.62);
    ctx.rotate(t * 0.25);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let i = 0; i < 9; i++) {
      ctx.rotate(TAU / 9);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, -W * 0.13);
      ctx.lineTo(W, W * 0.13);
      ctx.fill();
    }
    ctx.restore();
    const drop = clamp(t / 0.7), y = mix(-0.3, 0.66, drop * drop) * H - Math.abs(Math.sin(Math.max(0, t - 0.7) * 5)) * 16 * u * Math.exp(-Math.max(0, t - 0.7));
    [...'PIP'].forEach((c, i) => bigText(ctx, c, W / 2 + (i - 1) * 42 * u, H * 0.3 + Math.sin(t * 5 + i) * 4 * u, 50 * u * ease((t - 0.5 - i * 0.18) * 3) + 0.01, PETALS[[0, 4, 3][i]]));
    if (t > 1.4) bigText(ctx, '☁️ 1 💧', W / 2, H * 0.95, 15 * u, '#ffffff');
    cloud(ctx, W / 2, y, 34 * u, t, 1, '#ffffff', mouth('pip', t));
  } else if (t < 14) {
    // The big clouds all rain. Pip tries: one little drop.
    const pour = t > BOOM && t < 10;
    sky(ctx, W, H, pour ? '#37474f' : '#64b5f6', pour ? '#90a4ae' : '#e3f2fd');
    ctx.fillStyle = '#66bb6a';
    ctx.beginPath();
    ctx.ellipse(W * 0.3, H * 1.05, W * 0.6, H * 0.26, 0, 0, TAU);
    ctx.ellipse(W * 0.85, H * 1.08, W * 0.5, H * 0.26, 0, 0, TAU);
    ctx.fill();
    for (const [k, x, y] of [[1, 0.1, 0.2], [2, 0.9, 0.18]]) {
      if (pour) rain(ctx, W * x, H * (y + 0.1), 70 * u, H * 0.6, t, 18);
      cloud(ctx, W * x, H * y, 38 * u, t + k, 1, '#b0bec5');
    }
    if (pour) rain(ctx, W * 0.36, H * 0.42, 110 * u, H * 0.45, t, 34);
    if (t > BOOM && t < BOOM + 0.9 && Math.sin(t * 40) > -0.4) bolt(ctx, W * 0.36, H * 0.42, H * 0.42);
    cloud(ctx, W * 0.36, H * 0.32 + (t > 11.4 && t < 13.9 ? Math.sin(t * 22) * 2 * u : 0), 58 * u, t, 1, '#90a4ae', mouth('boomer', t), true);
    // (Pip holds its breath, goes pink, and…)
    const push = t > 9.6 && t < DROPS[0] ? (t - 9.6) / (DROPS[0] - 9.6) : 0;
    plip(ctx, W * 0.74, H * 0.66, H * 0.86, t - DROPS[0], u);
    cloud(ctx, W * 0.74 + Math.sin(t * 45) * 2.5 * push * u, H * 0.58, (19 + push * 6) * u, t, t > DROPS[0] ? -1 : 0.7, push ? `rgb(255,${255 - 90 * push | 0},${255 - 90 * push | 0})` : '#ffffff', mouth('pip', t));
  } else if (t < 24) {
    // Over the desert: a thirsty flower. Pip's one drop isn't enough.
    const x = mix(-0.15, 0.36, ease((t - 16.6) / 1.2)) * W;
    desert(ctx, W, H);
    sun(ctx, W * 0.86, H * 0.2, 24 * u, t);
    cactus(ctx, W * 0.84, H * 0.86, 40 * u, t);
    const wet = clamp((t - DROPS[1] - 0.5) * 3) * (1 - clamp((t - 21.4) / 0.8));
    flower(ctx, W * 0.5, H * 0.92, 58 * u, 0.08 + 0.3 * wet, t, '#ff5fa2', mouth('rosie', t));
    plip(ctx, W * 0.5, H * 0.38, H * 0.6, t - DROPS[1], u);
    cloud(ctx, x + (t > 19.6 ? ease((t - 19.6) * 2) * W * 0.14 : 0), H * 0.27, 22 * u, t, t > 20.8 ? -1 : 0.9, '#ffffff', mouth('pip', t));
  } else if (t < 29.6) {
    // Captain Beaky knows what to do. To the sea, with a loop the loop!
    const s = t - 24, fly = ease((s - 2.2) / 0.8), loop = clamp((s - 3.4) / 1.3) * TAU;
    sky(ctx, W, H, '#29b6f6', '#e1f5fe');
    if (fly) streaks(ctx, W, H, t, 0.75 * fly);
    const lx = Math.sin(loop) * 46 * u, ly = (Math.cos(loop) - 1) * 36 * u;
    cloud(ctx, W * 0.32 + lx * 0.9, H * 0.6 + ly, 21 * u, t, 1, '#ffffff', fly ? 0.9 : 0);
    bird(ctx, mix(1.2, 0.66, ease(s / 0.7)) * W + lx, H * 0.5 + ly + Math.sin(t * 5) * 4 * u, 44 * u, t, mouth('beaky', t), -loop);
  } else if (t < 34.7) {
    // The sea, and a friendly whale. Pip drinks, and grows and grows.
    const s = t - 29.6, big = 21 + 50 * ease((s - 1.9) / 2);
    sky(ctx, W, H, '#4dd0e1', '#e0f7fa');
    sun(ctx, W * 0.1, H * 0.16, 16 * u, t);
    const pop = ease(s * 1.8);
    whale(ctx, W * 0.76, H * (1.1 - 0.32 * pop) + Math.sin(t * 3) * 3 * u, 48 * u, t, mouth('whale', t), -0.12);
    ctx.fillStyle = '#0288d1';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, H * 0.82 + Math.sin(x * 0.05 + t * 3) * 4 * u);
    ctx.lineTo(W, H);
    ctx.fill();
    if (s > 1.7 && s < 4) {
      // (Slurp: water going up, like up a straw.)
      ctx.strokeStyle = '#81d4fa';
      ctx.lineWidth = 11 * u;
      ctx.setLineDash([9 * u, 6 * u]);
      ctx.lineDashOffset = t * 90;
      ctx.beginPath();
      ctx.moveTo(W * 0.34, H * 0.84);
      ctx.quadraticCurveTo(W * (0.34 + Math.sin(t * 8) * 0.03), H * 0.7, W * 0.34, H * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    cloud(ctx, W * 0.34, H * 0.4, big * u * (1 + (s > 1.7 && s < 4 ? Math.sin(t * 16) * 0.05 : 0)), t, 1, s > 3.4 ? '#cfd8dc' : '#ffffff', mouth('pip', t));
  } else if (t < 45.2) {
    // Back to the desert, enormous. Ah… ah… CHOO! It rains and rains, and everything grows.
    const s = t - 34.7, wet = t > SNEEZE, grow = ease((t - SNEEZE - 0.3) / 1.6), x = mix(-0.4, 0.25, ease(s / 1.4)) * W;
    desert(ctx, W, H, 0);
    ctx.globalAlpha = grow;
    desert(ctx, W, H, 1);
    ctx.globalAlpha = 1;
    if (wet) rain(ctx, W * 0.5, H * 0.3, W * 1.1, H * 0.7, t, 90);
    for (let i = 0; i < 11; i++) if (i !== 5) flower(ctx, W * (0.04 + i * 0.092), H * (0.93 + (i % 2) * 0.05), 30 * u * ease((t - SNEEZE - 0.4 - (i % 4) * 0.35) * 1.4), 1, t, PETALS[i % 5]);
    cactus(ctx, W * 0.86, H * 0.88, 40 * u, t, grow);
    flower(ctx, W * 0.5, H * 0.96, (58 + 12 * grow) * u, Math.max(0.05, grow), t, '#ff5fa2', mouth('rosie', t));
    if (t > 42.6) cloud(ctx, mix(1.3, 0.8, ease((t - 42.6) * 2)) * W, H * 0.26, 36 * u, t, 1, '#90a4ae', mouth('boomer', t), true);
    // (Breathing in, for the sneeze…)
    const huff = t > 37.4 && !wet ? (t - 37.4) / (SNEEZE - 37.4) : 0, squash = wet ? Math.exp(-(t - SNEEZE) * 3) * 0.4 : -huff * 0.25;
    ctx.save();
    ctx.translate(x, H * 0.31);
    ctx.scale(1 + squash, 1 - squash);
    cloud(ctx, 0, 0, 66 * u, t, 1, wet ? '#eceff1' : '#b0bec5', huff ? huff : mouth('pip', t));
    ctx.restore();
    if (wet && t < SNEEZE + 0.9) bigText(ctx, '💦💥💦', W * 0.27, H * 0.74, 40 * u, '#ffee58');
    else if (t > SNEEZE - 0.05 && t < SNEEZE + 0.1) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-W, -H, W * 3, H * 3);
    }
  } else {
    // The party: a rainbow, a jumping whale, everybody dancing. The end.
    const s = t - 45.2, beat = Math.abs(Math.sin(t * Math.PI * 128 / 120));
    desert(ctx, W, H, 1);
    RAINBOW.forEach((c, i) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = 9 * u;
      ctx.beginPath();
      ctx.arc(W / 2, H * 0.98, (138 + beat * 5 - i * 9) * u, Math.PI, Math.PI + Math.PI * ease(s / 1.2));
      ctx.stroke();
    });
    sun(ctx, W * 0.92, H * 0.14, (17 + beat * 3) * u, t * 3);
    const j = (s % 4) / 2.2; // (over the rainbow it goes)
    if (j < 1) whale(ctx, W * mix(1.1, -0.1, j), H * (0.75 - Math.sin(j * Math.PI) * 0.62), 26 * u, t, 0.6, 0.7 - j * 1.4);
    cactus(ctx, W * 0.14, H * 0.9, 42 * u, t, 1);
    for (let i = 0; i < 11; i++) if (i !== 5) flower(ctx, W * (0.04 + i * 0.092), H * (0.96 + (i % 2) * 0.04) - (i % 2 ? beat : 1 - beat) * 7 * u, 30 * u, 1, t * 2, PETALS[i % 5]);
    flower(ctx, W * 0.5, H * 0.99, 58 * u, 1, t * 2, '#ff5fa2', beat);
    cloud(ctx, W * 0.24, H * 0.3 - beat * 8 * u, 38 * u, t, 1, '#90a4ae', t < 47.6 ? mouth('boomer', t) : beat, true);
    cloud(ctx, W * 0.5, H * 0.36 - (1 - beat) * 12 * u, 27 * u, t, 1, '#ffffff', t < 52 ? 1 - beat : mouth('pip', t));
    bird(ctx, W * 0.75, H * 0.32 - beat * 8 * u, 34 * u, t, beat);
    plip(ctx, W * 0.5, H * 0.48, H * 0.66, t - DROPS[2], u);
    for (let i = 0; i < 40; i++) { // (confetti)
      ctx.fillStyle = PETALS[i % 5];
      ctx.fillRect(((i * 0.618) % 1) * W + Math.sin(t * 3 + i) * 8 * u, ((t * 0.28 + i * 0.381) % 1) * H, 4 * u, (2 + 2 * Math.abs(Math.sin(t * 7 + i))) * u);
    }
    if (s > 4.5) bigText(ctx, '💙 THE END 💙', W / 2, H * 0.17, 24 * u * ease((s - 4.5) * 2) + 0.01, '#ffffff');
  }
  ctx.restore();
  // (Fades between the scenes.)
  for (const cut of CUTS) {
    const d = Math.abs(t - cut);
    if (d < 0.22) {
      ctx.fillStyle = `rgba(0,0,0,${1 - d / 0.22})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
  // (No voices on this computer: what they're saying.)
  const line = words && lineAt(t);
  if (line) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(0, H * 0.87, W, H * 0.13);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = `600 ${10.5 * u}px system-ui, sans-serif`;
    ctx.fillText(`${FACE[line[1]]} ${line[2]}`, W / 2, H * 0.955, W * 0.96);
  }
}

// ---------- The sounds ----------
// With voices (voices.js): the recordings and the real music, each started at the right moment (or
// partway through, if you've just come back to the page). Without: a soft music box, a different
// little pattern for each scene.
const N = n => 261.63 * 2 ** (n / 12);
const SCENES = [
  [0, [0, 4, 7, 12, 7, 4]], [4.5, [0, 4, 7, 9, 7, 4, 2, 7]], [11, [0, 3, 7, 3]], [14, [-3, 0, 4, 0, -5, -1, 2, -1]],
  [24, [0, 7, 4, 7, 5, 9, 7, 12]], [34.7, [0, 4, 7, 12, 5, 9, 12, 17, 7, 11, 14, 19]], [45.2, [12, 16, 19, 24, 19, 16, 14, 17]],
];
export class MovieSound {
  constructor(sounds, voices) {
    this.sounds = sounds;
    this.voices = voices;
    this.beat = this.last = -1;
    this.music = this.voice = null; // what's playing: { of, stop() }
  }

  // Fetch it all (when you board), so it's ready when the movie starts.
  load() {
    if (!this.voices.on) return;
    for (const [, , f] of MUSIC) this.voices.fetch(`pip/${f}`);
    for (const i of SCRIPT.keys()) this.voices.fetch(`pip/${i}`);
  }

  get talking() {
    return this.voices.on && !!this.voices.ready(`pip/${MUSIC[0][2]}`) && SCRIPT.every((l, i) => this.voices.ready(`pip/${i}`));
  }

  stop() {
    this.music?.stop();
    this.voice?.stop();
    this.music = this.voice = null;
  }

  update(t) {
    if (t < 0 || t > LENGTH) {
      this.stop();
      this.beat = this.last = -1;
      return;
    }
    if (this.last < 0) this.full = false;
    this.full ||= this.talking; // (as soon as it's all here)
    const from = this.last < 0 || t - this.last > 1 ? t : this.last;
    this.last = t;
    const s = this.sounds, now = at => at > from && at <= t;
    if (DROPS.some(now)) s.tone(1500, 700, 0.12, 0.2, 'sine');
    if (now(BOOM)) s.noiseHit(140, 1.3, 0.5, 'lowpass');
    if (now(SNEEZE)) s.noiseHit(900, 0.5, 0.45, 'bandpass');
    if (now(31.4) || now(32.1) || now(32.8)) s.tone(180, 620, 0.5, 0.12, 'sawtooth');
    if (now(27.4)) s.noiseHit(1800, 0.9, 0.12, 'bandpass');
    if (this.full) return this.playing(t);
    const beat = Math.floor(t / 0.3);
    if (beat === this.beat) return;
    this.beat = beat;
    const [, tune] = SCENES.findLast(([at]) => t >= at), note = N(tune[beat % tune.length]);
    s.together(() => {
      s.tone(note, note, 0.45, 0.05, 'triangle');
      if (beat % 4 === 0) s.tone(note / 2, note / 2, 0.9, 0.045, 'sine');
      if (t > SNEEZE && t < 45) s.noiseHit(3000, 0.3, 0.05, 'highpass'); // (the rain)
    });
  }

  playing(t) {
    const m = MUSIC.find(([a, b]) => t >= a && t < b), i = SCRIPT.findIndex(([at, , , dur]) => t >= at && t < at + dur);
    if (m && this.music?.of !== m) {
      this.music?.stop();
      this.music = this.voices.start(`pip/${m[2]}`, 0.32, t - m[0] + m[3]);
      if (this.music) this.music.of = m;
    }
    if (i < 0 || this.voice?.of === i) return;
    this.voice?.stop();
    this.voice = this.voices.start(`pip/${i}`, 1, t - SCRIPT[i][0]);
    if (this.voice) this.voice.of = i;
    // (The music steps back while somebody's talking.)
    this.music?.duck(SCRIPT[i][3] - (t - SCRIPT[i][0]), 0.45);
  }
}
