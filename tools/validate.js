#!/usr/bin/env node
/* Validates lesson files. Usage: node tools/validate.js [lessons/05-databases.js ...]  (default: all) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const iconsSrc = fs.readFileSync(path.join(root, 'js/icons.js'), 'utf8');
const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(root, 'lessons')).filter((f) => f.endsWith('.js')).sort().map((f) => path.join('lessons', f));

let errors = 0, warnings = 0;
const err = (where, msg) => { errors++; console.log('  ERROR ' + where + ': ' + msg); };
const warn = (where, msg) => { warnings++; console.log('  warn  ' + where + ': ' + msg); };
const lessonIds = new Map();
const STATUS = ['down', 'ok', 'hot', 'busy', 'slow', 'new', 'stale'];
const KINDS = ['req', 'res', 'data', 'err', 'event', 'write', 'read'];
const STYLES = ['dashed', 'thick', 'flow', 'both', 'none', 'ok', 'danger', 'warn', 'accent', 'purple', ''];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

const size = (n, subMax) => {
  const lw = (n.label || '').length * 8.6, sw = subMax * 7.4;
  return { w: Math.max(124, Math.min(250, Math.max(lw, sw) + 60)), h: subMax ? 60 : 50 };
};
const normEdge = (e) => (Array.isArray(e) ? { from: e[0], to: e[1], label: e[2] || '', style: e[3] || '' } : e);
const normFlow = (f) => (Array.isArray(f) ? { from: f[0], to: f[1], label: f[2] || '', kind: f[3] || 'req' } : { kind: 'req', ...f });

for (const file of files) {
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  const mods = [];
  const ctx = { window: {}, SD: { module: (m) => mods.push(m) }, console };
  ctx.window.SD = ctx.SD;
  vm.createContext(ctx);
  try { vm.runInContext(iconsSrc, ctx); vm.runInContext(src, ctx, { filename: file }); }
  catch (e) { err(file, 'does not run: ' + e.message); continue; }
  const ICONS = ctx.window.SD_ICONS;
  if (mods.length !== 1) { err(file, `expected exactly 1 SD.module call, got ${mods.length}`); continue; }
  const m = mods[0];
  let steps = 0;
  for (const k of ['id', 'title', 'summary', 'color', 'icon']) if (!m[k]) err(file, `module missing "${k}"`);
  if (m.icon && !ICONS[m.icon]) err(file, `module icon "${m.icon}" unknown`);
  if (typeof m.order !== 'number') err(file, 'module missing numeric "order"');
  (m.glossary || []).forEach((g, i) => { if (!g.term || !g.def) err(file, `glossary[${i}] needs term and def`); });
  if (!(m.glossary || []).length) warn(file, 'no glossary terms');
  if (!(m.lessons || []).length) err(file, 'no lessons');

  (m.lessons || []).forEach((l, li) => {
    const W = `${file} › ${l.id || 'lesson#' + li}`;
    if (!l.id) err(W, 'lesson missing id');
    else if (lessonIds.has(l.id)) err(W, `duplicate lesson id (also in ${lessonIds.get(l.id)})`);
    else lessonIds.set(l.id, file);
    for (const k of ['title', 'summary', 'nodes', 'steps']) if (!l[k]) err(W, `missing "${k}"`);
    if (l.level && !LEVELS.includes(l.level)) err(W, `level "${l.level}" invalid`);
    if (!(l.objectives || []).length) warn(W, 'no objectives');
    const nodes = l.nodes || {}, groups = l.groups || {};
    const ids = new Set([...Object.keys(nodes), ...Object.keys(groups)]);
    for (const id in nodes) {
      const n = nodes[id];
      if (!n.label) err(W, `node ${id} missing label`);
      if (n.label && n.label.length > 20) warn(W, `node ${id} label long (${n.label.length})`);
      if (!ICONS[n.icon]) err(W, `node ${id} icon "${n.icon}" unknown`);
      if (typeof n.x !== 'number' || typeof n.y !== 'number') err(W, `node ${id} needs numeric x,y`);
    }
    for (const id in groups) { const g = groups[id]; if ([g.x, g.y, g.w, g.h].some((v) => typeof v !== 'number')) err(W, `group ${id} needs x,y,w,h`); }
    const stepsArr = l.steps || [];
    steps += stepsArr.length;
    if (stepsArr.length < 5) warn(W, `only ${stepsArr.length} steps`);
    // resolve like the engine
    const subMax = {};
    for (const id in nodes) subMax[id] = (nodes[id].sub || '').length;
    let show = [...ids], edges = [], sub = {};
    const resolved = stepsArr.map((st, si) => {
      const S = `${W} › step ${si + 1}`;
      if (!st.title) err(S, 'missing title');
      if (!st.text) err(S, 'missing text');
      if (st.tag && st.tag.length > 14) warn(S, 'tag long');
      const ref = (id, what) => { if (!ids.has(id)) err(S, `${what} references unknown id "${id}"`); };
      if (st.show) { show = st.show.slice(); st.show.forEach((id) => ref(id, 'show')); }
      (st.add || []).forEach((id) => { ref(id, 'add'); if (!show.includes(id)) show.push(id); });
      (st.remove || []).forEach((id) => { ref(id, 'remove'); show = show.filter((x) => x !== id); });
      if (st.edges) edges = st.edges.slice();
      if (st.addEdges) edges = edges.concat(st.addEdges);
      if (st.removeEdges) edges = edges.filter((e) => !st.removeEdges.some((r) => normEdge(r).from === normEdge(e).from && normEdge(r).to === normEdge(e).to));
      edges.map(normEdge).forEach((e) => {
        if (!nodes[e.from] || !nodes[e.to]) err(S, `edge ${e.from}→${e.to} references unknown node`);
        String(e.style).split(/\s+/).forEach((w) => { if (!STYLES.includes(w)) err(S, `edge style "${w}" unknown`); });
      });
      if (st.status) for (const k in st.status) { if (!nodes[k]) err(S, `status unknown node ${k}`); if (!STATUS.includes(st.status[k])) err(S, `status "${st.status[k]}" invalid`); }
      if (st.sub) for (const k in st.sub) { if (!nodes[k]) err(S, `sub unknown node ${k}`); else if (st.sub[k] != null) { sub[k] = st.sub[k]; subMax[k] = Math.max(subMax[k], String(st.sub[k]).length); if (String(st.sub[k]).length > 26) warn(S, `sub for ${k} long (${String(st.sub[k]).length})`); } else delete sub[k]; }
      (st.highlight || []).forEach((id) => ref(id, 'highlight'));
      (st.flows || []).forEach((it) => {
        const grp = Array.isArray(it) && Array.isArray(it[0]) ? it : it && it.parallel ? it.parallel : [it];
        grp.map(normFlow).forEach((f) => {
          if (!nodes[f.from] || !nodes[f.to]) err(S, `flow ${f.from}→${f.to} references unknown node`);
          else if (!show.includes(f.from) || !show.includes(f.to)) warn(S, `flow ${f.from}→${f.to} between hidden nodes (won't animate)`);
          if (!KINDS.includes(f.kind)) err(S, `flow kind "${f.kind}" invalid`);
          if (f.label && f.label.length > 22) warn(S, `flow label long: "${f.label}"`);
        });
      });
      if (st.metrics) for (const k in st.metrics) if (st.metrics[k] == null) err(S, `metric ${k} is null`);
      return { show: show.slice(), S };
    });
    // geometry, using final widest sub text per node (as the engine does)
    const geo = {};
    for (const id in nodes) geo[id] = { ...size(nodes[id], subMax[id]), x: nodes[id].x, y: nodes[id].y };
    for (const id in geo) {
      const g = geo[id];
      if (g.x - g.w / 2 < 4 || g.x + g.w / 2 > 996 || g.y - g.h / 2 < 4 || g.y + g.h / 2 > 556) err(W, `node ${id} pokes outside the canvas (x ${g.x}, y ${g.y}, w ${Math.round(g.w)})`);
    }
    const reported = new Set();
    resolved.forEach(({ show, S }) => {
      const vis = show.filter((id) => geo[id]);
      for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
        const a = geo[vis[i]], b = geo[vis[j]];
        if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 14 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 12) {
          const key = vis[i] + '|' + vis[j];
          if (!reported.has(key)) { reported.add(key); err(S, `nodes "${vis[i]}" and "${vis[j]}" overlap or touch`); }
        }
      }
    });
    (l.quiz || []).forEach((q, qi) => {
      const Q = `${W} › quiz ${qi + 1}`;
      if (!q.q || !Array.isArray(q.options) || q.options.length < 2) err(Q, 'needs q and options');
      else if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)) err(Q, `answer index ${q.answer} out of range`);
      if (!q.why) warn(Q, 'no "why"');
    });
    if (!(l.quiz || []).length) warn(W, 'no quiz');
  });
  console.log(`${file}: ${(m.lessons || []).length} lessons, ${steps} steps, ${(m.glossary || []).length} terms`);
}
console.log(`\n${errors} error(s), ${warnings} warning(s), ${lessonIds.size} lessons total`);
process.exit(errors ? 1 : 0);
