// Every line that somebody in town says out loud, and in whose voice, as JSON: [{ file, voice, text }]
// for tools/record-people.py. (Needs tools/lint.sh to have been run once: it reads the code with
// ESLint's parser.)   node tools/voice-lines.mjs [--count]
import fs from 'fs';
import { createRequire } from 'module';
import { NPCS } from '../public/js/shared/npcs.js';
import { AIR_STAFF } from '../public/js/shared/airline.js';
import { SHOPPERS } from '../public/js/shared/outings.js';
import { PROGRAM, YOUTH, FIRESIDE } from '../public/js/shared/church.js';
import { VOICES, SPOKEN, CHURCH_CAST, voiceOf, clipOf, noEmoji } from '../public/js/shared/voicecast.js';
import { SCRIPT, CAST as MOVIE_CAST } from '../public/js/airmovie.js';

const here = f => new URL(`../public/js/shared/${f}`, import.meta.url);
const acorn = createRequire(new URL('./.lint/node_modules/', import.meta.url))('acorn');
const NAME = '\u0001', ELSE = '\u0002'; // (somebody's name, which is left out; and something that's different every time)

// ---------- What there is to say ----------
const out = new Map();
const missing = [];
function add(voices, text) {
  // Up to the first sentence that's different every time (or makes no sense with the name gone).
  const parts = text.match(/[^.!?…]+[.!?…]*[^\p{L}\p{N}¡¿"'.!?…\u0001\u0002]*/gu) || [];
  const end = parts.findIndex(p => p.includes(ELSE) || /\b(with|to|by|and|of|for|it's|I'm|is) \u0001|\u0001's/.test(p));
  if (end === 0) return void missing.push(text.split(NAME).join('(name)'));
  text = (end > 0 ? parts.slice(0, end) : parts).join('').split(NAME).join('');
  const say = tidy(text);
  if (!/[a-z]{2}|\d/i.test(say)) return;
  for (const v of voices) {
    const file = `people/${v}/${clipOf(text)}`;
    if (!out.has(file)) out.set(file, { file, voice: VOICES[v], text: say });
  }
}

// How it should be read out: no emoji, no leftover commas, no SHOUTED letters spelled out one by one.
function tidy(t) {
  return noEmoji(t).replace(/\*/g, '').replace(/\bBZ\b/g, 'Bee Zee').replace(/\b(?!TV\b|BMX\b)[A-Z]{2,}\b/g, w => w[0] + w.slice(1).toLowerCase())
    .replace(/\s+([,!?.])/g, '$1').replace(/,+\s*([,!?.])/g, '$1').replace(/^[\s,!?.¡…]+/, '').replace(/([!?])\1+/g, '$1').replace(/¡/g, '').replace(/^./, c => c.toUpperCase()).trim();
}

// Everybody's own lines.
for (const d of [...NPCS, ...AIR_STAFF, ...SHOPPERS]) {
  const v = [voiceOf(d.id, d.look, d.kid || d.pal)];
  for (let day = 0; day < 7; day++) for (const l of d.hello?.(NAME, { day }) || []) add(v, l);
  for (const l of [...(d.tips || []), ...(d.lines || [])]) add(v, l);
}
for (const [, , who, line] of [...PROGRAM, ...YOUTH, ...FIRESIDE]) if (line && CHURCH_CAST[who]) add([CHURCH_CAST[who]], line);
for (const text of new Set(Object.values(SPOKEN))) add(/build today/.test(text) ? ['v'] : ['w', 'y'], text);
for (const text of ['Aww, so cute!', "Who's a good friend? You are!", 'Hello, little one!']) add(['w', 'y', 'l', 's'], text); // (pets: voicecast.js SAME)
for (let i = 1; i <= 20; i++) add(['l', 's'], `${i}...`);

// And what's in the code, by the function (or list) it's in: [file, function, voices, only these, not these].
const who = f => [...new Set(NPCS.filter(f).map(d => voiceOf(d.id, d.look, d.kid || d.pal)))];
const ANY = ['w', 'y', 'l', 's'], SKYE = ['w'], GUARDS = ['v', 'w', 'y'], NEWS = /This just in|BREAKING|What a show/;
const RULES = [
  ['npcs.js', /^(BEATS|SIGN_OFFS|GUEST_LINES|FACTS|JOKES|RIDDLES|ANIMALS)$/, SKYE],
  ['npcs.js', /^(onFirework|onExplosion|onShower)$/, SKYE, NEWS],
  ['npcs.js', /^(COOL|patPet|helpUp|homeDoing|onFirework|onExplosion|onShower|onDance|UPSET|callFamily|dismissFamily|followFamily|syncFamilies)$/, ANY, null, NEWS],
  ['npcs.js', /^onTalk$/, who(d => d.store && d.store !== 'luxe'), /Have a look|What would you like/],
  ['npcs.js', /^onTalk$/, who(d => d.store === 'luxe'), /Take a look|sparkles|catches your eye/],
  ['npcs.js', /^onBuy$/, who(d => d.store === 'luxe')],
  ['npcs.js', /^chefSays$/, who(d => d.place === 'pizza')],
  ['npcs.js', /^onTalk$/, who(d => d.library), /Pick a book|Happy reading|Shh/],
  ['npcs.js', /^onTalk$/, who(d => d.weather), /Look up|shall it rain|Tacos\?/],
  ['npcs.js', /^onTalk$/, who(d => d.coach), /A game's on|Go go go|Tag or hide|Pick a game/],
  ['npcs.js', /^onTalk$/, who(d => d.kid || d.pal), /Hee hee|catch me|hanging out|right here|Best friends|best friend/i],
  ['npcs.js', /^onTalk$/, who(d => d.challenges), /you've built|Pick a card|Build it on/],
  ['npcs.js', /^onTalk$/, who(d => d.quiz), /Here's one for you|Think carefully|Quiz time/],
  ['npcs.js', /^onTalk$/, who(d => d.club), /a star|all your help|my club|help me|what to do/],
  ['npcs.js', /^onTalk$/, ANY, /^(Hi! |What's up|Love you|Hi \u0001! This is|Hello! Are you)/],
  ['npcs.js', /^(onTalk|guardWatch|bodyguardWatch|catchIntruder|guardChase|caughtIntruder|carryOut|letGo|vaultWatch)$/, GUARDS, /boss|guest|clearance|Agent|Halt|Stop|HEY|Not so fast|Time's up|SHOO|Off you go|head them off|other side|This way|Gotcha|Caught|Nice try|digging|tunnelling|on the list/i],
  ['npcs.js', /^mission$/, who(d => d.agent)],
  ['quests.js', /^(talk|finish|pickSecret)$/, who(d => d.resident)],
  ['airline.js', /^talk$/, ['w', 'y']],
  ['outings.js', /^(THERE|move)$/, ANY],
  ['playground.js', /^(start|finish)$/, who(d => d.coach)],
  ['playground.js', /^(updateTag|updateHide)$/, who(d => d.kid)],
  ['fares.js', /^(spawn|riding)$/, ['w', 'y']],
  ['busline.js', /^start$/, who(d => d.job === 'bus')],
  ['busline.js', /^(waiting|served)$/, ['w', 'y'], /bus!|driver/],
];
const NAMES = /^(c|client|other|d|p)\.(name|helper)$|^(n|me|name|guest|who)$/;
const trees = new Map();
for (const [file, where, voices, only, not] of RULES) {
  if (!trees.has(file)) {
    const src = fs.readFileSync(here(file), 'utf8'), found = [];
    const walk = (n, at) => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) return n.forEach(x => walk(x, at));
      if (n.type === 'ImportDeclaration') return;
      if (n.type === 'MethodDefinition') at = n.key.name;
      else if (!at && n.type === 'VariableDeclarator') at = n.id.name || '';
      else if (n.type === 'FunctionDeclaration') at = n.id.name;
      let t = n.type === 'Literal' && typeof n.value === 'string' ? n.value : null;
      if (n.type === 'TemplateLiteral') t = n.quasis.map((q, i) => q.value.cooked + (n.expressions[i] ? NAMES.test(src.slice(n.expressions[i].start, n.expressions[i].end)) ? NAME : ELSE : '')).join('');
      if (t && /[A-Z¡].*[!?.…]/.test(t)) found.push([at, t]);
      for (const k in n) if (k !== 'type') walk(n[k], at);
    };
    walk(acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' }).body, '');
    trees.set(file, found);
  }
  for (const [at, t] of trees.get(file)) if (where.test(at) && (!only || only.test(t)) && !not?.test(t)) add(voices, t);
}

// The movie on the plane.
SCRIPT.forEach(([, who, text], i) => out.set(`pip/${i}`, { file: `pip/${i}`, voice: MOVIE_CAST[who], text }));

if (process.argv.includes('--count')) {
  const by = {};
  for (const l of out.values()) by[l.voice] = (by[l.voice] || 0) + 1;
  console.log(by, out.size, 'lines;', new Set([...out.values()].map(l => l.text)).size, 'different');
  console.log('left out (different every time):\n  ' + [...new Set(missing)].map(t => t.replaceAll(ELSE, '…')).join('\n  '));
} else console.log(JSON.stringify([...out.values()]));
