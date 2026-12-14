# Writing lessons for Blueprint

Each module is one plain script in `lessons/` that calls `SD.module({...})`. No build step, no imports:
the files are loaded with ordinary `<script>` tags from `index.html`, so the site also works when
`index.html` is opened straight from disk. **Use plain ES2017 JavaScript object literals only**
(no `import`/`export`, no external libraries, no top-level `const` names that could clash with other
files — wrap helpers in an IIFE if you need any).

## Module

```js
SD.module({
  id: 'caching',                 // unique, kebab-case
  order: 4,                      // position in the course (module number)
  title: 'Caching',
  icon: 'cache',                 // any key from js/icons.js
  color: '#e07b12',              // module accent colour (hex)
  summary: 'One or two sentences shown on the home page card.',
  glossary: [ { term: 'Cache hit', def: 'HTML allowed. A read served from the cache…' } ],
  lessons: [ /* lesson objects, see below */ ]
});
```

## Lesson

```js
{
  id: 'cache-aside',             // unique across the WHOLE course, kebab-case
  title: 'Cache-aside, write-through, write-back',
  summary: 'One sentence under the title.',
  minutes: 12,
  level: 'Beginner' | 'Intermediate' | 'Advanced',
  objectives: ['3–5 short bullet points of what the learner will be able to explain'],
  tags: ['optional', 'search keywords'],
  nodes: {
    // id: { label, icon, x, y, sub?, color? }
    // x,y = CENTRE of the card in a 1000×560 canvas.
    user: { label: 'User', icon: 'user', x: 90, y: 280 },
    app:  { label: 'App server', icon: 'server', x: 400, y: 280, sub: 'stateless' },
  },
  groups: {                      // optional dashed boxes (regions, clusters, shards…)
    // id: { label, x, y, w, h, color? }   x,y = TOP-LEFT corner
    dc: { label: 'us-east-1', x: 300, y: 180, w: 420, h: 220 }
  },
  steps: [ /* 7–14 step objects */ ],
  quiz: [ /* 3–5 questions */ ]
}
```

### Layout rules (important — the validator checks these)
- Canvas is 1000 wide × 560 tall. Keep card centres within x 80–920, y 50–510.
- Cards are 124–250 px wide (≈ 8.6 px per label char or 7.4 px per sub char, + 60) and 50 px tall (60 with a `sub`).
  Keep cards that are visible at the same time **at least ~200 px apart horizontally OR ~85 px apart vertically** (the validator computes exact boxes).
- `label` ≤ 18 characters. `sub` (the small mono line under the label) ≤ 24 characters.
- Groups should enclose their nodes with ~25 px of margin on all sides and ~35 px at the top (the group label sits top-left).
- Typical layouts: left-to-right pipeline (client at x≈90, then 250–300 px steps), or fan-out (one node on
  the left, 3–4 nodes stacked on the right at y≈130/240/350/460).

### Step

Everything visual **inherits from the previous step** unless the step sets it, so a step only needs to describe what changes.

```js
{
  title: 'A cache miss',               // panel heading
  short: 'Miss',                       // ≤ 14 chars, label in the bottom timeline (defaults to title)
  tag: 'Concept',                      // optional pill: Concept | Example | Trade-off | Pitfall | Failure | Deep dive | Math | Real world | Design
  text: 'HTML string, or an array of paragraph strings. Use <b>, <em>, <code>, <ul><li>, small <table>s.',
  note: 'Optional "Key idea" callout (HTML).',
  noteTitle: 'Rule of thumb',          // optional override of the callout heading
  deep: 'Optional extra detail hidden behind a "Go deeper" toggle (HTML or array of paragraphs).',
  code: 'Optional monospace snippet (plain text, \n for newlines).',

  // --- diagram state (all optional, all inherited) ---
  show: ['user', 'app'],               // node AND group ids visible. First step defaults to "everything".
  add: ['cache'],                      // shortcut: show += these
  remove: ['db'],                      // shortcut: show -= these
  edges: [['user','app'], ['app','db','SQL'], ['app','cache','', 'dashed']],
  addEdges: [...], removeEdges: [['app','db']],
     // edge = [from, to, label?, style?]; style = space-separated words from:
     //   dashed | thick | flow (animated dashes) | both (arrowheads both ends) | none (no arrowhead)
     //   ok | danger | warn | accent | purple (colour)
  status: { db: 'down' },              // REPLACES previous status map. Values: down | ok | hot | busy | slow | new | stale. {} clears.
  sub: { cache: 'user:42 → HIT' },     // MERGES into per-node subtitle; set a key to null to restore the original.
  metrics: { 'Latency': '12 ms', 'Hit ratio': { value: '94%', tone: 'ok' } },
     // REPLACES; tone = ok | bad | warn | accent. null hides the metric bar.

  // --- per-step only (NOT inherited) ---
  highlight: ['cache'],                // emphasise these, dim the other nodes
  flows: [                             // animated packets, played in order and looped
    ['user', 'app', 'GET /feed', 'req'],
    ['app', 'cache', 'get feed:42'],
    [['app','db','query'], ['app','cache','set']],   // an array of arrays = run in parallel
    ['app', 'user', '200 OK', 'res']
  ]
     // flow = [from, to, label?, kind?]; kind = req (blue, default) | res (green) | data (purple)
     //        | err (red, shakes the target) | event (orange) | write (teal) | read (green)
     // labels ≤ 18 characters. Flows don't need an edge to exist.
}
```

### Quiz question

```js
{ q: 'Question (HTML ok)', options: ['A', 'B', 'C', 'D'], answer: 2, why: 'Explanation shown after answering.' }
```

## Content quality bar
- Teach like a senior engineer explaining at a whiteboard: concrete numbers, real systems (Postgres,
  Redis, Kafka, DynamoDB, Cassandra, Nginx, S3…), the *why* behind each choice, and the trade-offs.
- Each lesson tells a story through the diagram: start simple, add one thing per step, show failures.
- Every step's diagram should change or animate something that matches the text.
- Use `tag` to mark trade-offs and pitfalls, `note` for the one-line takeaway, `deep` for the extra detail
  an interviewer might probe.
- 7–14 steps per lesson, 3–5 quiz questions with plausible wrong answers and a useful `why`.
- Inside JS strings, prefer the typographic apostrophe ’ (no escaping needed) or escape \' properly.

Check your work with `node tools/validate.js` from the `system-design` folder.
