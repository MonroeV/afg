// "Now Showing" 🍿, the second sitcom at the Starlight Cinema (since v0.82). Episode 1: "Opening
// Night". It's the big premiere at a little movie theater: Walt the manager wants everything
// PERFECT, the projector goes "sproing", a customer in a very fake mustache turns up, the popcorn
// machine won't stop, and Reggie the usher would much rather act the movie out himself.
//
// Drawn like The Blocksons (it borrows sitcom.js's people, speech bubbles and camera), but the
// people really talk: every line is a recording (sounds/nowshowing/, made with VoiceStudio; see
// nowshowing-lines.js), and the music and the sound effects are recordings too (made with Suno).
// The script is a list of moments in seconds, on the game's clock, so everyone sees and hears
// the same moment.
import { NOW_SHOWING_LENGTH } from './shared/cinema.js';
import { LINES } from './nowshowing-lines.js';
import {
  scriptMaker, stateAt, camera, drawPerson, drawBubbles, drawFx, rect, clamp01, W0, H0, FLOOR, AUDIENCE, SitcomSound,
} from './sitcom.js';

// ---------- The cast ----------

export const CAST = {
  walt: { name: 'Walt', role: 'the manager', size: 1.02, skin: '#f1c27d', hair: '#4e342e', style: 'short', shirt: '#fafafa', tie: '#c62828', glasses: true, pants: '#263238', shoes: '#212121' },
  dot: { name: 'Dot', role: 'the projectionist', size: 0.92, skin: '#8d5524', hair: '#1b1209', style: 'ponytail', shirt: '#7e57c2', headset: true, pants: '#37474f', shoes: '#212121' },
  poppy: { name: 'Poppy', role: 'the snack bar', size: 0.8, skin: '#ffdbac', hair: '#e65100', style: 'pigtails', cap: '#fdd835', shirt: '#e53935', apron: '#ffffff', pants: '#1565c0', shoes: '#ffffff' },
  reggie: { name: 'Reggie', role: 'the usher', size: 0.96, skin: '#e0ac69', hair: '#212121', style: 'curly', shirt: '#b71c1c', bowtie: '#fdd835', pants: '#212121', shoes: '#212121' },
  rex: { name: 'Rex Starling', role: 'a totally normal guy', size: 1.08, skin: '#ffe0bd', hair: '#fdd835', style: 'short', shirt: '#5d4037', shades: true, bigMustache: '#3e2723', pants: '#4e342e', shoes: '#3e2723' },
};
const ORDER = ['walt', 'dot', 'poppy', 'reggie', 'rex'];

// ---------- The script ----------

const FILES = {
  theme: 'nowshowing-theme.m4a', sting: 'nowshowing-sting.m4a', popcorn: 'nowshowing-popcorn.m4a', sproing: 'nowshowing-sproing.m4a',
  doorbell: 'nowshowing-doorbell.m4a', projector: 'nowshowing-projector.m4a', ...AUDIENCE,
};
const B = scriptMaker();
const { wait, scene, put, move, face, pose, hop, prop, fx, cam, cue } = B;
// A line, as recorded: its words and its length are in nowshowing-lines.js.
const line = (id, o = {}) => {
  const l = LINES[id];
  B.say(l.who, l.text, { dur: l.dur, clip: `nowshowing/${id}.m4a`, gap: 0.35, ...o });
};

// The opening titles (the theme song's chorus: "Now Showing!").
scene('titles');
cue('theme', 9, { from: 20.9 });

// --- 1. The lobby, before the doors open ---
scene('lobby', { poppy: { x: 120, f: 1 }, walt: { x: 300, f: 1 }, reggie: { x: 440, f: -1 } }, { mustache: true });
wait(0.5);
pose('walt', 'cheer');
line('l01');
pose('walt', null);
face('walt', -1);
line('l02');
hop('poppy', 10, 0.4);
cue('laugh', 2.4);
face('walt', 1);
pose('reggie', 'cheer');
line('l03');
pose('reggie', null);
line('l04');
// (Somewhere upstairs: sproing.)
cue('sproing', 4.5, { noWait: true });
wait(2.4);
put('dot', -30, 1);
move('dot', 210, 1.4, { wait: true });
line('l05');
pose('walt', 'shock');
line('l06');
pose('walt', null);
cam(1.6, 210, 150, 0.4);
line('l07');
cue('laugh', 2.6);
cam(1, W0 / 2, H0 / 2, 0.4);
// The door: a customer.
cue('doorbell', 2, { noWait: true });
put('rex', 680, -1);
move('rex', 540, 1.4, { wait: true });
face('walt', 1);
line('l08');
move('poppy', 470, 1.1, { wait: true });
cam(1.7, 520, 140, 0.4);
line('l09');
line('l10');
cue('laugh', 2.8);
cam(1, W0 / 2, H0 / 2, 0.4);

// --- 2. The projection booth ---
scene('booth', { dot: { x: 250, f: 1, pose: 'reach' }, walt: { x: 440, f: -1 } }, { broken: true });
cue('sting', 4.4, { noWait: true, vol: 0.6 });
wait(1.6);
line('l11');
pose('walt', 'shock');
line('l12');
pose('walt', null);
pose('dot', null);
face('dot', -1);
line('l13');
cue('laugh', 2.4);
// (Downstairs, the popcorn machine.)
cue('popcorn', 8, { noWait: true, join: true });
put('poppy', 600, -1);
pose('poppy', 'shock');
line('l14');

// --- 3. The lobby, full of popcorn ---
scene('lobby', { walt: { x: 230, f: 1 }, poppy: { x: 120, f: 1, pose: 'shock' }, reggie: { x: 330, f: -1 }, rex: { x: 500, f: -1 } }, { mustache: true, popcorn: true });
prop('flood', 1);
cue('popcorn', 6, { noWait: true, from: 2, join: true });
wait(0.8);
pose('reggie', 'cheer');
line('l15', { noWait: true });
hop('reggie', 34, 0.8);
wait(1.6);
pose('reggie', 'fall');
fx('pops', 330, 210, 1.2);
wait(LINES.l15.dur - 1.6 + 0.35);
cue('laugh', 3);
pose('rex', 'cheer');
line('l16');
pose('rex', null);
prop('mustache', false);
fx('stars', 500, 140, 1.4);
wait(0.6);
pose('poppy', 'shock');
pose('walt', 'shock');
cam(1.6, 450, 140, 0.4);
line('l17');
pose('poppy', null);
pose('walt', null);
line('l18');
cue('aww', 3);
cam(1, W0 / 2, H0 / 2, 0.4);
line('l19');
pose('reggie', null);
put('reggie', 330, -1);
pose('reggie', 'cheer');
line('l20');
pose('reggie', null);
put('dot', -30, 1);
move('dot', 90, 0.9, { wait: true });
cue('projector', 4.2, { noWait: true });
line('l21');
cue('laugh', 2.2);
pose('walt', 'cheer');
fx('confetti', W0 / 2, 0, 3);
line('l22');
pose('walt', null);
line('l23');
cam(1.6, 140, 150, 0.4);
line('l24');
cue('laugh', 3.4);
cam(1, W0 / 2, H0 / 2, 0.5);
cue('applause', 2.8);

// --- The end credits (the whole theme song) ---
export const CREDITS_AT = B.T;
scene('credits');
cue('theme', NOW_SHOWING_LENGTH - B.T, { noWait: true });
B.T = NOW_SHOWING_LENGTH;
export const SCRIPT = B.S;
// (How long it really is, titles to credits: shared/cinema.js's NOW_SHOWING_LENGTH has to leave
// room for the credits after it.)
export const RUNTIME = CREDITS_AT;

// ---------- The sets ----------

function lobby(c, st, s) {
  // The walls (deep red, gold trim), the carpet (stars on it).
  rect(c, 0, 0, W0, 200, '#7b1f2a');
  for (let x = 0; x < W0; x += 40) rect(c, x, 0, 3, 200, '#8e2a36');
  rect(c, 0, 0, W0, 10, '#ffd54f');
  rect(c, 0, 190, W0, 10, '#ffd54f');
  rect(c, 0, 200, W0, 52, '#283593');
  c.fillStyle = '#ffd54f';
  for (let x = 20; x < W0; x += 56) for (const y of [214, 238]) rect(c, x + (y === 238 ? 28 : 0), y, 4, 4, '#ffd54f');
  // Movie posters (lit).
  for (const [x, col, icon] of [[180, '#1565c0', '🚀'], [380, '#2e7d32', '🦖']]) {
    rect(c, x - 4, 36, 68, 96, '#ffd54f');
    rect(c, x, 40, 60, 88, col);
    c.font = '30px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(icon, x + 30, 78);
    c.fillStyle = '#ffffff';
    c.font = 'bold 9px system-ui, sans-serif';
    c.fillText('COMING SOON', x + 30, 116);
  }
  // The snack bar (left) and the popcorn machine on it.
  rect(c, 0, 140, 160, 70, '#ffb300');
  rect(c, 0, 136, 166, 8, '#5d4037');
  for (let x = 6; x < 160; x += 26) rect(c, x, 150, 14, 50, '#ffca28');
  const pops = st.props.popcorn;
  rect(c, 30, 70, 64, 66, 'rgba(225,245,254,0.55)');
  c.strokeStyle = '#c62828';
  c.lineWidth = 4;
  c.strokeRect(30, 70, 64, 66);
  rect(c, 26, 62, 72, 10, '#c62828');
  c.fillStyle = '#fff59d';
  const fill = pops ? 1 : 0.45;
  for (let i = 0; i < 40 * fill; i++) {
    c.beginPath();
    c.arc(36 + ((i * 13) % 54), 132 - Math.floor(i / 6) * 9 * fill * 1.4, 4.5, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#ffffff';
  c.font = 'bold 11px system-ui, sans-serif';
  c.textAlign = 'center';
  c.fillText('POPCORN', 62, 58);
  // The door (right), with its bell.
  rect(c, 560, 64, 70, 136, '#4e342e');
  rect(c, 568, 72, 54, 60, '#90caf9');
  rect(c, 568, 140, 54, 56, '#6d4c41');
  rect(c, 572, 160, 8, 8, '#ffd54f');
  rect(c, 590, 54, 10, 10, '#ffd54f');
  // The popcorn flood: piling up over the floor from the machine.
  if (st.props.flood) {
    const k = clamp01((s - (st.props.floodAt ?? 0)) / 7);
    const rnd = n => (Math.sin(n * 12.9898) * 43758.5453) % 1; // (the same scatter every frame)
    for (let i = 0; i < 300; i++) {
      const x = Math.abs(rnd(i)) * W0, reach = k * 700 - x;
      if (reach < 0) continue;
      const y = FLOOR + 6 - Math.abs(rnd(i + 0.5)) * 22 * Math.min(1, reach / 160);
      c.fillStyle = i % 3 ? '#fff59d' : '#ffffff';
      c.beginPath();
      c.arc(x, y, 5, 0, Math.PI * 2);
      c.fill();
    }
  }
}

function booth(c, st, s) {
  rect(c, 0, 0, W0, 200, '#37474f');
  for (let y = 0; y < 200; y += 24) rect(c, 0, y, W0, 2, '#455a64');
  rect(c, 0, 200, W0, 52, '#263238');
  // The little window into the theater (the beam goes out through it when it's running).
  rect(c, 420, 50, 120, 60, '#0d1b2a');
  c.strokeStyle = '#90a4ae';
  c.lineWidth = 4;
  c.strokeRect(420, 50, 120, 60);
  const running = !st.props.broken;
  // The projector: a big box on a stand, two reels on top.
  rect(c, 300, 120, 14, 90, '#212121');
  rect(c, 230, 100, 150, 46, '#546e7a');
  rect(c, 380, 110, 26, 26, '#263238');
  for (const [x, r] of [[262, 26], [348, 26]]) {
    c.save();
    c.translate(x, 72);
    c.rotate(running ? s * 6 : 0.3);
    c.fillStyle = '#90a4ae';
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#37474f';
    for (let i = 0; i < 3; i++) {
      c.rotate((Math.PI * 2) / 3);
      c.beginPath();
      c.arc(r * 0.5, 0, r * 0.25, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
  if (running) {
    c.fillStyle = 'rgba(255,248,200,0.28)';
    c.beginPath();
    c.moveTo(406, 118);
    c.lineTo(540, 56);
    c.lineTo(540, 104);
    c.lineTo(406, 128);
    c.fill();
  } else {
    // The broken belt: a spring sticking out, boinging.
    c.strokeStyle = '#ffb300';
    c.lineWidth = 2.5;
    c.beginPath();
    for (let i = 0; i <= 24; i++) {
      const y = 100 - i * 2.2, x = 305 + Math.sin(i * 1.3) * 7 + Math.sin(s * 9) * i * 0.3;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
    c.font = 'bold 16px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillStyle = '#ffeb3b';
    c.fillText('SPROING!', 305 + Math.sin(s * 4) * 3, 36);
  }
  // Film cans on a shelf.
  rect(c, 30, 70, 120, 6, '#795548');
  for (let i = 0; i < 4; i++) {
    c.fillStyle = ['#b0bec5', '#cfd8dc', '#90a4ae', '#b0bec5'][i];
    c.beginPath();
    c.ellipse(46 + i * 28, 58, 12, 12, 0, 0, Math.PI * 2);
    c.fill();
  }
}

function titles(c, s) {
  const g = c.createLinearGradient(0, 0, 0, H0);
  g.addColorStop(0, '#1a0a2e');
  g.addColorStop(1, '#8e1b24');
  c.fillStyle = g;
  c.fillRect(0, 0, W0, H0);
  // Searchlights sweeping.
  for (const [x, ph] of [[140, 0], [500, 1.7]]) {
    c.save();
    c.translate(x, H0);
    c.rotate(Math.sin(s * 1.3 + ph) * 0.5);
    c.fillStyle = 'rgba(255,245,200,0.12)';
    c.beginPath();
    c.moveTo(-8, 0);
    c.lineTo(-60, -300);
    c.lineTo(60, -300);
    c.lineTo(8, 0);
    c.fill();
    c.restore();
  }
  // A row of marquee bulbs, chasing.
  for (let x = 12, i = 0; x < W0; x += 24, i++) {
    c.fillStyle = (i + Math.floor(s * 8)) % 3 ? '#ffe082' : '#ff6f00';
    c.beginPath();
    c.arc(x, 14, 5, 0, Math.PI * 2);
    c.fill();
  }
  const word = 'Now Showing';
  c.font = 'bold 54px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let x = W0 / 2 - c.measureText(word).width / 2;
  [...word].forEach((ch, i) => {
    const w = c.measureText(ch).width, k = clamp01((s - 0.3 - i * 0.1) / 0.45);
    const y = 70 - Math.sin(k * Math.PI) * 16 - (1 - k) * 140;
    c.fillStyle = '#4a0d12';
    c.fillText(ch, x + w / 2 + 3, y + 3);
    c.fillStyle = i % 2 ? '#ffd54f' : '#ffffff';
    c.fillText(ch, x + w / 2, y);
    x += w;
  });
  c.font = 'bold 15px system-ui, sans-serif';
  c.fillStyle = '#ffffff';
  if (s > 1.8) c.fillText('🍿 "Opening Night" 🎬', W0 / 2, 112);
  ORDER.forEach((who, i) => {
    const k = clamp01((s - 2.6 - i * 1) / 0.4);
    if (k <= 0) return;
    const px = 80 + i * 120;
    drawPerson(c, who, { drawX: px, drawY: (1 - k) * 90 - 4, f: 1, pose: s - 2.6 - i < 1 ? 'cheer' : null, walking: false }, s, false, look(who, { mustache: true }));
    c.fillStyle = 'rgba(0,0,0,0.4)';
    c.fillRect(px - 52, 228, 104, 20);
    c.fillStyle = '#ffffff';
    c.font = 'bold 12px system-ui, sans-serif';
    c.fillText(CAST[who].name, px, 238);
  });
}

function credits(c, s) {
  const g = c.createLinearGradient(0, 0, 0, H0);
  g.addColorStop(0, '#1a0a2e');
  g.addColorStop(1, '#4a0d12');
  c.fillStyle = g;
  c.fillRect(0, 0, W0, H0);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffd54f';
  c.font = 'bold 40px system-ui, sans-serif';
  c.fillText('The End', W0 / 2, 50 - Math.max(0, s - 3) * 24);
  const lines = [['Now Showing 🍿', 22], ['in "Opening Night"', 14], ['', 10], ['Starring', 13],
    ...ORDER.map(w => [`${CAST[w].name} (${CAST[w].role})`, 16]),
    ['', 10], ['Filmed in front of a live studio audience 👏', 13], ['at the Starlight Cinema', 13], ['', 10], ['The show must go on! 🎬', 18]];
  let y = 330 - s * 30;
  for (const [text, size] of lines) {
    c.font = `bold ${size}px system-ui, sans-serif`;
    c.fillStyle = '#ffffff';
    if (text) c.fillText(text, W0 / 2, y);
    y += size + 12;
  }
}

// Popcorn bursting out (when Reggie dives in).
function pops(c, st, s) {
  for (const e of st.fx) {
    if (e.fx !== 'pops') continue;
    const k = (s - e.at) / e.dur;
    if (k < 0 || k > 1) continue;
    for (let i = 0; i < 24; i++) {
      const ang = -Math.PI * (0.1 + 0.8 * ((i * 0.37) % 1)), r = 20 + k * (60 + (i % 5) * 14);
      c.fillStyle = i % 3 ? '#fff59d' : '#ffffff';
      c.beginPath();
      c.arc(e.x + Math.cos(ang) * r, e.y + Math.sin(ang) * r + k * k * 60, 4.5, 0, Math.PI * 2);
      c.fill();
    }
  }
}

// (Rex's mustache comes off partway through.)
const look = (who, props) => (who === 'rex' && !props.mustache ? { ...CAST.rex, bigMustache: null, shades: false } : CAST[who]);

// ---------- The episode at second s, on a canvas W × H ----------

export function drawNowShowing(ctx, W, H, s) {
  s = Math.max(0, Math.min(NOW_SHOWING_LENGTH - 0.01, s));
  const st = stateAt(s, SCRIPT);
  ctx.save();
  ctx.scale(W / W0, H / H0);
  if (st.set === 'titles') titles(ctx, s - st.setAt);
  else if (st.set === 'credits') credits(ctx, s - st.setAt);
  else {
    camera(ctx, st, s);
    if (st.set === 'lobby') lobby(ctx, st, s);
    else booth(ctx, st, s);
    const talking = new Set(st.says.filter(e => s - e.at < e.dur * 0.9).map(e => e.who));
    for (const [who, a] of Object.entries(st.actors)) drawPerson(ctx, who, a, s, talking.has(who), look(who, st.props));
    pops(ctx, st, s);
    drawFx(ctx, st, s);
    drawBubbles(ctx, st, s, CAST);
    ctx.restore();
  }
  ctx.restore();
}

export const nowShowingSound = sounds => new SitcomSound(sounds, { script: SCRIPT, files: FILES, cast: CAST });

