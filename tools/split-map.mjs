#!/usr/bin/env node
// Helps split up public/js/main.js (see SPLIT-PLAN.md).
//
//   node tools/split-map.mjs             main.js's sections, and how long each is
//   node tools/split-map.mjs Races       what the section "Races" needs from the rest of main.js,
//                                        what the rest needs from it, and what it runs straight away
//   node tools/split-map.mjs --check     every g.name used in public/js/main/ has been lent to g (in
//                                        main.js) or put on it: ESLint can't see a wrong one.
//                                        Silent when all's well; tools/lint.sh runs it.
//
// It reads the code with ESLint's own parser (run tools/lint.sh once first: that installs it).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAIN = path.join(ROOT, 'public/js/main.js'), DIR = path.join(ROOT, 'public/js/main');
const need = createRequire(path.join(ROOT, 'tools/.lint/node_modules/eslint/package.json'));
const espree = need('espree'), { analyze } = need('eslint-scope');
const parse = file => {
  const code = fs.readFileSync(file, 'utf8');
  return { code, ast: espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', range: true, loc: true }) };
};
const walk = (node, fn) => {
  fn(node);
  for (const k in node) {
    const v = node[k];
    if (Array.isArray(v)) v.forEach(n => n?.type && walk(n, fn));
    else if (v?.type) walk(v, fn);
  }
};
const moduleScope = ast => analyze(ast, { ecmaVersion: 2022, sourceType: 'module' }).globalScope.childScopes[0];
const keyName = p => (p.computed ? null : p.key?.name ?? p.key?.value);
const isCall = (n, obj, name) => n.type === 'CallExpression' && n.callee.object?.name === obj && n.callee.property?.name === name;

// What's on g: lent with Object.defineProperties(g, {…}) or Object.assign(g, {…}), or set (g.x = …).
// (Only the real g, from g.js: plenty of functions have a little g of their own.)
function check() {
  const files = [MAIN, ...(fs.existsSync(DIR) ? fs.readdirSync(DIR, { recursive: true }).filter(f => f.endsWith('.js')).map(f => path.join(DIR, f)) : [])];
  const has = new Map(), used = [], wrong = []; // (has: name -> can it be changed?)
  for (const file of files) {
    const { ast } = parse(file);
    const v = moduleScope(ast).set.get('g');
    if (!v) continue;
    const real = new Set(v.references.map(r => r.identifier));
    walk(ast, n => {
      if ((isCall(n, 'Object', 'defineProperties') || isCall(n, 'Object', 'assign')) && real.has(n.arguments[0])) {
        const assign = n.callee.property.name === 'assign';
        for (const p of n.arguments.slice(1).flatMap(a => a.properties || [])) has.set(keyName(p), assign || !!p.value.properties?.some(q => keyName(q) === 'set'));
      }
      const to = n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' ? n.argument : null;
      if (to?.type === 'MemberExpression' && real.has(to.object) && !to.computed) used.push({ file, line: to.loc.start.line, name: to.property.name, set: true, plain: n.operator === '=' });
      else if (n.type === 'MemberExpression' && real.has(n.object) && !n.computed) used.push({ file, line: n.loc.start.line, name: n.property.name });
    });
  }
  for (const u of used) if (u.plain && !has.has(u.name)) has.set(u.name, true);
  for (const u of used) {
    const at = `${path.relative(ROOT, u.file)}:${u.line}`;
    if (!has.has(u.name)) wrong.push(`${at}  g.${u.name} was never lent to g`);
    else if (u.set && !has.get(u.name)) wrong.push(`${at}  g.${u.name} is changed, but was lent without a setter`);
  }
  if (wrong.length) {
    console.log([...new Set(wrong)].join('\n'));
    process.exit(1);
  }
}

const sectionsOf = code => {
  const out = [{ name: '(top)', from: 1 }];
  code.split('\n').forEach((l, i) => {
    const m = /^\/\/ -{3,} (.+?) -{3,}$/.exec(l);
    if (m) out.push({ name: m[1], from: i + 1 });
  });
  out.forEach((s, i) => (s.to = (out[i + 1]?.from ?? code.split('\n').length) - 1));
  return out;
};

function section(want) {
  const { code, ast } = parse(MAIN), sections = sectionsOf(code);
  if (!want) {
    for (const s of sections) console.log(`${String(s.to - s.from + 1).padStart(5)}  ${s.name}`);
    return;
  }
  const s = sections.find(q => q.name.toLowerCase().startsWith(want.toLowerCase())) || sections.find(q => q.name.toLowerCase().includes(want.toLowerCase()));
  if (!s) {
    console.log(`No section called "${want}" (run it with no name for the list)`);
    process.exit(1);
  }
  const inside = n => n.loc.start.line >= s.from && n.loc.start.line <= s.to;
  const scope = moduleScope(ast);
  const imports = [], uses = [], changes = [], calls = [], owns = [], ownsChanged = [];
  for (const v of scope.variables) {
    const def = v.defs[0];
    if (!def) continue;
    const here = inside(def.name);
    const refs = v.references.filter(r => !r.init && inside(r.identifier) !== here);
    if (!refs.length) continue;
    const changed = refs.some(r => r.isWrite());
    if (here) (changed ? ownsChanged : owns).push(v.name);
    else if (def.type === 'ImportBinding') imports.push(`${v.name} (${def.parent.source.value})`);
    else if (def.type === 'FunctionName') calls.push(v.name);
    else (changed ? changes : uses).push(v.name);
  }
  const now = ast.body.filter(n => inside(n) && (n.type === 'ExpressionStatement' || (n.type === 'VariableDeclaration' && n.declarations.some(d => /New|Call/.test(d.init?.type || '')))));
  const list = (title, a) => a.length && console.log(`${title}:\n  ${a.join(', ')}`);
  console.log(`${s.name}: lines ${s.from} to ${s.to}`);
  list('Imports it uses', imports);
  list('Variables of main.js it only reads', uses);
  list('Variables of main.js it changes (lend with a setter)', changes);
  list('Functions of main.js it uses', calls);
  list('Its own things used elsewhere', owns);
  list('Its own variables changed elsewhere (put on g)', ownsChanged);
  list('Runs straight away (goes in startX)', now.map(n => `line ${n.loc.start.line}: ${code.slice(...n.range).split('\n')[0].slice(0, 90)}`).map((l, i) => (i ? `\n  ${l}` : l)));
}

if (process.argv[2] === '--check') check();
else section(process.argv[2]);
