SD.module({
  id: 'case-studies-2',
  order: 13,
  title: 'Case Studies II: Large-Scale Platforms',
  icon: 'map',
  color: '#9a3412',
  summary: 'Six classic interview designs worked end to end: video streaming, ride sharing, a Dynamo-style key-value store, payments, ticket booking and file sync. Requirements, numbers, APIs, data models, and the deep dives that make them survive real traffic.',
  glossary: [
    { term: 'Adaptive bitrate (ABR)', def: 'Streaming technique where the video is cut into short segments encoded at several bitrates; the player picks the next segment’s quality from measured bandwidth and buffer level. HLS and MPEG-DASH are the two common formats.' },
    { term: 'Manifest', def: 'A small playlist file (<code>.m3u8</code> for HLS, <code>.mpd</code> for DASH) listing the available renditions and the URLs of each segment.' },
    { term: 'Presigned URL', def: 'A time-limited URL, signed by the server, that lets a client upload to or download from object storage (S3, GCS) directly without the bytes passing through your servers.' },
    { term: 'Geohash / H3', def: 'Ways to map latitude/longitude to cell ids. Geohash uses a base-32 string whose prefix length sets cell size; Uber’s H3 uses hierarchical hexagons. Nearby points share cells, so “who is near me” becomes a lookup of a few cells.' },
    { term: 'Consistent hashing', def: 'Placing nodes and keys on a hash ring so each key belongs to the next node clockwise. Adding or removing a node moves only about 1/N of the keys. Virtual nodes (vnodes) give each server many ring positions to even out load.' },
    { term: 'Quorum (N, R, W)', def: 'With N replicas, a write waits for W acknowledgements and a read for R replies. If R + W &gt; N, every read set overlaps the latest write set.' },
    { term: 'Vector clock', def: 'A per-object map of {node: counter} that records causal history. Comparing two clocks tells you whether one version descends from the other or whether they are concurrent siblings that need resolving.' },
    { term: 'Hinted handoff', def: 'When a replica is down, another node accepts the write with a “hint” naming the intended owner and forwards it when the owner returns, keeping writes available.' },
    { term: 'Merkle tree', def: 'A tree of hashes where each parent hashes its children. Two replicas compare roots and descend only into differing branches, finding divergent keys while exchanging very little data.' },
    { term: 'Idempotency key', def: 'A client-generated unique id sent with a request. The server stores the result under that key and returns the same result for retries, so a retried “charge” never charges twice.' },
    { term: 'Double-entry ledger', def: 'Accounting model where every movement of money is recorded as balanced debit and credit entries across accounts; the sum of all entries is always zero, which makes errors detectable.' },
    { term: 'Transactional outbox', def: 'Writing an event to an “outbox” table in the same database transaction as the business change, then publishing it asynchronously. Guarantees the event is sent if and only if the change committed.' },
    { term: 'Tokenization (PCI)', def: 'Replacing a card number with a meaningless token held by a PCI-compliant vault or PSP, so the rest of your systems never touch raw card data and fall out of PCI DSS scope.' },
    { term: 'Virtual waiting room', def: 'A queue placed in front of a flash-sale site that admits users at a controlled rate, protecting the booking system and giving fair, first-come ordering.' },
    { term: 'Content-defined chunking / dedup', def: 'Splitting files into blocks and naming each block by the hash of its content, so identical blocks are stored and uploaded only once across versions and users.' }
  ],
  lessons: [
    /* ------------------------------------------------------------------ */
    {
      id: 'design-video-streaming',
      title: 'Design a video streaming platform (YouTube / Netflix)',
      summary: 'From a creator’s raw upload to a smooth 4K stream on a phone: presigned uploads, a transcoding DAG, adaptive bitrate and edge caches inside ISPs.',
      minutes: 22,
      level: 'Advanced',
      objectives: ['Size storage and egress for a video platform', 'Explain why uploads go straight to object storage via presigned URLs', 'Describe a transcoding DAG and the bitrate ladder it produces', 'Explain how HLS/DASH adaptive bitrate works with manifests and segments', 'Justify CDN and ISP-embedded caches for egress'],
      tags: ['case study', 'video', 'cdn', 'transcoding', 'hls', 'dash'],
      nodes: {
        creator: { label: 'Creator', icon: 'user', x: 100, y: 100 },
        api: { label: 'API service', icon: 'gateway', x: 330, y: 100, sub: 'stateless' },
        raw: { label: 'Raw store', icon: 'storage', x: 560, y: 100, sub: 'S3 originals' },
        dag: { label: 'Transcode DAG', icon: 'queue', x: 790, y: 100, sub: 'job scheduler' },
        workers: { label: 'Transcoders', icon: 'worker', x: 790, y: 230, sub: 'FFmpeg fleet' },
        segs: { label: 'Segment store', icon: 'storage', x: 560, y: 230, sub: 'HLS/DASH files' },
        meta: { label: 'Metadata DB', icon: 'db', x: 330, y: 230, sub: 'MySQL + Vitess' },
        viewer: { label: 'Viewer', icon: 'mobile', x: 100, y: 400 },
        cdn: { label: 'CDN edge', icon: 'cdn', x: 330, y: 400, sub: 'PoP cache' },
        views: { label: 'View counter', icon: 'chart', x: 790, y: 400, sub: 'Kafka + Flink' }
      },
      groups: {
        pipe: { label: 'Processing pipeline', x: 465, y: 35, w: 445, h: 255 }
      },
      steps: [
        {
          title: 'Requirements',
          short: 'Requirements',
          tag: 'Design',
          text: ['<b>Functional</b>: creators upload videos (up to a few GB); viewers search, watch on any device and network, and see view counts; creators see their processing status.', '<b>Non-functional</b>: playback must start in &lt; 2 s and rarely rebuffer; uploads must never be lost (11 nines durability on originals); very high availability for playback (99.99%), while processing can be minutes late; global audience; and above all, <b>cost</b>: bandwidth is the biggest bill.', 'Out of scope for now: recommendations, comments, live streaming, ads.'],
          show: ['creator', 'api', 'viewer'],
          edges: [['creator', 'api', 'upload'], ['viewer', 'api', 'watch']],
          metrics: { 'Start time': '< 2 s', 'Durability': '11 nines', 'Read : write': '~200 : 1' },
          flows: [['creator', 'api', 'upload video'], ['viewer', 'api', 'play video']]
        },
        {
          title: 'Capacity estimates',
          short: 'Estimates',
          tag: 'Math',
          text: ['Assume YouTube-like scale: <b>500 hours uploaded per minute</b> and <b>1 billion hours watched per day</b>.', '<ul><li>Uploads: 500 h × 1,440 min ≈ <b>720k hours/day</b>. At ~2 GB per hour of original ≈ <b>1.5 PB/day</b> of raw input.</li><li>Transcoded renditions (6–8 resolutions × 2–3 codecs) add roughly another 1–2× the original: call it <b>~3 PB/day</b> total, ~1 EB/year before tiering.</li><li>Watching: 1B h/day ÷ 24 ≈ 42M concurrent streams on average. At ~3 Mbps average ≈ <b>125 Tbps</b>, peaking near 250 Tbps.</li></ul>', 'The egress number decides the architecture: no single data centre can push 250 Tbps, so delivery must be massively distributed.'],
          note: 'Video is a bandwidth problem first, a storage problem second, and a compute (transcoding) problem third. Metadata QPS is almost a rounding error.',
          metrics: { 'Upload': '1.5 PB/day', 'Stored': '~3 PB/day', 'Concurrent': '42M streams', 'Egress peak': { value: '~250 Tbps', tone: 'warn' } }
        },
        {
          title: 'API design',
          short: 'API',
          tag: 'Design',
          text: ['Uploads are split in two: the API only hands out <em>where</em> to upload; the bytes go elsewhere. Playback returns a manifest URL, not the video itself.', 'Uploads use a resumable, multipart protocol: a 3 GB file on a phone network <em>will</em> be interrupted, so the client uploads 8–16 MB parts and retries only failed parts.'],
          code: 'POST /v1/videos                 { title, size, contentType }\n  → { videoId, uploadUrls: [presigned part URLs], expiresIn: 3600 }\nPOST /v1/videos/{id}/complete   { parts: [{n, etag}] }\nGET  /v1/videos/{id}            → { title, status: PROCESSING|READY,\n                                    manifestUrl, thumbnails, views }\nGET  /v1/videos/{id}/manifest.m3u8   (served from CDN)\nPOST /v1/videos/{id}/views      { sessionId, watchedSec }',
          highlight: ['api'],
          flows: [['creator', 'api', 'POST /videos'], ['api', 'creator', 'presigned URLs', 'res']]
        },
        {
          title: 'Data model',
          short: 'Data model',
          tag: 'Design',
          text: ['Two very different kinds of data. <b>Metadata</b> (titles, owners, status, renditions) is small, relational and read-heavy: MySQL sharded by <code>video_id</code> with Vitess (what YouTube uses) or Cassandra. <b>Blobs</b> (originals and segments) live in object storage, addressed by key.', 'Segments are immutable once written, which is what makes them perfectly cacheable.'],
          code: 'videos(video_id PK, owner_id, title, description,\n       status, duration_s, created_at)\nrenditions(video_id, codec, height, bitrate_kbps,\n           manifest_key, PRIMARY KEY(video_id, codec, height))\n\nObject keys:\n  raw/{video_id}/original.mov\n  hls/{video_id}/h264_1080p/seg_00042.ts   (4 s each)\n  hls/{video_id}/master.m3u8',
          add: ['meta'],
          addEdges: [['api', 'meta', 'SQL']],
          highlight: ['meta'],
          flows: [['api', 'meta', 'INSERT video', 'write']]
        },
        {
          title: 'Uploads straight to object storage',
          short: 'Presigned',
          tag: 'Design',
          text: ['Streaming 1.5 PB/day through API servers would waste their bandwidth and memory for no benefit. Instead the API returns <b>presigned S3 URLs</b>: the creator’s client PUTs parts directly to the raw bucket, and the API only sees the small “complete” call.', 'When S3 assembles the multipart upload it emits an event (S3 Event Notification → SQS/Kafka). That event, not the client, kicks off processing, so a client that vanishes after uploading still gets its video processed.'],
          add: ['raw'],
          addEdges: [['creator', 'raw', 'PUT parts', 'dashed']],
          sub: { meta: 'status=UPLOADING' },
          flows: [['creator', 'api', 'POST /videos'], ['api', 'creator', 'presigned URLs', 'res'], [['creator', 'raw', 'part 1', 'write'], ['creator', 'raw', 'part 2', 'write']], ['creator', 'api', 'complete'], ['api', 'meta', 'status=UPLOADED', 'write']]
        },
        {
          title: 'The transcoding pipeline as a DAG',
          short: 'Transcode',
          tag: 'Deep dive',
          text: ['A raw upload is unplayable at scale: wrong codec, huge bitrate, one resolution. The pipeline turns it into a <b>bitrate ladder</b>: 144p to 2160p, in H.264 (everything plays it), VP9/AV1 (30–50% smaller, for capable devices).', 'It is modelled as a <b>DAG of tasks</b>: inspect → split into ~10 s chunks → transcode each (chunk × rendition) in parallel → package into HLS/DASH segments → generate thumbnails → mark READY. Splitting is the key trick: a 2-hour film becomes ~700 chunks × 8 renditions = 5,600 independent jobs, finishing in minutes instead of hours.', 'Workers pull tasks from a queue; a scheduler (think Netflix’s Cosmos, or Temporal/Airflow-style) tracks dependencies and fans in results.'],
          add: ['dag', 'workers', 'segs', 'pipe'],
          addEdges: [['raw', 'dag', 'ObjectCreated', 'dashed'], ['dag', 'workers', 'tasks', 'flow'], ['workers', 'segs', 'segments'], ['workers', 'raw', 'read chunk', 'dashed']],
          sub: { meta: 'status=PROCESSING' },
          metrics: { 'Chunks': '700', 'Renditions': '8', 'Parallel jobs': '5,600', 'Wall time': { value: '~6 min', tone: 'ok' } },
          flows: [['raw', 'dag', 'new upload', 'event'], ['dag', 'workers', 'chunk × rendition'], ['raw', 'workers', 'chunk bytes', 'data'], ['workers', 'segs', 'seg_*.ts', 'write'], ['dag', 'meta', 'status=READY', 'write']]
        },
        {
          title: 'Adaptive bitrate: manifests and segments',
          short: 'ABR',
          tag: 'Deep dive',
          text: ['The player does not download “a video”. It fetches a <b>master manifest</b> listing renditions, then a media playlist per rendition, then <b>4-second segments</b> one after another.', 'Before each segment, the player’s ABR algorithm looks at measured throughput and buffer level: on Wi-Fi it climbs to 1080p; walking into a lift, it drops to 360p for the next segment instead of stalling. Because every rendition’s segments start on the same keyframe boundaries, switching is seamless.', 'This is why the backend can be dumb: just HTTP GETs of static, immutable files.'],
          code: '#EXTM3U                         (master.m3u8)\n#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360\nh264_360p/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080\nh264_1080p/index.m3u8',
          add: ['viewer'],
          addEdges: [['viewer', 'segs', 'GET segments', 'dashed']],
          sub: { meta: null },
          metrics: { 'Segment': '4 s', 'Network': '12 → 1.5 Mbps', 'Quality': '1080p → 360p', 'Rebuffers': { value: '0', tone: 'ok' } },
          highlight: ['viewer', 'segs'],
          flows: [['viewer', 'segs', 'master.m3u8'], ['segs', 'viewer', 'ladder', 'res'], ['viewer', 'segs', 'seg 41 @1080p'], ['segs', 'viewer', '2.5 MB', 'data'], ['viewer', 'segs', 'seg 42 @360p'], ['segs', 'viewer', '0.4 MB', 'data']]
        },
        {
          title: 'Delivery through a CDN',
          short: 'CDN',
          tag: 'Design',
          text: ['Serving 250 Tbps from the segment store is impossible, so viewers fetch from a <b>CDN edge</b> a few milliseconds away. Popular content follows a steep power law: ~10% of videos draw ~90% of views, so edge hit ratios above 95% are normal.', 'Segments are immutable, so they get <code>Cache-Control: max-age=31536000, immutable</code>. Manifests for VOD are also static. An <b>origin shield</b> (a mid-tier cache) collapses misses from hundreds of edges into one origin fetch.'],
          add: ['cdn'],
          removeEdges: [['viewer', 'segs']],
          addEdges: [['viewer', 'cdn', 'HTTPS'], ['cdn', 'segs', 'miss → origin', 'dashed']],
          metrics: { 'Edge hit ratio': { value: '97%', tone: 'ok' }, 'Origin egress': '~8 Tbps', 'TTFB': '15 ms' },
          flows: [['viewer', 'cdn', 'seg 42'], ['cdn', 'viewer', 'HIT', 'res'], ['viewer', 'cdn', 'seg 1 (rare)'], ['cdn', 'segs', 'miss'], ['segs', 'cdn', 'segment', 'data'], ['cdn', 'viewer', '200', 'res']]
        },
        {
          title: 'Edge caches inside ISPs (Open Connect)',
          short: 'Open Connect',
          tag: 'Real world',
          text: ['Netflix goes further: it ships its own storage appliances, <b>Open Connect Appliances</b> (OCAs, ~100–300 TB of SSD/HDD each), free to ISPs, which rack them inside their networks. Traffic never crosses the ISP’s paid transit links, and latency drops.', 'Because the catalogue is known in advance, Netflix <b>pre-positions</b> content during off-peak hours (overnight fill) based on predicted popularity per region, so a new season is already on the box in your ISP before you press play. The control plane (in AWS) just steers each player to the healthiest nearby OCA.', 'YouTube does the same with Google Global Cache nodes.'],
          sub: { cdn: 'ISP-embedded OCA' },
          status: { cdn: 'new' },
          highlight: ['cdn'],
          metrics: { 'Served from ISP': { value: '~95%', tone: 'ok' }, 'Fill window': '02:00–08:00', 'Transit cost': { value: '↓↓', tone: 'ok' } },
          flows: [['segs', 'cdn', 'night pre-fill', 'data'], ['viewer', 'cdn', 'seg 7'], ['cdn', 'viewer', 'local HIT', 'res']]
        },
        {
          title: 'Metadata and view counts',
          short: 'Views',
          tag: 'Trade-off',
          text: ['A viral video gets 100k views/s. Doing <code>UPDATE videos SET views = views + 1</code> would melt one row on one shard: a classic <b>hot key</b>.', 'Instead players send view events to Kafka; a stream processor (Flink) dedupes by session, filters bots, aggregates per video per 10 s window and writes batched increments. Counts are <b>eventually consistent</b>, seconds behind, which nobody notices; that is also why YouTube’s counter famously “froze” at 301 while fraud checks caught up.', 'Video page metadata is cached aggressively (Memcached/Redis, plus CDN for public JSON).'],
          add: ['views'],
          addEdges: [['viewer', 'views', 'view events', 'dashed'], ['views', 'meta', 'batched +N']],
          status: {},
          metrics: { 'View events': '1.2M/s', 'DB writes': { value: '~20k/s', tone: 'ok' }, 'Count lag': { value: '~10 s', tone: 'warn' } },
          flows: [[['viewer', 'views', 'view', 'event'], ['viewer', 'views', 'view', 'event']], ['views', 'meta', '+48,213', 'write']]
        },
        {
          title: 'When things fail',
          short: 'Failures',
          tag: 'Failure',
          text: ['<b>Transcoder crash</b>: tasks are idempotent (output key is deterministic: <code>video/rendition/chunk</code>), so the scheduler just re-queues a task whose lease expired. Spot/preemptible instances are fine and cut compute cost 60–70%.', '<b>Poison video</b>: a corrupt file that crashes FFmpeg every time goes to a dead-letter queue after 3 attempts and the creator sees “processing failed”, instead of looping forever.', '<b>Edge failure</b>: the player retries the segment on another CDN host from the manifest’s alternate URLs; with ~20 s of buffer, the viewer never notices.'],
          status: { workers: 'down' },
          metrics: { 'Lease': '2 min', 'Retries': '3 → DLQ', 'Viewer impact': { value: 'none', tone: 'ok' } },
          flows: [['dag', 'workers', 'task 3,117'], ['workers', 'dag', 'lease expired', 'err'], ['dag', 'workers', 'retry 3,117'], ['viewer', 'cdn', 'seg 9 retry']]
        },
        {
          title: 'Final architecture',
          short: 'Recap',
          tag: 'Design',
          text: ['<ul><li><b>Upload path</b>: API issues presigned multipart URLs → raw bucket → event → transcoding DAG of chunk × rendition tasks → immutable segments + manifests.</li><li><b>Playback path</b>: API returns metadata + manifest URL → player does ABR over 4 s segments from the CDN / ISP-embedded caches; origin sees only a few % of traffic.</li><li><b>Counters</b>: events → Kafka → Flink → batched writes; eventually consistent.</li></ul>', 'Interview follow-ups: live streaming (low-latency HLS, 1–2 s segments, no pre-positioning), DRM (Widevine/FairPlay encrypting segments), per-title encoding (choosing the ladder per video by complexity).'],
          status: {},
          metrics: { 'Egress via edge': { value: '97%+', tone: 'ok' }, 'Processing': 'minutes', 'Playback SLO': '99.99%' },
          flows: [['creator', 'raw', 'upload', 'write'], ['raw', 'dag', 'event', 'event'], ['workers', 'segs', 'segments', 'write'], ['viewer', 'cdn', 'segments'], ['cdn', 'viewer', 'video', 'data']]
        }
      ],
      quiz: [
        { q: 'Why do clients upload video directly to object storage with presigned URLs?', options: ['Object storage transcodes automatically', 'It keeps petabytes of upload traffic off the API servers while the API still controls who may upload where', 'Presigned URLs encrypt the video', 'It makes the upload synchronous'], answer: 1, why: 'The API authorizes and signs a narrow, expiring permission; the heavy bytes flow straight to S3, which is built for exactly that.' },
        { q: 'What lets an HLS player switch from 1080p to 360p mid-video without a glitch?', options: ['The server re-encodes on the fly', 'All renditions are cut into aligned segments, so the next segment can come from any rendition', 'The CDN detects bandwidth and swaps files', 'TCP congestion control lowers the resolution'], answer: 1, why: 'Aligned keyframe boundaries mean segment 42 at 360p follows segment 41 at 1080p seamlessly; the choice is made client-side.' },
        { q: 'Why split a video into chunks before transcoding?', options: ['To reduce storage', 'So thousands of chunk × rendition tasks can run in parallel and a failure only retries one small task', 'Because FFmpeg cannot read large files', 'To make segments smaller for the CDN'], answer: 1, why: 'Parallelism cuts a two-hour encode to minutes, and small idempotent tasks make retries cheap.' },
        { q: 'A viral video receives 100k views per second. What is the best way to count them?', options: ['UPDATE the row on every view inside a transaction', 'Stream view events through Kafka, aggregate per window, write batched increments', 'Count in the CDN logs once a month', 'Store a counter in each app server’s memory'], answer: 1, why: 'Batching removes the hot-row bottleneck; the cost is a count that lags by seconds, an acceptable trade.' },
        { q: 'What is the main reason Netflix places caches inside ISP networks?', options: ['To comply with DRM', 'To cut transit bandwidth cost and latency by serving most bytes from inside the viewer’s ISP', 'Because AWS cannot store video', 'To run transcoding near users'], answer: 1, why: 'Egress is the dominant cost and latency factor; pre-filled OCAs serve ~95% of bytes locally.' }
      ]
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'design-ride-sharing',
      title: 'Design a ride-sharing service (Uber / Lyft)',
      summary: 'A million moving drivers reporting every 4 seconds, an in-memory geospatial index, dispatch in under a second, and a trip state machine that must never lose a ride.',
      minutes: 22,
      level: 'Advanced',
      objectives: ['Estimate location-update load and see why the geo index fits in RAM', 'Explain geohash / H3 cells and nearby-driver search', 'Design dispatch so a driver is never double-assigned', 'Model a trip as a state machine with durable transitions', 'Shard the system by city/region and reason about surge and ETA'],
      tags: ['case study', 'geospatial', 'h3', 'geohash', 'websocket', 'dispatch'],
      nodes: {
        rider: { label: 'Rider app', icon: 'mobile', x: 100, y: 120 },
        driver: { label: 'Driver app', icon: 'car', x: 100, y: 380 },
        gw: { label: 'Edge gateway', icon: 'gateway', x: 330, y: 250, sub: 'WebSocket conns' },
        match: { label: 'Dispatch', icon: 'service', x: 560, y: 120, sub: 'matching' },
        pricing: { label: 'Pricing', icon: 'chart', x: 560, y: 250, sub: 'surge per cell' },
        loc: { label: 'Location svc', icon: 'pin', x: 560, y: 380, sub: 'ingest' },
        trip: { label: 'Trip service', icon: 'service', x: 790, y: 120, sub: 'state machine' },
        tripdb: { label: 'Trip DB', icon: 'db', x: 790, y: 250, sub: 'Schemaless/MySQL' },
        geo: { label: 'Geo index', icon: 'map', x: 790, y: 380, sub: 'Redis, H3 cells' },
        eta: { label: 'ETA service', icon: 'clock', x: 330, y: 470, sub: 'road graph' }
      },
      groups: {
        cell: { label: 'Region: San Francisco', x: 450, y: 55, w: 455, h: 385 }
      },
      steps: [
        {
          title: 'Requirements',
          short: 'Requirements',
          tag: 'Design',
          text: ['<b>Functional</b>: riders request a ride from A to B and see a price and ETA up front; nearby drivers get offers and accept; both see each other’s live position; trip is tracked to completion and paid.', '<b>Non-functional</b>: match in a few seconds (p99 &lt; 5 s end to end); location shown to the rider within ~1–2 s of reality; a driver is <b>never assigned to two trips</b>; trips are never lost once accepted; operates in hundreds of cities, each mostly independent; highly available, because downtime is lost revenue for drivers too.'],
          show: ['rider', 'driver', 'gw'],
          edges: [['rider', 'gw', 'request'], ['driver', 'gw', 'location']],
          metrics: { 'Match p99': '< 5 s', 'Location lag': '< 2 s', 'Double-assign': { value: 'never', tone: 'bad' } },
          flows: [['rider', 'gw', 'request ride'], ['driver', 'gw', 'I am here', 'event']]
        },
        {
          title: 'Capacity estimates',
          short: 'Estimates',
          tag: 'Math',
          text: ['Assume <b>1M drivers online</b> at peak worldwide and <b>20M trips/day</b>.', '<ul><li>Location updates: 1M ÷ 4 s = <b>250k writes/s</b>. ~100 bytes each ≈ 25 MB/s ingest: modest bandwidth, but a huge write <em>rate</em>.</li><li>Trips: 20M ÷ 86,400 ≈ 230/s average, ~1,000/s peak. Each request triggers a nearby search: also ~1k/s, small.</li><li>Geo index size: 1M drivers × ~100 B ≈ <b>100 MB</b>. The whole live world fits in the RAM of one machine.</li><li>Location history for analytics: 250k/s × 86,400 × 100 B ≈ 2 TB/day, written to Kafka → cold storage, never to the hot path.</li></ul>'],
          note: 'The hot data is tiny but changes constantly. Keep it in memory, treat it as ephemeral, and never put 250k writes/s into a disk-based relational table.',
          metrics: { 'Loc writes': { value: '250k/s', tone: 'warn' }, 'Trips peak': '1k/s', 'Live index': '~100 MB', 'History': '2 TB/day' }
        },
        {
          title: 'API design',
          short: 'API',
          tag: 'Design',
          text: ['Drivers keep a <b>persistent connection</b> (WebSocket or gRPC stream over HTTP/2) open the whole shift. It carries location up every 4 s and offers <em>down</em>, with no polling, and the connection itself acts as a liveness signal.', 'Riders use plain HTTPS for actions and a push channel for live updates. Every mutating call carries an idempotency key, because mobile networks retry.'],
          code: 'POST /v1/quotes        { pickup, dropoff } → { quoteId, price, surge, eta }\nPOST /v1/trips         { quoteId }  Idempotency-Key: …  → { tripId, status }\nPOST /v1/trips/{id}/cancel\n\nDriver stream (WebSocket):\n  ↑ { type: "loc", lat, lng, heading, speed, ts }   every 4 s\n  ↓ { type: "offer", tripId, pickup, expiresIn: 15 }\n  ↑ { type: "accept", tripId }',
          highlight: ['gw'],
          flows: [['driver', 'gw', 'loc 37.77,-122.41', 'event'], ['gw', 'driver', 'offer trip 88', 'res'], ['driver', 'gw', 'accept 88']]
        },
        {
          title: 'Data model',
          short: 'Data model',
          tag: 'Design',
          text: ['<b>Ephemeral, in memory</b>: each driver’s latest position, status and cell. Losing it is fine: drivers resend within 4 s.', '<b>Durable</b>: trips and their state transitions, written to a sharded store (Uber built Schemaless on MySQL, later Docstore). Trip rows are append-friendly: every transition is recorded with a timestamp, which also gives an audit trail for disputes.'],
          code: 'In memory (geo index):\n  cell:{h3_res9_id} → SET of driver_id\n  driver:{id} → { lat, lng, status: IDLE|OFFERED|ON_TRIP,\n                  cell, updated_at }      TTL 30 s\n\nDurable (trip DB, sharded by city_id + trip_id):\n  trips(trip_id PK, rider_id, driver_id, city_id, status,\n        pickup, dropoff, quote_id, fare, version)\n  trip_events(trip_id, seq, from_status, to_status, at)',
          add: ['trip', 'tripdb', 'geo'],
          edges: [['rider', 'gw'], ['driver', 'gw'], ['trip', 'tripdb', 'durable']],
          highlight: ['geo', 'tripdb'],
          flows: [['trip', 'tripdb', 'INSERT trip', 'write']]
        },
        {
          title: 'Ingesting locations',
          short: 'Locations',
          tag: 'Design',
          text: ['The gateway holds ~1M long-lived connections (~50–100k per box, so 10–20 gateway servers) and forwards each update to the <b>location service</b>. It computes the driver’s H3 cell, updates the in-memory index (move driver from old cell set to new one if it changed) and publishes the raw point to Kafka for history, ETA training and fraud.', 'Updates are fire-and-forget: if one is lost, the next arrives in 4 s. No ack, no retry, no transaction. Choosing <em>weak guarantees on purpose</em> is what makes 250k/s cheap.'],
          add: ['loc'],
          addEdges: [['gw', 'loc', 'loc stream', 'flow'], ['loc', 'geo', 'update cell']],
          metrics: { 'Gateways': '~15', 'Loc writes': '250k/s', 'Index update': '< 1 ms' },
          flows: [[['driver', 'gw', 'loc', 'event'], ['driver', 'gw', 'loc', 'event']], ['gw', 'loc', 'batch of 500', 'event'], ['loc', 'geo', 'SMOVE cell', 'write']]
        },
        {
          title: 'Geospatial index: geohash vs H3',
          short: 'Geo index',
          tag: 'Deep dive',
          text: ['“Find idle drivers within 2 km” cannot scan 1M rows. We bucket the map into <b>cells</b>. <b>Geohash</b> encodes lat/lng as a base-32 string; a 6-char prefix is a ~1.2 × 0.6 km box, and neighbours usually share a prefix. Its rectangles distort near the poles and have awkward edges where adjacent cells have totally different prefixes.', '<b>H3</b> (Uber, open source) tiles the earth with <b>hexagons</b> at 16 resolutions. Every neighbour of a hexagon is the same distance away, so a “k-ring” of radius 1 or 2 around the rider’s cell is a clean, near-circular search area: 7 or 19 cells, each a SET lookup.', 'Alternatives: quadtrees (adapt cell size to density), Redis <code>GEOSEARCH</code> (geohash in a sorted set), S2 cells (Google, Lyft).'],
          highlight: ['geo'],
          sub: { geo: 'kRing(cell, 2)' },
          metrics: { 'Cells searched': '19', 'Res 9 cell': '~0.1 km²', 'Candidates': '~40', 'Lookup': { value: '2 ms', tone: 'ok' } },
          flows: [['loc', 'geo', 'driver 7 → cell X', 'write'], ['geo', 'loc', 'ok', 'res']]
        },
        {
          title: 'Matching and dispatch',
          short: 'Dispatch',
          tag: 'Design',
          text: ['A ride request goes to <b>dispatch</b>: query the geo index for idle drivers in the k-ring, ask the ETA service for real road-time to each (straight-line distance lies: a river or a one-way loop changes everything), rank, and offer to the best one with a 15 s timeout; on decline or timeout, offer to the next.', 'Real systems batch requests every ~2 s and solve a small assignment problem across many riders and drivers at once (globally better than greedy “closest driver”).', '<b>Never double-assign</b>: offering moves the driver IDLE → OFFERED with an atomic compare-and-set (Redis Lua or a per-driver lock with TTL). A second dispatcher sees OFFERED and skips.'],
          add: ['match', 'eta'],
          addEdges: [['gw', 'match', 'ride req'], ['match', 'geo', 'nearby?', 'dashed'], ['match', 'eta', 'ETAs', 'dashed'], ['match', 'trip', 'assign']],
          sub: { geo: null },
          metrics: { 'Candidates': '40 → top 5', 'Offer TTL': '15 s', 'Match time': { value: '1.8 s', tone: 'ok' } },
          flows: [['rider', 'gw', 'request'], ['gw', 'match', 'ride req'], ['match', 'geo', 'kRing idle'], ['geo', 'match', '40 drivers', 'res'], ['match', 'eta', 'road ETAs'], ['eta', 'match', '3,4,6 min', 'res'], ['match', 'geo', 'CAS IDLE→OFFERED', 'write'], ['match', 'gw', 'offer', 'event'], ['gw', 'driver', 'offer', 'event']]
        },
        {
          title: 'The trip state machine',
          short: 'Trip states',
          tag: 'Deep dive',
          text: ['A trip moves through explicit states, and only legal transitions are allowed: <code>REQUESTED → DRIVER_ASSIGNED → ARRIVED → IN_PROGRESS → COMPLETED</code>, with <code>CANCELLED</code> reachable from the early states only.', 'Each transition is a conditional write: <code>UPDATE trips SET status=\'IN_PROGRESS\', version=8 WHERE trip_id=? AND status=\'ARRIVED\' AND version=7</code>. Retries become no-ops, and a “cancel” racing a “start trip” cannot both win.', 'Every committed transition emits an event (via outbox → Kafka) that drives notifications, payment authorisation, receipts and analytics.'],
          highlight: ['trip', 'tripdb'],
          sub: { trip: 'ARRIVED → IN_PROG' },
          code: 'REQUESTED ──assign──▶ DRIVER_ASSIGNED ──arrive──▶ ARRIVED\n    │                     │                          │ start\n    └──cancel──▶ CANCELLED ◀──cancel──┘               ▼\n                                   COMPLETED ◀──end── IN_PROGRESS',
          flows: [['driver', 'gw', 'start trip'], ['gw', 'trip', 'transition'], ['trip', 'tripdb', 'CAS v7→v8', 'write'], ['tripdb', 'trip', '1 row', 'res'], ['trip', 'gw', 'IN_PROGRESS', 'event'], ['gw', 'rider', 'trip started', 'event']]
        },
        {
          title: 'Surge pricing and ETA',
          short: 'Surge, ETA',
          tag: 'Trade-off',
          text: ['<b>Surge</b>: every ~1 min, pricing counts open requests vs idle drivers per H3 cell (from the same location stream) and computes a multiplier, smoothed so neighbouring cells don’t jump wildly. The quote locks the price for a few minutes (<code>quoteId</code>) so the rider pays what they saw.', '<b>ETA</b>: road-network graph (OpenStreetMap-derived) partitioned for fast routing (contraction hierarchies), with edge weights from live traffic computed from those same driver GPS traces, then corrected by an ML model. ETA is called for every candidate in every match, so it must answer in milliseconds.'],
          add: ['pricing'],
          addEdges: [['loc', 'pricing', 'supply', 'dashed'], ['pricing', 'gw', 'quote']],
          sub: { trip: null },
          metrics: { 'Surge window': '60 s', 'Cell demand': '42 req', 'Idle supply': '12', 'Multiplier': { value: '1.8×', tone: 'warn' } },
          flows: [['loc', 'pricing', 'supply per cell', 'event'], ['rider', 'gw', 'quote?'], ['gw', 'pricing', 'quote'], ['pricing', 'gw', '$24 ×1.8', 'res'], ['gw', 'rider', 'price + ETA', 'res']]
        },
        {
          title: 'Sharding by region',
          short: 'Regions',
          tag: 'Deep dive',
          text: ['A rider in Paris never needs a driver in Tokyo, so the natural shard key is <b>geography</b>. Each city (or group of cities) is served by its own cell: dispatch, geo index, pricing and location ingest instances own a set of H3 regions. Gateways route each message by the driver’s current region.', 'Hot spots matter: Manhattan on New Year’s Eve is far busier than a whole small country. Shards are sized by load, not area, and big cities are split by H3 parent cells. Drivers crossing a boundary are handed off; queries near a boundary fan out to both neighbours.', 'Uber’s Ringpop used consistent hashing with gossip to assign geo shards to dispatch nodes and move them when nodes died.'],
          add: ['cell'],
          highlight: ['match', 'pricing', 'loc', 'trip', 'tripdb', 'geo'],
          metrics: { 'Regions': '~600', 'Biggest shard': 'Manhattan', 'Cross-region': { value: 'rare', tone: 'ok' } },
          flows: [['gw', 'loc', 'region=SF'], ['gw', 'match', 'region=SF']]
        },
        {
          title: 'Failure handling',
          short: 'Failures',
          tag: 'Failure',
          text: ['<b>Geo index node dies</b>: it is just a cache of the last 4 s. A replacement starts empty and is full again after one round of updates; meanwhile dispatch serves from the replica or widens to the neighbouring shard. No database restore needed: the system <em>self-heals from the stream</em>.', '<b>Driver loses signal</b>: the driver key’s 30 s TTL expires and they drop out of matching automatically. The phone app buffers trip events (start/end, GPS trail) and replays them on reconnect; idempotency keys make the replay safe.', '<b>Whole datacenter lost</b>: trip state is replicated to a second region; Uber even kept an encrypted copy of active-trip state <em>on the driver’s phone</em> so a failover region could reconstruct in-flight trips.'],
          status: { geo: 'down' },
          metrics: { 'Index rebuild': { value: '~4 s', tone: 'ok' }, 'Driver TTL': '30 s', 'Trips lost': { value: '0', tone: 'ok' } },
          flows: [['match', 'geo', 'kRing idle'], ['geo', 'match', 'unavailable', 'err'], [['driver', 'gw', 'loc', 'event'], ['gw', 'loc', 'loc', 'event']], ['loc', 'geo', 'refill', 'write']]
        },
        {
          title: 'Final architecture',
          short: 'Recap',
          tag: 'Design',
          text: ['<ul><li><b>Persistent connections</b> through an edge gateway carry 250k location updates/s up and offers down.</li><li><b>In-memory H3 index</b> (ephemeral, TTL’d, rebuilt from the stream) answers nearby-driver queries in ms.</li><li><b>Dispatch</b> ranks by road ETA, batches, and locks drivers with compare-and-set.</li><li><b>Trip service</b>: a durable state machine with conditional writes and an event per transition.</li><li><b>Pricing</b> computes surge per cell from the same stream.</li><li>Everything is <b>sharded by geography</b> and sized by load.</li></ul>'],
          status: {},
          metrics: { 'Loc writes': '250k/s', 'Match p99': { value: '< 5 s', tone: 'ok' }, 'Double-assign': { value: '0', tone: 'ok' } },
          flows: [['driver', 'gw', 'loc', 'event'], ['gw', 'loc', 'loc', 'event'], ['rider', 'gw', 'request'], ['gw', 'match', 'match'], ['match', 'trip', 'assign'], ['trip', 'tripdb', 'commit', 'write']]
        }
      ],
      quiz: [
        { q: '1M drivers send a location every 4 s. Where should the latest positions live?', options: ['A sharded PostgreSQL table updated per message', 'An in-memory geospatial index with TTLs, with the raw stream archived via Kafka', 'S3, one object per update', 'Only on the drivers’ phones'], answer: 1, why: '250k writes/s of ephemeral, 100 MB-total data is ideal for RAM; durability is unnecessary because the next update arrives in 4 s.' },
        { q: 'Why do many designs prefer H3 hexagons over geohash rectangles?', options: ['Hexagons use less memory', 'All six neighbours are equidistant, so k-ring searches approximate circles and avoid edge artefacts', 'Geohash cannot represent the southern hemisphere', 'H3 is required by Redis'], answer: 1, why: 'Uniform adjacency makes radius queries and per-cell aggregation (like surge) well behaved.' },
        { q: 'Two dispatchers pick the same idle driver at the same moment. What prevents a double assignment?', options: ['The driver app rejects the second offer', 'An atomic compare-and-set from IDLE to OFFERED; only one succeeds', 'Eventual consistency resolves it later', 'A nightly reconciliation job'], answer: 1, why: 'The state change must be atomic and conditional; the loser sees OFFERED and moves to the next candidate.' },
        { q: 'What is the most natural shard key for dispatch and the geo index?', options: ['rider_id', 'Geographic region (city / H3 parent cell), sized by load', 'Hash of trip_id', 'Driver’s car model'], answer: 1, why: 'Matches are local, so geography keeps each query inside one shard; busy areas are split further.' },
        { q: 'A geo index node crashes. What is the recovery?', options: ['Restore from last night’s backup', 'Start a fresh node; the 4-second location stream refills it almost immediately', 'Pause all matching until engineers intervene', 'Replay a year of Kafka history'], answer: 1, why: 'Because the data is ephemeral and continuously re-sent, the index is self-healing.' }
      ]
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'design-key-value-store',
      title: 'Design a distributed key-value store (Dynamo-style)',
      summary: 'Build an always-writable store like Amazon Dynamo, Cassandra or Riak: consistent hashing, N/R/W quorums, vector clocks, gossip, hinted handoff, Merkle trees and an LSM engine.',
      minutes: 25,
      level: 'Advanced',
      objectives: ['Partition data with consistent hashing and virtual nodes', 'Choose N, R and W and explain what R + W > N buys', 'Detect and resolve conflicting versions with vector clocks', 'Explain gossip, hinted handoff and Merkle-tree anti-entropy', 'Describe why an LSM tree suits write-heavy storage'],
      tags: ['case study', 'dynamo', 'cassandra', 'consistent hashing', 'quorum', 'lsm'],
      nodes: {
        client: { label: 'Client', icon: 'service', x: 100, y: 280, sub: 'shopping cart svc' },
        coord: { label: 'Coordinator', icon: 'coordinator', x: 330, y: 280, sub: 'any node' },
        na: { label: 'Node A', icon: 'node', x: 560, y: 100, sub: 'vnodes ×256' },
        nb: { label: 'Node B', icon: 'node', x: 790, y: 190, sub: 'vnodes ×256' },
        nc: { label: 'Node C', icon: 'node', x: 790, y: 370, sub: 'vnodes ×256' },
        nd: { label: 'Node D', icon: 'node', x: 560, y: 460, sub: 'vnodes ×256' },
        lsm: { label: 'LSM engine', icon: 'layers', x: 560, y: 280, sub: 'memtable → SST' }
      },
      groups: {
        ring: { label: 'Hash ring (RF = 3)', x: 460, y: 45, w: 445, h: 480 }
      },
      steps: [
        {
          title: 'Requirements',
          short: 'Requirements',
          tag: 'Design',
          text: ['<b>Functional</b>: <code>put(key, value)</code> and <code>get(key)</code>; values up to ~1 MB; no joins, no range scans required.', '<b>Non-functional</b>: always writable (Amazon’s cart: a lost “add to cart” is lost money), so we favour <b>availability over strong consistency</b> (AP in CAP terms) with tunable consistency per request; p99 &lt; 10 ms; scale linearly by adding machines; tolerate node, rack and datacenter failures; no single master.', 'This is exactly the brief behind the 2007 Amazon Dynamo paper, the ancestor of Cassandra, Riak, Voldemort and DynamoDB’s design ideas.'],
          show: ['client', 'coord'],
          edges: [['client', 'coord', 'get / put']],
          metrics: { 'p99': '< 10 ms', 'Writes': { value: 'always', tone: 'ok' }, 'CAP': 'AP, tunable' },
          flows: [['client', 'coord', 'put(cart:42)', 'write'], ['coord', 'client', 'ok', 'res']]
        },
        {
          title: 'Capacity estimates',
          short: 'Estimates',
          tag: 'Math',
          text: ['Target: <b>1B keys × ~10 KB</b> average = <b>10 TB</b> of data. With replication factor 3 that is 30 TB.', '<ul><li>Keep nodes ~50% full (room for compaction and rebalancing): 2 TB NVMe per node → 1 TB used → <b>~30–60 nodes</b>.</li><li>Load: 500k reads/s + 100k writes/s. Each write lands on 3 replicas: 300k replica writes/s ÷ 40 nodes ≈ 7.5k writes/s per node, well within an LSM engine on NVMe.</li><li>Network per node: (12.5k reads + 7.5k writes) × 10 KB ≈ 200 MB/s: a 10 Gbps NIC is fine.</li></ul>'],
          metrics: { 'Data': '10 TB', 'Replicated': '30 TB', 'Nodes': '~40', 'Per node': '~20k ops/s' }
        },
        {
          title: 'API design',
          short: 'API',
          tag: 'Design',
          text: ['The API is tiny, but two details matter. Reads can return <b>multiple sibling versions</b> plus an opaque <b>context</b> (the vector clock). Writes pass that context back, telling the store which versions this write supersedes.', 'Consistency is tunable per call: a cart read might use <code>R=1</code> for speed, a checkout read <code>R=QUORUM</code>.'],
          code: 'get(key, consistency=QUORUM)\n  → { values: [v1, v2?], context: <vector clock> }\nput(key, value, context, consistency=QUORUM) → ok\ndelete(key, context)          // writes a tombstone\n\nWire: gRPC / binary protocol, client-side partition-aware\ndriver can route straight to a replica (skips one hop).',
          highlight: ['coord'],
          flows: [['client', 'coord', 'get(cart:42)', 'read'], ['coord', 'client', '[v1,v2] + ctx', 'res']]
        },
        {
          title: 'Data model on each node',
          short: 'Data model',
          tag: 'Design',
          text: ['Each record is the key, the value bytes, a vector clock and a tombstone flag. Keys are hashed (MD5/Murmur3) to a 128-bit or 64-bit <b>token</b> that decides placement.', 'On disk, each node uses an <b>LSM tree</b>: writes go to a commit log (sequential append) and an in-memory memtable; full memtables flush to immutable sorted files (SSTables). We will look closer later.'],
          code: 'record {\n  key:       "cart:42"\n  token:     murmur3(key) = 0x7f3a…\n  value:     <bytes, ≤ 1 MB>\n  clock:     { A: 3, C: 1 }\n  tombstone: false\n  ts:        1734170000123\n}',
          add: ['lsm'],
          addEdges: [['coord', 'lsm', 'local write']],
          highlight: ['lsm'],
          flows: [['coord', 'lsm', 'append + memtable', 'write']]
        },
        {
          title: 'Partitioning: consistent hashing + vnodes',
          short: 'Partition',
          tag: 'Deep dive',
          text: ['With <code>hash(key) mod N</code>, adding one server remaps almost every key. Instead we place servers on a <b>ring</b> of token space; a key belongs to the first node clockwise from its token. Adding a node only steals keys from its neighbours: ~1/N of data moves.', 'One position per server gives lumpy ranges and dumps a failed node’s entire load on one neighbour. So each physical node owns many <b>virtual nodes</b> (Cassandra historically 256, now 16 with smarter allocation): ranges even out, a new node pulls small slices from <em>everyone</em>, and beefier machines simply get more vnodes.'],
          add: ['na', 'nb', 'nc', 'nd', 'ring'],
          edges: [['client', 'coord'], ['na', 'nb', '', 'dashed none'], ['nb', 'nc', '', 'dashed none'], ['nc', 'nd', '', 'dashed none'], ['nd', 'na', '', 'dashed none']],
          remove: ['lsm'],
          sub: { coord: 'token 0x7f3a → B' },
          metrics: { 'Nodes': '4 → 40', 'vnodes/node': '256', 'Data moved on add': { value: '~1/N', tone: 'ok' } },
          flows: [['coord', 'nb', 'owner of 0x7f3a?']]
        },
        {
          title: 'Replication: the preference list',
          short: 'Replicate',
          tag: 'Design',
          text: ['Each key is stored on <b>N = 3</b> nodes: its owner plus the next distinct physical nodes clockwise (skipping vnodes of the same machine, and ideally in different racks/AZs). That ordered list is the key’s <b>preference list</b>.', 'There is no leader: any of the replicas can accept a write, and any node can act as <b>coordinator</b> for a request by forwarding to the preference list. No single node is special, so no single failure stops writes.'],
          addEdges: [['coord', 'nb', 'replica 1'], ['coord', 'nc', 'replica 2'], ['coord', 'nd', 'replica 3']],
          highlight: ['nb', 'nc', 'nd', 'coord'],
          flows: [['client', 'coord', 'put cart:42', 'write'], [['coord', 'nb', 'write', 'write'], ['coord', 'nc', 'write', 'write'], ['coord', 'nd', 'write', 'write']]]
        },
        {
          title: 'Quorums: N, R, W',
          short: 'Quorums',
          tag: 'Trade-off',
          text: ['The coordinator sends to all N replicas but replies after <b>W</b> acknowledgements (writes) or <b>R</b> responses (reads).', '<table><tr><th>N,R,W</th><th>Behaviour</th></tr><tr><td>3,2,2</td><td>R+W&gt;N: every read overlaps the latest write; survives 1 node down</td></tr><tr><td>3,1,1</td><td>Fastest, highest availability, may read stale</td></tr><tr><td>3,1,3</td><td>Fast reads, writes fail if any replica is down</td></tr></table>', 'Latency is set by the W-th / R-th <em>fastest</em> replica, which also hides one slow node. Caveat: even R+W&gt;N is not linearizable under sloppy quorums and concurrent writes; it is “usually up to date”.'],
          sub: { coord: 'N=3 R=2 W=2' },
          metrics: { 'N': '3', 'W': '2', 'R': '2', 'R + W > N': { value: 'yes', tone: 'ok' } },
          flows: [[['coord', 'nb', 'write', 'write'], ['coord', 'nc', 'write', 'write'], ['coord', 'nd', 'write', 'write']], [['nb', 'coord', 'ack', 'res'], ['nc', 'coord', 'ack', 'res']], ['coord', 'client', 'ok (W=2)', 'res']]
        },
        {
          title: 'Conflicts and vector clocks',
          short: 'Vector clocks',
          tag: 'Deep dive',
          text: ['With no leader and partitions allowed, two clients can update the same cart concurrently through different coordinators. Last-write-wins by timestamp would silently drop one (and clocks skew). Dynamo attaches a <b>vector clock</b>: <code>{node: counter}</code> incremented by whichever node coordinates the write.', 'If clock X ≥ Y on every entry, X supersedes Y and Y is discarded. If neither dominates, the writes were <b>concurrent</b>: the store keeps both as <b>siblings</b> and returns both on the next read; the application merges (a cart takes the union of items) and writes back with the merged context.', 'Cassandra chose the simpler path (per-column last-write-wins timestamps); Riak offers vector clocks/dotted version vectors and CRDTs.'],
          code: 'v1 {B:1}          ← put via B\nv2 {B:1, C:1}     ← put via C, read v1 first   (descends v1)\nv3 {B:2}          ← put via B, also from v1    (concurrent with v2!)\nread → [v2, v3]   → app merges → put with ctx {B:2, C:1} → v4 {B:3, C:1}',
          sub: { nb: '{B:2}', nc: '{B:1,C:1}' },
          status: { nb: 'stale', nc: 'stale' },
          highlight: ['nb', 'nc', 'coord'],
          flows: [[['nb', 'coord', 'v3 {B:2}', 'data'], ['nc', 'coord', 'v2 {B:1,C:1}', 'data']], ['coord', 'client', '2 siblings', 'res'], ['client', 'coord', 'merged put', 'write']]
        },
        {
          title: 'Gossip and failure detection',
          short: 'Gossip',
          tag: 'Deep dive',
          text: ['How does every node know the ring and who is alive, without a master? <b>Gossip</b>: every second each node picks 1–3 random peers and exchanges its membership table (node, heartbeat counter, status, tokens). News spreads epidemically: in O(log N) rounds, a few seconds for hundreds of nodes.', 'Failure detection is local and probabilistic: Cassandra’s <b>phi-accrual detector</b> turns heartbeat inter-arrival history into a suspicion level φ, and marks a peer DOWN at φ &gt; 8, which adapts to slow networks instead of using a fixed timeout.', 'Permanent membership changes (adding/decommissioning) are explicit admin actions; transient “down” just reroutes traffic.'],
          sub: { nb: null, nc: null },
          status: { na: 'down' },
          addEdges: [['nb', 'nd', 'gossip', 'dashed both']],
          metrics: { 'Gossip interval': '1 s', 'Fan-out': '3 peers', 'Converge': '~log₂N rounds', 'A suspicion φ': { value: '9.2', tone: 'bad' } },
          flows: [[['nb', 'nc', 'digest', 'event'], ['nd', 'nb', 'digest', 'event']], ['nc', 'nd', 'A silent 6 s', 'event'], ['nd', 'na', 'ping', 'err']]
        },
        {
          title: 'Sloppy quorum and hinted handoff',
          short: 'Hinted handoff',
          tag: 'Failure',
          text: ['Suppose node C (a replica for our key) goes down. A strict quorum would still succeed with B and D, but if two replicas were down writes would fail. Dynamo uses a <b>sloppy quorum</b>: the write goes to the first N <em>healthy</em> nodes on the ring, so A takes C’s place.', 'A stores the write with a <b>hint</b>: “this belongs to C”. When gossip reports C alive again, A replays the hinted writes to C and deletes them. Writes stayed available; consistency is repaired later.', 'Hints are kept only for a window (Cassandra: 3 h by default). After that, a returning node must be repaired by anti-entropy.'],
          status: { nc: 'down' },
          removeEdges: [['coord', 'nc'], ['nb', 'nd']],
          addEdges: [['coord', 'na', 'hint for C', 'warn'], ['na', 'nc', 'replay', 'dashed warn']],
          sub: { na: 'hints: 1,204 for C' },
          flows: [[['coord', 'nb', 'write', 'write'], ['coord', 'nd', 'write', 'write'], ['coord', 'na', 'write + hint C', 'write']], ['coord', 'client', 'ok', 'res']]
        },
        {
          title: 'Anti-entropy with Merkle trees',
          short: 'Merkle trees',
          tag: 'Deep dive',
          text: ['Hints can be lost (the hint holder dies too) and nodes can be down for days, so replicas drift. Comparing 1 TB key by key across the network is absurd. Each node builds a <b>Merkle tree</b> per token range: leaves hash ranges of keys, parents hash children.', 'Two replicas exchange root hashes. Equal → done, nothing to send. Different → descend only into children whose hashes differ, down to the few leaf ranges that actually diverge, then stream just those keys. Cost is proportional to the <em>difference</em>, not the data size.', 'Read repair complements this: when a quorum read sees a stale replica, the coordinator writes the newest version back to it in the background.'],
          status: { nc: 'ok' },
          removeEdges: [['coord', 'na'], ['na', 'nc']],
          addEdges: [['nb', 'nc', 'Merkle diff', 'purple both']],
          sub: { na: null, nc: 'repairing 37 keys' },
          metrics: { 'Range data': '64 GB', 'Hashes exchanged': '~40 KB', 'Keys streamed': { value: '37', tone: 'ok' } },
          flows: [['nb', 'nc', 'root 9f2e', 'data'], ['nc', 'nb', 'root 41aa ≠', 'data'], ['nb', 'nc', 'children', 'data'], ['nb', 'nc', '37 keys', 'write']]
        },
        {
          title: 'Storage engine: the LSM tree',
          short: 'LSM',
          tag: 'Deep dive',
          text: ['Each node must absorb thousands of random writes per second. An <b>LSM tree</b> turns them into sequential I/O: append to the commit log (durability) → insert into the memtable (sorted, in RAM) → when ~64 MB, flush as an immutable <b>SSTable</b>. Background <b>compaction</b> merges SSTables, dropping overwritten values and expired tombstones.', 'Reads check the memtable, then SSTables newest-first; per-SSTable <b>Bloom filters</b> skip files that cannot contain the key, so a typical read touches 1–2 files. Trade-off: great write throughput, some read and space amplification, and compaction I/O to budget for.', 'This is RocksDB, LevelDB, Cassandra, ScyllaDB, HBase and Bigtable.'],
          show: ['client', 'coord', 'lsm', 'nb', 'nc', 'nd', 'ring', 'na'],
          edges: [['client', 'coord'], ['coord', 'lsm', 'local write'], ['coord', 'nb'], ['coord', 'nc'], ['coord', 'nd']],
          sub: { nc: null },
          status: {},
          highlight: ['lsm'],
          code: 'write: commitlog.append() → memtable.put()      (~20 µs)\nflush: memtable (64 MB) → SSTable L0 (immutable)\ncompaction: L0+L1 → L1 … (leveled) / size-tiered\nread:  memtable → bloom(SST_n) → … → SST_1',
          metrics: { 'Write latency': { value: '~20 µs', tone: 'ok' }, 'Bloom FP': '1%', 'SSTables/read': '1–2' },
          flows: [['coord', 'lsm', 'put', 'write'], ['lsm', 'coord', 'ack', 'res']]
        },
        {
          title: 'Final architecture',
          short: 'Recap',
          tag: 'Design',
          text: ['<ul><li><b>Partitioning</b>: consistent hashing with vnodes; scale by adding nodes, ~1/N data moves.</li><li><b>Replication</b>: N=3 along the preference list, across racks/AZs; any node coordinates.</li><li><b>Consistency</b>: tunable R/W quorums; vector clocks expose concurrent siblings.</li><li><b>Membership</b>: gossip + phi-accrual failure detection; no master.</li><li><b>Repair</b>: hinted handoff (short outages), read repair (hot keys), Merkle anti-entropy (everything else).</li><li><b>Storage</b>: LSM tree with commit log, memtable, SSTables, Bloom filters, compaction.</li></ul>', 'Contrast: DynamoDB today uses leader-based Multi-Paxos per partition for strong consistency options; Dynamo’s leaderless design trades that for write availability.'],
          highlight: [],
          sub: { coord: 'N=3 R=2 W=2' },
          metrics: { 'Availability': { value: 'always writable', tone: 'ok' }, 'Consistency': { value: 'eventual / tunable', tone: 'warn' }, 'SPOF': '0' },
          flows: [['client', 'coord', 'put', 'write'], [['coord', 'nb', 'write', 'write'], ['coord', 'nc', 'write', 'write'], ['coord', 'nd', 'write', 'write']], ['coord', 'client', 'ok', 'res']]
        }
      ],
      quiz: [
        { q: 'With N = 3, which setting guarantees each read overlaps the most recent successful write (ignoring sloppy quorums)?', options: ['R = 1, W = 1', 'R = 2, W = 2', 'R = 1, W = 2', 'R = 0, W = 3'], answer: 1, why: 'R + W = 4 &gt; 3, so at least one replica in every read set saw the write.' },
        { q: 'What problem do virtual nodes solve in consistent hashing?', options: ['They encrypt keys', 'They even out range sizes and spread a failed or new node’s load across many peers', 'They remove the need for replication', 'They make range scans possible'], answer: 1, why: 'Many small ranges per machine avoid hot, lumpy partitions and make rebalancing incremental.' },
        { q: 'Two versions have vector clocks {A:2, B:1} and {A:1, B:2}. What should the store do?', options: ['Keep the one with the later wall-clock timestamp', 'Keep both as siblings: they are concurrent', 'Keep {A:2, B:1} because A is the owner', 'Delete both'], answer: 1, why: 'Neither clock dominates, so neither write saw the other; the application must merge.' },
        { q: 'A replica was down for 2 days, well past the hint window. How does it catch up?', options: ['Hinted handoff replays everything', 'Merkle-tree anti-entropy repair finds and streams only divergent ranges', 'It cannot; it must be wiped', 'Gossip carries the missing data'], answer: 1, why: 'Hints cover short outages; anti-entropy repairs arbitrary divergence efficiently.' },
        { q: 'Why does an LSM tree give high write throughput?', options: ['It updates B-tree pages in place', 'Writes become sequential appends plus in-memory inserts; sorting and merging happen later in the background', 'It skips durability', 'It stores everything in RAM only'], answer: 1, why: 'Random writes are converted to sequential I/O; the cost moves to compaction and slightly costlier reads.' }
      ]
    },
    /* ------------------------------------------------------------------ */
    {
      id: 'design-payment-system',
      title: 'Design a payment system (Stripe-like)',
      summary: 'Move money correctly when networks time out and services crash: idempotency keys, a payment state machine, a double-entry ledger, the outbox pattern, reconciliation and PCI tokenization.',
      minutes: 24,
      level: 'Advanced',
      objectives: ['Trace a card payment through a PSP and card networks', 'Use idempotency keys so retries never double-charge', 'Model payments as a state machine and money as a double-entry ledger', 'Handle timeouts with unknown outcomes and reconcile against PSP/bank reports', 'Shrink PCI scope with tokenization'],
      tags: ['case study', 'payments', 'idempotency', 'ledger', 'outbox', 'pci'],
      nodes: {
        client: { label: 'Checkout', icon: 'browser', x: 100, y: 250 },
        vault: { label: 'Card vault', icon: 'shield', x: 330, y: 90, sub: 'tokenization' },
        pay: { label: 'Payment service', icon: 'payment', x: 330, y: 250, sub: 'state machine' },
        psp: { label: 'PSP', icon: 'globe', x: 790, y: 250, sub: 'Adyen / networks' },
        bank: { label: 'Bank reports', icon: 'file', x: 790, y: 90, sub: 'settlement files' },
        db: { label: 'Payments DB', icon: 'db', x: 560, y: 380, sub: 'PostgreSQL' },
        relay: { label: 'Outbox relay', icon: 'repeat', x: 330, y: 380, sub: 'CDC / poller' },
        bus: { label: 'Event bus', icon: 'kafka', x: 330, y: 490, sub: 'Kafka' },
        ledger: { label: 'Ledger', icon: 'table', x: 790, y: 380, sub: 'double-entry' },
        recon: { label: 'Reconciler', icon: 'check', x: 790, y: 490, sub: 'daily + hourly' }
      },
      groups: {
        pci: { label: 'PCI zone', x: 230, y: 25, w: 200, h: 100 }
      },
      steps: [
        {
          title: 'Requirements',
          short: 'Requirements',
          tag: 'Design',
          text: ['<b>Functional</b>: merchants charge a customer’s card (authorise, capture, refund); customers and merchants see payment status; merchants are paid out; everything is auditable.', '<b>Non-functional</b>: <b>correctness above all</b>: never charge twice, never lose a charge, every cent accounted for. Strong consistency for money; high availability (a payments outage stops every merchant’s sales); latency ~1–2 s is acceptable because the card network itself takes that long; security and PCI DSS compliance; full audit history, never update-in-place.', 'Note the shift from earlier case studies: here we happily trade latency and throughput for exactness.'],
          show: ['client', 'pay', 'psp'],
          edges: [['client', 'pay', 'pay'], ['pay', 'psp', 'charge']],
          metrics: { 'Double charges': { value: '0', tone: 'bad' }, 'Lost payments': { value: '0', tone: 'bad' }, 'Latency': '~1–2 s ok' },
          flows: [['client', 'pay', 'Pay $49.00'], ['pay', 'psp', 'charge'], ['psp', 'pay', 'approved', 'res'], ['pay', 'client', 'paid', 'res']]
        },
        {
          title: 'Capacity estimates',
          short: 'Estimates',
          tag: 'Math',
          text: ['Assume <b>10M payments/day</b> (a large processor; Stripe and Adyen do several times more).', '<ul><li>Average 10M ÷ 86,400 ≈ <b>115 TPS</b>; Black Friday peak ~10× ≈ <b>1,500 TPS</b>.</li><li>Each payment produces ~5 state transitions and ~4 ledger entries: ~6k ledger writes/s at peak. A well-tuned sharded Postgres handles this.</li><li>Storage: ~5 KB per payment with events and entries ≈ 50 GB/day, ~18 TB/year, kept for 7–10 years for audit.</li></ul>', 'Throughput is modest. The hard part is not scale but <b>correctness under partial failure</b>.'],
          note: 'Payment systems are rarely limited by QPS. They are limited by how carefully they handle timeouts, retries and disagreements with external parties.',
          metrics: { 'Avg TPS': '115', 'Peak TPS': '1,500', 'Ledger writes': '~6k/s', 'Storage': '18 TB/yr' }
        },
        {
          title: 'The payment flow with a PSP',
          short: 'PSP flow',
          tag: 'Concept',
          text: ['We do not talk to Visa directly. A <b>payment service provider</b> (Adyen, Stripe, Braintree, or an acquiring bank’s gateway) connects to the card networks, which ask the cardholder’s issuing bank to approve.', '<ol><li><b>Authorise</b>: issuer reserves the funds (hold on the card). ~1–2 s.</li><li><b>Capture</b>: merchant confirms (often at shipping); funds will move.</li><li><b>Settlement</b>: days later, money arrives in batches, minus fees, with a settlement report file.</li></ol>', 'So a single “payment” is a long-lived process spanning seconds to days, with an external party whose view of the truth may differ from ours.'],
          highlight: ['psp'],
          sub: { psp: 'auth → capture' },
          flows: [['pay', 'psp', 'authorise $49'], ['psp', 'pay', 'auth_code A91', 'res'], ['pay', 'psp', 'capture $49'], ['psp', 'pay', 'captured', 'res']]
        },
        {
          title: 'API design with idempotency keys',
          short: 'API',
          tag: 'Design',
          text: ['Every mutating request carries an <b>Idempotency-Key</b> chosen by the client (a UUID per checkout attempt). The server records <code>(merchant, key) → request hash, response</code>. A retry with the same key returns the stored response instead of charging again; the same key with a different body is rejected.', 'Why it matters: the client’s request may succeed on our side while the response is lost on the way back. The client <em>must</em> retry and it <em>must</em> be safe. This is Stripe’s public API design.'],
          code: 'POST /v1/payment_intents\nIdempotency-Key: 7c1e…-checkout-8812\n{ amount: 4900, currency: "usd", payment_method: "tok_9f…",\n  capture: "automatic", merchant_order_id: "8812" }\n→ 201 { id: "pi_123", status: "processing" }\n\nPOST /v1/payment_intents/pi_123/capture\nPOST /v1/refunds { payment_intent: "pi_123", amount: 1000 }\nGET  /v1/payment_intents/pi_123   → { status: "succeeded" }',
          sub: { psp: null },
          highlight: ['pay'],
          flows: [['client', 'pay', 'POST key=7c1e'], ['pay', 'client', 'timeout…', 'err'], ['client', 'pay', 'retry key=7c1e'], ['pay', 'client', 'same pi_123', 'res']]
        },
        {
          title: 'Data model: payments and a double-entry ledger',
          short: 'Data model',
          tag: 'Design',
          text: ['Two layers. <b>Payments</b> track the business process and its state. The <b>ledger</b> records money, using <b>double-entry bookkeeping</b>: every movement is a set of entries that sum to zero (debit customer-receivable $49, credit merchant-payable $47.30, credit fee-revenue $1.70).', 'Entries are <b>append-only</b>, never updated. A refund is new entries, not a deleted row. Balances are sums (cached per account). If the books ever don’t balance, you know immediately something is wrong, which is the whole point.', 'Amounts are integers in minor units (cents) with a currency. Never floats.'],
          code: 'payments(id PK, merchant_id, amount_minor BIGINT, currency,\n         status, psp_ref, idempotency_key, version, created_at)\nidempotency_keys(merchant_id, key, request_hash, response,\n                 PRIMARY KEY(merchant_id, key))\nledger_entries(id, txn_id, account_id, amount_minor (+/-),\n               currency, created_at)       -- SUM per txn_id = 0\noutbox(id, aggregate_id, event_type, payload, published_at NULL)',
          add: ['db', 'ledger'],
          addEdges: [['pay', 'db', 'txn'], ['db', 'ledger', 'entries', 'dashed']],
          highlight: ['db', 'ledger'],
          sub: { ledger: '+49.00 −47.30 −1.70' },
          flows: [['pay', 'db', 'INSERT payment', 'write'], ['db', 'ledger', 'Σ entries = 0', 'write']]
        },
        {
          title: 'The payment state machine',
          short: 'States',
          tag: 'Deep dive',
          text: ['Each payment moves through explicit states: <code>CREATED → PROCESSING → AUTHORISED → CAPTURED → SETTLED</code>, with side exits to <code>FAILED</code>, <code>REFUNDED</code>, <code>DISPUTED</code>, and one crucial extra: <b><code>UNKNOWN</code></b>.', 'Transitions are conditional writes guarded by the current state and a version: two workers racing to capture cannot both succeed. Each transition is recorded as an event, giving a full audit trail.', 'We write <code>PROCESSING</code> <em>before</em> calling the PSP. If we crash mid-call, a recovery job finds payments stuck in PROCESSING and resolves them, instead of a charge happening with no record on our side.'],
          code: 'CREATED → PROCESSING ─┬─ ok ────→ AUTHORISED → CAPTURED → SETTLED\n                      ├─ declined → FAILED\n                      └─ timeout ─→ UNKNOWN ─(query PSP)─→ AUTHORISED | FAILED',
          sub: { ledger: null, pay: 'PROCESSING' },
          highlight: ['pay', 'db'],
          flows: [['pay', 'db', 'state=PROCESSING', 'write'], ['pay', 'psp', 'authorise'], ['psp', 'pay', 'approved', 'res'], ['pay', 'db', 'state=AUTHORISED', 'write']]
        },
        {
          title: 'Timeouts and unknown outcomes',
          short: 'Unknown',
          tag: 'Failure',
          text: ['The PSP call times out after 10 s. Did the card get charged? <b>We don’t know.</b> Retrying blindly may double-charge; marking it failed may lose a real charge (and the customer sees money taken for an order we cancelled).', 'Correct handling: mark <code>UNKNOWN</code>, then <b>ask</b>. We send our own payment id as the PSP’s idempotency key / merchant reference, so we can (a) safely retry the <em>same</em> request, which the PSP dedupes, or (b) query “what happened to reference pi_123?”. Only definitive answers move the state; the customer sees “processing” meanwhile.', 'Anything still unresolved is caught by reconciliation later.'],
          sub: { pay: 'UNKNOWN' },
          status: { psp: 'slow' },
          metrics: { 'PSP timeout': '10 s', 'Resolved by query': '99.9%', 'Left for recon': { value: '0.1%', tone: 'warn' } },
          flows: [['pay', 'psp', 'authorise ref=pi_123'], ['psp', 'pay', 'timeout', 'err'], ['pay', 'db', 'state=UNKNOWN', 'write'], ['pay', 'psp', 'GET ref=pi_123'], ['psp', 'pay', 'AUTHORISED', 'res'], ['pay', 'db', 'state=AUTHORISED', 'write']]
        },
        {
          title: 'Exactly-once effects with the outbox',
          short: 'Outbox',
          tag: 'Deep dive',
          text: ['After a payment succeeds we must notify the merchant (webhook), the order service and analytics. Writing to the DB then publishing to Kafka is a <b>dual write</b>: crash between them and the event is lost; publish first and the DB write may fail.', '<b>Transactional outbox</b>: in the <em>same</em> DB transaction as the state change, insert an <code>outbox</code> row. A relay (polling or CDC with Debezium) publishes outbox rows to Kafka and marks them sent. Delivery is at-least-once, so consumers dedupe by event id, which makes the overall <b>effect exactly-once</b>.', 'Same idea downstream: the ledger consumer records the event id with the entries in one transaction.'],
          add: ['relay', 'bus'],
          addEdges: [['db', 'relay', 'outbox rows', 'dashed'], ['relay', 'bus', 'publish']],
          sub: { pay: null },
          status: {},
          flows: [['pay', 'db', 'state + outbox (1 txn)', 'write'], ['db', 'relay', 'new outbox row', 'event'], ['relay', 'bus', 'payment.succeeded', 'event'], ['bus', 'ledger', 'post entries', 'write']]
        },
        {
          title: 'Reconciliation',
          short: 'Reconcile',
          tag: 'Deep dive',
          text: ['Our records, the PSP’s and the bank’s will disagree sometimes: unknown outcomes, late chargebacks, fees that differ, a capture the PSP never received. <b>Reconciliation</b> compares them systematically.', 'Daily (and hourly for high volume), the reconciler loads the PSP settlement report and bank statements, matches each line to our payments by reference and amount, and classifies: matched, missing on our side, missing on theirs, amount mismatch. Mismatches create correcting ledger entries automatically when rules allow, or land in a queue for the finance ops team.', 'Reconciliation is not a nice-to-have: it is the safety net that makes every other bug survivable.'],
          add: ['bank', 'recon'],
          addEdges: [['bank', 'recon', 'settlement file', 'dashed'], ['ledger', 'recon', 'our view']],
          metrics: { 'Lines/day': '10M', 'Auto-matched': { value: '99.98%', tone: 'ok' }, 'Breaks to ops': { value: '~2,000', tone: 'warn' } },
          highlight: ['recon', 'bank', 'ledger'],
          flows: [['bank', 'recon', 'PSP report', 'data'], ['ledger', 'recon', 'our entries', 'data'], ['recon', 'ledger', 'correction', 'write']]
        },
        {
          title: 'Reducing PCI scope with tokenization',
          short: 'Tokenization',
          tag: 'Trade-off',
          text: ['Any system that stores, processes or transmits raw card numbers (PANs) is in <b>PCI DSS scope</b>: hundreds of controls, audits, network segmentation. We want as little as possible inside it.', 'The checkout page loads the card form from the vault/PSP (an iframe like Stripe Elements). The card number goes <b>straight from the browser to the vault</b>, which returns a token like <code>tok_9f…</code>. Our payment service, DB, logs and Kafka only ever see tokens: useless to a thief, so they fall out of scope.', 'Trade-off: dependency on the vault provider (portability of stored cards), but the compliance and breach-risk reduction is enormous.'],
          add: ['vault', 'pci'],
          addEdges: [['client', 'vault', 'PAN', 'danger'], ['vault', 'psp', 'detokenize', 'dashed']],
          highlight: ['vault', 'client'],
          flows: [['client', 'vault', '4242 4242 …', 'data'], ['vault', 'client', 'tok_9f', 'res'], ['client', 'pay', 'pay with tok_9f'], ['pay', 'psp', 'charge tok_9f']]
        },
        {
          title: 'Scaling and availability',
          short: 'Scale',
          tag: 'Design',
          text: ['Shard payments and idempotency keys by <code>merchant_id</code> (all of one merchant’s data together; huge merchants get their own shards). The ledger is sharded by account, with cross-shard transactions avoided by designing entries so each journal posts within one shard, or by using a database built for it (Spanner, CockroachDB, or TigerBeetle for ledgers).', 'Run active-passive or active-active across regions with synchronous replication for the payments DB: losing an acknowledged payment in a failover is unacceptable, so we pay the extra write latency (~10–30 ms).', 'Route PSP calls through several PSPs with failover: if Adyen degrades, new payments go via a second provider.'],
          highlight: ['db', 'psp'],
          metrics: { 'Shard key': 'merchant_id', 'Replication': 'synchronous', 'PSPs': '2+ with failover', 'RPO': { value: '0', tone: 'ok' } },
          flows: [['pay', 'db', 'shard 17', 'write'], ['pay', 'psp', 'route PSP B']]
        },
        {
          title: 'Final architecture',
          short: 'Recap',
          tag: 'Design',
          text: ['<ul><li><b>Tokenization</b> keeps card data in a small PCI zone.</li><li><b>Idempotency keys</b> end to end: client → us, us → PSP.</li><li><b>State machine</b> with conditional writes; PROCESSING before calling out; UNKNOWN resolved by querying.</li><li><b>Double-entry, append-only ledger</b>; integers in minor units.</li><li><b>Outbox + idempotent consumers</b> for exactly-once effects.</li><li><b>Reconciliation</b> against PSP and bank as the final safety net.</li></ul>'],
          highlight: [],
          metrics: { 'Double charges': { value: '0', tone: 'ok' }, 'Books balance': { value: 'Σ = 0', tone: 'ok' }, 'PCI scope': { value: 'vault only', tone: 'ok' } },
          flows: [['client', 'vault', 'card', 'data'], ['client', 'pay', 'pay + key'], ['pay', 'psp', 'authorise'], ['pay', 'db', 'state + outbox', 'write'], ['relay', 'bus', 'event', 'event'], ['bank', 'recon', 'report', 'data']]
        }
      ],
      quiz: [
        { q: 'A client’s payment request times out and it retries. What prevents a double charge?', options: ['The PSP always rejects duplicates by amount', 'An idempotency key: the server returns the stored result for a repeated key', 'A shorter timeout', 'Using UDP instead of TCP'], answer: 1, why: 'The key identifies the logical operation, so the retry maps to the original result instead of a new charge.' },
        { q: 'Your call to the PSP times out. What is the correct next state?', options: ['FAILED, and tell the customer to retry', 'SUCCEEDED, since most calls succeed', 'UNKNOWN, then query the PSP by your reference (or retry idempotently) before deciding', 'Delete the payment record'], answer: 2, why: 'A timeout means the outcome is unknown; guessing either way risks lost or duplicate charges.' },
        { q: 'Why is a double-entry ledger preferred over a single “balance” column?', options: ['It uses less storage', 'Every movement is balanced, append-only entries, so errors are detectable and history is auditable', 'It is faster to update', 'Card networks require it'], answer: 1, why: 'Entries summing to zero is a built-in invariant; balances become derived values with full history.' },
        { q: 'What problem does the transactional outbox solve?', options: ['Slow database queries', 'The dual-write problem: the event is published if and only if the state change committed', 'PCI compliance', 'Card declines'], answer: 1, why: 'The event row commits atomically with the business change; a relay publishes it at least once and consumers dedupe.' },
        { q: 'How does tokenization reduce PCI DSS scope?', options: ['It encrypts the database disk', 'Raw card numbers go only to the vault; other systems handle tokens that are worthless if stolen', 'It removes the need for a PSP', 'It makes payments faster'], answer: 1, why: 'Systems that never touch PANs are out of scope, shrinking audit surface and breach impact.' }
      ]
    }
  ]
});
