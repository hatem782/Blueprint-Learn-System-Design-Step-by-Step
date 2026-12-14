SD.module({
  id: 'case-studies-1',
  order: 12,
  title: 'Case Studies I: Classic Designs',
  icon: 'layers',
  color: '#1d4ed8',
  summary: 'Six interview classics designed end to end: URL shortener, news feed, chat, notifications, typeahead and a web crawler. Each goes from requirements and numbers to a final architecture.',
  glossary: [
    { term: 'Base62 encoding', def: 'Writing a number with the 62 characters [0-9a-zA-Z]. Seven characters give 62⁷ ≈ 3.5 trillion distinct codes.' },
    { term: 'Snowflake ID', def: 'Twitter’s 64-bit ID scheme: 41 bits of millisecond timestamp, 10 bits of machine id, 12 bits of sequence. Unique and roughly time-ordered without coordination.' },
    { term: 'Ticket server', def: 'A service that hands out unique numbers or whole ranges of numbers (e.g. 1,000 at a time) to app servers, which then mint IDs locally.' },
    { term: '301 vs 302', def: 'HTTP redirects. 301 (permanent) lets browsers and proxies cache the redirect; 302 (temporary) sends every click back to the server, which keeps analytics accurate.' },
    { term: 'Fan-out on write', def: 'Push model: when a user posts, the post id is inserted into every follower’s precomputed feed. Fast reads, expensive writes.' },
    { term: 'Fan-out on read', def: 'Pull model: a feed is assembled at read time by merging recent posts from everyone the user follows. Cheap writes, expensive reads.' },
    { term: 'Cursor pagination', def: 'Paging with an opaque pointer to the last item seen (e.g. a post id) instead of an offset, so inserts at the top do not shift or duplicate pages.' },
    { term: 'WebSocket', def: 'A persistent, full-duplex TCP connection upgraded from HTTP, letting the server push messages to the client instantly.' },
    { term: 'Presence', def: 'Online/offline/last-seen state of a user, usually kept in an in-memory store with heartbeats and TTLs.' },
    { term: 'Dead-letter queue (DLQ)', def: 'A queue where messages go after exhausting their retries, so they can be inspected and replayed instead of blocking the pipeline or being lost.' },
    { term: 'Idempotency key', def: 'A unique key sent with a request so that repeating it has no extra effect; the server remembers keys it has already processed.' },
    { term: 'Trie', def: 'A prefix tree: each node is a character, each path from the root is a prefix. Ideal for “all strings starting with …”.' },
    { term: 'Debouncing', def: 'Waiting until the user pauses (e.g. 100–150 ms) before sending a request, so fast typing does not fire a request per keystroke.' },
    { term: 'URL frontier', def: 'The crawler’s to-do list: a set of queues that decides which URL to fetch next, balancing priority against politeness to each host.' },
    { term: 'Bloom filter', def: 'A compact probabilistic set: answers “definitely not seen” or “probably seen”. No false negatives, tunable false-positive rate (≈10 bits per item for 1%).' },
    { term: 'SimHash', def: 'A locality-sensitive fingerprint: similar documents get fingerprints that differ in few bits, so near-duplicates can be found by Hamming distance.' }
  ],
  lessons: [
    /* ------------------------------------------------------------------ */
    {
      id: 'design-url-shortener',
      title: 'Design a URL shortener',
      summary: 'Build TinyURL/bit.ly: short code generation, blazing-fast redirects, analytics and expiry.',
      minutes: 18,
      level: 'Intermediate',
      objectives: ['Estimate QPS and storage for a read-heavy service', 'Compare hash, counter and range-based ID generation', 'Choose between 301 and 302 redirects', 'Move analytics off the redirect path with a queue'],
      tags: ['case study', 'url shortener', 'tinyurl', 'bitly', 'base62', 'id generation'],
      nodes: {
        client: { label: 'Client', icon: 'browser', x: 90, y: 280 },
        api: { label: 'API servers', icon: 'server', x: 330, y: 280, sub: 'stateless' },
        db: { label: 'URL store', icon: 'db', x: 820, y: 280, sub: 'DynamoDB / Cassandra' },
        cache: { label: 'Redirect cache', icon: 'cache', x: 580, y: 130, sub: 'Redis' },
        idgen: { label: 'ID ranges', icon: 'key', x: 580, y: 430, sub: 'ZooKeeper / ticket' },
        queue: { label: 'Click events', icon: 'stream', x: 580, y: 280, sub: 'Kafka' },
        analytics: { label: 'Analytics', icon: 'chart', x: 820, y: 450, sub: 'ClickHouse' },
        lb: { label: 'Load balancer', icon: 'lb', x: 330, y: 110 }
      },
      steps: [
        {
          title: 'Requirements',
          short: 'Requirements',
          tag: 'Design',
          text: ['<b>Functional</b>: given a long URL, return a short one (<code>sho.rt/aZ3kQ9x</code>); visiting the short URL redirects to the original; optional custom alias; optional expiry; click analytics for the owner.', '<b>Non-functional</b>: redirects must be <b>very fast</b> (p99 &lt; 20 ms server-side) and <b>highly available</b> (a dead link breaks someone else’s web page); codes must be unique and not easily guessable; links live for years.', 'The defining property: it is <b>extremely read-heavy</b>. A link is created once and clicked hundreds of times.'],
          show: ['client', 'api'],
          edges: [['client', 'api', 'HTTPS']],
          metrics: { 'Read:write': '100 : 1', 'Redirect p99': '< 20 ms', Availability: '99.99%' },
          flows: [['client', 'api', 'shorten(url)'], ['api', 'client', 'sho.rt/aZ3kQ9x', 'res']]
        },
        {
          title: 'Capacity estimates',
          short: 'Estimates',
          tag: 'Math',
          text: ['Assume <b>100 M new links/day</b> and a 100:1 read ratio.', '<ul><li>Writes: 100 M ÷ 86,400 ≈ <b>1,200/s</b> (peak ×3 ≈ 3,500/s)</li><li>Reads: ≈ <b>120,000/s</b> average, ~350 k/s peak</li><li>Storage: ~500 bytes/row × 100 M × 365 × 10 years ≈ <b>180 TB</b></li><li>Code space: 365 B links over 10 years; 62⁷ ≈ 3.5 T, so <b>7 base62 chars</b> is plenty</li></ul>', 'Cache sizing: traffic is Zipfian, so caching the hottest 20% of a day’s reads (~2 B × 0.2 × 500 B) ≈ <b>200 GB</b> of Redis catches most clicks.'],
          code: 'writes = 1e8 / 86400       ≈ 1,160 /s\nreads  = 1,160 × 100        ≈ 116,000 /s\nstore  = 500 B × 1e8 × 3650 ≈ 180 TB\n62^7                        ≈ 3.5e12 codes',
          metrics: { 'Writes/s': '1.2 k', 'Reads/s': '120 k', 'Storage 10y': '180 TB', 'Code length': '7 chars' }
        },
        {
          title: 'API design',
          short: 'API',
          tag: 'Design',
          text: ['Two endpoints carry the product. Creation is a normal authenticated JSON API; the redirect is a bare <code>GET</code> on the short path so it works in any browser, chat app or QR scanner.', 'Rate-limit <code>POST</code> per API key: shorteners are magnets for spam and phishing, so creation usually also runs URLs through a malware/blocklist check.'],
          code: 'POST /api/v1/links\n  { "url": "https://example.com/very/long?x=1",\n    "alias": "spring-sale",      // optional\n    "expiresAt": "2027-06-01" }  // optional\n→ 201 { "short": "https://sho.rt/spring-sale" }\n\nGET /{code}\n→ 302 Location: https://example.com/very/long?x=1\n\nGET /api/v1/links/{code}/stats → clicks by day, country, referrer',
          flows: [['client', 'api', 'POST /links'], ['api', 'client', '201 short url', 'res'], ['client', 'api', 'GET /aZ3kQ9x'], ['api', 'client', '302 Location', 'res']]
        },
        {
          title: 'Data model',
          short: 'Data model',
          tag: 'Design',
          text: ['The access pattern is a pure <b>key lookup</b>: code → long URL. No joins, no range scans on the hot path. That makes a key-value or wide-column store (DynamoDB, Cassandra) a natural fit: it scales horizontally by partitioning on <code>code</code>.', 'Postgres also works for years at 1,200 writes/s, but 180 TB eventually forces sharding, which a KV store gives you for free.'],
          code: 'links\n  code        TEXT  PRIMARY KEY   -- "aZ3kQ9x"\n  long_url    TEXT\n  owner_id    BIGINT\n  created_at  TIMESTAMP\n  expires_at  TIMESTAMP NULL    -- TTL\n\nGSI: owner_id → [code]   (for “my links” page)',
          add: ['db'],
          edges: [['client', 'api', 'HTTPS'], ['api', 'db', 'get/put by code']],
          flows: [['api', 'db', 'PUT aZ3kQ9x', 'write'], ['api', 'db', 'GET aZ3kQ9x', 'read'], ['db', 'api', 'long_url', 'data']]
        },
        {
          title: 'Simple high-level design',
          short: 'High level',
          tag: 'Design',
          text: ['A load balancer spreads traffic over stateless API servers. On create they generate a code and write the row; on redirect they look up the code and return a redirect.', 'This works today. The open questions are the interesting ones: <b>how do we generate unique codes</b> across many servers, and <b>how do we serve 350 k reads/s</b> with low latency?'],
          add: ['lb'],
          edges: [['client', 'lb', 'HTTPS'], ['lb', 'api'], ['api', 'db', 'get/put by code']],
          flows: [['client', 'lb', 'GET /aZ3kQ9x'], ['lb', 'api', 'route'], ['api', 'db', 'GET', 'read'], ['db', 'api', 'long_url', 'data'], ['api', 'client', '302', 'res']]
        },
        {
          title: 'ID generation option 1: hash and truncate',
          short: 'Hash IDs',
          tag: 'Trade-off',
          text: ['Take <code>MD5(long_url)</code> or SHA-256, base62-encode, keep the first 7 characters. Same URL gives the same code (free dedup), and no coordination is needed.', 'The catch is <b>collisions</b>. With 7 chars (3.5 T space) and hundreds of billions of links, the birthday paradox makes collisions certain. You must check-then-insert (a conditional put: <code>attribute_not_exists(code)</code>) and on conflict re-hash with a salt. Each retry is an extra DB round-trip, and every create needs a read.'],
          code: 'code = base62(md5(url))[0:7]\nput_if_absent(code, url) || retry with md5(url + salt)',
          highlight: ['api', 'db'],
          status: { db: 'busy' },
          metrics: { 'DB ops/create': { value: '2+ (check + put)', tone: 'warn' }, Collisions: { value: 'grow over time', tone: 'warn' } },
          flows: [['api', 'db', 'put_if_absent', 'write'], ['db', 'api', 'CONFLICT', 'err'], ['api', 'db', 'retry + salt', 'write'], ['db', 'api', 'OK', 'res']]
        },
        {
          title: 'Option 2: counter + base62, handed out in ranges',
          short: 'Ranges',
          tag: 'Deep dive',
          text: ['Give every link a unique integer and base62-encode it: 125,000,000,000 → <code>2B7Qy4K</code>. No collisions ever, one write per create.', 'A single global counter (one Redis <code>INCR</code>) would be a bottleneck and a SPOF. Instead a <b>ticket server</b> (or ZooKeeper) hands each API server a <b>range</b> of 1,000,000 ids. The server mints codes from memory and only calls back when the range runs out. A crashed server wastes the rest of its range, which is fine: the space is huge.', '<b>Snowflake</b>-style ids (timestamp + machine + sequence) are an alternative with zero central calls, at the cost of longer codes (64-bit ≈ 11 base62 chars).'],
          note: 'Sequential codes are guessable. If that matters, run the counter through a bijective shuffle (e.g. a Feistel cipher) before encoding.',
          add: ['idgen'],
          addEdges: [['api', 'idgen', 'lease range', 'dashed']],
          status: {},
          sub: { api: 'range 41M–42M' },
          metrics: { 'DB ops/create': { value: '1', tone: 'ok' }, Collisions: { value: 'none', tone: 'ok' }, 'Range calls': '1 per 1 M links' },
          flows: [['api', 'idgen', 'need range'], ['idgen', 'api', '41M–42M', 'res'], ['api', 'db', 'PUT 2B7Qy4K', 'write']]
        },
        {
          title: '301 or 302?',
          short: '301 vs 302',
          tag: 'Trade-off',
          text: ['<b>301 Moved Permanently</b>: browsers cache the redirect, so repeat clicks never reach you. Lower load and latency, but you lose analytics and cannot change or expire the link for those users.', '<b>302 Found</b> (or 307): every click hits your servers. More load, but accurate click counts, the ability to disable abusive links instantly, and honouring expiry.', 'bit.ly uses 301 with short cache headers; most products that sell analytics use 302. Pick based on whether analytics is part of the product.'],
          sub: { api: null },
          flows: [['client', 'lb', 'GET /aZ3kQ9x'], ['lb', 'api', 'route'], ['api', 'client', '302 no-store', 'res']],
          metrics: { '301': 'cached, cheap, blind', '302': { value: 'counted, controllable', tone: 'accent' } }
        },
        {
          title: 'Read path: cache the hot links',
          short: 'Cache',
          tag: 'Deep dive',
          text: ['350 k reads/s straight to the database is expensive and adds 5–10 ms. Put a <b>Redis cluster</b> in front with cache-aside: check Redis, on miss read the DB and populate with a TTL. A viral link gets millions of clicks; its row is read from RAM every time.', 'With ~200 GB of hot keys the hit ratio is typically 90%+. Links are immutable, so there is no invalidation problem except deletion/expiry, which simply <code>DEL</code>s the key. A CDN or edge worker can even serve the hottest redirects.'],
          add: ['cache'],
          addEdges: [['api', 'cache', 'GET code', 'dashed']],
          highlight: ['cache'],
          metrics: { 'Hit ratio': { value: '92%', tone: 'ok' }, 'DB reads/s': { value: '28 k (from 350 k)', tone: 'ok' }, 'Redirect p99': { value: '6 ms', tone: 'ok' } },
          flows: [['client', 'lb', 'GET /aZ3kQ9x'], ['lb', 'api', 'route'], ['api', 'cache', 'GET aZ3kQ9x'], ['cache', 'api', 'HIT', 'res'], ['api', 'client', '302', 'res']]
        },
        {
          title: 'Analytics without slowing redirects',
          short: 'Analytics',
          tag: 'Design',
          text: ['Writing a row per click synchronously would double the work on the hottest path and couple redirect latency to the analytics DB. Instead the API server fires a small event (code, time, country, referrer, user agent) into <b>Kafka</b> asynchronously and returns the redirect immediately.', 'Consumers aggregate into a columnar store such as <b>ClickHouse</b> or Druid, rolling up per code per minute. If analytics falls behind or goes down, redirects are unaffected; Kafka buffers days of events.'],
          add: ['queue', 'analytics'],
          addEdges: [['api', 'queue', 'click event', 'flow'], ['queue', 'analytics', 'consume']],
          removeEdges: [['api', 'db']],
          metrics: { 'Events/s': '120 k', 'Redirect overhead': { value: '~0.2 ms', tone: 'ok' }, 'Analytics lag': '≈ 5 s' },
          flows: [['client', 'lb', 'GET /aZ3kQ9x'], ['lb', 'api', 'route'], [['api', 'client', '302', 'res'], ['api', 'queue', 'click', 'event']], ['queue', 'analytics', 'batch', 'data']]
        },
        {
          title: 'Custom aliases and expiry',
          short: 'Alias/expiry',
          tag: 'Design',
          text: ['<b>Custom aliases</b> (<code>sho.rt/spring-sale</code>) live in the same table. Creation is a conditional insert: if the alias exists, return 409. Reserve words like <code>api</code>, <code>login</code>, and keep aliases out of the counter’s character pattern (e.g. allow hyphens) so they never clash with generated codes.', '<b>Expiry</b>: store <code>expires_at</code> and let DynamoDB/Cassandra TTL delete rows automatically; set the Redis TTL to min(default, expires_at). On read, an expired link returns <b>410 Gone</b>. Don’t recycle expired codes: old printed QR codes would silently point somewhere new.'],
          highlight: ['db', 'cache'],
          flows: [['client', 'lb', 'POST alias'], ['lb', 'api', 'route'], ['api', 'db', 'put_if_absent', 'write'], ['db', 'api', 'exists → 409', 'err']]
        },
        {
          title: 'Failure handling',
          short: 'Failures',
          tag: 'Failure',
          text: ['<ul><li><b>Redis node dies</b>: misses fall through to the DB, which must be sized to survive a cold cache for minutes (replicas, request coalescing).</li><li><b>Ticket server down</b>: servers still hold ranges lasting hours; run it as a 3-node ZooKeeper/etcd ensemble.</li><li><b>Kafka down</b>: buffer events locally, or drop them. Never fail a redirect because analytics is unhappy.</li><li><b>Region loss</b>: the table is replicated cross-region (DynamoDB global tables); redirects are reads, so serving from any region is safe.</li></ul>'],
          status: { cache: 'down' },
          metrics: { 'Hit ratio': { value: '0% (cold)', tone: 'bad' }, 'DB reads/s': { value: '350 k', tone: 'warn' }, Redirects: { value: 'still served', tone: 'ok' } },
          addEdges: [['api', 'db', 'fallback', 'warn']],
          flows: [['api', 'cache', 'GET', 'req'], ['cache', 'api', 'timeout', 'err'], ['api', 'db', 'GET', 'read'], ['db', 'api', 'long_url', 'data'], ['api', 'client', '302', 'res']]
        },
        {
          title: 'Final architecture',
          short: 'Recap',
          tag: 'Design',
          text: ['Load balancer → stateless API servers that mint codes from leased ID ranges → Redis for hot redirects → a partitioned KV store as source of truth → Kafka → ClickHouse for analytics.', 'Every choice traces back to the numbers: 100:1 reads justified the cache, 3.5 T code space justified 7 characters, and the latency target justified pushing analytics off the request path.'],
          note: 'A shortener is a giant, immutable hash map with a very hot read path. Design for the read, keep the write unique, and push everything else async.',
          status: {},
          removeEdges: [['api', 'db']],
          addEdges: [['api', 'db', 'miss / create']],
          metrics: { 'Reads/s': '350 k peak', 'Redirect p99': { value: '6 ms', tone: 'ok' }, Storage: '180 TB', Availability: { value: '99.99%', tone: 'ok' } },
          flows: [['client', 'lb', 'GET /code'], ['lb', 'api', 'route'], ['api', 'cache', 'GET'], ['cache', 'api', 'HIT', 'res'], [['api', 'client', '302', 'res'], ['api', 'queue', 'click', 'event']]]
        }
      ],
      quiz: [
        { q: 'Why does a counter + base62 scheme usually beat hash-and-truncate for code generation?', options: ['Hashes are slow to compute', 'Counters never collide, so a create is a single write with no check-and-retry', 'Base62 cannot encode hashes', 'Counters produce shorter codes for the same URL every time'], answer: 1, why: 'Truncated hashes collide more as the table fills, forcing a read-before-write and retries. Unique counters avoid that entirely.' },
        { q: 'Why do API servers lease <em>ranges</em> of ids from a ticket server instead of calling it per link?', options: ['To make codes guessable', 'To remove the central service from the hot path and survive its brief outages', 'Because ZooKeeper cannot store integers', 'To guarantee codes are strictly increasing globally'], answer: 1, why: 'One call per million ids means the ticket server is neither a bottleneck nor a SPOF on each create. Wasted ids on crashes are acceptable.' },
        { q: 'The product sells per-click analytics. Which redirect is appropriate?', options: ['301, because it is faster', '302, because every click reaches the server and can be counted', '200 with a meta refresh', '404 then retry'], answer: 1, why: '301s get cached by browsers, so repeat clicks bypass you and are never counted.' },
        { q: 'Why publish click events to Kafka instead of writing them to the analytics DB inside the redirect?', options: ['Kafka is a better database', 'It keeps redirect latency and availability independent of the analytics pipeline', 'ClickHouse cannot accept writes', 'To make analytics strongly consistent'], answer: 1, why: 'Async decoupling means a slow or down analytics store never delays or fails a redirect.' },
        { q: 'Roughly how many 7-character base62 codes exist?', options: ['62 million', '3.5 billion', '3.5 trillion', '62⁷ ≈ 10¹⁸'], answer: 2, why: '62⁷ ≈ 3.52 × 10¹², comfortably above the ~365 billion links in our 10-year estimate.' }
      ]
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'design-news-feed',
      title: 'Design a news feed',
      summary: 'Build the Twitter/Instagram home timeline: fan-out strategies, the celebrity problem, feed caches and ranking.',
      minutes: 20,
      level: 'Advanced',
      objectives: ['Estimate feed read and fan-out write volume', 'Compare fan-out on write vs fan-out on read', 'Design the hybrid approach for celebrity accounts', 'Explain cursor pagination and why media goes through a CDN'],
      tags: ['case study', 'news feed', 'timeline', 'twitter', 'instagram', 'fan-out'],
      nodes: {
        client: { label: 'Client', icon: 'mobile', x: 90, y: 280 },
        api: { label: 'Feed API', icon: 'gateway', x: 300, y: 280 },
        post: { label: 'Post service', icon: 'service', x: 540, y: 110 },
        db: { label: 'Posts DB', icon: 'db', x: 800, y: 110, sub: 'Cassandra / MySQL' },
        fanout: { label: 'Fan-out workers', icon: 'worker', x: 540, y: 280, sub: 'Kafka consumers' },
        graph: { label: 'Social graph', icon: 'users', x: 540, y: 450, sub: 'follower lists' },
        cache: { label: 'Feed cache', icon: 'cache', x: 800, y: 280, sub: 'Redis lists' },
        rank: { label: 'Ranking', icon: 'filter', x: 800, y: 450, sub: 'ML scoring' },
        cdn: { label: 'CDN', icon: 'globe', x: 300, y: 110, sub: 'images / video' }
      },
      steps: [
        {
          title: 'Requirements',
          short: 'Requirements',
          tag: 'Design',
          text: ['<b>Functional</b>: users publish posts (text, images, video); users follow others; the <b>home feed</b> shows recent posts from followees, newest or ranked first, with infinite scroll.', '<b>Non-functional</b>: feed loads in <b>&lt; 200 ms p99</b>; a new post appears in followers’ feeds within ~5 s (eventual consistency is fine); highly available; reads vastly outnumber writes.', 'Out of scope: search, DMs, ads, notifications (covered elsewhere).'],
          show: ['client', 'api'],
          edges: [['client', 'api', 'HTTPS']],
          metrics: { 'Feed p99': '< 200 ms', 'Post visible': '< 5 s', Consistency: 'eventual' },
          flows: [['client', 'api', 'GET /feed'], ['api', 'client', '20 posts', 'res']]
        },
        {
          title: 'Capacity estimates',
          short: 'Estimates',
          tag: 'Math',
          text: ['Assume <b>500 M daily active users</b>, each opening the feed 10×/day and posting 0.2 posts/day; average 200 followers.', '<ul><li>Feed reads: 500 M × 10 ÷ 86,400 ≈ <b>58 k/s</b> (peak ~150 k/s)</li><li>Posts: 100 M/day ≈ <b>1,200/s</b></li><li>Fan-out deliveries: 1,200 × 200 ≈ <b>240 k feed inserts/s</b></li><li>Feed cache: 500 M users × 800 post ids × 8 B ≈ <b>3.2 TB</b> of Redis (ids only, not content)</li></ul>', 'The write amplification of fan-out is the number to watch: one post becomes hundreds of writes, and a celebrity post becomes <em>millions</em>.'],
          code: 'reads   = 5e8 × 10 / 86400   ≈ 58,000 /s\nposts   = 1e8 / 86400        ≈ 1,160 /s\nfan-out = 1,160 × 200        ≈ 232,000 inserts/s\ncache   = 5e8 × 800 × 8 B    ≈ 3.2 TB',
          metrics: { 'Feed reads/s': '58 k', 'Posts/s': '1.2 k', 'Feed inserts/s': { value: '240 k', tone: 'warn' }, 'Feed cache': '3.2 TB' }
        },
        {
          title: 'API design',
          short: 'API',
          tag: 'Design',
          text: ['Feeds are paged with an opaque <b>cursor</b>, not <code>?page=3</code>. With offsets, new posts arriving at the top shift everything down, so the user sees duplicates on the next page. A cursor encodes “older than post id X” and is stable.', 'Media is uploaded separately (directly to object storage via a pre-signed URL); the post only references media ids.'],
          code: 'POST /v1/posts        { text, mediaIds[] }   → 201 { postId }\nPOST /v1/follow/{uid}\nGET  /v1/feed?limit=20&cursor=eyJiZWZvcmUiOjE3OTk…\n→ { posts: [...], nextCursor: "eyJiZWZvcmUiOjE3OTg…" }',
          flows: [['client', 'api', 'GET /feed?cursor'], ['api', 'client', 'posts + next', 'res']]
        },
        {
          title: 'Data model',
          short: 'Data model',
          tag: 'Design',
          text: ['Three datasets with very different shapes:', '<ul><li><b>Posts</b>: append-heavy, looked up by id, partitioned by author. Post ids are Snowflake ids, so they sort by time.</li><li><b>Social graph</b>: follower/followee edges, queried as “who follows X?” (for fan-out) and “whom does X follow?” (for pull).</li><li><b>Feed</b>: per user, a capped list of post ids, newest first. A Redis list or sorted set.</li></ul>'],
          code: 'posts(post_id PK, author_id, text, media_ids, created_at)\nfollows(followee_id, follower_id)   -- PK (followee_id, follower_id)\nfollowing(follower_id, followee_id) -- reverse index\nfeed:{user_id} → ZSET  score=post_id  member=post_id  (cap 800)',
          add: ['post', 'db', 'graph'],
          edges: [['client', 'api', 'HTTPS'], ['api', 'post'], ['post', 'db'], ['api', 'graph', '', 'dashed']],
          flows: [['api', 'post', 'create post'], ['post', 'db', 'INSERT', 'write']]
        },
        {
          title: 'Naive design: fan-out on read',
          short: 'Pull',
          tag: 'Design',
          text: ['The simplest feed: at read time, look up whom the user follows, fetch each followee’s recent posts, merge by time, return the top 20.', 'Writes are trivially cheap (one insert). But a user following 500 accounts triggers 500 lookups per feed open, merged under a 200 ms budget, at 58 k feeds/s. That is <b>~29 M post lookups/s</b> and terrible tail latency.'],
          status: { db: 'hot', graph: 'busy' },
          metrics: { 'Lookups/feed': { value: '500', tone: 'bad' }, 'Feed p99': { value: '1.4 s', tone: 'bad' }, 'Write cost': { value: '1 insert', tone: 'ok' } },
          flows: [['client', 'api', 'GET /feed'], ['api', 'graph', 'following(u)', 'read'], ['graph', 'api', '500 ids', 'data'], ['api', 'post', 'recent × 500'], ['post', 'db', 'multi-get', 'read'], ['api', 'client', 'slow feed', 'err']]
        },
        {
          title: 'Fan-out on write: precompute every feed',
          short: 'Push',
          tag: 'Deep dive',
          text: ['Flip it: when a user posts, publish an event to Kafka. <b>Fan-out workers</b> read the author’s follower list and push the post id onto each follower’s feed list in Redis (<code>ZADD feed:{uid}</code>, then trim to 800).', 'Reading a feed becomes a single <code>ZREVRANGE</code> plus a batched multi-get of post bodies (themselves cached): <b>~10 ms</b>. We moved the work from read time (58 k/s) to write time (1.2 k/s), which is the right trade for a read-heavy system.'],
          add: ['fanout', 'cache'],
          edges: [['client', 'api', 'HTTPS'], ['api', 'post'], ['post', 'db'], ['post', 'fanout', 'post event', 'flow'], ['fanout', 'graph', 'followers'], ['fanout', 'cache', 'ZADD × N', 'thick'], ['api', 'cache', 'read feed']],
          status: {},
          metrics: { 'Feed p99': { value: '25 ms', tone: 'ok' }, 'Write cost': { value: '200 inserts', tone: 'warn' }, 'Post visible': '≈ 2 s' },
          flows: [['client', 'api', 'POST /posts'], ['api', 'post', 'create'], ['post', 'fanout', 'PostCreated', 'event'], ['fanout', 'graph', 'followers(a)', 'read'], ['fanout', 'cache', 'ZADD × 200', 'write'], ['client', 'api', 'GET /feed'], ['api', 'cache', 'ZREVRANGE', 'read'], ['cache', 'api', '20 ids', 'data'], ['api', 'client', 'feed', 'res']]
        },
        {
          title: 'The celebrity problem',
          short: 'Celebrities',
          tag: 'Failure',
          text: ['An account with <b>100 M followers</b> posts. Fan-out on write means 100 M Redis inserts for a single post. At 1 M inserts/s across the worker fleet that takes nearly 2 minutes, during which the queue backs up and ordinary users’ posts are delayed behind it.', 'Worse, most of those 100 M followers are inactive: we pay to update feeds nobody will open. Push works brilliantly for the long tail and falls over at the head of the follower distribution.'],
          status: { fanout: 'hot', cache: 'busy' },
          sub: { fanout: 'lag: 110 s' },
          metrics: { Followers: '100 M', 'Inserts for 1 post': { value: '100 M', tone: 'bad' }, 'Fan-out lag': { value: '~2 min', tone: 'bad' } },
          flows: [['post', 'fanout', 'celebrity post', 'event'], ['fanout', 'graph', '100 M ids', 'read'], [['fanout', 'cache', 'ZADD', 'write'], ['fanout', 'cache', 'ZADD', 'write'], ['fanout', 'cache', 'ZADD', 'write']], ['fanout', 'post', 'backlog', 'err']]
        },
        {
          title: 'Hybrid: push for most, pull for celebrities',
          short: 'Hybrid',
          tag: 'Trade-off',
          text: ['Twitter’s actual answer: <b>fan-out on write for normal accounts</b>, <b>fan-out on read for accounts above a threshold</b> (say 1 M followers). Celebrity posts are not pushed; they sit in a small per-author “recent posts” cache.', 'At read time the feed service takes the precomputed list and merges in recent posts from the handful of celebrities the user follows (typically &lt; 20 lookups, all cache hits). Also skip push for users inactive for 30+ days; build their feed on demand when they return.'],
          note: 'Neither pure push nor pure pull works at scale. Push the long tail, pull the head.',
          status: {},
          sub: { fanout: 'skip > 1 M followers' },
          addEdges: [['api', 'post', 'celebrity recent', 'dashed']],
          metrics: { 'Feed p99': { value: '40 ms', tone: 'ok' }, 'Fan-out lag': { value: '< 3 s', tone: 'ok' }, 'Pull lookups': '≈ 10 / feed' },
          flows: [['client', 'api', 'GET /feed'], [['api', 'cache', 'feed:u', 'read'], ['api', 'post', 'celeb recent', 'read']], [['cache', 'api', 'pushed ids', 'data'], ['post', 'api', 'celeb ids', 'data']], ['api', 'client', 'merged feed', 'res']]
        },
        {
          title: 'Ranking',
          short: 'Ranking',
          tag: 'Deep dive',
          text: ['Chronological feeds are simple; engagement-ranked feeds are what Instagram and Twitter actually serve. The feed service fetches a candidate set (say the top 500 ids from cache plus celebrity posts), then calls a <b>ranking service</b> that scores each candidate with features: author affinity, post age, likes velocity, media type, predicted click/like probability.', 'Keep it a two-stage funnel: cheap candidate generation, then expensive ML scoring on a few hundred items. Cache the ranked page for a minute so scrolling back is stable and cheap.'],
          add: ['rank'],
          addEdges: [['api', 'rank', 'score 500']],
          metrics: { Candidates: '500', 'Ranking p99': '30 ms', 'Feed p99': { value: '90 ms', tone: 'ok' } },
          flows: [['client', 'api', 'GET /feed'], ['api', 'cache', 'top 500', 'read'], ['api', 'rank', 'score(500)'], ['rank', 'api', 'ordered ids', 'data'], ['api', 'client', 'top 20', 'res']]
        },
        {
          title: 'Pagination and media',
          short: 'Cursor + CDN',
          tag: 'Design',
          text: ['<b>Cursors</b>: the response carries <code>nextCursor</code> encoding the last score/post id (plus a ranking snapshot id). The next call continues after it, so new posts at the top never cause duplicates. When the cached 800 ids run out, fall back to pulling older posts from the DB.', '<b>Media</b> never flows through the feed API. The JSON contains CDN URLs (with size variants: 150 px thumb, 1080 px full); the client fetches images and video segments from the nearest CDN edge. That keeps the feed response ~10 KB while the media bandwidth (often 100× more) is served from edge caches.'],
          add: ['cdn'],
          addEdges: [['client', 'cdn', 'images', 'dashed']],
          metrics: { 'Feed JSON': '≈ 10 KB', 'Media per feed': '≈ 2 MB', 'CDN hit ratio': { value: '97%', tone: 'ok' } },
          flows: [['client', 'api', 'GET /feed?cursor'], ['api', 'client', 'posts + URLs', 'res'], ['client', 'cdn', 'GET img.jpg'], ['cdn', 'client', 'image', 'data']]
        },
        {
          title: 'Failure handling',
          short: 'Failures',
          tag: 'Failure',
          text: ['<ul><li><b>Feed cache shard lost</b>: affected users get feeds rebuilt by pulling (slower, but correct); a background job re-warms them. Never treat Redis as the only copy of posts.</li><li><b>Fan-out backlog</b>: Kafka absorbs it; posts appear late but are not lost. Autoscale workers on consumer lag.</li><li><b>Ranking down</b>: fall back to reverse-chronological order. Degraded beats empty.</li><li><b>Deleted post</b>: don’t chase it through millions of feeds; filter deleted ids at read time when hydrating.</li></ul>'],
          status: { rank: 'down' },
          metrics: { Ranking: { value: 'down', tone: 'bad' }, Feed: { value: 'chronological fallback', tone: 'warn' } },
          flows: [['client', 'api', 'GET /feed'], ['api', 'rank', 'score'], ['rank', 'api', 'timeout', 'err'], ['api', 'cache', 'ZREVRANGE', 'read'], ['api', 'client', 'chrono feed', 'res']]
        },
        {
          title: 'Final architecture',
          short: 'Recap',
          tag: 'Design',
          text: ['Posts are written once and fanned out asynchronously via Kafka into per-user Redis feeds, except for celebrities, who are pulled at read time. The feed API merges, ranks with a two-stage funnel, pages with cursors, and points clients at the CDN for media.', 'Each choice answers a number: 58 k reads/s demanded precomputation; 100 M followers demanded the hybrid; 2 MB of media per feed demanded the CDN.'],
          note: 'News feed = a write-amplification problem. Decide where to pay: at write time for most users, at read time for the few with huge audiences.',
          status: {},
          sub: { fanout: null },
          metrics: { 'Feed reads/s': '150 k peak', 'Feed p99': { value: '90 ms', tone: 'ok' }, 'Post visible': { value: '< 5 s', tone: 'ok' } },
          flows: [['client', 'api', 'POST /posts'], ['post', 'fanout', 'event', 'event'], ['fanout', 'cache', 'ZADD', 'write'], ['client', 'api', 'GET /feed'], ['api', 'cache', 'ids', 'read'], ['api', 'rank', 'score'], ['api', 'client', 'feed', 'res']]
        }
      ],
      quiz: [
        { q: 'Why is fan-out on write a good default for a feed with 58 k reads/s and 1.2 k posts/s?', options: ['It uses less storage', 'It moves work from the frequent operation (read) to the rare one (write)', 'It makes posts strongly consistent', 'It removes the need for a social graph'], answer: 1, why: 'Precomputing feeds makes each read a single list fetch; the extra writes happen far less often and asynchronously.' },
        { q: 'A user with 80 M followers posts. In the hybrid design, what happens?', options: ['The post is pushed to all 80 M feeds', 'The post is stored once; followers merge it in at read time', 'The post is rejected until fan-out catches up', 'Only the first 1 M followers see it'], answer: 1, why: 'Above the threshold, push is skipped. Followers pull the celebrity’s recent posts and merge them into their precomputed feed.' },
        { q: 'Why page the feed with a cursor instead of an offset?', options: ['Offsets are not supported by Redis', 'New posts arriving at the top shift offsets and cause duplicates or gaps', 'Cursors are smaller', 'Offsets leak user ids'], answer: 1, why: 'A cursor anchors on the last item seen, so inserts at the head don’t change what “the next page” means.' },
        { q: 'The ranking service is down. Best behaviour?', options: ['Return a 503 error', 'Serve the feed in reverse-chronological order', 'Retry ranking until it succeeds', 'Show an empty feed'], answer: 1, why: 'Graceful degradation: a chronological feed is still useful; an error page is not.' },
        { q: 'What does the Redis feed cache store per user?', options: ['Full post bodies and images', 'A capped list of post ids', 'The user’s follower list', 'Rendered HTML'], answer: 1, why: 'Storing only ids (8 bytes each) keeps 500 M feeds at ~3 TB and avoids duplicating post content per follower.' }
      ]
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'design-chat-system',
      title: 'Design a chat system',
      summary: 'Build WhatsApp/Slack: persistent connections, routing between gateways, ordering, storage, offline delivery and multi-device sync.',
      minutes: 22,
      level: 'Advanced',
      objectives: ['Explain why chat uses WebSocket gateways and a session registry', 'Design message ids that give per-conversation ordering', 'Model message storage in a wide-column store', 'Handle offline users, push notifications, receipts and multiple devices'],
      tags: ['case study', 'chat', 'whatsapp', 'slack', 'websocket', 'messaging'],
      nodes: {
        alice: { label: 'Alice', icon: 'mobile', x: 90, y: 170 },
        bob: { label: 'Bob', icon: 'mobile', x: 90, y: 400 },
        gw1: { label: 'WS gateway A', icon: 'gateway', x: 310, y: 170 },
        gw2: { label: 'WS gateway B', icon: 'gateway', x: 310, y: 400 },
        chat: { label: 'Chat service', icon: 'message', x: 550, y: 280 },
        sessions: { label: 'Session registry', icon: 'cache', x: 550, y: 110, sub: 'Redis: user → gateway' },
        presence: { label: 'Presence', icon: 'eye', x: 550, y: 450, sub: 'heartbeats + TTL' },
        db: { label: 'Message store', icon: 'db', x: 800, y: 280, sub: 'Cassandra' },
        push: { label: 'Push service', icon: 'bell', x: 800, y: 450, sub: 'APNs / FCM' }
      },
      steps: [
        {
          title: 'Requirements',
          short: 'Requirements',
          tag: 'Design',
          text: ['<b>Functional</b>: 1:1 chat and group chat (up to ~500 members); online/last-seen presence; delivered and read receipts; message history; offline users get messages later plus a push notification; one account on several devices (phone, laptop) stays in sync.', '<b>Non-functional</b>: delivery latency <b>&lt; 200 ms</b> when both are online; <b>no message loss</b> once the sender sees the tick; messages in a conversation appear <b>in the same order</b> for everyone; high availability.'],
          show: ['alice', 'bob'],
          edges: [],
          metrics: { 'Delivery p99': '< 200 ms', Loss: 'zero after ack', Ordering: 'per conversation' },
          flows: [['alice', 'bob', 'hi Bob 👋']]
        },
        {
          title: 'Capacity estimates',
          short: 'Estimates',
          tag: 'Math',
          text: ['Assume <b>500 M DAU</b>, 40 messages sent per user per day, ~100 bytes each.', '<ul><li>Messages: 500 M × 40 = 20 B/day ≈ <b>230 k/s</b> average, ~700 k/s peak</li><li>Storage: 20 B × 200 B (with metadata) ≈ <b>4 TB/day</b>, ~1.5 PB/year</li><li>Concurrent connections: say 40% online at peak ≈ <b>200 M open sockets</b></li><li>At ~1 M connections per tuned gateway box (epoll, small buffers) that is <b>~200–400 gateway servers</b></li></ul>'],
          code: 'msgs    = 5e8 × 40 / 86400  ≈ 230,000 /s\nstorage = 2e10 × 200 B      ≈ 4 TB/day\nsockets = 5e8 × 0.4         = 200 M\ngateways ≈ 200 M / 1 M (×2 headroom) ≈ 400',
          metrics: { 'Msgs/s': '230 k', 'Open sockets': '200 M', Storage: '4 TB/day', Gateways: '≈ 400' }
        },
        {
          title: 'Why persistent connections',
          short: 'WebSockets',
          tag: 'Design',
          text: ['HTTP request/response cannot deliver a message <em>to</em> Bob: the server has to wait for Bob to ask. Polling every second from 500 M devices is 500 M wasted requests/s and still adds latency.', 'Instead each device holds a long-lived <b>WebSocket</b> (or MQTT, as WhatsApp historically did) to a <b>gateway</b>. Gateways are thin: they terminate TLS, authenticate, keep the socket and forward frames. Business logic lives behind them in the chat service, so gateways can be deployed and scaled independently.'],
          add: ['gw1', 'gw2', 'chat'],
          edges: [['alice', 'gw1', 'WebSocket', 'both'], ['bob', 'gw2', 'WebSocket', 'both'], ['gw1', 'chat'], ['gw2', 'chat']],
          flows: [['alice', 'gw1', 'send(msg)'], ['gw1', 'chat', 'msg'], ['chat', 'gw2', 'deliver'], ['gw2', 'bob', 'msg', 'res']]
        },
        {
          title: 'API and message protocol',
          short: 'Protocol',
          tag: 'Design',
          text: ['Over the socket, client and server exchange small framed events. The client generates a <code>clientMsgId</code> (UUID) so retries after a dropped connection are <b>idempotent</b>: the server dedups on it.', 'History and media use plain HTTPS: <code>GET /conversations/{id}/messages?before=…</code> and pre-signed uploads to object storage. Only lightweight real-time events go over the socket.'],
          code: '→ { "type":"send", "clientMsgId":"c7f1…", "convId":"c:42",\n    "body":"hi Bob", "sentAt":1765700000123 }\n← { "type":"ack", "clientMsgId":"c7f1…", "msgId":7398123456789 }\n← { "type":"msg", "convId":"c:42", "msgId":7398123456789,\n    "from":"alice", "body":"hi Bob" }\n→ { "type":"receipt", "convId":"c:42", "upTo":7398123456789,\n    "kind":"read" }',
          flows: [['alice', 'gw1', 'send c7f1'], ['gw1', 'chat', 'send'], ['chat', 'gw1', 'ack msgId', 'res'], ['gw1', 'alice', 'ack ✓', 'res']]
        },
        {
          title: 'Routing: which gateway holds Bob?',
          short: 'Routing',
          tag: 'Deep dive',
          text: ['Alice is on gateway A, Bob on gateway B. When a gateway accepts a socket it writes <code>bob → gw-B, device 2</code> into a <b>session registry</b> (Redis, with a TTL refreshed by heartbeats).', 'To deliver, the chat service looks Bob up and forwards the frame to gateway B over an internal RPC or a per-gateway pub/sub channel. If Bob has three devices, there are three entries and three deliveries.'],
          add: ['sessions'],
          addEdges: [['chat', 'sessions', 'lookup', 'dashed']],
          highlight: ['sessions', 'chat'],
          sub: { gw2: 'bob@device2' },
          flows: [['gw2', 'sessions', 'bob → gw-B', 'write'], ['alice', 'gw1', 'msg to Bob'], ['gw1', 'chat', 'msg'], ['chat', 'sessions', 'where is bob?', 'read'], ['sessions', 'chat', 'gw-B', 'data'], ['chat', 'gw2', 'deliver'], ['gw2', 'bob', 'msg', 'res']]
        },
        {
          title: 'Message ids and ordering',
          short: 'Ordering',
          tag: 'Deep dive',
          text: ['Client clocks lie and two senders can type at the same moment, so ordering must come from the server. We only need <b>order within a conversation</b>, not global order, which is far cheaper.', 'Options: a <b>Snowflake id</b> (time-ordered, unique, but two servers can be off by a few ms), or a <b>per-conversation sequence</b> assigned by the conversation’s owner: route each conversation to one partition (hash of convId), which increments a counter. Every member sees messages sorted by that sequence, and a gap (seq 41 then 43) tells a client it missed one and should fetch it.'],
          note: 'Order per conversation, not globally. Partition by conversation id so one owner assigns the sequence.',
          sub: { chat: 'conv c:42 → seq 1,042' },
          metrics: { 'Ordering scope': 'conversation', 'Gap detection': { value: 'yes (seq)', tone: 'ok' } },
          flows: [[['alice', 'gw1', 'msg A'], ['bob', 'gw2', 'msg B']], [['gw1', 'chat', 'A'], ['gw2', 'chat', 'B']], [['chat', 'gw1', 'seq 1041, 1042', 'res'], ['chat', 'gw2', 'seq 1041, 1042', 'res']]]
        },
        {
          title: 'Storage: wide-column, partitioned by conversation',
          short: 'Storage',
          tag: 'Design',
          text: ['The access pattern is “append to conversation” and “read the latest N messages of a conversation, then page back”. That is exactly a <b>wide-column</b> layout: partition key = conversation (plus a time bucket so huge groups don’t create giant partitions), clustering key = message id descending. Discord stores trillions of messages this way in Cassandra/ScyllaDB.', 'The message is persisted <b>before</b> the sender gets the ack, so “✓” means durable. Writes are quorum (RF=3) for durability at 700 k/s peak.'],
          code: 'CREATE TABLE messages (\n  conv_id   text,\n  bucket    int,        -- e.g. 10-day window\n  msg_id    bigint,\n  sender_id bigint,\n  body      blob,\n  PRIMARY KEY ((conv_id, bucket), msg_id)\n) WITH CLUSTERING ORDER BY (msg_id DESC);',
          add: ['db'],
          addEdges: [['chat', 'db', 'append']],
          sub: { chat: null },
          flows: [['alice', 'gw1', 'send'], ['gw1', 'chat', 'msg'], ['chat', 'db', 'INSERT (quorum)', 'write'], ['db', 'chat', 'ok', 'res'], [['chat', 'gw1', 'ack ✓', 'res'], ['chat', 'gw2', 'deliver']]]
        },
        {
          title: 'Group messaging',
          short: 'Groups',
          tag: 'Trade-off',
          text: ['For a group, the message is stored <b>once</b> in the conversation partition, then fanned out: the chat service looks up members, resolves each one’s gateways in the session registry (a batched <code>MGET</code>), and delivers.', 'For a 500-member group that is up to 500 deliveries per message, which is why WhatsApp caps group size and Slack treats huge channels differently (clients pull new messages when notified rather than receiving every frame). Store once, fan out the delivery: never store 500 copies.'],
          sub: { bob: 'member 2 of 250', alice: 'posts to #team' },
          metrics: { 'Group size': '250', 'Stored copies': { value: '1', tone: 'ok' }, Deliveries: { value: '250', tone: 'warn' } },
          flows: [['alice', 'gw1', 'msg #team'], ['gw1', 'chat', 'msg'], ['chat', 'db', 'store once', 'write'], ['chat', 'sessions', 'MGET members', 'read'], [['chat', 'gw1', 'deliver'], ['chat', 'gw2', 'deliver']], ['gw2', 'bob', 'msg', 'res']]
        },
        {
          title: 'Presence',
          short: 'Presence',
          tag: 'Design',
          text: ['Each client sends a heartbeat every ~30 s; the presence service sets <code>online:{uid}</code> with a 60 s TTL. No heartbeat, the key expires: offline, and <code>last_seen</code> is recorded.', 'Pushing every presence change to every contact is expensive (a status flip × hundreds of contacts × 500 M users). Real systems <b>subscribe lazily</b>: you only get presence updates for the conversation currently open, and debounce flapping (a phone switching from Wi-Fi to 4G should not show offline/online).'],
          add: ['presence'],
          addEdges: [['gw2', 'presence', 'heartbeat', 'dashed']],
          sub: { bob: null, alice: null, presence: 'bob: online (TTL 60s)' },
          flows: [['bob', 'gw2', 'heartbeat'], ['gw2', 'presence', 'SET online TTL', 'write'], ['alice', 'gw1', 'open chat Bob'], ['gw1', 'presence', 'bob?', 'read'], ['presence', 'gw1', 'online', 'data'], ['gw1', 'alice', 'Bob is online', 'res']]
        },
        {
          title: 'Offline delivery and push notifications',
          short: 'Offline',
          tag: 'Failure',
          text: ['Bob’s phone is in his pocket with the app killed: no socket, no registry entry. The message is already safe in the store. The chat service sees no session and hands off to the <b>push service</b>, which sends a notification via <b>APNs</b> (iOS) or <b>FCM</b> (Android).', 'When Bob opens the app it reconnects and syncs: “give me everything in my conversations after the last msgId I have.” Each device tracks its own cursor per conversation, so nothing is missed even if the push itself was dropped (APNs/FCM are best-effort).'],
          add: ['push'],
          status: { bob: 'down', gw2: 'stale' },
          sub: { gw2: 'no session for bob', presence: 'bob: offline' },
          addEdges: [['chat', 'push', 'notify'], ['push', 'bob', 'APNs/FCM', 'dashed']],
          metrics: { 'Bob online': { value: 'no', tone: 'warn' }, 'Message stored': { value: 'yes', tone: 'ok' }, Push: 'sent' },
          flows: [['alice', 'gw1', 'msg'], ['gw1', 'chat', 'msg'], ['chat', 'db', 'store', 'write'], ['chat', 'sessions', 'bob?', 'read'], ['sessions', 'chat', 'none', 'err'], ['chat', 'push', 'notify bob', 'event'], ['push', 'bob', 'New message', 'event']]
        },
        {
          title: 'Receipts and multi-device sync',
          short: 'Receipts',
          tag: 'Deep dive',
          text: ['Receipts are just more messages flowing backwards: when Bob’s device receives seq 1042 it sends <code>delivered upTo 1042</code>; when he views it, <code>read upTo 1042</code>. Using “up to” watermarks instead of per-message receipts cuts traffic dramatically in busy groups.', 'Multi-device: each device has its own registry entry and its own sync cursor. Bob’s laptop receives the same messages, and his read watermark is broadcast to his other devices so the unread badge clears everywhere. (End-to-end encrypted systems like WhatsApp encrypt separately per device key.)'],
          status: {},
          sub: { gw2: 'bob: phone + laptop', presence: null },
          flows: [['bob', 'gw2', 'sync since 1040'], ['gw2', 'chat', 'sync'], ['chat', 'db', 'msgs > 1040', 'read'], ['db', 'chat', '2 msgs', 'data'], ['chat', 'gw2', 'msgs', 'res'], ['bob', 'gw2', 'read upTo 1042'], ['gw2', 'chat', 'receipt'], ['chat', 'gw1', 'read ✓✓', 'event'], ['gw1', 'alice', 'blue ticks', 'res']]
        },
        {
          title: 'Gateway failure',
          short: 'Failures',
          tag: 'Failure',
          text: ['A gateway with 1 M sockets crashes. All its clients reconnect at once: use <b>exponential backoff with jitter</b> on the client so 1 M devices don’t stampede the remaining gateways in the same second. Registry entries for the dead gateway expire via TTL (or are purged by a health watcher).', 'Messages in flight are safe: the sender only showed ✓ after the store write, and the client retries unacked sends with the same <code>clientMsgId</code>, which the server dedups. Reconnected recipients sync from their cursor.'],
          status: { gw2: 'down' },
          sub: { gw2: null },
          metrics: { 'Sockets dropped': { value: '1 M', tone: 'bad' }, Reconnect: 'backoff + jitter', 'Messages lost': { value: '0', tone: 'ok' } },
          flows: [['chat', 'gw2', 'deliver'], ['gw2', 'chat', 'unreachable', 'err'], ['bob', 'gw1', 'reconnect (jitter)'], ['gw1', 'sessions', 'bob → gw-A', 'write']]
        },
        {
          title: 'Final architecture',
          short: 'Recap',
          tag: 'Design',
          text: ['Devices hold WebSockets to thin gateways; a Redis session registry maps users to gateways; the chat service assigns per-conversation sequence numbers, persists to Cassandra before acking, and fans out delivery. Offline users get APNs/FCM pushes and sync by cursor on reconnect. Presence is heartbeat + TTL, subscribed lazily.', 'The two guarantees users notice, <b>no loss</b> and <b>stable order</b>, come from “persist before ack” and “one sequencer per conversation”.'],
          note: 'Chat = connection management + per-conversation ordering + durable store + catch-up sync. Push notifications are a hint, the cursor sync is the truth.',
          status: {},
          metrics: { 'Msgs/s': '700 k peak', 'Delivery p99': { value: '120 ms', tone: 'ok' }, 'Open sockets': '200 M' },
          flows: [['alice', 'gw1', 'send'], ['gw1', 'chat', 'msg'], ['chat', 'db', 'persist', 'write'], ['chat', 'sessions', 'lookup', 'read'], ['chat', 'gw2', 'deliver'], ['gw2', 'bob', 'msg', 'res']]
        }
      ],
      quiz: [
        { q: 'How does the chat service know where to deliver a message to Bob?', options: ['It broadcasts to every gateway', 'It looks up Bob’s gateway(s) in a session registry written when he connected', 'Bob polls every second', 'DNS resolves bob.chat to his gateway'], answer: 1, why: 'Gateways register user → gateway on connect (with a TTL). Broadcasting to 400 gateways would multiply traffic 400×.' },
        { q: 'What gives a consistent message order inside a conversation?', options: ['Client timestamps', 'A sequence assigned by a single owner per conversation (partitioned by conversation id)', 'Global wall-clock time on the gateway', 'Cassandra’s write timestamps'], answer: 1, why: 'Clocks drift and clients lie. One sequencer per conversation gives a total order where it matters, cheaply.' },
        { q: 'Why is the message written to the store <em>before</em> the sender sees the ✓?', options: ['To reduce latency', 'So the tick means the message is durable and won’t be lost if a server crashes', 'Because WebSockets require it', 'To compute read receipts'], answer: 1, why: 'Ack after persist is what makes “no message loss” a real guarantee.' },
        { q: 'Bob was offline and the push notification was dropped by APNs. Does Bob miss the message?', options: ['Yes, it is lost', 'No: on reconnect his device syncs everything after its last msgId cursor', 'Only if he is in a group', 'Yes, unless Alice resends'], answer: 1, why: 'Push is best-effort and only a hint; cursor-based sync from the durable store is the source of truth.' },
        { q: 'Which table key design fits chat history best in Cassandra?', options: ['PRIMARY KEY (msg_id)', 'PRIMARY KEY ((conv_id, bucket), msg_id) clustered DESC', 'PRIMARY KEY (sender_id)', 'PRIMARY KEY (body)'], answer: 1, why: 'Partitioning by conversation keeps a chat’s messages together, sorted newest first, with buckets to bound partition size.' }
      ]
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'design-notification-system',
      title: 'Design a notification system',
      summary: 'Send push, SMS and email reliably at scale: preferences, templates, per-channel queues, retries, dedup and delivery tracking.',
      minutes: 18,
      level: 'Intermediate',
      objectives: ['Separate the notification service from per-channel delivery workers', 'Apply user preferences, templates and rate limits before sending', 'Make sends retry-safe with idempotency keys and a DLQ', 'Track delivery status end to end'],
      tags: ['case study', 'notifications', 'push', 'apns', 'fcm', 'sms', 'email', 'queues'],
      nodes: {
        svc: { label: 'Product services', icon: 'service', x: 115, y: 280, sub: 'orders, social, auth' },
        notif: { label: 'Notification svc', icon: 'bell', x: 350, y: 280 },
        prefs: { label: 'Preferences', icon: 'users', x: 350, y: 110, sub: 'opt-outs, devices' },
        tmpl: { label: 'Templates', icon: 'file', x: 350, y: 450, sub: 'i18n, per channel' },
        qpush: { label: 'Push queue', icon: 'queue', x: 600, y: 130, sub: 'workers × 40' },
        qsms: { label: 'SMS queue', icon: 'queue', x: 600, y: 280, sub: 'workers × 5' },
        qmail: { label: 'Email queue', icon: 'queue', x: 600, y: 430, sub: 'workers × 20' },
        apns: { label: 'APNs / FCM', icon: 'phone', x: 845, y: 130 },
        sms: { label: 'Twilio', icon: 'message', x: 845, y: 280, sub: 'SMS gateway' },
        email: { label: 'Amazon SES', icon: 'mail', x: 845, y: 430 },
        dlq: { label: 'Dead letters', icon: 'alert', x: 350, y: 450, sub: 'DLQ, replayable' },
        track: { label: 'Delivery events', icon: 'chart', x: 350, y: 110, sub: 'sent/delivered/opened' }
      },
      steps: [
        {
          title: 'Requirements',
          short: 'Requirements',
          tag: 'Design',
          text: ['<b>Functional</b>: any internal service can ask to notify a user (“your order shipped”, “Ana liked your photo”, “your login code is 482913”). Channels: <b>mobile push</b>, <b>SMS</b>, <b>email</b>. Respect user preferences and quiet hours; support templates in many languages; track sent/delivered/opened.', '<b>Non-functional</b>: OTP and security alerts within <b>seconds</b>; marketing can wait; <b>at-least-once</b> delivery but <b>no duplicate</b> notifications visible to users; survive provider outages; don’t spam (rate limits).'],
          show: ['svc', 'notif'],
          edges: [['svc', 'notif', 'notify()']],
          metrics: { 'OTP latency': '< 5 s', Delivery: 'at-least-once', Duplicates: 'none visible' },
          flows: [['svc', 'notif', 'order shipped'], ['notif', 'svc', '202 accepted', 'res']]
        },
        {
          title: 'Capacity estimates',
          short: 'Estimates',
          tag: 'Math',
          text: ['Assume per day: <b>1 B push</b>, <b>50 M SMS</b>, <b>300 M emails</b>.', '<ul><li>Push: 1 B ÷ 86,400 ≈ <b>11.5 k/s</b>; a marketing blast can spike to 500 k/s</li><li>SMS: ≈ 600/s, but at ~$0.0075 each that is <b>$375 k/day</b>, so SMS is used sparingly</li><li>Email: ≈ 3.5 k/s</li><li>Logs: 1.35 B events × ~4 status updates × 200 B ≈ <b>1 TB/day</b> of delivery tracking</li></ul>', 'Bursty load and wildly different channel costs and speeds are the two facts that shape the design.'],
          code: 'push  = 1e9  / 86400 ≈ 11,600 /s   (bursts 500k/s)\nsms   = 5e7  / 86400 ≈ 580 /s     ($0.0075 each)\nemail = 3e8  / 86400 ≈ 3,500 /s\nlogs  = 1.35e9 × 4 × 200 B ≈ 1 TB/day',
          metrics: { 'Push/s': '11.5 k', 'SMS/s': '600', 'Email/s': '3.5 k', 'SMS cost': { value: '$375 k/day', tone: 'warn' } }
        },
        {
          title: 'API design',
          short: 'API',
          tag: 'Design',
          text: ['Callers describe <em>what</em> happened, not <em>how</em> to deliver it. They pass a template id, a user, data for the template, a priority, and an <b>idempotency key</b> so a retried call never produces a second notification.', 'The call is asynchronous: return <code>202</code> with a notification id immediately; delivery happens behind queues.'],
          code: 'POST /v1/notifications\nIdempotency-Key: order-981-shipped\n{ "userId": 42,\n  "template": "order_shipped",\n  "data": { "orderId": 981, "eta": "Tue" },\n  "channels": ["push", "email"],   // optional override\n  "priority": "high" }              // high | normal | bulk\n→ 202 { "notificationId": "n_7f3a…" }\n\nGET /v1/notifications/{id} → per-channel status',
          flows: [['svc', 'notif', 'POST + Idem-Key'], ['notif', 'svc', '202 n_7f3a', 'res']]
        },
        {
          title: 'Data model',
          short: 'Data model',
          tag: 'Design',
          text: ['Four small datasets:', '<ul><li><b>Preferences</b>: per user, per category, per channel opt-in, quiet hours, time zone (Postgres; read-heavy, cache in Redis)</li><li><b>Devices</b>: push tokens per user, several per user, pruned when APNs says a token is invalid</li><li><b>Templates</b>: versioned, per locale and channel</li><li><b>Notification log</b>: one row per notification per channel with status history (Cassandra or DynamoDB, TTL 90 days)</li></ul>'],
          code: 'preferences(user_id, category, channel, enabled, quiet_start, quiet_end, tz)\ndevices(user_id, device_id, platform, push_token, last_seen)\ntemplates(name, version, locale, channel, subject, body)\nnotification_log(notification_id, channel, user_id, status, attempts,\n                 provider_msg_id, updated_at)',
          add: ['prefs', 'tmpl'],
          addEdges: [['notif', 'prefs', 'read'], ['notif', 'tmpl', 'render']],
          flows: [['notif', 'prefs', 'user 42 prefs', 'read'], ['prefs', 'notif', 'push ✓ email ✓ sms ✗', 'data'], ['notif', 'tmpl', 'order_shipped/fr', 'read']]
        },
        {
          title: 'High-level design: one queue per channel',
          short: 'High level',
          tag: 'Design',
          text: ['The notification service validates, checks preferences, renders the template and then enqueues one message <b>per channel</b> onto its own queue (Kafka topics or SQS queues). Channel workers consume and call the provider: APNs/FCM, Twilio, Amazon SES.', 'Why separate queues? Channels fail and slow down independently. If Twilio is throttling us, the SMS queue grows while push and email keep flowing. Each worker pool scales to its own throughput and provider rate limits.'],
          add: ['qpush', 'qsms', 'qmail', 'apns', 'sms', 'email'],
          addEdges: [['notif', 'qpush'], ['notif', 'qsms'], ['notif', 'qmail'], ['qpush', 'apns'], ['qsms', 'sms'], ['qmail', 'email']],
          flows: [['svc', 'notif', 'order shipped'], ['notif', 'prefs', 'prefs', 'read'], ['notif', 'tmpl', 'render', 'read'], [['notif', 'qpush', 'push msg', 'write'], ['notif', 'qmail', 'email msg', 'write']], [['qpush', 'apns', 'send'], ['qmail', 'email', 'send']]]
        },
        {
          title: 'Priorities and bursts',
          short: 'Priorities',
          tag: 'Trade-off',
          text: ['A marketing campaign enqueues 50 M pushes at 9:00. If OTP codes sit behind them, users can’t log in. So split each channel by <b>priority</b>: <code>push.high</code>, <code>push.normal</code>, <code>push.bulk</code>, with dedicated workers for high so they are never starved.', 'Bulk sends are also <b>paced</b> (e.g. 50 k/s) instead of fired at once, which protects providers, our own downstream services (the app servers that users hit when they tap the notification), and our sender reputation.'],
          highlight: ['qpush'],
          status: { qpush: 'busy' },
          sub: { qpush: 'high: 0 · bulk: 48 M' },
          metrics: { 'OTP wait': { value: '< 1 s', tone: 'ok' }, 'Bulk backlog': { value: '48 M', tone: 'warn' }, 'Bulk pace': '50 k/s' },
          flows: [['svc', 'notif', 'campaign 50 M', 'event'], ['notif', 'qpush', 'bulk × 50 M', 'write'], ['svc', 'notif', 'OTP 482913'], ['notif', 'qsms', 'high priority', 'write'], ['qsms', 'sms', 'send now']]
        },
        {
          title: 'Rate limiting and user fatigue',
          short: 'Rate limits',
          tag: 'Design',
          text: ['Two kinds of limits:', '<ul><li><b>Provider limits</b>: APNs, Twilio and SES throttle per account; workers use a token bucket per provider and back off on <code>429</code>.</li><li><b>User limits</b>: no more than, say, 3 marketing pushes/day per user and none during quiet hours (deferred until morning in their time zone). Collapse bursts: 40 likes in 5 minutes become one “Ana and 39 others liked your photo”.</li></ul>', 'Over-notifying is the fastest way to get the app’s notifications turned off forever at the OS level, so these limits protect the channel itself.'],
          status: {},
          sub: { qpush: null, notif: 'limit: 3 mkt/day/user' },
          metrics: { 'Per-user cap': '3 mkt/day', 'Quiet hours': '22:00–08:00 local', Collapsed: { value: '40 → 1', tone: 'ok' } },
          flows: [['svc', 'notif', 'like ×40', 'event'], ['notif', 'prefs', 'check cap', 'read'], ['notif', 'qpush', '1 digest', 'write']]
        },
        {
          title: 'Retries and the dead-letter queue',
          short: 'Retries/DLQ',
          tag: 'Failure',
          text: ['Providers fail: timeouts, 5xx, throttling. Workers retry with <b>exponential backoff and jitter</b> (1 s, 4 s, 16 s, … capped). Permanent errors are not retried: an invalid push token (APNs 410) deletes the device record; a hard email bounce suppresses that address.', 'After N attempts the message goes to a <b>dead-letter queue</b> rather than blocking the queue or vanishing. On-call can inspect and replay it once the provider recovers.'],
          remove: ['tmpl'],
          add: ['dlq'],
          removeEdges: [['notif', 'tmpl']],
          addEdges: [['qsms', 'dlq', 'after 5 tries', 'danger dashed']],
          status: { sms: 'down' },
          sub: { notif: null },
          metrics: { Twilio: { value: '503s', tone: 'bad' }, Retries: '1s, 4s, 16s, 64s, 256s', 'In DLQ': { value: '1,240', tone: 'warn' } },
          flows: [['qsms', 'sms', 'send'], ['sms', 'qsms', '503', 'err'], ['qsms', 'sms', 'retry 4 s'], ['sms', 'qsms', '503', 'err'], ['qsms', 'dlq', 'give up', 'err']]
        },
        {
          title: 'Dedup and idempotency',
          short: 'Dedup',
          tag: 'Deep dive',
          text: ['At-least-once queues + retries mean duplicates are <em>normal</em>: a worker sends, crashes before committing its offset, and another worker sends again. Users must not get “your code is 482913” twice.', 'Defences at two layers:', '<ul><li><b>Intake</b>: <code>SET idem:{key} NX EX 86400</code> in Redis; if it already exists, return the original notification id.</li><li><b>Send</b>: before calling the provider, the worker atomically marks <code>(notification_id, channel)</code> as <em>sending</em>; a second worker seeing that skips it. Some providers also accept an idempotency key (APNs <code>apns-collapse-id</code>, FCM collapse keys).</li></ul>'],
          note: 'Exactly-once delivery doesn’t exist across a network. Build at-least-once plus dedup, which looks exactly-once to the user.',
          status: {},
          sub: { notif: 'idem:order-981 → seen' },
          flows: [['svc', 'notif', 'POST (retry)'], ['notif', 'svc', '202 same id', 'res'], ['qpush', 'apns', 'send n_7f3a'], ['qpush', 'apns', 'dup? skipped', 'err']]
        },
        {
          title: 'Tracking delivery',
          short: 'Tracking',
          tag: 'Design',
          text: ['Every state change becomes an event: <code>accepted → queued → sent → delivered → opened/clicked</code> (or <code>failed/bounced</code>). Workers emit <em>sent</em>; providers call back via webhooks (SES/SNS bounces, Twilio status callbacks); the app reports <em>opened</em>.', 'Events stream into Kafka and land in the notification log (for “what happened to my message?” support queries) and an analytics store (for open rates per template, provider latency dashboards, alerts when delivery rate drops).'],
          remove: ['prefs'],
          add: ['track'],
          removeEdges: [['notif', 'prefs']],
          addEdges: [['apns', 'track', 'callbacks', 'dashed'], ['email', 'track', 'bounces', 'dashed']],
          sub: { notif: null },
          metrics: { Sent: '1.35 B/day', 'Push delivered': { value: '96%', tone: 'ok' }, 'Email open rate': '22%' },
          flows: [['qmail', 'email', 'send'], ['email', 'track', 'delivered', 'event'], ['apns', 'track', 'token invalid', 'event'], ['track', 'notif', 'status update', 'data']]
        },
        {
          title: 'Provider outage and failover',
          short: 'Failover',
          tag: 'Failure',
          text: ['Use more than one provider per expensive or critical channel: Twilio and a second SMS vendor, SES and SendGrid. A circuit breaker per provider trips on elevated errors and routes traffic to the backup.', 'For OTPs, fall back across <em>channels</em> too: if SMS isn’t delivered within 30 s, offer email or a voice call. Push has no alternative provider (Apple and Google are the only routes), so its fallback is in-app inbox on next open.'],
          status: { sms: 'down' },
          sub: { sms: 'breaker OPEN → vendor B' },
          metrics: { 'Primary SMS': { value: 'down', tone: 'bad' }, 'Backup SMS': { value: 'active', tone: 'ok' }, 'OTP p95': '4 s' },
          flows: [['qsms', 'sms', 'send'], ['sms', 'qsms', 'breaker open', 'err'], ['qsms', 'sms', 'via vendor B', 'req'], ['sms', 'track', 'delivered', 'event']]
        },
        {
          title: 'Final architecture',
          short: 'Recap',
          tag: 'Design',
          text: ['Services call one notification API with an idempotency key → preferences, quiet hours, rate limits and templates are applied → per-channel, per-priority queues → worker pools with provider token buckets, retries with backoff, circuit breakers and a DLQ → APNs/FCM, SMS vendors, SES → delivery events back into tracking.', 'Each concern lives in exactly one place, so adding a channel (WhatsApp, Slack, in-app) means a new queue and worker pool, nothing else.'],
          note: 'Notification systems are mostly about saying “no” well: dedup, rate limits, preferences and graceful retries matter more than raw throughput.',
          status: {},
          sub: { sms: null },
          metrics: { 'Notifications/day': '1.35 B', 'OTP p95': { value: '3 s', tone: 'ok' }, Duplicates: { value: '≈ 0', tone: 'ok' } },
          flows: [['svc', 'notif', 'notify'], [['notif', 'qpush', 'push', 'write'], ['notif', 'qmail', 'email', 'write']], [['qpush', 'apns', 'send'], ['qmail', 'email', 'send']], ['email', 'track', 'delivered', 'event']]
        }
      ],
      quiz: [
        { q: 'Why give each channel (push, SMS, email) its own queue and worker pool?', options: ['Queues are cheaper when small', 'So a slow or failing provider only backs up its own channel', 'Because APNs requires it', 'To guarantee ordering across channels'], answer: 1, why: 'Isolation: Twilio throttling should never delay pushes or emails. Each pool also scales to its own provider’s limits.' },
        { q: 'A 50 M-user marketing push and an OTP code arrive together. How do you keep OTPs fast?', options: ['Send the campaign faster', 'Separate priority queues with dedicated workers for high priority, and pace bulk', 'Send OTPs by email only', 'Disable retries for OTPs'], answer: 1, why: 'Priority isolation prevents head-of-line blocking; pacing bulk protects providers and downstream systems.' },
        { q: 'A worker sends a push, then crashes before committing. Another worker picks up the same message. What prevents a duplicate?', options: ['Kafka guarantees exactly-once delivery to APNs', 'An atomic “sending” mark per (notification, channel) and provider collapse ids', 'Users ignore duplicates', 'Increasing the retry delay'], answer: 1, why: 'Queues are at-least-once; dedup at the send step (and collapse keys) makes duplicates invisible.' },
        { q: 'APNs returns 410 (token no longer valid). What should the worker do?', options: ['Retry with backoff up to 5 times', 'Send it to the DLQ', 'Not retry; delete or deactivate that device token', 'Switch to FCM'], answer: 2, why: 'Permanent errors must not be retried; cleaning invalid tokens also improves delivery stats and cost.' },
        { q: 'What belongs in the dead-letter queue?', options: ['Every successfully sent notification', 'Messages that exhausted their retries, kept for inspection and replay', 'Messages for users who opted out', 'Template drafts'], answer: 1, why: 'The DLQ stops poison or undeliverable messages from blocking the queue while keeping them recoverable.' }
      ]
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'design-typeahead',
      title: 'Design typeahead (autocomplete)',
      summary: 'Return the top suggestions for every keystroke in tens of milliseconds, built from billions of past queries.',
      minutes: 18,
      level: 'Intermediate',
      objectives: ['Explain a trie with precomputed top-k per node', 'Separate offline aggregation from online serving', 'Shard a trie by prefix and handle hot prefixes', 'Reduce load with debouncing and caching'],
      tags: ['case study', 'typeahead', 'autocomplete', 'trie', 'search suggestions'],
      nodes: {
        client: { label: 'Browser', icon: 'browser', x: 90, y: 280 },
        api: { label: 'Suggest API', icon: 'gateway', x: 320, y: 280 },
        cache: { label: 'Prefix cache', icon: 'cache', x: 320, y: 110, sub: 'CDN + Redis' },
        trie: { label: 'Trie server', icon: 'search', x: 570, y: 280, sub: 'in-memory, top-10/node' },
        t1: { label: 'Trie shard a–h', icon: 'shard', x: 570, y: 130 },
        t2: { label: 'Trie shard i–r', icon: 'shard', x: 570, y: 280 },
        t3: { label: 'Trie shard s–z', icon: 'shard', x: 570, y: 430 },
        logs: { label: 'Query logs', icon: 'stream', x: 820, y: 450, sub: 'Kafka' },
        agg: { label: 'Aggregator', icon: 'cpu', x: 820, y: 280, sub: 'Spark, weekly + hourly' },
        snap: { label: 'Trie snapshots', icon: 'storage', x: 820, y: 110, sub: 'S3' }
      },
      steps: [
        {
          title: 'Requirements',
          short: 'Requirements',
          tag: 'Design',
          text: ['<b>Functional</b>: as the user types a prefix, return the <b>top 10</b> most popular completions (“sys” → “system design”, “systemd”, …). Popularity comes from historical query frequency, with some weight on recency (trending topics).', '<b>Non-functional</b>: <b>&lt; 100 ms</b> end to end including the network, so the server budget is ~10–20 ms; highly available (a broken box is fine, an empty dropdown is acceptable, a slow one is not); suggestions can be minutes to hours stale; filter offensive terms.'],
          show: ['client', 'api'],
          edges: [['client', 'api', 'HTTPS']],
          metrics: { 'E2E budget': '< 100 ms', 'Server p99': '< 20 ms', Results: 'top 10', Freshness: 'hours' },
          flows: [['client', 'api', 'q=sys'], ['api', 'client', '10 suggestions', 'res']]
        },
        {
          title: 'Capacity estimates',
          short: 'Estimates',
          tag: 'Math',
          text: ['Assume <b>5 B searches/day</b>, average query 20 characters, and a suggest call on most keystrokes.', '<ul><li>Without debouncing: 5 B × 20 ÷ 86,400 ≈ <b>1.2 M req/s</b> (peak ~3 M)</li><li>Distinct queries worth suggesting (seen ≥ N times): ~<b>100 M</b></li><li>Trie size: 100 M terms × ~30 B + top-10 lists at each node ≈ <b>tens of GB</b>: fits in RAM on a few big boxes</li><li>Query log: 5 B × 50 B ≈ <b>250 GB/day</b> to aggregate offline</li></ul>', 'The read rate is huge but the data is small and read-only between rebuilds. Perfect for <b>in-memory replicas</b>.'],
          code: 'raw rps = 5e9 × 20 / 86400   ≈ 1.16 M /s\nterms   = 1e8 × 30 B         ≈ 3 GB (+ top-k lists ≈ 30–50 GB)\nlogs    = 5e9 × 50 B         ≈ 250 GB/day',
          metrics: { 'Raw req/s': { value: '1.2 M', tone: 'warn' }, Terms: '100 M', 'Trie RAM': '≈ 40 GB', 'Logs/day': '250 GB' }
        },
        {
          title: 'API design',
          short: 'API',
          tag: 'Design',
          text: ['A single cacheable GET. Lowercase and normalise the prefix on the client so <code>Sys</code>, <code>sys</code> and <code>sys </code> share cache entries. Include locale because popularity differs by language and country.', 'Responses are tiny (~500 B) and should carry <code>Cache-Control: max-age=300</code> so browsers and the CDN can answer repeats.'],
          code: 'GET /v1/suggest?q=sys&locale=en-US&limit=10\n→ 200 Cache-Control: public, max-age=300\n  { "q": "sys",\n    "suggestions": ["system design", "systemd",\n                    "system of a down", "sysinternals", …] }',
          flows: [['client', 'api', 'GET ?q=sys'], ['api', 'client', '["system design",…]', 'res']]
        },
        {
          title: 'Data model: a trie with top-k at every node',
          short: 'Trie',
          tag: 'Deep dive',
          text: ['A <b>trie</b> stores strings by shared prefixes: root → s → y → s → t → e → m. Finding all completions of “sys” means walking 3 nodes, then searching the whole subtree, which for a short prefix like “s” is millions of nodes. Far too slow.', 'The trick: <b>precompute the top 10 completions at every node</b> when building the trie. A lookup becomes “walk len(prefix) nodes, return the stored list”: O(prefix length), microseconds. We trade memory (lists at every node) and build time for constant-time reads.'],
          code: 'node "sys" {\n  children: { t: →"syst", c: →"sysc", … }\n  top10: [ ("system design", 9.1M), ("systemd", 4.2M),\n           ("system of a down", 3.9M), … ]\n}\nlookup(p): n = root; for c in p: n = n.children[c]; return n.top10',
          add: ['trie'],
          addEdges: [['api', 'trie', 'lookup']],
          highlight: ['trie'],
          metrics: { 'Lookup cost': { value: 'O(len(prefix))', tone: 'ok' }, 'Server p99': { value: '2 ms', tone: 'ok' } },
          flows: [['client', 'api', 'q=sys'], ['api', 'trie', 'walk s→y→s', 'read'], ['trie', 'api', 'top10', 'data'], ['api', 'client', 'suggestions', 'res']]
        },
        {
          title: 'Building the trie offline',
          short: 'Aggregation',
          tag: 'Design',
          text: ['Never update counts on the read path: 1 M writes/s to a shared trie would destroy latency. Instead search servers log every <em>submitted</em> query to <b>Kafka</b>. A <b>Spark</b> job aggregates counts (with exponential time decay so last week weighs more than last year), drops rare and blocklisted terms, builds the trie with top-k lists, and writes a serialized snapshot to <b>S3</b>.', 'Trie servers load the new snapshot into memory and atomically swap it in. Reads never wait for a writer.'],
          add: ['logs', 'agg', 'snap'],
          addEdges: [['api', 'logs', 'submitted queries', 'dashed'], ['logs', 'agg'], ['agg', 'snap', 'trie build'], ['snap', 'trie', 'load + swap', 'dashed']],
          sub: { trie: 'snapshot v2026-12-14' },
          metrics: { 'Rebuild': 'weekly full', 'Build time': '≈ 1 h', 'Snapshot': '≈ 40 GB' },
          flows: [['api', 'logs', 'query log', 'event'], ['logs', 'agg', 'batch', 'data'], ['agg', 'snap', 'write snapshot', 'write'], ['snap', 'trie', 'load', 'data']]
        },
        {
          title: 'Scaling reads: replicas',
          short: 'Replicas',
          tag: 'Design',
          text: ['One trie server can answer maybe 50–100 k lookups/s. For 1.2 M/s we run ~20–30 identical replicas behind the API tier, each holding the full 40 GB trie. Read-only data replicates trivially: every server loads the same snapshot.', 'This holds until the trie outgrows one machine’s RAM (more languages, more terms, personalised tries).'],
          status: { trie: 'busy' },
          sub: { trie: '× 25 replicas' },
          metrics: { 'Per server': '60 k req/s', Replicas: '25', 'Server p99': { value: '4 ms', tone: 'ok' } },
          flows: [[['client', 'api', 'q=sy'], ['client', 'api', 'q=fa'], ['client', 'api', 'q=we']], ['api', 'trie', 'lookups', 'read'], ['trie', 'api', 'top10', 'data']]
        },
        {
          title: 'Sharding the trie by prefix',
          short: 'Sharding',
          tag: 'Deep dive',
          text: ['Split the trie across machines by the <b>first character(s)</b> of the prefix: a–h, i–r, s–z. The API routes by prefix, and each shard is replicated.', 'Naive letter ranges are badly <b>skewed</b>: far more English queries start with “s” or “c” than “x” or “z”. Use the historical distribution to pick split points (“s”–“sh” might be its own shard) or hash the first two characters, and keep a shard map in config/ZooKeeper so splits can change without code deploys.'],
          remove: ['trie'],
          add: ['t1', 't2', 't3'],
          removeEdges: [['api', 'trie'], ['snap', 'trie']],
          addEdges: [['api', 't1'], ['api', 't2'], ['api', 't3'], ['snap', 't1', 'load', 'dashed']],
          status: { t3: 'hot' },
          sub: { t3: '41% of traffic' },
          metrics: { Shards: '3 (× replicas)', 'Shard s–z load': { value: '41%', tone: 'warn' } },
          flows: [['client', 'api', 'q=sys'], ['api', 't3', 'route "s"', 'read'], ['t3', 'api', 'top10', 'data'], ['client', 'api', 'q=cat'], ['api', 't1', 'route "c"', 'read']]
        },
        {
          title: 'Caching popular prefixes',
          short: 'Cache',
          tag: 'Design',
          text: ['Short prefixes are extremely popular and have identical answers for everyone in a locale: “a”, “th”, “wea”. Cache responses at three levels:', '<ul><li><b>Browser</b>: max-age 5 min; typing then deleting a character costs nothing</li><li><b>CDN / edge</b>: one entry per (prefix, locale), shared by millions of users</li><li><b>Redis</b> in front of the trie for the long tail of mid-length prefixes</li></ul>', 'Prefixes of 1–3 characters are only ~50 k distinct strings per locale, yet carry a large share of traffic, so a near-100% hit rate there is cheap.'],
          add: ['cache'],
          addEdges: [['api', 'cache', '', 'dashed']],
          status: {},
          sub: { t3: null },
          metrics: { 'Edge hit ratio': { value: '70%', tone: 'ok' }, 'Trie req/s': { value: '360 k (from 1.2 M)', tone: 'ok' } },
          flows: [['client', 'api', 'q=wea'], ['api', 'cache', 'GET wea:en', 'read'], ['cache', 'api', 'HIT', 'res'], ['api', 'client', 'weather…', 'res']]
        },
        {
          title: 'Client-side debouncing',
          short: 'Debounce',
          tag: 'Trade-off',
          text: ['Fast typists produce a keystroke every 80–150 ms. Sending a request for each is wasteful: by the time “s” returns, the user has typed “sys”. The browser <b>debounces</b>: wait ~100 ms after the last keystroke, then send; cancel in-flight requests that are now stale (<code>AbortController</code>).', 'Clients can also filter locally: if the result for “sys” is already loaded and the user types “syst”, filter that list in the browser while the request is in flight. Debouncing typically cuts request volume by <b>50–70%</b>, at the cost of ~100 ms of perceived delay.'],
          note: 'The cheapest request is the one never sent. Debounce, cancel stale requests and cache in the browser.',
          highlight: ['client'],
          code: 'let t;\ninput.oninput = () => {\n  clearTimeout(t);\n  t = setTimeout(() => fetchSuggest(input.value), 100);\n};',
          metrics: { 'Requests/query': { value: '20 → 6', tone: 'ok' }, 'Added delay': '≈ 100 ms', 'Raw req/s': { value: '350 k', tone: 'ok' } },
          flows: [['client', 'api', 'q=syst (after pause)'], ['api', 'cache', 'GET', 'read'], ['cache', 'api', 'HIT', 'res'], ['api', 'client', 'suggestions', 'res']]
        },
        {
          title: 'Freshness: trending queries',
          short: 'Freshness',
          tag: 'Trade-off',
          text: ['A weekly rebuild misses breaking news: an earthquake happens and nobody can autocomplete it for days. Add a <b>fast path</b>: a streaming job (Flink/Spark Streaming) counts queries over the last hour, detects terms whose rate jumps far above baseline, and produces a small <b>delta</b> of trending terms every few minutes.', 'Trie servers merge the delta into the affected nodes’ top-k lists (or keep a small side-trie that is merged at query time). The CDN TTL (5 min) bounds how stale the edge can be. Trending lists get extra moderation, since they are a target for manipulation.'],
          sub: { agg: 'hourly delta + weekly full' },
          status: { t3: 'new' },
          addEdges: [['agg', 't3', 'trending delta', 'flow warn']],
          metrics: { 'Full rebuild': 'weekly', 'Trending delta': { value: 'every 5 min', tone: 'ok' }, 'Edge staleness': '≤ 5 min' },
          flows: [['api', 'logs', 'query spike', 'event'], ['logs', 'agg', 'stream', 'data'], ['agg', 't3', 'delta: "storm…"', 'write']]
        },
        {
          title: 'Failure handling',
          short: 'Failures',
          tag: 'Failure',
          text: ['<ul><li><b>Shard replica dies</b>: the API routes to another replica of the same shard; new replicas boot by downloading the snapshot from S3 (minutes).</li><li><b>Whole shard unavailable</b>: return cached or empty suggestions within the timeout. Autocomplete is a nice-to-have; never let it block the search box.</li><li><b>Bad build</b> (corrupt snapshot, offensive terms leaked): keep the last N snapshots and roll back by pointer; validate size and a canary query set before swapping.</li></ul>'],
          status: { t1: 'down' },
          metrics: { 'Shard a–h': { value: 'replica down', tone: 'bad' }, Timeout: '50 ms → empty list', Rollback: 'previous snapshot' },
          flows: [['client', 'api', 'q=cat'], ['api', 't1', 'lookup', 'read'], ['t1', 'api', 'timeout', 'err'], ['api', 'cache', 'stale entry?', 'read'], ['api', 'client', 'cached / empty', 'res']]
        },
        {
          title: 'Final architecture',
          short: 'Recap',
          tag: 'Design',
          text: ['Browser debounces and caches → CDN/Redis serve popular prefixes → the suggest API routes by prefix to in-memory, replicated trie shards holding precomputed top-10 lists → offline Spark builds weekly snapshots in S3 from Kafka query logs, plus a streaming job that pushes trending deltas.', 'The core idea is to split the problem into a slow, heavy <b>offline build</b> and a fast, read-only <b>online lookup</b>.'],
          note: 'Typeahead: precompute everything, serve from memory, and let clients and caches absorb most of the keystrokes.',
          status: {},
          sub: { agg: null },
          metrics: { 'Keystroke req/s': '350 k', 'Server p99': { value: '5 ms', tone: 'ok' }, 'E2E p99': { value: '60 ms', tone: 'ok' } },
          flows: [['client', 'api', 'q=sys'], ['api', 'cache', 'GET', 'read'], ['api', 't3', 'miss → lookup', 'read'], ['t3', 'api', 'top10', 'data'], ['api', 'client', 'suggestions', 'res']]
        }
      ],
      quiz: [
        { q: 'Why store the top-k completions at every trie node?', options: ['To save memory', 'So a lookup is just walking the prefix, without searching the subtree', 'To support deletions', 'Because tries cannot store counts'], answer: 1, why: 'Searching the subtree of “s” touches millions of nodes. Precomputed lists turn it into O(prefix length).' },
        { q: 'Why are query counts aggregated offline instead of updated on each search?', options: ['Spark is faster than RAM', 'Writes on the read path would contend with 1 M lookups/s; offline builds keep the served trie read-only', 'Kafka cannot store counts', 'To make suggestions fresher'], answer: 1, why: 'A read-only snapshot swapped atomically means lookups never wait on writers.' },
        { q: 'Sharding the trie by first letter (a–h, i–r, s–z) has what main problem?', options: ['Lookups need all shards', 'Traffic is skewed: some letters are far more common', 'Tries cannot be split', 'Shards cannot be replicated'], answer: 1, why: 'Letter frequency is uneven; choose split points from the actual query distribution.' },
        { q: 'What does client-side debouncing trade?', options: ['Accuracy for memory', 'About 100 ms of perceived delay for 50–70% fewer requests', 'Freshness for consistency', 'Availability for latency'], answer: 1, why: 'Waiting for a pause avoids requests whose answers would be outdated by the time they arrive.' },
        { q: 'A major news event breaks. How does it reach suggestions quickly?', options: ['Wait for the weekly rebuild', 'A streaming job computes trending deltas every few minutes and merges them into trie servers', 'Users type it more slowly', 'Disable the CDN'], answer: 1, why: 'A fast path of small deltas complements the heavy, slow full rebuild.' }
      ]
    }
  ]
});
