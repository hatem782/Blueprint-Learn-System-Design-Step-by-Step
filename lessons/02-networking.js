SD.module({
  id: 'networking',
  order: 2,
  title: 'Networking & APIs',
  icon: 'globe',
  color: '#0e9aa7',
  summary: 'How bytes actually move between clients and servers: DNS, TCP and UDP, the evolution of HTTP, API styles, real-time push and CDNs, with the trade-offs behind each.',
  glossary: [
    { term: 'DNS resolver', def: 'A recursive server (ISP, 1.1.1.1, 8.8.8.8) that walks the DNS hierarchy on a client’s behalf and caches the answers.' },
    { term: 'Authoritative name server', def: 'The server that holds the real records for a zone (e.g. Route 53, Cloudflare DNS) and gives the final answer.' },
    { term: 'TTL', def: 'Time to live: how many seconds a DNS answer (or cached HTTP object) may be reused before it must be fetched again.' },
    { term: 'Anycast', def: 'Announcing the same IP address from many locations via BGP, so packets are routed to the nearest one.' },
    { term: 'Three-way handshake', def: 'TCP connection setup: SYN, SYN-ACK, ACK. Costs one round trip before data flows.' },
    { term: 'Head-of-line blocking', def: 'When one lost or slow item at the front of an ordered queue holds up everything behind it.' },
    { term: 'Congestion window (cwnd)', def: 'TCP’s sender-side limit on unacknowledged bytes in flight, grown and shrunk to avoid overloading the network.' },
    { term: 'QUIC', def: 'A transport protocol over UDP with built-in TLS 1.3, independent streams and connection migration. HTTP/3 runs on it.' },
    { term: 'Idempotent', def: 'An operation that has the same effect whether applied once or many times (PUT, DELETE, GET). Safe to retry.' },
    { term: 'gRPC', def: 'An RPC framework using Protocol Buffers over HTTP/2, with generated clients and support for streaming.' },
    { term: 'N+1 problem', def: 'Fetching a list with one query, then issuing one more query per item: 1 + N round trips instead of 2.' },
    { term: 'Cursor pagination', def: 'Paging by an opaque pointer to the last item seen (e.g. WHERE id &lt; 9812) instead of an offset; stable and fast on large tables.' },
    { term: 'WebSocket', def: 'A full-duplex, long-lived connection upgraded from HTTP, letting either side send messages at any time.' },
    { term: 'Server-Sent Events', def: 'A one-way stream of text events from server to browser over a normal HTTP response, with automatic reconnect.' },
    { term: 'Origin shield', def: 'A designated mid-tier CDN cache that all edges consult before the origin, collapsing duplicate misses.' }
  ],
  lessons: [
    /* ------------------------------------------------------------------ */
    {
      id: 'dns-deep-dive',
      title: 'DNS in depth',
      summary: 'How a name becomes an address: the resolver, the hierarchy, record types, caching, and how big sites use DNS for routing and failover.',
      minutes: 13,
      level: 'Intermediate',
      objectives: ['Walk a cold lookup through root, TLD and authoritative servers', 'Distinguish recursive from iterative resolution', 'Pick the right record type (A, AAAA, CNAME, MX, NS, TXT)', 'Reason about TTLs for caching and failover', 'Explain GeoDNS, latency routing and anycast'],
      tags: ['dns', 'ttl', 'geodns', 'anycast', 'failover'],
      nodes: {
        browser: { label: 'Browser', icon: 'browser', x: 90, y: 280 },
        euser: { label: 'EU user', icon: 'user', x: 90, y: 460 },
        resolver: { label: 'Recursive resolver', icon: 'dns', x: 330, y: 280, sub: 'ISP / 1.1.1.1' },
        root: { label: 'Root servers', icon: 'globe', x: 640, y: 80, sub: '13 names, anycast' },
        tld: { label: '.com TLD', icon: 'dns', x: 640, y: 200, sub: 'Verisign' },
        auth: { label: 'Authoritative NS', icon: 'dns', x: 640, y: 320, sub: 'Route 53' },
        lbUs: { label: 'US load balancer', icon: 'lb', x: 880, y: 320, sub: '203.0.113.10' },
        lbEu: { label: 'EU load balancer', icon: 'lb', x: 880, y: 460, sub: '198.51.100.7' }
      },
      steps: [
        {
          title: 'A name needs an address',
          short: 'The ask',
          tag: 'Concept',
          text: ['The browser wants <code>shop.example.com</code>. It first checks its own cache, then the OS resolver cache (and <code>/etc/hosts</code>). On a miss the OS’s small <b>stub resolver</b> sends one UDP packet to port 53 of a <b>recursive resolver</b>: your ISP’s, your company’s, or a public one like 1.1.1.1 or 8.8.8.8.', 'The stub asks one question and expects one final answer. All the legwork happens inside the recursive resolver.'],
          show: ['browser', 'resolver'],
          edges: [['browser', 'resolver', 'UDP :53']],
          metrics: { Elapsed: '0 ms', 'Cache': 'browser + OS miss' },
          flows: [['browser', 'resolver', 'A shop.example.com?']]
        },
        {
          title: 'Ask the root',
          short: 'Root',
          tag: 'Concept',
          text: ['The resolver’s cache is cold too. It starts at the top: one of the <b>13 root server names</b> (a.root-servers.net … m.root-servers.net), which are really hundreds of anycast instances worldwide.', 'The root does not know <code>shop.example.com</code>. It replies with a <b>referral</b>: “I don’t know, but here are the name servers for <code>.com</code>.” Resolvers ship with the root IPs built in (the “root hints”).'],
          add: ['root'],
          addEdges: [['resolver', 'root', '', 'dashed']],
          highlight: ['resolver', 'root'],
          metrics: { Elapsed: '15 ms', 'Answer': 'referral → .com NS' },
          flows: [['resolver', 'root', 'shop.example.com?'], ['root', 'resolver', 'ask .com NS', 'res']]
        },
        {
          title: 'Ask the TLD',
          short: 'TLD',
          tag: 'Concept',
          text: ['Next, the <code>.com</code> top-level domain servers, run by Verisign. They don’t hold every record for every .com domain, only the <b>delegation</b>: which name servers are authoritative for <code>example.com</code>. These NS records are set at your registrar.', 'Another referral. In practice the resolver caches .com’s NS for days (TTL 172,800 s), so this step is almost always skipped.'],
          add: ['tld'],
          addEdges: [['resolver', 'tld', '', 'dashed']],
          highlight: ['resolver', 'tld'],
          metrics: { Elapsed: '35 ms', 'Answer': 'referral → ns-1.awsdns' },
          flows: [['resolver', 'tld', 'example.com?'], ['tld', 'resolver', 'NS ns-1.awsdns…', 'res']]
        },
        {
          title: 'The authoritative answer',
          short: 'Authoritative',
          tag: 'Concept',
          text: ['Finally the resolver asks the domain’s <b>authoritative name server</b> (Route 53, Cloudflare, NS1…). This server owns the zone and returns the real answer with the <code>AA</code> (authoritative answer) flag set: <code>shop.example.com A 203.0.113.10, TTL 60</code>.', 'The resolver caches it and hands it back to the stub. A fully cold lookup cost three or four round trips; typical cold times are 20–120 ms.'],
          add: ['auth', 'lbUs'],
          addEdges: [['resolver', 'auth', '', 'dashed'], ['browser', 'lbUs', 'HTTPS', 'dashed']],
          highlight: ['resolver', 'auth'],
          metrics: { Elapsed: '60 ms', 'Answer': { value: '203.0.113.10', tone: 'ok' }, TTL: '60 s' },
          flows: [['resolver', 'auth', 'A shop.example.com?'], ['auth', 'resolver', '203.0.113.10', 'res'], ['resolver', 'browser', '203.0.113.10', 'res'], ['browser', 'lbUs', 'TCP SYN']]
        },
        {
          title: 'Recursive vs iterative',
          short: 'Recursion',
          tag: 'Concept',
          text: ['Two kinds of query happened:', '<ul><li><b>Recursive</b> (browser → resolver): “give me the final answer, do whatever it takes.” The stub sets the RD (recursion desired) bit.</li><li><b>Iterative</b> (resolver → root/TLD/authoritative): each server answers only what it knows, usually a referral, and the resolver follows the chain itself.</li></ul>', 'Root and TLD servers refuse recursion: doing everyone’s legwork would make them a huge, attackable bottleneck. Pushing the work and the caching to millions of resolvers is what lets DNS scale to the whole internet.'],
          highlight: ['resolver'],
          metrics: { 'Stub → resolver': 'recursive', 'Resolver → servers': 'iterative' },
          flows: [['browser', 'resolver', 'recursive', 'req'], [['resolver', 'root', 'iterative'], ['resolver', 'tld', 'iterative'], ['resolver', 'auth', 'iterative']]]
        },
        {
          title: 'Record types you must know',
          short: 'Records',
          tag: 'Concept',
          text: ['A zone is a set of typed records:', '<table><tr><th>Type</th><th>Meaning</th></tr><tr><td>A / AAAA</td><td>name → IPv4 / IPv6 address</td></tr><tr><td>CNAME</td><td>alias to another name (resolve that instead)</td></tr><tr><td>MX</td><td>mail servers for the domain, with priority</td></tr><tr><td>NS</td><td>which servers are authoritative for a zone</td></tr><tr><td>TXT</td><td>free text: SPF, DKIM, domain-ownership proofs</td></tr></table>', 'A CNAME cannot sit at the zone apex (<code>example.com</code> itself) because the apex must also hold NS and SOA records. Providers work around it with ALIAS/ANAME records, flattened server-side.'],
          highlight: ['auth'],
          code: 'example.com.        NS     ns-1.awsdns-01.org.\nexample.com.        MX 10  mail.example.com.\nexample.com.        TXT    "v=spf1 include:_spf.google.com ~all"\nshop.example.com.   A      203.0.113.10\nshop.example.com.   AAAA   2001:db8::10\nwww.example.com.    CNAME  shop.example.com.',
          metrics: null
        },
        {
          title: 'TTL and caching: the real scaling trick',
          short: 'TTL',
          tag: 'Trade-off',
          text: ['Every answer carries a <b>TTL</b>. While it lasts, the resolver answers from memory in under 1 ms, and the authoritative server never sees the query. A popular resolver serves well over 90% of queries from cache.', 'The TTL is a dial between two costs:', '<ul><li><b>Long TTL</b> (1 h – 1 day): fewer lookups, lower latency, cheap, but changes take hours to propagate.</li><li><b>Short TTL</b> (30–60 s): fast changes and failover, but more queries, more latency on misses and a bigger DNS bill.</li></ul>'],
          sub: { resolver: 'cached, TTL 47 s left' },
          highlight: ['resolver'],
          note: 'Before a migration, lower the TTL a day in advance (so the old long TTL expires everywhere), switch, then raise it again.',
          metrics: { 'Cache hit': { value: '< 1 ms', tone: 'ok' }, 'Cold lookup': { value: '20–120 ms', tone: 'warn' } },
          flows: [['browser', 'resolver', 'A shop?'], ['resolver', 'browser', 'cached answer', 'res']],
          deep: 'Resolvers also cache failures: an NXDOMAIN is kept for the SOA record’s negative TTL. Publishing a brand-new hostname that somebody looked up a minute earlier can appear “not to work” until that negative cache expires.'
        },
        {
          title: 'GeoDNS and latency-based routing',
          short: 'GeoDNS',
          tag: 'Design',
          text: ['The authoritative server doesn’t have to give everyone the same answer. With <b>GeoDNS</b> or <b>latency-based routing</b> (Route 53, NS1, Cloudflare), it looks at where the query came from and returns the closest healthy region: US users get the US load balancer, EU users the EU one.', 'It only sees the <em>resolver’s</em> IP, not the user’s. A user in Paris using a resolver in Virginia would be sent to the US. The <b>EDNS Client Subnet</b> extension passes a truncated client prefix (e.g. /24) so the server can decide better.'],
          add: ['euser', 'lbEu'],
          addEdges: [['euser', 'resolver', '', 'dashed'], ['euser', 'lbEu', 'HTTPS', 'dashed']],
          sub: { resolver: null },
          highlight: ['auth', 'lbUs', 'lbEu'],
          metrics: { 'US user →': '203.0.113.10', 'EU user →': '198.51.100.7', 'RTT saved': { value: '~90 ms', tone: 'ok' } },
          flows: [['euser', 'resolver', 'A shop?'], ['resolver', 'auth', 'from EU subnet'], ['auth', 'resolver', '198.51.100.7', 'res'], ['resolver', 'euser', '198.51.100.7', 'res'], ['euser', 'lbEu', 'HTTPS']]
        },
        {
          title: 'DNS failover',
          short: 'Failover',
          tag: 'Failure',
          text: ['The US region goes down. The DNS provider’s <b>health checks</b> (an HTTP probe every 10–30 s from several locations) mark it unhealthy, and the authoritative server starts answering US users with the EU address.', 'But clients holding the old answer keep trying the dead IP until their TTL expires, and some resolvers and apps (old JVMs, mobile SDKs) cache longer than the TTL says. Real failover time is detection + TTL + misbehaving caches: often 1–5 minutes with a 60 s TTL.'],
          status: { lbUs: 'down', lbEu: 'ok' },
          metrics: { Detection: '30 s', TTL: '60 s', 'Real failover': { value: '1–5 min', tone: 'warn' } },
          flows: [['browser', 'lbUs', 'cached IP', 'err'], ['browser', 'resolver', 'A shop? (TTL out)'], ['auth', 'resolver', '198.51.100.7', 'res'], ['resolver', 'browser', 'EU address', 'res'], ['browser', 'lbEu', 'HTTPS']],
          note: 'DNS failover is coarse and slow. Use it to steer between regions; use load balancers for fast failover inside a region.'
        },
        {
          title: 'Anycast: one IP, many places',
          short: 'Anycast',
          tag: 'Deep dive',
          text: ['With <b>anycast</b>, the same IP prefix is announced over BGP from dozens of locations. Internet routing naturally delivers each packet to the topologically nearest one. That is how 1.1.1.1 and the root servers are “everywhere” at once.', 'Anycast also absorbs DDoS attacks (traffic spreads across all sites) and fails over fast: if a site withdraws its route, packets flow to the next site in seconds, with no TTL to wait for. It suits short UDP exchanges like DNS best; CDNs also run TCP over anycast because routes rarely flap mid-connection.'],
          status: {},
          sub: { resolver: 'anycast 1.1.1.1', root: '1,700+ instances' },
          highlight: ['resolver', 'root'],
          metrics: { 'Root instances': '1,700+', 'Failover': { value: 'seconds (BGP)', tone: 'ok' } },
          flows: [[['browser', 'resolver', 'nearest site'], ['euser', 'resolver', 'nearest site']]]
        },
        {
          title: 'DNS in a design interview',
          short: 'Takeaways',
          tag: 'Concept',
          text: ['<ul><li>DNS is a <b>globally cached, eventually consistent</b> database; changes propagate at TTL speed.</li><li>It is your first load balancer: GeoDNS and weighted records spread traffic across regions.</li><li>It is a dependency: if your authoritative provider is down, nobody can find you (the 2016 Dyn attack took out Twitter, GitHub and Netflix). Big sites use two providers.</li><li>Prefer anycast and load balancers for fast failover; DNS for coarse steering.</li></ul>'],
          sub: { resolver: null, root: null },
          highlight: [],
          metrics: { 'Typical TTL': '60–300 s', 'Providers': '2 for HA' }
        }
      ],
      quiz: [
        { q: 'Which server returns the final A record for <code>shop.example.com</code>?', options: ['A root server', 'The .com TLD server', 'The domain’s authoritative name server', 'The browser’s stub resolver'], answer: 2, why: 'Root and TLD servers only return referrals; the authoritative server owns the zone and gives the answer.' },
        { q: 'You plan to move a site to new IPs tomorrow. The A record has a TTL of 86,400 s. What should you do first?', options: ['Nothing, DNS updates instantly', 'Lower the TTL now so that by tomorrow caches expire quickly', 'Raise the TTL', 'Delete the NS records'], answer: 1, why: 'Caches may hold the old record for a full day; lowering the TTL in advance shrinks that window before the switch.' },
        { q: 'Why can GeoDNS send a user to the wrong region?', options: ['DNS has no location information at all', 'It sees the resolver’s IP, which may be far from the user', 'Anycast overrides it', 'TTLs are too short'], answer: 1, why: 'Without EDNS Client Subnet, the authoritative server only knows the recursive resolver’s location.' },
        { q: 'Which record type would hold a domain-verification token or SPF policy?', options: ['MX', 'CNAME', 'TXT', 'AAAA'], answer: 2, why: 'TXT records carry arbitrary text and are used for SPF, DKIM and ownership proofs.' },
        { q: 'Why does anycast fail over faster than DNS failover?', options: ['It uses TCP', 'Routing changes take effect in seconds; there is no cached answer with a TTL to wait out', 'It has shorter TTLs', 'It uses GeoDNS'], answer: 1, why: 'When a site withdraws its BGP route, packets go to the next site immediately; clients keep the same IP.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'tcp-udp',
      title: 'TCP vs UDP',
      summary: 'What TCP’s reliability actually costs, why ordered delivery causes head-of-line blocking, and when bare UDP is the better tool.',
      minutes: 13,
      level: 'Intermediate',
      objectives: ['Explain ports, sockets and the 4-tuple', 'Describe the handshake, ACKs, retransmission and ordering', 'Contrast flow control with congestion control', 'Explain head-of-line blocking', 'Choose UDP or TCP for a workload'],
      tags: ['tcp', 'udp', 'quic', 'congestion control', 'sockets'],
      nodes: {
        client: { label: 'Client', icon: 'browser', x: 90, y: 150, sub: '10.0.0.5:51544' },
        router: { label: 'Router', icon: 'cluster', x: 340, y: 280, sub: 'shared link' },
        server: { label: 'Server', icon: 'server', x: 600, y: 150, sub: ':443 listening' },
        game: { label: 'Game client', icon: 'mobile', x: 90, y: 420 },
        gsrv: { label: 'Game server', icon: 'server', x: 600, y: 420, sub: 'UDP :7777' },
        app: { label: 'App process', icon: 'service', x: 860, y: 150, sub: 'reads the socket' }
      },
      steps: [
        {
          title: 'Ports and sockets',
          short: 'Sockets',
          tag: 'Concept',
          text: ['IP gets a packet to a <b>machine</b>. A <b>port</b> (0–65535) gets it to a <b>process</b>. A server listens on a well-known port (443 for HTTPS, 53 for DNS, 5432 for Postgres); the client OS picks a random <b>ephemeral port</b> (e.g. 51544).', 'A TCP connection is identified by the <b>4-tuple</b> (src IP, src port, dst IP, dst port), so one server port can hold hundreds of thousands of connections. The program sees each as a <b>socket</b>, a file descriptor it reads and writes.'],
          show: ['client', 'server', 'app'],
          edges: [['client', 'server', 'TCP'], ['server', 'app', 'socket fd', 'dashed']],
          metrics: { '4-tuple': '10.0.0.5:51544 → :443', 'Ephemeral ports': '~28k per dst' },
          deep: 'A proxy talking to one backend IP:port can run out of ephemeral ports (~28,000 by default on Linux) because each outbound connection needs a unique source port. Fixes: connection pooling, more backend IPs, widening ip_local_port_range, or reusing TIME_WAIT sockets.'
        },
        {
          title: 'The three-way handshake',
          short: 'Handshake',
          tag: 'Concept',
          text: ['TCP is <b>connection-oriented</b>. Before data, both sides agree on starting sequence numbers: <code>SYN</code> → <code>SYN-ACK</code> → <code>ACK</code>. That costs <b>one round trip</b>; add TLS and it’s two.', 'At 80 ms RTT (New York ↔ London), a fresh HTTPS connection spends 160 ms before the first request byte. This is why connection reuse and pooling matter so much.'],
          highlight: ['client', 'server'],
          metrics: { RTT: '80 ms', 'TCP setup': '1 RTT', 'TCP + TLS 1.3': { value: '160 ms', tone: 'warn' } },
          flows: [['client', 'server', 'SYN seq=100'], ['server', 'client', 'SYN-ACK seq=300', 'res'], ['client', 'server', 'ACK 301']]
        },
        {
          title: 'Reliability: ACKs and retransmission',
          short: 'Reliability',
          tag: 'Concept',
          text: ['IP drops packets all the time: full router queues, Wi-Fi interference. TCP numbers every byte and the receiver <b>acknowledges</b> what it got. Anything not ACKed within the retransmission timeout (RTO, ≥200 ms on Linux), or reported missing by three duplicate ACKs (“fast retransmit”), is sent again.', 'The application never sees the loss, only a delay. That is the deal: <b>TCP turns loss into latency</b>.'],
          add: ['router'],
          edges: [['client', 'router'], ['router', 'server'], ['server', 'app', 'socket fd', 'dashed']],
          status: { router: 'hot' },
          metrics: { 'Packet loss': { value: '1%', tone: 'warn' }, 'Retransmit cost': '≥ 1 RTT' },
          flows: [['client', 'router', 'seg 1-1460'], ['router', 'server', 'seg 1-1460'], ['client', 'router', 'seg 1461-2920', 'err'], ['server', 'client', 'dup ACK 1461', 'res'], ['client', 'server', 'resend 1461', 'req']]
        },
        {
          title: 'Ordering: a byte stream, not messages',
          short: 'Ordering',
          tag: 'Concept',
          text: ['TCP delivers a single <b>ordered byte stream</b>. If segment 3 arrives before segment 2, the kernel holds 3 in a buffer until 2 shows up, then releases both in order.', 'It has no idea where your messages start and end: one <code>write()</code> may arrive as two <code>read()</code>s or be merged with the next. Protocols on top (HTTP, gRPC, Redis RESP) add their own framing such as length prefixes or delimiters.'],
          status: {},
          sub: { app: 'waits for seg 2' },
          highlight: ['server', 'app'],
          metrics: { Delivery: 'in order', Boundaries: { value: 'none', tone: 'warn' } },
          flows: [['router', 'server', 'seg 3'], ['router', 'server', 'seg 2 (late)'], ['server', 'app', 'bytes 1-2-3', 'data']]
        },
        {
          title: 'Flow control: don’t drown the receiver',
          short: 'Flow ctrl',
          tag: 'Concept',
          text: ['If the app reads slowly, the kernel’s receive buffer fills. Every ACK carries a <b>receive window</b> (rwnd): “I have 64 KB free.” The sender never has more unacknowledged data in flight than that.', 'When the window hits zero, the sender stops. This is end-to-end <b>backpressure</b>: a slow consumer automatically slows the producer, and it’s why one stuck reader can stall a whole pipeline.'],
          status: { app: 'slow' },
          sub: { app: 'busy, buffer full' },
          metrics: { rwnd: { value: '0 KB', tone: 'bad' }, Sender: 'paused' },
          flows: [['server', 'client', 'ACK, rwnd=0', 'res'], ['client', 'server', 'window probe']]
        },
        {
          title: 'Congestion control: don’t drown the network',
          short: 'Congestion',
          tag: 'Deep dive',
          text: ['Flow control protects the receiver; <b>congestion control</b> protects the shared network in between. The sender keeps a <b>congestion window</b> (cwnd): it starts small (10 segments ≈ 14 KB), doubles every RTT in <b>slow start</b>, and backs off when it sees loss (Reno, CUBIC) or rising delay (BBR).', 'Consequence: a brand-new connection can’t use a fat pipe immediately. Sending 1 MB on a fresh connection at 80 ms RTT takes ~6 round trips, about 0.5 s, even on gigabit fibre. Warm, reused connections are much faster.'],
          status: { router: 'hot' },
          sub: { app: null, router: 'queue 90% full' },
          metrics: { 'Initial cwnd': '10 × 1460 B', '1 MB on cold conn': { value: '~6 RTT', tone: 'warn' }, Algorithm: 'CUBIC / BBR' },
          flows: [['client', 'router', 'cwnd 10'], ['client', 'router', 'cwnd 20'], ['client', 'router', 'cwnd 40'], ['router', 'client', 'drop → halve', 'err']]
        },
        {
          title: 'Head-of-line blocking',
          short: 'HOL',
          tag: 'Pitfall',
          text: ['Because TCP is one ordered stream, a single lost segment blocks <b>everything behind it</b>, even data that has already arrived and belongs to unrelated requests.', 'If a page multiplexes 30 images over one TCP connection (HTTP/2) and one packet of image #1 is lost, images #2–30 wait in the kernel buffer for a retransmit. At 2% loss on mobile, this can make one connection slower than six.'],
          status: { router: 'hot', app: 'slow' },
          sub: { router: null, app: 'blocked by seg 7' },
          metrics: { 'Lost': 'seg 7 (image 1)', 'Blocked': { value: 'images 2–30', tone: 'bad' } },
          flows: [['client', 'router', 'seg 7', 'err'], [['router', 'server', 'seg 8'], ['router', 'server', 'seg 9'], ['router', 'server', 'seg 10']], ['client', 'server', 'resend seg 7'], ['server', 'app', 'finally 7-10', 'data']]
        },
        {
          title: 'UDP: just datagrams',
          short: 'UDP',
          tag: 'Concept',
          text: ['UDP is a thin layer over IP: an 8-byte header with ports, length and checksum. <b>No handshake, no ACKs, no retransmission, no ordering, no congestion control.</b> Each datagram arrives once, or not at all, possibly out of order.', 'That sounds worse, but it means the <b>application decides</b> what to do about loss. A game sending player positions 60 times a second doesn’t want a stale position retransmitted; it wants the next one.'],
          show: ['client', 'router', 'server', 'game', 'gsrv'],
          edges: [['client', 'router'], ['router', 'server'], ['game', 'gsrv', 'UDP', 'dashed']],
          status: {},
          sub: { app: null },
          highlight: ['game', 'gsrv'],
          metrics: { 'Header': '8 B (TCP: 20+)', 'Setup': { value: '0 RTT', tone: 'ok' } },
          flows: [['game', 'gsrv', 'pos t=101'], ['game', 'gsrv', 'pos t=102', 'err'], ['game', 'gsrv', 'pos t=103'], ['gsrv', 'game', 'state t=103', 'res']]
        },
        {
          title: 'When UDP wins',
          short: 'Use cases',
          tag: 'Trade-off',
          text: ['UDP is the right choice when <b>fresh beats complete</b> or setup cost dominates:', '<ul><li><b>Real-time media</b> (WebRTC, Zoom, VoIP): a late audio frame is useless; conceal the gap and move on.</li><li><b>Games</b>: positions are superseded every 16 ms.</li><li><b>DNS</b>: one question, one answer; a retry after 1 s beats a handshake every time.</li><li><b>Telemetry</b> (StatsD): losing 0.1% of metrics is fine.</li><li><b>New transports</b>: QUIC builds its own reliability on UDP.</li></ul>', 'Keep TCP for anything that must be complete and ordered: APIs, file transfer, database protocols.'],
          highlight: ['gsrv'],
          metrics: { 'Voice budget': '150 ms mouth-to-ear', 'Game tick': '16 ms' },
          flows: [[['game', 'gsrv', 'input'], ['gsrv', 'game', 'snapshot', 'res']]]
        },
        {
          title: 'QUIC: reliability without HOL',
          short: 'QUIC',
          tag: 'Deep dive',
          text: ['QUIC (the transport under HTTP/3) runs in user space on top of UDP and rebuilds what TCP offers, with improvements:', '<ul><li>TLS 1.3 built in: transport + crypto handshake in <b>1 RTT</b>, 0 RTT on resumption.</li><li><b>Independent streams</b>: a lost packet only stalls the stream it belongs to.</li><li><b>Connection IDs</b> instead of the 4-tuple, so a phone switching from Wi-Fi to 5G keeps its connection.</li></ul>', 'Why on UDP instead of a new IP protocol? Middleboxes (NATs, firewalls) only pass TCP and UDP, and changing TCP means upgrading every OS kernel. UDP lets browsers and servers ship it as an ordinary library.'],
          edges: [['client', 'router'], ['router', 'server'], ['game', 'gsrv', 'UDP', 'dashed'], ['client', 'server', 'QUIC / UDP :443', 'accent']],
          highlight: ['client', 'server'],
          metrics: { Handshake: { value: '1 RTT (0 resumed)', tone: 'ok' }, 'HOL scope': 'per stream' },
          flows: [[['client', 'server', 'stream 1'], ['client', 'server', 'stream 2'], ['client', 'server', 'stream 3']], ['server', 'client', 'ACK 1,3; resend 2', 'res']]
        },
        {
          title: 'Choosing in practice',
          short: 'Choose',
          tag: 'Design',
          text: ['<table><tr><th></th><th>TCP</th><th>UDP</th></tr><tr><td>Setup</td><td>1 RTT</td><td>none</td></tr><tr><td>Delivery</td><td>reliable, ordered</td><td>best effort</td></tr><tr><td>Congestion ctl</td><td>built in</td><td>your job</td></tr><tr><td>Firewalls/NAT</td><td>pass easily</td><td>sometimes blocked</td></tr><tr><td>Used by</td><td>HTTP/1–2, SQL, SSH</td><td>DNS, RTP, games, QUIC</td></tr></table>', 'Default to TCP (or QUIC via HTTP/3). Reach for raw UDP only when you’ll own loss handling yourself and stale data is worthless.'],
          note: 'TCP converts packet loss into latency. UDP hands the loss to you. Choose based on whether late data is still useful.',
          highlight: [],
          metrics: null
        }
      ],
      quiz: [
        { q: 'What uniquely identifies a TCP connection on a server?', options: ['The destination port', 'The source IP', 'The 4-tuple: source IP, source port, destination IP, destination port', 'The process ID'], answer: 2, why: 'Many clients share port 443; the full 4-tuple distinguishes each connection.' },
        { q: 'A receiver advertises a window of 0. Which mechanism is this?', options: ['Congestion control', 'Flow control', 'Slow start', 'Fast retransmit'], answer: 1, why: 'The receive window protects the receiver’s buffer; congestion control protects the network.' },
        { q: 'Why does HTTP/2 over TCP still suffer head-of-line blocking?', options: ['HTTP/2 has no streams', 'One lost TCP segment blocks delivery of all later bytes on that connection, whichever stream they belong to', 'TCP has no retransmission', 'HTTP/2 uses UDP'], answer: 1, why: 'TCP guarantees in-order delivery of one byte stream, so all multiplexed streams wait for the missing segment.' },
        { q: 'Which workload is the best fit for raw UDP?', options: ['Uploading a 2 GB file', 'Postgres replication', 'Real-time voice chat', 'A REST API'], answer: 2, why: 'A late voice packet is useless; retransmitting it would only add delay.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'http-evolution',
      title: 'HTTP/1.1 → HTTP/2 → HTTP/3',
      summary: 'Why each HTTP version exists, what problem it fixed and which it left behind, plus the methods, status codes and caching headers every API designer uses.',
      minutes: 14,
      level: 'Intermediate',
      objectives: ['Explain keep-alive and the limits of pipelining', 'Describe HTTP/2 multiplexing and HPACK, and its TCP HOL limit', 'Explain what QUIC gives HTTP/3: 0-RTT, no cross-stream HOL, migration', 'Use methods, idempotency and status codes correctly', 'Apply Cache-Control, ETag and 304 responses'],
      tags: ['http', 'http2', 'http3', 'quic', 'caching', 'rest'],
      nodes: {
        phone: { label: 'Phone on 5G', icon: 'mobile', x: 90, y: 100 },
        browser: { label: 'Browser', icon: 'browser', x: 90, y: 280 },
        bcache: { label: 'Browser cache', icon: 'cache', x: 90, y: 460 },
        proxy: { label: 'Edge proxy', icon: 'gateway', x: 400, y: 280, sub: 'Nginx / Envoy' },
        origin: { label: 'Origin API', icon: 'server', x: 700, y: 280 },
        db: { label: 'Database', icon: 'db', x: 900, y: 450 }
      },
      steps: [
        {
          title: 'HTTP is text over a connection',
          short: 'Basics',
          tag: 'Concept',
          text: ['HTTP is a request/response protocol. HTTP/1.1 is plain text: a method, a path, headers, a blank line, an optional body. The response carries a status code, headers and a body.', 'Everything below it (TCP, TLS) is just a pipe. The design question across versions has been: <b>how do we push many requests through that pipe efficiently?</b>'],
          show: ['browser', 'proxy', 'origin'],
          edges: [['browser', 'proxy', 'HTTPS'], ['proxy', 'origin', 'HTTP']],
          code: 'GET /products/42 HTTP/1.1\nHost: shop.example.com\nAccept: application/json\n\nHTTP/1.1 200 OK\nContent-Type: application/json\nContent-Length: 312\n\n{"id":42,"name":"Desk lamp", ...}',
          metrics: { Version: 'HTTP/1.1' },
          flows: [['browser', 'proxy', 'GET /products/42'], ['proxy', 'origin', 'GET /products/42'], ['origin', 'proxy', '200 OK', 'res'], ['proxy', 'browser', '200 OK', 'res']]
        },
        {
          title: 'HTTP/1.1 keep-alive',
          short: 'Keep-alive',
          tag: 'Concept',
          text: ['HTTP/1.0 opened a new TCP connection for every request: a handshake (plus TLS) every time, and a cold congestion window every time. HTTP/1.1 made connections <b>persistent by default</b> (keep-alive): send request, read response, send the next one on the same socket.', 'Servers close idle connections after a timeout (Nginx default 75 s) to free memory and file descriptors.'],
          highlight: ['browser', 'proxy'],
          metrics: { 'HTTP/1.0': { value: '1 conn per request', tone: 'bad' }, 'HTTP/1.1': { value: 'reused conn', tone: 'ok' } },
          flows: [['browser', 'proxy', 'GET /a'], ['proxy', 'browser', '200', 'res'], ['browser', 'proxy', 'GET /b'], ['proxy', 'browser', '200', 'res']]
        },
        {
          title: 'But only one request at a time',
          short: 'Pipelining',
          tag: 'Pitfall',
          text: ['On one HTTP/1.1 connection, a request must wait for the previous response. <b>Pipelining</b> (send several requests without waiting) was specified, but responses must come back in order, so a slow response blocks the rest: application-level head-of-line blocking. Buggy proxies made it worse, and browsers never enabled it.', 'Browsers work around it by opening <b>~6 parallel connections per host</b>. Sites then used “domain sharding” (img1., img2.) and sprite sheets to squeeze more parallelism out: hacks that each cost extra handshakes.'],
          status: { origin: 'slow' },
          metrics: { 'Conns per host': '6', 'In flight per conn': { value: '1', tone: 'bad' } },
          flows: [[['browser', 'proxy', 'GET /a'], ['browser', 'proxy', 'GET /b'], ['browser', 'proxy', 'GET /c']], ['proxy', 'browser', '/a (slow)', 'err'], ['proxy', 'browser', '/b', 'res'], ['proxy', 'browser', '/c', 'res']]
        },
        {
          title: 'HTTP/2: multiplexed binary streams',
          short: 'HTTP/2',
          tag: 'Concept',
          text: ['HTTP/2 (2015) keeps the semantics (methods, headers, status codes) but changes the wire format to <b>binary frames</b>. Each request/response is a <b>stream</b> with an ID, and frames from many streams interleave on <b>one TCP connection</b>.', 'Now 100 requests can be in flight at once, a slow response no longer blocks others at the HTTP layer, and the domain-sharding hacks become counter-productive. Typical page loads drop 10–30%.'],
          status: {},
          sub: { proxy: 'h2, 100 streams' },
          edges: [['browser', 'proxy', 'h2 (one TCP conn)', 'thick'], ['proxy', 'origin', 'HTTP']],
          metrics: { Connections: '1', 'Concurrent streams': { value: '100+', tone: 'ok' } },
          flows: [[['browser', 'proxy', 'stream 1'], ['browser', 'proxy', 'stream 3'], ['browser', 'proxy', 'stream 5']], [['proxy', 'browser', 'stream 3', 'res'], ['proxy', 'browser', 'stream 1', 'res'], ['proxy', 'browser', 'stream 5', 'res']]]
        },
        {
          title: 'HPACK header compression',
          short: 'HPACK',
          tag: 'Deep dive',
          text: ['HTTP/1.1 resends the same headers (cookies, user agent, accept…) on every request, often 500–2,000 bytes. For 80 small requests that’s ~100 KB of redundant text, and with a 14 KB initial congestion window it costs several round trips.', 'HTTP/2’s <b>HPACK</b> keeps a table of previously sent headers on both ends and sends only indexes and Huffman-coded differences. Repeated headers shrink to a few bytes. (HTTP/3 uses the similar QPACK.)'],
          sub: { proxy: null },
          highlight: ['browser', 'proxy'],
          metrics: { 'Headers, 1st request': '800 B', 'Headers, repeat': { value: '~20 B', tone: 'ok' } }
        },
        {
          title: 'HTTP/2’s remaining problem: TCP',
          short: 'TCP HOL',
          tag: 'Failure',
          text: ['HTTP/2 fixed head-of-line blocking at the HTTP layer, then moved it down a layer. All streams share <b>one TCP byte stream</b>, so one lost packet stalls every stream until it is retransmitted.', 'On clean networks HTTP/2 wins comfortably. On lossy mobile links (1–2% loss), a single HTTP/2 connection can perform worse than HTTP/1.1’s six independent connections, which at least fail separately.'],
          status: { browser: 'slow' },
          metrics: { 'Packet loss': { value: '2%', tone: 'warn' }, 'Streams blocked': { value: 'all of them', tone: 'bad' } },
          flows: [['proxy', 'browser', 'packet 7 lost', 'err'], [['proxy', 'browser', 'stream 3 (held)'], ['proxy', 'browser', 'stream 5 (held)']], ['proxy', 'browser', 'retransmit 7', 'res']]
        },
        {
          title: 'HTTP/3: HTTP over QUIC',
          short: 'HTTP/3',
          tag: 'Concept',
          text: ['HTTP/3 (2022) maps HTTP onto <b>QUIC over UDP</b>. QUIC streams are independent at the transport layer, so a lost packet delays only its own stream.', 'The handshake merges transport and TLS 1.3: <b>1 RTT</b> for a new connection versus 2 for TCP + TLS 1.3, and <b>0-RTT</b> on resumption, where the request rides in the very first packet. 0-RTT data can be replayed by an attacker, so servers only accept it for idempotent requests like GET.'],
          status: {},
          edges: [['browser', 'proxy', 'h3 / QUIC (UDP)', 'thick accent'], ['proxy', 'origin', 'HTTP']],
          metrics: { 'New conn': '1 RTT', 'Resumed': { value: '0 RTT', tone: 'ok' }, 'HOL scope': 'per stream' },
          flows: [['browser', 'proxy', 'Initial + GET (0-RTT)'], [['proxy', 'browser', 'stream 1', 'res'], ['proxy', 'browser', 'stream 3', 'res']]],
          deep: 'Browsers discover HTTP/3 through the <code>Alt-Svc: h3=":443"</code> response header (or an HTTPS DNS record), then race QUIC against TCP. About 5% of networks block UDP/443, so TCP fallback is mandatory.'
        },
        {
          title: 'Connection migration',
          short: 'Migration',
          tag: 'Real world',
          text: ['A TCP connection is pinned to its 4-tuple. When a phone walks out of Wi-Fi onto 5G its IP changes, every TCP connection dies, and the app must reconnect: DNS, TCP, TLS, and lost in-flight requests.', 'QUIC identifies connections by a <b>connection ID</b>, not by IPs and ports. The phone sends the next packet from its new address with the same ID and carries on. Video calls and uploads survive the network switch.'],
          add: ['phone'],
          addEdges: [['phone', 'proxy', 'QUIC conn-id 7f3a', 'dashed accent']],
          highlight: ['phone', 'proxy'],
          sub: { phone: 'Wi-Fi → 5G' },
          metrics: { 'TCP on IP change': { value: 'reconnect', tone: 'bad' }, 'QUIC on IP change': { value: 'continues', tone: 'ok' } },
          flows: [['phone', 'proxy', 'from Wi-Fi IP'], ['phone', 'proxy', 'from 5G IP, same id'], ['proxy', 'phone', 'continues', 'res']]
        },
        {
          title: 'Methods and idempotency',
          short: 'Methods',
          tag: 'Design',
          text: ['Methods carry meaning that proxies, caches and retry logic rely on:', '<table><tr><th>Method</th><th>Safe</th><th>Idempotent</th><th>Use</th></tr><tr><td>GET / HEAD</td><td>yes</td><td>yes</td><td>read</td></tr><tr><td>PUT</td><td>no</td><td>yes</td><td>replace at a known URL</td></tr><tr><td>DELETE</td><td>no</td><td>yes</td><td>remove</td></tr><tr><td>POST</td><td>no</td><td>no</td><td>create / actions</td></tr><tr><td>PATCH</td><td>no</td><td>not guaranteed</td><td>partial update</td></tr></table>', 'Idempotent requests can be retried blindly after a timeout. For POST (e.g. “charge card”), clients send an <code>Idempotency-Key</code> header and the server stores the result, so a retry returns the original outcome instead of charging twice.'],
          remove: ['phone'],
          add: ['db'],
          addEdges: [['origin', 'db', 'SQL']],
          highlight: ['origin', 'db'],
          metrics: null,
          flows: [['browser', 'proxy', 'POST /payments'], ['proxy', 'origin', 'Idempotency-Key k1'], ['origin', 'db', 'store k1 → result', 'write'], ['origin', 'proxy', 'timeout', 'err'], ['proxy', 'origin', 'retry, key k1'], ['origin', 'proxy', 'same result', 'res']]
        },
        {
          title: 'Status codes that matter',
          short: 'Status',
          tag: 'Concept',
          text: ['<ul><li><b>2xx</b> success: 200 OK, 201 Created (+ Location), 204 No Content.</li><li><b>3xx</b> redirection: 301/308 permanent, 302/307 temporary, <b>304 Not Modified</b> (use your cached copy).</li><li><b>4xx</b> client error, don’t retry unchanged: 400, 401 (who are you?), 403 (not allowed), 404, 409 conflict, 422, <b>429 Too Many Requests</b> (+ Retry-After).</li><li><b>5xx</b> server error, may retry with backoff: 500, 502 Bad Gateway, 503 Unavailable, 504 Gateway Timeout.</li></ul>', 'The split matters operationally: clients retry 5xx and 429, not 4xx, and SLOs usually count only 5xx as failures.'],
          status: { origin: 'down' },
          metrics: { 'From proxy when origin dies': { value: '502 / 504', tone: 'bad' } },
          flows: [['browser', 'proxy', 'GET /cart'], ['proxy', 'origin', 'GET /cart', 'err'], ['proxy', 'browser', '502 Bad Gateway', 'err']]
        },
        {
          title: 'Caching headers',
          short: 'Caching',
          tag: 'Design',
          text: ['HTTP has caching built in, and every browser and CDN obeys it:', '<ul><li><code>Cache-Control: max-age=31536000, immutable</code> for fingerprinted assets (<code>app.3f9a.js</code>): cache for a year, never revalidate.</li><li><code>Cache-Control: no-cache</code> means “store it but revalidate every time”; <code>no-store</code> means never store (bank pages).</li><li><code>private</code> (browser only) vs <code>public</code> / <code>s-maxage</code> (shared caches like CDNs).</li><li><b>Validators</b>: the server sends an <code>ETag</code>; the client later sends <code>If-None-Match</code>, and if unchanged gets a body-less <b>304</b>.</li></ul>'],
          add: ['bcache'],
          addEdges: [['browser', 'bcache', '', 'dashed']],
          status: {},
          highlight: ['bcache', 'proxy'],
          metrics: { '200 body': '48 KB', '304 reply': { value: '~200 B', tone: 'ok' } },
          flows: [['browser', 'bcache', 'ETag "v7"?'], ['browser', 'proxy', 'If-None-Match "v7"'], ['proxy', 'browser', '304 Not Modified', 'res'], ['browser', 'bcache', 'reuse body', 'read']]
        },
        {
          title: 'Which version, when?',
          short: 'Summary',
          tag: 'Trade-off',
          text: ['<table><tr><th></th><th>1.1</th><th>2</th><th>3</th></tr><tr><td>Transport</td><td>TCP</td><td>TCP</td><td>QUIC/UDP</td></tr><tr><td>Concurrency</td><td>1 per conn</td><td>multiplexed</td><td>multiplexed</td></tr><tr><td>HOL blocking</td><td>HTTP + TCP</td><td>TCP</td><td>per stream</td></tr><tr><td>Handshake (TLS 1.3)</td><td>2 RTT</td><td>2 RTT</td><td>1 / 0 RTT</td></tr></table>', 'In practice: terminate HTTP/2 and HTTP/3 at the edge (CDN, load balancer) for users, and use HTTP/1.1 or HTTP/2 inside the datacenter, where loss is rare and connections are long-lived and pooled.'],
          note: 'Each version kept HTTP’s meaning and changed only how requests share the wire.',
          highlight: [],
          metrics: null
        }
      ],
      quiz: [
        { q: 'What problem did HTTP/2 multiplexing solve?', options: ['TCP packet loss', 'Only one outstanding request per connection in HTTP/1.1', 'DNS latency', 'Lack of encryption'], answer: 1, why: 'Interleaved streams let many requests share one connection without waiting for each other at the HTTP layer.' },
        { q: 'Why can HTTP/2 perform worse than HTTP/1.1 on a lossy network?', options: ['HPACK is slow', 'All streams share one TCP connection, so one lost packet stalls them all', 'HTTP/2 disables keep-alive', 'HTTP/2 uses UDP'], answer: 1, why: 'TCP-level head-of-line blocking affects every multiplexed stream; six HTTP/1.1 connections fail independently.' },
        { q: 'A client times out on <code>POST /payments</code>. How can it retry safely?', options: ['Switch to GET', 'Send the same Idempotency-Key so the server returns the original result', 'Retry immediately without changes', 'Use HTTP/3'], answer: 1, why: 'POST is not idempotent by itself; an idempotency key lets the server deduplicate.' },
        { q: 'Which header combination suits a fingerprinted file like <code>app.3f9a.js</code>?', options: ['no-store', 'no-cache', 'max-age=31536000, immutable', 'private, max-age=0'], answer: 2, why: 'The content never changes under that name; a new version gets a new URL.' },
        { q: 'What lets an HTTP/3 connection survive a phone switching networks?', options: ['TCP keep-alive', 'QUIC connection IDs independent of IP and port', 'DNS TTLs', '0-RTT'], answer: 1, why: 'QUIC identifies connections by ID, so a new source address doesn’t break the connection.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'api-styles',
      title: 'REST vs gRPC vs GraphQL',
      summary: 'Three ways to shape an API, the problems each solves and creates, and the versioning and pagination decisions every API must make.',
      minutes: 14,
      level: 'Intermediate',
      objectives: ['Design REST resources and URLs', 'Explain over- and under-fetching and how GraphQL addresses them', 'Spot and fix the GraphQL N+1 problem', 'Explain gRPC’s protobuf, HTTP/2 and streaming model', 'Choose offset vs cursor pagination and a versioning strategy'],
      tags: ['rest', 'grpc', 'graphql', 'pagination', 'versioning', 'api design'],
      nodes: {
        web: { label: 'Web app', icon: 'browser', x: 90, y: 140 },
        mobile: { label: 'Mobile app', icon: 'mobile', x: 90, y: 420 },
        api: { label: 'API layer', icon: 'gateway', x: 350, y: 280 },
        users: { label: 'User service', icon: 'service', x: 640, y: 100 },
        orders: { label: 'Order service', icon: 'service', x: 640, y: 280 },
        reviews: { label: 'Review service', icon: 'service', x: 640, y: 460 },
        db: { label: 'Database', icon: 'db', x: 890, y: 280 }
      },
      steps: [
        {
          title: 'Three styles, three philosophies',
          short: 'Overview',
          tag: 'Concept',
          text: ['<ul><li><b>REST</b>: resources (nouns) at URLs, manipulated with HTTP methods. JSON, cacheable, universally understood.</li><li><b>GraphQL</b>: one endpoint; the client sends a query describing exactly the shape of data it wants.</li><li><b>gRPC</b>: call remote functions as if local, with typed Protocol Buffers messages over HTTP/2.</li></ul>', 'None is “best”. They optimise for different consumers: public developers, UI teams with many screens, and internal services talking at high volume.'],
          show: ['web', 'mobile', 'api'],
          edges: [['web', 'api'], ['mobile', 'api']],
          metrics: { REST: 'public APIs', GraphQL: 'flexible UIs', gRPC: 'service-to-service' }
        },
        {
          title: 'REST: model resources',
          short: 'REST',
          tag: 'Design',
          text: ['Good REST design starts with <b>nouns</b>: <code>/users/42</code>, <code>/users/42/orders</code>, <code>/orders/9001</code>. Methods supply the verbs, status codes report the outcome, and responses can be cached by any HTTP cache because GETs are safe.', 'Keep URLs stable and plural, nest only one level, and model actions that don’t fit CRUD as sub-resources (<code>POST /orders/9001/cancellation</code>) rather than <code>/cancelOrder</code>.'],
          add: ['users', 'orders'],
          addEdges: [['api', 'users'], ['api', 'orders']],
          code: 'GET    /users/42              → 200 {user}\nGET    /users/42/orders?limit=20\nPOST   /orders                → 201 Location: /orders/9001\nPATCH  /orders/9001  {"note": "gift"}\nDELETE /orders/9001          → 204',
          metrics: { Endpoints: 'one per resource', Cacheable: { value: 'GETs, via HTTP', tone: 'ok' } },
          flows: [['web', 'api', 'GET /users/42'], ['api', 'users', 'fetch user'], ['users', 'api', 'user', 'res'], ['api', 'web', '200 {user}', 'res']]
        },
        {
          title: 'REST’s pain: over- and under-fetching',
          short: 'Fetching',
          tag: 'Pitfall',
          text: ['The mobile order screen needs the user’s name, their last 5 orders, and each order’s review stars. With REST it makes <b>three or more round trips</b> (<em>under-fetching</em>), and each response carries fields it doesn’t need, like full addresses and preference blobs (<em>over-fetching</em>).', 'On a 150 ms mobile link, three sequential calls is ~450 ms before the screen renders. Teams respond with ad-hoc endpoints (<code>/mobile/order-screen</code>) or a <b>backend-for-frontend</b>, or switch to GraphQL.'],
          add: ['reviews'],
          addEdges: [['api', 'reviews']],
          status: { mobile: 'slow' },
          metrics: { 'Round trips': { value: '3', tone: 'bad' }, 'Payload used': { value: '~20%', tone: 'warn' } },
          flows: [['mobile', 'api', 'GET /users/42'], ['api', 'mobile', 'user (4 KB)', 'res'], ['mobile', 'api', 'GET /users/42/orders'], ['api', 'mobile', 'orders', 'res'], ['mobile', 'api', 'GET /reviews?ids=…'], ['api', 'mobile', 'reviews', 'res']]
        },
        {
          title: 'GraphQL: ask for exactly what you need',
          short: 'GraphQL',
          tag: 'Concept',
          text: ['With GraphQL the server publishes a <b>typed schema</b>; the client sends a query in one POST to <code>/graphql</code> and gets back JSON with exactly that shape. One round trip, no wasted fields.', 'The server runs a <b>resolver</b> function per field, which fetches from whatever backs it (services, databases, caches). Front-end teams can build new screens without waiting for a new endpoint.'],
          status: {},
          sub: { api: 'GraphQL server' },
          code: 'query {\n  user(id: 42) {\n    name\n    orders(last: 5) {\n      id total\n      review { stars }\n    }\n  }\n}',
          metrics: { 'Round trips': { value: '1', tone: 'ok' }, 'Payload used': { value: '100%', tone: 'ok' } },
          flows: [['mobile', 'api', 'POST /graphql'], [['api', 'users', 'name'], ['api', 'orders', 'last 5'], ['api', 'reviews', 'stars']], ['api', 'mobile', 'exact shape', 'res']]
        },
        {
          title: 'The N+1 problem',
          short: 'N+1',
          tag: 'Failure',
          text: ['Naive resolvers run independently. Resolving <code>orders</code> returns 5 orders; then the <code>review</code> resolver runs <b>once per order</b>: 1 + 5 calls. For a list of 100 posts with authors that’s 101 database queries for one request.', 'The standard fix is a <b>DataLoader</b>: within one tick, collect all the keys resolvers asked for and issue a single batched call (<code>WHERE order_id IN (…)</code>), with per-request caching of duplicates.'],
          add: ['db'],
          addEdges: [['reviews', 'db']],
          status: { db: 'hot' },
          metrics: { 'Naive': { value: '1 + N queries', tone: 'bad' }, 'With DataLoader': { value: '2 queries', tone: 'ok' } },
          flows: [['api', 'orders', 'orders(last 5)'], ['api', 'reviews', 'review(o1)'], ['api', 'reviews', 'review(o2)'], ['api', 'reviews', 'review(o3)'], ['reviews', 'db', '…×5 queries', 'read'], ['api', 'reviews', 'batch [o1..o5]', 'req']]
        },
        {
          title: 'What GraphQL costs you',
          short: 'GQL costs',
          tag: 'Trade-off',
          text: ['<ul><li><b>HTTP caching is mostly gone</b>: everything is POST to one URL. You need persisted queries (hash → GET) or client-side normalised caches (Apollo, Relay).</li><li><b>Unbounded queries</b>: a client can request deeply nested data and hammer the backend. Enforce depth limits, complexity scoring and timeouts, or allow only persisted queries.</li><li><b>Observability</b>: every request is “POST /graphql”; you need per-field tracing.</li><li>Rate limiting by query cost, not request count.</li></ul>'],
          status: { db: 'hot' },
          highlight: ['api'],
          code: '# a malicious query\n{ user(id:1) { friends { friends { friends { friends { name } } } } } }',
          metrics: { 'Depth limit': '≤ 7', 'Cost limit': '1,000 pts' }
        },
        {
          title: 'gRPC for service-to-service',
          short: 'gRPC',
          tag: 'Concept',
          text: ['Behind the API layer, services call each other thousands of times per second. <b>gRPC</b> defines services and messages in a <code>.proto</code> file and generates typed clients and servers in Go, Java, Python and a dozen other languages.', 'Messages are <b>Protocol Buffers</b>: compact binary, typically 3–10× smaller than JSON and much cheaper to parse. Calls run over long-lived HTTP/2 connections with multiplexing, deadlines that propagate across hops, and cancellation.'],
          status: {},
          sub: { api: 'gateway (REST/GQL)' },
          edges: [['web', 'api'], ['mobile', 'api'], ['api', 'users', 'gRPC', 'accent'], ['api', 'orders', 'gRPC', 'accent'], ['api', 'reviews', 'gRPC', 'accent'], ['reviews', 'db']],
          code: 'service OrderService {\n  rpc GetOrder (GetOrderRequest) returns (Order);\n  rpc WatchOrders (WatchRequest) returns (stream OrderEvent);\n}\nmessage Order { int64 id = 1; int64 total_cents = 2; string status = 3; }',
          metrics: { 'Payload vs JSON': { value: '3–10× smaller', tone: 'ok' }, Contract: 'generated stubs' },
          flows: [['api', 'orders', 'GetOrder(9001)'], ['orders', 'api', 'Order (38 B)', 'res']]
        },
        {
          title: 'gRPC streaming and its limits',
          short: 'Streaming',
          tag: 'Trade-off',
          text: ['gRPC supports four call shapes: unary, server streaming, client streaming and <b>bidirectional streaming</b>, all over a single HTTP/2 stream. Good for live order updates, log shipping and chat between services.', 'Limits: browsers can’t speak raw gRPC (they need gRPC-Web via a proxy like Envoy), binary payloads are hard to inspect with curl, and long-lived HTTP/2 connections defeat L4 load balancers, which balance connections, not requests. Use an L7 / client-side balancer.'],
          highlight: ['api', 'orders'],
          metrics: { 'Browser support': { value: 'via gRPC-Web', tone: 'warn' }, 'Needs': 'L7 load balancing' },
          flows: [['api', 'orders', 'WatchOrders()'], ['orders', 'api', 'event: paid', 'event'], ['orders', 'api', 'event: shipped', 'event'], ['orders', 'api', 'event: delivered', 'event']]
        },
        {
          title: 'Versioning without breaking clients',
          short: 'Versioning',
          tag: 'Design',
          text: ['Mobile apps stay installed for years, so APIs must evolve without breaking old clients.', '<ul><li><b>Additive changes are free</b>: new optional fields, new endpoints. Clients must ignore unknown fields.</li><li><b>Breaking changes</b> need a new version: in the URL (<code>/v2/orders</code>, the most visible), a header (<code>Accept: application/vnd.shop.v2+json</code>), or a date (Stripe’s <code>Stripe-Version: 2024-06-20</code>).</li><li>GraphQL avoids versions: add fields, mark old ones <code>@deprecated</code>, watch usage, remove later.</li><li>Protobuf: never reuse a field number; add new numbers, mark old ones <code>reserved</code>.</li></ul>'],
          highlight: ['api'],
          metrics: { 'Safe': 'add optional fields', 'Breaking': { value: 'rename / remove / retype', tone: 'bad' } }
        },
        {
          title: 'Pagination: offset vs cursor',
          short: 'Pagination',
          tag: 'Deep dive',
          text: ['<b>Offset</b> (<code>?limit=20&amp;offset=100000</code>) is simple and allows “jump to page 50”, but the database must scan and discard 100,000 rows, and if rows are inserted while the user pages, items get skipped or duplicated.', '<b>Cursor</b> (keyset) pagination returns an opaque <code>next_cursor</code> encoding the last item’s sort key; the next query is <code>WHERE (created_at, id) &lt; (…) ORDER BY … LIMIT 20</code>. It uses the index directly, costs the same on page 1 and page 5,000, and is stable under inserts. You lose random page jumps.'],
          highlight: ['db'],
          status: {},
          code: '-- offset: scans 100,020 rows\nSELECT * FROM orders ORDER BY id DESC LIMIT 20 OFFSET 100000;\n\n-- cursor: index seek, reads 20 rows\nSELECT * FROM orders WHERE id < 98113 ORDER BY id DESC LIMIT 20;',
          metrics: { 'Offset, page 5000': { value: '~400 ms', tone: 'bad' }, 'Cursor, page 5000': { value: '~2 ms', tone: 'ok' } },
          flows: [['mobile', 'api', 'GET ?cursor=eyJpZCI6…'], ['api', 'orders', 'id < 98113'], ['orders', 'api', '20 rows', 'data'], ['api', 'mobile', 'items + next_cursor', 'res']]
        },
        {
          title: 'Picking a style',
          short: 'Choose',
          tag: 'Trade-off',
          text: ['<table><tr><th></th><th>REST</th><th>GraphQL</th><th>gRPC</th></tr><tr><td>Best for</td><td>public, partner APIs</td><td>many UIs, varied screens</td><td>internal, high QPS</td></tr><tr><td>Caching</td><td>HTTP native</td><td>client-side</td><td>app-level</td></tr><tr><td>Contract</td><td>OpenAPI (optional)</td><td>schema (required)</td><td>.proto (required)</td></tr><tr><td>Browser</td><td>yes</td><td>yes</td><td>gRPC-Web</td></tr><tr><td>Streaming</td><td>SSE/WebSocket</td><td>subscriptions</td><td>native</td></tr></table>', 'A common shape: REST or GraphQL at the edge for clients, gRPC between services behind it.'],
          note: 'Choose by consumer: outside developers want REST, product UIs benefit from GraphQL, services talking to services want gRPC.',
          highlight: [],
          metrics: null
        }
      ],
      quiz: [
        { q: 'A GraphQL query for 50 posts and their authors triggers 51 database queries. What is the standard fix?', options: ['Add an index', 'Batch author lookups per request with a DataLoader', 'Switch to REST', 'Increase the DB connection pool'], answer: 1, why: 'DataLoader collects keys requested in one tick and fetches them in one batched call, turning 1 + N into 2.' },
        { q: 'Why is cursor pagination faster than offset on deep pages?', options: ['It returns fewer columns', 'It seeks directly via an index instead of scanning and discarding OFFSET rows', 'It caches pages', 'It uses gRPC'], answer: 1, why: 'OFFSET 100000 forces the database to walk 100,000 rows; a keyset predicate starts exactly where the last page ended.' },
        { q: 'Which change is safe to make to a public JSON API without a new version?', options: ['Rename a field', 'Change a field from string to number', 'Add a new optional field', 'Remove an endpoint'], answer: 2, why: 'Well-behaved clients ignore unknown fields; renames, retypes and removals break them.' },
        { q: 'Why can an L4 load balancer distribute gRPC traffic poorly?', options: ['gRPC uses UDP', 'gRPC multiplexes many calls over a few long-lived HTTP/2 connections, and L4 balances connections, not requests', 'gRPC has no headers', 'L4 balancers cannot handle TLS'], answer: 1, why: 'One connection may carry most of the calls to one backend; per-request (L7 or client-side) balancing fixes it.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'realtime-communication',
      title: 'Polling, SSE and WebSockets',
      summary: 'How servers push updates to clients, what each technique costs, and how to scale millions of persistent connections.',
      minutes: 14,
      level: 'Intermediate',
      objectives: ['Compare short polling, long polling, SSE and WebSockets', 'Estimate the cost of each at scale', 'Design a connection tier with pub/sub fan-out', 'Explain heartbeats, idle timeouts and reconnect storms'],
      tags: ['websocket', 'sse', 'long polling', 'pub/sub', 'real-time', 'chat'],
      nodes: {
        client: { label: 'Browser', icon: 'browser', x: 90, y: 280 },
        lb: { label: 'Load balancer', icon: 'lb', x: 330, y: 280 },
        conn1: { label: 'Conn server 1', icon: 'server', x: 590, y: 150, sub: '0 sockets' },
        conn2: { label: 'Conn server 2', icon: 'server', x: 590, y: 410, sub: '0 sockets' },
        api: { label: 'Chat API', icon: 'service', x: 870, y: 100 },
        pubsub: { label: 'Pub/sub', icon: 'stream', x: 870, y: 280, sub: 'Redis / Kafka' },
        db: { label: 'Message store', icon: 'db', x: 870, y: 460 }
      },
      steps: [
        {
          title: 'HTTP is pull; we need push',
          short: 'Problem',
          tag: 'Concept',
          text: ['HTTP is client-initiated: the server can only answer a request. But chat messages, notifications, live scores and stock prices are born on the server, and the user wants them <b>now</b>.', 'Four techniques get data from server to client, trading simplicity against latency and cost. We’ll walk them in order, then scale the winner.'],
          show: ['client', 'api', 'db'],
          edges: [['client', 'api', 'HTTP'], ['api', 'db']],
          metrics: { Goal: 'deliver in < 1 s' },
          flows: [['api', 'db', 'new message!', 'write'], ['api', 'client', 'no request to answer', 'err']]
        },
        {
          title: 'Short polling',
          short: 'Polling',
          tag: 'Trade-off',
          text: ['Simplest: the client asks every N seconds. <code>GET /messages?since=…</code>. Works with any server, proxy and cache.', 'The cost: latency is up to N seconds, and almost every request returns nothing. 1M clients polling every 5 s is <b>200,000 requests/s</b> of mostly empty responses, each paying headers, auth and a DB lookup.'],
          metrics: { 'Clients': '1M', 'Interval': '5 s', 'Load': { value: '200k req/s', tone: 'bad' }, 'Avg delay': '2.5 s' },
          flows: [['client', 'api', 'anything new?'], ['api', 'client', '[] empty', 'res'], ['client', 'api', 'anything new?'], ['api', 'client', '[] empty', 'res'], ['client', 'api', 'anything new?'], ['api', 'client', '[msg]', 'res']]
        },
        {
          title: 'Long polling',
          short: 'Long poll',
          tag: 'Concept',
          text: ['The client sends a request and the server <b>holds it open</b> until there’s data or a timeout (say 30 s). When the response arrives, the client immediately sends the next request.', 'Latency is near-instant and empty responses mostly disappear. Downsides: each waiting client ties up a connection (bad with thread-per-request servers), messages arriving between polls must be buffered server-side, and every message costs a full HTTP request/response cycle.'],
          sub: { api: 'holding 1M requests' },
          metrics: { 'Delay': { value: '~0 s', tone: 'ok' }, 'Requests': 'one per message', 'Open conns': { value: '1M', tone: 'warn' } },
          flows: [['client', 'api', 'GET (wait ≤30s)'], ['api', 'db', 'new message', 'write'], ['api', 'client', '[msg]', 'res'], ['client', 'api', 'GET (wait ≤30s)']]
        },
        {
          title: 'Server-Sent Events',
          short: 'SSE',
          tag: 'Concept',
          text: ['<b>SSE</b> keeps one HTTP response open forever and streams <code>text/event-stream</code> lines down it. The browser’s <code>EventSource</code> API parses events and <b>reconnects automatically</b>, resuming with a <code>Last-Event-ID</code> header.', 'It’s plain HTTP, so it passes proxies and works with HTTP/2 multiplexing. Limits: server → client only (send updates back with normal POSTs), text only, and on HTTP/1.1 browsers cap it at 6 connections per domain. Ideal for feeds, notifications and LLM token streaming.'],
          sub: { api: null },
          code: 'HTTP/1.1 200 OK\nContent-Type: text/event-stream\n\nid: 1041\nevent: message\ndata: {"from":"ana","text":"hi"}\n\nid: 1042\ndata: {"from":"ben","text":"hey"}',
          metrics: { Direction: 'server → client', Reconnect: { value: 'built in', tone: 'ok' } },
          flows: [['client', 'api', 'GET /stream'], ['api', 'client', 'event 1041', 'event'], ['api', 'client', 'event 1042', 'event'], ['api', 'client', 'event 1043', 'event']]
        },
        {
          title: 'WebSockets',
          short: 'WebSocket',
          tag: 'Concept',
          text: ['A <b>WebSocket</b> starts as an HTTP request with <code>Upgrade: websocket</code>; the server answers <code>101 Switching Protocols</code>, and the TCP connection becomes a <b>full-duplex message channel</b>. Either side can send framed text or binary messages at any time with only 2–14 bytes of overhead.', 'Best for genuinely two-way, high-frequency traffic: chat with typing indicators, multiplayer editing, trading UIs, games. The price: it’s not HTTP after the upgrade, so HTTP caching, standard retries and many observability tools no longer apply, and you must build reconnect and resume yourself.'],
          code: 'GET /ws HTTP/1.1\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Key: dGhlIHNhbXBsZQ==\n\nHTTP/1.1 101 Switching Protocols',
          edges: [['client', 'api', 'WebSocket', 'both thick'], ['api', 'db']],
          metrics: { Direction: 'both ways', 'Frame overhead': { value: '2–14 B', tone: 'ok' } },
          flows: [['client', 'api', 'Upgrade: websocket'], ['api', 'client', '101 Switching', 'res'], [['client', 'api', 'typing…', 'event'], ['api', 'client', 'msg from ana', 'event']]]
        },
        {
          title: 'The cost of a persistent connection',
          short: 'Cost',
          tag: 'Math',
          text: ['An idle WebSocket costs little CPU but real memory: kernel socket buffers plus your per-connection state, roughly <b>10–50 KB</b> in an efficient event-loop server (Go, Node, Netty, Erlang). 1M connections × 20 KB = <b>20 GB</b>.', 'A tuned box holds 100k–1M concurrent connections, but you’ll hit file-descriptor limits (<code>ulimit -n</code>), ephemeral ports on proxies, and conntrack tables first. And thread-per-connection servers fall over at a few thousand.'],
          status: { api: 'hot' },
          sub: { api: '1M sockets, 20 GB' },
          metrics: { 'Per conn': '~20 KB', '1M conns': { value: '20 GB RAM', tone: 'warn' }, 'Per server': '100k–1M' }
        },
        {
          title: 'A dedicated connection tier',
          short: 'Conn tier',
          tag: 'Design',
          text: ['Split the system: stateless <b>Chat API</b> servers handle normal requests, while a fleet of <b>connection servers</b> does nothing but hold sockets and push messages. They deploy and scale independently, and their failures don’t take down the API.', 'The load balancer spreads <em>new</em> connections, using least-connections, since round robin balances requests, not long-lived sockets. Each user is now on one specific server, so the system must know <b>where each user is connected</b>.'],
          show: ['client', 'lb', 'conn1', 'conn2', 'api', 'db'],
          edges: [['client', 'lb', 'wss'], ['lb', 'conn1'], ['lb', 'conn2'], ['api', 'db']],
          status: {},
          sub: { api: null, conn1: '410k sockets', conn2: '395k sockets' },
          metrics: { 'Conn servers': '2 (of 10)', 'LB algorithm': 'least connections' },
          flows: [['client', 'lb', 'connect'], ['lb', 'conn2', 'fewest sockets'], ['conn2', 'client', 'connected', 'res']]
        },
        {
          title: 'Pub/sub fan-out',
          short: 'Fan-out',
          tag: 'Design',
          text: ['Ana (on conn server 1) sends a message to a group whose members are spread across servers. The Chat API stores it, then <b>publishes</b> to a channel such as <code>room:77</code>. Every connection server <b>subscribes</b> to the channels its connected users care about, receives the message and writes it to the right sockets.', 'Redis Pub/Sub is fire-and-forget and fast; Kafka or NATS JetStream add durability and replay. A group of 5,000 members means one publish fans out to 5,000 socket writes across the fleet.'],
          add: ['pubsub'],
          addEdges: [['api', 'pubsub', 'publish'], ['pubsub', 'conn1', 'room:77', 'dashed'], ['pubsub', 'conn2', 'room:77', 'dashed']],
          highlight: ['api', 'pubsub', 'conn1', 'conn2'],
          metrics: { 'Group size': '5,000', 'Socket writes': '5,000 per msg' },
          flows: [['api', 'db', 'store msg', 'write'], ['api', 'pubsub', 'publish room:77', 'event'], [['pubsub', 'conn1', 'msg', 'event'], ['pubsub', 'conn2', 'msg', 'event']], ['conn2', 'client', 'push', 'event']]
        },
        {
          title: 'Heartbeats and dead connections',
          short: 'Heartbeats',
          tag: 'Failure',
          text: ['TCP doesn’t notice a phone that vanished into a tunnel; the server may hold a “zombie” socket for hours. Meanwhile NATs, mobile carriers and load balancers silently drop connections idle for 30–350 s (AWS ALB default: 60 s).', 'So both sides send <b>heartbeats</b>: WebSocket ping/pong or an SSE comment line every ~25 s. A missed pong after a timeout means close the socket, free its memory and mark the user offline.'],
          status: { conn2: 'stale' },
          sub: { conn2: 'zombie sockets: 12k' },
          metrics: { 'Ping interval': '25 s', 'ALB idle timeout': '60 s', 'Missed pongs → close': '2' },
          flows: [['conn1', 'lb', 'ping'], ['lb', 'client', 'ping'], ['client', 'lb', 'pong', 'res'], ['conn2', 'lb', 'ping (no reply)', 'err']]
        },
        {
          title: 'Deploys and reconnect storms',
          short: 'Storms',
          tag: 'Pitfall',
          text: ['Restart a connection server holding 400k sockets and 400k clients reconnect <b>at the same instant</b>: a thundering herd of TLS handshakes, auth checks and “what did I miss?” queries against the message store.', 'Mitigations: clients reconnect with <b>exponential backoff plus random jitter</b>; drain servers gradually (stop accepting, then close sockets over several minutes); resume from a last-seen message ID instead of reloading everything; and keep spare capacity on other nodes.'],
          status: { conn2: 'down', conn1: 'hot', db: 'hot' },
          sub: { conn2: 'restarting', conn1: '805k sockets' },
          metrics: { 'Reconnects': { value: '400k in 2 s', tone: 'bad' }, 'With jitter': { value: 'spread over 60 s', tone: 'ok' } },
          flows: [[['client', 'lb', 'reconnect'], ['client', 'lb', 'reconnect'], ['client', 'lb', 'reconnect']], ['lb', 'conn1', '+400k'], ['conn1', 'db', 'missed msgs?', 'read']]
        },
        {
          title: 'Choosing a technique',
          short: 'Choose',
          tag: 'Trade-off',
          text: ['<table><tr><th></th><th>Latency</th><th>Direction</th><th>Complexity</th></tr><tr><td>Short polling</td><td>interval</td><td>pull</td><td>trivial</td></tr><tr><td>Long polling</td><td>low</td><td>pull-ish</td><td>low</td></tr><tr><td>SSE</td><td>low</td><td>server → client</td><td>low</td></tr><tr><td>WebSocket</td><td>lowest</td><td>both</td><td>highest</td></tr></table>', 'Rule of thumb: poll if updates are rare and a delay is fine (order status every 30 s); SSE for one-way feeds and notifications; WebSockets for interactive two-way apps. Mobile apps that are backgrounded should rely on push notifications (APNs, FCM) instead of keeping sockets open.'],
          status: {},
          sub: { conn1: null, conn2: null },
          note: 'The hard part isn’t the protocol; it’s routing messages to whichever server holds the user’s connection.',
          highlight: [],
          metrics: null
        }
      ],
      quiz: [
        { q: '2M clients short-poll every 10 s. Roughly what request rate does that generate?', options: ['20k req/s', '200k req/s', '2M req/s', '2k req/s'], answer: 1, why: '2,000,000 ÷ 10 = 200,000 requests per second, mostly empty.' },
        { q: 'Which technique gives automatic reconnection and resume via a standard browser API, but only server → client?', options: ['WebSockets', 'Server-Sent Events', 'Short polling', 'gRPC'], answer: 1, why: 'EventSource reconnects on its own and sends Last-Event-ID to resume.' },
        { q: 'A user is connected to conn server 3; the message is processed by an API server. How does it reach the user?', options: ['The API server opens a socket to the browser', 'The API publishes to a pub/sub channel that conn server 3 subscribes to', 'The browser polls conn server 3', 'DNS routes it'], answer: 1, why: 'Pub/sub decouples where messages are produced from where users’ sockets live.' },
        { q: 'Why do WebSocket servers send pings every ~25 s?', options: ['To measure bandwidth', 'To detect dead peers and keep NATs/load balancers from dropping idle connections', 'To encrypt the channel', 'HTTP requires it'], answer: 1, why: 'Idle timeouts in middleboxes and silent client disappearances are otherwise invisible to TCP.' },
        { q: 'What best prevents a reconnect storm after restarting a connection server?', options: ['Shorter heartbeats', 'Client reconnect with exponential backoff and jitter, plus gradual draining', 'Round-robin load balancing', 'Bigger servers'], answer: 1, why: 'Jitter spreads reconnects over time instead of all at once.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'cdn',
      title: 'Content delivery networks',
      summary: 'Edge caches around the world: how requests reach them, how they fill and invalidate, and what does and doesn’t belong on them.',
      minutes: 13,
      level: 'Intermediate',
      objectives: ['Explain edge PoPs and how users are routed to them', 'Compare pull and push CDNs', 'Design cache keys and invalidation strategies', 'Use an origin shield to protect the origin', 'Know what not to put on a CDN'],
      tags: ['cdn', 'edge', 'caching', 'cloudfront', 'cloudflare'],
      nodes: {
        userEu: { label: 'Paris user', icon: 'user', x: 90, y: 130 },
        userAu: { label: 'Sydney user', icon: 'user', x: 90, y: 430 },
        popEu: { label: 'Paris PoP', icon: 'globe', x: 350, y: 130, sub: 'edge cache' },
        popAu: { label: 'Sydney PoP', icon: 'globe', x: 350, y: 430, sub: 'edge cache' },
        shield: { label: 'Origin shield', icon: 'shield', x: 620, y: 280, sub: 'us-east tier' },
        origin: { label: 'Origin', icon: 'server', x: 870, y: 280, sub: 'S3 + API' }
      },
      steps: [
        {
          title: 'Distance is the enemy',
          short: 'Distance',
          tag: 'Concept',
          text: ['Our origin runs in Virginia. A user in Sydney is ~200 ms RTT away; a new HTTPS connection costs two round trips before the first byte, and a page with 60 assets compounds that. Light in fibre won’t go faster.', 'A <b>CDN</b> (CloudFront, Cloudflare, Akamai, Fastly) puts caches in hundreds of cities so most bytes travel a few milliseconds instead of across an ocean.'],
          show: ['userEu', 'userAu', 'origin'],
          edges: [['userEu', 'origin', '90 ms RTT'], ['userAu', 'origin', '200 ms RTT']],
          status: { userAu: 'slow' },
          metrics: { 'Sydney first byte': { value: '~600 ms', tone: 'bad' }, 'Paris first byte': { value: '~270 ms', tone: 'warn' } },
          flows: [['userAu', 'origin', 'GET /hero.jpg'], ['origin', 'userAu', '200 (slow)', 'res']]
        },
        {
          title: 'Edge PoPs',
          short: 'PoPs',
          tag: 'Concept',
          text: ['A CDN runs <b>points of presence</b> (PoPs): racks of cache servers in 200–600+ cities, peered directly with local ISPs. Users reach the nearest PoP either by <b>anycast</b> (one IP announced everywhere: Cloudflare) or by <b>DNS steering</b> (the CDN’s DNS returns a nearby PoP’s IP: CloudFront, Akamai).', 'TLS terminates at the edge, so the expensive handshakes happen 5–20 ms from the user. The PoP keeps warm, long-lived connections back to the origin.'],
          add: ['popEu', 'popAu'],
          edges: [['userEu', 'popEu', '8 ms'], ['userAu', 'popAu', '6 ms'], ['popEu', 'origin', 'warm conn', 'dashed'], ['popAu', 'origin', 'warm conn', 'dashed']],
          status: {},
          metrics: { PoPs: '300+ cities', 'User → edge RTT': { value: '5–20 ms', tone: 'ok' } }
        },
        {
          title: 'Pull CDN: fill on first miss',
          short: 'Pull',
          tag: 'Concept',
          text: ['Most CDNs are <b>pull</b> (origin-pull) caches. The first request for <code>/img/hero.jpg</code> at the Sydney PoP is a <b>miss</b>: the edge fetches it from the origin, stores it, and serves it. Every later Sydney request is a <b>hit</b> served locally.', 'Zero upload work and only requested content is stored. The catch: the first user in each PoP pays the full trip, and unpopular files get evicted and re-fetched.'],
          sub: { popAu: 'hero.jpg: MISS' },
          highlight: ['popAu', 'origin'],
          metrics: { 'First request': { value: '~420 ms', tone: 'warn' }, 'Next requests': { value: '~15 ms', tone: 'ok' } },
          flows: [['userAu', 'popAu', 'GET hero.jpg'], ['popAu', 'origin', 'miss → fetch'], ['origin', 'popAu', '200, max-age=86400', 'data'], ['popAu', 'userAu', 'hero.jpg', 'res'], ['userAu', 'popAu', 'GET hero.jpg'], ['popAu', 'userAu', 'HIT', 'res']]
        },
        {
          title: 'Push CDN: upload ahead of time',
          short: 'Push',
          tag: 'Trade-off',
          text: ['With a <b>push</b> model you upload content to the CDN’s storage before anyone asks: a game patch, a video release, a software installer. No first-user miss, and the origin never sees traffic for it.', 'But you manage what lives where, pay for storage of everything pushed, and must remember to delete or replace it. Pull fits websites with lots of long-tail content; push fits large, predictable, launch-day files.'],
          sub: { popAu: null },
          metrics: { 'Pull': 'lazy, origin-driven', 'Push': 'eager, you manage it' },
          flows: [[['origin', 'popEu', 'push patch-2.1.zip', 'write'], ['origin', 'popAu', 'push patch-2.1.zip', 'write']], [['userEu', 'popEu', 'GET patch'], ['userAu', 'popAu', 'GET patch']], [['popEu', 'userEu', 'HIT', 'res'], ['popAu', 'userAu', 'HIT', 'res']]]
        },
        {
          title: 'Cache keys decide your hit ratio',
          short: 'Cache keys',
          tag: 'Pitfall',
          text: ['The edge stores objects under a <b>cache key</b>: by default host + path + query string. Every variation is a separate object, so <code>?utm_source=twitter</code> and <code>?utm_source=email</code> fetch the same image twice.', 'Tune it: strip tracking parameters, sort query params, include only the headers that actually change the response (<code>Accept-Encoding</code>, maybe a device class). <code>Vary: User-Agent</code> or <code>Vary: Cookie</code> can splinter one file into thousands of copies and crash the hit ratio.'],
          highlight: ['popEu'],
          sub: { popEu: 'hit ratio 61% → 96%' },
          code: 'key = host + path + sorted(query − utm_*, fbclid) + Accept-Encoding\n\n/hero.jpg?utm_source=x   → same key as /hero.jpg\n/search?q=lamp&page=2    → own key (it changes the response)',
          metrics: { 'Before tuning': { value: '61% hits', tone: 'warn' }, 'After': { value: '96% hits', tone: 'ok' } }
        },
        {
          title: 'TTLs and invalidation',
          short: 'Invalidation',
          tag: 'Design',
          text: ['How long may an edge serve its copy? The origin says so with <code>Cache-Control: s-maxage=…</code>. Changing content before the TTL expires needs <b>invalidation</b> (purge): an API call that tells every PoP to drop the object. Purges take seconds (Fastly ~150 ms) to minutes (CloudFront), and some providers charge per path.', 'The robust pattern avoids purges altogether: <b>versioned, fingerprinted URLs</b> (<code>app.3f9a.js</code>) cached for a year, referenced from a short-TTL HTML page. Deploying = new names; old objects simply age out.'],
          sub: { popEu: null },
          metrics: { 'Assets': 'max-age=1y, immutable', 'HTML': 's-maxage=60', 'Purge': 'seconds – minutes' },
          flows: [['origin', 'popEu', 'PURGE /index.html', 'event'], ['origin', 'popAu', 'PURGE /index.html', 'event'], ['userEu', 'popEu', 'GET /'], ['popEu', 'origin', 'refetch'], ['popEu', 'userEu', 'new HTML → app.7c1e.js', 'res']]
        },
        {
          title: 'Origin shield',
          short: 'Shield',
          tag: 'Design',
          text: ['With 300 PoPs, one popular new file can cause <b>300 simultaneous misses</b> to the origin, and a purge can turn into a flood. An <b>origin shield</b> is a designated mid-tier cache (usually in a region near the origin) that every edge asks first.', 'The shield collapses those misses into one origin fetch (request coalescing), raising the effective hit ratio and shielding a small origin from stampedes. Cost: one extra hop on a miss and a bit more CDN spend.'],
          add: ['shield'],
          edges: [['userEu', 'popEu', '8 ms'], ['userAu', 'popAu', '6 ms'], ['popEu', 'shield'], ['popAu', 'shield'], ['shield', 'origin', 'one fetch', 'thick']],
          highlight: ['shield'],
          metrics: { 'Origin fetches': { value: '300 → 1', tone: 'ok' }, 'Origin offload': '99%+' },
          flows: [[['popEu', 'shield', 'miss'], ['popAu', 'shield', 'miss']], ['shield', 'origin', 'single fetch'], ['origin', 'shield', 'object', 'data'], [['shield', 'popEu', 'object', 'data'], ['shield', 'popAu', 'object', 'data']]]
        },
        {
          title: 'Dynamic acceleration',
          short: 'Dynamic',
          tag: 'Deep dive',
          text: ['Even uncacheable API calls benefit from a CDN. The user’s TLS handshake ends at a PoP 10 ms away; the PoP forwards the request over a <b>warm, pre-established connection</b> on the CDN’s optimised backbone, avoiding slow-start and congested public routes.', 'For a Sydney user calling a Virginia API this often cuts 30–50% off total latency, with no caching at all. Products: Cloudflare Argo, CloudFront with origin keep-alive, Akamai SureRoute.'],
          sub: { shield: 'pass-through' },
          highlight: ['popAu', 'origin'],
          metrics: { 'Direct API call': { value: '~620 ms', tone: 'bad' }, 'Via edge': { value: '~330 ms', tone: 'ok' } },
          flows: [['userAu', 'popAu', 'POST /cart (TLS)'], ['popAu', 'shield', 'warm conn'], ['shield', 'origin', 'POST /cart'], ['origin', 'popAu', '200', 'res'], ['popAu', 'userAu', '200', 'res']]
        },
        {
          title: 'Edge compute',
          short: 'Edge code',
          tag: 'Real world',
          text: ['Modern CDNs run your code in each PoP: Cloudflare Workers, Lambda@Edge / CloudFront Functions, Fastly Compute. Typical uses: auth token checks, redirects and A/B bucketing, image resizing, geo-blocking, header rewriting, and assembling pages from cached fragments.', 'Constraints: small CPU and memory budgets (milliseconds per request), and your data is still far away. Code at the edge calling a database in Virginia is no faster than code in Virginia. Pair edge logic with edge data (KV stores, replicated config) or keep it stateless.'],
          sub: { shield: null, popEu: 'Worker: verify JWT' },
          highlight: ['popEu'],
          metrics: { 'Cold start': '< 5 ms (isolates)', 'CPU budget': '~10–50 ms/request' },
          flows: [['userEu', 'popEu', 'GET /dashboard'], ['popEu', 'userEu', '401 (bad token)', 'err'], ['userEu', 'popEu', 'GET /fr/promo'], ['popEu', 'userEu', 'variant B, cached', 'res']]
        },
        {
          title: 'When the origin goes down',
          short: 'Stale',
          tag: 'Failure',
          text: ['The origin crashes. Edges with fresh copies keep serving; edges whose TTL expired would normally return 502s. With <code>stale-if-error</code> (and <code>stale-while-revalidate</code> for latency), the edge serves the last good copy while the origin is unhealthy.', 'For a news site or product catalogue, slightly stale beats an error page. Many sites ride out multi-hour origin outages this way, at least for anonymous traffic.'],
          status: { origin: 'down' },
          sub: { popEu: 'serving stale', popAu: 'serving stale' },
          code: 'Cache-Control: public, s-maxage=60,\n               stale-while-revalidate=30,\n               stale-if-error=86400',
          metrics: { Origin: { value: 'DOWN', tone: 'bad' }, 'Users see': { value: 'last good copy', tone: 'ok' } },
          flows: [['userEu', 'popEu', 'GET /'], ['popEu', 'shield', 'revalidate'], ['shield', 'origin', 'fetch', 'err'], ['popEu', 'userEu', 'stale 200', 'res']]
        },
        {
          title: 'What not to put on a CDN',
          short: 'Don’ts',
          tag: 'Pitfall',
          text: ['<ul><li><b>Personalised responses</b> without a user-specific key: cache <code>/account</code> once and every visitor sees the first user’s data. This has caused real data leaks. Mark them <code>Cache-Control: private, no-store</code>.</li><li><b>Responses that set cookies</b> (sessions, CSRF tokens).</li><li><b>Rapidly changing data</b> where staleness is wrong: balances, stock levels at checkout, auth decisions.</li><li><b>Rarely requested long-tail files</b> (low hit ratio: you pay twice).</li><li>Anything regulated that must not leave a jurisdiction, unless the CDN’s regional controls cover it.</li></ul>'],
          status: {},
          sub: { popEu: null, popAu: null },
          note: 'Cache public, immutable bytes aggressively; send private and fast-changing responses straight through.',
          metrics: { 'Static assets': { value: 'cache 1 year', tone: 'ok' }, '/account': { value: 'no-store', tone: 'bad' } },
          flows: [['userAu', 'popAu', 'GET /account'], ['popAu', 'origin', 'pass (private)'], ['origin', 'userAu', 'per-user page', 'res']]
        }
      ],
      quiz: [
        { q: 'Why does a pull CDN still send the first request for a file to the origin?', options: ['To verify TLS', 'The edge doesn’t have it yet; it fetches and caches on the first miss', 'Pull CDNs never cache', 'The origin must log every request'], answer: 1, why: 'Pull CDNs fill lazily: miss, fetch from origin, store, then serve hits.' },
        { q: 'Your CDN hit ratio is 55% for images. Logs show URLs with many different <code>utm_*</code> parameters. Best fix?', options: ['Lower the TTL', 'Exclude tracking parameters from the cache key', 'Add an origin shield only', 'Use a push CDN'], answer: 1, why: 'Each unique query string is a separate cache object; normalising the key collapses them.' },
        { q: 'What does an origin shield primarily do?', options: ['Encrypts traffic to the origin', 'Collapses misses from many edge PoPs into one origin fetch', 'Runs edge functions', 'Blocks bots'], answer: 1, why: 'All edges consult the shield, so a popular new object is fetched from the origin once.' },
        { q: 'Which is the most robust way to deploy a new JavaScript bundle through a CDN?', options: ['Purge app.js on every deploy', 'Give it a new fingerprinted filename and cache it for a year', 'Set max-age=0 on app.js', 'Disable the CDN during deploys'], answer: 1, why: 'Fresh URLs need no invalidation; the short-TTL HTML points to the new name.' },
        { q: 'Which response should <b>not</b> be cached on a shared CDN?', options: ['A product photo', 'A fingerprinted CSS file', 'A logged-in user’s account page', 'A public blog post'], answer: 2, why: 'Personalised responses cached under a shared key leak one user’s data to others.' }
      ]
    }
  ]
});
