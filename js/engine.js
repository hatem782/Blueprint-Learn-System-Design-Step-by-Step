/* Blueprint — a step-through system design course. No build step, no backend.
   Lessons register themselves with SD.module({...}); see AUTHORING.md for the format. */
(function () {
  'use strict';

  const SD = (window.SD = { modules: [], module(m) { this.modules.push(m); } });
  const NS = 'http://www.w3.org/2000/svg';
  const W = 1000, H = 560;

  /* ---------- tiny helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
    return e;
  }
  function s(tag, attrs) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    return e;
  }
  const store = {
    get(k, d) { try { const v = localStorage.getItem('sd:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('sd:' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const icon = (name, cls) => {
    const svg = s('svg', { viewBox: '0 0 24 24', class: cls || 'ico', 'aria-hidden': 'true' });
    svg.innerHTML = (window.SD_ICONS || {})[name] || (window.SD_ICONS || {}).box || '';
    return svg;
  };
  const pad2 = (n) => String(n).padStart(2, '0');
  const strip = (html) => String(html || '').replace(/<[^>]+>/g, ' ');
  const asText = (t) => (Array.isArray(t) ? t.map((p) => (/^\s*</.test(p) ? p : `<p>${p}</p>`)).join('') : /^\s*</.test(t || '') ? t : `<p>${t || ''}</p>`);

  /* ---------- course index ---------- */
  let flat = [], byId = {}, done = new Set(store.get('done', [])), quizScores = store.get('quiz', {});
  function buildIndex() {
    SD.modules.sort((a, b) => (a.order || 0) - (b.order || 0));
    flat = []; byId = {};
    SD.modules.forEach((m, mi) => {
      m.num = mi + 1;
      (m.lessons || []).forEach((l, li) => {
        const entry = { lesson: l, module: m, mi, li, idx: flat.length };
        flat.push(entry); byId[l.id] = entry;
      });
    });
  }
  const saveDone = () => store.set('done', [...done]);

  /* ---------- shell ---------- */
  let app, sidebar, main, searchBox, searchResults;
  function shell() {
    app = $('#app');
    app.innerHTML = '';
    const header = h('header', { class: 'top' },
      h('a', { class: 'brand', href: '#/' }, logo(), h('span', null, 'Blue', h('b', null, 'print')), h('small', null, 'system design, step by step')),
      h('nav', { class: 'topnav' },
        h('a', { href: '#/', 'data-nav': 'home' }, icon('layers'), 'Course'),
        h('a', { href: '#/glossary', 'data-nav': 'glossary' }, icon('tag'), 'Glossary'),
        h('a', { href: '#/numbers', 'data-nav': 'numbers' }, icon('clock'), 'Numbers')),
      h('div', { class: 'search' },
        icon('search'),
        (searchBox = h('input', { type: 'search', placeholder: 'Search concepts…', 'aria-label': 'Search', oninput: onSearch, onkeydown: searchKeys, onfocus: onSearch })),
        h('kbd', null, 'Ctrl K'),
        (searchResults = h('div', { class: 'results', hidden: true }))),
      h('button', { class: 'iconbtn', title: 'Toggle dark mode', onclick: toggleTheme }, icon('eye')),
      h('button', { class: 'iconbtn menu', title: 'Lessons', onclick: () => document.body.classList.toggle('show-side') }, icon('log')));
    sidebar = h('aside', { class: 'side' });
    main = h('main', { class: 'main' });
    app.append(header, h('div', { class: 'body' }, sidebar, main));
    document.addEventListener('click', (e) => { if (!e.target.closest('.search')) searchResults.hidden = true; });
  }
  function logo() {
    const svg = s('svg', { viewBox: '0 0 32 32', class: 'logo' });
    svg.innerHTML = '<rect x="2" y="2" width="28" height="28" rx="7" fill="var(--accent)"/><g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><rect x="7" y="8" width="7" height="6" rx="1.5"/><rect x="18" y="8" width="7" height="6" rx="1.5"/><rect x="12.5" y="19" width="7" height="6" rx="1.5"/><path d="M10.5 14v2.5h11V14M16 16.5V19"/></g>';
    return svg;
  }
  function toggleTheme() {
    const dark = document.documentElement.dataset.theme !== 'dark';
    if (dark) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
    store.set('theme', dark ? 'dark' : 'light');
  }

  /* ---------- sidebar ---------- */
  function renderSidebar(currentId) {
    const cur = currentId && byId[currentId];
    sidebar.innerHTML = '';
    const list = h('div', { class: 'modules' });
    SD.modules.forEach((m) => {
      const ls = m.lessons || [];
      const nDone = ls.filter((l) => done.has(l.id)).length;
      const open = cur ? cur.module === m : false;
      const det = h('details', { class: 'mod', open: open || null, style: `--mc:${m.color || 'var(--accent)'}` },
        h('summary', null,
          h('span', { class: 'mnum' }, pad2(m.num)),
          h('span', { class: 'mtitle' }, m.title),
          h('span', { class: 'mcount' + (nDone === ls.length && ls.length ? ' full' : '') }, `${nDone}/${ls.length}`)),
        h('ol', null, ls.map((l) => h('li', null,
          h('a', { href: `#/learn/${l.id}/1`, class: (cur && cur.lesson === l ? 'active ' : '') + (done.has(l.id) ? 'done' : '') },
            h('span', { class: 'tick' }, done.has(l.id) ? icon('check') : ''), l.title)))));
      list.append(det);
    });
    const total = flat.length, nd = flat.filter((f) => done.has(f.lesson.id)).length;
    sidebar.append(
      h('div', { class: 'sidehead' }, h('span', null, 'Curriculum'), h('small', null, `${SD.modules.length} modules · ${total} lessons`)),
      list,
      h('div', { class: 'progress' },
        h('div', { class: 'prow' }, h('span', null, 'Progress'), h('b', null, `${nd} / ${total}`)),
        h('div', { class: 'bar' }, h('i', { style: `width:${total ? (nd / total) * 100 : 0}%` })),
        nd ? h('button', { class: 'linkbtn', onclick: () => { if (confirm('Reset all progress?')) { done.clear(); quizScores = {}; saveDone(); store.set('quiz', {}); route(); } } }, 'Reset progress') : null));
    const a = $('a.active', sidebar);
    if (a) a.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- search ---------- */
  let searchIndex = null, searchSel = 0;
  function buildSearch() {
    searchIndex = [];
    flat.forEach((f) => {
      const l = f.lesson;
      searchIndex.push({ kind: 'Lesson', title: l.title, sub: f.module.title, href: `#/learn/${l.id}/1`,
        text: [l.title, l.summary, (l.objectives || []).join(' '), (l.tags || []).join(' ')].join(' ').toLowerCase() });
      (l.steps || []).forEach((st, i) => searchIndex.push({ kind: 'Step', title: st.title, sub: l.title, href: `#/learn/${l.id}/${i + 1}`,
        text: (st.title + ' ' + strip(asText(st.text))).toLowerCase(), weak: true }));
    });
    SD.modules.forEach((m) => (m.glossary || []).forEach((g) => searchIndex.push({ kind: 'Term', title: g.term, sub: m.title,
      href: `#/glossary/${encodeURIComponent(g.term)}`, text: (g.term + ' ' + g.def).toLowerCase() })));
  }
  function onSearch() {
    if (!searchIndex) buildSearch();
    const q = searchBox.value.trim().toLowerCase();
    if (!q) { searchResults.hidden = true; return; }
    const words = q.split(/\s+/);
    const hits = searchIndex.map((it) => {
      if (!words.every((w) => it.text.includes(w))) return null;
      let score = it.title.toLowerCase().includes(q) ? 10 : 0;
      if (it.title.toLowerCase().startsWith(q)) score += 5;
      score += it.kind === 'Lesson' ? 4 : it.kind === 'Term' ? 3 : 0;
      return { it, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 12);
    searchSel = 0;
    searchResults.innerHTML = '';
    if (!hits.length) searchResults.append(h('div', { class: 'none' }, 'No matches'));
    hits.forEach(({ it }, i) => searchResults.append(h('a', { href: it.href, class: i === 0 ? 'sel' : '', onclick: () => { searchResults.hidden = true; searchBox.value = ''; } },
      h('span', { class: 'kind k-' + it.kind.toLowerCase() }, it.kind), h('span', { class: 'rt' }, it.title), h('small', null, it.sub))));
    searchResults.hidden = false;
  }
  function searchKeys(e) {
    const items = $$('a', searchResults);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      searchSel = (searchSel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((a, i) => a.classList.toggle('sel', i === searchSel));
    } else if (e.key === 'Enter' && items[searchSel]) { location.hash = items[searchSel].getAttribute('href'); searchResults.hidden = true; searchBox.value = ''; searchBox.blur(); }
    else if (e.key === 'Escape') { searchResults.hidden = true; searchBox.blur(); }
  }

  /* ---------- router ---------- */
  let current = null; // lesson view state
  function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    document.body.classList.remove('show-side');
    $$('.topnav a').forEach((a) => a.classList.remove('on'));
    if (parts[0] === 'learn' && byId[parts[1]]) {
      const n = Math.max(1, parseInt(parts[2], 10) || 1);
      showLesson(byId[parts[1]], n - 1);
    } else {
      stopFlows(); current = null;
      if (parts[0] === 'glossary') { navOn('glossary'); renderGlossary(parts[1]); }
      else if (parts[0] === 'numbers') { navOn('numbers'); renderNumbers(); }
      else { navOn('home'); renderHome(); }
      renderSidebar(null);
      main.scrollTop = 0; window.scrollTo(0, 0);
    }
  }
  const navOn = (k) => { const a = $(`.topnav a[data-nav="${k}"]`); if (a) a.classList.add('on'); };

  /* ---------- home ---------- */
  function renderHome() {
    const steps = flat.reduce((n, f) => n + (f.lesson.steps || []).length, 0);
    const next = flat.find((f) => !done.has(f.lesson.id)) || flat[0];
    main.innerHTML = '';
    main.append(
      h('section', { class: 'hero' },
        h('div', { class: 'herotext' },
          h('p', { class: 'eyebrow' }, 'A visual course'),
          h('h1', null, 'Learn how big systems are built, ', h('em', null, 'one moving diagram at a time.')),
          h('p', { class: 'lede' }, 'From a single server to globally distributed platforms: load balancers, caches, databases, queues, consensus, and the trade-offs behind them. Every lesson is an animated architecture diagram you step through, with the reasoning, the numbers and the pitfalls spelled out.'),
          h('div', { class: 'cta' },
            next ? h('a', { class: 'btn primary', href: `#/learn/${next.lesson.id}/1` }, done.size ? 'Continue: ' + next.lesson.title : 'Start learning', ' →') : null,
            h('a', { class: 'btn', href: '#/glossary' }, 'Browse the glossary')),
          h('div', { class: 'stats' },
            stat(SD.modules.length, 'modules'), stat(flat.length, 'lessons'), stat(steps, 'diagram steps'),
            stat(SD.modules.reduce((n, m) => n + (m.glossary || []).length, 0), 'glossary terms'))),
        heroArt()),
      h('h2', { class: 'sectitle' }, 'The curriculum'),
      h('div', { class: 'grid' }, SD.modules.map((m) => {
        const ls = m.lessons || [], nd = ls.filter((l) => done.has(l.id)).length;
        return h('article', { class: 'card', style: `--mc:${m.color || 'var(--accent)'}` },
          h('div', { class: 'cardtop' }, h('span', { class: 'cnum' }, pad2(m.num)), icon(m.icon || 'layers', 'cico')),
          h('h3', null, m.title),
          h('p', null, m.summary || ''),
          h('ol', null, ls.map((l) => h('li', { class: done.has(l.id) ? 'done' : '' }, h('a', { href: `#/learn/${l.id}/1` }, l.title)))),
          h('div', { class: 'bar' }, h('i', { style: `width:${ls.length ? (nd / ls.length) * 100 : 0}%` })));
      })),
      footer());
  }
  const stat = (n, label) => h('div', { class: 'stat' }, h('b', null, String(n)), h('span', null, label));
  const footer = () => h('footer', { class: 'foot' }, 'Blueprint runs entirely in your browser: no account, no server. Progress is saved on this device.');
  function heroArt() {
    const wrap = h('div', { class: 'heroart' });
    const svg = s('svg', { viewBox: '0 0 420 320' });
    svg.innerHTML = `
      <defs><pattern id="hg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="var(--grid)" stroke-width="1"/></pattern></defs>
      <rect width="420" height="320" rx="18" fill="url(#hg)"/>
      <g class="hlines" fill="none" stroke="var(--line)" stroke-width="2">
        <path d="M60 160H140"/><path d="M190 160L260 90M190 160H260M190 160L260 230"/><path d="M320 90L370 160M320 160H370M320 230L370 160"/>
      </g>
      ${[['60', '160', 'U'], ['165', '160', 'LB'], ['290', '90', 'S1'], ['290', '160', 'S2'], ['290', '230', 'S3'], ['375', '160', 'DB']].map(([x, y, t]) =>
        `<g transform="translate(${x} ${y})"><rect x="-26" y="-18" width="52" height="36" rx="9" fill="var(--card)" stroke="var(--ink)" stroke-width="1.6"/><text text-anchor="middle" dy="4" font-size="12" font-weight="700" fill="var(--ink)" font-family="var(--mono)">${t}</text></g>`).join('')}
      <circle r="6" fill="var(--accent)"><animateMotion dur="3s" repeatCount="indefinite" path="M86 160H139L264 90H320L349 160"/></circle>
      <circle r="6" fill="var(--ok)"><animateMotion dur="3s" begin="1s" repeatCount="indefinite" path="M86 160H139L264 160H349"/></circle>
      <circle r="6" fill="var(--purple)"><animateMotion dur="3s" begin="2s" repeatCount="indefinite" path="M86 160H139L264 230H320L349 160"/></circle>`;
    wrap.append(svg);
    return wrap;
  }

  /* ---------- glossary ---------- */
  function renderGlossary(focus) {
    const terms = [];
    SD.modules.forEach((m) => (m.glossary || []).forEach((g) => terms.push({ ...g, m })));
    terms.sort((a, b) => a.term.localeCompare(b.term));
    main.innerHTML = '';
    const list = h('dl', { class: 'gloss' });
    const filter = h('input', { type: 'search', class: 'gfilter', placeholder: `Filter ${terms.length} terms…`, value: '', oninput: draw });
    function draw() {
      const q = filter.value.trim().toLowerCase();
      list.innerHTML = '';
      let letter = '';
      terms.filter((t) => !q || (t.term + ' ' + t.def).toLowerCase().includes(q)).forEach((t) => {
        const L = t.term[0].toUpperCase();
        if (L !== letter && !q) { letter = L; list.append(h('div', { class: 'gletter' }, L)); }
        list.append(h('div', { class: 'gitem' + (focus === t.term ? ' focus' : ''), id: 'g-' + t.term },
          h('dt', null, t.term, h('span', { class: 'gmod', style: `--mc:${t.m.color}` }, t.m.title)),
          h('dd', { html: t.def })));
      });
    }
    main.append(h('section', { class: 'page' }, h('p', { class: 'eyebrow' }, 'Reference'), h('h1', null, 'Glossary'),
      h('p', { class: 'lede' }, 'Every term the course uses, in one place.'), filter, list), footer());
    draw();
    if (focus) { const t = document.getElementById('g-' + focus); if (t) setTimeout(() => t.scrollIntoView({ block: 'center' }), 30); }
  }

  /* ---------- numbers page ---------- */
  function renderNumbers() {
    const rows = [
      ['L1 cache reference', '1 ns', 0], ['Branch mispredict', '3 ns', 0.5], ['L2 cache reference', '4 ns', 0.6],
      ['Mutex lock/unlock', '17 ns', 1.2], ['Main memory reference', '100 ns', 2], ['Compress 1 KB (fast codec)', '2 µs', 3.3],
      ['Send 1 KB over 1 Gbps network', '10 µs', 4], ['Read 4 KB randomly from NVMe SSD', '20 µs', 4.3],
      ['Read 1 MB sequentially from memory', '50 µs', 4.7], ['Round trip within a datacenter', '500 µs', 5.7],
      ['Read 1 MB sequentially from SSD', '1 ms', 6], ['Disk (HDD) seek', '10 ms', 7], ['Read 1 MB sequentially from HDD', '20 ms', 7.3],
      ['Round trip US East ↔ US West', '70 ms', 7.85], ['Round trip US ↔ Europe', '150 ms', 8.2], ['Round trip US ↔ Australia', '200 ms', 8.3]];
    const cap = [
      ['Seconds in a day', '86,400 ≈ 10⁵'], ['1 million requests / day', '≈ 12 req/s'], ['1 billion requests / day', '≈ 12,000 req/s'],
      ['A single modern web server', '1k–50k simple req/s'], ['A single Postgres/MySQL primary', '5k–50k simple queries/s'],
      ['A single Redis node', '100k+ ops/s'], ['A single Kafka broker', '100+ MB/s writes'], ['1 char (ASCII)', '1 byte'],
      ['A UUID', '16 bytes (36 as text)'], ['A tweet-sized record', '≈ 300 bytes with metadata'], ['An average photo', '200 KB – 2 MB'],
      ['1 minute of 1080p video', '≈ 50–100 MB']];
    const avail = [['99%', '3.65 days', '7.2 h', '14.4 min'], ['99.9%', '8.76 h', '43.8 min', '1.44 min'], ['99.95%', '4.38 h', '21.9 min', '43 s'],
      ['99.99%', '52.6 min', '4.38 min', '8.6 s'], ['99.999%', '5.26 min', '26 s', '0.86 s']];
    main.innerHTML = '';
    main.append(h('section', { class: 'page' },
      h('p', { class: 'eyebrow' }, 'Reference'), h('h1', null, 'Numbers worth knowing'),
      h('p', { class: 'lede' }, 'Rough, order-of-magnitude figures for estimates. Real hardware varies; the ratios are what matter.'),
      h('h2', null, 'Latency'),
      h('div', { class: 'lat' }, rows.map(([k, v, lg]) => h('div', { class: 'latrow' }, h('span', null, k), h('div', { class: 'latbar' }, h('i', { style: `width:${Math.max(1.5, (lg / 8.3) * 100)}%` })), h('b', null, v)))),
      h('p', { class: 'hint' }, 'Bars are on a log scale: each step right is roughly 10× slower.'),
      h('h2', null, 'Capacity rules of thumb'),
      h('table', { class: 'tbl' }, h('tbody', null, cap.map(([k, v]) => h('tr', null, h('td', null, k), h('td', null, v))))),
      h('h2', null, 'Availability: allowed downtime'),
      h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Availability', 'Per year', 'Per month', 'Per day'].map((t) => h('th', null, t)))),
        h('tbody', null, avail.map((r) => h('tr', null, r.map((c) => h('td', null, c)))))),
      h('h2', null, 'Powers of two'),
      h('table', { class: 'tbl' }, h('tbody', null, [['2¹⁰', 'Thousand', 'KB'], ['2²⁰', 'Million', 'MB'], ['2³⁰', 'Billion', 'GB'], ['2⁴⁰', 'Trillion', 'TB'], ['2⁵⁰', 'Quadrillion', 'PB']]
        .map((r) => h('tr', null, r.map((c) => h('td', null, c))))))), footer());
  }

  /* ---------- lesson view ---------- */
  function resolveSteps(lesson) {
    const allIds = Object.keys(lesson.nodes || {}).concat(Object.keys(lesson.groups || {}));
    let prev = { show: allIds, edges: [], status: {}, sub: {}, metrics: null };
    return (lesson.steps || []).map((st, i) => {
      let show = st.show ? st.show.slice() : prev.show.slice();
      if (i === 0 && !st.show) show = allIds.slice();
      if (st.add) st.add.forEach((id) => { if (!show.includes(id)) show.push(id); });
      if (st.remove) show = show.filter((id) => !st.remove.includes(id));
      let edges = st.edges ? st.edges.slice() : prev.edges.slice();
      if (st.addEdges) edges = edges.concat(st.addEdges);
      if (st.removeEdges) edges = edges.filter((e) => !st.removeEdges.some((r) => normEdge(r).from === normEdge(e).from && normEdge(r).to === normEdge(e).to));
      const sub = { ...prev.sub };
      if (st.sub) for (const k in st.sub) { if (st.sub[k] == null) delete sub[k]; else sub[k] = st.sub[k]; }
      const r = { show, edges, sub,
        status: st.status !== undefined ? (st.status || {}) : prev.status,
        metrics: st.metrics !== undefined ? st.metrics : prev.metrics,
        highlight: st.highlight || [], flows: st.flows || [] };
      prev = r;
      return r;
    });
  }
  function normEdge(e) {
    if (Array.isArray(e)) return { from: e[0], to: e[1], label: e[2] || '', style: e[3] || '' };
    return { from: e.from, to: e.to, label: e.label || '', style: e.style || '' };
  }
  function normFlow(f) {
    if (Array.isArray(f)) return { from: f[0], to: f[1], label: f[2] || '', kind: f[3] || 'req' };
    return { kind: 'req', label: '', ...f };
  }
  function flowGroups(flows) {
    return flows.map((it) => {
      if (Array.isArray(it) && Array.isArray(it[0])) return it.map(normFlow);
      if (it && it.parallel) return it.parallel.map(normFlow);
      return [normFlow(it)];
    });
  }
  const nodeSize = (n) => {
    const lw = (n.label || '').length * 8.6, sw = (n.subMax || 0) * 7.4;
    return { w: Math.max(124, Math.min(250, Math.max(lw, sw) + 60)), h: n.subMax ? 60 : 50 };
  };

  function showLesson(entry, stepIdx) {
    const l = entry.lesson;
    if (!current || current.entry !== entry) buildLesson(entry);
    const n = l.steps.length;
    if (stepIdx >= n + (l.quiz && l.quiz.length ? 1 : 0)) stepIdx = n - 1;
    if (stepIdx === n) { applyQuiz(); return; }
    applyStep(stepIdx);
  }

  function buildLesson(entry) {
    stopFlows();
    const l = entry.lesson, m = entry.module;
    const resolved = resolveSteps(l);
    // widest sub text per node so cards don't resize between steps
    const nodes = {};
    for (const id in l.nodes) {
      const n = { ...l.nodes[id] };
      let mx = (n.sub || '').length;
      resolved.forEach((r) => { if (r.sub[id]) mx = Math.max(mx, String(r.sub[id]).length); });
      n.subMax = mx;
      n.size = nodeSize(n);
      nodes[id] = n;
    }
    current = { entry, resolved, nodes, step: -1, els: {} };
    renderSidebar(l.id);
    main.innerHTML = '';
    const total = (m.lessons || []).length;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram', role: 'img', 'aria-label': l.title + ' diagram' });
    svg.innerHTML = `<defs>
      <pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="var(--grid)" stroke-width="1"/></pattern>
      ${['line', 'accent', 'ok', 'danger', 'warn', 'purple'].map((c) => `<marker id="ar-${c}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="var(--${c})"/></marker>`).join('')}
      </defs><rect width="${W}" height="${H}" fill="url(#grid)"/>`;
    const gGroups = s('g', { class: 'groups' }), gEdges = s('g', { class: 'edges' }), gNodes = s('g', { class: 'nodes' }), gFlows = s('g', { class: 'flows' });
    svg.append(gGroups, gEdges, gNodes, gFlows);
    for (const id in l.groups || {}) {
      const g = l.groups[id];
      const el = s('g', { class: 'grp hidden', 'data-id': id });
      el.append(s('rect', { x: g.x, y: g.y, width: g.w, height: g.h, rx: 14 }));
      const t = s('text', { x: g.x + 12, y: g.y + 18, class: 'glabel' }); t.textContent = g.label || '';
      el.append(t);
      if (g.color) el.style.setProperty('--gc', g.color);
      gGroups.append(el);
      current.els[id] = el;
    }
    for (const id in nodes) {
      const n = nodes[id], { w, h: hh } = n.size;
      const el = s('g', { class: 'node hidden', 'data-id': id, transform: `translate(${n.x} ${n.y})` });
      const inner = s('g', { class: 'ninner' });
      inner.append(s('rect', { class: 'nshadow', x: -w / 2 + 3, y: -hh / 2 + 4, width: w, height: hh, rx: 11 }));
      inner.append(s('rect', { class: 'nbox', x: -w / 2, y: -hh / 2, width: w, height: hh, rx: 11 }));
      const ic = s('g', { transform: `translate(${-w / 2 + 13} ${-12})`, class: 'nicon' });
      ic.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24">${(window.SD_ICONS || {})[n.icon] || window.SD_ICONS.box}</svg>`;
      inner.append(ic);
      const tx = -w / 2 + 48;
      const lab = s('text', { x: tx, y: n.subMax ? -3 : 6, class: 'nlabel' }); lab.textContent = n.label || id;
      const sub = s('text', { x: tx, y: 16, class: 'nsub' }); sub.textContent = n.sub || '';
      inner.append(lab, sub);
      const badge = s('g', { class: 'nbadge', transform: `translate(${w / 2 - 4} ${-hh / 2 + 4})` });
      badge.append(s('circle', { r: 9 })); const bt = s('text', { 'text-anchor': 'middle', dy: 4 }); badge.append(bt);
      inner.append(badge);
      el.append(inner);
      if (n.color) el.style.setProperty('--nc', n.color);
      gNodes.append(el);
      current.els[id] = el;
    }
    current.svg = svg; current.gEdges = gEdges; current.gFlows = gFlows;

    const metrics = h('div', { class: 'metrics' });
    const playBtn = h('button', { class: 'btn sm', onclick: togglePause }, '❚❚ Pause');
    const stage = h('div', { class: 'stage' },
      h('div', { class: 'stagebar' }, metrics, h('div', { class: 'ctrls' },
        h('button', { class: 'btn sm', onclick: () => startFlows(current.resolved[current.step]) }, '↻ Replay'), playBtn)),
      h('div', { class: 'canvas' }, svg),
      legend(l));
    const panel = h('div', { class: 'panel' });
    const timeline = h('div', { class: 'timeline' });
    const objectives = (l.objectives || []).length ? h('div', { class: 'objectives' }, h('h4', null, "You'll learn"),
      h('ul', null, l.objectives.map((o) => h('li', null, o)))) : null;

    main.append(h('div', { class: 'lesson', style: `--mc:${m.color || 'var(--accent)'}` },
      h('div', { class: 'lhead' },
        h('div', null,
          h('p', { class: 'crumb' }, h('span', { class: 'cdot' }), `${pad2(m.num)} · ${m.title}`, h('span', { class: 'sep' }, '/'), `Lesson ${entry.li + 1} of ${total}`),
          h('h1', null, l.title),
          h('p', { class: 'lsum' }, l.summary || '')),
        h('div', { class: 'chips' },
          h('span', { class: 'chip' }, icon('clock'), `${l.minutes || Math.max(5, l.steps.length)} min`),
          h('span', { class: 'chip lvl-' + (l.level || 'Beginner').toLowerCase() }, icon('chart'), l.level || 'Beginner'),
          h('span', { class: 'chip' }, icon('log'), `${l.steps.length} steps`))),
      h('div', { class: 'lgrid' }, stage, h('div', { class: 'right' }, panel, objectives)),
      timeline));
    current.ui = { metrics, panel, timeline, playBtn };
    buildTimeline();
  }

  function legend(l) {
    const kinds = new Set();
    (l.steps || []).forEach((st) => flowGroups(st.flows || []).flat().forEach((f) => kinds.add(f.kind)));
    const names = { req: 'request', res: 'response', data: 'data', err: 'failure', event: 'event', write: 'write', read: 'read' };
    if (!kinds.size) return null;
    return h('div', { class: 'legend' }, [...kinds].map((k) => h('span', null, h('i', { class: 'dot f-' + k }), names[k] || k)));
  }

  function buildTimeline() {
    const l = current.entry.lesson, tl = current.ui.timeline;
    tl.innerHTML = '';
    const items = l.steps.map((st, i) => ({ label: st.short || st.title, i }));
    if (l.quiz && l.quiz.length) items.push({ label: 'Quiz', i: l.steps.length, quiz: true });
    tl.append(h('div', { class: 'tlhead' }, h('span', null, 'In this lesson'), h('span', { class: 'tlpos' })));
    tl.append(h('div', { class: 'tltrack' }, items.map((it) => h('a', { href: `#/learn/${l.id}/${it.i + 1}`, class: 'tli' + (it.quiz ? ' quiz' : ''), 'data-i': it.i },
      h('span', { class: 'tldot' }, it.quiz ? '?' : String(it.i + 1)), h('span', { class: 'tll' }, it.label)))));
  }
  function updateTimeline(i) {
    const l = current.entry.lesson;
    $$('.tli', current.ui.timeline).forEach((a) => {
      const k = +a.dataset.i;
      a.classList.toggle('cur', k === i); a.classList.toggle('past', k < i);
    });
    const total = l.steps.length;
    $('.tlpos', current.ui.timeline).textContent = i < total ? `Step ${i + 1} of ${total}` : 'Quiz';
    const cur = $('.tli.cur', current.ui.timeline);
    if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  function applyStep(i) {
    const l = current.entry.lesson, st = l.steps[i], r = current.resolved[i];
    current.step = i;
    $('.lgrid', main).classList.remove('quizmode');
    // nodes & groups
    for (const id in current.els) {
      const el = current.els[id];
      const vis = r.show.includes(id);
      el.classList.toggle('hidden', !vis);
      el.classList.toggle('hl', r.highlight.includes(id));
      el.classList.toggle('dim', r.highlight.length > 0 && !r.highlight.includes(id) && el.classList.contains('node'));
      if (el.classList.contains('node')) {
        const status = r.status[id] || '';
        el.setAttribute('data-status', status);
        const bt = $('.nbadge text', el);
        bt.textContent = { down: '✕', ok: '✓', hot: '!', busy: '…', slow: '◷', new: '+', stale: '~' }[status] || '';
        const n = current.nodes[id];
        $('.nsub', el).textContent = r.sub[id] != null ? r.sub[id] : n.sub || '';
      }
    }
    drawEdges(r);
    // metrics
    const mb = current.ui.metrics; mb.innerHTML = '';
    if (r.metrics) for (const k in r.metrics) {
      let v = r.metrics[k], tone = '';
      if (v && typeof v === 'object') { tone = v.tone || ''; v = v.value; }
      mb.append(h('div', { class: 'metric ' + (tone ? 't-' + tone : '') }, h('small', null, k), h('b', null, String(v))));
    }
    renderPanel(i);
    updateTimeline(i);
    if (i === l.steps.length - 1 && !done.has(l.id)) { done.add(l.id); saveDone(); renderSidebar(l.id); }
    paused = false; current.ui.playBtn.textContent = '❚❚ Pause';
    startFlows(r);
  }

  function anchor(n, tx, ty) {
    // point on the node's box edge in the direction of (tx,ty)
    const { w, h: hh } = n.size, dx = tx - n.x, dy = ty - n.y;
    if (!dx && !dy) return { x: n.x, y: n.y };
    const t = Math.min((w / 2 + 4) / Math.abs(dx || 1e-9), (hh / 2 + 4) / Math.abs(dy || 1e-9));
    return { x: n.x + dx * t, y: n.y + dy * t };
  }
  function seg(a, b) {
    const A = current.nodes[a], B = current.nodes[b];
    if (!A || !B) return null;
    return { p: anchor(A, B.x, B.y), q: anchor(B, A.x, A.y) };
  }
  function drawEdges(r) {
    const g = current.gEdges; g.innerHTML = '';
    r.edges.map(normEdge).forEach((e) => {
      if (!r.show.includes(e.from) || !r.show.includes(e.to)) return;
      const sg = seg(e.from, e.to); if (!sg) return;
      const st = e.style.split(/\s+/);
      const tone = ['ok', 'danger', 'warn', 'accent', 'purple'].find((t) => st.includes(t)) || 'line';
      const path = s('path', { d: `M${sg.p.x} ${sg.p.y}L${sg.q.x} ${sg.q.y}`, class: 'edge ' + st.join(' ') + ' tone-' + tone });
      if (!st.includes('none')) path.setAttribute('marker-end', `url(#ar-${tone})`);
      if (st.includes('both')) path.setAttribute('marker-start', `url(#ar-${tone})`);
      g.append(path);
      if (e.label) {
        const mx = (sg.p.x + sg.q.x) / 2, my = (sg.p.y + sg.q.y) / 2;
        const lg = s('g', { class: 'elabel', transform: `translate(${mx} ${my})` });
        const w = e.label.length * 7.3 + 16;
        lg.append(s('rect', { x: -w / 2, y: -11, width: w, height: 22, rx: 11 }));
        const t = s('text', { 'text-anchor': 'middle', dy: 4 }); t.textContent = e.label;
        lg.append(t); g.append(lg);
      }
    });
  }

  /* ---------- flows (animated packets) ---------- */
  let flowToken = null, paused = false;
  function stopFlows() { if (flowToken) flowToken.cancelled = true; flowToken = null; if (current && current.gFlows) current.gFlows.innerHTML = ''; }
  function togglePause() {
    paused = !paused;
    current.ui.playBtn.textContent = paused ? '▶ Play' : '❚❚ Pause';
  }
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function wait(ms, token) {
    return new Promise((res) => {
      let left = ms, last = performance.now();
      (function tick(now) {
        if (token.cancelled) return res();
        if (!paused) left -= now - last;
        last = now;
        if (left <= 0) return res();
        requestAnimationFrame(tick);
      })(last);
    });
  }
  function startFlows(r) {
    stopFlows();
    if (!r || !r.flows.length) return;
    const token = (flowToken = { cancelled: false });
    const groups = flowGroups(r.flows);
    (async () => {
      await wait(350, token);
      while (!token.cancelled) {
        for (const grp of groups) {
          if (token.cancelled) return;
          await Promise.all(grp.map((f) => animateDot(f, token, r)));
          await wait(120, token);
        }
        await wait(1400, token);
        if (current && current.gFlows) current.gFlows.innerHTML = '';
      }
    })();
  }
  function animateDot(f, token, r) {
    return new Promise((res) => {
      if (!r.show.includes(f.from) || !r.show.includes(f.to)) return res();
      const sg = seg(f.from, f.to); if (!sg) return res();
      const g = s('g', { class: 'packet f-' + f.kind });
      g.append(s('circle', { r: 8 }));
      let lab = null;
      if (f.label) {
        lab = s('g', { class: 'plabel' });
        const w = f.label.length * 7.7 + 18;
        lab.append(s('rect', { x: -w / 2, y: -35, width: w, height: 23, rx: 11.5 }));
        const t = s('text', { 'text-anchor': 'middle', y: -19 }); t.textContent = f.label; lab.append(t);
        g.append(lab);
      }
      current.gFlows.append(g);
      const dist = Math.hypot(sg.q.x - sg.p.x, sg.q.y - sg.p.y);
      const dur = (f.dur || 500 + dist * 1.3) * (reduceMotion ? 1.6 : 1);
      let t = 0, last = performance.now();
      (function frame(now) {
        if (token.cancelled) { g.remove(); return res(); }
        if (!paused) t += (now - last) / dur;
        last = now;
        const k = Math.min(1, t), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const x = sg.p.x + (sg.q.x - sg.p.x) * e, y = sg.p.y + (sg.q.y - sg.p.y) * e;
        g.setAttribute('transform', `translate(${x} ${y})`);
        if (k < 1) requestAnimationFrame(frame);
        else {
          g.classList.add('arrived');
          if (f.kind === 'err') { const el = current.els[f.to]; if (el) { el.classList.remove('shake'); void el.getBBox(); el.classList.add('shake'); } }
          setTimeout(() => g.classList.add('gone'), 500);
          res();
        }
      })(last);
    });
  }

  /* ---------- step panel ---------- */
  function renderPanel(i) {
    const l = current.entry.lesson, st = l.steps[i], p = current.ui.panel, n = l.steps.length;
    const hasQuiz = l.quiz && l.quiz.length;
    const nextEntry = flat[current.entry.idx + 1], prevEntry = flat[current.entry.idx - 1];
    p.innerHTML = '';
    const add = (...xs) => p.append(...xs.filter(Boolean));
    const nextHref = i < n - 1 ? `#/learn/${l.id}/${i + 2}` : hasQuiz ? `#/learn/${l.id}/${n + 1}` : nextEntry ? `#/learn/${nextEntry.lesson.id}/1` : '#/';
    const nextLabel = i < n - 1 ? 'Next: ' + (l.steps[i + 1].short || l.steps[i + 1].title) : hasQuiz ? 'Check yourself' : nextEntry ? 'Next lesson: ' + nextEntry.lesson.title : 'Finish course';
    const prevHref = i > 0 ? `#/learn/${l.id}/${i}` : prevEntry ? `#/learn/${prevEntry.lesson.id}/${prevEntry.lesson.steps.length}` : null;
    add(
      h('div', { class: 'phead' }, h('span', null, `Step ${i + 1} / ${n}`), st.tag ? h('span', { class: 'tag t-' + st.tag.toLowerCase().replace(/[^a-z]/g, '') }, st.tag) : null),
      h('h2', null, st.title),
      h('div', { class: 'ptext', html: asText(st.text) }),
      st.code ? h('pre', { class: 'code' }, h('code', null, st.code)) : null,
      st.note ? h('div', { class: 'note' }, h('b', null, st.noteTitle || 'Key idea'), h('span', { html: st.note })) : null,
      st.deep ? h('details', { class: 'deep' }, h('summary', null, 'Go deeper'), h('div', { html: asText(st.deep) })) : null,
      h('div', { class: 'pnav' },
        prevHref ? h('a', { class: 'btn', href: prevHref }, '← Back') : h('span'),
        h('a', { class: 'btn primary', href: nextHref }, nextLabel, ' →')),
      h('p', { class: 'keys' }, h('kbd', null, '←'), h('kbd', null, '→'), ' step · ', h('kbd', null, 'R'), ' replay · ', h('kbd', null, 'Space'), ' pause'));
    p.scrollTop = 0;
  }

  function applyQuiz() {
    const l = current.entry.lesson, n = l.steps.length;
    current.step = n;
    // keep the final diagram on screen
    const r = current.resolved[n - 1];
    for (const id in current.els) { const el = current.els[id]; el.classList.toggle('hidden', !r.show.includes(id)); el.classList.remove('hl', 'dim'); }
    drawEdges(r); stopFlows();
    if (!done.has(l.id)) { done.add(l.id); saveDone(); renderSidebar(l.id); }
    updateTimeline(n);
    $('.lgrid', main).classList.add('quizmode');
    const p = current.ui.panel; p.innerHTML = '';
    const nextEntry = flat[current.entry.idx + 1];
    let answered = 0, correct = 0;
    const score = h('div', { class: 'score' });
    p.append(h('div', { class: 'phead' }, h('span', null, 'Check yourself'), h('span', { class: 'tag t-quiz' }, `${l.quiz.length} questions`)),
      h('h2', null, 'Quiz: ' + l.title));
    l.quiz.forEach((q, qi) => {
      const box = h('div', { class: 'q' }, h('p', { class: 'qq' }, h('b', null, `${qi + 1}. `), h('span', { html: q.q })));
      const opts = h('div', { class: 'opts' });
      const why = h('div', { class: 'why', hidden: true, html: q.why || '' });
      q.options.forEach((o, oi) => opts.append(h('button', { class: 'opt', html: o, onclick: (ev) => {
        if (box.dataset.done) return;
        box.dataset.done = '1'; answered++;
        const ok = oi === q.answer; if (ok) correct++;
        $$('.opt', opts).forEach((b, bi) => { b.classList.add(bi === q.answer ? 'right' : bi === oi ? 'wrong' : 'off'); b.disabled = true; });
        why.hidden = !q.why; why.classList.add(ok ? 'good' : 'bad');
        if (answered === l.quiz.length) {
          score.textContent = `You got ${correct} of ${l.quiz.length}.` + (correct === l.quiz.length ? ' Perfect!' : ' Review the steps for the ones you missed.');
          score.classList.add('show');
          quizScores[l.id] = Math.max(quizScores[l.id] || 0, correct); store.set('quiz', quizScores);
        }
      } })));
      box.append(opts, why); p.append(box);
    });
    p.append(score, h('div', { class: 'pnav' },
      h('a', { class: 'btn', href: `#/learn/${l.id}/${n}` }, '← Back'),
      h('a', { class: 'btn primary', href: nextEntry ? `#/learn/${nextEntry.lesson.id}/1` : '#/' }, nextEntry ? 'Next lesson: ' + nextEntry.lesson.title : 'Back to course', ' →')));
  }

  /* ---------- keyboard ---------- */
  function keys(e) {
    if (e.target.matches('input, textarea')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchBox.focus(); return; }
    if (!current) return;
    const l = current.entry.lesson, max = l.steps.length + (l.quiz && l.quiz.length ? 1 : 0);
    if (e.key === 'ArrowRight' && current.step < max - 1) location.hash = `#/learn/${l.id}/${current.step + 2}`;
    else if (e.key === 'ArrowLeft' && current.step > 0) location.hash = `#/learn/${l.id}/${current.step}`;
    else if (e.key.toLowerCase() === 'r' && current.step < l.steps.length) startFlows(current.resolved[current.step]);
    else if (e.key === ' ' && current.step < l.steps.length) { e.preventDefault(); togglePause(); }
  }

  /* ---------- boot ---------- */
  SD.start = function () {
    buildIndex();
    shell();
    window.addEventListener('hashchange', route);
    document.addEventListener('keydown', keys);
    route();
  };
})();
