SD.module({
  id: 'storage',
  order: 8,
  title: 'Storage, Search & Data Platforms',
  icon: 'storage',
  color: '#65a30d',
  summary: 'Block, file and object storage, how S3-style stores work, search engines and inverted indexes, time-series databases, data warehouses and lakehouses, and geospatial indexes.',
  glossary: [
    { term: 'Block storage', def: 'A raw volume of fixed-size blocks addressed by offset (EBS, a local NVMe SSD). The OS puts a filesystem on top. Lowest latency, attached to one machine.' },
    { term: 'File storage', def: 'A shared hierarchical filesystem (directories, POSIX permissions, locks) mounted over the network by many machines, e.g. NFS, Amazon EFS.' },
    { term: 'Object storage', def: 'A flat namespace of immutable objects (bucket + key → bytes + metadata) accessed over HTTP, e.g. S3, GCS, Azure Blob. Cheap, near-infinite, higher latency.' },
    { term: 'Erasure coding', def: 'Splitting data into <em>k</em> data shards plus <em>m</em> parity shards so that any <em>k</em> of the <em>k+m</em> can rebuild it. Same durability as replication at far lower storage overhead.' },
    { term: 'Presigned URL', def: 'A time-limited URL signed with the server’s credentials that lets a client upload or download one object directly from the object store.' },
    { term: 'Inverted index', def: 'A map from each term to the list of documents (postings) that contain it. The core data structure of full-text search.' },
    { term: 'BM25', def: 'The standard relevance scoring function in Lucene/Elasticsearch: rewards rare terms and term frequency, with saturation and document-length normalisation.' },
    { term: 'Change data capture (CDC)', def: 'Streaming every committed row change out of a database’s log (e.g. via Debezium reading the Postgres WAL) so other systems can stay in sync.' },
    { term: 'Cardinality (time series)', def: 'The number of unique label combinations, i.e. distinct series. High cardinality (a user_id label) is the classic way to break a TSDB.' },
    { term: 'Downsampling', def: 'Replacing old high-resolution data with aggregates (e.g. 10 s points → 5 min averages) to cut storage while keeping trends.' },
    { term: 'OLTP / OLAP', def: 'Online transaction processing (many small reads/writes of single rows) vs online analytical processing (few huge scans and aggregations over many rows).' },
    { term: 'Columnar storage', def: 'Storing each column’s values together on disk, so analytics read only the columns they need and compress them extremely well (Parquet, BigQuery, Snowflake).' },
    { term: 'Lakehouse', def: 'Open columnar files (Parquet) in object storage plus a table format (Iceberg, Delta, Hudi) that adds transactions, schemas and time travel, queried by many engines.' },
    { term: 'Geohash', def: 'An encoding that interleaves latitude and longitude bits into a base-32 string; nearby points usually share a prefix, so a 2-D search becomes a 1-D prefix scan.' },
    { term: 'Quadtree', def: 'A tree that recursively splits a 2-D area into four quadrants, splitting only where points are dense, giving adaptive cells.' }
  ],
  lessons: [
    /* ------------------------------------------------------------------ */
    {
      id: 'storage-types',
      title: 'Block, file and object storage',
      summary: 'Three ways to store bytes, what each is good at, and how replication, RAID and erasure coding keep them from being lost.',
      minutes: 13,
      level: 'Beginner',
      objectives: ['Distinguish block, file and object storage by interface and performance', 'Pick EBS, EFS or S3 for a given workload', 'Explain RAID 0/1/5/10 at a high level', 'Compare 3× replication with erasure coding on overhead and durability'],
      tags: ['ebs', 'efs', 'nfs', 's3', 'raid', 'erasure coding', 'replication'],
      nodes: {
        app1: { label: 'App server A', icon: 'server', x: 110, y: 200 },
        app2: { label: 'App server B', icon: 'server', x: 110, y: 360 },
        block: { label: 'Block volume', icon: 'disk', x: 400, y: 120, sub: 'EBS gp3' },
        file: { label: 'File share', icon: 'file', x: 400, y: 280, sub: 'EFS / NFS' },
        obj: { label: 'Object store', icon: 'storage', x: 400, y: 440, sub: 'S3' },
        d1: { label: 'Disk 1', icon: 'disk', x: 760, y: 90 },
        d2: { label: 'Disk 2', icon: 'disk', x: 760, y: 200 },
        d3: { label: 'Disk 3', icon: 'disk', x: 760, y: 310 },
        d4: { label: 'Disk 4', icon: 'disk', x: 760, y: 420 }
      },
      steps: [
        {
          title: 'Three ways to store bytes',
          short: 'Overview',
          tag: 'Concept',
          text: ['Every system eventually writes bytes somewhere durable. Cloud providers sell three very different products for that, and they differ in <b>interface</b> more than in hardware:', '<ul><li><b>Block</b>: “give me block #812 of this volume” (EBS, local NVMe).</li><li><b>File</b>: “open <code>/shared/reports/q3.csv</code>” (NFS, EFS).</li><li><b>Object</b>: “<code>GET bucket/photos/42.jpg</code>” over HTTP (S3, GCS).</li></ul>', 'The interface decides who can share the data, how fast it is, how much it can grow and what it costs.'],
          show: ['app1', 'block', 'file', 'obj'],
          edges: [['app1', 'block', 'iSCSI/NVMe'], ['app1', 'file', 'NFS'], ['app1', 'obj', 'HTTPS']],
          metrics: { Types: '3', 'Typical use': 'disk / share / blobs' }
        },
        {
          title: 'Block storage: a raw disk',
          short: 'Block',
          tag: 'Concept',
          text: ['A block device is a numbered array of fixed-size blocks (often 4 KB). It knows nothing about files: the OS formats it with ext4 or XFS, and databases like Postgres and MySQL put their data files on it.', 'An EBS volume attaches to <b>one</b> EC2 instance (in one availability zone) and behaves like a local disk over the network: <b>~0.5–1 ms</b> latency, 3,000–16,000 IOPS on gp3, more on io2. A local NVMe SSD gets ~100 µs and hundreds of thousands of IOPS, but dies with the instance.'],
          highlight: ['app1', 'block'],
          sub: { block: 'EBS gp3 · 16k IOPS' },
          metrics: { Latency: { value: '~1 ms', tone: 'ok' }, Sharing: '1 instance', 'Cost': '$0.08/GB-mo' },
          flows: [['app1', 'block', 'write blk 812', 'write'], ['block', 'app1', 'ack', 'res'], ['app1', 'block', 'read blk 77', 'read'], ['block', 'app1', '4 KB', 'data']]
        },
        {
          title: 'File storage: a shared filesystem',
          short: 'File',
          tag: 'Concept',
          text: ['A network filesystem gives many machines the <b>same directory tree</b>, with POSIX semantics: rename, append, permissions, locks. Two app servers can both read <code>/shared/uploads</code>.', 'Amazon EFS, Azure Files and an on-prem NetApp all work like this. The price of sharing is latency (single-digit ms per metadata operation) and cost (EFS Standard ≈ $0.30/GB-month, ~4× EBS). Metadata-heavy workloads (millions of tiny files, <code>ls</code> on huge directories) are painfully slow.'],
          show: ['app1', 'app2', 'block', 'file', 'obj'],
          edges: [['app1', 'block', 'iSCSI/NVMe'], ['app1', 'file', 'NFS'], ['app2', 'file', 'NFS'], ['app1', 'obj', 'HTTPS']],
          highlight: ['app1', 'app2', 'file'],
          metrics: { Latency: { value: '2–10 ms', tone: 'warn' }, Sharing: 'many clients', Cost: '$0.30/GB-mo' },
          flows: [[['app1', 'file', 'open q3.csv', 'read'], ['app2', 'file', 'append log', 'write']], ['file', 'app1', 'bytes', 'data']],
          deep: 'Classic uses: shared home directories, legacy apps that expect a filesystem, ML training data read by many GPU nodes, CMS uploads. Kubernetes exposes it as a ReadWriteMany volume.'
        },
        {
          title: 'Object storage: bytes behind an HTTP API',
          short: 'Object',
          tag: 'Concept',
          text: ['An object store is a giant key-value store for blobs: <code>PUT</code>, <code>GET</code>, <code>DELETE</code>, <code>LIST</code>. Objects are written <b>whole</b> and are immutable: you can’t edit byte 500 of a 2 GB video, you upload a new version.', 'In exchange you get effectively unlimited capacity, 11 nines of durability, access from anywhere (including browsers) and the lowest price: S3 Standard ≈ $0.023/GB-month. First-byte latency is 10–100 ms, but aggregate throughput is enormous because requests spread over thousands of servers.'],
          highlight: ['app1', 'app2', 'obj'],
          addEdges: [['app2', 'obj', 'HTTPS']],
          metrics: { Latency: { value: '20–100 ms', tone: 'warn' }, Capacity: 'unlimited', Cost: { value: '$0.023/GB-mo', tone: 'ok' } },
          flows: [[['app1', 'obj', 'PUT img/42.jpg', 'write'], ['app2', 'obj', 'GET img/7.jpg', 'read']], ['obj', 'app2', '200 · 340 KB', 'data']]
        },
        {
          title: 'Choosing between them',
          short: 'Compare',
          tag: 'Trade-off',
          text: ['<table><tr><th></th><th>Block</th><th>File</th><th>Object</th></tr><tr><td>Interface</td><td>blocks</td><td>POSIX paths</td><td>HTTP keys</td></tr><tr><td>Latency</td><td>&lt;1 ms</td><td>ms</td><td>10–100 ms</td></tr><tr><td>Sharing</td><td>1 host</td><td>many hosts</td><td>anyone</td></tr><tr><td>Scale</td><td>≤64 TB</td><td>PBs</td><td>unlimited</td></tr><tr><td>Use for</td><td>databases, boot disks</td><td>shared dirs</td><td>media, backups, data lakes</td></tr></table>', 'Typical web app: Postgres on block storage, user uploads and backups in S3, and file storage only when legacy code insists on a shared path.'],
          note: 'Databases want block. Humans and legacy apps want files. Everything big, immutable and shared wants objects.',
          highlight: []
        },
        {
          title: 'Disks fail: RAID',
          short: 'RAID',
          tag: 'Concept',
          text: ['Under any of these, physical disks fail: roughly 1–2% per year for HDDs. <b>RAID</b> combines disks in one machine:', '<ul><li><b>RAID 0</b>: stripe across disks. Fast, but any disk failure loses everything.</li><li><b>RAID 1</b>: mirror. Survives one failure, 50% usable.</li><li><b>RAID 5/6</b>: stripe plus 1/2 parity blocks. Good capacity, slow rebuilds.</li><li><b>RAID 10</b>: mirrored pairs, striped. Common for databases.</li></ul>', 'RAID protects against a <em>disk</em> dying, not the server, the rack or the data center. That is why distributed storage replicates across machines instead.'],
          show: ['app1', 'block', 'd1', 'd2', 'd3', 'd4'],
          edges: [['app1', 'block'], ['block', 'd1'], ['block', 'd2'], ['block', 'd3'], ['block', 'd4']],
          sub: { block: 'RAID 5 array', d1: 'A1 B2 Cp', d2: 'A2 Bp C1', d3: 'Ap B1 C2', d4: 'hot spare' },
          metrics: { Layout: 'RAID 5 (3+spare)', Usable: '66%', Survives: '1 disk' },
          flows: [['app1', 'block', 'write stripe A', 'write'], [['block', 'd1', 'A1', 'write'], ['block', 'd2', 'A2', 'write'], ['block', 'd3', 'parity', 'write']]]
        },
        {
          title: 'Replication across machines',
          short: 'Replication',
          tag: 'Design',
          text: ['Distributed stores (HDFS, Ceph, early S3, Cassandra) keep <b>3 full copies</b> on different machines, ideally different racks or availability zones. A write is acknowledged once enough copies are durable.', 'It’s simple and reads are fast (any copy will do), and recovery just copies a replica. The cost is brutal at scale: <b>200% overhead</b>. Storing 1 PB of data needs 3 PB of disk.'],
          sub: { block: 'storage cluster', d1: 'copy 1 · AZ-a', d2: 'copy 2 · AZ-b', d3: 'copy 3 · AZ-c', d4: null },
          remove: ['d4'],
          removeEdges: [['block', 'd4']],
          metrics: { Copies: '3', Overhead: { value: '200%', tone: 'warn' }, 'Raw for 1 PB': '3 PB' },
          flows: [['app1', 'block', 'PUT 1 GB', 'write'], [['block', 'd1', '1 GB', 'write'], ['block', 'd2', '1 GB', 'write'], ['block', 'd3', '1 GB', 'write']], ['block', 'app1', 'ack (3/3)', 'res']]
        },
        {
          title: 'Erasure coding: durability for less disk',
          short: 'Erasure code',
          tag: 'Deep dive',
          text: ['<b>Erasure coding</b> (Reed–Solomon) splits an object into <em>k</em> data shards and computes <em>m</em> parity shards. <b>Any k of the k+m</b> rebuild the original. A common layout is 6+3 or, at hyperscale, 10+4.', 'With 6+3, each shard is 1/6 of the object, so the total is 9/6 = <b>1.5×</b> (50% overhead) yet it survives <b>any 3</b> lost shards, more than 3× replication survives. S3, Azure, GCS, Ceph and HDFS 3 all use it for bulk data.'],
          add: ['d4'],
          addEdges: [['block', 'd4']],
          sub: { block: 'RS(6,3) encoder', d1: 'data shards 1–3', d2: 'data shards 4–6', d3: 'parity shards 1–2', d4: 'parity shard 3' },
          metrics: { Scheme: '6 + 3', Overhead: { value: '50%', tone: 'ok' }, Survives: '3 shard losses', 'Raw for 1 PB': '1.5 PB' },
          flows: [['app1', 'block', 'PUT 1 GB', 'write'], [['block', 'd1', '3 × 167 MB', 'write'], ['block', 'd2', '3 × 167 MB', 'write'], ['block', 'd3', '2 parity', 'write'], ['block', 'd4', '1 parity', 'write']]],
          code: 'replication 3x : 3.0x raw, survives 2 losses\nRS(6,3)        : 1.5x raw, survives 3 losses\nRS(10,4)       : 1.4x raw, survives 4 losses'
        },
        {
          title: 'The catch: repair and read cost',
          short: 'Repair cost',
          tag: 'Trade-off',
          text: ['A disk holding data shards dies. With replication you copy one surviving replica. With erasure coding the cluster must <b>read k shards</b> from k machines and recompute the missing one: 6× the network traffic and CPU for the repair.', 'Small objects suffer too: splitting a 4 KB object into 9 pieces wastes I/O. So real systems mix both: <b>replicate hot and small data</b>, erasure-code large and cold data (Facebook’s f4 warm-blob store moved from 3.6× to 2.1× this way).'],
          status: { d2: 'down', d1: 'busy', d3: 'busy', d4: 'busy' },
          metrics: { 'Repair reads': { value: '6 shards', tone: 'warn' }, 'Data lost': { value: 'none', tone: 'ok' } },
          flows: [['d2', 'block', 'disk failed', 'err'], [['d1', 'block', 'shards', 'read'], ['d3', 'block', 'parity', 'read'], ['d4', 'block', 'parity', 'read']], ['block', 'd2', 'rebuilt shards', 'write']],
          note: 'Replication is cheap to repair and expensive to store; erasure coding is the opposite.'
        },
        {
          title: 'Putting it together',
          short: 'Summary',
          tag: 'Real world',
          text: ['A typical cloud architecture uses all three, each for what it’s good at:', '<ul><li>Postgres primary on io2 <b>block</b> volumes, replicated by the database itself to a standby in another AZ.</li><li>Shared ML datasets or a legacy CMS on <b>EFS</b>.</li><li>User photos, logs, backups and analytics data in <b>S3</b>, where the provider handles erasure coding across 3+ AZs for you.</li></ul>'],
          show: ['app1', 'app2', 'block', 'file', 'obj'],
          edges: [['app1', 'block', 'Postgres data'], ['app1', 'file', 'NFS'], ['app2', 'file', 'NFS'], ['app1', 'obj', 'HTTPS'], ['app2', 'obj', 'HTTPS']],
          status: {},
          sub: { block: 'EBS io2', file: 'EFS', obj: 'S3 · erasure coded' },
          metrics: null,
          flows: [[['app1', 'block', 'WAL fsync', 'write'], ['app2', 'obj', 'PUT backup', 'write']]]
        }
      ],
      quiz: [
        { q: 'A PostgreSQL database needs low-latency random reads and writes. Which storage fits best?', options: ['S3', 'Block storage (EBS / NVMe)', 'An NFS share', 'Glacier'], answer: 1, why: 'Databases do lots of small random I/O and need sub-millisecond latency and fsync semantics, which is what block devices provide.' },
        { q: 'Why can’t you efficiently change 10 bytes in the middle of a 2 GB S3 object?', options: ['S3 encrypts everything', 'Objects are immutable; you must write a new version of the whole object', 'S3 only supports text', 'You can, with a PATCH request'], answer: 1, why: 'Object stores write objects whole. Immutability is what makes them simple to replicate and cache.' },
        { q: 'Compared with 3× replication, a 6+3 erasure-coded layout…', options: ['Uses more disk but repairs faster', 'Uses half the disk and survives more failures, but repair needs to read 6 shards', 'Cannot survive any disk failure', 'Is only usable inside one RAID array'], answer: 1, why: '1.5× vs 3× raw storage and tolerates any 3 losses, but rebuilding a shard reads k=6 others, costing network and CPU.' },
        { q: 'What does RAID <b>not</b> protect you from?', options: ['A single disk failing', 'The whole server or rack failing', 'Slow reads from one disk', 'Bit errors on one disk'], answer: 1, why: 'RAID lives inside one machine. Losing the machine, rack or site loses the array, so you also need replication across machines or backups.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'object-storage',
      title: 'How an object store like S3 works',
      summary: 'Metadata service, data nodes, presigned URLs, multipart uploads, lifecycle tiers and where “eleven nines” comes from.',
      minutes: 14,
      level: 'Intermediate',
      objectives: ['Sketch the internal architecture of an S3-like store', 'Use presigned URLs so uploads bypass your servers', 'Explain multipart upload and why it matters for big files', 'Design lifecycle rules across hot, cold and archive tiers', 'Reason about durability numbers'],
      tags: ['s3', 'presigned url', 'multipart', 'lifecycle', 'glacier', 'durability'],
      nodes: {
        client: { label: 'Mobile client', icon: 'mobile', x: 100, y: 280 },
        api: { label: 'Your API', icon: 'server', x: 340, y: 120 },
        front: { label: 'S3 front end', icon: 'gateway', x: 340, y: 400, sub: 'auth + routing' },
        meta: { label: 'Metadata service', icon: 'db', x: 640, y: 120, sub: 'bucket/key → shards' },
        n1: { label: 'Storage node 1', icon: 'disk', x: 640, y: 300 },
        n2: { label: 'Storage node 2', icon: 'disk', x: 640, y: 400 },
        n3: { label: 'Storage node 3', icon: 'disk', x: 640, y: 500 },
        cold: { label: 'Archive tier', icon: 'storage', x: 890, y: 300, sub: 'Glacier Deep' },
        ia: { label: 'Cold tier', icon: 'storage', x: 890, y: 450, sub: 'Standard-IA' }
      },
      steps: [
        {
          title: 'Buckets, keys and a flat namespace',
          short: 'Data model',
          tag: 'Concept',
          text: ['To users, S3 is simple: a <b>bucket</b> holds objects, each identified by a <b>key</b> such as <code>users/42/avatar.jpg</code>. The slashes are just characters; there are no real directories. <code>LIST prefix=users/42/</code> fakes them.', 'Each object is bytes (up to 5 TB) plus metadata: size, content type, ETag (a checksum), custom headers, version id.'],
          show: ['client', 'front'],
          edges: [['client', 'front', 'HTTPS']],
          metrics: { 'Max object': '5 TB', Keys: 'flat namespace' },
          flows: [['client', 'front', 'GET b/users/42…'], ['front', 'client', '200 · ETag', 'res']],
          code: 'PUT    /photos/users/42/avatar.jpg\nGET    /photos/users/42/avatar.jpg\nGET    /photos?list-type=2&prefix=users/42/\nDELETE /photos/users/42/avatar.jpg'
        },
        {
          title: 'Inside: metadata separated from data',
          short: 'Internals',
          tag: 'Deep dive',
          text: ['Behind the front end, an S3-like store separates two jobs:', '<ul><li>A <b>metadata service</b>: a sharded, replicated key-value index mapping <code>bucket/key</code> to object size, checksum and the list of shard locations. It’s partitioned by key prefix.</li><li><b>Storage nodes</b>: dumb, dense servers full of disks storing erasure-coded shards.</li></ul>', 'A PUT streams bytes to storage nodes first, then commits the metadata record. Only then does the object “exist”. Since late 2020 S3 offers strong read-after-write consistency on this commit.'],
          show: ['client', 'front', 'meta', 'n1', 'n2', 'n3'],
          edges: [['client', 'front', 'HTTPS'], ['front', 'meta'], ['front', 'n1'], ['front', 'n2'], ['front', 'n3']],
          metrics: { 'PUT steps': '2 (data, then index)', Consistency: 'read-after-write' },
          flows: [['client', 'front', 'PUT 12 MB', 'write'], [['front', 'n1', 'shards', 'write'], ['front', 'n2', 'shards', 'write'], ['front', 'n3', 'parity', 'write']], ['front', 'meta', 'commit key→shards', 'write'], ['front', 'client', '200 ETag', 'res']]
        },
        {
          title: 'Reads and immutability',
          short: 'Reads',
          tag: 'Concept',
          text: ['A GET looks up the key in the metadata service, then fetches shards in parallel from storage nodes. Because objects are <b>immutable</b>, any shard copy is always correct: no locking, no in-place updates, trivially cacheable by CDNs.', 'To “update” you PUT a new object under the same key; with versioning on, the old version stays retrievable. Requests per prefix scale: S3 handles ~3,500 writes and 5,500 reads per second <em>per prefix</em>, and partitions hot prefixes automatically.'],
          highlight: ['front', 'meta', 'n1', 'n2'],
          flows: [['client', 'front', 'GET avatar.jpg', 'read'], ['front', 'meta', 'lookup key', 'read'], ['meta', 'front', 'shards @n1,n2', 'data'], [['n1', 'front', 'shard', 'data'], ['n2', 'front', 'shard', 'data']], ['front', 'client', '200 · 340 KB', 'res']]
        },
        {
          title: 'Don’t proxy uploads through your servers',
          short: 'Proxy pain',
          tag: 'Pitfall',
          text: ['A naive app receives a 200 MB video on its API servers and then re-uploads it to S3. Every byte crosses your fleet twice, ties up a worker for the whole upload, and your bandwidth bill doubles.', 'With 1,000 concurrent uploads at 2 MB/s each, your API tier needs 2 GB/s of ingress just to act as a pipe.'],
          show: ['client', 'api', 'front', 'meta', 'n1', 'n2', 'n3'],
          edges: [['client', 'api', 'POST video'], ['api', 'front', 'PUT video'], ['front', 'meta'], ['front', 'n1'], ['front', 'n2'], ['front', 'n3']],
          status: { api: 'hot' },
          metrics: { 'API ingress': { value: '2 GB/s', tone: 'bad' }, 'Workers busy': { value: '1,000', tone: 'bad' } },
          flows: [['client', 'api', '200 MB video', 'write'], ['api', 'front', '200 MB again', 'write']]
        },
        {
          title: 'Presigned URLs: upload direct to storage',
          short: 'Presigned',
          tag: 'Design',
          text: ['Instead, the client asks your API for permission. The API checks auth and quota, then signs a URL with its credentials: it encodes bucket, key, method, expiry (say 15 minutes) and optional content-type/size limits.', 'The client PUTs the bytes <b>directly to S3</b> with that URL. Your API handled one tiny JSON request. Downloads of private files work the same way with a presigned GET (or signed CDN URLs).'],
          edges: [['client', 'api', 'ask URL'], ['client', 'front', 'PUT (signed)'], ['front', 'meta'], ['front', 'n1'], ['front', 'n2'], ['front', 'n3']],
          status: {},
          metrics: { 'API ingress': { value: '~1 KB/upload', tone: 'ok' }, 'URL expiry': '15 min' },
          flows: [['client', 'api', 'POST /uploads'], ['api', 'client', 'presigned URL', 'res'], ['client', 'front', 'PUT 200 MB', 'write'], ['front', 'api', 'S3 event: created', 'event']],
          code: 'https://media.s3.amazonaws.com/u/42/v.mp4\n  ?X-Amz-Algorithm=AWS4-HMAC-SHA256\n  &X-Amz-Expires=900\n  &X-Amz-Signature=3f9c…',
          deep: 'Use S3 event notifications (to SQS/Lambda) to learn when the upload finished, then kick off processing (thumbnails, transcoding). Never trust the client’s claim that it uploaded.'
        },
        {
          title: 'Multipart upload for large objects',
          short: 'Multipart',
          tag: 'Concept',
          text: ['Uploading a 5 GB file in one request is fragile: a dropped connection at 99% means starting over. <b>Multipart upload</b> splits it into parts (5 MB–5 GB each, up to 10,000 parts):', '<ol><li><code>CreateMultipartUpload</code> → upload id</li><li>PUT parts <b>in parallel</b>, retrying only the ones that fail</li><li><code>CompleteMultipartUpload</code> with the list of part ETags</li></ol>', 'Parallel parts also saturate bandwidth: 8 parallel 64 MB parts can go several times faster than one stream.'],
          show: ['client', 'front', 'meta', 'n1', 'n2', 'n3'],
          edges: [['client', 'front', 'parts ×80'], ['front', 'meta'], ['front', 'n1'], ['front', 'n2'], ['front', 'n3']],
          metrics: { File: '5 GB', 'Part size': '64 MB', Parts: '80', 'Retry unit': { value: '64 MB', tone: 'ok' } },
          flows: [['client', 'front', 'create upload'], [['client', 'front', 'part 1', 'write'], ['client', 'front', 'part 2', 'write'], ['client', 'front', 'part 3', 'write']], ['front', 'client', 'part 2 failed', 'err'], ['client', 'front', 'retry part 2', 'write'], ['client', 'front', 'complete', 'req'], ['front', 'meta', 'commit', 'write']],
          note: 'Set a lifecycle rule to abort incomplete multipart uploads after a few days, or the orphaned parts quietly cost money.'
        },
        {
          title: 'Lifecycle tiers: hot, cold, archive',
          short: 'Tiers',
          tag: 'Trade-off',
          text: ['Most objects are read heavily for days and then almost never. Storage classes trade price for access cost and latency:', '<table><tr><th>Class</th><th>$/GB-mo</th><th>Retrieval</th></tr><tr><td>Standard</td><td>0.023</td><td>ms, free</td></tr><tr><td>Standard-IA</td><td>0.0125</td><td>ms, $0.01/GB</td></tr><tr><td>Glacier Flexible</td><td>0.0036</td><td>minutes–hours</td></tr><tr><td>Glacier Deep Archive</td><td>0.00099</td><td>up to 12–48 h</td></tr></table>', 'A <b>lifecycle rule</b> moves objects automatically, e.g. to IA after 30 days, Deep Archive after 180, delete after 7 years.'],
          add: ['ia', 'cold'],
          addEdges: [['n3', 'ia', 'after 30 d', 'dashed'], ['ia', 'cold', 'after 180 d', 'dashed']],
          highlight: ['n3', 'ia', 'cold'],
          metrics: { '1 PB in Standard': '$23.5k/mo', '1 PB in Deep Archive': { value: '$1k/mo', tone: 'ok' } },
          flows: [['n3', 'ia', 'transition', 'data'], ['ia', 'cold', 'transition', 'data']],
          deep: 'Watch minimum storage durations (30 days for IA, 180 for Deep Archive) and per-object fees: tiering millions of 2 KB objects can cost more than it saves. S3 Intelligent-Tiering moves objects automatically based on access, for a small monitoring fee.'
        },
        {
          title: 'Durability math: “eleven nines”',
          short: 'Durability',
          tag: 'Math',
          text: ['S3 advertises 99.999999999% annual durability. That means storing 10 million objects, you expect to lose one every 10,000 years.', 'Where does it come from? Shards spread across 3+ AZs, any k of k+m reconstruct, background scrubbing verifies checksums, and failed disks are repaired within hours. Data is lost only if <b>more than m shards</b> of the same object die <em>within one repair window</em>, which is astronomically unlikely when failures are independent.'],
          show: ['client', 'front', 'meta', 'n1', 'n2', 'n3'],
          edges: [['front', 'meta'], ['front', 'n1'], ['front', 'n2'], ['front', 'n3']],
          status: { n2: 'down' },
          metrics: { Durability: { value: '11 nines', tone: 'ok' }, Availability: '99.99%', 'Repair window': 'hours' },
          flows: [['n2', 'front', 'disk lost', 'err'], [['n1', 'front', 'shards', 'read'], ['n3', 'front', 'parity', 'read']], ['front', 'n3', 'rebuild shard', 'write']],
          note: 'Durability (data not lost) and availability (can I read it right now) are different promises: S3 Standard is 11 nines durable but “only” 99.99% available.'
        },
        {
          title: 'What durability doesn’t cover',
          short: 'Human error',
          tag: 'Pitfall',
          text: ['Eleven nines protects against hardware. It does nothing if <b>you</b> run <code>aws s3 rm --recursive</code> on the wrong bucket, a bug overwrites objects, or ransomware encrypts them with stolen credentials.', 'Defences: <b>versioning</b> (deletes become recoverable markers), <b>Object Lock</b> / WORM retention, MFA delete, cross-region or cross-account <b>replication</b>, and least-privilege IAM.'],
          status: {},
          highlight: ['meta'],
          metrics: { Versioning: { value: 'on', tone: 'ok' }, 'Object Lock': '90 days' },
          flows: [['front', 'meta', 'DELETE key', 'err'], ['meta', 'front', 'delete marker', 'res']]
        }
      ],
      quiz: [
        { q: 'Why do apps hand clients presigned URLs instead of accepting uploads themselves?', options: ['Presigned URLs are encrypted twice', 'Bytes go straight to the object store, so the API tier does not carry the upload traffic', 'S3 refuses uploads from servers', 'It removes the need for authentication'], answer: 1, why: 'The API still authorises (it signs the URL), but the heavy bytes skip your servers entirely.' },
        { q: 'A 20 GB upload over a flaky mobile connection keeps failing near the end. Best fix?', options: ['Increase the HTTP timeout', 'Use multipart upload so only failed parts are retried, in parallel', 'Compress it with gzip', 'Store it on EBS instead'], answer: 1, why: 'Multipart turns one fragile request into many small retryable ones and parallelises the transfer.' },
        { q: 'Logs are read for a week and must be kept 7 years for compliance. A sensible lifecycle?', options: ['Keep everything in Standard forever', 'Standard → IA after 30 days → Deep Archive after ~180 days → expire at 7 years', 'Deep Archive from day one', 'Delete after a week'], answer: 1, why: 'Match the tier to the access pattern: fast and pricier while hot, ~20× cheaper once rarely touched.' },
        { q: 'S3 is 11 nines durable. Which event can still lose your data?', options: ['Two disks failing at once', 'An AZ outage', 'An engineer deleting the bucket contents without versioning', 'A storage node rebooting'], answer: 2, why: 'Durability guards against hardware. Human and software errors need versioning, Object Lock and replication to another account.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'search-engines',
      title: 'Search engines and inverted indexes',
      summary: 'Why SQL LIKE can’t power search, how an inverted index and BM25 work, and how Elasticsearch shards, refreshes and stays in sync with your database.',
      minutes: 15,
      level: 'Intermediate',
      objectives: ['Explain why LIKE \'%term%\' forces a full scan', 'Build an inverted index from tokenised, normalised text', 'Describe TF-IDF and BM25 ranking intuitively', 'Explain Elasticsearch shards, replicas and near-real-time refresh', 'Keep a search index in sync with CDC instead of dual writes'],
      tags: ['elasticsearch', 'opensearch', 'lucene', 'inverted index', 'bm25', 'cdc', 'full-text search'],
      nodes: {
        user: { label: 'User', icon: 'user', x: 100, y: 280 },
        api: { label: 'Search API', icon: 'server', x: 330, y: 280 },
        db: { label: 'Postgres', icon: 'db', x: 600, y: 100, sub: 'products · 50M rows' },
        cdc: { label: 'CDC pipeline', icon: 'stream', x: 870, y: 100, sub: 'Debezium → Kafka' },
        indexer: { label: 'Indexer', icon: 'worker', x: 870, y: 300, sub: 'consumer' },
        s0: { label: 'Shard 0', icon: 'search', x: 600, y: 260, sub: 'primary · node A' },
        s1: { label: 'Shard 1', icon: 'search', x: 600, y: 360, sub: 'primary · node B' },
        s2: { label: 'Shard 0 replica', icon: 'search', x: 600, y: 460, sub: 'replica · node C' }
      },
      steps: [
        {
          title: 'Why LIKE \'%x%\' fails',
          short: 'LIKE scan',
          tag: 'Pitfall',
          text: ['The first search box is usually <code>WHERE title LIKE \'%wireless headphones%\'</code>. A B-tree index sorts strings by their prefix, so a leading wildcard can’t use it: Postgres reads <b>every row</b>.', 'On 50 million products that is a multi-second sequential scan per keystroke. Worse, it is not even good search: no ranking, no “headphone” matching “headphones”, no typo tolerance, and “Headphones, Wireless” doesn’t match at all.'],
          show: ['user', 'api', 'db'],
          edges: [['user', 'api'], ['api', 'db', 'LIKE %…%']],
          status: { db: 'hot' },
          metrics: { 'Rows scanned': { value: '50,000,000', tone: 'bad' }, Latency: { value: '6.8 s', tone: 'bad' }, Ranking: 'none' },
          flows: [['user', 'api', 'q=wireless head…'], ['api', 'db', 'Seq Scan', 'read'], ['db', 'api', '412 rows (unsorted)', 'data'], ['api', 'user', 'slow + bad', 'err']]
        },
        {
          title: 'Flip it: the inverted index',
          short: 'Inverted idx',
          tag: 'Concept',
          text: ['A book’s index doesn’t list pages and their words; it lists <b>words and their pages</b>. A search engine does the same: for every term, keep a sorted <b>postings list</b> of document ids containing it (plus positions and frequencies).', 'Finding documents with “wireless” is now a single dictionary lookup instead of a scan. The dictionary itself is stored as a compact finite-state transducer in Lucene, so lookups are microseconds.'],
          show: ['user', 'api', 's0'],
          edges: [['user', 'api'], ['api', 's0', 'term lookup']],
          status: {},
          sub: { s0: 'term → [doc ids]' },
          metrics: { 'Docs touched': { value: '~2,000', tone: 'ok' }, Latency: { value: '8 ms', tone: 'ok' } },
          flows: [['api', 's0', 'postings(wireless)', 'read'], ['s0', 'api', '[3, 17, 42, …]', 'data']],
          code: 'doc 3 : "Wireless Noise-Cancelling Headphones"\ndoc 17: "Wireless mouse"\ndoc 42: "Sony headphones, wireless"\n\nwireless   → [3, 17, 42]\nheadphon   → [3, 42]\nnois       → [3]\nmous       → [17]\nsoni       → [42]'
        },
        {
          title: 'Analysis: tokenise and normalise',
          short: 'Analyzers',
          tag: 'Concept',
          text: ['Before indexing, each text field goes through an <b>analyzer</b>, and queries go through the same one:', '<ol><li><b>Tokenise</b>: split on whitespace/punctuation → <code>Noise</code>, <code>Cancelling</code></li><li><b>Lowercase</b> and fold accents (<code>café</code> → <code>cafe</code>)</li><li>Drop <b>stop words</b> (optional): the, a, of</li><li><b>Stem</b>: headphones → headphon, running → run</li><li>Optional synonyms (tv ↔ television), n-grams for autocomplete</li></ol>', 'If index-time and query-time analysis differ, matches silently disappear. That is the most common “search is broken” bug.'],
          highlight: ['s0'],
          code: '"Sony Headphones, WIRELESS!"\n → tokens:   [Sony, Headphones, WIRELESS]\n → lower:    [sony, headphones, wireless]\n → stemmed:  [soni, headphon, wireless]',
          flows: [['api', 's0', 'analyze(query)', 'req'], ['s0', 'api', 'tokens', 'data']]
        },
        {
          title: 'Answering a multi-term query',
          short: 'Intersect',
          tag: 'Example',
          text: ['Query “wireless headphones” becomes terms <code>wireless</code> and <code>headphon</code>. For an AND query, the engine <b>intersects</b> the two sorted postings lists, skipping ahead with skip lists; for OR it unions them.', 'Phrase queries (“noise cancelling”) also check stored <b>positions</b>: the terms must be adjacent. Filters like <code>price &lt; 100</code> use separate numeric structures (BKD trees) and cached bitsets.'],
          code: 'wireless → [3, 17, 42, 88, 120]\nheadphon → [3, 42, 120, 311]\nAND      → [3, 42, 120]',
          metrics: { 'Postings read': '9', Matches: '3' },
          flows: [[['api', 's0', 'wireless', 'read'], ['api', 's0', 'headphon', 'read']], ['s0', 'api', '[3, 42, 120]', 'data'], ['api', 'user', 'results', 'res']]
        },
        {
          title: 'Ranking: TF-IDF and BM25',
          short: 'Ranking',
          tag: 'Math',
          text: ['Matching isn’t enough; we must <b>order</b> by relevance. Intuition:', '<ul><li><b>Term frequency (TF)</b>: a doc mentioning “headphones” 5 times is likelier about headphones.</li><li><b>Inverse document frequency (IDF)</b>: rare terms matter more; “sony” beats “the”.</li><li><b>Length normalisation</b>: a match in a 5-word title counts more than in a 5,000-word manual.</li></ul>', '<b>BM25</b>, Lucene’s default, refines TF-IDF so that term frequency <em>saturates</em> (the 20th mention adds little). Real products then blend in business signals: popularity, recency, conversion rate, personalisation.'],
          code: 'score(D,Q) = Σ IDF(t) · tf·(k1+1) / (tf + k1·(1 − b + b·|D|/avgdl))\n             k1 ≈ 1.2   b ≈ 0.75',
          highlight: ['s0'],
          flows: [['s0', 'api', 'top 10 by BM25', 'data']]
        },
        {
          title: 'Elasticsearch: shards and replicas',
          short: 'Shards',
          tag: 'Design',
          text: ['An Elasticsearch (or OpenSearch) index is split into <b>primary shards</b>, each a complete Lucene index over a subset of documents (routed by hash of doc id). Each primary has <b>replica shards</b> on other nodes for failover and extra read capacity.', 'A query is <b>scatter-gather</b>: the coordinating node sends it to one copy of every shard, each returns its local top-k, and the coordinator merges them. Aim for shards of roughly 10–50 GB; you can’t change the primary count without reindexing.'],
          show: ['user', 'api', 's0', 's1', 's2'],
          edges: [['user', 'api'], ['api', 's0'], ['api', 's1'], ['api', 's2', '', 'dashed']],
          sub: { s0: null },
          metrics: { Primaries: '2', Replicas: '1 each', 'Shard size': '~30 GB' },
          flows: [['user', 'api', 'q=wireless…'], [['api', 's1', 'query', 'read'], ['api', 's2', 'query', 'read']], [['s1', 'api', 'top 10', 'data'], ['s2', 'api', 'top 10', 'data']], ['api', 'user', 'merged top 10', 'res']],
          deep: 'Deep pagination (page 500) is expensive because every shard must return from+size hits for merging; use search_after cursors instead. Too many tiny shards waste heap; each shard costs memory and file handles.'
        },
        {
          title: 'Near-real-time, not real-time',
          short: 'NRT refresh',
          tag: 'Trade-off',
          text: ['Writes go to an in-memory buffer and a <b>translog</b> (for durability). Every <b>refresh</b> (default 1 s) the buffer becomes a new immutable <b>segment</b> that searches can see. Segments are periodically merged in the background.', 'So a product saved now appears in search up to ~1 s later. Bulk loads often set <code>refresh_interval: 30s</code> or <code>-1</code> to index much faster. Search is <b>eventually consistent</b> with your source of truth, by design.'],
          highlight: ['s0', 's1'],
          metrics: { 'Refresh interval': '1 s', 'Visible after': { value: '≤ 1 s', tone: 'warn' } },
          flows: [['api', 's0', 'index doc 991', 'write'], ['s0', 's2', 'replicate', 'write'], ['s0', 'api', 'ack (not yet visible)', 'res']]
        },
        {
          title: 'Keeping it in sync: dual writes break',
          short: 'Dual writes',
          tag: 'Pitfall',
          text: ['Tempting design: the app writes to Postgres <em>and</em> to Elasticsearch. But the two writes aren’t atomic. If the ES call times out after the DB commit, search is stale forever; if two updates race, ES can end up with the older one.', 'There is no transaction spanning both systems, so dual writes drift apart over weeks of retries, deploys and partial failures.'],
          show: ['user', 'api', 'db', 's0', 's1', 's2'],
          edges: [['user', 'api'], ['api', 'db', 'write'], ['api', 's0', 'write']],
          status: { s0: 'stale' },
          metrics: { 'Rows in DB': '50,000,000', 'Docs in ES': { value: '49,982,113', tone: 'bad' } },
          flows: [['api', 'db', 'UPDATE price', 'write'], ['db', 'api', 'commit', 'res'], ['api', 's0', 'index doc', 'write'], ['s0', 'api', 'timeout', 'err']]
        },
        {
          title: 'CDC: the database log drives the index',
          short: 'CDC',
          tag: 'Design',
          text: ['Make Postgres the single source of truth and <b>stream its changes</b>. Debezium reads the write-ahead log (logical replication) and publishes every committed insert/update/delete to Kafka, keyed by primary key so changes to one row stay ordered.', 'An indexer consumes the topic and writes to Elasticsearch idempotently (doc id = primary key, using the DB version as external version). If ES is down, events wait in Kafka; nothing is lost, it just catches up.'],
          show: ['user', 'api', 'db', 'cdc', 'indexer', 's0', 's1', 's2'],
          edges: [['user', 'api'], ['api', 'db', 'write'], ['db', 'cdc', 'WAL'], ['cdc', 'indexer', 'events', 'flow'], ['indexer', 's0'], ['indexer', 's1'], ['api', 's1', 'search', 'dashed']],
          status: {},
          metrics: { 'Index lag': { value: '~1–2 s', tone: 'ok' }, Drift: { value: 'none', tone: 'ok' } },
          flows: [['api', 'db', 'UPDATE price', 'write'], ['db', 'cdc', 'WAL change', 'event'], ['cdc', 'indexer', 'product 42 v7', 'event'], ['indexer', 's0', 'upsert doc 42', 'write']],
          note: 'Search indexes are derived data: always rebuildable from the source of truth, never the source of truth themselves.'
        },
        {
          title: 'Reindexing without downtime',
          short: 'Reindex',
          tag: 'Real world',
          text: ['Changing an analyzer or mapping means rebuilding the index. Standard playbook: create <code>products_v2</code>, backfill it from a DB snapshot, let the CDC consumer write to both, then atomically switch the <b>alias</b> <code>products</code> from v1 to v2.', 'Readers always query the alias, so the switch is instant and reversible. This is also why you keep the Kafka topic retention long enough to replay from the snapshot point.'],
          highlight: ['indexer', 's0', 's1'],
          sub: { s0: 'products_v2 (new)', s1: 'products_v2 (new)' },
          status: { s0: 'new', s1: 'new' },
          flows: [['indexer', 's0', 'backfill', 'write'], ['indexer', 's1', 'backfill', 'write'], ['api', 's1', 'alias → v2', 'read']]
        }
      ],
      quiz: [
        { q: 'Why can’t a normal B-tree index speed up <code>LIKE \'%phone%\'</code>?', options: ['B-trees only store numbers', 'The leading wildcard means the sorted prefix order is useless, so every row is scanned', 'LIKE is disabled on indexed columns', 'The index is too small'], answer: 1, why: 'B-trees find values by prefix. With an unknown prefix the database must check every row.' },
        { q: 'A user searches “Running Shoes” but docs containing “run shoe” don’t match. Likely cause?', options: ['Too few shards', 'Index-time and query-time analyzers differ (e.g. no stemming at query time)', 'BM25 is disabled', 'The refresh interval is too long'], answer: 1, why: 'Both sides must produce the same normalised terms; mismatched analysis is a classic silent failure.' },
        { q: 'In BM25, why does the word “the” contribute almost nothing to a score?', options: ['It is shorter than 4 letters', 'It appears in nearly every document, so its IDF is tiny', 'Stop words crash Lucene', 'BM25 ignores term frequency'], answer: 1, why: 'Inverse document frequency rewards rare, discriminating terms and discounts ubiquitous ones.' },
        { q: 'What is the most robust way to keep Elasticsearch in sync with Postgres?', options: ['Write to both from the app in the same request', 'Nightly full reindex only', 'CDC from the database log into Kafka, consumed by an idempotent indexer', 'Make Elasticsearch the primary database'], answer: 2, why: 'CDC follows committed changes in order and survives downtime by buffering in Kafka; dual writes drift on partial failure.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'time-series-data',
      title: 'Time-series databases',
      summary: 'Metrics and sensor data are append-only and time-ordered. See how TSDBs compress them to ~1.4 bytes per point, downsample, expire, and how cardinality kills them.',
      minutes: 13,
      level: 'Intermediate',
      objectives: ['Describe the access pattern that makes time-series data special', 'Explain delta-of-delta and XOR (Gorilla) compression', 'Design downsampling and retention tiers', 'Recognise and prevent cardinality explosion', 'Choose between Prometheus, InfluxDB and TimescaleDB'],
      tags: ['tsdb', 'prometheus', 'influxdb', 'timescaledb', 'gorilla', 'cardinality', 'metrics'],
      nodes: {
        hosts: { label: 'Servers ×2,000', icon: 'server', x: 110, y: 280, sub: 'node_exporter' },
        prom: { label: 'Prometheus', icon: 'chart', x: 370, y: 280, sub: 'scrape every 15 s' },
        head: { label: 'Head block', icon: 'cache', x: 640, y: 140, sub: 'in memory + WAL' },
        blocks: { label: 'Disk blocks', icon: 'disk', x: 640, y: 290, sub: '2 h, compressed' },
        down: { label: 'Downsampled', icon: 'layers', x: 640, y: 440, sub: '5 min rollups' },
        graf: { label: 'Grafana', icon: 'eye', x: 890, y: 140 },
        obj: { label: 'Object store', icon: 'storage', x: 890, y: 440, sub: 'Thanos / Mimir' }
      },
      steps: [
        {
          title: 'The shape of time-series data',
          short: 'Shape',
          tag: 'Concept',
          text: ['Metrics, IoT sensors, stock ticks and logs-as-numbers share a pattern: <b>(series, timestamp, value)</b> points arriving constantly, almost always in time order, and <b>never updated</b>.', 'Reads are range queries over recent data (“p99 latency for the last 6 hours, per service”) and aggregations. Old data is queried rarely and at coarser granularity. A general-purpose B-tree database is built for the opposite: random updates of individual rows.'],
          show: ['hosts', 'prom'],
          edges: [['prom', 'hosts', 'GET /metrics']],
          metrics: { Series: '1,000,000', 'Points/s': '66,000', Updates: 'never' },
          flows: [['prom', 'hosts', 'scrape'], ['hosts', 'prom', '500 samples', 'data']]
        },
        {
          title: 'The data model: metric + labels',
          short: 'Labels',
          tag: 'Concept',
          text: ['A series is identified by a metric name plus a set of <b>labels</b>. Every unique label combination is a separate series with its own stream of points.', 'An inverted index maps each label pair to series ids (yes, like a search engine) so queries such as <code>{service="checkout", status="500"}</code> find their series fast.'],
          code: 'http_requests_total{service="checkout", method="POST", status="200"}\n  1733400000  18342\n  1733400015  18391\n  1733400030  18455',
          highlight: ['prom'],
          flows: [['hosts', 'prom', 'http_requests_total', 'data']]
        },
        {
          title: 'Write path: memory first, blocks later',
          short: 'Write path',
          tag: 'Deep dive',
          text: ['Prometheus appends incoming samples to an in-memory <b>head block</b>, writing a WAL for crash recovery. Every 2 hours the head is cut into an immutable, compressed <b>block</b> on disk with its own index. Background compaction merges blocks into bigger ones (up to ~31 days).', 'This is essentially an LSM-tree specialised for time: writes are sequential appends, nothing is updated in place, and dropping old data means deleting whole block directories. No expensive row-by-row DELETE.'],
          show: ['hosts', 'prom', 'head', 'blocks'],
          edges: [['prom', 'hosts', 'scrape'], ['prom', 'head', 'append'], ['head', 'blocks', 'cut every 2 h', 'dashed']],
          metrics: { 'Write pattern': { value: 'sequential', tone: 'ok' }, 'Block span': '2 h' },
          flows: [['hosts', 'prom', 'samples', 'data'], ['prom', 'head', 'append + WAL', 'write'], ['head', 'blocks', 'flush 2 h block', 'write']]
        },
        {
          title: 'Compressing timestamps: delta-of-delta',
          short: 'Δ-of-Δ',
          tag: 'Math',
          text: ['A raw point is 16 bytes (8-byte timestamp + 8-byte float). At 66,000 points/s that is 90 GB/day. But timestamps are boringly regular: scraped every 15 s, so deltas are 15, 15, 15, 16, 15…', 'Facebook’s <b>Gorilla</b> paper stores the <b>delta of the delta</b>: 0, 0, 1, −1, 0… Zero is encoded in a <b>single bit</b>. About 96% of timestamps compress to 1 bit.'],
          highlight: ['head', 'blocks'],
          code: 'timestamps : 1000  1015  1030  1046  1061\ndelta      :       15    15    16    15\ndelta²     :             0     1    -1\nbits       :  64    ~9    1     ~9    ~9',
          metrics: { 'Raw point': '16 bytes', 'Timestamp after': { value: '~1 bit', tone: 'ok' } }
        },
        {
          title: 'Compressing values: XOR floats',
          short: 'XOR floats',
          tag: 'Math',
          text: ['Consecutive values of one series are usually close (CPU 41.2%, 41.3%, 41.3%). Gorilla <b>XORs</b> each float with the previous one: identical values give 0 (one bit), similar values share sign, exponent and leading mantissa bits, so only the few differing middle bits are stored.', 'Together, Prometheus averages <b>~1.3–1.5 bytes per sample</b> instead of 16. That 10× is what makes keeping millions of series in RAM and on one machine feasible.'],
          highlight: ['blocks'],
          metrics: { 'Bytes/sample': { value: '~1.4', tone: 'ok' }, 'Per day': { value: '90 GB → 8 GB', tone: 'ok' } },
          flows: [['head', 'blocks', 'compressed chunk', 'write']]
        },
        {
          title: 'Downsampling and retention',
          short: 'Retention',
          tag: 'Design',
          text: ['Nobody needs 15-second resolution for last year’s CPU graph. Keep tiers:', '<table><tr><th>Age</th><th>Resolution</th><th>Where</th></tr><tr><td>0–15 days</td><td>raw 15 s</td><td>local SSD</td></tr><tr><td>15 d–1 y</td><td>5 min (min/max/avg/count)</td><td>object store</td></tr><tr><td>1–5 y</td><td>1 h</td><td>object store</td></tr></table>', 'Keep min, max, sum and count per bucket, not just the average, or you will hide the spikes that matter. Retention past the window is just deleting old blocks.'],
          show: ['hosts', 'prom', 'head', 'blocks', 'down', 'obj'],
          edges: [['prom', 'hosts', 'scrape'], ['prom', 'head', 'append'], ['head', 'blocks', 'cut every 2 h', 'dashed'], ['blocks', 'down', 'downsample'], ['down', 'obj', 'upload']],
          metrics: { 'Raw retention': '15 d', 'Rollups kept': '5 y', Storage: { value: '−95%', tone: 'ok' } },
          flows: [['blocks', 'down', 'raw → 5 min', 'data'], ['down', 'obj', 'ship block', 'write']]
        },
        {
          title: 'Cardinality explosion',
          short: 'Cardinality',
          tag: 'Failure',
          text: ['A developer adds a <code>user_id</code> label to <code>http_requests_total</code>. With 5 services × 10 endpoints × 5 statuses × <b>2 million users</b>, that is 500 million series.', 'Each series costs memory for its index entry and head chunk (~3–4 KB in Prometheus). The head block balloons, ingestion slows, queries time out and the TSDB gets OOM-killed. Cardinality, not sample rate, is what kills time-series databases.'],
          status: { head: 'hot', prom: 'down' },
          sub: { head: '500M series · OOM' },
          metrics: { Series: { value: '500,000,000', tone: 'bad' }, 'Head RAM': { value: '1.5 TB', tone: 'bad' } },
          flows: [['hosts', 'prom', 'user_id=81723…', 'data'], ['prom', 'head', 'new series ×1M', 'err']],
          note: 'Labels must have small, bounded value sets (service, region, status). Unbounded ids belong in logs or traces, not metric labels.',
          deep: 'Defences: per-target sample/series limits, relabelling rules that drop dangerous labels, cardinality dashboards (Prometheus /api/v1/status/tsdb), and histograms instead of per-request labels.'
        },
        {
          title: 'Querying and long-term storage',
          short: 'Query',
          tag: 'Real world',
          text: ['Grafana issues PromQL such as <code>histogram_quantile(0.99, sum by (le) (rate(http_duration_bucket[5m])))</code>. Recent data comes from the head and local blocks; long ranges come from downsampled blocks in object storage.', 'One Prometheus is a single node. For global, highly-available, years-long metrics, systems like <b>Thanos</b>, <b>Cortex/Mimir</b> or VictoriaMetrics ship blocks to S3 and run a horizontally scaled query layer on top.'],
          add: ['graf'],
          addEdges: [['graf', 'prom', 'PromQL']],
          status: {},
          sub: { head: null },
          metrics: { 'Query range': '30 days', Latency: { value: '220 ms', tone: 'ok' } },
          flows: [['graf', 'prom', 'p99 last 30 d'], [['prom', 'head', 'recent', 'read'], ['prom', 'obj', 'rollups', 'read']], ['prom', 'graf', 'series', 'data']]
        },
        {
          title: 'Choosing a TSDB',
          short: 'Choosing',
          tag: 'Trade-off',
          text: ['<ul><li><b>Prometheus</b>: pull-based scraping, PromQL, superb for infrastructure monitoring; single node, add Thanos/Mimir for scale.</li><li><b>InfluxDB</b>: push-based, good for IoT and app events; v3 rebuilt on Apache Arrow/Parquet for high cardinality.</li><li><b>TimescaleDB</b>: a Postgres extension. Hypertables auto-partition by time, native compression, continuous aggregates, and full SQL joins with your relational data.</li><li>Also: VictoriaMetrics, ClickHouse, QuestDB, AWS Timestream.</li></ul>'],
          note: 'Monitoring infra? Prometheus. Need SQL and joins with business data? TimescaleDB or ClickHouse. Massive IoT ingest? A purpose-built TSDB.',
          highlight: []
        }
      ],
      quiz: [
        { q: 'Why does delta-of-delta encoding compress scrape timestamps so well?', options: ['Timestamps are stored as strings', 'Samples arrive at regular intervals, so the second difference is usually 0 and fits in one bit', 'It drops every other timestamp', 'It uses gzip'], answer: 1, why: 'Regular 15 s intervals give deltas of 15 and delta-of-deltas of 0, which Gorilla encodes in a single bit.' },
        { q: 'A team adds a <code>request_id</code> label to a latency metric. What happens?', options: ['Queries get more accurate at no cost', 'Every request creates a new series, causing cardinality explosion and memory exhaustion', 'Prometheus deduplicates it automatically', 'Disk usage drops'], answer: 1, why: 'Each unique label combination is a series with its own memory overhead; unbounded values grow series without limit.' },
        { q: 'When downsampling old data to 5-minute buckets, what should you keep?', options: ['Only the average', 'Only the last value', 'Min, max, sum and count per bucket', 'Nothing; delete it'], answer: 2, why: 'Averages hide spikes. Min/max/sum/count let you rebuild averages and still see peaks.' },
        { q: 'Why is expiring old data cheap in a TSDB like Prometheus?', options: ['It runs DELETE in batches overnight', 'Data lives in time-bounded immutable blocks, so expiry is deleting whole directories', 'It never expires data', 'It compresses old data to zero bytes'], answer: 1, why: 'Time-partitioned blocks make retention a file deletion rather than millions of row deletes.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'data-warehouse',
      title: 'Data warehouses, lakes and lakehouses',
      summary: 'Why analytics needs a different database: OLTP vs OLAP, columnar storage, star schemas, ETL vs ELT, Parquet and Iceberg, and CDC pipelines into Snowflake or BigQuery.',
      minutes: 15,
      level: 'Intermediate',
      objectives: ['Contrast OLTP and OLAP workloads', 'Explain why columnar storage makes scans fast and cheap', 'Model a star schema with facts and dimensions', 'Compare ETL and ELT and where dbt fits', 'Describe a lakehouse built on Parquet and Iceberg fed by CDC'],
      tags: ['olap', 'columnar', 'star schema', 'etl', 'elt', 'parquet', 'iceberg', 'snowflake', 'bigquery', 'redshift', 'cdc'],
      nodes: {
        oltp: { label: 'OLTP database', icon: 'db', x: 110, y: 280, sub: 'Postgres' },
        etl: { label: 'ETL job', icon: 'worker', x: 360, y: 130, sub: 'Airflow + Spark' },
        cdc: { label: 'CDC stream', icon: 'stream', x: 360, y: 300, sub: 'Debezium → Kafka' },
        wh: { label: 'Warehouse', icon: 'table', x: 620, y: 130, sub: 'Snowflake / BigQuery' },
        lake: { label: 'Data lake', icon: 'storage', x: 620, y: 440, sub: 'S3 · Parquet' },
        bi: { label: 'BI dashboard', icon: 'chart', x: 880, y: 130 },
        analyst: { label: 'Analyst', icon: 'user', x: 880, y: 290 },
        dbt: { label: 'dbt models', icon: 'code', x: 880, y: 440, sub: 'SQL transforms' }
      },
      steps: [
        {
          title: 'Two very different workloads',
          short: 'OLTP/OLAP',
          tag: 'Concept',
          text: ['Your product database does <b>OLTP</b>: thousands of tiny queries per second, each touching a few rows by key (“load order 8812”, “insert a payment”). Latency matters; data is normalised.', 'The business asks <b>OLAP</b> questions: “revenue by country by week for the last 2 years”. One query, but it reads hundreds of millions of rows and a handful of columns, then aggregates.'],
          show: ['oltp', 'analyst'],
          edges: [['analyst', 'oltp', 'GROUP BY …']],
          metrics: { 'OLTP query': '3 rows, 2 ms', 'OLAP query': '800M rows, ?' },
          flows: [['analyst', 'oltp', 'revenue by week', 'req']]
        },
        {
          title: 'Running analytics on production hurts',
          short: 'Prod pain',
          tag: 'Failure',
          text: ['The analyst’s query does a full scan of the 400 GB orders table. It evicts the hot working set from Postgres’ buffer cache, saturates disk I/O, and checkout latency jumps from 20 ms to 900 ms.', 'Even on a read replica it takes 25 minutes, because a row store must read <b>every column of every row</b> to sum one column.'],
          status: { oltp: 'hot' },
          metrics: { 'Checkout p99': { value: '900 ms', tone: 'bad' }, 'Query time': { value: '25 min', tone: 'bad' } },
          flows: [['analyst', 'oltp', 'full scan 400 GB', 'read'], ['oltp', 'analyst', 'timeout', 'err']]
        },
        {
          title: 'Row vs columnar storage',
          short: 'Columnar',
          tag: 'Deep dive',
          text: ['A <b>row store</b> keeps each row’s fields together: perfect for “fetch order 8812”. A <b>column store</b> keeps each column’s values together. <code>SUM(amount) GROUP BY country</code> reads only <code>amount</code> and <code>country</code>, maybe 2 of 40 columns: <b>20× less I/O</b> before any other trick.', 'Values in one column are similar, so they compress 5–10× (dictionary, run-length, bit-packing). Engines process them in vectorised batches using SIMD, and skip whole blocks using min/max statistics (“no rows in this block are from 2023”).'],
          code: 'row store    : [8812,DE,49.90,2024-03-01,…] [8813,FR,12.00,…]\ncolumn store : id      [8812, 8813, 8814, …]\n               country [DE, FR, DE, DE, …]   → dictionary + RLE\n               amount  [49.90, 12.00, …]',
          add: ['wh'],
          addEdges: [['analyst', 'wh', 'SQL']],
          status: {},
          metrics: { 'Columns read': '2 of 40', Compression: '~8×', 'Query time': { value: '4 s', tone: 'ok' } },
          flows: [['analyst', 'wh', 'revenue by week', 'req'], ['wh', 'analyst', '104 rows · 4 s', 'res']]
        },
        {
          title: 'Star schema: facts and dimensions',
          short: 'Star schema',
          tag: 'Design',
          text: ['Warehouses are modelled for reading, not for avoiding update anomalies. The classic <b>star schema</b>:', '<ul><li>A central <b>fact table</b> of events with numeric measures: <code>fact_orders(order_id, date_key, customer_key, product_key, amount, qty)</code>. Billions of rows.</li><li><b>Dimension tables</b> describing the who/what/when: <code>dim_customer</code>, <code>dim_product</code>, <code>dim_date</code>. Small, wide, denormalised.</li></ul>', 'Queries join the fact table to a few dimensions and group by their attributes. Slowly changing dimensions (type 2) keep history, e.g. which region a customer was in at the time of the order.'],
          highlight: ['wh'],
          code: 'SELECT d.week, c.country, SUM(f.amount)\nFROM fact_orders f\nJOIN dim_date d     ON f.date_key = d.date_key\nJOIN dim_customer c ON f.customer_key = c.customer_key\nGROUP BY 1, 2;'
        },
        {
          title: 'ETL: transform before loading',
          short: 'ETL',
          tag: 'Concept',
          text: ['Getting data in: the classic approach is <b>ETL</b>. A nightly job (Airflow scheduling Spark or Informatica) <b>extracts</b> from production, <b>transforms</b> it on its own compute (clean, join, conform to the star schema) and <b>loads</b> the result.', 'It worked when warehouse compute was expensive. Downsides: data is up to 24 h stale, the raw data is thrown away, and every new question means changing a pipeline owned by another team.'],
          show: ['oltp', 'etl', 'wh', 'bi', 'analyst'],
          edges: [['oltp', 'etl', 'extract 02:00'], ['etl', 'wh', 'load'], ['wh', 'bi'], ['analyst', 'wh', 'SQL']],
          metrics: { Freshness: { value: '24 h', tone: 'warn' }, 'Raw data kept': 'no' },
          flows: [['oltp', 'etl', 'dump tables', 'data'], ['etl', 'wh', 'star schema', 'write'], ['wh', 'bi', 'refresh', 'data']]
        },
        {
          title: 'ELT: load raw, transform in the warehouse',
          short: 'ELT + dbt',
          tag: 'Trade-off',
          text: ['Cloud warehouses (Snowflake, BigQuery, Redshift) separate storage from elastic compute, so it became cheaper to <b>load raw data first</b> and transform it with SQL inside the warehouse: <b>ELT</b>.', '<b>dbt</b> manages those transformations as version-controlled SQL models with tests and lineage: <code>raw.orders → staging.orders → marts.fact_orders</code>. Raw history is preserved, so new questions can be answered retroactively. The cost: you pay warehouse compute for transforms, and sloppy models get expensive.'],
          add: ['dbt'],
          addEdges: [['dbt', 'wh', 'CREATE TABLE AS', 'dashed']],
          metrics: { Freshness: '1 h', 'Raw data kept': { value: 'yes', tone: 'ok' } },
          flows: [['oltp', 'etl', 'raw rows', 'data'], ['etl', 'wh', 'load raw', 'write'], ['dbt', 'wh', 'run models', 'req'], ['wh', 'bi', 'marts', 'data']]
        },
        {
          title: 'Data lakes: cheap files for everything',
          short: 'Data lake',
          tag: 'Concept',
          text: ['Not all data fits neat tables: clickstream JSON, logs, images, ML features. A <b>data lake</b> dumps it all into object storage at $23/TB-month, usually as <b>Parquet</b> (columnar, compressed files) partitioned by date.', 'Spark, Trino, Athena or Flink read it directly. The classic failure mode is the “data swamp”: no schemas, no transactions, half-written files read mid-job, and nobody knows which folder is correct.'],
          show: ['oltp', 'etl', 'wh', 'lake', 'bi', 'analyst', 'dbt'],
          addEdges: [['etl', 'lake', 'Parquet']],
          metrics: { 'Lake size': '2 PB', Cost: { value: '$46k/mo', tone: 'ok' }, Transactions: { value: 'none', tone: 'bad' } },
          flows: [['etl', 'lake', 'events/dt=…/*.parquet', 'write']]
        },
        {
          title: 'Lakehouse: tables on top of files',
          short: 'Lakehouse',
          tag: 'Design',
          text: ['Open <b>table formats</b>, Apache <b>Iceberg</b>, Delta Lake and Hudi, add a metadata layer over Parquet files: snapshots listing exactly which files form the table. That brings <b>ACID commits</b>, schema evolution, hidden partitioning, and <b>time travel</b> (“query the table as of yesterday”).', 'Result: warehouse-like tables on cheap object storage, readable by many engines at once (Spark, Trino, Snowflake, BigQuery, DuckDB) with no vendor lock-in on the data.'],
          sub: { lake: 'S3 · Iceberg tables' },
          highlight: ['lake', 'wh'],
          addEdges: [['wh', 'lake', 'external tables', 'dashed']],
          metrics: { Transactions: { value: 'ACID', tone: 'ok' }, Engines: 'Spark, Trino, Snowflake' },
          code: 'SELECT * FROM orders FOR SYSTEM_TIME AS OF \'2025-01-01\';\n-- Iceberg snapshot → manifest list → manifests → Parquet files',
          flows: [['etl', 'lake', 'commit snapshot', 'write'], ['wh', 'lake', 'scan Parquet', 'read']]
        },
        {
          title: 'CDC: from nightly batch to minutes',
          short: 'CDC feed',
          tag: 'Real world',
          text: ['Nightly dumps are slow and heavy on production. Modern stacks replace them with <b>change data capture</b>: Debezium (or Fivetran, AWS DMS) tails the Postgres WAL and streams every change into Kafka, then into the lakehouse or warehouse (Snowpipe, BigQuery streaming, Iceberg MERGE).', 'Production load is just reading the log; dashboards are minutes fresh. Deletes and updates must be applied as merges, and schema changes upstream must be handled, ideally with data contracts.'],
          show: ['oltp', 'cdc', 'wh', 'lake', 'bi', 'analyst', 'dbt'],
          edges: [['oltp', 'cdc', 'WAL'], ['cdc', 'wh', 'stream', 'flow'], ['cdc', 'lake', 'Iceberg MERGE', 'flow'], ['dbt', 'wh', '', 'dashed'], ['wh', 'bi'], ['analyst', 'wh', 'SQL']],
          metrics: { Freshness: { value: '~2 min', tone: 'ok' }, 'Prod impact': { value: 'minimal', tone: 'ok' } },
          flows: [['oltp', 'cdc', 'UPDATE order 8812', 'event'], [['cdc', 'wh', 'change', 'event'], ['cdc', 'lake', 'change', 'event']], ['wh', 'bi', 'fresh numbers', 'data']]
        },
        {
          title: 'Choosing the pieces',
          short: 'Summary',
          tag: 'Trade-off',
          text: ['<ul><li><b>BigQuery</b>: serverless, pay per TB scanned (partition and cluster tables or costs explode).</li><li><b>Snowflake</b>: virtual warehouses you size and suspend, storage separate, great concurrency.</li><li><b>Redshift</b>: AWS-native MPP cluster, RA3 nodes separate storage.</li><li><b>Lakehouse</b> (Iceberg + Trino/Spark/Databricks): open formats, cheapest at PB scale, more to operate.</li></ul>', 'Whatever you choose, keep OLTP and OLAP physically separate and feed analytics from the log.'],
          note: 'OLTP stores are optimised to find rows; OLAP stores are optimised to scan columns. Don’t make one do the other’s job.',
          highlight: []
        }
      ],
      quiz: [
        { q: 'Why does <code>SUM(amount)</code> over 1 billion rows run much faster in a columnar store?', options: ['Columnar stores have more RAM', 'It reads only the amount column, which is also highly compressed and processed in vectorised batches', 'It caches every query forever', 'It skips half the rows randomly'], answer: 1, why: 'Reading 1 column out of 40 cuts I/O ~40×, and compression plus SIMD speeds up the rest.' },
        { q: 'In a star schema, what is in the fact table?', options: ['Descriptive attributes like customer name and address', 'One row per business event with foreign keys to dimensions and numeric measures', 'Only aggregated monthly totals', 'User passwords'], answer: 1, why: 'Facts are the events (orders, clicks) with measures; dimensions hold the descriptive context.' },
        { q: 'The main advantage of ELT over ETL is…', options: ['It never uses SQL', 'Raw data is kept and transformed inside the scalable warehouse, so new questions can be answered from history', 'It needs no storage', 'It is always cheaper in every case'], answer: 1, why: 'Loading raw first preserves history and moves transformation into elastic warehouse compute, often managed with dbt.' },
        { q: 'What does a table format like Apache Iceberg add on top of Parquet files in S3?', options: ['Faster disks', 'Snapshots and metadata giving ACID commits, schema evolution and time travel', 'Row-level OLTP latency', 'Automatic dashboards'], answer: 1, why: 'Iceberg tracks exactly which files form each table snapshot, turning a pile of files into transactional tables.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'geospatial-indexing',
      title: 'Geospatial indexing: finding what’s nearby',
      summary: 'How maps and ride-sharing apps find the nearest drivers in milliseconds: why lat/lng range scans fail, geohashes, quadtrees and S2/H3 cells.',
      minutes: 14,
      level: 'Advanced',
      objectives: ['Explain why two B-tree indexes on lat and lng scale poorly', 'Encode a location as a geohash and reason about prefix precision', 'Handle geohash edge cases with neighbouring cells', 'Describe adaptive quadtrees', 'Compare S2 and H3 cell systems'],
      tags: ['geohash', 'quadtree', 's2', 'h3', 'proximity', 'uber', 'redis geo', 'postgis'],
      nodes: {
        rider: { label: 'Rider app', icon: 'phone', x: 100, y: 280 },
        api: { label: 'Location API', icon: 'server', x: 340, y: 280 },
        db: { label: 'Drivers table', icon: 'db', x: 620, y: 110, sub: 'B-tree on lat, lng' },
        geo: { label: 'Geohash index', icon: 'hash', x: 620, y: 280, sub: 'Redis GEO' },
        qt: { label: 'Quadtree', icon: 'map', x: 620, y: 450, sub: 'in-memory' },
        drivers: { label: 'Driver apps', icon: 'car', x: 890, y: 280, sub: 'ping every 4 s' },
        h3: { label: 'H3 cell index', icon: 'cluster', x: 890, y: 450, sub: 'hexagons, res 9' }
      },
      steps: [
        {
          title: 'The question: what’s near me?',
          short: 'Problem',
          tag: 'Concept',
          text: ['A rider opens the app at (52.5200, 13.4050). We must find the <b>closest available drivers within 2 km</b> out of 1 million online worldwide, in under 100 ms, while every driver’s position changes every few seconds.', 'Same problem for Yelp (“restaurants nearby”), Tinder, delivery dispatch and map tiles. It is a 2-D search, and most databases index one dimension at a time.'],
          show: ['rider', 'api'],
          edges: [['rider', 'api']],
          metrics: { 'Drivers online': '1,000,000', 'Target latency': '< 100 ms', Radius: '2 km' },
          flows: [['rider', 'api', 'nearby(52.52,13.40)']]
        },
        {
          title: 'Why lat/lng range scans fail',
          short: 'Naive scan',
          tag: 'Pitfall',
          text: ['First try: B-tree indexes on <code>lat</code> and <code>lng</code>, query a bounding box. The database can use only one index efficiently: <code>lat BETWEEN 52.50 AND 52.54</code> matches a thin <b>band around the whole planet</b>: every driver at that latitude from Canada to Kazakhstan.', 'It then filters that band by longitude. Combining two indexes via bitmap AND helps a bit, but each half is still huge, and with 250,000 location updates/s the indexes are constantly rewritten.'],
          show: ['rider', 'api', 'db'],
          edges: [['rider', 'api'], ['api', 'db', 'lat BETWEEN …']],
          status: { db: 'hot' },
          metrics: { 'Rows in lat band': { value: '38,000', tone: 'bad' }, 'Actually nearby': '41', Latency: { value: '450 ms', tone: 'bad' } },
          flows: [['api', 'db', 'bbox query', 'read'], ['db', 'api', '38k rows → filter', 'data']],
          code: 'SELECT id FROM drivers\nWHERE lat BETWEEN 52.502 AND 52.538   -- a band around Earth\n  AND lng BETWEEN 13.375 AND 13.435;'
        },
        {
          title: 'Geohash: turn 2-D into 1-D',
          short: 'Geohash',
          tag: 'Concept',
          text: ['<b>Geohash</b> recursively halves the world: bit 1 says east/west of the meridian, bit 2 north/south of the equator, then halves again, alternating. Interleaved bits are written in base-32.', 'Berlin centre becomes <code>u33dc0</code>. The key property: <b>points that share a prefix are in the same cell</b>. A proximity search becomes a prefix range scan on an ordinary sorted index, a Redis sorted set or a DynamoDB sort key.'],
          show: ['rider', 'api', 'geo'],
          edges: [['rider', 'api'], ['api', 'geo', 'prefix u33dc']],
          status: {},
          metrics: { 'Rows scanned': { value: '~60', tone: 'ok' }, Latency: { value: '3 ms', tone: 'ok' } },
          flows: [['api', 'geo', 'ZRANGE u33dc*', 'read'], ['geo', 'api', '52 drivers', 'data'], ['api', 'rider', 'nearest 5', 'res']],
          code: '(52.5200, 13.4050) → u33dc0w8\nu        → 5,000 km cell\nu33      → 156 km\nu33dc    → 4.9 km\nu33dc0   → 1.2 km\nu33dc0w8 → 38 m'
        },
        {
          title: 'Choosing precision',
          short: 'Precision',
          tag: 'Math',
          text: ['Each extra character divides the cell by 32. Pick the length whose cell is about the size of your search radius:', '<table><tr><th>Length</th><th>Cell size</th><th>Good for</th></tr><tr><td>4</td><td>39 × 20 km</td><td>city</td></tr><tr><td>5</td><td>4.9 × 4.9 km</td><td>neighbourhood</td></tr><tr><td>6</td><td>1.2 × 0.6 km</td><td>nearby drivers</td></tr><tr><td>7</td><td>153 × 153 m</td><td>street block</td></tr></table>', 'Too coarse and you fetch thousands of candidates to filter; too fine and you need many cells to cover the radius.'],
          highlight: ['geo'],
          sub: { geo: 'precision 6 · 1.2 km' }
        },
        {
          title: 'Edge case: the boundary problem',
          short: 'Boundaries',
          tag: 'Failure',
          text: ['A driver 50 m away but across a cell edge has a <b>completely different prefix</b>: <code>u33dc0</code> vs <code>u33d9p</code>. Worse, near the equator or the prime meridian, adjacent points can share no prefix at all (<code>ezzz</code> vs <code>s000</code>).', 'Searching only the rider’s own cell silently misses the nearest driver whenever the rider stands near an edge, which is often.'],
          status: { geo: 'stale' },
          metrics: { 'Nearest driver': { value: 'missed (50 m)', tone: 'bad' } },
          flows: [['api', 'geo', 'u33dc0* only', 'read'], ['geo', 'api', 'misses neighbour', 'err']]
        },
        {
          title: 'Fix: query the 9 neighbouring cells',
          short: 'Neighbours',
          tag: 'Design',
          text: ['Standard fix: compute the rider’s cell <b>plus its 8 neighbours</b> (simple bit arithmetic), query all 9 prefixes, then compute the exact haversine distance for each candidate and sort.', 'With a cell larger than the radius, the 3×3 block is guaranteed to contain every point within range. Redis <code>GEOSEARCH … BYRADIUS 2 km</code> does exactly this internally on a sorted set of 52-bit geohash scores.'],
          status: {},
          metrics: { Cells: '9', Candidates: '~300', 'Nearest driver': { value: 'found', tone: 'ok' } },
          flows: [['api', 'geo', '9 prefix scans', 'read'], ['geo', 'api', '312 candidates', 'data'], ['api', 'rider', 'top 5 by distance', 'res']],
          code: 'GEOADD drivers 13.4050 52.5200 driver:881\nGEOSEARCH drivers FROMLONLAT 13.405 52.52 BYRADIUS 2 km ASC COUNT 5'
        },
        {
          title: 'Handling constant location updates',
          short: 'Updates',
          tag: 'Trade-off',
          text: ['1 million drivers pinging every 4 s is <b>250,000 writes/s</b>. Each ping recomputes the geohash and moves the driver between cells. A disk-based B-tree would struggle; an in-memory index (Redis sharded by region, or a custom service) handles it easily.', 'Location data is ephemeral: losing a few seconds of positions after a crash is fine because drivers re-ping. So durability can be relaxed, a classic trade-off for this data.'],
          show: ['rider', 'api', 'geo', 'drivers'],
          edges: [['rider', 'api'], ['api', 'geo'], ['drivers', 'geo', 'GEOADD', 'flow']],
          metrics: { 'Writes/s': '250,000', Store: 'in-memory', Durability: { value: 'relaxed', tone: 'warn' } },
          flows: [[['drivers', 'geo', 'pos driver:881', 'write'], ['drivers', 'geo', 'pos driver:17', 'write']], ['rider', 'api', 'nearby?'], ['api', 'geo', 'GEOSEARCH', 'read']]
        },
        {
          title: 'Quadtrees: adapt to density',
          short: 'Quadtree',
          tag: 'Deep dive',
          text: ['Geohash cells are uniform, but density isn’t: a 1 km cell in Manhattan holds 5,000 drivers, one in the Sahara holds zero. A <b>quadtree</b> splits a cell into 4 children only when it exceeds a threshold (say 100 points).', 'Dense downtown areas end up as tiny deep leaves; empty regions stay as one big leaf. A nearby query walks down to the rider’s leaf and expands to neighbours until it has k results. Yelp-style systems build it in memory from the DB on startup (a few hundred MB for 200M places).'],
          show: ['rider', 'api', 'geo', 'qt', 'drivers'],
          addEdges: [['api', 'qt', 'find leaf']],
          highlight: ['qt'],
          metrics: { 'Max per leaf': '100', Depth: 'Manhattan 18 · Sahara 3' },
          flows: [['api', 'qt', 'descend tree', 'read'], ['qt', 'api', 'leaf + neighbours', 'data']],
          deep: 'Quadtrees are great for mostly-static data (businesses). For very frequently moving points, rebalancing and locking a shared tree under 250k writes/s is harder than updating a flat cell → set map, which is why ride-sharing leans on fixed cell grids.'
        },
        {
          title: 'S2 and H3: production cell systems',
          short: 'S2 / H3',
          tag: 'Real world',
          text: ['<b>Google S2</b> projects the sphere onto a cube and orders cells along a Hilbert curve, so nearby cells have nearby 64-bit ids, with 31 levels from continents to ~1 cm². Used by Google Maps, MongoDB, Foursquare.', '<b>Uber’s H3</b> uses <b>hexagons</b>: every neighbour is the same distance from the centre (squares have diagonal neighbours farther away), which makes “k rings around me”, surge pricing per area and supply/demand heatmaps clean and uniform. 16 resolutions; res 9 ≈ 0.1 km².'],
          add: ['h3'],
          addEdges: [['drivers', 'h3', 'cell id', 'dashed'], ['api', 'h3', 'kRing(2)', 'dashed']],
          highlight: ['h3'],
          metrics: { 'H3 res 9': '~0.1 km²', 'Neighbours': '6 (equidistant)' },
          flows: [['drivers', 'h3', '891f1d48…', 'write'], ['api', 'h3', 'kRing(cell, 2)', 'read'], ['h3', 'api', '19 cells → drivers', 'data']]
        },
        {
          title: 'Choosing an approach',
          short: 'Summary',
          tag: 'Trade-off',
          text: ['<ul><li><b>PostGIS</b> (GiST/R-tree indexes): rich queries, polygons, joins; perfect for mostly-static places.</li><li><b>Geohash</b> (Redis GEO, DynamoDB, Elasticsearch geo_point): simple, works on any sorted key-value store.</li><li><b>Quadtree</b>: adaptive density, in-memory, best for static points.</li><li><b>S2 / H3</b>: global, hierarchical cells for high-write moving objects and spatial analytics.</li></ul>'],
          note: 'All of these do the same trick: map 2-D space onto 1-D keys that preserve locality, then search a few cells and filter by exact distance.',
          highlight: []
        }
      ],
      quiz: [
        { q: 'Why is a B-tree index on <code>lat</code> alone a poor fit for “drivers within 2 km”?', options: ['B-trees can’t store decimals', 'A latitude range selects a band around the entire planet, so most matching rows are far away', 'Latitude changes too slowly', 'It only works in the southern hemisphere'], answer: 1, why: 'One dimension constrains only one axis; you scan a huge band then filter by longitude.' },
        { q: 'Two points 30 m apart have geohashes <code>u33dc0</code> and <code>u33d9p</code>. What does this show?', options: ['Geohash is broken', 'Points near a cell boundary can have different prefixes, so you must also search neighbouring cells', 'One point is invalid', 'Precision 6 is too fine for anything'], answer: 1, why: 'Prefix sharing implies closeness, but closeness does not imply a shared prefix. Query the 8 neighbours too.' },
        { q: 'Why might a quadtree beat fixed geohash cells for a “restaurants nearby” service?', options: ['It uses less code', 'It splits only dense areas, so each leaf holds a similar number of places whether in a city or a desert', 'It doesn’t need memory', 'It is a string encoding'], answer: 1, why: 'Adaptive splitting balances leaves by point count instead of area.' },
        { q: 'Why does Uber’s H3 use hexagons rather than squares?', options: ['They are prettier on maps', 'All six neighbours are equidistant from the centre, making radius rings and area analytics uniform', 'Hexagons tile the sphere perfectly with no exceptions', 'They compress better'], answer: 1, why: 'Squares have diagonal neighbours farther than edge neighbours; hexagons give uniform adjacency. (H3 does need 12 pentagons to cover the sphere.)' }
      ]
    }
  ]
});
