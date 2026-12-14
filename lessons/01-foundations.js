SD.module({
  id: 'foundations',
  order: 1,
  title: 'Foundations',
  icon: 'layers',
  color: '#2f5bea',
  summary: 'What system design is, how a request really travels, and the vocabulary of latency, throughput, estimation and availability that every later lesson builds on.',
  glossary: [
    { term: 'System design', def: 'Choosing the components of a software system (servers, storage, networks, queues) and how they interact, so the system meets its functional and non-functional requirements at an acceptable cost.' },
    { term: 'Functional requirement', def: 'What the system must <em>do</em>: “users can upload a photo”, “followers see new posts”.' },
    { term: 'Non-functional requirement', def: 'How well the system must do it: latency, throughput, availability, durability, consistency, security, cost.' },
    { term: 'Latency', def: 'The time one operation takes from start to finish, e.g. 120 ms for an HTTP request. Usually reported as percentiles.' },
    { term: 'Throughput', def: 'How many operations a system completes per unit of time, e.g. 8,000 requests/second.' },
    { term: 'Percentile (p99)', def: 'The value below which that percentage of measurements fall. p99 = 300 ms means 1 request in 100 is slower than 300 ms.' },
    { term: 'Tail latency', def: 'The slow end of the latency distribution (p99, p99.9). It dominates user experience when one page fans out to many backends.' },
    { term: "Little's law", def: 'In a stable system: items in the system = arrival rate × time each spends inside (L = λW). Links concurrency, throughput and latency.' },
    { term: 'QPS', def: 'Queries (or requests) per second, the standard unit of load.' },
    { term: 'Back-of-the-envelope estimate', def: 'A quick, rounded calculation of load, storage and bandwidth used to size a design and rule options in or out.' },
    { term: 'Availability', def: 'The fraction of time a system is able to serve requests correctly, often written in “nines” (99.9%).' },
    { term: 'SLI / SLO / SLA', def: 'Indicator (what you measure, e.g. success rate), Objective (the internal target, e.g. 99.9%), Agreement (the contractual promise, with penalties).' },
    { term: 'Error budget', def: 'The amount of unreliability an SLO allows (100% − SLO). Teams spend it on releases and experiments; when it runs out, they slow down.' },
    { term: 'Single point of failure (SPOF)', def: 'A component whose failure takes the whole system down. Redundancy removes SPOFs.' },
    { term: 'MTBF / MTTR', def: 'Mean time between failures / mean time to recovery. Availability ≈ MTBF ÷ (MTBF + MTTR), so faster recovery buys as much as fewer failures.' },
    { term: 'Durability', def: 'The guarantee that once data is acknowledged as written it will not be lost, even if machines fail.' },
    { term: 'Scalability', def: 'The ability to handle more load by adding resources, ideally with cost growing no faster than load.' }
  ],
  lessons: [
    /* ------------------------------------------------------------------ */
    {
      id: 'what-is-system-design',
      title: 'What system design really is',
      summary: 'Follow one app from a single box to a small fleet, and meet the questions every design must answer.',
      minutes: 10,
      level: 'Beginner',
      objectives: ['Explain what “designing a system” means beyond writing code', 'Separate functional from non-functional requirements', 'Spot a single point of failure', 'Describe why every design is a set of trade-offs'],
      tags: ['introduction', 'requirements', 'trade-offs'],
      nodes: {
        user: { label: 'User', icon: 'user', x: 90, y: 280 },
        mono: { label: 'One server', icon: 'server', x: 470, y: 280, sub: 'web + app + db' },
        lb: { label: 'Load balancer', icon: 'lb', x: 300, y: 280 },
        app1: { label: 'App server 1', icon: 'server', x: 540, y: 170 },
        app2: { label: 'App server 2', icon: 'server', x: 540, y: 390 },
        db: { label: 'Database', icon: 'db', x: 820, y: 280, sub: 'PostgreSQL' },
        cache: { label: 'Cache', icon: 'cache', x: 820, y: 100, sub: 'Redis' }
      },
      steps: [
        {
          title: 'It starts with one box',
          short: 'One box',
          tag: 'Concept',
          text: ['Almost every product begins life like this: one machine runs the web server, the application code and the database. A user sends a request, the server does everything, and replies.', 'For a few hundred users this is <b>the right design</b>. It is cheap, simple to deploy, and easy to debug, because everything is in one place.'],
          show: ['user', 'mono'],
          edges: [['user', 'mono', 'HTTPS']],
          metrics: { Users: '300', 'Requests/s': '2', 'p99 latency': { value: '40 ms', tone: 'ok' } },
          flows: [['user', 'mono', 'GET /home'], ['mono', 'user', '200 OK', 'res']]
        },
        {
          title: 'Then the product succeeds',
          short: 'Growth',
          tag: 'Failure',
          text: ['Traffic grows a hundredfold. The single machine is now juggling thousands of connections, running queries and rendering pages all at once. CPU is pegged, memory is full, the disk queue backs up, and responses slow to a crawl.', 'Nothing in the code is “wrong”. The <b>architecture</b> no longer fits the load. Designing for that load, before it arrives, is what system design is about.'],
          status: { mono: 'hot' },
          metrics: { Users: '30,000', 'Requests/s': '400', 'p99 latency': { value: '4.2 s', tone: 'bad' }, CPU: { value: '100%', tone: 'bad' } },
          flows: [[['user', 'mono', 'GET /home'], ['user', 'mono', 'POST /like']], ['mono', 'user', '503 timeout', 'err']]
        },
        {
          title: 'Split responsibilities',
          short: 'Split DB',
          tag: 'Design',
          text: ['The first move is usually to give the database its own machine. Now the app server and the database no longer fight over CPU, memory and disk, and each can be sized for its job: the app tier wants CPU, the database wants RAM and fast disks.', 'This is the core habit of system design: <b>break the system into components with clear jobs</b>, then reason about each one’s limits.'],
          show: ['user', 'mono', 'db'],
          edges: [['user', 'mono', 'HTTPS'], ['mono', 'db', 'SQL']],
          sub: { mono: 'web + app' },
          status: {},
          metrics: { Users: '30,000', 'Requests/s': '400', 'p99 latency': { value: '180 ms', tone: 'ok' } },
          flows: [['user', 'mono', 'GET /home'], ['mono', 'db', 'SELECT …', 'read'], ['db', 'mono', 'rows', 'data'], ['mono', 'user', '200 OK', 'res']]
        },
        {
          title: 'What must it do? Functional requirements',
          short: 'Functional',
          tag: 'Concept',
          text: ['Before drawing boxes, pin down <b>functional requirements</b>: the features. For a social app that might be:', '<ul><li>Users can post text and photos</li><li>Users follow other users</li><li>Users see a feed of posts from people they follow</li></ul>', 'Each feature becomes a set of API calls and data. “Post” is a write; “see feed” is a read that may touch many rows. The feature list tells you <em>what data exists and how it is accessed</em>.'],
          highlight: ['mono'],
          code: 'POST /posts            { text, photo }\nPOST /follow/{userId}\nGET  /feed?cursor=…    → [post, post, …]',
          flows: [['user', 'mono', 'POST /posts'], ['mono', 'db', 'INSERT post', 'write']]
        },
        {
          title: 'How well must it do it? Non-functional requirements',
          short: 'Qualities',
          tag: 'Concept',
          text: ['<b>Non-functional requirements</b> shape the architecture far more than features do. Ask:', '<ul><li><b>Scale</b>: how many users, requests per second, bytes stored?</li><li><b>Latency</b>: how fast must a feed load (p99 &lt; 300 ms?)</li><li><b>Availability</b>: how much downtime is acceptable?</li><li><b>Consistency</b>: must a new post be visible to everyone instantly?</li><li><b>Durability</b>: may we ever lose a post? (No.)</li><li><b>Cost, security, compliance</b></li></ul>'],
          note: 'Two systems with identical features can need completely different designs because their non-functional requirements differ.',
          metrics: { 'Target p99': '300 ms', Availability: '99.95%', 'Peak QPS': '20,000', Storage: '+2 TB/day' }
        },
        {
          title: 'Find the single points of failure',
          short: 'SPOF',
          tag: 'Failure',
          text: ['Our app server is now a <b>single point of failure</b>: if it crashes, gets a bad deploy, or its host dies, the whole product is offline, even though the database is fine.', 'A good design asks of every box: <em>what happens when this fails?</em> Hardware fails constantly at scale: with 1,000 servers, a few die every week.'],
          status: { mono: 'down' },
          metrics: { Availability: { value: 'DOWN', tone: 'bad' }, 'Requests/s': { value: '0', tone: 'bad' } },
          flows: [['user', 'mono', 'GET /home'], ['mono', 'user', 'connection refused', 'err']]
        },
        {
          title: 'Add redundancy and a load balancer',
          short: 'Redundancy',
          tag: 'Design',
          text: ['Run <b>two or more identical app servers</b> and put a <b>load balancer</b> in front. It spreads requests across them and stops sending traffic to any server that fails a health check.', 'For this to work the app servers must be <b>stateless</b>: any server can handle any request because session data lives in shared storage, not in one server’s memory. One server dies, users don’t notice.'],
          show: ['user', 'lb', 'app1', 'app2', 'db'],
          edges: [['user', 'lb'], ['lb', 'app1'], ['lb', 'app2'], ['app1', 'db'], ['app2', 'db']],
          status: { app1: 'down' },
          metrics: { Availability: { value: 'UP', tone: 'ok' }, 'Healthy servers': '1 / 2' },
          flows: [['user', 'lb', 'GET /home'], ['lb', 'app2', 'route'], ['app2', 'db', 'query', 'read'], ['db', 'app2', 'rows', 'data'], ['app2', 'lb', '200', 'res'], ['lb', 'user', '200 OK', 'res']]
        },
        {
          title: 'Every choice is a trade-off',
          short: 'Trade-offs',
          tag: 'Trade-off',
          text: ['Reads are now the bottleneck, so we add a <b>cache</b>. Reads get 10× faster and the database relaxes, but now we have a new question: what happens when cached data goes stale? We bought speed with complexity and a little consistency.', 'That is the pattern for the rest of this course. Every component (caches, replicas, queues, shards) solves one problem and introduces another. Your job is to pick the problems you can live with.'],
          add: ['cache'],
          addEdges: [['app1', 'cache', '', 'dashed'], ['app2', 'cache', '', 'dashed']],
          status: {},
          highlight: ['cache'],
          metrics: { 'p99 latency': { value: '35 ms', tone: 'ok' }, 'DB load': { value: '−80%', tone: 'ok' }, 'Stale reads': { value: 'possible', tone: 'warn' } },
          flows: [['user', 'lb', 'GET /home'], ['lb', 'app1', 'route'], ['app1', 'cache', 'GET home:42'], ['cache', 'app1', 'HIT', 'res'], ['app1', 'lb', '200', 'res'], ['lb', 'user', '200 OK', 'res']]
        },
        {
          title: 'The method you will practise',
          short: 'Method',
          tag: 'Concept',
          text: ['Every case study later in the course follows the same loop:', '<ol><li><b>Clarify</b> functional and non-functional requirements.</li><li><b>Estimate</b> load, storage and bandwidth.</li><li><b>Sketch</b> a simple high-level design that works.</li><li><b>Find bottlenecks and failure points</b> using the numbers.</li><li><b>Evolve</b> the design: add caches, replicas, shards, queues, and justify each with a trade-off.</li></ol>'],
          note: 'Start simple, measure (or estimate), then add complexity only where the numbers demand it.',
          highlight: []
        }
      ],
      quiz: [
        { q: 'Which of these is a <b>non-functional</b> requirement?', options: ['Users can comment on a post', 'The feed must load in under 300 ms at p99', 'Users can block other users', 'Admins can delete posts'], answer: 1, why: 'Latency targets describe <em>how well</em> the system works, not what it does.' },
        { q: 'Why must app servers be stateless to sit behind a load balancer safely?', options: ['Stateless servers use less CPU', 'So any server can serve any request and a failed server loses no user state', 'Load balancers cannot connect to stateful servers', 'It makes the database faster'], answer: 1, why: 'If session state lived in one server’s memory, users routed elsewhere (or whose server died) would lose it.' },
        { q: 'You add a cache in front of the database. What new problem have you most likely introduced?', options: ['Higher read latency', 'Possible stale data', 'Less available memory on the database', 'More database writes'], answer: 1, why: 'Caches trade freshness for speed: cached values can lag behind the source of truth.' },
        { q: 'A single app server handles all traffic. What is the main risk?', options: ['It is a single point of failure', 'It cannot use HTTPS', 'It must be stateless', 'It cannot talk to a database'], answer: 0, why: 'One crash, bad deploy or host failure takes the whole product down.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'request-lifecycle',
      title: 'The life of a request',
      summary: 'What actually happens between pressing Enter and seeing a page: DNS, TCP, TLS, load balancers, app servers, caches and databases.',
      minutes: 12,
      level: 'Beginner',
      objectives: ['Walk through every hop of a web request', 'Explain why connection setup costs round trips', 'See where caches and CDNs remove work', 'Read a latency budget'],
      tags: ['dns', 'tcp', 'tls', 'http', 'lifecycle'],
      nodes: {
        browser: { label: 'Browser', icon: 'browser', x: 90, y: 280 },
        dns: { label: 'DNS resolver', icon: 'dns', x: 330, y: 90 },
        cdn: { label: 'CDN edge', icon: 'globe', x: 330, y: 470, sub: 'static assets' },
        lb: { label: 'Load balancer', icon: 'lb', x: 380, y: 280 },
        app: { label: 'App server', icon: 'server', x: 620, y: 280 },
        cache: { label: 'Cache', icon: 'cache', x: 870, y: 150, sub: 'Redis' },
        db: { label: 'Database', icon: 'db', x: 870, y: 410, sub: 'PostgreSQL' }
      },
      steps: [
        {
          title: 'You press Enter',
          short: 'Enter',
          tag: 'Concept',
          text: ['You type <code>shop.example.com/cart</code> and hit Enter. The browser knows a <em>name</em>, but networks route packets to <em>IP addresses</em>. Before a single byte of your request can leave, the name has to be translated.', 'Over the next steps we will follow the request hop by hop, and keep a running total of how long each stage costs.'],
          show: ['browser'],
          edges: [],
          metrics: { Elapsed: '0 ms' }
        },
        {
          title: 'DNS: turning a name into an address',
          short: 'DNS',
          tag: 'Concept',
          text: ['The browser checks its own cache, then the OS cache, then asks a <b>recursive DNS resolver</b> (your ISP’s, or one like 1.1.1.1). If the resolver doesn’t have the answer cached, it walks the hierarchy: root servers → <code>.com</code> servers → the domain’s authoritative servers.', 'The answer comes back with a <b>TTL</b> (time to live) so everyone along the way can cache it. A cold lookup can take 20–120 ms; a cached one costs nothing.'],
          show: ['browser', 'dns'],
          edges: [['browser', 'dns', 'UDP :53', 'dashed']],
          metrics: { Elapsed: '30 ms', 'This hop': '30 ms (cold)' },
          flows: [['browser', 'dns', 'A shop.example.com?'], ['dns', 'browser', '203.0.113.10', 'res']],
          deep: 'Large sites use DNS itself for load distribution: the authoritative server can return different IPs per region (GeoDNS) or rotate several IPs. Low TTLs (30–60 s) allow fast failover but increase lookup traffic.'
        },
        {
          title: 'TCP: the three-way handshake',
          short: 'TCP',
          tag: 'Concept',
          text: ['The IP belongs to a <b>load balancer</b>. To talk reliably, the browser opens a TCP connection: <code>SYN</code> → <code>SYN-ACK</code> → <code>ACK</code>. That is one full <b>round trip</b> before any data moves.', 'If the server is 40 ms away, the handshake alone costs 40 ms. This is why physical distance matters so much, and why we put servers close to users.'],
          add: ['lb'],
          addEdges: [['browser', 'lb', 'TCP :443']],
          highlight: ['browser', 'lb'],
          metrics: { Elapsed: '70 ms', 'This hop': '1 RTT = 40 ms' },
          flows: [['browser', 'lb', 'SYN'], ['lb', 'browser', 'SYN-ACK', 'res'], ['browser', 'lb', 'ACK']]
        },
        {
          title: 'TLS: agreeing on encryption',
          short: 'TLS',
          tag: 'Concept',
          text: ['HTTPS adds a <b>TLS handshake</b> on top: the server proves its identity with a certificate, and both sides agree on session keys. TLS 1.3 needs one more round trip (TLS 1.2 needed two).', 'Load balancers usually <b>terminate TLS</b>: they decrypt here, then forward plain HTTP (or re-encrypted traffic) inside the private network. That keeps certificate handling and the crypto CPU cost in one place.'],
          highlight: ['browser', 'lb'],
          metrics: { Elapsed: '110 ms', 'This hop': '1 RTT = 40 ms' },
          flows: [['browser', 'lb', 'ClientHello'], ['lb', 'browser', 'Cert + keys', 'res'], ['browser', 'lb', 'Finished']],
          note: 'Before your first byte of HTTP is sent you have spent ~3 round trips on DNS, TCP and TLS. Connection reuse (keep-alive, HTTP/2, HTTP/3) avoids paying this on every request.'
        },
        {
          title: 'The load balancer picks a server',
          short: 'Route',
          tag: 'Concept',
          text: ['Finally the HTTP request flows: <code>GET /cart</code> with cookies identifying the user. The load balancer chooses one healthy app server, using round robin, least connections or similar, and forwards the request.', 'Inside a datacenter a hop costs around 0.5 ms, so this extra layer is nearly free compared with the internet round trips we just paid.'],
          add: ['app'],
          addEdges: [['lb', 'app', 'HTTP']],
          metrics: { Elapsed: '131 ms', 'This hop': '~1 ms' },
          flows: [['browser', 'lb', 'GET /cart'], ['lb', 'app', 'GET /cart']]
        },
        {
          title: 'The app checks the cache first',
          short: 'Cache',
          tag: 'Concept',
          text: ['The app server authenticates the session, then needs the cart. It first asks an in-memory <b>cache</b> like Redis: <code>GET cart:8812</code>. A cache read takes well under a millisecond.', 'This time it is a <b>miss</b>: the cart was not cached (maybe it just changed), so the app must go to the database.'],
          add: ['cache'],
          addEdges: [['app', 'cache', '', 'dashed']],
          sub: { cache: 'cart:8812 → MISS' },
          metrics: { Elapsed: '132 ms', 'This hop': '0.3 ms' },
          flows: [['app', 'cache', 'GET cart:8812'], ['cache', 'app', 'nil (miss)', 'err']]
        },
        {
          title: 'The database is the source of truth',
          short: 'Database',
          tag: 'Concept',
          text: ['The app runs a SQL query. The database finds the rows using an <b>index</b>, ideally entirely from memory; if pages must be read from SSD, add a fraction of a millisecond each.', 'The app then <b>writes the result into the cache</b> with a TTL, so the next request for this cart is a hit. This read-then-populate pattern is called <em>cache-aside</em>, covered in depth in the Caching module.'],
          add: ['db'],
          addEdges: [['app', 'db', 'SQL']],
          sub: { cache: 'cart:8812 (TTL 60s)' },
          metrics: { Elapsed: '140 ms', 'This hop': '6 ms' },
          flows: [['app', 'db', 'SELECT … cart', 'read'], ['db', 'app', '3 rows', 'data'], ['app', 'cache', 'SET cart:8812', 'write']]
        },
        {
          title: 'The response travels back',
          short: 'Response',
          tag: 'Concept',
          text: ['The app renders HTML or JSON and sends it back through the load balancer to the browser: one more internet half-round-trip plus transfer time for the bytes.', 'Notice the budget: <b>most of the time went to network round trips</b>, not to computation. That is typical for web systems.'],
          flows: [['app', 'lb', '200 OK', 'res'], ['lb', 'browser', '200 OK (14 KB)', 'res']],
          metrics: { Elapsed: '185 ms', 'Network': { value: '~150 ms', tone: 'warn' }, 'Server work': { value: '~10 ms', tone: 'ok' } }
        },
        {
          title: 'Then the page asks for 40 more things',
          short: 'Assets',
          tag: 'Example',
          text: ['The HTML references images, CSS, JavaScript and fonts. Fetching all of those from our app servers would be slow (far away) and wasteful (they never change).', 'Instead they are served by a <b>CDN</b>: a network of edge servers close to users that cache static files. A nearby edge is maybe 5–10 ms away instead of 40+.'],
          add: ['cdn'],
          addEdges: [['browser', 'cdn', 'HTTPS']],
          highlight: ['cdn'],
          metrics: { Elapsed: '240 ms', 'Assets': '40 files', 'From CDN': { value: '~8 ms RTT', tone: 'ok' } },
          flows: [[['browser', 'cdn', 'app.js'], ['browser', 'cdn', 'logo.svg'], ['browser', 'cdn', 'style.css']], [['cdn', 'browser', 'cached', 'res'], ['cdn', 'browser', 'cached', 'res'], ['cdn', 'browser', 'cached', 'res']]]
        },
        {
          title: 'Reading the latency budget',
          short: 'Budget',
          tag: 'Trade-off',
          text: ['Put together, a first visit cost about 240 ms. The biggest levers are almost all about <b>avoiding round trips and distance</b>:', '<ul><li>Cache DNS answers (TTL) and reuse connections (keep-alive, HTTP/2 multiplexing)</li><li>Use TLS 1.3 / QUIC to cut handshake round trips</li><li>Serve static content from a CDN edge</li><li>Cache hot data in memory so the database is skipped</li><li>Deploy in regions close to your users</li></ul>'],
          note: 'When a request is slow, ask “how many round trips, and how far?” before asking “is the code slow?”.',
          highlight: [],
          metrics: { 'DNS': '30 ms', 'TCP+TLS': '80 ms', 'Request+server': '75 ms', 'Assets': '55 ms' }
        }
      ],
      quiz: [
        { q: 'Why does DNS return a TTL with each answer?', options: ['To encrypt the response', 'So resolvers and browsers know how long they may cache it', 'To tell the browser how long the TCP connection lasts', 'To limit how many users can visit'], answer: 1, why: 'Caching DNS answers removes a lookup round trip from most requests; the TTL bounds how stale the cached address can get.' },
        { q: 'A server is 50 ms away (RTT). Roughly how long until the first HTTP byte can be sent on a new HTTPS connection with TLS 1.3, ignoring DNS?', options: ['50 ms', '100 ms', '200 ms', '5 ms'], answer: 1, why: 'One RTT for the TCP handshake plus one for TLS 1.3.' },
        { q: 'What does “TLS termination at the load balancer” mean?', options: ['The load balancer blocks TLS', 'The load balancer decrypts HTTPS and forwards requests to backends', 'TLS is only used for DNS', 'Each app server has its own certificate'], answer: 1, why: 'Centralising TLS at the edge simplifies certificates and offloads crypto work from app servers.' },
        { q: 'Which change most reduces load time for static images worldwide?', options: ['A bigger database', 'More app servers', 'Serving them from a CDN', 'Longer cookie expiry'], answer: 2, why: 'CDN edges cache static files near users, cutting distance and offloading the origin.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'latency-throughput',
      title: 'Latency, throughput and the tail',
      summary: 'Two different ways to be fast, why averages lie, and how one slow backend in a hundred makes most pages slow.',
      minutes: 13,
      level: 'Beginner',
      objectives: ['Distinguish latency from throughput', 'Use Little’s law to relate them', 'Read p50/p95/p99 percentiles', 'Explain tail latency amplification and how to fight it', 'See why high utilisation makes latency explode'],
      tags: ['performance', 'percentiles', 'p99', 'queueing'],
      nodes: {
        client: { label: 'Client', icon: 'user', x: 90, y: 280 },
        svc: { label: 'Page service', icon: 'service', x: 380, y: 280, sub: 'fans out' },
        b1: { label: 'Profile', icon: 'server', x: 740, y: 100 },
        b2: { label: 'Feed', icon: 'server', x: 740, y: 220 },
        b3: { label: 'Ads', icon: 'server', x: 740, y: 340 },
        b4: { label: 'Recommendations', icon: 'server', x: 740, y: 460 }
      },
      steps: [
        {
          title: 'Latency: how long one request takes',
          short: 'Latency',
          tag: 'Concept',
          text: ['<b>Latency</b> is the time from sending a request to receiving the full response. Users feel latency directly: around 100 ms feels instant, 1 s feels sluggish, and beyond that they leave.', 'Latency includes everything: network transit, waiting in queues, and the actual work.'],
          show: ['client', 'svc'],
          edges: [['client', 'svc']],
          metrics: { Latency: '80 ms' },
          flows: [['client', 'svc', 'request'], ['svc', 'client', 'response', 'res']]
        },
        {
          title: 'Throughput: how much work per second',
          short: 'Throughput',
          tag: 'Concept',
          text: ['<b>Throughput</b> is how many requests the system completes per second. It is a property of the whole system, not one request.', 'They are different dials. A cargo ship has terrible latency (weeks) but enormous throughput; a courier on a motorbike has great latency but tiny throughput. You can often raise throughput (add servers, batch work) without improving latency at all.'],
          metrics: { Latency: '80 ms', Throughput: '2,000 req/s' },
          flows: [[['client', 'svc', 'r1'], ['client', 'svc', 'r2'], ['client', 'svc', 'r3']], [['svc', 'client', 'ok', 'res'], ['svc', 'client', 'ok', 'res'], ['svc', 'client', 'ok', 'res']]]
        },
        {
          title: 'Little’s law ties them together',
          short: "Little's law",
          tag: 'Math',
          text: ['In any stable system: <b>concurrency = throughput × latency</b> (L = λ × W).', 'At 2,000 req/s and 80 ms each, there are on average 2,000 × 0.08 = <b>160 requests in flight</b>. If each server can hold 50 concurrent requests (threads, connections), you need at least 4 servers.', 'And if latency doubles to 160 ms because a dependency slowed down, you suddenly need twice the concurrency (320) to keep the same throughput. That is how a slow database can exhaust connection pools upstream.'],
          code: 'L  = λ × W\n160 = 2000 req/s × 0.080 s',
          note: 'Slower responses don’t just annoy users: they tie up more threads, connections and memory at the same load.',
          metrics: { Throughput: '2,000 req/s', Latency: '80 ms', 'In flight': { value: '160', tone: 'accent' } }
        },
        {
          title: 'Averages lie: use percentiles',
          short: 'Percentiles',
          tag: 'Concept',
          text: ['Latency is a distribution, not a number. Most requests are fast; a few are very slow (GC pauses, cache misses, a noisy neighbour, a retransmitted packet).', 'An <b>average</b> of 90 ms can hide that 1% of users wait 2 seconds. So we report <b>percentiles</b>: p50 (median), p95, p99, p99.9. “p99 = 450 ms” means 99% of requests finish within 450 ms and 1 in 100 is slower.'],
          metrics: { p50: { value: '60 ms', tone: 'ok' }, p95: '140 ms', p99: { value: '450 ms', tone: 'warn' }, 'p99.9': { value: '2.1 s', tone: 'bad' } },
          deep: 'Percentiles cannot be averaged across servers: the average of ten servers’ p99s is not the fleet’s p99. Keep histograms (e.g. HDR histograms or Prometheus buckets) and compute percentiles from merged data.'
        },
        {
          title: 'Your heaviest users see the tail',
          short: 'The tail',
          tag: 'Pitfall',
          text: ['It is tempting to ignore p99 (“only 1%!”). But the 1% are often your most active users: the ones with the biggest carts, longest feeds and most API calls per session. A user who makes 100 requests in a session is almost guaranteed to hit several p99 events.', 'Amazon famously measured that every 100 ms of added latency cost about 1% of sales.'],
          status: { svc: 'slow' },
          metrics: { 'Requests/session': '100', 'Sessions seeing a p99': { value: '63%', tone: 'bad' } }
        },
        {
          title: 'Fan-out multiplies the tail',
          short: 'Fan-out',
          tag: 'Failure',
          text: ['Modern pages are assembled from many services. Our page service calls four backends in parallel and must wait for <b>the slowest</b> one.', 'If each backend is slow 1% of the time, the page is slow when <em>any</em> of them is: 1 − 0.99⁴ ≈ 4%. With 100 backends, 1 − 0.99¹⁰⁰ ≈ <b>63%</b> of page loads hit at least one slow call. The rare tail of each component becomes the common case for the whole.'],
          show: ['client', 'svc', 'b1', 'b2', 'b3', 'b4'],
          edges: [['client', 'svc'], ['svc', 'b1'], ['svc', 'b2'], ['svc', 'b3'], ['svc', 'b4']],
          status: { b3: 'slow' },
          metrics: { 'Backends': '4', 'Each slow': '1%', 'Page slow': { value: '≈ 4%', tone: 'warn' }, 'With 100 backends': { value: '63%', tone: 'bad' } },
          flows: [['client', 'svc', 'GET /page'], [['svc', 'b1', ''], ['svc', 'b2', ''], ['svc', 'b3', ''], ['svc', 'b4', '']], [['b1', 'svc', '12 ms', 'res'], ['b2', 'svc', '20 ms', 'res'], ['b4', 'svc', '15 ms', 'res']], ['b3', 'svc', '900 ms', 'err'], ['svc', 'client', 'slow page', 'err']],
          code: 'P(page slow) = 1 − (1 − p)^n\n            = 1 − 0.99^100 ≈ 0.63'
        },
        {
          title: 'Fighting the tail: hedged requests and timeouts',
          short: 'Hedging',
          tag: 'Design',
          text: ['Techniques large systems use:', '<ul><li><b>Timeouts with fallbacks</b>: if Ads hasn’t answered in 100 ms, render the page without ads.</li><li><b>Hedged requests</b>: if a replica hasn’t replied by the p95 time, send the same request to a second replica and use whichever answers first. Costs ~5% extra load, cuts p99 dramatically.</li><li><b>Reduce fan-out</b> and keep slow work off the critical path (do it asynchronously).</li></ul>'],
          status: { b3: 'slow' },
          sub: { b3: 'timeout → skipped' },
          metrics: { 'Ads timeout': '100 ms', 'Page p99': { value: '140 ms', tone: 'ok' } },
          flows: [['client', 'svc', 'GET /page'], [['svc', 'b1', ''], ['svc', 'b2', ''], ['svc', 'b3', ''], ['svc', 'b4', '']], [['b1', 'svc', 'ok', 'res'], ['b2', 'svc', 'ok', 'res'], ['b4', 'svc', 'ok', 'res']], ['svc', 'client', 'page (no ads)', 'res']]
        },
        {
          title: 'Utilisation: why “80% busy” is dangerous',
          short: 'Queueing',
          tag: 'Math',
          text: ['When requests arrive randomly, they queue whenever the server is busy. Basic queueing theory (M/M/1) says average time in the system grows like <b>1 / (1 − utilisation)</b>:', '<table><tr><th>Utilisation</th><th>Latency vs idle</th></tr><tr><td>50%</td><td>2×</td></tr><tr><td>80%</td><td>5×</td></tr><tr><td>90%</td><td>10×</td></tr><tr><td>99%</td><td>100×</td></tr></table>', 'So latency stays flat for a long time, then shoots up near capacity. That is why we keep headroom and autoscale at 50–70% CPU, not 95%.'],
          show: ['client', 'svc'],
          edges: [['client', 'svc']],
          status: { svc: 'hot' },
          sub: { svc: 'utilisation 95%' },
          metrics: { Utilisation: { value: '95%', tone: 'bad' }, 'Latency multiplier': { value: '20×', tone: 'bad' } },
          flows: [[['client', 'svc', 'r1'], ['client', 'svc', 'r2'], ['client', 'svc', 'r3'], ['client', 'svc', 'r4']], ['svc', 'client', 'slow', 'err']]
        },
        {
          title: 'Know your orders of magnitude',
          short: 'Numbers',
          tag: 'Concept',
          text: ['To reason about latency you need rough numbers in your head: memory ≈ 100 ns, SSD random read ≈ 20 µs, datacenter round trip ≈ 0.5 ms, cross-continent round trip ≈ 70–150 ms.', 'The gaps are huge: one cross-continent round trip costs as much as about a million memory reads. Designs that avoid network hops and disk seeks on the hot path win. The <a href="#/numbers">Numbers page</a> has the full table.'],
          status: {},
          sub: { svc: null },
          metrics: { Memory: '100 ns', SSD: '20 µs', 'DC round trip': '0.5 ms', 'US↔EU': '150 ms' }
        }
      ],
      quiz: [
        { q: 'A service handles 5,000 req/s with 40 ms average latency. How many requests are in flight on average?', options: ['125', '200', '2,000', '5,000'], answer: 1, why: 'Little’s law: 5,000 × 0.04 = 200.' },
        { q: 'A page calls 50 backends in parallel; each is slow 1% of the time. Roughly what fraction of pages is slow?', options: ['1%', '5%', '40%', '99%'], answer: 2, why: '1 − 0.99⁵⁰ ≈ 0.39.' },
        { q: 'Why is p99 latency often more important than the average?', options: ['It is easier to measure', 'It reflects what heavy users and fan-out requests experience', 'It is always lower', 'Averages are illegal in SLAs'], answer: 1, why: 'Tail latency compounds with fan-out and hits your most active users most often.' },
        { q: 'What is a hedged request?', options: ['Retrying after an error', 'Sending a duplicate request to another replica if the first is slow, using whichever answers first', 'Caching a response', 'Splitting a request into chunks'], answer: 1, why: 'Hedging trades a little extra load for a much shorter tail.' },
        { q: 'Why do teams autoscale well before 100% CPU?', options: ['CPUs overheat', 'Queueing makes latency grow sharply as utilisation approaches 100%', 'Cloud providers require it', 'It reduces the bill'], answer: 1, why: 'Latency ∝ 1/(1−ρ): at 90% utilisation requests wait ~10× longer than when idle.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'estimation',
      title: 'Back-of-the-envelope estimation',
      summary: 'Size a photo-sharing service in five minutes: requests per second, storage, bandwidth, servers and cache memory.',
      minutes: 14,
      level: 'Beginner',
      objectives: ['Turn daily active users into QPS and peak QPS', 'Estimate storage growth and bandwidth', 'Size servers and cache memory', 'Use estimates to make design decisions'],
      tags: ['capacity planning', 'qps', 'storage', 'bandwidth'],
      nodes: {
        users: { label: 'Users', icon: 'users', x: 90, y: 280, sub: '10M daily' },
        app: { label: 'API servers', icon: 'server', x: 360, y: 280 },
        meta: { label: 'Metadata DB', icon: 'db', x: 660, y: 150 },
        blob: { label: 'Photo storage', icon: 'storage', x: 660, y: 410, sub: 'object store' },
        cache: { label: 'Cache', icon: 'cache', x: 880, y: 150 },
        cdn: { label: 'CDN', icon: 'globe', x: 360, y: 470 }
      },
      steps: [
        {
          title: 'Why estimate at all?',
          short: 'Why',
          tag: 'Concept',
          text: ['Is one database enough or do we need fifty? Do we need a CDN? Estimates answer these quickly. You are looking for the <b>order of magnitude</b>: 100 req/s, 10,000 req/s and 1,000,000 req/s are three different architectures.', 'We will size <b>PhotoShare</b>: users upload photos and view a feed of photos.'],
          show: ['users', 'app'],
          edges: [['users', 'app']],
          metrics: null
        },
        {
          title: 'Start from stated assumptions',
          short: 'Assumptions',
          tag: 'Example',
          text: ['Write assumptions down so others can challenge them:', '<ul><li>10 million daily active users (DAU)</li><li>Each user uploads 2 photos/day, average 1 MB after compression</li><li>Each user views 50 photos/day</li><li>Keep photos forever; peak traffic is 3× average</li></ul>', 'Handy constant: a day has 86,400 seconds; round it to <b>10⁵</b> for mental maths.'],
          metrics: { DAU: '10M', 'Uploads/user/day': '2', 'Views/user/day': '50', 'Photo size': '1 MB' }
        },
        {
          title: 'Write QPS',
          short: 'Write QPS',
          tag: 'Math',
          text: ['Uploads per day: 10M × 2 = 20M. Per second: 20M ÷ 10⁵ ≈ <b>200 writes/s</b> on average, ~<b>600/s at peak</b>.', 'That is modest: a single well-tuned database primary can absorb it. Writes will not drive our architecture.'],
          code: '20,000,000 / 100,000 s ≈ 200 /s\npeak ≈ 3 × 200 = 600 /s',
          flows: [['users', 'app', 'POST /photo', 'write']],
          metrics: { 'Write QPS': '200', 'Peak write QPS': { value: '600', tone: 'ok' } }
        },
        {
          title: 'Read QPS',
          short: 'Read QPS',
          tag: 'Math',
          text: ['Views per day: 10M × 50 = 500M. Per second: 500M ÷ 10⁵ = <b>5,000 reads/s</b>, ~<b>15,000/s at peak</b>.', 'Reads outnumber writes 25 : 1. This is a <b>read-heavy</b> system, the most common shape on the web. Read-heavy systems are where caches, CDNs and read replicas shine.'],
          code: '500,000,000 / 100,000 s = 5,000 /s\npeak ≈ 15,000 /s   (read:write ≈ 25:1)',
          flows: [[['users', 'app', 'GET'], ['users', 'app', 'GET'], ['users', 'app', 'GET']], [['app', 'users', '', 'res'], ['app', 'users', '', 'res'], ['app', 'users', '', 'res']]],
          metrics: { 'Read QPS': '5,000', 'Peak read QPS': { value: '15,000', tone: 'warn' }, 'Read:write': '25:1' }
        },
        {
          title: 'Storage: the photos',
          short: 'Blob storage',
          tag: 'Math',
          text: ['New photo data per day: 20M × 1 MB = <b>20 TB/day</b>. Per year: 20 TB × 365 ≈ <b>7.3 PB</b>. With replication for durability (×3), ~22 PB of raw disk per year.', 'That rules out “store images in the database”. We need an <b>object store</b> (S3-style) built for petabytes of immutable blobs.'],
          add: ['blob'],
          addEdges: [['app', 'blob', 'PUT']],
          highlight: ['blob'],
          flows: [['users', 'app', 'upload 1 MB', 'write'], ['app', 'blob', 'PUT photo.jpg', 'write']],
          metrics: { 'Per day': '20 TB', 'Per year': { value: '7.3 PB', tone: 'warn' }, 'With 3× replication': '22 PB' }
        },
        {
          title: 'Storage: the metadata',
          short: 'Metadata',
          tag: 'Math',
          text: ['Each photo also has a metadata row: id, owner, timestamp, caption, location, storage key, maybe 500 bytes. 20M × 500 B = <b>10 GB/day</b>, about 3.6 TB/year.', 'Small enough for a relational database for a couple of years, though we will eventually want to partition it. Notice how splitting <em>blobs</em> from <em>metadata</em> made each problem tractable.'],
          add: ['meta'],
          addEdges: [['app', 'meta', 'INSERT']],
          highlight: ['meta'],
          flows: [['app', 'meta', 'INSERT row', 'write']],
          metrics: { 'Row size': '500 B', 'Per day': '10 GB', 'Per year': { value: '3.6 TB', tone: 'ok' } }
        },
        {
          title: 'Bandwidth: this is the real problem',
          short: 'Bandwidth',
          tag: 'Math',
          text: ['Egress: 5,000 views/s × 1 MB = <b>5 GB/s ≈ 40 Gbps</b> on average, ~120 Gbps at peak. Ingress is only 200 MB/s.', 'Serving 120 Gbps of images from our own API servers would be expensive and slow for distant users. The estimate makes the decision obvious: <b>put a CDN in front of photo delivery</b>, and serve multiple resolutions (thumbnails are ~30 KB, not 1 MB).'],
          add: ['cdn'],
          addEdges: [['users', 'cdn', 'images'], ['cdn', 'blob', 'origin fetch', 'dashed']],
          highlight: ['cdn'],
          flows: [['users', 'cdn', 'GET img'], ['cdn', 'users', '1 MB', 'res']],
          metrics: { 'Avg egress': { value: '40 Gbps', tone: 'warn' }, 'Peak egress': { value: '120 Gbps', tone: 'bad' }, Ingress: '1.6 Gbps' }
        },
        {
          title: 'How many servers?',
          short: 'Servers',
          tag: 'Math',
          text: ['If the CDN serves the image bytes, API servers only handle feed and metadata requests: ~15,000/s at peak. Suppose one server handles ~2,000 such requests/s.', '15,000 ÷ 2,000 ≈ 8 servers. Add headroom so we run near 50–60% utilisation, plus spares for a zone failure: <b>~16–20 servers</b>. Not 2, not 2,000.'],
          code: '15,000 / 2,000 ≈ 8\n× 2 for headroom and redundancy ≈ 16–20',
          sub: { app: '≈ 16–20 servers' },
          metrics: { 'Peak API QPS': '15,000', 'Per server': '2,000', 'Fleet': { value: '16–20', tone: 'accent' } }
        },
        {
          title: 'How much cache memory?',
          short: 'Cache size',
          tag: 'Math',
          text: ['Popularity is skewed: roughly 20% of items get 80% of views. Caching metadata for today’s hot photos: 20% × 500M daily views ≈ 100M lookups, but far fewer <em>distinct</em> items, say 20M × 500 B ≈ <b>10 GB</b>.', 'That fits comfortably in a small Redis cluster, and could absorb most of the 15,000 reads/s that would otherwise hit the database.'],
          add: ['cache'],
          addEdges: [['app', 'cache', '', 'dashed']],
          highlight: ['cache'],
          flows: [['app', 'cache', 'GET meta:991'], ['cache', 'app', 'HIT', 'res']],
          metrics: { 'Hot items': '20M', 'Cache memory': { value: '≈ 10 GB', tone: 'ok' }, 'DB reads avoided': '≈ 80–90%' }
        },
        {
          title: 'Tips for estimating well',
          short: 'Tips',
          tag: 'Concept',
          text: ['<ul><li><b>Round aggressively</b>: 86,400 → 10⁵, 2.5 → 3. You want the exponent, not the decimals.</li><li><b>Separate reads and writes</b>, and average and peak.</li><li><b>Separate blobs from metadata</b>: they scale completely differently.</li><li><b>State assumptions</b> and sanity-check results (“22 PB/year, is that plausible for Instagram-scale? Yes.”).</li><li><b>Let the numbers drive decisions</b>: CDN because of egress, object store because of volume, cache because of read skew.</li></ul>'],
          highlight: [],
          metrics: { Writes: '600/s peak', Reads: '15k/s peak', Storage: '7.3 PB/yr', Egress: '120 Gbps peak' }
        }
      ],
      quiz: [
        { q: '50 million requests per day is roughly how many per second on average?', options: ['50', '500', '5,000', '50,000'], answer: 1, why: '50M ÷ 10⁵ ≈ 500/s (more precisely 579).' },
        { q: '1M new videos/day at 100 MB each. Storage per year, before replication?', options: ['~36 TB', '~3.6 PB', '~36 PB', '~360 GB'], answer: 2, why: '1M × 100 MB = 100 TB/day; × 365 ≈ 36.5 PB.' },
        { q: 'In the PhotoShare estimate, which number most strongly justified a CDN?', options: ['Write QPS', 'Metadata storage', 'Egress bandwidth', 'Number of users'], answer: 2, why: '40–120 Gbps of image delivery is the expensive, latency-sensitive part.' },
        { q: 'Why store photos in an object store rather than the relational database?', options: ['Databases cannot store binary data', 'Petabytes of immutable blobs are far cheaper and simpler in an object store; the DB keeps small metadata', 'Object stores are faster for SQL queries', 'It is required by law'], answer: 1, why: 'Separate large immutable blobs from small, queryable metadata: they scale very differently.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'availability',
      title: 'Availability, SLAs and the nines',
      summary: 'What 99.99% really allows, how dependencies multiply downtime, and how redundancy and fast recovery buy it back.',
      minutes: 13,
      level: 'Beginner',
      objectives: ['Convert “nines” into allowed downtime', 'Distinguish SLI, SLO and SLA', 'Compute availability of components in series and in parallel', 'Explain failover, MTBF/MTTR and error budgets', 'Separate availability, reliability and durability'],
      tags: ['availability', 'sla', 'slo', 'redundancy', 'failover'],
      nodes: {
        user: { label: 'Users', icon: 'users', x: 90, y: 280 },
        lb: { label: 'Load balancer', icon: 'lb', x: 300, y: 280 },
        app1: { label: 'App server A', icon: 'server', x: 530, y: 170 },
        app2: { label: 'App server B', icon: 'server', x: 530, y: 390 },
        dbp: { label: 'DB primary', icon: 'db', x: 800, y: 170 },
        dbr: { label: 'DB replica', icon: 'db', x: 800, y: 390, sub: 'standby' }
      },
      steps: [
        {
          title: 'Availability is a percentage of time',
          short: 'Definition',
          tag: 'Concept',
          text: ['<b>Availability</b> = the fraction of time the system serves requests successfully. In practice it is measured as successful requests ÷ total requests over a window.', 'It is usually quoted in <b>nines</b>, and each extra nine is 10× harder:', '<table><tr><th>Target</th><th>Downtime / year</th><th>/ month</th></tr><tr><td>99%</td><td>3.65 days</td><td>7.2 h</td></tr><tr><td>99.9%</td><td>8.8 hours</td><td>43 min</td></tr><tr><td>99.99%</td><td>53 minutes</td><td>4.3 min</td></tr><tr><td>99.999%</td><td>5.3 minutes</td><td>26 s</td></tr></table>'],
          show: ['user', 'lb', 'app1', 'dbp'],
          edges: [['user', 'lb'], ['lb', 'app1'], ['app1', 'dbp']],
          metrics: { '99.9%': '43 min/month', '99.99%': '4.3 min/month' },
          flows: [['user', 'lb', 'GET'], ['lb', 'app1', ''], ['app1', 'dbp', '', 'read'], ['dbp', 'app1', '', 'data'], ['app1', 'lb', '', 'res'], ['lb', 'user', '200', 'res']],
          note: 'At 99.99% you have about 4 minutes a month. A human can’t even be paged and log in that fast, so four nines requires automated failover.'
        },
        {
          title: 'SLI, SLO, SLA',
          short: 'SLI/SLO/SLA',
          tag: 'Concept',
          text: ['<ul><li><b>SLI</b> (indicator): the metric. “Percentage of HTTP requests that return non-5xx within 500 ms.”</li><li><b>SLO</b> (objective): the internal target. “99.9% over 30 days.”</li><li><b>SLA</b> (agreement): the external, contractual promise, usually looser than the SLO, with refunds if broken. “99.5% or you get service credits.”</li></ul>', 'Set the SLO tighter than the SLA so you notice trouble before you owe customers money.'],
          metrics: { SLI: 'good / total', SLO: '99.9%', SLA: '99.5%' }
        },
        {
          title: 'Dependencies in series multiply',
          short: 'Series',
          tag: 'Math',
          text: ['A request needs the load balancer <b>and</b> the app server <b>and</b> the database. If each is 99.9% available, the chain is 0.999 × 0.999 × 0.999 ≈ <b>99.7%</b>.', 'Every hard dependency you add lowers your ceiling. A service with 10 critical dependencies at 99.9% each tops out around 99.0%, about 7 hours of downtime a month.'],
          sub: { lb: '99.9%', app1: '99.9%', dbp: '99.9%' },
          code: 'A_series = A1 × A2 × A3\n        = 0.999³ ≈ 0.997  (99.7%)',
          metrics: { 'Each component': '99.9%', 'Whole chain': { value: '99.7%', tone: 'warn' } }
        },
        {
          title: 'Redundancy in parallel adds nines',
          short: 'Parallel',
          tag: 'Math',
          text: ['Now run two app servers, either of which can serve traffic. The tier is down only if <b>both</b> fail at once: 1 − (0.001 × 0.001) = <b>99.9999%</b>.', 'This assumes failures are <em>independent</em>. Two servers in the same rack, on the same power feed, running the same buggy release, are not independent. Spread replicas across racks, availability zones and deploy waves.'],
          show: ['user', 'lb', 'app1', 'app2', 'dbp'],
          edges: [['user', 'lb'], ['lb', 'app1'], ['lb', 'app2'], ['app1', 'dbp'], ['app2', 'dbp']],
          sub: { app2: '99.9%' },
          code: 'A_parallel = 1 − (1 − A)^n\n           = 1 − 0.001² = 0.999999',
          metrics: { 'One server': '99.9%', 'Two in parallel': { value: '99.9999%', tone: 'ok' } }
        },
        {
          title: 'Failover in action',
          short: 'Failover',
          tag: 'Failure',
          text: ['Server A crashes. The load balancer’s <b>health checks</b> (say, <code>GET /healthz</code> every 5 s, unhealthy after 2 failures) notice within ~10 seconds and stop routing to it. All traffic flows to B.', 'B must have the <b>capacity</b> to absorb A’s share. Running each server at 80% means the survivor would need 160%. That is why N+1 (or N+2) capacity planning matters.'],
          status: { app1: 'down' },
          metrics: { 'Detection': '~10 s', 'Serving from': 'B only', 'B load': { value: '2× normal', tone: 'warn' } },
          flows: [['lb', 'app1', 'health?', 'err'], ['user', 'lb', 'GET'], ['lb', 'app2', 'route'], ['app2', 'lb', '200', 'res'], ['lb', 'user', '200', 'res']]
        },
        {
          title: 'The database is the hard part',
          short: 'DB failover',
          tag: 'Failure',
          text: ['Stateless servers are easy to duplicate. The database holds <b>state</b>, so its redundancy is harder. A standby replica continuously receives the primary’s changes.', 'When the primary dies, a failover process <b>promotes the replica</b> and repoints the apps. Typical failover takes 30 s – 2 min. Any writes not yet replicated (with asynchronous replication) can be lost. More in the Databases module.'],
          show: ['user', 'lb', 'app1', 'app2', 'dbp', 'dbr'],
          edges: [['user', 'lb'], ['lb', 'app1'], ['lb', 'app2'], ['app1', 'dbr'], ['app2', 'dbr'], ['dbp', 'dbr', 'replication', 'dashed']],
          status: { dbp: 'down', dbr: 'ok' },
          sub: { dbr: 'promoted → primary' },
          metrics: { 'Failover time': '30–120 s', 'Data at risk': { value: 'last ~1 s of writes', tone: 'warn' } },
          flows: [['app2', 'dbr', 'INSERT', 'write'], ['dbr', 'app2', 'ok', 'res']]
        },
        {
          title: 'MTBF and MTTR',
          short: 'MTTR',
          tag: 'Math',
          text: ['Availability ≈ <b>MTBF ÷ (MTBF + MTTR)</b>: mean time between failures over the whole cycle including mean time to recover.', 'A system that fails once a month (MTBF ≈ 720 h) and takes 4 hours to recover is 99.45% available. Cut recovery to 5 minutes and it is 99.99%, with <em>the same failure rate</em>. Fast detection, automated failover, quick rollbacks and good runbooks often buy more nines than preventing failures does.'],
          status: {},
          sub: { dbr: null },
          code: '720 / (720 + 4)      ≈ 99.45%\n720 / (720 + 0.083)  ≈ 99.99%',
          metrics: { MTBF: '720 h', 'MTTR 4 h': { value: '99.45%', tone: 'warn' }, 'MTTR 5 min': { value: '99.99%', tone: 'ok' } }
        },
        {
          title: 'Error budgets',
          short: 'Budgets',
          tag: 'Concept',
          text: ['An SLO of 99.9% means 0.1% of requests <em>may</em> fail. That is the <b>error budget</b>: about 43 minutes a month.', 'Teams spend the budget on risky things such as deploys, migrations and experiments. If the budget is healthy, ship faster. If it is exhausted, freeze features and invest in reliability. It turns “reliability vs velocity” from an argument into a number.'],
          metrics: { SLO: '99.9%', 'Budget / month': '43 min', 'Used so far': { value: '31 min', tone: 'warn' } }
        },
        {
          title: 'Availability ≠ reliability ≠ durability',
          short: 'Durability',
          tag: 'Concept',
          text: ['Three related but different promises:', '<ul><li><b>Availability</b>: can I use it right now?</li><li><b>Reliability</b>: does it do the right thing (no wrong answers, no corrupt data) over time?</li><li><b>Durability</b>: once you said “saved”, is the data still there years later? S3 advertises 11 nines (99.999999999%) of durability but “only” 99.99% availability.</li></ul>', 'A system can be down for an hour (availability hit) without losing a byte (durability intact), and that trade is usually the right one.'],
          metrics: { 'S3 durability': '11 nines', 'S3 availability': '99.99%' }
        }
      ],
      quiz: [
        { q: 'Roughly how much downtime per month does 99.95% allow?', options: ['~2 minutes', '~22 minutes', '~3.6 hours', '~1 day'], answer: 1, why: '0.05% of ~43,800 minutes ≈ 22 minutes.' },
        { q: 'Three components in series, each 99.9% available. Overall availability?', options: ['99.9%', '≈ 99.7%', '≈ 99.99%', '≈ 97%'], answer: 1, why: '0.999³ ≈ 0.997.' },
        { q: 'Two independent servers each 99% available, either can serve. Tier availability?', options: ['98%', '99%', '99.99%', '99.5%'], answer: 2, why: '1 − 0.01² = 0.9999.' },
        { q: 'Which change raises availability without changing how often things fail?', options: ['Lowering MTTR with automated failover', 'Adding more features', 'Raising the SLA', 'Increasing the error budget'], answer: 0, why: 'Availability ≈ MTBF/(MTBF+MTTR): faster recovery directly increases it.' },
        { q: 'What is the relationship between SLO and SLA, usually?', options: ['They are identical', 'The SLO (internal target) is stricter than the SLA (external promise)', 'The SLA is stricter than the SLO', 'SLOs are only for databases'], answer: 1, why: 'A stricter internal target gives early warning before contractual penalties kick in.' }
      ]
    }
  ]
});
