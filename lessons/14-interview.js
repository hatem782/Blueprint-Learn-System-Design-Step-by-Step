SD.module({
  id: 'interview',
  order: 14,
  title: 'The Design Interview Playbook',
  icon: 'check',
  color: '#0f766e',
  summary: 'Put it all together: a repeatable framework for any open-ended design question, a decision guide for picking components, and the mistakes that sink most answers.',
  glossary: [
    { term: 'Requirements clarification', def: 'The first minutes of a design discussion, spent agreeing on features, scale and quality targets before proposing any architecture.' },
    { term: 'High-level design', def: 'A first end-to-end sketch of the main components and data flow that satisfies the core requirements, before optimisation.' },
    { term: 'Deep dive', def: 'Focused exploration of one component or problem (a hot shard, the feed fan-out, ID generation) where the interesting trade-offs live.' },
    { term: 'Bottleneck', def: 'The component that limits the whole system’s throughput or latency; improving anything else does not help until it is fixed.' },
    { term: 'Read-heavy / write-heavy', def: 'The ratio of reads to writes. It decides whether caches and replicas (reads) or partitioning, queues and LSM storage (writes) matter most.' },
    { term: 'Hot path', def: 'The code and components every user request touches. Keep it short, cached and free of slow synchronous dependencies.' },
    { term: 'Over-engineering', def: 'Adding components (sharding, queues, microservices) that the stated scale does not need. Costs complexity without benefit.' },
    { term: 'Trade-off statement', def: '“I chose X because of requirement Y; it costs Z, which is acceptable because…”. The core unit of a strong design answer.' }
  ],
  lessons: [
    /* ------------------------------------------------------------------ */
    {
      id: 'interview-framework',
      title: 'A framework for any design question',
      summary: 'Walk through “Design a Pastebin” in 45 minutes using a five-phase structure you can reuse for every question.',
      minutes: 14,
      level: 'Intermediate',
      objectives: ['Run a design discussion in clear phases with a time budget', 'Ask the clarifying questions that change the design', 'Go from estimates to a high-level design quickly', 'Choose deep dives that show judgement', 'Close with bottlenecks, failures and next steps'],
      tags: ['interview', 'framework', 'pastebin'],
      nodes: {
        client: { label: 'Client', icon: 'browser', x: 90, y: 280 },
        lb: { label: 'Load balancer', icon: 'lb', x: 290, y: 280 },
        api: { label: 'Paste API', icon: 'server', x: 510, y: 280, sub: 'stateless ×N' },
        cache: { label: 'Cache', icon: 'cache', x: 760, y: 110, sub: 'hot pastes' },
        db: { label: 'Metadata DB', icon: 'db', x: 760, y: 280 },
        blob: { label: 'Object store', icon: 'storage', x: 760, y: 450, sub: 'paste bodies' },
        cdn: { label: 'CDN', icon: 'globe', x: 290, y: 460 },
        cleaner: { label: 'Expiry worker', icon: 'worker', x: 510, y: 460 }
      },
      steps: [
        {
          title: 'The shape of a good answer',
          short: 'Overview',
          tag: 'Concept',
          text: ['Design questions are deliberately vague (“Design a Pastebin”). The interviewer is evaluating <b>how you think</b>: scoping, quantitative reasoning, sound defaults, and honest trade-offs. There is no single right answer.', 'Use five phases and keep an eye on the clock:', '<ol><li><b>Clarify</b> requirements (5 min)</li><li><b>Estimate</b> scale (5 min)</li><li><b>Interface</b>: API and data model (5 min)</li><li><b>High-level design</b> (10 min)</li><li><b>Deep dives</b>, bottlenecks and wrap-up (15–20 min)</li></ol>'],
          show: [],
          edges: [],
          metrics: { Total: '45 min', Clarify: '5', Estimate: '5', Interface: '5', 'High level': '10', 'Deep dives': '20' }
        },
        {
          title: 'Phase 1: clarify the functional scope',
          short: 'Scope',
          tag: 'Design',
          text: ['Ask before you draw. For Pastebin:', '<ul><li>Users paste text and get a short link? <em>Yes.</em></li><li>Anyone with the link can read it? <em>Yes.</em></li><li>Expiry? <em>Optional, default never.</em></li><li>Accounts, editing, syntax highlighting? <em>Out of scope.</em></li><li>Maximum size? <em>10 MB.</em></li></ul>', 'Write the agreed list down. Explicitly saying what is <b>out of scope</b> is a strong signal; it shows you are managing the problem rather than drifting.'],
          show: ['client'],
          code: 'IN:  create paste → short URL, read by URL, optional expiry\nOUT: accounts, editing, search, analytics'
        },
        {
          title: 'Phase 1: the non-functional questions',
          short: 'Qualities',
          tag: 'Design',
          text: ['These change the architecture most:', '<ul><li><b>Scale</b>: how many new pastes and reads per day?</li><li><b>Read/write ratio</b>: probably read-heavy (≈ 10 : 1).</li><li><b>Latency</b>: reads should feel instant (&lt; 200 ms p99).</li><li><b>Availability vs consistency</b>: a new paste should be readable right after creation by its author (read-your-writes), but global strong consistency is not needed.</li><li><b>Durability</b>: never lose a paste before it expires.</li></ul>'],
          metrics: { 'New pastes/day': '1M', 'Reads/day': '10M', 'Read p99': '< 200 ms', Durability: 'high' }
        },
        {
          title: 'Phase 2: estimate',
          short: 'Estimate',
          tag: 'Math',
          text: ['Quick numbers, rounded:', '<ul><li>Writes: 1M/day ÷ 10⁵ ≈ <b>10/s</b> (peak ~30/s)</li><li>Reads: 10M/day ≈ <b>100/s</b> (peak ~300/s)</li><li>Size: average paste 10 KB → 10 GB/day → <b>~3.6 TB/year</b> (×5 years ≈ 18 TB)</li><li>Metadata: ~200 B per paste → 200 MB/day</li></ul>', 'Conclusion out loud: <em>“This is a modest load. One database could take the QPS, but the paste bodies grow to tens of TB, so I’ll put bodies in object storage and keep metadata in the database.”</em>'],
          code: 'writes  1e6 / 1e5  ≈ 10 /s\nreads   1e7 / 1e5  ≈ 100 /s\nstorage 1e6 × 10KB = 10 GB/day ≈ 3.6 TB/yr',
          metrics: { 'Write QPS': '10', 'Read QPS': '100', 'Storage/yr': { value: '3.6 TB', tone: 'warn' } },
          note: 'Always finish an estimate with the decision it drives. Numbers that change nothing are wasted minutes.'
        },
        {
          title: 'Phase 3: API and data model',
          short: 'Interface',
          tag: 'Design',
          text: ['Define the contract before the boxes. Two endpoints cover the scope, plus the record we store for each paste.', 'The <b>key</b> is a 7-character base62 string: 62⁷ ≈ 3.5 trillion combinations, plenty for billions of pastes. We can generate it from a random 42-bit number and retry on the (rare) collision, or from a counter range per server.'],
          code: 'POST /pastes   { content, expires_in? }  → 201 { key, url }\nGET  /{key}                               → 200 text | 404 | 410\n\npaste(key PK, blob_ref, size, created_at, expires_at NULL)',
          show: ['client', 'api'],
          edges: [['client', 'api']],
          flows: [['client', 'api', 'POST /pastes', 'write'], ['api', 'client', '201 {key}', 'res']]
        },
        {
          title: 'Phase 4: the simplest design that works',
          short: 'High level',
          tag: 'Design',
          text: ['Draw the end-to-end path. A <b>load balancer</b> in front of <b>stateless API servers</b>; metadata in a relational <b>database</b>; paste bodies in an <b>object store</b>.', 'Walk one write and one read through it out loud. A working, simple design on the board early de-risks the whole interview; optimisation comes next.'],
          show: ['client', 'lb', 'api', 'db', 'blob'],
          edges: [['client', 'lb'], ['lb', 'api'], ['api', 'db', 'metadata'], ['api', 'blob', 'body']],
          flows: [['client', 'lb', 'POST', 'write'], ['lb', 'api', ''], ['api', 'blob', 'PUT body', 'write'], ['api', 'db', 'INSERT key', 'write'], ['api', 'lb', '201', 'res'], ['lb', 'client', 'short URL', 'res']]
        },
        {
          title: 'Phase 5: pick deep dives that matter',
          short: 'Deep dive',
          tag: 'Deep dive',
          text: ['Now go where the interesting problems are, guided by your numbers. For a read-heavy service with skewed popularity, the first deep dive is the <b>read path</b>: a cache for hot paste metadata and bodies, and a <b>CDN</b> in front of reads since pastes are immutable.', 'Immutable content is a gift: no invalidation problem, long TTLs, near-100% cache hit rates for viral pastes.'],
          add: ['cache', 'cdn'],
          addEdges: [['api', 'cache', '', 'dashed'], ['client', 'cdn', 'GET /{key}']],
          highlight: ['cache', 'cdn'],
          flows: [['client', 'cdn', 'GET /aZ3k9Qx'], ['cdn', 'client', 'HIT (edge)', 'res']],
          metrics: { 'CDN hit ratio': { value: '~90%', tone: 'ok' }, 'Origin read QPS': '~30' }
        },
        {
          title: 'Phase 5: a second deep dive, expiry',
          short: 'Expiry',
          tag: 'Deep dive',
          text: ['How do expired pastes disappear? Options: check <code>expires_at</code> on every read (cheap, lazy) <b>and</b> run a background <b>expiry worker</b> that scans an index on <code>expires_at</code> and deletes metadata and bodies in batches.', 'Mention the details that show experience: delete in small batches to avoid locking, set object-store lifecycle rules as a safety net, and purge CDN copies (or keep CDN TTL ≤ remaining lifetime).'],
          add: ['cleaner'],
          addEdges: [['cleaner', 'db', 'scan expires_at'], ['cleaner', 'blob', 'delete', 'dashed']],
          highlight: ['cleaner'],
          flows: [['cleaner', 'db', 'expired batch', 'read'], ['db', 'cleaner', '500 keys', 'data'], ['cleaner', 'blob', 'DELETE ×500', 'write']]
        },
        {
          title: 'Bottlenecks and failures',
          short: 'Failures',
          tag: 'Failure',
          text: ['Before time runs out, walk the diagram asking “what if this dies or gets hot?”:', '<ul><li><b>API server dies</b>: stateless, LB routes around it.</li><li><b>Database primary dies</b>: replica promoted; reads keep working from cache/CDN meanwhile.</li><li><b>Viral paste</b>: served by CDN and cache, not the DB.</li><li><b>Growth to 100×</b>: metadata stays small; shard by key hash if needed; object store scales on its own.</li></ul>'],
          status: { db: 'down' },
          highlight: [],
          flows: [['client', 'cdn', 'GET'], ['cdn', 'client', 'still served', 'res']],
          metrics: { 'Reads during DB failover': { value: 'mostly OK', tone: 'ok' }, 'Writes during failover': { value: '~1 min errors', tone: 'warn' } }
        },
        {
          title: 'Wrap up with trade-offs and next steps',
          short: 'Wrap-up',
          tag: 'Trade-off',
          text: ['Summarise in 60 seconds: the requirements, the design, the two or three key decisions and their costs, and what you would do next with more time (abuse prevention and rate limiting, analytics via an event stream, multi-region reads).', 'A crisp trade-off statement beats a perfect diagram: <em>“I put bodies in object storage instead of the database because of the 18 TB five-year footprint; it costs one extra hop on cache misses, which the CDN hides.”</em>'],
          status: {},
          metrics: null,
          note: 'Requirements → numbers → simple design → deep dives driven by the numbers → failures → trade-offs. Same loop, every question.'
        }
      ],
      quiz: [
        { q: 'What should you do in the first five minutes of a design question?', options: ['Draw the full architecture', 'Clarify functional scope and non-functional requirements', 'Pick a database', 'Write code for the API'], answer: 1, why: 'Requirements decide the design; jumping ahead risks solving the wrong problem.' },
        { q: 'Your estimate shows 10 writes/s and 18 TB over five years. What is the most useful conclusion?', options: ['We need 50 database shards', 'QPS is modest, but storage volume pushes bodies into object storage', 'We need Kafka', 'Nothing; estimates are a formality'], answer: 1, why: 'Estimates should drive decisions: low QPS means a simple tier, large volume means blob storage.' },
        { q: 'Why is Pastebin content especially easy to cache?', options: ['It is small', 'It is immutable once created, so there is nothing to invalidate', 'It is encrypted', 'Users rarely read it'], answer: 1, why: 'Immutable data can use long TTLs and CDNs without consistency worries.' },
        { q: 'Which is the strongest way to justify a component?', options: ['“Big companies use it”', '“It is the latest technology”', 'Tie it to a requirement or number and state its cost', 'Add it in case we need it later'], answer: 2, why: 'Interviewers look for trade-off reasoning grounded in requirements.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'choosing-components',
      title: 'Choosing components: a decision guide',
      summary: 'One reference architecture, and the questions that decide when each piece earns its place.',
      minutes: 13,
      level: 'Intermediate',
      objectives: ['Decide between SQL and NoSQL from access patterns', 'Choose between caches, replicas and read models for read scaling', 'Know when to make work asynchronous with a queue', 'Pick push vs pull, and strong vs eventual consistency, deliberately'],
      tags: ['decisions', 'cheat sheet', 'trade-offs'],
      nodes: {
        client: { label: 'Client', icon: 'mobile', x: 90, y: 280 },
        cdn: { label: 'CDN', icon: 'globe', x: 90, y: 460 },
        lb: { label: 'Load balancer', icon: 'lb', x: 290, y: 280 },
        api: { label: 'Services', icon: 'service', x: 500, y: 280, sub: 'stateless' },
        cache: { label: 'Cache', icon: 'cache', x: 760, y: 90 },
        db: { label: 'Primary DB', icon: 'db', x: 760, y: 220 },
        replica: { label: 'Read replica', icon: 'db', x: 760, y: 340 },
        queue: { label: 'Queue', icon: 'queue', x: 500, y: 460 },
        worker: { label: 'Workers', icon: 'worker', x: 760, y: 460 },
        blob: { label: 'Object store', icon: 'storage', x: 300, y: 460 }
      },
      steps: [
        {
          title: 'A reference architecture',
          short: 'Reference',
          tag: 'Concept',
          text: ['Most web systems are some subset of this picture: clients, a CDN for static and immutable content, a load balancer, stateless services, a cache, a primary database with replicas, an object store, and a queue with workers for background work.', 'The skill is not memorising the picture. It is knowing <b>which pieces a given problem needs</b>, and saying why. Each of the next steps is a question that decides one piece.'],
          edges: [['client', 'lb'], ['client', 'cdn'], ['lb', 'api'], ['api', 'cache', '', 'dashed'], ['api', 'db'], ['api', 'replica'], ['db', 'replica', '', 'dashed'], ['api', 'queue'], ['queue', 'worker'], ['cdn', 'blob', '', 'dashed']]
        },
        {
          title: 'SQL or NoSQL?',
          short: 'SQL/NoSQL',
          tag: 'Trade-off',
          text: ['Start from <b>access patterns</b>, not fashion.', '<ul><li>Choose <b>relational</b> (Postgres, MySQL) by default: rich queries, joins, transactions, mature tooling. It comfortably handles thousands of writes/s and terabytes with good indexing.</li><li>Choose <b>key-value / wide-column</b> (DynamoDB, Cassandra) when access is by key at very high write volume, you need easy horizontal scaling across regions, and you can live without joins and multi-row transactions.</li><li>Choose <b>document</b> stores for self-contained, flexible-schema aggregates; <b>graph</b> databases for deep relationship traversal.</li></ul>'],
          highlight: ['db', 'replica'],
          note: 'If you cannot name the query that a relational database would fail at, start relational.'
        },
        {
          title: 'Scaling reads: cache, replica or read model?',
          short: 'Read scaling',
          tag: 'Trade-off',
          text: ['<table><tr><th>Option</th><th>Best when</th><th>Cost</th></tr><tr><td>Cache</td><td>Skewed hot keys, tolerance for slight staleness</td><td>Invalidation, cold starts</td></tr><tr><td>Read replica</td><td>Many varied queries, read-heavy</td><td>Replication lag</td></tr><tr><td>Read model / materialized view</td><td>Expensive queries asked constantly (feeds, counts)</td><td>Extra pipeline, eventual consistency</td></tr><tr><td>CDN</td><td>Static or immutable content</td><td>Purging</td></tr></table>', 'They combine: CDN for media, cache for hot objects, replicas for the long tail of queries.'],
          highlight: ['cache', 'replica', 'cdn'],
          flows: [['api', 'cache', 'hot key'], ['cache', 'api', 'HIT', 'res'], ['api', 'replica', 'long-tail query', 'read'], ['replica', 'api', 'rows', 'data']]
        },
        {
          title: 'Scaling writes: partition, batch, or async',
          short: 'Write scaling',
          tag: 'Trade-off',
          text: ['Writes are harder because every write must reach the source of truth.', '<ul><li><b>Vertical first</b>: a bigger primary buys a lot.</li><li><b>Batch and buffer</b>: absorb spikes in a queue, write in bulk.</li><li><b>Partition (shard)</b> by a key with even distribution when one primary truly cannot keep up.</li><li>Use <b>write-optimised storage</b> (LSM-based: Cassandra, RocksDB) for very high ingest such as logs, metrics and events.</li></ul>'],
          highlight: ['db', 'queue'],
          flows: [['api', 'queue', 'event', 'write'], ['queue', 'worker', 'batch of 500', 'data'], ['worker', 'db', 'bulk insert', 'write']]
        },
        {
          title: 'Synchronous call or queue?',
          short: 'Sync/async',
          tag: 'Trade-off',
          text: ['Ask: <em>does the user need the result of this work to get their response?</em>', '<ul><li><b>Yes</b> (show the order total) → do it synchronously, keep it fast.</li><li><b>No</b> (send the confirmation email, transcode the video, update search, recompute recommendations) → put a message on a <b>queue</b> and return immediately.</li></ul>', 'Queues buy spike absorption, retries and isolation from slow dependencies. They cost eventual consistency, duplicate deliveries (make consumers idempotent) and another system to operate.'],
          highlight: ['queue', 'worker'],
          flows: [['client', 'lb', 'POST /order'], ['lb', 'api', ''], ['api', 'queue', 'OrderPlaced', 'event'], ['api', 'lb', '202', 'res'], ['lb', 'client', 'accepted', 'res'], ['queue', 'worker', 'send email', 'event']]
        },
        {
          title: 'Where do big files go?',
          short: 'Blobs',
          tag: 'Design',
          text: ['Images, video, documents and backups go in an <b>object store</b>, never in database rows. Store only the object key and metadata in the database.', 'Let clients upload and download <b>directly</b> with presigned URLs so gigabytes never flow through your services, and serve popular objects through the CDN.'],
          highlight: ['blob', 'cdn'],
          flows: [['client', 'api', 'want upload URL'], ['api', 'client', 'presigned URL', 'res'], ['client', 'cdn', 'GET image'], ['cdn', 'blob', 'miss → origin', 'read']]
        },
        {
          title: 'Push or pull?',
          short: 'Push/pull',
          tag: 'Trade-off',
          text: ['Recurring decision in feeds, notifications and data pipelines:', '<ul><li><b>Push</b> (fan-out on write, WebSockets, webhooks): low read latency, expensive when one event goes to millions of recipients.</li><li><b>Pull</b> (fan-out on read, polling): simple and cheap for rarely-read data, slower and more load at read time.</li><li><b>Hybrid</b>: push for most, pull for the extreme cases (celebrity accounts).</li></ul>'],
          highlight: ['api', 'client']
        },
        {
          title: 'Strong or eventual consistency?',
          short: 'Consistency',
          tag: 'Trade-off',
          text: ['Decide per piece of data, not per system:', '<ul><li><b>Strong</b>: money, inventory, uniqueness (usernames, seat booking), permissions. Pay with latency and reduced availability during partitions.</li><li><b>Eventual</b>: like counts, view counts, feeds, search indexes, recommendations. Gain speed, availability and scale.</li><li><b>Read-your-writes</b> is often the user-visible minimum: route a user’s reads to the primary briefly after they write.</li></ul>'],
          highlight: ['db', 'replica'],
          flows: [['api', 'db', 'write balance', 'write'], ['db', 'replica', 'async', 'data']]
        },
        {
          title: 'The meta-rule',
          short: 'Meta-rule',
          tag: 'Concept',
          text: ['For every box you add, be ready to answer three questions: <b>what requirement forced it, what does it cost, and what happens when it fails?</b>', 'Designs that can answer those for every component are good designs, whatever the components are.'],
          highlight: [],
          note: 'Default to simple; let numbers and requirements pull each extra component into the design.'
        }
      ],
      quiz: [
        { q: 'A service needs complex reporting queries with joins and multi-row transactions at 2,000 writes/s. Best default?', options: ['Cassandra', 'A relational database like Postgres', 'Redis only', 'An object store'], answer: 1, why: 'Relational databases handle this scale and give joins and transactions out of the box.' },
        { q: 'Which work belongs on a queue?', options: ['Checking a password at login', 'Calculating the price shown on checkout', 'Sending a welcome email after sign-up', 'Reading the user’s cart'], answer: 2, why: 'The user does not need the email to be sent before getting their response.' },
        { q: 'Which data most needs strong consistency?', options: ['Video view counts', 'Remaining seats for a concert', 'Recommended articles', 'Search suggestions'], answer: 1, why: 'Inconsistent inventory leads to double-booking; counts and recommendations tolerate staleness.' },
        { q: 'A dashboard query is expensive and requested thousands of times per minute with the same parameters. Best fit?', options: ['More app servers', 'A precomputed read model / materialized view or cache', 'A bigger CDN', 'Switching to UDP'], answer: 1, why: 'Precompute or cache repeated expensive reads instead of recomputing them.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'common-mistakes',
      title: 'Common mistakes and how to avoid them',
      summary: 'The patterns that sink design answers and real designs alike, each shown failing on the diagram.',
      minutes: 10,
      level: 'Intermediate',
      objectives: ['Recognise the most common design-discussion mistakes', 'Avoid single points of failure and hidden synchronous dependencies', 'Balance over- and under-engineering', 'Communicate trade-offs clearly'],
      tags: ['pitfalls', 'interview', 'anti-patterns'],
      nodes: {
        client: { label: 'Client', icon: 'browser', x: 90, y: 280 },
        lb: { label: 'Load balancer', icon: 'lb', x: 290, y: 280 },
        api: { label: 'API', icon: 'server', x: 500, y: 280 },
        db: { label: 'Database', icon: 'db', x: 760, y: 280 },
        ext: { label: 'Email provider', icon: 'mail', x: 760, y: 450, sub: 'third party' },
        svc1: { label: 'User svc', icon: 'service', x: 500, y: 100 },
        svc2: { label: 'Order svc', icon: 'service', x: 760, y: 100 },
        queue: { label: 'Queue', icon: 'queue', x: 500, y: 450 }
      },
      steps: [
        {
          title: 'Mistake 1: designing before asking',
          short: 'No questions',
          tag: 'Pitfall',
          text: ['The most common failure: hearing “design a chat app” and immediately drawing Kafka. Without knowing whether it is 1,000 or 1 billion users, group chats or 1:1, history forever or ephemeral, you are guessing.', 'Fix: spend the first minutes on requirements and say your assumptions out loud.'],
          show: ['client', 'api'],
          edges: [['client', 'api']],
          status: { api: 'stale' }
        },
        {
          title: 'Mistake 2: no numbers',
          short: 'No numbers',
          tag: 'Pitfall',
          text: ['Saying “we’ll need to shard” without a QPS or storage estimate is unconvincing, and often wrong: many systems never outgrow one well-indexed database.', 'Fix: do the five-minute estimate and let it decide. “50 writes/s and 200 GB: a single Postgres primary with a replica is plenty.”'],
          status: {},
          metrics: { 'Write QPS': '50', Storage: '200 GB', Verdict: { value: 'no sharding needed', tone: 'ok' } }
        },
        {
          title: 'Mistake 3: hidden single points of failure',
          short: 'SPOF',
          tag: 'Failure',
          text: ['Common hidden SPOFs: one database without a standby, one load balancer, one region, a single “coordinator” service, a shared config file, a DNS provider, a cron job on one box.', 'Fix: walk the diagram and ask of each component “what if it dies?”.'],
          show: ['client', 'lb', 'api', 'db'],
          edges: [['client', 'lb'], ['lb', 'api'], ['api', 'db']],
          status: { db: 'down' },
          metrics: { Availability: { value: 'DOWN', tone: 'bad' } },
          flows: [['client', 'lb', 'GET'], ['lb', 'api', ''], ['api', 'db', 'query'], ['db', 'api', 'connection refused', 'err'], ['api', 'client', '500', 'err']]
        },
        {
          title: 'Mistake 4: slow third parties on the hot path',
          short: 'Sync deps',
          tag: 'Failure',
          text: ['Calling an email or SMS provider synchronously inside the sign-up request means their outage or 3-second latency becomes yours.', 'Fix: put non-essential side effects on a <b>queue</b>, set timeouts on every remote call, and degrade gracefully.'],
          add: ['ext'],
          addEdges: [['api', 'ext', 'sync call']],
          status: { ext: 'slow' },
          metrics: { 'Sign-up p99': { value: '3.4 s', tone: 'bad' } },
          flows: [['client', 'lb', 'POST /signup'], ['lb', 'api', ''], ['api', 'ext', 'send email'], ['ext', 'api', '3 s later…', 'err'], ['api', 'client', 'slow', 'err']]
        },
        {
          title: 'The fix: decouple it',
          short: 'Decouple',
          tag: 'Design',
          text: ['With a queue between the API and the provider, sign-up returns in milliseconds. Workers deliver the email with retries; if the provider is down for an hour, messages wait instead of failing user requests.'],
          add: ['queue'],
          removeEdges: [['api', 'ext']],
          addEdges: [['api', 'queue'], ['queue', 'ext', 'worker']],
          status: { db: 'ok', ext: 'slow' },
          metrics: { 'Sign-up p99': { value: '90 ms', tone: 'ok' } },
          flows: [['client', 'lb', 'POST /signup'], ['lb', 'api', ''], ['api', 'queue', 'SendWelcome', 'event'], ['api', 'client', '201', 'res'], ['queue', 'ext', 'retry until ok', 'event']]
        },
        {
          title: 'Mistake 5: over-engineering',
          short: 'Overbuilt',
          tag: 'Pitfall',
          text: ['The opposite failure: twelve microservices, Kafka, Kubernetes and a multi-region active-active database for an internal tool with 200 users. Every component adds latency, failure modes and operational cost.', 'Fix: match complexity to requirements. Mention how the design <em>would</em> evolve at 100× scale, without building it now.'],
          show: ['client', 'lb', 'api', 'db', 'svc1', 'svc2', 'queue'],
          edges: [['client', 'lb'], ['lb', 'api'], ['api', 'svc1'], ['svc1', 'svc2'], ['svc2', 'db'], ['api', 'queue'], ['queue', 'db']],
          status: { svc1: 'busy', svc2: 'busy' },
          metrics: { Users: '200', Services: { value: '12', tone: 'bad' }, 'On-call pages/week': { value: '9', tone: 'bad' } }
        },
        {
          title: 'Mistake 6: no trade-offs, only features',
          short: 'Trade-offs',
          tag: 'Pitfall',
          text: ['Listing components without saying what they cost reads as memorisation. Every choice has a downside, and naming it shows understanding:', '<ul><li>Cache → staleness, invalidation</li><li>Replicas → replication lag</li><li>Sharding → cross-shard queries, rebalancing</li><li>Queue → eventual consistency, duplicates</li><li>Microservices → network failures, distributed data</li></ul>'],
          show: ['client', 'lb', 'api', 'db', 'queue'],
          edges: [['client', 'lb'], ['lb', 'api'], ['api', 'db'], ['api', 'queue']],
          status: {},
          metrics: null
        },
        {
          title: 'Mistake 7: going silent',
          short: 'Silence',
          tag: 'Pitfall',
          text: ['A design discussion is collaborative. Long silences hide your reasoning, and interviewers often drop hints you will miss.', 'Fix: think out loud, check in (“Should I go deeper on the feed, or on storage?”), and treat pushback as information, not attack.'],
          note: 'Clarify, estimate, keep it simple, find the failures, name the trade-offs, and talk through all of it.'
        }
      ],
      quiz: [
        { q: 'Which is a hidden single point of failure?', options: ['Three API servers behind a load balancer', 'A nightly billing cron job that runs on one specific machine', 'A database with a synchronous standby', 'A CDN with many edges'], answer: 1, why: 'If that machine is down, billing silently stops.' },
        { q: 'Why move a third-party email call onto a queue?', options: ['Emails become cheaper', 'The provider’s slowness or outage no longer affects the user request', 'Queues encrypt emails', 'It guarantees exactly-once delivery'], answer: 1, why: 'Decoupling takes the dependency off the hot path and adds retries.' },
        { q: 'An internal tool has 200 users. What is the best design stance?', options: ['Multi-region active-active from day one', 'A simple, well-backed-up monolith, with notes on how it would scale', 'A microservice per table', 'Shard the database by user ID'], answer: 1, why: 'Complexity should be justified by requirements; mention the evolution path instead of building it.' }
      ]
    }
  ]
});
