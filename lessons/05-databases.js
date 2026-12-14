SD.module({
  id: 'databases',
  order: 5,
  title: 'Databases',
  icon: 'db',
  color: '#7b4ae2',
  summary: 'How databases store, index, protect and spread data: data models, B-trees and LSM-trees, transactions and isolation, replication, quorums, sharding and read models.',
  glossary: [
    { term: 'Schema-on-write', def: 'The database enforces a fixed structure when data is written (relational tables). Bad data is rejected up front.' },
    { term: 'Schema-on-read', def: 'Data is stored as flexible documents; the reading code interprets the structure. Easier evolution, but every reader must cope with old shapes.' },
    { term: 'Index', def: 'An extra data structure (usually a B-tree) that maps column values to row locations so lookups avoid a full table scan. Speeds reads, slows writes.' },
    { term: 'LSM-tree', def: 'Log-structured merge tree: writes go to an in-memory memtable, are flushed as sorted immutable SSTables, and merged by background compaction. Used by Cassandra, RocksDB, ScyllaDB.' },
    { term: 'ACID', def: 'Atomicity, Consistency, Isolation, Durability: the guarantees a transaction gives.' },
    { term: 'Isolation level', def: 'How much concurrent transactions can see of each other: read uncommitted, read committed, repeatable read / snapshot, serializable.' },
    { term: 'MVCC', def: 'Multi-version concurrency control: writers create new row versions so readers see a consistent snapshot without taking locks.' },
    { term: 'Write skew', def: 'Two transactions read the same data, each makes a decision and writes different rows, together violating an invariant. Only serializable isolation prevents it in general.' },
    { term: 'Replication lag', def: 'The delay between a write on the leader and its appearance on a follower; with async replication it can grow to seconds or minutes.' },
    { term: 'Split brain', def: 'Two nodes both believe they are the leader and accept writes, so data diverges. Prevented with fencing tokens and majority-based elections.' },
    { term: 'Quorum', def: 'In a leaderless store with N replicas, a write needs W acks and a read R responses; R + W &gt; N guarantees the read set overlaps the latest write.' },
    { term: 'CRDT', def: 'Conflict-free replicated data type: a data structure (counter, set, map) whose concurrent updates always merge to the same result, without coordination.' },
    { term: 'Shard key', def: 'The attribute used to decide which partition a row lives on. It determines load balance and which queries stay on one shard.' },
    { term: 'Materialized view', def: 'A query result stored as a table and kept up to date (or refreshed), so expensive reads become cheap lookups.' },
    { term: 'N+1 queries', def: 'Fetching a list with one query, then issuing one more query per item. 1 page × 50 items = 51 round trips.' }
  ],
  lessons: [
    /* ------------------------------------------------------------------ */
    {
      id: 'sql-vs-nosql',
      title: 'Data models: SQL vs NoSQL',
      summary: 'Relational, key-value, document, wide-column and graph databases: what each is shaped for, and how to pick one from your access patterns.',
      minutes: 14,
      level: 'Beginner',
      objectives: ['Describe the five main data models and a real database for each', 'Explain schema-on-write vs schema-on-read', 'Explain what joins buy you and what they cost at scale', 'Choose a data model from access patterns rather than hype'],
      tags: ['sql', 'nosql', 'postgres', 'dynamodb', 'mongodb', 'cassandra', 'neo4j', 'data model'],
      nodes: {
        app: { label: 'App server', icon: 'server', x: 110, y: 280 },
        pg: { label: 'Relational', icon: 'table', x: 440, y: 70, sub: 'PostgreSQL' },
        kv: { label: 'Key-value', icon: 'key', x: 440, y: 175, sub: 'DynamoDB / Redis' },
        doc: { label: 'Document', icon: 'file', x: 440, y: 280, sub: 'MongoDB' },
        wide: { label: 'Wide-column', icon: 'layers', x: 440, y: 385, sub: 'Cassandra' },
        graph: { label: 'Graph', icon: 'map', x: 440, y: 490, sub: 'Neo4j' },
        users: { label: 'users table', icon: 'table', x: 800, y: 130, sub: 'id, name, email' },
        orders: { label: 'orders table', icon: 'table', x: 800, y: 280, sub: 'id, user_id, total' },
        items: { label: 'order_items', icon: 'table', x: 800, y: 430, sub: 'order_id, sku, qty' }
      },
      steps: [
        {
          title: 'A data model is a shape for your data',
          short: 'Models',
          tag: 'Concept',
          text: ['Every database makes a bet about <b>how data will be read and written</b>. That bet is its data model. The five you will meet constantly:', '<ul><li><b>Relational</b>: tables of rows, joined by keys (PostgreSQL, MySQL)</li><li><b>Key-value</b>: opaque value behind a key (DynamoDB, Redis)</li><li><b>Document</b>: nested JSON documents (MongoDB, Firestore)</li><li><b>Wide-column</b>: partitioned rows sorted by a clustering key (Cassandra, Bigtable)</li><li><b>Graph</b>: nodes and edges (Neo4j, Neptune)</li></ul>', 'None is “better”. Each makes some queries trivial and others painful.'],
          show: ['app', 'pg', 'kv', 'doc', 'wide', 'graph'],
          edges: [['app', 'pg'], ['app', 'kv'], ['app', 'doc'], ['app', 'wide'], ['app', 'graph']],
          metrics: null
        },
        {
          title: 'Relational: normalized tables',
          short: 'Relational',
          tag: 'Concept',
          text: ['A relational database stores each fact once. A user lives in <code>users</code>, their orders in <code>orders</code> with a <code>user_id</code> foreign key, and line items in <code>order_items</code>.', 'Constraints (<code>NOT NULL</code>, <code>UNIQUE</code>, foreign keys) are checked on every write. This is <b>schema-on-write</b>: invalid data never gets in, which is gold for money, inventory and anything audited.'],
          show: ['app', 'pg', 'users', 'orders', 'items'],
          edges: [['app', 'pg', 'SQL'], ['pg', 'users', '', 'dashed'], ['pg', 'orders', '', 'dashed'], ['pg', 'items', '', 'dashed'], ['orders', 'users', 'FK user_id', 'dashed'], ['items', 'orders', 'FK order_id', 'dashed']],
          highlight: ['pg', 'users', 'orders', 'items'],
          code: 'CREATE TABLE orders (\n  id      bigserial PRIMARY KEY,\n  user_id bigint NOT NULL REFERENCES users(id),\n  total   numeric(10,2) NOT NULL\n);',
          flows: [['app', 'pg', 'INSERT order', 'write'], ['pg', 'orders', 'check FK', 'write']]
        },
        {
          title: 'Joins: ask any question later',
          short: 'Joins',
          tag: 'Concept',
          text: ['Because facts are stored once, you reassemble them at read time with <b>joins</b>. “Total spend per user in March” is one SQL statement, even if nobody anticipated that question when designing the schema.', 'That flexibility is the relational superpower. The cost: a join touches several tables (and indexes) per query, and across machines it becomes a network operation, which is why distributed databases try to avoid them.'],
          code: 'SELECT u.name, SUM(o.total)\nFROM users u JOIN orders o ON o.user_id = u.id\nWHERE o.created_at >= \'2026-03-01\'\nGROUP BY u.name;',
          flows: [['app', 'pg', 'SELECT … JOIN', 'read'], [['pg', 'users', 'scan idx', 'read'], ['pg', 'orders', 'scan idx', 'read']], ['pg', 'app', '1,204 rows', 'data']],
          metrics: { 'Tables touched': '2', 'Query time': '18 ms' }
        },
        {
          title: 'Key-value: one lookup, any scale',
          short: 'Key-value',
          tag: 'Concept',
          text: ['A key-value store does one thing: <code>GET key</code> / <code>PUT key value</code>. The value is opaque to the database, so it can hash the key to a partition and serve the lookup in single-digit milliseconds at millions of requests per second.', 'DynamoDB adds a sort key so you can fetch “all items for user 42 sorted by date” in one call. But ad-hoc questions (“all carts containing SKU 991”) need a scan or a secondary index you planned in advance.'],
          show: ['app', 'kv'],
          edges: [['app', 'kv', 'GetItem']],
          highlight: ['kv'],
          sub: { kv: 'cart#42 → {…}' },
          metrics: { 'p99 latency': { value: '4 ms', tone: 'ok' }, Throughput: '1M req/s', 'Ad-hoc queries': { value: 'no', tone: 'bad' } },
          flows: [['app', 'kv', 'GET cart#42', 'read'], ['kv', 'app', '{items:[…]}', 'data']]
        },
        {
          title: 'Document: the whole object in one read',
          short: 'Document',
          tag: 'Concept',
          text: ['A document database stores a nested JSON object: the order <em>with</em> its line items and shipping address inside it. One read returns the whole thing, no join needed. This <b>locality</b> is great when you always load the object as a unit (a product page, a user profile).', 'MongoDB is <b>schema-on-read</b>: documents in one collection can differ. Adding a field needs no migration, but every reader must handle documents written by old code. Many-to-many relationships (products ↔ categories) get awkward: you duplicate data or emulate joins in the app.'],
          show: ['app', 'doc'],
          edges: [['app', 'doc', 'find()']],
          highlight: ['doc'],
          sub: { kv: null },
          code: '{ _id: 9001, user: { id: 42, name: "Ana" },\n  items: [ { sku: "991", qty: 2 }, { sku: "17", qty: 1 } ],\n  total: 59.90 }',
          metrics: { 'Reads per order page': { value: '1', tone: 'ok' }, Migrations: 'none', 'Many-to-many': { value: 'awkward', tone: 'warn' } },
          flows: [['app', 'doc', 'findOne(9001)', 'read'], ['doc', 'app', 'order + items', 'data']]
        },
        {
          title: 'Wide-column: built for write firehoses',
          short: 'Wide-column',
          tag: 'Concept',
          text: ['Cassandra and Bigtable store rows grouped by a <b>partition key</b> and sorted inside the partition by a <b>clustering key</b>. A table like <code>messages(chat_id, sent_at, …)</code> puts every message of one chat together, in time order.', 'Writes are append-only and spread across many nodes, so a 30-node Cassandra cluster can ingest hundreds of thousands of writes/s. The rule: <b>design one table per query</b>. There are no joins, and querying by anything other than the partition key is discouraged.'],
          show: ['app', 'wide'],
          edges: [['app', 'wide', 'CQL']],
          highlight: ['wide'],
          code: 'CREATE TABLE messages (\n  chat_id uuid, sent_at timeuuid, body text,\n  PRIMARY KEY ((chat_id), sent_at)\n) WITH CLUSTERING ORDER BY (sent_at DESC);',
          metrics: { 'Writes/s': { value: '400,000', tone: 'ok' }, Joins: { value: 'none', tone: 'warn' } },
          flows: [[['app', 'wide', 'INSERT msg', 'write'], ['app', 'wide', 'INSERT msg', 'write'], ['app', 'wide', 'INSERT msg', 'write']], ['app', 'wide', 'last 50 of chat', 'read'], ['wide', 'app', '50 rows', 'data']]
        },
        {
          title: 'Graph: when relationships are the data',
          short: 'Graph',
          tag: 'Concept',
          text: ['“Friends of friends who like jazz and live in Lisbon” is a 3-hop traversal. In SQL that is three self-joins on a huge table; in a graph database like Neo4j each hop follows pointers stored with the node (“index-free adjacency”), so cost depends on the neighbourhood you touch, not the total data size.', 'Use graphs for social networks, fraud rings, recommendation and knowledge graphs. They are rarely the system of record for everything else.'],
          show: ['app', 'graph'],
          edges: [['app', 'graph', 'Cypher']],
          highlight: ['graph'],
          code: 'MATCH (me:User {id:42})-[:FRIEND*2]->(f)-[:LIKES]->(:Genre {name:"jazz"})\nRETURN DISTINCT f LIMIT 20',
          metrics: { Hops: '3', 'SQL equivalent': '3 self-joins' },
          flows: [['app', 'graph', 'MATCH 2 hops', 'read'], ['graph', 'app', '20 people', 'data']]
        },
        {
          title: 'Schema-on-write vs schema-on-read',
          short: 'Schemas',
          tag: 'Trade-off',
          text: ['“Schemaless” is a myth: there is always a schema, the question is <em>who enforces it</em>.', '<table><tr><th></th><th>On write (SQL)</th><th>On read (document)</th></tr><tr><td>Bad data</td><td>Rejected at insert</td><td>Discovered by readers</td></tr><tr><td>Adding a field</td><td>Migration (<code>ALTER TABLE</code>)</td><td>Just write it</td></tr><tr><td>Old records</td><td>Backfilled</td><td>Code handles every version</td></tr></table>', 'Modern Postgres blurs the line: a <code>jsonb</code> column gives flexible documents with indexes, inside a transactional relational database.'],
          show: ['app', 'pg', 'doc'],
          edges: [['app', 'pg', 'INSERT'], ['app', 'doc', 'insert()']],
          highlight: ['pg', 'doc'],
          flows: [[['app', 'pg', 'email: null', 'write'], ['app', 'doc', 'email: null', 'write']], [['pg', 'app', 'NOT NULL error', 'err'], ['doc', 'app', 'ok (stored)', 'res']]],
          note: 'Schema-on-read moves validation from the database into every piece of code that reads the data.'
        },
        {
          title: 'Choose from access patterns',
          short: 'Choosing',
          tag: 'Design',
          text: ['Start by listing the queries, their rates and their consistency needs, then pick:', '<ul><li><b>Payments, orders, inventory</b>: relational (Postgres). Transactions and constraints matter most.</li><li><b>Sessions, carts, feature flags</b>: key-value (DynamoDB, Redis). Known key, huge QPS.</li><li><b>Product catalog, CMS</b>: document (MongoDB) or Postgres <code>jsonb</code>.</li><li><b>Chat history, IoT metrics, event logs</b>: wide-column (Cassandra).</li><li><b>Social graph, fraud detection</b>: graph (Neo4j).</li></ul>', 'Big systems use several (“polyglot persistence”), each fed from a system of record.'],
          show: ['app', 'pg', 'kv', 'doc', 'wide', 'graph'],
          edges: [['app', 'pg', 'orders'], ['app', 'kv', 'sessions'], ['app', 'doc', 'catalog'], ['app', 'wide', 'chat'], ['app', 'graph', 'friends']],
          highlight: [],
          note: 'Default to Postgres until a specific access pattern proves it wrong. It scales further than most teams ever need.',
          flows: [[['app', 'pg', 'BEGIN … COMMIT', 'write'], ['app', 'kv', 'GET session', 'read'], ['app', 'wide', 'append msg', 'write']]],
          deep: 'The “NoSQL vs SQL” split is mostly about scaling history: early-2010s relational databases didn’t shard easily, so Dynamo, Bigtable and Cassandra gave up joins and transactions to scale horizontally. Today “NewSQL” systems (Spanner, CockroachDB, YugabyteDB) offer SQL and transactions over automatically sharded storage, and DynamoDB and MongoDB both support multi-item transactions.'
        }
      ],
      quiz: [
        { q: 'You need “all messages in chat X, newest first” at 300,000 writes/s. Best fit?', options: ['Graph database', 'Wide-column store partitioned by chat_id, clustered by time', 'Single Postgres table with no index', 'Key-value store with one key per chat holding a giant list'], answer: 1, why: 'Wide-column stores keep a partition’s rows together and sorted, and spread heavy write load across many nodes. One giant value per chat would be rewritten on every message.' },
        { q: 'What does schema-on-read mean?', options: ['The database has no structure at all', 'Structure is interpreted by the reading code rather than enforced on write', 'Reads are validated by the database', 'Only read queries need a schema'], answer: 1, why: 'The data still has a shape; the database just doesn’t enforce it, so every reader must handle all versions.' },
        { q: 'Why do document databases struggle with many-to-many relationships?', options: ['They cannot store arrays', 'Without joins you must duplicate data or join in application code', 'Documents are limited to 1 KB', 'They don’t support indexes'], answer: 1, why: 'Embedding works for one-to-many owned data; shared entities either get duplicated (and drift) or require app-level joins.' },
        { q: 'Which workload most clearly calls for a relational database with transactions?', options: ['Clickstream logging', 'Bank transfers between accounts', 'Caching rendered HTML', 'Storing video files'], answer: 1, why: 'Moving money requires atomic multi-row updates and constraints; that is what ACID relational databases are built for.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'indexing',
      title: 'Indexes: B-trees and LSM-trees',
      summary: 'Why a query goes from 4 seconds to 2 milliseconds, how B-trees and LSM-trees store data differently, and what every index costs your writes.',
      minutes: 15,
      level: 'Intermediate',
      objectives: ['Explain a full table scan vs an index lookup with rough numbers', 'Compare B-trees and LSM-trees (memtable, SSTables, compaction)', 'Define read, write and space amplification', 'Design composite and covering indexes', 'Weigh the write cost of each extra index'],
      tags: ['index', 'b-tree', 'lsm', 'sstable', 'compaction', 'rocksdb', 'covering index'],
      nodes: {
        app: { label: 'App server', icon: 'server', x: 100, y: 280 },
        engine: { label: 'Query engine', icon: 'cpu', x: 350, y: 280, sub: 'planner + executor' },
        heap: { label: 'Table (heap)', icon: 'table', x: 650, y: 80, sub: '50M rows, 40 GB' },
        btree: { label: 'B-tree index', icon: 'layers', x: 650, y: 190, sub: 'orders(user_id)' },
        mem: { label: 'Memtable', icon: 'cache', x: 650, y: 310, sub: 'sorted, in RAM' },
        wal: { label: 'Commit log', icon: 'log', x: 880, y: 310, sub: 'append-only' },
        sst: { label: 'SSTables L0', icon: 'file', x: 650, y: 440, sub: 'immutable, sorted' },
        sst2: { label: 'SSTables L1', icon: 'disk', x: 880, y: 440, sub: 'compacted' }
      },
      steps: [
        {
          title: 'The full table scan',
          short: 'Full scan',
          tag: 'Failure',
          text: ['<code>SELECT * FROM orders WHERE user_id = 42</code> on a 50-million-row table with no index. The database has no idea where user 42’s rows are, so it reads <b>every page</b> of the table and checks each row.', '40 GB at ~1 GB/s from SSD is 40 seconds of I/O (less if cached, but it evicts everything else from memory). Run that 100 times a second and the database is on its knees.'],
          show: ['app', 'engine', 'heap'],
          edges: [['app', 'engine', 'SQL'], ['engine', 'heap', 'Seq Scan']],
          status: { heap: 'hot' },
          metrics: { 'Rows read': { value: '50,000,000', tone: 'bad' }, 'Rows returned': '12', 'Query time': { value: '4.1 s', tone: 'bad' } },
          flows: [['app', 'engine', 'WHERE user_id=42'], [['engine', 'heap', 'page 1…', 'read'], ['engine', 'heap', '…page 5M', 'read']], ['engine', 'app', '12 rows (4 s)', 'err']]
        },
        {
          title: 'An index is a sorted lookup structure',
          short: 'Index',
          tag: 'Concept',
          text: ['<code>CREATE INDEX ON orders(user_id)</code> builds a separate, <b>sorted</b> structure: user_id → row location. Like the index at the back of a book, it lets the database jump straight to the right pages.', 'Now the plan is an <b>Index Scan</b>: walk the index to user 42 (a handful of page reads), then fetch the 12 matching rows from the heap. Four seconds becomes two milliseconds.'],
          add: ['btree'],
          edges: [['app', 'engine', 'SQL'], ['engine', 'btree', 'Index Scan'], ['btree', 'heap', 'row ptrs', 'dashed']],
          status: {},
          highlight: ['btree'],
          metrics: { 'Pages read': { value: '~16', tone: 'ok' }, 'Query time': { value: '2 ms', tone: 'ok' } },
          flows: [['app', 'engine', 'WHERE user_id=42'], ['engine', 'btree', 'seek 42', 'read'], ['btree', 'heap', '12 row ptrs', 'data'], ['engine', 'app', '12 rows (2 ms)', 'res']],
          code: 'EXPLAIN SELECT * FROM orders WHERE user_id = 42;\n→ Index Scan using orders_user_id_idx  (cost=0.56..48.1 rows=12)'
        },
        {
          title: 'B-trees: shallow, wide, updated in place',
          short: 'B-tree',
          tag: 'Deep dive',
          text: ['Postgres, MySQL InnoDB, SQL Server and Oracle all default to <b>B-trees</b>. Data is kept in fixed-size pages (8–16 KB); each internal page holds hundreds of keys pointing to child pages.', 'With a fan-out of ~500, three or four levels cover billions of keys, and the top levels are always in RAM. So a lookup costs ~1 disk read. Writes find the right leaf page and <b>modify it in place</b> (splitting it when full), with a write-ahead log for crash safety.'],
          highlight: ['btree'],
          metrics: { 'Fan-out': '~500', 'Depth for 1B keys': '4', 'Disk reads/lookup': { value: '~1', tone: 'ok' } },
          code: 'levels = ceil(log_500(1,000,000,000)) = 4',
          note: 'B-trees are read-optimised: one predictable path per lookup, great for range scans because leaves are sorted and linked.'
        },
        {
          title: 'LSM-trees: turn random writes into appends',
          short: 'LSM write',
          tag: 'Concept',
          text: ['Cassandra, RocksDB, ScyllaDB, LevelDB and HBase use <b>log-structured merge trees</b>. A write is (1) appended to a <b>commit log</b> for durability and (2) inserted into a sorted in-memory <b>memtable</b>. That’s it: no disk seek, no page rewrite.', 'Sequential appends are what disks do best, so an LSM engine can absorb several times the write throughput of a B-tree on the same hardware.'],
          show: ['app', 'engine', 'mem', 'wal'],
          edges: [['app', 'engine', 'PUT'], ['engine', 'mem', 'insert'], ['engine', 'wal', 'append', 'dashed']],
          highlight: ['mem', 'wal'],
          metrics: { 'Write latency': { value: '<1 ms', tone: 'ok' }, 'Disk pattern': 'sequential' },
          flows: [['app', 'engine', 'PUT k=42', 'write'], [['engine', 'wal', 'append', 'write'], ['engine', 'mem', 'insert sorted', 'write']], ['engine', 'app', 'ack', 'res']]
        },
        {
          title: 'Flush to SSTables, merge with compaction',
          short: 'Compaction',
          tag: 'Concept',
          text: ['When the memtable reaches ~64 MB it is written out as an <b>SSTable</b> (sorted string table): an immutable, sorted file. Over time many SSTables pile up, and the same key may appear in several (old values, deletes as “tombstones”).', 'Background <b>compaction</b> merge-sorts SSTables into bigger ones, keeping only the newest version of each key. Leveled compaction (RocksDB) keeps reads cheap; size-tiered compaction (Cassandra default) keeps writes cheap.'],
          add: ['sst', 'sst2'],
          addEdges: [['mem', 'sst', 'flush'], ['sst', 'sst2', 'compact', 'flow']],
          highlight: ['sst', 'sst2'],
          sub: { mem: 'full (64 MB)' },
          metrics: { 'Memtable': '64 MB', 'SSTables L0': '4 files', 'Compaction I/O': { value: 'background', tone: 'warn' } },
          flows: [['mem', 'sst', 'flush 64 MB', 'write'], ['sst', 'sst2', 'merge-sort', 'data']]
        },
        {
          title: 'Reading from an LSM-tree',
          short: 'LSM read',
          tag: 'Trade-off',
          text: ['A read must check the memtable, then SSTables from newest to oldest, until it finds the key. To avoid opening every file, each SSTable has a <b>Bloom filter</b> (“definitely not here” / “maybe here”) and a sparse index.', 'So point reads are usually 1–2 disk reads, but range scans and keys that don’t exist can touch many files. That is the core trade: LSM writes cheaply now and pays later on reads and compaction.'],
          edges: [['app', 'engine', 'GET'], ['engine', 'mem', 'check'], ['engine', 'wal', 'append', 'dashed'], ['mem', 'sst', 'flush'], ['sst', 'sst2', 'compact']],
          sub: { mem: null },
          highlight: ['mem', 'sst', 'sst2'],
          metrics: { 'Files checked': '3', 'Bloom false-positive': '1%' },
          flows: [['app', 'engine', 'GET k=42', 'read'], ['engine', 'mem', 'miss', 'read'], ['engine', 'sst', 'bloom: no', 'read'], ['engine', 'sst2', 'found', 'read'], ['engine', 'app', 'value', 'data']]
        },
        {
          title: 'Read, write and space amplification',
          short: 'Amplification',
          tag: 'Math',
          text: ['Storage engines are compared by three ratios:', '<ul><li><b>Write amplification</b>: bytes written to disk ÷ bytes the app wrote. A B-tree rewrites a whole 8 KB page to change a 100-byte row; an LSM rewrites data each time it is compacted (10–30× with leveled compaction).</li><li><b>Read amplification</b>: disk reads per query. B-tree ≈ 1; LSM can be several.</li><li><b>Space amplification</b>: disk used ÷ live data. LSMs hold stale versions until compaction; B-trees leave pages half-empty after splits.</li></ul>', 'You cannot minimise all three. Choose B-trees for read-heavy OLTP, LSMs for write-heavy ingestion.'],
          show: ['app', 'engine', 'btree', 'heap', 'mem', 'wal', 'sst', 'sst2'],
          edges: [['app', 'engine'], ['engine', 'btree'], ['btree', 'heap', '', 'dashed'], ['engine', 'mem'], ['mem', 'sst'], ['sst', 'sst2']],
          highlight: [],
          metrics: { 'B-tree read amp': { value: '~1', tone: 'ok' }, 'LSM read amp': { value: '1–5', tone: 'warn' }, 'LSM write amp': { value: '10–30×', tone: 'warn' }, 'LSM write tput': { value: 'high', tone: 'ok' } }
        },
        {
          title: 'Composite indexes: column order matters',
          short: 'Composite',
          tag: 'Design',
          text: ['An index on <code>(user_id, created_at)</code> is sorted by user, then by date within each user, like a phone book sorted by last name then first name.', 'It serves <code>WHERE user_id = 42 ORDER BY created_at DESC LIMIT 20</code> perfectly: seek to user 42, read the first 20 entries, no sort needed. It also serves <code>WHERE user_id = 42</code> alone. But it is useless for <code>WHERE created_at &gt; …</code> without a user: the <b>leftmost-prefix rule</b>.'],
          show: ['app', 'engine', 'btree', 'heap'],
          edges: [['app', 'engine', 'SQL'], ['engine', 'btree', 'Index Scan'], ['btree', 'heap', 'row ptrs', 'dashed']],
          sub: { btree: '(user_id, created_at)' },
          highlight: ['btree'],
          code: 'CREATE INDEX ON orders (user_id, created_at DESC);\n-- uses index:  WHERE user_id = 42 ORDER BY created_at DESC LIMIT 20\n-- cannot:      WHERE created_at > now() - interval \'1 day\'',
          metrics: { 'Sort step': { value: 'none', tone: 'ok' }, 'Rows read': '20' },
          flows: [['engine', 'btree', 'seek (42, max)', 'read'], ['btree', 'heap', '20 ptrs', 'data'], ['engine', 'app', '20 rows', 'res']]
        },
        {
          title: 'Covering indexes skip the table',
          short: 'Covering',
          tag: 'Design',
          text: ['If the index contains <em>every column the query needs</em>, the database never visits the heap: an <b>index-only scan</b>. For a dashboard that shows only order id, date and total, add those columns to the index.', 'Postgres has <code>INCLUDE</code> for non-key payload columns. This turns 20 random heap reads into zero, often a 5–10× speed-up for hot queries.'],
          sub: { btree: '+ INCLUDE (total)' },
          edges: [['app', 'engine', 'SQL'], ['engine', 'btree', 'Index Only Scan']],
          status: { heap: 'stale' },
          code: 'CREATE INDEX ON orders (user_id, created_at DESC) INCLUDE (total);',
          metrics: { 'Heap reads': { value: '0', tone: 'ok' }, 'Query time': { value: '0.3 ms', tone: 'ok' } },
          flows: [['engine', 'btree', 'seek 42', 'read'], ['btree', 'engine', 'id, date, total', 'data'], ['engine', 'app', '20 rows', 'res']]
        },
        {
          title: 'Every index taxes every write',
          short: 'Write cost',
          tag: 'Pitfall',
          text: ['Each <code>INSERT</code> must update the heap <b>and every index</b> on the table. A table with 8 indexes does ~9 page modifications per insert, plus WAL for each. Indexes also consume RAM: if they no longer fit in the buffer cache, every lookup hits disk.', 'Rules of thumb: index for your top queries (check <code>pg_stat_statements</code>), drop indexes nobody uses (<code>pg_stat_user_indexes.idx_scan = 0</code>), and build new ones with <code>CREATE INDEX CONCURRENTLY</code> to avoid locking writes.'],
          edges: [['app', 'engine', 'INSERT'], ['engine', 'heap', 'write row'], ['engine', 'btree', 'update ×8']],
          status: { btree: 'busy' },
          sub: { btree: '8 indexes' },
          metrics: { 'Indexes': '8', 'Writes per insert': { value: '9 pages', tone: 'bad' }, 'Insert latency': { value: '3× slower', tone: 'warn' } },
          flows: [['app', 'engine', 'INSERT order', 'write'], [['engine', 'heap', 'row', 'write'], ['engine', 'btree', 'idx 1…8', 'write']], ['engine', 'app', 'ok', 'res']],
          note: 'Indexes trade write speed and memory for read speed. Add them for measured queries, not “just in case”.'
        }
      ],
      quiz: [
        { q: 'You have an index on <code>(country, city)</code>. Which query can use it efficiently?', options: ['WHERE city = \'Lyon\'', 'WHERE country = \'FR\' AND city = \'Lyon\'', 'WHERE zip = \'69001\'', 'ORDER BY city'], answer: 1, why: 'Composite indexes follow the leftmost-prefix rule: they help when the leading column(s) are constrained.' },
        { q: 'Why do LSM-trees handle heavy write loads better than B-trees?', options: ['They skip durability', 'Writes become sequential appends to a log and memtable instead of in-place page updates', 'They have no indexes', 'They store less data'], answer: 1, why: 'Buffering in a memtable and flushing sorted immutable files turns random writes into sequential I/O.' },
        { q: 'What is the main job of compaction in an LSM engine?', options: ['Encrypting files', 'Merging SSTables to discard overwritten and deleted values and limit files per read', 'Building the commit log', 'Splitting B-tree pages'], answer: 1, why: 'Without compaction, stale versions and file count grow forever, hurting space and read amplification.' },
        { q: 'A query reads only columns that are all in the index. What happens?', options: ['A full table scan', 'An index-only scan that never touches the table heap', 'The index is ignored', 'The query fails'], answer: 1, why: 'That is a covering index: the answer comes straight from the index pages.' },
        { q: 'A write-heavy table has 12 indexes and inserts are slow. First thing to check?', options: ['Add more indexes', 'Which indexes are actually used, and drop the rest', 'Switch to a graph database', 'Increase the TTL'], answer: 1, why: 'Every index adds work to every write; unused ones are pure cost.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'transactions-acid',
      title: 'Transactions, ACID and isolation',
      summary: 'What a transaction promises, the anomalies each isolation level allows, and how MVCC, locks and optimistic concurrency keep concurrent writers honest.',
      minutes: 16,
      level: 'Intermediate',
      objectives: ['Explain each letter of ACID with an example', 'Match isolation levels to the anomalies they prevent', 'Recognise lost updates and write skew in real code', 'Explain how MVCC gives readers snapshots without locks', 'Choose optimistic vs pessimistic concurrency control'],
      tags: ['acid', 'isolation', 'mvcc', 'locking', 'serializable', 'write skew', 'lost update'],
      nodes: {
        ta: { label: 'Transaction A', icon: 'user', x: 110, y: 130 },
        tb: { label: 'Transaction B', icon: 'user', x: 110, y: 430 },
        db: { label: 'PostgreSQL', icon: 'db', x: 450, y: 280, sub: 'read committed' },
        row: { label: 'accounts', icon: 'table', x: 810, y: 130, sub: 'alice: 100' },
        locks: { label: 'Lock manager', icon: 'lock', x: 810, y: 280 },
        vers: { label: 'Row versions', icon: 'layers', x: 810, y: 430, sub: 'MVCC' }
      },
      steps: [
        {
          title: 'A transaction is all-or-nothing',
          short: 'Atomicity',
          tag: 'Concept',
          text: ['Transfer $50 from Alice to Bob: two updates. If the server crashes between them, money vanishes. A <b>transaction</b> groups them: either both happen or neither does.', '<b>Atomicity</b> is implemented with the write-ahead log: changes are logged first, and on crash recovery any transaction without a <code>COMMIT</code> record is rolled back.'],
          show: ['ta', 'db', 'row'],
          edges: [['ta', 'db', 'SQL'], ['db', 'row']],
          code: 'BEGIN;\nUPDATE accounts SET balance = balance - 50 WHERE name = \'alice\';\nUPDATE accounts SET balance = balance + 50 WHERE name = \'bob\';\nCOMMIT;',
          metrics: { 'Partial transfers': { value: 'impossible', tone: 'ok' } },
          flows: [['ta', 'db', 'BEGIN'], ['db', 'row', 'alice −50', 'write'], ['db', 'row', 'bob +50', 'write'], ['ta', 'db', 'COMMIT'], ['db', 'ta', 'ok', 'res']]
        },
        {
          title: 'C, I and D',
          short: 'ACID',
          tag: 'Concept',
          text: ['<ul><li><b>Consistency</b>: the transaction moves the data from one valid state to another (constraints like <code>CHECK (balance &gt;= 0)</code> hold). Mostly the application’s job; the database enforces declared constraints.</li><li><b>Isolation</b>: concurrent transactions don’t see each other’s half-done work. How strictly is the <em>isolation level</em>, the subject of this lesson.</li><li><b>Durability</b>: after <code>COMMIT</code> returns, the data survives a crash, because the WAL was <code>fsync</code>ed to disk (and ideally replicated).</li></ul>'],
          status: { db: 'ok' },
          flows: [['ta', 'db', 'COMMIT'], ['db', 'row', 'fsync WAL', 'write'], ['db', 'ta', 'durable', 'res']],
          note: 'The “C” in ACID is not the “C” in CAP. ACID consistency means invariants hold; CAP consistency means linearizable reads.'
        },
        {
          title: 'Concurrency is where it gets hard',
          short: 'Concurrency',
          tag: 'Concept',
          text: ['Real databases run thousands of transactions at once. Running them strictly one after another (<b>serial</b> execution) would be perfectly safe but slow, so databases interleave them and offer weaker <b>isolation levels</b> that allow some anomalies in exchange for speed.', 'From weakest to strongest: <b>read uncommitted</b> → <b>read committed</b> (Postgres default) → <b>repeatable read / snapshot</b> (MySQL default) → <b>serializable</b>.'],
          show: ['ta', 'tb', 'db', 'row'],
          edges: [['ta', 'db'], ['tb', 'db'], ['db', 'row']],
          status: {},
          flows: [[['ta', 'db', 'UPDATE', 'write'], ['tb', 'db', 'SELECT', 'read']], ['db', 'row', 'interleaved', 'data']]
        },
        {
          title: 'Dirty read',
          short: 'Dirty read',
          tag: 'Failure',
          text: ['Under <b>read uncommitted</b>, B can see A’s uncommitted change. A sets Alice to 50, B reads 50 and shows it to a user, then A <b>rolls back</b>. B acted on data that never existed.', '<b>Read committed</b> prevents this: you only ever see committed data. Almost no production system uses read uncommitted (Postgres doesn’t even implement it).'],
          sub: { row: 'alice: 50 (uncommitted)' },
          status: { row: 'stale' },
          flows: [['ta', 'db', 'SET alice=50', 'write'], ['tb', 'db', 'SELECT alice', 'read'], ['db', 'tb', '50 (dirty!)', 'err'], ['ta', 'db', 'ROLLBACK', 'err']],
          metrics: { Level: 'read uncommitted', Anomaly: { value: 'dirty read', tone: 'bad' } }
        },
        {
          title: 'Non-repeatable read and phantoms',
          short: 'Phantoms',
          tag: 'Failure',
          text: ['Under read committed, B reads Alice’s balance (100), A commits a change, B reads again and gets 50. Same query, two answers in one transaction: a <b>non-repeatable read</b>. A report that sums balances while transfers commit can see money in two places.', 'A <b>phantom</b> is the same thing for sets: <code>SELECT count(*) WHERE room = 7</code> returns 2, someone inserts a booking, the count is now 3. Snapshot isolation fixes both by letting B read from one consistent snapshot.'],
          sub: { row: 'alice: 100 → 50' },
          status: {},
          flows: [['tb', 'db', 'SELECT alice', 'read'], ['db', 'tb', '100', 'data'], ['ta', 'db', 'SET 50; COMMIT', 'write'], ['tb', 'db', 'SELECT alice', 'read'], ['db', 'tb', '50 (changed!)', 'err']],
          metrics: { Level: 'read committed', Anomaly: { value: 'non-repeatable read', tone: 'warn' } }
        },
        {
          title: 'MVCC: snapshots without read locks',
          short: 'MVCC',
          tag: 'Deep dive',
          text: ['Postgres, MySQL InnoDB and Oracle use <b>multi-version concurrency control</b>. An update doesn’t overwrite the row; it writes a <b>new version</b> tagged with the writing transaction’s id. Each transaction reads the versions that were committed as of its snapshot.', 'Result: <b>readers never block writers and writers never block readers</b>. The cost: old versions accumulate and must be garbage-collected (Postgres <code>VACUUM</code>; a long-running transaction prevents cleanup and causes table bloat).'],
          add: ['vers'],
          addEdges: [['db', 'vers', 'versions']],
          sub: { row: 'alice: 50', vers: 'v1=100 · v2=50 (tx91)' },
          highlight: ['vers'],
          flows: [['ta', 'db', 'UPDATE → v2', 'write'], ['db', 'vers', 'append v2', 'write'], ['tb', 'db', 'snapshot @tx90', 'read'], ['vers', 'tb', 'v1 = 100', 'data']],
          metrics: { 'Read locks': { value: 'none', tone: 'ok' }, 'Old versions': { value: 'need VACUUM', tone: 'warn' } }
        },
        {
          title: 'Lost update',
          short: 'Lost update',
          tag: 'Failure',
          text: ['Two requests both do read-modify-write in application code: read likes = 10, add 1, write 11. Both read 10, both write 11. One increment is <b>lost</b>. Snapshot isolation alone does not stop this in every database (MySQL repeatable read allows it).', 'Fixes: an atomic update (<code>SET likes = likes + 1</code>), an explicit lock (<code>SELECT … FOR UPDATE</code>), or a compare-and-set (<code>UPDATE … WHERE version = 7</code>).'],
          sub: { row: 'likes: 11 (should be 12)', vers: null },
          status: { row: 'hot' },
          flows: [[['ta', 'db', 'read likes', 'read'], ['tb', 'db', 'read likes', 'read']], [['db', 'ta', '10', 'data'], ['db', 'tb', '10', 'data']], [['ta', 'db', 'write 11', 'write'], ['tb', 'db', 'write 11', 'write']], ['db', 'row', 'likes = 11', 'err']],
          metrics: { Expected: '12', Actual: { value: '11', tone: 'bad' } }
        },
        {
          title: 'Pessimistic locking',
          short: 'Locks',
          tag: 'Design',
          text: ['<b>Pessimistic</b> concurrency assumes conflicts will happen and locks first. <code>SELECT … FOR UPDATE</code> takes a row lock; B’s identical statement <b>waits</b> until A commits, then reads the fresh value.', 'Correct and simple, but lock waits add latency, and two transactions locking rows in opposite order <b>deadlock</b>: the database detects the cycle and aborts one. Lock rows in a consistent order and keep transactions short.'],
          add: ['locks'],
          addEdges: [['db', 'locks', 'row lock']],
          status: { locks: 'busy' },
          sub: { row: 'likes: 12' },
          highlight: ['locks'],
          code: 'BEGIN;\nSELECT likes FROM posts WHERE id = 7 FOR UPDATE;  -- B blocks here\nUPDATE posts SET likes = 11 WHERE id = 7;\nCOMMIT;                                            -- B proceeds, sees 11',
          flows: [['ta', 'db', 'FOR UPDATE', 'read'], ['db', 'locks', 'lock row 7', 'write'], ['tb', 'db', 'FOR UPDATE', 'read'], ['locks', 'tb', 'wait…', 'event'], ['ta', 'db', 'COMMIT', 'write'], ['db', 'tb', 'likes = 11', 'data']],
          metrics: { 'B waited': '12 ms', Result: { value: '12 ✓', tone: 'ok' } }
        },
        {
          title: 'Optimistic concurrency',
          short: 'Optimistic',
          tag: 'Trade-off',
          text: ['<b>Optimistic</b> concurrency assumes conflicts are rare: read without locking, then write only if nothing changed, usually with a version column. If the update affects 0 rows, someone else won: reload and retry.', 'Great for low-contention data (editing a profile, a wiki page) and across HTTP requests where you can’t hold a lock (ETags / <code>If-Match</code>). Terrible for hot rows: under heavy contention most attempts fail and retry storms waste work. DynamoDB conditional writes are the same idea.'],
          status: {},
          code: 'UPDATE docs SET body = $1, version = 8\nWHERE id = 99 AND version = 7;   -- 0 rows → conflict, retry',
          flows: [[['ta', 'db', 'WHERE version=7', 'write'], ['tb', 'db', 'WHERE version=7', 'write']], [['db', 'ta', '1 row ✓', 'res'], ['db', 'tb', '0 rows: retry', 'err']]],
          metrics: { 'Low contention': { value: 'fast', tone: 'ok' }, 'Hot row': { value: 'retry storms', tone: 'bad' } }
        },
        {
          title: 'Write skew: the subtle one',
          short: 'Write skew',
          tag: 'Pitfall',
          text: ['Rule: at least one doctor must be on call. Alice and Bob are both on call and both click “go off call” at the same moment. Each transaction checks <code>count(on_call) = 2</code> (≥ 2, fine), then updates <em>its own</em> row. They touch different rows, so no lock conflicts and snapshot isolation is happy. Result: <b>nobody is on call</b>.', 'This is <b>write skew</b>. Only <b>serializable</b> isolation prevents it in general. Postgres implements it with SSI (serializable snapshot isolation): it tracks read/write dependencies and aborts one transaction at commit. Alternatively, lock the rows you based the decision on (<code>FOR UPDATE</code>) or materialise the conflict as a row.'],
          sub: { row: 'on_call: alice ✗ bob ✗' },
          status: { row: 'hot' },
          flows: [[['ta', 'db', 'count on_call', 'read'], ['tb', 'db', 'count on_call', 'read']], [['db', 'ta', '2', 'data'], ['db', 'tb', '2', 'data']], [['ta', 'db', 'alice off', 'write'], ['tb', 'db', 'bob off', 'write']], ['db', 'row', '0 on call!', 'err']],
          metrics: { 'Snapshot isolation': { value: 'allows it', tone: 'bad' }, Serializable: { value: 'aborts one', tone: 'ok' } }
        },
        {
          title: 'Isolation levels at a glance',
          short: 'Summary',
          tag: 'Trade-off',
          text: ['<table><tr><th>Level</th><th>Dirty read</th><th>Non-repeatable / phantom</th><th>Lost update</th><th>Write skew</th></tr><tr><td>Read uncommitted</td><td>possible</td><td>possible</td><td>possible</td><td>possible</td></tr><tr><td>Read committed</td><td>no</td><td>possible</td><td>possible</td><td>possible</td></tr><tr><td>Snapshot / repeatable read</td><td>no</td><td>no*</td><td>Postgres: no</td><td>possible</td></tr><tr><td>Serializable</td><td>no</td><td>no</td><td>no</td><td>no</td></tr></table>', 'Serializable costs throughput (more aborts and retries under contention), so most apps run read committed and fix the specific hot spots with atomic updates, locks or version checks.'],
          status: {},
          sub: { row: null, db: 'serializable (SSI)' },
          highlight: [],
          note: 'Know which anomalies your default level allows, and design the few dangerous code paths around them.',
          deep: '* The SQL standard’s definitions predate MVCC and are ambiguous. MySQL “repeatable read” and Postgres “repeatable read” behave differently (Postgres detects lost updates and aborts; MySQL doesn’t). Always check your specific database’s docs, and test concurrency with tools like Jepsen-style or Hermitage test suites.'
        }
      ],
      quiz: [
        { q: 'Two transactions each read “2 doctors on call”, then each takes a <em>different</em> doctor off call. Which anomaly?', options: ['Dirty read', 'Lost update', 'Write skew', 'Phantom insert only'], answer: 2, why: 'They read overlapping data and wrote disjoint rows, breaking an invariant. Snapshot isolation allows it; serializable prevents it.' },
        { q: 'How does MVCC let readers avoid blocking writers?', options: ['Readers use a cache', 'Writers create new row versions; readers read the versions visible in their snapshot', 'Readers lock the whole table briefly', 'Writes are delayed until reads finish'], answer: 1, why: 'Multiple versions coexist, so a reader keeps its consistent view while a writer adds a newer one.' },
        { q: 'Which is the simplest fix for a lost update on a counter?', options: ['Raise the isolation level to read uncommitted', 'UPDATE t SET n = n + 1 (atomic in the database)', 'Read the value twice', 'Add an index on n'], answer: 1, why: 'Atomic in-database increments avoid the read-modify-write race entirely.' },
        { q: 'When is optimistic concurrency a poor choice?', options: ['Low-contention profile edits', 'A single extremely hot row updated by thousands of clients', 'Updates across HTTP requests', 'Wiki page edits'], answer: 1, why: 'Under high contention most version checks fail and clients retry repeatedly, wasting work.' },
        { q: 'What does durability in ACID rely on in a single-node database?', options: ['An in-memory cache', 'Flushing the write-ahead log to disk (fsync) before acknowledging COMMIT', 'Indexes', 'Read replicas'], answer: 1, why: 'Once the log record is on stable storage, recovery can redo the committed transaction after a crash.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'replication',
      title: 'Leader-follower replication',
      summary: 'Copy every write to more machines for durability and read scaling, and deal with the lag, failover and split-brain problems that come with it.',
      minutes: 15,
      level: 'Intermediate',
      objectives: ['Explain how a leader streams its log to followers', 'Compare synchronous, asynchronous and semi-synchronous replication', 'Fix read-your-writes and monotonic-read problems caused by lag', 'Describe automatic failover and how split brain is prevented', 'Decide when read replicas are the right scaling tool'],
      tags: ['replication', 'leader', 'follower', 'read replica', 'failover', 'split brain', 'replication lag'],
      nodes: {
        app: { label: 'App servers', icon: 'server', x: 100, y: 280 },
        orch: { label: 'Failover manager', icon: 'cluster', x: 400, y: 70, sub: 'Patroni + etcd' },
        leader: { label: 'Leader', icon: 'db', x: 400, y: 280, sub: 'accepts writes' },
        f1: { label: 'Follower 1', icon: 'db', x: 760, y: 130, sub: 'same AZ' },
        f2: { label: 'Follower 2', icon: 'db', x: 760, y: 280, sub: 'other AZ' },
        f3: { label: 'Follower 3', icon: 'db', x: 760, y: 430, sub: 'other region' }
      },
      steps: [
        {
          title: 'Why replicate?',
          short: 'Why',
          tag: 'Concept',
          text: ['One database server is a single point of failure for both <b>availability</b> (it’s down, you’re down) and <b>durability</b> (its disk dies, your data dies). It also caps read throughput at one machine.', 'Replication keeps copies of the same data on several machines. The most common scheme, used by Postgres, MySQL, MongoDB replica sets and Redis, is <b>leader-follower</b> (a.k.a. primary-replica).'],
          show: ['app', 'leader'],
          edges: [['app', 'leader', 'SQL']],
          metrics: { Copies: { value: '1', tone: 'bad' }, 'Max reads/s': '~20,000' },
          flows: [['app', 'leader', 'INSERT', 'write'], ['leader', 'app', 'ok', 'res']]
        },
        {
          title: 'The leader streams its log',
          short: 'Log shipping',
          tag: 'Concept',
          text: ['All writes go to the <b>leader</b>. It applies each change and appends it to its write-ahead log (Postgres WAL, MySQL binlog). Followers connect and <b>stream that log</b>, replaying the changes in the same order, so they converge to the same state.', 'Followers are read-only. A new follower starts from a snapshot (e.g. <code>pg_basebackup</code>) and then catches up from the log position the snapshot was taken at.'],
          show: ['app', 'leader', 'f1', 'f2', 'f3'],
          edges: [['app', 'leader', 'writes'], ['leader', 'f1', 'WAL', 'flow'], ['leader', 'f2', 'WAL', 'flow'], ['leader', 'f3', 'WAL', 'flow']],
          metrics: { Copies: { value: '4', tone: 'ok' }, 'Typical lag': '< 100 ms' },
          flows: [['app', 'leader', 'UPDATE', 'write'], [['leader', 'f1', 'WAL record', 'data'], ['leader', 'f2', 'WAL record', 'data'], ['leader', 'f3', 'WAL record', 'data']]]
        },
        {
          title: 'Synchronous replication',
          short: 'Sync',
          tag: 'Trade-off',
          text: ['With <b>synchronous</b> replication the leader waits until a follower confirms it has the change before telling the client “committed”. If the leader dies a second later, the data is safe on the follower.', 'The price: every commit pays an extra round trip (0.5 ms in one AZ, 60+ ms cross-region), and if the synchronous follower is down or slow, <b>writes stall</b>. Fully synchronous to all followers is almost never used.'],
          highlight: ['leader', 'f1'],
          edges: [['app', 'leader', 'writes'], ['leader', 'f1', 'sync', 'thick'], ['leader', 'f2', 'WAL', 'flow'], ['leader', 'f3', 'WAL', 'flow']],
          metrics: { 'Commit latency': { value: '+0.5–60 ms', tone: 'warn' }, 'Data loss on crash': { value: 'none', tone: 'ok' } },
          flows: [['app', 'leader', 'COMMIT', 'write'], ['leader', 'f1', 'WAL', 'data'], ['f1', 'leader', 'ack', 'res'], ['leader', 'app', 'committed', 'res']]
        },
        {
          title: 'Asynchronous and semi-synchronous',
          short: 'Async',
          tag: 'Trade-off',
          text: ['With <b>asynchronous</b> replication (the default in Postgres and MySQL) the leader acknowledges as soon as its own WAL is on disk, and ships changes in the background. Fast, and a slow follower never blocks writes, but if the leader dies, writes not yet shipped are <b>lost</b>.', '<b>Semi-synchronous</b> is the usual compromise: wait for <em>one</em> follower (in another AZ), the rest are async. Postgres: <code>synchronous_standby_names = \'ANY 1 (f1, f2)\'</code>. AWS Aurora goes further: it acknowledges when 4 of 6 storage copies across 3 AZs have the log record.'],
          edges: [['app', 'leader', 'writes'], ['leader', 'f1', 'async', 'dashed'], ['leader', 'f2', 'semi-sync', 'thick'], ['leader', 'f3', 'async', 'dashed']],
          highlight: ['leader', 'f2'],
          metrics: { 'Async loss window': { value: '~last 1 s', tone: 'warn' }, 'Semi-sync': { value: '1 AZ-safe copy', tone: 'ok' } },
          flows: [['app', 'leader', 'COMMIT', 'write'], ['leader', 'f2', 'WAL', 'data'], ['f2', 'leader', 'ack', 'res'], ['leader', 'app', 'committed', 'res'], [['leader', 'f1', 'later', 'data'], ['leader', 'f3', 'later', 'data']]]
        },
        {
          title: 'Read replicas scale reads',
          short: 'Read scaling',
          tag: 'Design',
          text: ['Most web apps are read-heavy (10:1 to 100:1). Send writes to the leader and spread reads over followers: three replicas roughly quadruple read capacity. Proxies like <b>ProxySQL</b>, <b>pgpool</b> or the app’s ORM route by query type; AWS RDS gives you a reader endpoint.', 'This does nothing for <b>write</b> throughput: every follower replays every write. When writes are the bottleneck, you need sharding.'],
          edges: [['app', 'leader', 'writes'], ['app', 'f1', 'reads', 'dashed'], ['app', 'f2', 'reads', 'dashed'], ['app', 'f3', 'reads', 'dashed'], ['leader', 'f1', '', 'flow'], ['leader', 'f2', '', 'flow'], ['leader', 'f3', '', 'flow']],
          highlight: [],
          metrics: { 'Read capacity': { value: '4×', tone: 'ok' }, 'Write capacity': { value: '1×', tone: 'warn' } },
          flows: [['app', 'leader', 'INSERT', 'write'], [['app', 'f1', 'SELECT', 'read'], ['app', 'f2', 'SELECT', 'read'], ['app', 'f3', 'SELECT', 'read']]]
        },
        {
          title: 'Replication lag: read-your-writes',
          short: 'Your writes',
          tag: 'Failure',
          text: ['A user edits their profile (write to leader), the page reloads, and the read goes to Follower 3, which is 2 seconds behind. The user sees their <b>old</b> profile and thinks the save failed. Under load, async lag can reach seconds or even minutes.', 'Fixes for <b>read-your-writes</b> consistency: read the user’s own data from the leader; or for N seconds after a write, route that user to the leader; or remember the write’s log position (LSN) and only read from a replica that has replayed past it.'],
          sub: { f3: 'lag 2.1 s' },
          status: { f3: 'stale' },
          metrics: { 'Replica lag': { value: '2.1 s', tone: 'bad' } },
          flows: [['app', 'leader', 'name = "Ana B."', 'write'], ['app', 'f3', 'GET profile', 'read'], ['f3', 'app', 'name = "Ana"', 'err']]
        },
        {
          title: 'Monotonic reads',
          short: 'Monotonic',
          tag: 'Failure',
          text: ['A user refreshes a comment thread twice. The first read hits Follower 1 (up to date) and shows a new comment; the second hits Follower 3 (lagging) and the comment <b>disappears</b>. Time appears to go backwards.', '<b>Monotonic reads</b> fix: pin each user (or session) to one replica, e.g. by hashing the user id. If that replica dies, re-pin, ideally to one at least as fresh.'],
          sub: { f1: 'lag 10 ms' },
          flows: [['app', 'f1', 'GET thread', 'read'], ['f1', 'app', '12 comments', 'data'], ['app', 'f3', 'GET thread', 'read'], ['f3', 'app', '11 comments ?!', 'err']],
          note: 'Replicas give you eventual consistency for free and stronger guarantees only if you route reads deliberately.'
        },
        {
          title: 'The leader dies: failover',
          short: 'Failover',
          tag: 'Failure',
          text: ['The leader’s host fails. Automatic <b>failover</b> has three steps: (1) <b>detect</b> it (missed heartbeats for ~10–30 s), (2) <b>elect</b> the most up-to-date follower, (3) <b>reconfigure</b> clients and remaining followers to use the new leader (update DNS, a virtual IP or the proxy).', 'Tools: Patroni (with etcd/Consul) for Postgres, Orchestrator for MySQL, built-in elections in MongoDB and Redis Sentinel. Managed RDS Multi-AZ failover typically takes 60–120 s.'],
          add: ['orch'],
          edges: [['app', 'f2', 'writes'], ['orch', 'leader', 'heartbeat', 'dashed'], ['orch', 'f2', 'promote', 'accent'], ['f2', 'f1', 'WAL', 'flow'], ['f2', 'f3', 'WAL', 'flow']],
          status: { leader: 'down', f2: 'new', f3: 'ok' },
          sub: { f2: 'NEW LEADER', f1: null, f3: null },
          metrics: { Detection: '~15 s', 'Total failover': '30–120 s', 'Lost writes (async)': { value: 'possible', tone: 'warn' } },
          flows: [['orch', 'leader', 'heartbeat?', 'err'], ['orch', 'f2', 'promote', 'event'], ['app', 'f2', 'INSERT', 'write'], ['f2', 'app', 'ok', 'res']]
        },
        {
          title: 'Split brain',
          short: 'Split brain',
          tag: 'Pitfall',
          text: ['The old leader wasn’t dead, just partitioned from the failover manager. It comes back still believing it is leader, and some app servers keep writing to it. Now <b>two leaders</b> accept conflicting writes: e.g. both hand out the same auto-increment order id. Merging afterwards is manual and painful (GitHub’s 2018 outage spent 24 h reconciling).', 'Defences: elect via a <b>majority quorum</b> (etcd/Raft) so only one side can win; <b>fence</b> the old leader (STONITH: power it off, or revoke its storage/network access); use <b>fencing tokens</b>, an epoch number that storage rejects if stale.'],
          status: { leader: 'hot', f2: 'hot' },
          sub: { leader: 'still thinks: leader', f2: 'NEW LEADER (epoch 8)' },
          edges: [['app', 'f2', 'writes'], ['app', 'leader', 'writes', 'danger'], ['orch', 'leader', 'fence', 'danger'], ['f2', 'f1', 'WAL', 'flow'], ['f2', 'f3', 'WAL', 'flow']],
          metrics: { Leaders: { value: '2', tone: 'bad' }, 'Conflicting ids': { value: 'yes', tone: 'bad' } },
          flows: [[['app', 'leader', 'order #5001', 'write'], ['app', 'f2', 'order #5001', 'write']], ['orch', 'leader', 'STONITH (epoch 7)', 'err']]
        },
        {
          title: 'Choosing a replication setup',
          short: 'Summary',
          tag: 'Trade-off',
          text: ['<table><tr><th>Setup</th><th>Commit latency</th><th>Data loss on failover</th></tr><tr><td>Async</td><td>lowest</td><td>last ~ms–s of writes</td></tr><tr><td>Semi-sync (1 remote AZ)</td><td>+~1 ms</td><td>none (one copy guaranteed)</td></tr><tr><td>Sync cross-region</td><td>+60–150 ms</td><td>none, survives a region</td></tr></table>', 'A sensible default: one leader, one semi-sync standby in another AZ for failover, plus async read replicas (possibly in other regions) for read scaling and disaster recovery.'],
          show: ['app', 'orch', 'leader', 'f1', 'f2', 'f3'],
          edges: [['app', 'leader', 'writes'], ['app', 'f1', 'reads', 'dashed'], ['app', 'f3', 'reads', 'dashed'], ['leader', 'f2', 'semi-sync', 'thick'], ['leader', 'f1', 'async', 'flow'], ['leader', 'f3', 'async', 'flow'], ['orch', 'leader', 'watch', 'dashed']],
          status: {},
          sub: { leader: null, f2: 'standby (other AZ)', f1: 'read replica', f3: 'DR replica' },
          highlight: [],
          note: 'Replication protects availability and read capacity, not against bad writes: a DROP TABLE replicates instantly. You still need backups and point-in-time recovery.'
        }
      ],
      quiz: [
        { q: 'With asynchronous replication, what can happen when the leader crashes?', options: ['Nothing is ever lost', 'Recently acknowledged writes not yet shipped to followers are lost', 'Followers refuse reads', 'Writes become synchronous'], answer: 1, why: 'The leader acknowledged before followers had the change, so a promoted follower may be missing it.' },
        { q: 'A user saves a setting and immediately sees the old value. The fix that targets exactly this?', options: ['Monotonic reads', 'Read-your-writes: route that user’s reads to the leader (or a caught-up replica) after writing', 'Add more replicas', 'Use a larger cache TTL'], answer: 1, why: 'The read hit a lagging replica; read-your-writes ensures a user always sees their own writes.' },
        { q: 'Why do read replicas not help a write-bound database?', options: ['Replicas are read-only and also replay every write, so total write work is unchanged', 'Replicas use slower disks', 'Writes must be synchronous', 'They do help equally'], answer: 0, why: 'Every write still goes through one leader and is repeated on each follower.' },
        { q: 'What prevents split brain after a network partition?', options: ['Shorter TTLs', 'Majority-quorum leader election plus fencing the old leader', 'Adding read replicas', 'Asynchronous replication'], answer: 1, why: 'Only a majority can elect a leader, and fencing (tokens/STONITH) stops a stale leader’s writes from being accepted.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'multi-leader-leaderless',
      title: 'Multi-leader and leaderless replication',
      summary: 'Accept writes in several places at once: multi-region leaders, conflict resolution with LWW and CRDTs, and Dynamo-style quorums with hinted handoff, read repair and Merkle trees.',
      minutes: 17,
      level: 'Advanced',
      objectives: ['Explain when multi-leader replication is worth its conflicts', 'Compare last-write-wins and CRDT conflict resolution', 'Use the quorum condition R + W > N to reason about consistency', 'Explain sloppy quorums and hinted handoff', 'Describe read repair and Merkle-tree anti-entropy'],
      tags: ['multi-leader', 'leaderless', 'dynamo', 'cassandra', 'quorum', 'crdt', 'lww', 'merkle tree', 'hinted handoff'],
      nodes: {
        ceu: { label: 'EU users', icon: 'users', x: 110, y: 150 },
        cus: { label: 'US users', icon: 'users', x: 110, y: 420 },
        leu: { label: 'Leader EU', icon: 'db', x: 420, y: 150, sub: 'eu-west-1' },
        lus: { label: 'Leader US', icon: 'db', x: 420, y: 420, sub: 'us-east-1' },
        client: { label: 'Client', icon: 'server', x: 110, y: 280, sub: 'coordinator' },
        r1: { label: 'Replica A', icon: 'db', x: 720, y: 100 },
        r2: { label: 'Replica B', icon: 'db', x: 720, y: 220 },
        r3: { label: 'Replica C', icon: 'db', x: 720, y: 340 },
        r4: { label: 'Replica D', icon: 'db', x: 720, y: 460, sub: 'not a home replica' }
      },
      groups: {
        geu: { label: 'Europe', x: 20, y: 80, w: 520, h: 125 },
        gus: { label: 'North America', x: 20, y: 350, w: 520, h: 125 }
      },
      steps: [
        {
          title: 'Why have more than one leader?',
          short: 'Motivation',
          tag: 'Concept',
          text: ['With a single leader in us-east-1, a user in Paris pays a ~90 ms transatlantic round trip on every write, and if that region goes down nobody can write.', '<b>Multi-leader</b> replication puts a leader in each region. Each accepts local writes at local latency and replicates them asynchronously to the other leaders.'],
          show: ['ceu', 'cus', 'leu', 'lus', 'geu', 'gus'],
          edges: [['ceu', 'leu', 'local write'], ['cus', 'lus', 'local write'], ['leu', 'lus', 'async replication', 'both dashed']],
          metrics: { 'EU write latency': { value: '5 ms', tone: 'ok' }, 'Single leader': { value: '90 ms', tone: 'bad' } },
          flows: [[['ceu', 'leu', 'write', 'write'], ['cus', 'lus', 'write', 'write']], [['leu', 'lus', 'replicate', 'data'], ['lus', 'leu', 'replicate', 'data']]]
        },
        {
          title: 'The price: write conflicts',
          short: 'Conflicts',
          tag: 'Failure',
          text: ['Alice in Paris renames a doc to “Q3 plan”; Bob in New York renames it to “Q3 budget”, within the same second. Both leaders accept their local write. When they replicate, each leader sees a <b>conflict</b>: two concurrent values for the same field.', 'Single-leader systems never have this problem, because one node orders all writes. Multi-leader systems must <b>resolve</b> conflicts, and every resolution strategy loses something.'],
          status: { leu: 'hot', lus: 'hot' },
          sub: { leu: 'title = "Q3 plan"', lus: 'title = "Q3 budget"' },
          flows: [[['ceu', 'leu', '"Q3 plan"', 'write'], ['cus', 'lus', '"Q3 budget"', 'write']], [['leu', 'lus', 'conflict!', 'err'], ['lus', 'leu', 'conflict!', 'err']]],
          metrics: { 'Concurrent writes': '2', Winner: { value: '?', tone: 'warn' } }
        },
        {
          title: 'Last-write-wins (LWW)',
          short: 'LWW',
          tag: 'Trade-off',
          text: ['The simplest rule: attach a timestamp to each write and keep the highest. Cassandra and DynamoDB global tables do this. It converges, but it <b>silently discards</b> the losing write, and with clock skew between machines the “last” write may actually have happened first.', 'LWW is fine when losing an update is acceptable (a cache, a “last seen” timestamp) or when keys are written once (immutable events with unique ids). It is dangerous for counters, carts and anything users edit together.'],
          status: {},
          sub: { leu: 'title = "Q3 budget"', lus: 'title = "Q3 budget"' },
          code: 'EU:  t=10:00:00.120  "Q3 plan"\nUS:  t=10:00:00.340  "Q3 budget"   ← wins everywhere\n("Q3 plan" is gone, nobody is told)',
          flows: [['leu', 'lus', 't=.120 (loses)', 'data'], ['lus', 'leu', 't=.340 (wins)', 'data']],
          metrics: { Converges: { value: 'yes', tone: 'ok' }, 'Lost writes': { value: 'silently', tone: 'bad' } }
        },
        {
          title: 'CRDTs: merges that never conflict',
          short: 'CRDTs',
          tag: 'Deep dive',
          text: ['<b>Conflict-free replicated data types</b> are structures designed so concurrent updates always merge to the same result, in any order. Examples:', '<ul><li><b>G-counter</b>: each replica counts its own increments; the value is the sum. Two concurrent +1s give +2, never a lost update.</li><li><b>OR-set</b>: adds and removes tagged with unique ids, so an add concurrent with a remove survives.</li><li><b>Sequence CRDTs</b> (RGA, Yjs, Automerge) power collaborative editors.</li></ul>', 'Riak, Redis Enterprise (Active-Active) and Azure Cosmos DB offer CRDT types. The catch: you must model data as CRDTs, and metadata can grow.'],
          sub: { leu: 'likes = {eu:3, us:2} = 5', lus: 'likes = {eu:3, us:2} = 5' },
          code: 'EU: {eu:3, us:1}    US: {eu:2, us:2}\nmerge = per-replica max = {eu:3, us:2} → 5',
          flows: [[['ceu', 'leu', '+1 like', 'write'], ['cus', 'lus', '+1 like', 'write']], [['leu', 'lus', '{eu:3}', 'data'], ['lus', 'leu', '{us:2}', 'data']]],
          metrics: { 'Lost increments': { value: '0', tone: 'ok' } }
        },
        {
          title: 'Leaderless: write to several replicas',
          short: 'Leaderless',
          tag: 'Concept',
          text: ['Amazon’s Dynamo paper (2007) dropped leaders entirely, and Cassandra, Riak and ScyllaDB followed. Each key is stored on <b>N</b> replicas (say N = 3). The client (or a coordinator node) sends the write to <b>all N in parallel</b> and considers it successful once <b>W</b> of them acknowledge.', 'No leader means no failover: if one replica is down, the write still succeeds with the other two.'],
          show: ['client', 'r1', 'r2', 'r3'],
          edges: [['client', 'r1'], ['client', 'r2'], ['client', 'r3']],
          status: { r3: 'down' },
          sub: { leu: null, lus: null, r1: 'cart=v7', r2: 'cart=v7', r3: 'offline' },
          metrics: { N: '3', W: '2', 'Acks received': { value: '2 ✓', tone: 'ok' } },
          flows: [[['client', 'r1', 'PUT cart v7', 'write'], ['client', 'r2', 'PUT cart v7', 'write'], ['client', 'r3', 'PUT cart v7', 'err']], [['r1', 'client', 'ack', 'res'], ['r2', 'client', 'ack', 'res']]]
        },
        {
          title: 'Quorums: R + W > N',
          short: 'Quorums',
          tag: 'Math',
          text: ['Reads also go to several replicas and wait for <b>R</b> responses, taking the value with the newest version. If <b>R + W &gt; N</b>, the set of replicas you read from must overlap the set that acknowledged the latest write, so at least one response is up to date.', 'Common settings with N = 3: <b>W = 2, R = 2</b> (balanced, tolerates one node down); <b>W = 3, R = 1</b> (fast reads, any node down blocks writes); <b>W = 1, R = 1</b> (fastest, no guarantee). Cassandra calls these consistency levels: <code>QUORUM</code>, <code>ALL</code>, <code>ONE</code>.'],
          status: {},
          sub: { r3: 'cart=v6 (stale)' },
          code: 'N = 3, W = 2, R = 2  →  2 + 2 = 4 > 3  ✓ overlap guaranteed\nN = 3, W = 1, R = 1  →  1 + 1 = 2 ≤ 3  ✗ may read stale',
          flows: [[['client', 'r2', 'GET cart', 'read'], ['client', 'r3', 'GET cart', 'read']], [['r2', 'client', 'v7', 'data'], ['r3', 'client', 'v6', 'data']]],
          metrics: { 'R + W': '4 > 3', Result: { value: 'v7 (newest)', tone: 'ok' } },
          deep: 'Even with R + W > N, Dynamo-style quorums are not linearizable: a read concurrent with a write may see the new value on one replica and a subsequent read may miss it; sloppy quorums and LWW with clock skew break the guarantee further. Use lightweight transactions (Paxos in Cassandra) when you need compare-and-set.'
        },
        {
          title: 'Read repair',
          short: 'Read repair',
          tag: 'Concept',
          text: ['In the last read, Replica C returned the stale v6. The coordinator noticed and writes v7 back to C in the background. This is <b>read repair</b>: frequently read keys heal themselves.', 'Keys that are rarely read can stay stale on some replicas for a long time, which is why a second mechanism is needed.'],
          sub: { r3: 'cart=v7 (repaired)' },
          status: { r3: 'ok' },
          flows: [['client', 'r3', 'GET', 'read'], ['r3', 'client', 'v6 (stale)', 'data'], ['client', 'r3', 'repair → v7', 'write']]
        },
        {
          title: 'Sloppy quorums and hinted handoff',
          short: 'Hinted handoff',
          tag: 'Design',
          text: ['Suppose two of the key’s three home replicas are unreachable. A strict quorum would fail the write. A <b>sloppy quorum</b> accepts it on <em>any</em> reachable nodes, here Replica D, which stores it with a <b>hint</b>: “this belongs to C”.', 'When C comes back, D replays the hinted writes to it (<b>hinted handoff</b>) and deletes its copy. Availability goes up during outages, but a read quorum of home replicas may not see the write until handoff finishes.'],
          add: ['r4'],
          addEdges: [['client', 'r4', 'hinted', 'dashed'], ['r4', 'r3', 'handoff', 'dashed']],
          status: { r2: 'down', r3: 'down', r4: 'new' },
          sub: { r4: 'hint: for Replica C', r2: 'offline', r3: 'offline' },
          flows: [[['client', 'r1', 'PUT v8', 'write'], ['client', 'r4', 'PUT v8 (hint C)', 'write']], [['r1', 'client', 'ack', 'res'], ['r4', 'client', 'ack', 'res']]],
          metrics: { 'Strict quorum': { value: 'would fail', tone: 'bad' }, 'Sloppy quorum': { value: 'accepted', tone: 'ok' } }
        },
        {
          title: 'Handoff completes',
          short: 'Recovery',
          tag: 'Example',
          text: ['Replica C restarts. D detects it via gossip, streams the hinted writes, and drops its temporary copy. Cassandra keeps hints for <code>max_hint_window</code> (3 hours by default); a node down longer than that must be repaired another way.'],
          status: { r2: 'down', r3: 'ok' },
          sub: { r3: 'cart=v8', r4: 'hints: 0' },
          flows: [['r4', 'r3', 'replay v8', 'data'], ['r3', 'r4', 'ack', 'res']],
          metrics: { 'Hint window': '3 h (Cassandra)' }
        },
        {
          title: 'Anti-entropy with Merkle trees',
          short: 'Merkle trees',
          tag: 'Deep dive',
          text: ['To catch everything read repair and hints missed, replicas periodically compare their data in the background: <b>anti-entropy</b>. Sending every key would be far too expensive, so each replica builds a <b>Merkle tree</b>: leaves are hashes of key ranges, parents hash their children.', 'Two replicas compare root hashes. If equal, the whole range matches. If not, they descend only into the differing branches, so finding 10 bad keys among a billion takes a few dozen hash comparisons, then just those keys are streamed. Cassandra runs this with <code>nodetool repair</code>; it should run on every node at least once per <code>gc_grace_seconds</code> (10 days) so deletes don’t resurrect.'],
          remove: ['r4'],
          edges: [['client', 'r1'], ['client', 'r2'], ['client', 'r3'], ['r1', 'r3', 'compare hashes', 'both dashed']],
          status: {},
          sub: { r1: 'root 9f3a…', r2: null, r3: 'root 41c0… ≠', r4: null },
          highlight: ['r1', 'r3'],
          flows: [['r1', 'r3', 'root hash', 'data'], ['r3', 'r1', 'differs: [k0–k99]', 'event'], ['r1', 'r3', '3 keys', 'write']]
        },
        {
          title: 'Choosing a replication style',
          short: 'Summary',
          tag: 'Trade-off',
          text: ['<table><tr><th></th><th>Single-leader</th><th>Multi-leader</th><th>Leaderless</th></tr><tr><td>Write conflicts</td><td>none</td><td>yes, must resolve</td><td>yes (LWW / versions)</td></tr><tr><td>Write availability</td><td>lost during failover</td><td>per region</td><td>high (sloppy quorum)</td></tr><tr><td>Examples</td><td>Postgres, MySQL</td><td>DynamoDB global tables, CouchDB, BDR</td><td>Cassandra, Riak, ScyllaDB</td></tr></table>', 'Rule of thumb: single-leader unless you have a measured need for multi-region writes or extreme write availability, and when you do, design the data model (immutable events, CRDTs, per-user home regions) so conflicts are rare or harmless.'],
          show: ['ceu', 'cus', 'leu', 'lus', 'geu', 'gus', 'r1', 'r2', 'r3'],
          edges: [['ceu', 'leu'], ['cus', 'lus'], ['leu', 'lus', '', 'both dashed'], ['leu', 'r1', '', 'dashed'], ['lus', 'r3', '', 'dashed']],
          sub: { r1: null, r3: null },
          highlight: [],
          note: 'Multi-leader and leaderless buy write availability and latency by giving up a single order of writes. Conflict handling is the bill.'
        }
      ],
      quiz: [
        { q: 'N = 5 replicas. Which setting guarantees reads overlap the latest write?', options: ['W = 2, R = 2', 'W = 3, R = 3', 'W = 1, R = 3', 'W = 2, R = 3'], answer: 1, why: 'R + W must exceed N: 3 + 3 = 6 > 5. The other options sum to 5 or less.' },
        { q: 'What is the main danger of last-write-wins conflict resolution?', options: ['It never converges', 'Concurrent writes are silently discarded, and clock skew can pick the wrong winner', 'It requires a leader', 'It needs CRDTs'], answer: 1, why: 'LWW converges by throwing data away; with unsynchronised clocks the “latest” timestamp may not be the latest write.' },
        { q: 'What does hinted handoff do?', options: ['Elects a new leader', 'A stand-in node holds writes for an unreachable replica and forwards them when it returns', 'Compares Merkle trees', 'Caches reads'], answer: 1, why: 'It keeps writes available during outages (sloppy quorum) and later delivers them to the rightful replica.' },
        { q: 'Why use Merkle trees for anti-entropy?', options: ['To encrypt replicas', 'To find differing key ranges by comparing a few hashes instead of every key', 'To order writes', 'To compress SSTables'], answer: 1, why: 'Matching subtree hashes prove whole ranges are identical, so only mismatched branches are explored and synced.' },
        { q: 'Two regions concurrently increment a like counter. Which approach never loses an increment?', options: ['Last-write-wins', 'A G-counter CRDT', 'Async single-leader with failover', 'Read repair'], answer: 1, why: 'A G-counter keeps per-replica counts and merges by max per replica, so concurrent increments are all preserved.' }
      ]
    }
  ]
});
