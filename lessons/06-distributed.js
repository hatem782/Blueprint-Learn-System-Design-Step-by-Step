SD.module({
  id: 'distributed',
  order: 6,
  title: 'Distributed Systems Theory',
  icon: 'cluster',
  color: '#d93a3a',
  summary: 'The hard truths of many machines: partitions, consistency models, consensus, locks, distributed transactions, clocks and delivery guarantees, and how real systems live with them.',
  glossary: [
    { term: 'Network partition', def: 'A failure where some nodes can’t reach others, while each side keeps running. Indistinguishable, from inside, from a very slow node.' },
    { term: 'CAP theorem', def: 'During a network partition a replicated system must choose between <b>C</b>onsistency (linearizability) and <b>A</b>vailability (every non-failed node answers).' },
    { term: 'PACELC', def: 'Extension of CAP: if <b>P</b>artition, choose <b>A</b> or <b>C</b>; <b>E</b>lse, choose <b>L</b>atency or <b>C</b>onsistency.' },
    { term: 'Linearizability', def: 'The strongest single-object guarantee: every operation appears to take effect atomically at one instant between its start and end, so all clients see one up-to-date copy.' },
    { term: 'Causal consistency', def: 'Operations that are causally related (A happened before B) are seen in that order by everyone; concurrent operations may be seen in different orders.' },
    { term: 'Eventual consistency', def: 'If writes stop, all replicas eventually converge to the same value. No promise about what you read meanwhile.' },
    { term: 'Quorum', def: 'A majority (or configured subset) of replicas that must take part in an operation. With N replicas, R + W &gt; N makes reads overlap the latest write.' },
    { term: 'Consensus', def: 'Getting a group of nodes to agree on a single value (or a sequence of values) despite failures. Solved in practice by Raft and Paxos.' },
    { term: 'Raft', def: 'A consensus algorithm built around a single elected leader, terms, and a replicated log committed once a majority stores it. Used by etcd, Consul, CockroachDB.' },
    { term: 'Fencing token', def: 'A monotonically increasing number issued with a lock or lease; storage rejects requests carrying an older token, defeating paused ex-holders.' },
    { term: 'Two-phase commit (2PC)', def: 'Atomic commit protocol: a coordinator asks all participants to prepare, then tells all to commit or abort. Blocks if the coordinator fails after prepare.' },
    { term: 'Saga', def: 'A long transaction split into local steps, each with a compensating action that undoes it if a later step fails.' },
    { term: 'Lamport clock', def: 'A logical counter attached to events so that if A happened-before B, then L(A) &lt; L(B).' },
    { term: 'Vector clock', def: 'One counter per node; comparing vectors tells you whether two events are ordered or concurrent.' },
    { term: 'Idempotency', def: 'An operation is idempotent if doing it twice has the same effect as doing it once. The foundation of safe retries.' }
  ],
  lessons: [
    /* ------------------------------------------------------------------ */
    {
      id: 'cap-pacelc',
      title: 'CAP and PACELC, stated precisely',
      summary: 'Partitions will happen; when they do you pick consistency or availability, and the rest of the time you pick latency or consistency.',
      minutes: 14,
      level: 'Intermediate',
      objectives: ['Explain why partitions are unavoidable', 'State CAP precisely (C = linearizability)', 'Classify ZooKeeper, etcd, Spanner, Cassandra and DynamoDB', 'Use PACELC to reason about the no-partition case', 'Avoid the common CAP misconceptions'],
      tags: ['cap', 'pacelc', 'partition', 'consistency', 'availability'],
      nodes: {
        ca: { label: 'Client A', icon: 'user', x: 90, y: 130 },
        cb: { label: 'Client B', icon: 'user', x: 90, y: 430 },
        na: { label: 'Replica 1', icon: 'db', x: 400, y: 130, sub: 'x = 1' },
        nb: { label: 'Replica 2', icon: 'db', x: 400, y: 430, sub: 'x = 1' },
        nc: { label: 'Replica 3', icon: 'db', x: 760, y: 280, sub: 'x = 1' }
      },
      steps: [
        {
          title: 'Three replicas, one value',
          short: 'Setup',
          tag: 'Concept',
          text: ['We store a value <code>x</code> on three replicas in three availability zones so we survive a machine or zone loss. Clients can talk to any replica.', 'While the network is healthy, a write to Replica 1 is copied to the others in a millisecond or two, and everyone reads the same value.'],
          edges: [['ca', 'na'], ['cb', 'nb'], ['na', 'nb', '', 'both dashed'], ['na', 'nc', '', 'both dashed'], ['nb', 'nc', '', 'both dashed']],
          metrics: { Replicas: '3', 'Replication lag': { value: '~2 ms', tone: 'ok' } },
          flows: [['ca', 'na', 'x = 2', 'write'], [['na', 'nb', 'replicate', 'data'], ['na', 'nc', 'replicate', 'data']]],
          sub: { na: 'x = 2', nb: 'x = 2', nc: 'x = 2' }
        },
        {
          title: 'Partitions are not optional',
          short: 'Partition',
          tag: 'Failure',
          text: ['Now a switch misbehaves, a cable is cut, or a misconfigured firewall drops traffic. Replica 2 can still talk to Client B, but not to Replicas 1 and 3.', 'This happens in real datacenters weekly: Google and Microsoft studies report frequent link failures, and long GC pauses look identical to a partition. A distributed system that ignores partitions is simply wrong, so <b>“P” is not something you choose</b>; it is something that happens to you.'],
          edges: [['ca', 'na'], ['cb', 'nb'], ['na', 'nc', '', 'both dashed'], ['na', 'nb', 'partition', 'danger dashed none'], ['nb', 'nc', 'partition', 'danger dashed none']],
          status: { nb: 'stale' },
          metrics: { 'Link 1↔2': { value: 'down', tone: 'bad' }, 'Link 2↔3': { value: 'down', tone: 'bad' } },
          flows: [['na', 'nb', 'heartbeat', 'err']]
        },
        {
          title: 'A write arrives on the majority side',
          short: 'Diverge',
          tag: 'Example',
          text: ['Client A sets <code>x = 3</code> on Replica 1, which copies it to Replica 3. Replica 2 never hears about it.', 'Now Client B asks Replica 2 for <code>x</code>. Replica 2 has exactly two options, and this choice is the whole of the CAP theorem.'],
          sub: { na: 'x = 3', nc: 'x = 3', nb: 'x = 2 (old)' },
          flows: [['ca', 'na', 'x = 3', 'write'], ['na', 'nc', 'replicate', 'data'], ['cb', 'nb', 'read x?']]
        },
        {
          title: 'Choice 1: stay consistent (CP)',
          short: 'CP',
          tag: 'Trade-off',
          text: ['Replica 2 knows it cannot reach a majority, so it <b>refuses</b> to answer (or times out). Client B gets an error, but never a stale value.', 'This is what <b>ZooKeeper, etcd and Consul</b> do: only the side with a majority quorum serves reads and writes. <b>Google Spanner</b> and <b>CockroachDB</b> are CP too. You want this for locks, leader election, configuration, bank balances: anything where a wrong answer is worse than no answer.'],
          status: { nb: 'down' },
          metrics: { 'Client B': { value: 'error 503', tone: 'bad' }, 'Stale reads': { value: 'never', tone: 'ok' } },
          flows: [['cb', 'nb', 'read x?'], ['nb', 'cb', 'no quorum', 'err']]
        },
        {
          title: 'Choice 2: stay available (AP)',
          short: 'AP',
          tag: 'Trade-off',
          text: ['Replica 2 answers with what it has: <code>x = 2</code>. Client B gets a fast reply, but it is <b>stale</b>. If Client B also writes, the two sides diverge and must be reconciled when the partition heals (last-writer-wins, vector clocks, CRDTs).', 'This is the default posture of <b>Cassandra</b>, <b>Riak</b> and <b>DynamoDB</b> (eventually consistent reads): a shopping cart that accepts “add item” during a partition is better than one that errors.'],
          status: { nb: 'stale' },
          metrics: { 'Client B': { value: '200 OK', tone: 'ok' }, 'Value read': { value: 'x = 2 (stale)', tone: 'warn' } },
          flows: [['cb', 'nb', 'read x?'], ['nb', 'cb', 'x = 2', 'res'], ['cb', 'nb', 'x = 7', 'write']],
          sub: { nb: 'x = 7 (conflict!)' }
        },
        {
          title: 'What CAP actually says',
          short: 'Precisely',
          tag: 'Concept',
          text: ['Gilbert and Lynch’s proof uses narrow definitions:', '<ul><li><b>C</b> = <em>linearizability</em>: every read sees the latest completed write, as if there were one copy. Not the “C” of ACID.</li><li><b>A</b> = <em>every request to a non-failed node gets a non-error response</em> (eventually). Not “99.99% uptime”.</li><li><b>P</b> = the network may drop arbitrary messages between nodes.</li></ul>', 'Statement: <b>when a partition occurs, you cannot have both C and A</b>. When there is no partition, CAP says nothing at all.'],
          status: {},
          sub: { na: null, nb: null, nc: null },
          edges: [['ca', 'na'], ['cb', 'nb'], ['na', 'nb', '', 'both dashed'], ['na', 'nc', '', 'both dashed'], ['nb', 'nc', '', 'both dashed']],
          metrics: { C: 'linearizable', A: 'every node answers', P: 'messages lost' },
          note: '“Pick two of three” is misleading. You don’t get to drop P; the real choice is C or A <em>while partitioned</em>.'
        },
        {
          title: 'PACELC: the everyday trade-off',
          short: 'PACELC',
          tag: 'Concept',
          text: ['Partitions are rare; latency is constant. Daniel Abadi’s <b>PACELC</b>: if <b>P</b>artitioned, choose <b>A</b> or <b>C</b>; <b>E</b>lse choose <b>L</b>atency or <b>C</b>onsistency.', 'To be linearizable without a partition, a write must still reach a quorum (often across zones or regions) before acknowledging. Cross-region round trips cost 60–150 ms. Skipping that wait gives low latency but stale reads.', '<table><tr><th>System</th><th>PACELC</th></tr><tr><td>Spanner, etcd, ZooKeeper</td><td>PC/EC</td></tr><tr><td>Cassandra, Riak, DynamoDB (default)</td><td>PA/EL</td></tr><tr><td>MongoDB (default)</td><td>PA/EC-ish</td></tr><tr><td>PNUTS (Yahoo)</td><td>PC/EL</td></tr></table>'],
          flows: [['ca', 'na', 'x = 4', 'write'], [['na', 'nb', 'wait ack', 'data'], ['na', 'nc', 'wait ack', 'data']], [['nb', 'na', 'ack', 'res'], ['nc', 'na', 'ack', 'res']], ['na', 'ca', 'ok', 'res']],
          metrics: { 'Write (wait quorum)': { value: '~80 ms cross-region', tone: 'warn' }, 'Write (local only)': { value: '~2 ms', tone: 'ok' } }
        },
        {
          title: 'Tunable: per-request choices',
          short: 'Tunable',
          tag: 'Real world',
          text: ['Many databases let you choose per query. In Cassandra, <code>CONSISTENCY QUORUM</code> on reads and writes (R + W &gt; N) gives read-your-latest-write behaviour; <code>ONE</code> is faster and more available. DynamoDB offers <code>ConsistentRead=true</code> at twice the read cost.', 'So “Cassandra is AP” really means “Cassandra defaults to AP and lets you buy more consistency with latency and availability”.'],
          code: '-- N = 3 replicas\nCONSISTENCY QUORUM;   -- W = 2, R = 2 → overlap\nSELECT * FROM carts WHERE user_id = 42;',
          highlight: ['na', 'nc'],
          flows: [['ca', 'na', 'read QUORUM'], ['na', 'nc', 'read', 'read'], ['nc', 'na', 'x = 4', 'data'], ['na', 'ca', 'x = 4', 'res']],
          metrics: { N: '3', W: '2', R: '2', 'R+W>N': { value: 'yes', tone: 'ok' } }
        },
        {
          title: 'Misconceptions to avoid',
          short: 'Myths',
          tag: 'Pitfall',
          text: ['<ul><li><b>“We chose CA.”</b> Only possible on a single node or a network that never fails. Any multi-node system must handle P.</li><li><b>“AP means no consistency.”</b> AP systems still converge (eventual consistency) and may offer causal or session guarantees.</li><li><b>“CP means unavailable.”</b> Only the minority side is unavailable, only during a partition. Spanner advertises 99.999%.</li><li><b>“CAP is about the whole system.”</b> It is per operation and per data item; a system can be CP for payments and AP for likes.</li></ul>'],
          highlight: [],
          note: 'Interview answer: “Partitions will happen. For this data, on a partition, is a stale answer or an error worse? And without partitions, what latency can we afford for consistency?”'
        }
      ],
      quiz: [
        { q: 'In CAP, what does “C” mean?', options: ['ACID consistency (constraints hold)', 'Linearizability: reads see the latest write as if one copy existed', 'Replicas converge eventually', 'Data is stored durably'], answer: 1, why: 'CAP’s C is linearizability, a much narrower notion than ACID’s C.' },
        { q: 'During a partition, a minority-side etcd node receives a write. What happens?', options: ['It accepts it and reconciles later', 'It rejects or times out because it can’t reach a quorum', 'It forwards it to S3', 'It applies it with last-writer-wins'], answer: 1, why: 'etcd is CP: without a majority it cannot commit, so it refuses rather than diverge.' },
        { q: 'What does the “ELC” part of PACELC describe?', options: ['Behaviour during partitions', 'The latency-vs-consistency trade-off when the network is healthy', 'Encryption, logging and compliance', 'Election of a leader'], answer: 1, why: 'Else (no partition), you still pay latency (quorum round trips) for stronger consistency.' },
        { q: 'Why is “we picked CA” not a valid design for a multi-region database?', options: ['CA is too expensive', 'Partitions will happen; you can’t opt out of P, only choose C or A when it does', 'CA systems can’t use SQL', 'CA requires vector clocks'], answer: 1, why: 'Networks fail; the only real choice is what to give up when they do.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'consistency-models',
      title: 'Consistency models, from strongest to weakest',
      summary: 'Linearizable, sequential, causal, session guarantees and eventual consistency, each shown as a concrete anomaly it does or does not allow.',
      minutes: 15,
      level: 'Intermediate',
      objectives: ['Rank the main consistency models by strength', 'Recognise stale reads, reordered replies and time-travel anomalies', 'Explain read-your-writes and monotonic reads and how to provide them', 'Choose tunable consistency per operation'],
      tags: ['linearizability', 'causal', 'eventual consistency', 'read-your-writes', 'replication lag'],
      nodes: {
        alice: { label: 'Alice', icon: 'user', x: 90, y: 150 },
        bob: { label: 'Bob', icon: 'user', x: 90, y: 410 },
        leader: { label: 'Leader', icon: 'db', x: 430, y: 280, sub: 'accepts writes' },
        f1: { label: 'Follower 1', icon: 'db', x: 780, y: 150, sub: 'lag 5 ms' },
        f2: { label: 'Follower 2', icon: 'db', x: 780, y: 410, sub: 'lag 3 s' }
      },
      steps: [
        {
          title: 'One leader, two followers',
          short: 'Setup',
          tag: 'Concept',
          text: ['A common setup (Postgres, MySQL, MongoDB): writes go to a <b>leader</b>, which streams changes to <b>followers</b> asynchronously. Reads may go to any replica to spread load.', 'Follower 1 is nearly caught up; Follower 2 is 3 seconds behind because it is busy or far away. That lag is where every anomaly in this lesson comes from.'],
          edges: [['alice', 'leader'], ['bob', 'leader'], ['leader', 'f1', 'async', 'dashed'], ['leader', 'f2', 'async', 'dashed']],
          metrics: { 'Follower 1 lag': { value: '5 ms', tone: 'ok' }, 'Follower 2 lag': { value: '3 s', tone: 'warn' } },
          flows: [['alice', 'leader', 'write', 'write'], [['leader', 'f1', 'stream', 'data'], ['leader', 'f2', 'stream', 'data']]]
        },
        {
          title: 'Anomaly: read-your-writes violated',
          short: 'RYW',
          tag: 'Failure',
          text: ['Alice updates her profile photo. The write lands on the leader. She refreshes, the read is routed to lagging Follower 2, and <b>her old photo comes back</b>. To Alice it looks like the save failed, so she uploads again.', '<b>Read-your-writes</b> (read-after-write) consistency promises a client always sees its own writes. Fixes: read your own profile from the leader for 10 s after editing, or send the write’s log position (LSN) and only read from replicas that have reached it.'],
          edges: [['alice', 'leader'], ['alice', 'f2', 'read', 'dashed'], ['leader', 'f1', 'async', 'dashed'], ['leader', 'f2', 'async', 'dashed']],
          sub: { leader: 'photo = v2', f2: 'photo = v1' },
          status: { f2: 'stale' },
          flows: [['alice', 'leader', 'photo = v2', 'write'], ['alice', 'f2', 'GET profile'], ['f2', 'alice', 'photo v1 (old)', 'err']],
          metrics: { Guarantee: 'read-your-writes', Result: { value: 'violated', tone: 'bad' } }
        },
        {
          title: 'Anomaly: time going backwards',
          short: 'Monotonic',
          tag: 'Failure',
          text: ['Bob loads a comment thread twice. The first read hits Follower 1 and shows 12 comments. The second hits Follower 2 and shows 9. Comments <b>disappeared</b>, then will reappear.', '<b>Monotonic reads</b> guarantee you never see older data after newer data. Simple fix: pin each user’s reads to one replica (hash user ID → replica), so their view only moves forward.'],
          edges: [['bob', 'f1', '', 'dashed'], ['bob', 'f2', '', 'dashed'], ['leader', 'f1', 'async', 'dashed'], ['leader', 'f2', 'async', 'dashed']],
          sub: { leader: null, f1: '12 comments', f2: '9 comments' },
          flows: [['bob', 'f1', 'GET thread'], ['f1', 'bob', '12 comments', 'res'], ['bob', 'f2', 'GET thread'], ['f2', 'bob', '9 comments', 'err']],
          metrics: { Guarantee: 'monotonic reads', Result: { value: 'violated', tone: 'bad' } }
        },
        {
          title: 'Anomaly: the answer before the question',
          short: 'Causal',
          tag: 'Failure',
          text: ['Alice posts “Is anyone free for lunch?” Bob sees it and replies “Yes!”. A third user reading from a replica that received Bob’s reply but not Alice’s question sees an answer to nothing.', '<b>Causal consistency</b> says: if B was written by someone who had seen A, everyone sees A before B. Concurrent, unrelated writes may still appear in different orders. Causal is the strongest model that stays available during partitions, which is why systems like MongoDB (causal sessions) and COPS offer it.'],
          edges: [['alice', 'leader'], ['bob', 'leader'], ['leader', 'f1', 'async', 'dashed'], ['leader', 'f2', 'async', 'dashed']],
          sub: { f1: 'reply only', f2: null },
          status: { f1: 'stale' },
          flows: [['alice', 'leader', 'Lunch?', 'write'], ['bob', 'leader', 'Yes!', 'write'], ['leader', 'f1', 'Yes! (first)', 'data'], ['leader', 'f1', 'Lunch? (late)', 'data']],
          metrics: { Guarantee: 'causal', Result: { value: 'violated', tone: 'bad' } }
        },
        {
          title: 'Eventual consistency: the floor',
          short: 'Eventual',
          tag: 'Concept',
          text: ['<b>Eventual consistency</b> promises only that if writes stop, replicas converge. It allows every anomaly above, temporarily. It is what you get from DNS, S3 cross-region replication, Cassandra at <code>ONE</code>, or caches.', 'It is fine for like-counts, view counts, recommendation feeds and product catalogues, where a few seconds of staleness is invisible. It is not fine for “did my payment go through?”.'],
          status: {},
          sub: { f1: 'converged', f2: 'converged' },
          flows: [[['leader', 'f1', 'catch up', 'data'], ['leader', 'f2', 'catch up', 'data']]],
          metrics: { 'Staleness bound': { value: 'none', tone: 'warn' }, 'Converges?': { value: 'yes', tone: 'ok' } }
        },
        {
          title: 'Sequential consistency',
          short: 'Sequential',
          tag: 'Concept',
          text: ['Stronger than causal: all clients see <b>all</b> operations in the same single order, and each client’s own operations appear in the order it issued them. But that order need not match real time: a read may return a value that is “old” in wall-clock terms, as long as everyone agrees on the sequence.', 'ZooKeeper offers this for reads (plus linearizable writes): reads from a follower may lag, but no client ever sees the history out of order. Call <code>sync()</code> first to force an up-to-date read.'],
          highlight: ['leader', 'f1', 'f2'],
          metrics: { 'Single global order': { value: 'yes', tone: 'ok' }, 'Real-time order': { value: 'no', tone: 'warn' } }
        },
        {
          title: 'Linearizability: one copy, real time',
          short: 'Linearizable',
          tag: 'Concept',
          text: ['The strongest single-object model: once any read returns a value, all later reads (by anyone, in real time) return that value or a newer one. The system behaves as if there were one copy.', 'Achieving it means reads and writes go through a leader that has confirmed it is still leader, or through a quorum: Raft-based etcd, Spanner, or a single Postgres primary. Cost: a round trip to the leader or quorum on every operation, and unavailability on the minority side of a partition.'],
          edges: [['alice', 'leader'], ['bob', 'leader'], ['leader', 'f1', 'sync', 'thick'], ['leader', 'f2', 'async', 'dashed']],
          highlight: ['leader'],
          flows: [['alice', 'leader', 'x = 5', 'write'], ['leader', 'f1', 'replicate', 'data'], ['f1', 'leader', 'ack', 'res'], ['leader', 'alice', 'ok', 'res'], ['bob', 'leader', 'read x'], ['leader', 'bob', 'x = 5', 'res']],
          metrics: { 'Read cost': { value: 'leader round trip', tone: 'warn' }, Anomalies: { value: 'none', tone: 'ok' } }
        },
        {
          title: 'The hierarchy at a glance',
          short: 'Ranking',
          tag: 'Trade-off',
          text: ['<table><tr><th>Model</th><th>Prevents</th><th>Available in partition?</th></tr><tr><td>Linearizable</td><td>all stale reads</td><td>No</td></tr><tr><td>Sequential</td><td>out-of-order histories</td><td>No</td></tr><tr><td>Causal</td><td>effect before cause</td><td>Yes</td></tr><tr><td>Session (RYW, monotonic)</td><td>per-user anomalies</td><td>Yes (sticky)</td></tr><tr><td>Eventual</td><td>permanent divergence</td><td>Yes</td></tr></table>', 'Stronger models cost latency and availability. Pick the weakest one your feature can tolerate, per operation.'],
          highlight: [],
          note: 'Most user-facing bugs from replication lag are fixed by session guarantees (read-your-writes + monotonic reads), not by full linearizability.'
        },
        {
          title: 'Tunable consistency in practice',
          short: 'Tunable',
          tag: 'Real world',
          text: ['Leaderless stores (Cassandra, DynamoDB-style) let you choose N, W, R. With N = 3: <code>W=1, R=1</code> is fastest and most available; <code>W=2, R=2</code> (quorum) guarantees reads overlap the latest acknowledged write; <code>W=3</code> means any one dead node blocks writes.', 'Even quorums are not quite linearizable (concurrent writes, sloppy quorums, read repair races), so systems needing true linearizability add a consensus layer (Cassandra’s LWT uses Paxos).'],
          code: 'N=3, W=2, R=2  → R + W > N → read sees latest ack’d write\nN=3, W=1, R=1  → fast, may read stale',
          metrics: { N: '3', 'W + R': '4', Overlap: { value: 'guaranteed', tone: 'ok' } },
          deep: 'A <em>sloppy quorum</em> (Dynamo’s hinted handoff) accepts writes on nodes outside the key’s home set during failures. That keeps writes available but breaks the overlap guarantee until hints are delivered.'
        }
      ],
      quiz: [
        { q: 'A user edits their bio, refreshes, and sees the old bio. Which guarantee was violated?', options: ['Monotonic reads', 'Read-your-writes', 'Linearizability only', 'Durability'], answer: 1, why: 'The user did not see their own write: classic replication lag on a follower read.' },
        { q: 'Which is a cheap way to provide monotonic reads with async followers?', options: ['Disable replication', 'Pin each user to one replica (e.g. hash of user ID)', 'Use bigger servers', 'Read from a random replica every time'], answer: 1, why: 'A single replica’s state only moves forward, so a sticky user never sees time go backwards.' },
        { q: 'Which model is the strongest that can remain available during a network partition?', options: ['Linearizability', 'Sequential consistency', 'Causal consistency', 'Strict serializability'], answer: 2, why: 'Causal consistency can be implemented without coordinating across a partition; anything stronger cannot.' },
        { q: 'With N = 3 replicas, which setting guarantees reads overlap the latest acknowledged write?', options: ['W=1, R=1', 'W=1, R=2', 'W=2, R=2', 'W=0, R=3'], answer: 2, why: 'R + W = 4 &gt; 3, so every read quorum intersects every write quorum.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'consensus-raft',
      title: 'Consensus with Raft',
      summary: 'How five servers agree on one ordered log despite crashes: elections, terms, replication, majority commit and safety.',
      minutes: 16,
      level: 'Advanced',
      objectives: ['Explain the replicated state machine idea', 'Walk through a Raft leader election with terms', 'Describe log replication and commit on majority', 'Explain why a cluster of 2f+1 tolerates f failures', 'Name where Raft and Paxos are used'],
      tags: ['raft', 'paxos', 'consensus', 'quorum', 'etcd', 'leader election'],
      nodes: {
        client: { label: 'Client', icon: 'user', x: 90, y: 280 },
        s1: { label: 'Server 1', icon: 'server', x: 400, y: 100, sub: 'follower' },
        s2: { label: 'Server 2', icon: 'server', x: 400, y: 280, sub: 'follower' },
        s3: { label: 'Server 3', icon: 'server', x: 400, y: 460, sub: 'follower' },
        s4: { label: 'Server 4', icon: 'server', x: 760, y: 170, sub: 'follower' },
        s5: { label: 'Server 5', icon: 'server', x: 760, y: 390, sub: 'follower' }
      },
      steps: [
        {
          title: 'Why we need consensus',
          short: 'Why',
          tag: 'Concept',
          text: ['We want a key-value store (say, cluster configuration) that survives machine failures. Idea: the <b>replicated state machine</b>. If every server starts in the same state and applies the <em>same commands in the same order</em>, they all end in the same state.', 'So the hard problem shrinks to one thing: getting servers to agree on the order of a log of commands, even when some crash or messages are lost. That is <b>consensus</b>.'],
          show: ['s1', 's2', 's3', 's4', 's5'],
          edges: [],
          metrics: { Servers: '5', 'Agreed log': '[]' }
        },
        {
          title: 'Followers wait for a heartbeat',
          short: 'Timeouts',
          tag: 'Concept',
          text: ['Every server starts as a <b>follower</b>. Each has a randomised <b>election timeout</b>, e.g. 150–300 ms. If it hears nothing from a leader before the timer fires, it assumes there is none.', 'Randomisation matters: it makes it unlikely that two servers time out at once and split the vote.'],
          sub: { s1: 'timeout 280 ms', s2: 'timeout 160 ms', s3: 'timeout 230 ms', s4: 'timeout 300 ms', s5: 'timeout 210 ms' },
          highlight: ['s2'],
          metrics: { Term: '0', Leader: 'none' }
        },
        {
          title: 'An election: term 1',
          short: 'Election',
          tag: 'Example',
          text: ['Server 2 times out first. It becomes a <b>candidate</b>, increments the <b>term</b> to 1, votes for itself and sends <code>RequestVote(term=1)</code> to everyone.', 'Each server grants at most <b>one vote per term</b>, and only to a candidate whose log is at least as up-to-date as its own. With 3 of 5 votes (a majority) Server 2 becomes leader for term 1.'],
          edges: [['s2', 's1', '', 'dashed'], ['s2', 's3', '', 'dashed'], ['s2', 's4', '', 'dashed'], ['s2', 's5', '', 'dashed']],
          sub: { s1: 'voted S2', s2: 'candidate, term 1', s3: 'voted S2', s4: 'voted S2', s5: 'voted S2' },
          status: { s2: 'busy' },
          flows: [[['s2', 's1', 'RequestVote t1'], ['s2', 's3', 'RequestVote t1'], ['s2', 's4', 'RequestVote t1'], ['s2', 's5', 'RequestVote t1']], [['s1', 's2', 'yes', 'res'], ['s3', 's2', 'yes', 'res'], ['s4', 's2', 'yes', 'res'], ['s5', 's2', 'yes', 'res']]],
          metrics: { Term: '1', Votes: { value: '5 / 5', tone: 'ok' }, Needed: '3' }
        },
        {
          title: 'Terms are a logical clock',
          short: 'Terms',
          tag: 'Concept',
          text: ['A <b>term</b> is a numbered era with at most one leader. Every message carries the sender’s term. If a server sees a higher term, it immediately steps down to follower and adopts it; messages with a lower term are rejected.', 'This is how an old leader that was partitioned away discovers it has been replaced, and why its stale commands can never be accepted.'],
          sub: { s1: 'follower t1', s2: 'LEADER t1', s3: 'follower t1', s4: 'follower t1', s5: 'follower t1' },
          status: { s2: 'ok' },
          flows: [[['s2', 's1', 'heartbeat t1'], ['s2', 's3', 'heartbeat t1'], ['s2', 's4', 'heartbeat t1'], ['s2', 's5', 'heartbeat t1']]],
          metrics: { Term: '1', Leader: 'Server 2', Heartbeat: 'every 50 ms' }
        },
        {
          title: 'Log replication',
          short: 'Replicate',
          tag: 'Concept',
          text: ['A client sends <code>SET x=5</code>. Only the leader accepts writes (followers redirect). The leader appends it to its log at index 7 and sends <code>AppendEntries(term=1, index=7, prevIndex=6, prevTerm=1)</code> to all followers.', 'The <code>prev</code> fields let a follower check its log matches the leader’s up to that point; if not, it rejects and the leader backs up until they match, then overwrites the follower’s divergent tail.'],
          show: ['client', 's1', 's2', 's3', 's4', 's5'],
          edges: [['client', 's2'], ['s2', 's1', '', 'dashed'], ['s2', 's3', '', 'dashed'], ['s2', 's4', '', 'dashed'], ['s2', 's5', '', 'dashed']],
          flows: [['client', 's2', 'SET x=5', 'write'], [['s2', 's1', 'Append #7', 'data'], ['s2', 's3', 'Append #7', 'data'], ['s2', 's4', 'Append #7', 'data'], ['s2', 's5', 'Append #7', 'data']]],
          sub: { s2: 'LEADER, log #7' },
          metrics: { 'Log index': '7', Committed: '6' }
        },
        {
          title: 'Commit on a majority',
          short: 'Commit',
          tag: 'Concept',
          text: ['Once a <b>majority</b> (3 of 5, counting itself) has written entry 7 to disk, the leader marks it <b>committed</b>, applies it to its state machine and replies to the client. Followers learn the commit index in the next heartbeat and apply it too.', 'Servers 4 and 5 are slow, but the client didn’t wait for them: majority commit means the slowest minority doesn’t add latency.'],
          status: { s4: 'slow', s5: 'slow' },
          flows: [[['s1', 's2', 'ack #7', 'res'], ['s3', 's2', 'ack #7', 'res']], ['s2', 'client', 'OK (committed)', 'res']],
          metrics: { Acks: '3 / 5', Committed: { value: '7', tone: 'ok' }, 'Commit latency': '~2 ms in-DC' }
        },
        {
          title: 'The leader crashes',
          short: 'Failover',
          tag: 'Failure',
          text: ['Server 2 dies. Heartbeats stop, and after ~200 ms Server 1 times out, starts <b>term 2</b> and asks for votes.', '<b>Election restriction</b>: a server refuses its vote if the candidate’s log is less up-to-date (compare last term, then last index). Since entry 7 was on a majority, any candidate that can win a majority must have it. Committed entries are never lost. That is Raft’s core <b>safety</b> property.'],
          status: { s2: 'down' },
          edges: [['client', 's1'], ['s1', 's3', '', 'dashed'], ['s1', 's4', '', 'dashed'], ['s1', 's5', '', 'dashed']],
          sub: { s1: 'candidate, term 2', s2: 'crashed' },
          flows: [[['s1', 's3', 'RequestVote t2'], ['s1', 's4', 'RequestVote t2'], ['s1', 's5', 'RequestVote t2']], [['s3', 's1', 'yes', 'res'], ['s4', 's1', 'yes', 'res']]],
          metrics: { Term: '2', 'Unavailable for': { value: '~300 ms', tone: 'warn' }, 'Committed lost': { value: '0', tone: 'ok' } }
        },
        {
          title: 'Quorum math: 2f + 1',
          short: 'Quorum',
          tag: 'Math',
          text: ['To tolerate <b>f</b> crashed servers you need <b>2f + 1</b>: any two majorities overlap in at least one server, which carries committed entries forward.', '<table><tr><th>Cluster</th><th>Majority</th><th>Tolerates</th></tr><tr><td>3</td><td>2</td><td>1</td></tr><tr><td>4</td><td>3</td><td>1</td></tr><tr><td>5</td><td>3</td><td>2</td></tr><tr><td>7</td><td>4</td><td>3</td></tr></table>', 'Even sizes add cost without tolerance. More servers also means more replication traffic and slower commits, so etcd recommends 3 or 5.'],
          status: { s2: 'down', s4: 'down' },
          sub: { s1: 'LEADER t2', s4: 'crashed' },
          flows: [[['s1', 's3', 'Append', 'data'], ['s1', 's5', 'Append', 'data']], [['s3', 's1', 'ack', 'res'], ['s5', 's1', 'ack', 'res']]],
          metrics: { Alive: '3 / 5', Majority: { value: 'still 3', tone: 'ok' }, 'One more failure': { value: 'halts writes', tone: 'bad' } }
        },
        {
          title: 'Raft, Paxos and who uses them',
          short: 'Real world',
          tag: 'Real world',
          text: ['<b>Paxos</b> (Lamport, 1989) solved consensus first, and Multi-Paxos powers Google Chubby and Spanner. It is notoriously hard to implement. <b>Raft</b> (2014) was designed for understandability with the same guarantees.', 'Raft runs inside <b>etcd</b> (the brain of Kubernetes), <b>Consul</b>, <b>CockroachDB</b> and <b>TiKV</b> (one Raft group per data range), and Kafka’s <b>KRaft</b> metadata quorum. ZooKeeper uses the similar <b>ZAB</b>.', 'Consensus is expensive: every write needs a majority round trip and goes through one leader. Use it for metadata, locks and config, or shard data into many small Raft groups.'],
          status: {},
          sub: { s1: null, s2: null, s3: null, s4: null, s5: null },
          note: 'Consensus gives a linearizable, fault-tolerant log. Nearly every “strongly consistent” distributed database has one at its core.'
        }
      ],
      quiz: [
        { q: 'How many servers does a Raft cluster need to tolerate 2 simultaneous failures?', options: ['3', '4', '5', '6'], answer: 2, why: '2f + 1 = 5; a majority of 3 remains after 2 failures.' },
        { q: 'When is a Raft log entry committed?', options: ['When the leader writes it locally', 'When all followers have it', 'When a majority of servers have stored it', 'When the client acknowledges'], answer: 2, why: 'Majority storage guarantees any future leader will have the entry.' },
        { q: 'Why are Raft election timeouts randomised?', options: ['To save CPU', 'To make simultaneous candidacies (split votes) unlikely', 'For security', 'To synchronise clocks'], answer: 1, why: 'If everyone timed out together, votes would split repeatedly and no leader would emerge.' },
        { q: 'A partitioned old leader (term 3) sends AppendEntries to a server that is now in term 4. What happens?', options: ['The entry is applied', 'It is rejected, and the old leader steps down on seeing term 4', 'Both leaders share writes', 'The cluster splits permanently'], answer: 1, why: 'Higher terms always win; stale leaders are fenced off by the term number.' },
        { q: 'Why is a 4-node cluster rarely used?', options: ['Raft forbids it', 'It tolerates only 1 failure, the same as 3 nodes, at higher cost', 'It cannot elect a leader', 'It needs two leaders'], answer: 1, why: 'Majority of 4 is 3, so only 1 failure is tolerated.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'leader-election-locks',
      title: 'Leader election, locks and fencing',
      summary: 'Why a lock in a distributed system is really a lease, how GC pauses and clock drift break naive locks, and how fencing tokens fix them.',
      minutes: 14,
      level: 'Advanced',
      objectives: ['Explain why distributed locks must expire (leases)', 'Show how a GC pause leads to two lock holders', 'Use fencing tokens to make storage reject stale holders', 'Implement leader election on ZooKeeper or etcd', 'Recognise and prevent split brain'],
      tags: ['locks', 'leases', 'fencing', 'redis', 'zookeeper', 'etcd', 'split brain'],
      nodes: {
        w1: { label: 'Worker 1', icon: 'worker', x: 120, y: 140 },
        w2: { label: 'Worker 2', icon: 'worker', x: 120, y: 420 },
        lock: { label: 'Lock service', icon: 'lock', x: 450, y: 280, sub: 'Redis SET NX PX' },
        store: { label: 'Storage', icon: 'storage', x: 820, y: 280, sub: 'report.csv' }
      },
      steps: [
        {
          title: 'The job: only one writer at a time',
          short: 'Goal',
          tag: 'Concept',
          text: ['Two workers can run a nightly job that rewrites <code>report.csv</code>. If both run at once the file is corrupted. On one machine you’d use a mutex. Across machines, we need a <b>distributed lock</b>.', 'Uses: one writer per file, one cron runner, one consumer per partition, one active leader of a cluster.'],
          edges: [['w1', 'lock'], ['w2', 'lock'], ['w1', 'store', '', 'dashed'], ['w2', 'store', '', 'dashed']],
          metrics: { Holders: '0' }
        },
        {
          title: 'Locks must expire: leases',
          short: 'Lease',
          tag: 'Concept',
          text: ['Worker 1 runs <code>SET lock:report w1 NX PX 30000</code>: set only if absent, expire in 30 s. Worker 2’s attempt fails, so it waits.', 'Why expire? If Worker 1 crashes holding a lock forever, the job never runs again. So distributed locks are really <b>leases</b>: ownership for a bounded time, renewed while alive. That timeout is exactly what makes them dangerous.'],
          code: 'SET lock:report w1 NX PX 30000   → OK\nSET lock:report w2 NX PX 30000   → nil (taken)',
          sub: { lock: 'held by W1, 30 s' },
          flows: [['w1', 'lock', 'SET NX PX 30s'], ['lock', 'w1', 'OK', 'res'], ['w2', 'lock', 'SET NX PX 30s'], ['lock', 'w2', 'nil', 'err']],
          metrics: { Holder: 'W1', 'Lease left': '30 s' }
        },
        {
          title: 'A stop-the-world pause',
          short: 'GC pause',
          tag: 'Failure',
          text: ['Worker 1 starts writing, then the JVM hits a <b>40-second full GC pause</b> (or the VM is live-migrated, or the process is swapped out). Worker 1 doesn’t run any code, so it can’t notice the lease expiring.', 'At 30 s the lease expires. Worker 2 acquires the lock, legitimately, and starts writing.'],
          status: { w1: 'slow' },
          sub: { w1: 'paused (GC 40 s)', lock: 'held by W2' },
          flows: [['w2', 'lock', 'SET NX PX 30s'], ['lock', 'w2', 'OK', 'res'], ['w2', 'store', 'write rows', 'write']],
          metrics: { Holder: 'W2', 'W1 thinks': { value: 'it still holds it', tone: 'bad' } }
        },
        {
          title: 'Two holders: corruption',
          short: 'Two holders',
          tag: 'Failure',
          text: ['Worker 1 wakes up, has no idea time passed, and continues writing. Now both workers write to the file. Checking “do I still hold the lock?” right before writing doesn’t help: the pause can happen <em>between</em> the check and the write.', 'Clock drift has the same effect: if Worker 1’s clock runs slow, it believes its lease is valid longer than the lock server does.'],
          status: { w1: 'hot', store: 'hot' },
          sub: { w1: 'resumes writing', store: 'CORRUPTED' },
          edges: [['w1', 'lock'], ['w2', 'lock'], ['w1', 'store', '', 'danger'], ['w2', 'store', '', 'danger']],
          flows: [[['w1', 'store', 'write (stale)', 'err'], ['w2', 'store', 'write', 'write']]],
          metrics: { Writers: { value: '2', tone: 'bad' }, 'Data': { value: 'corrupted', tone: 'bad' } }
        },
        {
          title: 'Fencing tokens',
          short: 'Fencing',
          tag: 'Design',
          text: ['Fix: the lock service returns a <b>monotonically increasing token</b> with each grant. Worker 1 got token 33; Worker 2 got 34. Every write to storage carries the token, and storage remembers the highest it has seen and <b>rejects lower ones</b>.', 'When Worker 1 wakes and writes with token 33, storage has already seen 34 and refuses. The resource itself enforces safety, so pauses and clock drift no longer matter.'],
          status: { store: 'ok' },
          sub: { w1: 'token 33', w2: 'token 34', store: 'max token = 34', lock: 'held by W2 (34)' },
          edges: [['w1', 'lock'], ['w2', 'lock'], ['w1', 'store', '', 'dashed'], ['w2', 'store', '', 'ok']],
          flows: [['w2', 'store', 'write, token 34', 'write'], ['w1', 'store', 'write, token 33', 'req'], ['store', 'w1', 'rejected: 33<34', 'err']],
          metrics: { 'Stale writes': { value: 'rejected', tone: 'ok' } },
          note: 'A lock alone cannot guarantee mutual exclusion in an asynchronous system. The protected resource must check a fencing token.'
        },
        {
          title: 'Why Redlock is controversial',
          short: 'Redlock',
          tag: 'Pitfall',
          text: ['A single Redis node is a SPOF, and its async replica may lose a lock on failover. <b>Redlock</b> acquires the lock on a majority of 5 independent Redis nodes. Martin Kleppmann’s critique: it relies on bounded clock drift and pauses, and produces no fencing token, so the GC scenario still breaks it.', 'Rule of thumb: Redis locks are fine for <b>efficiency</b> (avoid doing the same work twice; occasional duplication is harmless). For <b>correctness</b> use a consensus system plus fencing.'],
          sub: { lock: 'Redis (efficiency only)' },
          highlight: ['lock'],
          metrics: { 'For efficiency': { value: 'Redis OK', tone: 'ok' }, 'For correctness': { value: 'etcd/ZK + fencing', tone: 'accent' } }
        },
        {
          title: 'Leader election with etcd / ZooKeeper',
          short: 'Election',
          tag: 'Real world',
          text: ['Consensus-backed stores make good lock services. In <b>etcd</b>: create a lease with a 10 s TTL, kept alive by the client, and do a transaction “create <code>/election/leader</code> if it doesn’t exist” with that lease. The key’s <code>mod_revision</code> is a natural fencing token.', 'In <b>ZooKeeper</b>: each candidate creates an <em>ephemeral sequential</em> node <code>/election/n_0000034</code>. The lowest number is leader; each other node watches the one just before it. If the leader’s session dies, its node vanishes and the next in line takes over, with no thundering herd.'],
          sub: { lock: 'etcd (Raft)', w1: 'n_0000033', w2: 'n_0000034', store: 'checks revision' },
          flows: [[['w1', 'lock', 'create ephemeral'], ['w2', 'lock', 'create ephemeral']], ['lock', 'w1', 'you lead', 'res'], ['w2', 'lock', 'watch n_33', 'event']],
          metrics: { 'Lease TTL': '10 s', 'Keepalive': 'every 3 s' }
        },
        {
          title: 'Split brain',
          short: 'Split brain',
          tag: 'Failure',
          text: ['Classic failure: a database primary and standby lose contact. The standby promotes itself, the old primary keeps serving, and both accept writes. Reconciling later is often impossible.', 'Defences: require a <b>majority quorum</b> to be leader (a 2-node pair cannot, so add a witness/third node); <b>fence</b> the old leader (fencing tokens, revoking storage access, or STONITH: “shoot the other node in the head” via power control); and have leaders step down when they lose quorum contact.'],
          status: { w1: 'hot', w2: 'hot' },
          sub: { w1: 'thinks: leader', w2: 'thinks: leader', lock: 'unreachable by W1' },
          edges: [['w1', 'lock', 'partition', 'danger dashed none'], ['w2', 'lock'], ['w1', 'store', '', 'danger'], ['w2', 'store', '', 'ok']],
          flows: [[['w1', 'store', 'write (old term)', 'err'], ['w2', 'store', 'write', 'write']]],
          metrics: { Leaders: { value: '2', tone: 'bad' }, Fix: 'quorum + fencing' }
        },
        {
          title: 'Design checklist',
          short: 'Checklist',
          tag: 'Trade-off',
          text: ['<ul><li>Is the lock for <b>efficiency</b> or <b>correctness</b>? Choose Redis or etcd/ZooKeeper accordingly.</li><li>Lease TTL: short means fast failover but more false expirations; long means slow recovery. 10–30 s is typical.</li><li>Always pass a <b>fencing token</b> to the protected resource, or make the operation idempotent.</li><li>Never trust local clocks to decide you still hold a lease.</li><li>Prefer avoiding locks altogether: single-writer partitioning, conditional writes (compare-and-set) or idempotent operations.</li></ul>'],
          status: {},
          sub: { w1: null, w2: null, lock: null, store: null },
          edges: [['w1', 'lock'], ['w2', 'lock'], ['w1', 'store', '', 'dashed'], ['w2', 'store', '', 'dashed']],
          highlight: []
        }
      ],
      quiz: [
        { q: 'Why do distributed locks have a TTL (lease)?', options: ['To save memory', 'So a crashed holder doesn’t block everyone forever', 'Because Redis requires it', 'To improve throughput'], answer: 1, why: 'Without expiry, a dead holder would hold the lock forever. The TTL is also what makes paused holders dangerous.' },
        { q: 'Worker A holds token 41; after a pause, Worker B acquires token 42 and writes. A then writes with 41. What should storage do?', options: ['Accept both', 'Reject A’s write because 41 &lt; 42', 'Merge the writes', 'Release the lock'], answer: 1, why: 'Fencing: storage rejects any token lower than the highest seen.' },
        { q: 'Why doesn’t “check the lock just before writing” prevent two writers?', options: ['Checks are slow', 'A pause can occur between the check and the write', 'Locks can’t be checked', 'The check renews the lock'], answer: 1, why: 'Any process can be paused at any instruction, including right after a successful check.' },
        { q: 'How does ZooKeeper leader election avoid a thundering herd?', options: ['Random sleeps', 'Each candidate watches only the node just before its own sequential node', 'Only one candidate is allowed', 'It uses Redis'], answer: 1, why: 'When the leader’s ephemeral node disappears, only the next candidate is notified.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'distributed-transactions',
      title: 'Distributed transactions: 2PC, sagas and the outbox',
      summary: 'Why one atomic change across several services is hard, how two-phase commit does it (and blocks), and how sagas and the outbox pattern trade atomicity for availability.',
      minutes: 16,
      level: 'Advanced',
      objectives: ['Explain why local ACID transactions don’t span services', 'Walk through two-phase commit and its blocking failure', 'Design a saga with compensating actions', 'Compare orchestration and choreography', 'Use the transactional outbox to avoid dual writes'],
      tags: ['2pc', 'saga', 'outbox', 'microservices', 'transactions', 'compensation'],
      nodes: {
        client: { label: 'Client', icon: 'user', x: 90, y: 280 },
        coord: { label: 'Coordinator', icon: 'service', x: 390, y: 280, sub: 'checkout' },
        order: { label: 'Order service', icon: 'service', x: 760, y: 100, sub: 'orders DB' },
        pay: { label: 'Payment service', icon: 'payment', x: 760, y: 280, sub: 'payments DB' },
        inv: { label: 'Inventory service', icon: 'box', x: 760, y: 460, sub: 'stock DB' },
        broker: { label: 'Message broker', icon: 'queue', x: 390, y: 470, sub: 'Kafka' }
      },
      steps: [
        {
          title: 'One checkout, three databases',
          short: 'Problem',
          tag: 'Concept',
          text: ['Placing an order must: create the order, charge the card, and reserve stock. In a monolith with one Postgres, that is one <code>BEGIN … COMMIT</code>: all or nothing.', 'With microservices, each service owns its own database. There is no single transaction manager spanning them, and the network between them can fail at any moment.'],
          show: ['client', 'coord', 'order', 'pay', 'inv'],
          edges: [['client', 'coord'], ['coord', 'order'], ['coord', 'pay'], ['coord', 'inv']],
          flows: [['client', 'coord', 'POST /checkout'], [['coord', 'order', 'create'], ['coord', 'pay', 'charge'], ['coord', 'inv', 'reserve']]],
          metrics: { Databases: '3', 'Shared transaction': { value: 'none', tone: 'warn' } }
        },
        {
          title: 'Partial failure',
          short: 'Partial',
          tag: 'Failure',
          text: ['The order is created and the card is charged, then Inventory times out. Did it reserve the stock or not? We don’t know. The customer has paid for an order that may never ship.', 'This is the core difficulty: <b>partial failure</b> plus <b>uncertainty</b>. A timeout doesn’t tell you whether the remote side did the work.'],
          status: { inv: 'down' },
          sub: { order: 'order #881 created', pay: '$59 charged' },
          flows: [['coord', 'order', 'create', 'write'], ['order', 'coord', 'ok', 'res'], ['coord', 'pay', 'charge $59', 'write'], ['pay', 'coord', 'ok', 'res'], ['coord', 'inv', 'reserve', 'req'], ['inv', 'coord', 'timeout', 'err']],
          metrics: { State: { value: 'inconsistent', tone: 'bad' } }
        },
        {
          title: 'Two-phase commit: prepare',
          short: '2PC prepare',
          tag: 'Concept',
          text: ['<b>2PC</b> makes it atomic. Phase 1: the coordinator sends <code>PREPARE</code> to every participant. Each does the work in a local transaction, writes it durably, takes locks, and votes <b>YES</b> (“I promise I can commit, no matter what”) or <b>NO</b>.', 'A participant that voted YES has given up its right to abort on its own. It must wait for the coordinator’s decision.'],
          status: {},
          sub: { order: 'prepared, locked', pay: 'prepared, locked', inv: 'prepared, locked' },
          flows: [[['coord', 'order', 'PREPARE'], ['coord', 'pay', 'PREPARE'], ['coord', 'inv', 'PREPARE']], [['order', 'coord', 'YES', 'res'], ['pay', 'coord', 'YES', 'res'], ['inv', 'coord', 'YES', 'res']]],
          metrics: { Phase: '1 / 2', Votes: '3 × YES' }
        },
        {
          title: 'Two-phase commit: commit',
          short: '2PC commit',
          tag: 'Concept',
          text: ['Phase 2: if all voted YES, the coordinator writes <b>COMMIT</b> to its own log (the point of no return), then tells everyone to commit. If any voted NO or timed out, it sends <b>ABORT</b>.', 'Used by XA transactions, Postgres <code>PREPARE TRANSACTION</code>, and inside distributed databases (Spanner, CockroachDB) where participants are Raft groups.'],
          sub: { order: 'committed', pay: 'committed', inv: 'committed', coord: 'log: COMMIT' },
          flows: [[['coord', 'order', 'COMMIT', 'write'], ['coord', 'pay', 'COMMIT', 'write'], ['coord', 'inv', 'COMMIT', 'write']], [['order', 'coord', 'done', 'res'], ['pay', 'coord', 'done', 'res'], ['inv', 'coord', 'done', 'res']], ['coord', 'client', 'order placed', 'res']],
          metrics: { Phase: '2 / 2', 'Round trips': '2', Atomic: { value: 'yes', tone: 'ok' } }
        },
        {
          title: 'The blocking problem',
          short: 'Blocking',
          tag: 'Failure',
          text: ['Now the coordinator crashes right after collecting YES votes but before sending the decision. Every participant is <b>in doubt</b>: it can’t commit (maybe someone voted NO) and can’t abort (maybe the coordinator decided COMMIT). It holds its row locks until the coordinator recovers, which might be minutes or hours.', 'Meanwhile every other transaction touching those rows blocks too. That is why 2PC is called a <b>blocking protocol</b>, and why it is rarely used between independently deployed microservices.'],
          status: { coord: 'down', order: 'busy', pay: 'busy', inv: 'busy' },
          sub: { order: 'in doubt, locked', pay: 'in doubt, locked', inv: 'in doubt, locked', coord: 'crashed' },
          flows: [[['order', 'coord', 'decision?', 'err'], ['pay', 'coord', 'decision?', 'err'], ['inv', 'coord', 'decision?', 'err']]],
          metrics: { 'Locks held': { value: 'until recovery', tone: 'bad' }, Availability: { value: 'blocked', tone: 'bad' } },
          deep: 'Making the coordinator itself fault-tolerant (replicating its log with Paxos/Raft, as Spanner does) removes the single point of blocking. That works inside one database product; across teams and vendors it is rarely practical.'
        },
        {
          title: 'Sagas: a chain of local transactions',
          short: 'Saga',
          tag: 'Design',
          text: ['A <b>saga</b> gives up atomic isolation. It runs a sequence of <b>local</b> transactions, each committing immediately. Each step has a <b>compensating action</b> that semantically undoes it: refund for charge, release for reserve, cancel for create.', 'If step 3 fails, the saga runs compensations for steps 2 and 1 in reverse. There are no long-held locks, so services stay available, at the price of intermediate states being visible (an order briefly “pending”).'],
          status: {},
          sub: { coord: 'saga orchestrator', order: 'create / cancel', pay: 'charge / refund', inv: 'reserve / release' },
          flows: [['coord', 'order', '1. create', 'write'], ['coord', 'pay', '2. charge', 'write'], ['coord', 'inv', '3. reserve', 'write'], ['inv', 'coord', 'out of stock', 'err'], ['coord', 'pay', 'refund', 'event'], ['coord', 'order', 'cancel', 'event']],
          metrics: { Locks: { value: 'short, local', tone: 'ok' }, Isolation: { value: 'none (visible pending)', tone: 'warn' } }
        },
        {
          title: 'Orchestration vs choreography',
          short: 'Styles',
          tag: 'Trade-off',
          text: ['<b>Orchestration</b>: a central orchestrator (a workflow engine like Temporal, AWS Step Functions, Camunda) tells each service what to do and tracks state. Easy to see and change the flow; the orchestrator is extra infrastructure.', '<b>Choreography</b>: no central brain. Order publishes <code>OrderCreated</code>, Payment reacts and publishes <code>PaymentCharged</code>, Inventory reacts… Loosely coupled, but with 6+ steps the flow lives nowhere and debugging means tracing events across services.'],
          show: ['client', 'order', 'pay', 'inv', 'broker'],
          edges: [['client', 'order'], ['order', 'broker', '', 'dashed'], ['broker', 'pay', '', 'dashed'], ['pay', 'broker', '', 'dashed'], ['broker', 'inv', '', 'dashed']],
          sub: { order: 'publishes events', pay: 'reacts', inv: 'reacts' },
          flows: [['client', 'order', 'checkout'], ['order', 'broker', 'OrderCreated', 'event'], ['broker', 'pay', 'OrderCreated', 'event'], ['pay', 'broker', 'PaymentCharged', 'event'], ['broker', 'inv', 'PaymentCharged', 'event']],
          metrics: { Orchestration: 'explicit flow', Choreography: 'loose coupling' }
        },
        {
          title: 'The dual-write trap',
          short: 'Dual write',
          tag: 'Pitfall',
          text: ['Choreography needs each service to update its DB <b>and</b> publish an event. Doing those as two separate calls is a <b>dual write</b>: if the process crashes after the DB commit but before publishing, the event is lost forever and the saga stalls. Publish first and crash before committing, and you announce something that never happened.', 'You can’t wrap a Postgres commit and a Kafka publish in one local transaction.'],
          status: { order: 'hot' },
          sub: { order: 'DB ok, crashed' },
          flows: [['client', 'order', 'checkout'], ['order', 'broker', 'OrderCreated', 'err']],
          metrics: { 'Event lost': { value: 'yes', tone: 'bad' } }
        },
        {
          title: 'Transactional outbox',
          short: 'Outbox',
          tag: 'Design',
          text: ['Fix: in the <b>same local transaction</b> as the business change, insert the event into an <code>outbox</code> table. Both commit or neither does.', 'A separate relay reads the outbox and publishes to the broker, marking rows sent. Change data capture (Debezium tailing the Postgres WAL) is the popular way to do this without polling. The relay may publish twice after a crash, so consumers must be <b>idempotent</b> (next lesson but one).'],
          status: {},
          sub: { order: 'orders + outbox' },
          code: 'BEGIN;\n  INSERT INTO orders (id, status) VALUES (881, \'PENDING\');\n  INSERT INTO outbox (topic, payload) VALUES (\'OrderCreated\', \'{"id":881}\');\nCOMMIT;\n-- Debezium tails the WAL → publishes outbox rows to Kafka',
          flows: [['client', 'order', 'checkout'], ['order', 'broker', 'relay (CDC)', 'event'], ['broker', 'pay', 'OrderCreated', 'event']],
          metrics: { Atomic: { value: 'DB + event', tone: 'ok' }, Delivery: 'at-least-once' }
        },
        {
          title: 'Choosing an approach',
          short: 'Choose',
          tag: 'Trade-off',
          text: ['<table><tr><th></th><th>2PC</th><th>Saga</th></tr><tr><td>Atomicity</td><td>Yes</td><td>Eventually, via compensation</td></tr><tr><td>Isolation</td><td>Yes (locks)</td><td>No</td></tr><tr><td>Availability</td><td>Blocks on coordinator failure</td><td>High</td></tr><tr><td>Best for</td><td>Inside one DB/cluster</td><td>Across services</td></tr></table>', 'Often the best move is to redraw service boundaries so data that must change atomically lives in one service and one database.'],
          show: ['client', 'coord', 'order', 'pay', 'inv', 'broker'],
          edges: [['client', 'coord'], ['coord', 'order'], ['coord', 'pay'], ['coord', 'inv'], ['order', 'broker', 'outbox', 'dashed']],
          sub: { order: null, pay: null, inv: null, coord: null },
          highlight: [],
          note: 'Not every step can be compensated: you can’t un-send an email. Put irreversible steps last in a saga.'
        }
      ],
      quiz: [
        { q: 'In 2PC, what happens if the coordinator crashes after participants voted YES but before sending a decision?', options: ['Participants abort automatically', 'Participants commit automatically', 'Participants block, holding locks, until the decision is known', 'The client decides'], answer: 2, why: 'A YES vote is a promise; participants can’t safely decide alone, so they wait in doubt.' },
        { q: 'What is a compensating action in a saga?', options: ['A retry of the failed step', 'A new local transaction that semantically undoes an earlier step', 'A database rollback', 'A lock release'], answer: 1, why: 'Earlier steps already committed, so they must be reversed by new actions like refunds.' },
        { q: 'Which problem does the transactional outbox solve?', options: ['Slow queries', 'Losing or inventing events when a DB write and a publish are done separately', 'Leader election', 'Schema evolution'], answer: 1, why: 'Writing the event in the same DB transaction makes the change and the event atomic.' },
        { q: 'A key downside of choreography with many steps?', options: ['It needs 2PC', 'The overall flow is implicit and hard to follow or debug', 'It can’t use Kafka', 'It is always slower'], answer: 1, why: 'Logic is spread across event handlers in many services; nothing describes the whole flow.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'time-and-ordering',
      title: 'Time, clocks and ordering events',
      summary: 'Why wall-clock timestamps lie, and how Lamport clocks, vector clocks, hybrid logical clocks and TrueTime order events instead.',
      minutes: 15,
      level: 'Advanced',
      objectives: ['Explain clock drift, NTP and why timestamps can mis-order events', 'Apply Lamport clocks to get a happens-before-consistent order', 'Use vector clocks to detect concurrent writes', 'Describe hybrid logical clocks and Spanner’s commit wait'],
      tags: ['clocks', 'ntp', 'lamport', 'vector clocks', 'hlc', 'truetime', 'spanner'],
      nodes: {
        pa: { label: 'Node A', icon: 'server', x: 140, y: 150, sub: 'clock 12:00:00.000' },
        pb: { label: 'Node B', icon: 'server', x: 500, y: 150, sub: 'clock 12:00:00.000' },
        pc: { label: 'Node C', icon: 'server', x: 860, y: 150, sub: 'clock 12:00:00.000' },
        ntp: { label: 'NTP server', icon: 'clock', x: 500, y: 420, sub: 'stratum 2' },
        tt: { label: 'TrueTime', icon: 'globe', x: 860, y: 420, sub: 'GPS + atomic' }
      },
      steps: [
        {
          title: 'Every machine has its own clock',
          short: 'Clocks',
          tag: 'Concept',
          text: ['Each server keeps time with a quartz oscillator that drifts, typically by <b>10–200 parts per million</b>. 100 ppm is ~8.6 seconds a day. Temperature changes it further.', 'So three servers that started in perfect agreement disagree within minutes.'],
          show: ['pa', 'pb', 'pc'],
          edges: [],
          sub: { pa: '12:00:00.000', pb: '12:00:00.041', pc: '11:59:59.987' },
          metrics: { 'Drift': '~100 ppm', 'Per day': { value: '≈ 8.6 s', tone: 'warn' } }
        },
        {
          title: 'NTP helps, but only roughly',
          short: 'NTP',
          tag: 'Concept',
          text: ['<b>NTP</b> periodically asks a time server and corrects the local clock, estimating network delay from the round trip. In a good datacenter it keeps clocks within <b>~1–10 ms</b>; over the internet, tens of ms; with asymmetric routes or a bad server, much worse.', 'Corrections can also make the clock <b>jump backwards</b>. Use a monotonic clock (<code>CLOCK_MONOTONIC</code>, <code>System.nanoTime</code>) for measuring durations, never wall time.'],
          add: ['ntp'],
          edges: [['pa', 'ntp', '', 'dashed'], ['pb', 'ntp', '', 'dashed'], ['pc', 'ntp', '', 'dashed']],
          flows: [[['pa', 'ntp', 'time?'], ['pb', 'ntp', 'time?'], ['pc', 'ntp', 'time?']], [['ntp', 'pa', 't + rtt/2', 'res'], ['ntp', 'pb', 't + rtt/2', 'res'], ['ntp', 'pc', 't + rtt/2', 'res']]],
          sub: { pa: '±4 ms', pb: '±6 ms', pc: '±3 ms' },
          metrics: { 'Skew (DC)': '1–10 ms', 'Skew (internet)': { value: '10–100 ms', tone: 'warn' } }
        },
        {
          title: 'Timestamps can reverse cause and effect',
          short: 'LWW bug',
          tag: 'Failure',
          text: ['Client writes <code>x = 1</code> via Node A, whose clock is 20 ms fast: timestamp 100. Then, 5 ms later in real time, it writes <code>x = 2</code> via Node B: timestamp 85. Node C uses <b>last-writer-wins</b> by timestamp and keeps <code>x = 1</code>. The newer write is <b>silently dropped</b>.', 'Cassandra’s default conflict resolution works exactly like this, which is why clock sync matters so much there.'],
          remove: ['ntp'],
          edges: [['pa', 'pc', '', 'dashed'], ['pb', 'pc', '', 'dashed']],
          sub: { pa: 'fast by 20 ms', pb: 'accurate', pc: 'LWW: keeps x=1' },
          status: { pc: 'stale' },
          flows: [['pa', 'pc', 'x=1 @ t100', 'write'], ['pb', 'pc', 'x=2 @ t85', 'err']],
          metrics: { 'Real order': 'x=1, then x=2', 'Stored': { value: 'x = 1 (wrong)', tone: 'bad' } },
          note: 'Physical timestamps from different machines cannot reliably order events closer together than the clock skew.'
        },
        {
          title: 'Happens-before',
          short: 'Causality',
          tag: 'Concept',
          text: ['Lamport (1978): what we actually need is <b>causal order</b>. Event a <em>happens-before</em> b (a → b) if they are on the same node and a came first, or a is sending a message and b is receiving it, or by transitivity.', 'If neither a → b nor b → a, the events are <b>concurrent</b>: neither could have influenced the other, and no physical time is needed to say so.'],
          status: {},
          edges: [['pa', 'pb', 'message'], ['pb', 'pc', 'message']],
          sub: { pa: 'a: send', pb: 'b: recv, c: send', pc: 'd: recv' },
          flows: [['pa', 'pb', 'm1'], ['pb', 'pc', 'm2']],
          metrics: { 'a → d': { value: 'yes (transitive)', tone: 'ok' } }
        },
        {
          title: 'Lamport clocks',
          short: 'Lamport',
          tag: 'Concept',
          text: ['Each node keeps a counter. Increment it on every event; attach it to every message; on receive set <code>counter = max(local, received) + 1</code>.', 'Guarantee: if a → b then L(a) &lt; L(b). Break ties with node ID and you get a <b>total order</b> consistent with causality, good enough for things like ordering operations in a replicated log. Limitation: L(a) &lt; L(b) does <em>not</em> mean a → b; you can’t detect concurrency.'],
          code: 'on event:   L = L + 1\non send:    L = L + 1; msg.ts = L\non receive: L = max(L, msg.ts) + 1',
          sub: { pa: 'L = 1', pb: 'L = 2 → 3', pc: 'L = 4' },
          flows: [['pa', 'pb', 'm (ts=1)'], ['pb', 'pc', 'm (ts=3)']],
          metrics: { 'Detects concurrency': { value: 'no', tone: 'warn' } }
        },
        {
          title: 'Vector clocks: detecting concurrency',
          short: 'Vectors',
          tag: 'Concept',
          text: ['Each node keeps a vector with one counter per node. It increments its own entry on each event, sends the vector with messages, and on receive takes the element-wise max.', 'Compare two vectors: if every entry of V1 ≤ V2, then V1 → V2. If some entries are bigger in each, the events are <b>concurrent</b>, so it’s a genuine conflict. Dynamo and Riak used this to keep both sibling values and let the app merge them (e.g. union of two shopping carts).'],
          edges: [['pa', 'pc', '', 'dashed'], ['pb', 'pc', '', 'dashed']],
          sub: { pa: 'cart+book [1,0,0]', pb: 'cart+pen [0,1,0]', pc: 'concurrent: keep both' },
          status: { pc: 'busy' },
          flows: [[['pa', 'pc', '[1,0,0]', 'write'], ['pb', 'pc', '[0,1,0]', 'write']]],
          metrics: { Result: { value: 'conflict detected', tone: 'accent' }, 'Cost': 'O(nodes) per value' },
          deep: 'Vectors grow with the number of writers. Riak switched to <em>dotted version vectors</em> keyed by server, and many systems prune old entries, trading accuracy for size.'
        },
        {
          title: 'Hybrid logical clocks',
          short: 'HLC',
          tag: 'Deep dive',
          text: ['<b>HLC</b> combines physical time with a Lamport-style counter: timestamp = (max physical time seen, logical counter). It stays close to wall time (so humans and TTLs can use it) while still guaranteeing a → b ⇒ HLC(a) &lt; HLC(b), even when clocks skew.', '<b>CockroachDB</b> and <b>YugabyteDB</b> use HLC for MVCC timestamps, plus a configured maximum clock offset (CockroachDB: 500 ms); a node whose clock drifts beyond that shuts itself down.'],
          status: {},
          edges: [['pa', 'pb'], ['pb', 'pc']],
          sub: { pa: '(1000, 0)', pb: '(1000, 1)', pc: '(1002, 0)' },
          flows: [['pa', 'pb', 'hlc (1000,0)'], ['pb', 'pc', 'hlc (1000,1)']],
          metrics: { 'Close to wall time': { value: 'yes', tone: 'ok' }, 'Causal': { value: 'yes', tone: 'ok' } }
        },
        {
          title: 'TrueTime and commit wait',
          short: 'TrueTime',
          tag: 'Real world',
          text: ['Google <b>Spanner</b> takes another route: GPS receivers and atomic clocks in every datacenter, and an API that returns an <b>interval</b> <code>[earliest, latest]</code> guaranteed to contain true time. Uncertainty ε is usually <b>1–7 ms</b>.', 'On commit, Spanner picks timestamp s = <code>latest</code> and then <b>waits until <code>earliest</code> &gt; s</b> before making the write visible (about 2ε). After the wait, every later transaction anywhere gets a larger timestamp, giving external consistency (linearizability) globally. It pays a few ms of latency on every write for it.'],
          add: ['tt'],
          edges: [['pa', 'pb'], ['pb', 'pc'], ['pc', 'tt', 'TT.now()', 'dashed']],
          sub: { pc: 'commit wait ~7 ms' },
          status: { pc: 'busy' },
          flows: [['pc', 'tt', 'TT.now()'], ['tt', 'pc', '[t−ε, t+ε]', 'res']],
          code: 's = TT.now().latest\nwhile TT.now().earliest <= s: sleep\nrelease locks, ack commit',
          metrics: { 'ε': '1–7 ms', 'Commit wait': { value: '≈ 2ε', tone: 'warn' } }
        },
        {
          title: 'Choosing an ordering tool',
          short: 'Choose',
          tag: 'Trade-off',
          text: ['<ul><li><b>Wall clock</b>: fine for logs and human display; never for correctness across machines.</li><li><b>Lamport</b>: cheap total order consistent with causality.</li><li><b>Vector clocks</b>: detect concurrent writes for conflict resolution.</li><li><b>HLC</b>: causal plus near-wall-time; good MVCC timestamps without special hardware.</li><li><b>TrueTime</b>: global linearizability at the cost of commit wait and hardware.</li><li>Or avoid the problem: a single leader / sequencer (Raft log, Kafka partition) defines the order.</li></ul>'],
          status: {},
          sub: { pa: null, pb: null, pc: null },
          highlight: []
        }
      ],
      quiz: [
        { q: 'Why can last-writer-wins by timestamp drop a newer write?', options: ['Timestamps overflow', 'Clock skew can give a later write a smaller timestamp', 'NTP disables writes', 'LWW keeps the first write by design'], answer: 1, why: 'If the second writer’s clock is behind, its timestamp is smaller, so the older value “wins”.' },
        { q: 'Lamport timestamps L(a) = 5 and L(b) = 8. What can you conclude?', options: ['a happened before b', 'b did not happen before a', 'a and b are concurrent', 'Nothing at all'], answer: 1, why: 'If b → a then L(b) &lt; L(a), which is false, so b did not happen before a. a may be before b or concurrent.' },
        { q: 'Vector clocks [2,1,0] and [1,2,0]. The events are…', options: ['Ordered: first before second', 'Ordered: second before first', 'Concurrent', 'Identical'], answer: 2, why: 'Each has an entry larger than the other’s, so neither dominates.' },
        { q: 'What does Spanner’s commit wait achieve?', options: ['It batches writes', 'It guarantees any later transaction gets a larger timestamp, giving external consistency', 'It avoids Paxos', 'It removes clock drift'], answer: 1, why: 'Waiting out the uncertainty ensures the commit timestamp is in the past everywhere before it’s visible.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'idempotency-delivery',
      title: 'Delivery guarantees and idempotency',
      summary: 'At-most-once, at-least-once and the truth about “exactly-once”: idempotency keys, dedup tables and idempotent consumers.',
      minutes: 14,
      level: 'Intermediate',
      objectives: ['Define at-most-once, at-least-once and effectively-once', 'Explain why a lost ack forces a choice between losing and duplicating', 'Design an idempotency-key API for payments', 'Build an idempotent consumer with a dedup table'],
      tags: ['idempotency', 'exactly-once', 'at-least-once', 'retries', 'deduplication', 'payments'],
      nodes: {
        client: { label: 'Mobile app', icon: 'mobile', x: 90, y: 280 },
        api: { label: 'Payments API', icon: 'gateway', x: 370, y: 280 },
        keys: { label: 'Idempotency store', icon: 'db', x: 660, y: 110, sub: 'key → response' },
        psp: { label: 'Card network', icon: 'payment', x: 660, y: 450 },
        queue: { label: 'Queue', icon: 'queue', x: 370, y: 470 },
        consumer: { label: 'Consumer', icon: 'worker', x: 890, y: 280, sub: 'sends receipts' }
      },
      steps: [
        {
          title: 'The two generals in every request',
          short: 'Lost ack',
          tag: 'Concept',
          text: ['The app sends “charge $40”. The API charges the card and replies, but the reply is lost (the phone went into a tunnel). From the app’s side, a <b>lost request</b> and a <b>lost response</b> look identical: a timeout.', 'Now it must choose: retry and risk charging twice, or give up and risk not charging at all. No protocol can avoid this choice over an unreliable network.'],
          show: ['client', 'api', 'psp'],
          edges: [['client', 'api'], ['api', 'psp']],
          flows: [['client', 'api', 'charge $40', 'write'], ['api', 'psp', 'charge', 'write'], ['psp', 'api', 'approved', 'res'], ['api', 'client', '200 (lost)', 'err']],
          metrics: { 'Card charged': '$40', 'App knows': { value: 'nothing (timeout)', tone: 'warn' } }
        },
        {
          title: 'At-most-once',
          short: 'At-most',
          tag: 'Trade-off',
          text: ['<b>At-most-once</b>: send once, never retry. No duplicates, but messages can be lost. UDP metrics, fire-and-forget logging, or a consumer that commits its offset <em>before</em> processing.', 'Acceptable when losing an occasional item is harmless: a single sensor reading, an analytics ping.'],
          flows: [['client', 'api', 'charge $40', 'write'], ['api', 'client', 'lost', 'err']],
          metrics: { Duplicates: { value: 'never', tone: 'ok' }, Loss: { value: 'possible', tone: 'bad' } }
        },
        {
          title: 'At-least-once',
          short: 'At-least',
          tag: 'Failure',
          text: ['<b>At-least-once</b>: retry until acknowledged. Nothing is lost, but duplicates appear whenever the work succeeded and only the ack was lost. This is what SQS, Kafka (default consumer pattern), RabbitMQ and almost every HTTP client with retries give you.', 'Here the retry charges the card again. The customer pays $80.'],
          status: { psp: 'hot' },
          sub: { psp: 'charged twice!' },
          flows: [['client', 'api', 'charge $40', 'write'], ['api', 'psp', 'charge', 'write'], ['api', 'client', 'lost', 'err'], ['client', 'api', 'retry $40', 'write'], ['api', 'psp', 'charge again', 'err']],
          metrics: { Loss: { value: 'never', tone: 'ok' }, Duplicates: { value: '$80 charged', tone: 'bad' } }
        },
        {
          title: '“Exactly-once” is effectively-once',
          short: 'Exactly-once',
          tag: 'Concept',
          text: ['Truly delivering a message exactly once over an unreliable network is impossible. What systems call <b>exactly-once</b> is <b>at-least-once delivery + idempotent processing</b>: duplicates arrive, but they have no extra effect.', 'So the engineering question is always: <em>how do I make processing a duplicate harmless?</em>'],
          status: {},
          sub: { psp: null },
          code: 'effectively-once = at-least-once delivery\n                 + idempotent (or deduplicated) processing',
          note: 'When a vendor says “exactly-once”, ask: exactly-once <em>what</em>, within which boundary?'
        },
        {
          title: 'Idempotency keys',
          short: 'Keys',
          tag: 'Design',
          text: ['Stripe’s design: the client generates a unique <code>Idempotency-Key</code> (a UUID) per logical operation and sends it on every retry. The API stores <code>key → result</code>.', 'First request: key not seen, so process it, store the response, return it. Retry: key found, so return the <b>stored</b> response without charging again. Keys expire after ~24 h.'],
          show: ['client', 'api', 'psp', 'keys'],
          edges: [['client', 'api'], ['api', 'psp'], ['api', 'keys']],
          sub: { keys: 'k-7f3a → 200 ch_91' },
          code: 'POST /v1/charges\nIdempotency-Key: 7f3a9c1e-…\n{ "amount": 4000, "currency": "usd" }',
          flows: [['client', 'api', 'charge, key k-7f3a', 'write'], ['api', 'keys', 'k-7f3a seen?', 'read'], ['keys', 'api', 'no', 'data'], ['api', 'psp', 'charge', 'write'], ['api', 'keys', 'store result', 'write'], ['api', 'client', 'lost', 'err'], ['client', 'api', 'retry, k-7f3a', 'write'], ['api', 'keys', 'k-7f3a seen?', 'read'], ['keys', 'api', 'yes: ch_91', 'data'], ['api', 'client', '200 ch_91', 'res']],
          metrics: { 'Charges': { value: '1', tone: 'ok' }, 'Key TTL': '24 h' }
        },
        {
          title: 'Races and in-flight requests',
          short: 'Races',
          tag: 'Pitfall',
          text: ['Two retries with the same key may arrive at once on different API servers. Both check, both see “not found”, both charge. The check-then-act must be atomic.', 'Fix: <code>INSERT key, status=IN_PROGRESS</code> with a <b>unique constraint</b> first. The loser of the race gets a conflict and returns <code>409</code> (“request in progress, retry later”). Also reject a reused key whose request body differs from the original.'],
          code: 'INSERT INTO idem_keys (key, status, req_hash)\nVALUES ($1, \'IN_PROGRESS\', $2)\nON CONFLICT (key) DO NOTHING;   -- 0 rows → duplicate',
          flows: [[['client', 'api', 'k-7f3a (A)', 'write'], ['client', 'api', 'k-7f3a (B)', 'write']], ['api', 'keys', 'INSERT unique', 'write'], ['api', 'client', '409 in progress', 'err']],
          highlight: ['keys']
        },
        {
          title: 'Idempotent consumers',
          short: 'Consumers',
          tag: 'Design',
          text: ['Queues redeliver too. A consumer sending receipt emails gets <code>PaymentSucceeded #ch_91</code>, sends the email, and crashes before acking. The message is redelivered and the customer gets two receipts.', 'Fix: keep a <b>processed-messages table</b>. In one local transaction, insert the message ID (unique) and apply the side effect to the DB. Duplicate ID → skip. For external side effects (emails), pass the message ID downstream as the provider’s idempotency key.'],
          show: ['api', 'queue', 'consumer', 'keys'],
          edges: [['api', 'queue', 'publish'], ['queue', 'consumer', 'deliver'], ['consumer', 'keys', 'dedup', 'dashed']],
          sub: { keys: 'processed: ch_91' },
          flows: [['api', 'queue', 'PaymentSucceeded', 'event'], ['queue', 'consumer', 'msg ch_91', 'event'], ['consumer', 'keys', 'INSERT ch_91', 'write'], ['queue', 'consumer', 'redelivered', 'event'], ['consumer', 'keys', 'ch_91 exists', 'err']],
          metrics: { Deliveries: '2', 'Emails sent': { value: '1', tone: 'ok' } }
        },
        {
          title: 'Naturally idempotent operations',
          short: 'By design',
          tag: 'Design',
          text: ['Often you can design the operation itself to be idempotent, with no dedup table:', '<ul><li><code>SET balance = 60</code> instead of <code>balance = balance − 40</code></li><li><code>PUT /users/42</code> (replace) rather than <code>POST /users</code></li><li>Conditional writes: <code>UPDATE … WHERE version = 7</code></li><li>Upserts keyed by a natural ID: <code>INSERT … ON CONFLICT DO NOTHING</code></li></ul>', 'HTTP already says GET, PUT and DELETE should be idempotent; POST is not, which is exactly why it needs keys.'],
          highlight: ['consumer'],
          metrics: { 'GET / PUT / DELETE': { value: 'idempotent', tone: 'ok' }, POST: { value: 'needs a key', tone: 'warn' } }
        },
        {
          title: 'Retries done right',
          short: 'Retries',
          tag: 'Trade-off',
          text: ['Idempotency makes retries safe; it doesn’t make them free. Combine it with:', '<ul><li><b>Exponential backoff with jitter</b> (100 ms, 200 ms, 400 ms… ± random) so clients don’t retry in lockstep.</li><li><b>Retry budgets</b>: cap retries at ~10% of traffic so an outage isn’t amplified into a retry storm.</li><li>Retry only <b>retryable</b> errors: timeouts, 503, 429; not 400.</li><li>Dedup windows sized to the maximum retry period (keys kept 24 h if clients retry for hours).</li></ul>'],
          show: ['client', 'api', 'keys', 'psp', 'queue', 'consumer'],
          edges: [['client', 'api'], ['api', 'keys'], ['api', 'psp'], ['api', 'queue'], ['queue', 'consumer']],
          sub: { keys: null },
          highlight: [],
          note: 'Assume every message and request can be delivered twice. Design every handler so the second time is a no-op.'
        }
      ],
      quiz: [
        { q: 'A consumer commits its offset, then processes the message, then crashes mid-processing. What guarantee is that?', options: ['At-least-once', 'At-most-once', 'Exactly-once', 'Causal'], answer: 1, why: 'The message is marked done before processing, so a crash loses it, but it is never processed twice.' },
        { q: 'What does “exactly-once” mean in practice in most systems?', options: ['The network never duplicates packets', 'At-least-once delivery combined with idempotent or deduplicated processing', 'Messages are sent only once and never retried', 'Two-phase commit on every message'], answer: 1, why: 'Duplicates still happen; their effect is suppressed.' },
        { q: 'Two concurrent requests carry the same idempotency key. How do you prevent a double charge?', options: ['Check the key, then charge', 'Insert the key with a unique constraint before processing; the loser gets a conflict', 'Use a longer TTL', 'Retry faster'], answer: 1, why: 'Check-then-act races; an atomic unique insert lets only one request proceed.' },
        { q: 'Which operation is naturally idempotent?', options: ['balance = balance − 40', 'INSERT a new row with an auto-increment ID', 'SET status = ‘shipped’ WHERE order_id = 9', 'Append a line to a log'], answer: 2, why: 'Setting an absolute value has the same effect however many times it runs.' }
      ]
    }
  ]
});
