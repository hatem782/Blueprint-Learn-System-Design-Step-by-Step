SD.module({
  id: 'reliability',
  order: 10,
  title: 'Reliability & Operations',
  icon: 'eye',
  color: '#475569',
  summary: 'Running systems in production: seeing inside them with logs, metrics and traces, alerting on what users feel, shipping safely, surviving the loss of a region, and learning from incidents.',
  glossary: [
    { term: 'Observability', def: 'How well you can explain a system’s internal state from the telemetry it emits, including for questions you did not anticipate.' },
    { term: 'Structured logging', def: 'Emitting log events as key/value records (usually JSON) instead of free text, so they can be filtered and aggregated by field.' },
    { term: 'Counter / gauge / histogram', def: 'The three core metric types: a monotonically increasing count, a point-in-time value that goes up and down, and a distribution of observations in buckets.' },
    { term: 'Cardinality', def: 'The number of unique label combinations of a metric. Each combination is a separate time series that costs memory and money.' },
    { term: 'RED / USE', def: 'RED (Rate, Errors, Duration) for request-driven services; USE (Utilisation, Saturation, Errors) for resources such as CPU, disks and pools.' },
    { term: 'Span', def: 'One timed operation inside a trace (an HTTP call, a DB query), with a parent span id, attributes and status.' },
    { term: 'traceparent', def: 'The W3C Trace Context HTTP header carrying version, trace id, parent span id and flags between services.' },
    { term: 'Tail-based sampling', def: 'Deciding whether to keep a trace after it finishes, so slow or failed traces can always be kept.' },
    { term: 'Burn rate', def: 'How fast the error budget is being consumed relative to the SLO. A burn rate of 1 uses exactly the whole budget over the SLO window.' },
    { term: 'Runbook', def: 'A written procedure linked from an alert that tells the on-call engineer how to diagnose and mitigate a specific problem.' },
    { term: 'Canary release', def: 'Shipping a new version to a small slice of traffic first and comparing its metrics with the baseline before rolling out further.' },
    { term: 'Expand / contract', def: 'A schema-migration pattern: add the new structure, migrate readers and writers, backfill, then remove the old structure, so every step is backward compatible.' },
    { term: 'RPO / RTO', def: 'Recovery Point Objective (how much data you may lose, measured in time) and Recovery Time Objective (how long until service is restored).' },
    { term: 'Blast radius', def: 'The portion of users or systems affected when a single component or change fails.' },
    { term: 'Blameless postmortem', def: 'A written incident review focused on how the system and process allowed the failure, not on who to blame, with tracked action items.' }
  ],
  lessons: [
    /* ------------------------------------------------------------------ */
    {
      id: 'observability',
      title: 'Observability: logs, metrics and traces',
      summary: 'The three pillars of telemetry, how to make each one useful, and why a single extra label can cost you thousands of dollars.',
      minutes: 13,
      level: 'Intermediate',
      objectives: ['Explain what logs, metrics and traces are each good for', 'Write structured logs that can be queried', 'Choose between counters, gauges and histograms', 'Apply the RED and USE methods', 'Reason about metric cardinality and cost'],
      tags: ['observability', 'logging', 'metrics', 'prometheus', 'grafana', 'opentelemetry'],
      nodes: {
        user: { label: 'Users', icon: 'users', x: 90, y: 280 },
        svc: { label: 'Checkout svc', icon: 'service', x: 320, y: 280, sub: '40 pods' },
        db: { label: 'Postgres', icon: 'db', x: 320, y: 460 },
        coll: { label: 'OTel Collector', icon: 'filter', x: 570, y: 280 },
        logs: { label: 'Log store', icon: 'log', x: 830, y: 110, sub: 'Loki / Elasticsearch' },
        metrics: { label: 'Metrics TSDB', icon: 'chart', x: 830, y: 280, sub: 'Prometheus' },
        traces: { label: 'Trace store', icon: 'search', x: 830, y: 450, sub: 'Tempo / Jaeger' },
        dash: { label: 'Dashboards', icon: 'monitor', x: 570, y: 90, sub: 'Grafana' },
        oncall: { label: 'On-call', icon: 'user', x: 570, y: 470 }
      },
      steps: [
        {
          title: 'Flying blind',
          short: 'Blind',
          tag: 'Failure',
          text: ['Support tickets say checkout is “slow sometimes”. The service runs on 40 pods, talks to Postgres and three other services, and nobody can say <em>which</em> requests are slow, <em>since when</em>, or <em>why</em>.', 'Monitoring answers questions you predicted (“is CPU high?”). <b>Observability</b> is the ability to answer questions you did not predict, from the telemetry the system already emits.'],
          show: ['user', 'svc', 'db'],
          edges: [['user', 'svc', 'HTTPS'], ['svc', 'db', 'SQL']],
          status: { svc: 'slow' },
          metrics: { 'User reports': { value: '“slow”', tone: 'bad' }, 'Root cause': '?' },
          flows: [['user', 'svc', 'POST /checkout'], ['svc', 'db', 'query', 'read'], ['svc', 'user', '6 s later…', 'err']]
        },
        {
          title: 'Pillar 1: logs',
          short: 'Logs',
          tag: 'Concept',
          text: ['A <b>log</b> is a timestamped record of a discrete event: “payment declined for order 991”. Logs carry the richest detail and are the first thing engineers grep.', 'Their weakness is volume and cost. 40 pods × 500 req/s × 5 lines × 300 bytes is ~30 MB/s, or ~2.6 TB/day. Indexing all of that in Elasticsearch is expensive, so teams sample debug logs, keep 7–30 days hot, and archive the rest to S3.'],
          add: ['logs'],
          addEdges: [['svc', 'logs', 'log lines', 'dashed']],
          status: {},
          metrics: { 'Log volume': { value: '2.6 TB/day', tone: 'warn' }, 'Hot retention': '14 days' },
          flows: [['user', 'svc', 'POST /checkout'], ['svc', 'logs', 'ERROR declined', 'event']]
        },
        {
          title: 'Structured logs, not prose',
          short: 'Structured',
          tag: 'Design',
          text: ['<code>"User 42 failed to pay 19.99 because card expired"</code> can only be searched with fragile regexes. Emit the same event as fields instead, and you can ask “count errors by <code>reason</code> for <code>region=eu</code> in the last hour”.', 'Always include a <b>request id / trace id</b>, service name, version and environment. Never log secrets, full card numbers or passwords: logs are copied to many places and kept for a long time.'],
          highlight: ['svc', 'logs'],
          code: '{"ts":"2026-03-02T10:04:11Z","level":"error",\n "service":"checkout","version":"1.42.0",\n "trace_id":"4bf92f3577b34da6","user_id":42,\n "event":"payment_failed","reason":"card_expired",\n "amount_cents":1999,"duration_ms":812}',
          note: 'Log events, not sentences. Every field you add is a dimension you can later filter and group by.'
        },
        {
          title: 'Pillar 2: metrics',
          short: 'Metrics',
          tag: 'Concept',
          text: ['A <b>metric</b> is a number aggregated over time, stored as a time series. It is cheap (a few bytes per sample regardless of traffic), fast to query, and ideal for dashboards and alerts.', 'Three core types:<ul><li><b>Counter</b>: only goes up (requests_total, errors_total). You graph its <em>rate</em>.</li><li><b>Gauge</b>: a current value that moves both ways (queue depth, memory in use, open connections).</li><li><b>Histogram</b>: counts observations in buckets (latency ≤ 50 ms, ≤ 100 ms…) so percentiles can be computed across all pods.</li></ul>'],
          add: ['metrics'],
          addEdges: [['metrics', 'svc', 'scrape /metrics', 'dashed']],
          flows: [['metrics', 'svc', 'GET /metrics'], ['svc', 'metrics', '1,200 series', 'data']],
          code: 'http_requests_total{route="/checkout",code="500"} 1832\nqueue_depth 47\nhttp_duration_seconds_bucket{le="0.1"} 90211',
          metrics: { 'Scrape interval': '15 s', 'Cost per series': 'tiny' },
          deep: 'Averages of per-pod p99s are meaningless. Histograms with shared bucket boundaries can be summed across pods and then turned into a fleet-wide percentile with histogram_quantile(). Summaries (pre-computed quantiles) cannot be aggregated.'
        },
        {
          title: 'RED: what to measure for every service',
          short: 'RED',
          tag: 'Design',
          text: ['For every request-driven service, start with <b>RED</b>:<ul><li><b>Rate</b>: requests per second</li><li><b>Errors</b>: failed requests per second (or ratio)</li><li><b>Duration</b>: latency distribution (p50/p95/p99)</li></ul>', 'These three describe what callers experience. Here the dashboard shows errors flat but p99 jumping from 180 ms to 4 s at 10:02: users are not failing, they are waiting.'],
          add: ['dash'],
          addEdges: [['dash', 'metrics', 'PromQL']],
          status: { svc: 'slow' },
          highlight: ['dash', 'metrics'],
          metrics: { Rate: '18k req/s', Errors: { value: '0.2%', tone: 'ok' }, 'p99 duration': { value: '4.0 s', tone: 'bad' } },
          flows: [['dash', 'metrics', 'rate(errors[5m])'], ['metrics', 'dash', 'time series', 'data']]
        },
        {
          title: 'USE: what to measure for every resource',
          short: 'USE',
          tag: 'Design',
          text: ['For resources (CPU, disks, network, thread and connection pools) use Brendan Gregg’s <b>USE</b> method:<ul><li><b>Utilisation</b>: how busy (CPU 60%)</li><li><b>Saturation</b>: how much work is queued waiting (run-queue length, pool waiters)</li><li><b>Errors</b>: device or resource errors</li></ul>', 'RED told us checkout is slow. USE on Postgres finds the cause: CPU is only 45%, but the connection pool is saturated with 180 requests waiting for one of 50 connections.'],
          status: { svc: 'slow', db: 'hot' },
          sub: { db: 'pool 50/50, 180 waiting' },
          highlight: ['db'],
          metrics: { 'DB CPU': { value: '45%', tone: 'ok' }, 'Pool waiters': { value: '180', tone: 'bad' }, 'Errors': '0' },
          flows: [['svc', 'db', 'acquire conn'], ['db', 'svc', 'wait 3.8 s', 'err']],
          note: 'RED tells you <em>that</em> users hurt; USE on the resources underneath tells you <em>where</em>.'
        },
        {
          title: 'The cardinality trap',
          short: 'Cardinality',
          tag: 'Pitfall',
          text: ['Every unique combination of label values is a separate time series. <code>route</code> (20) × <code>code</code> (8) × <code>pod</code> (40) = 6,400 series: fine.', 'Now someone adds <code>user_id</code> as a label. With 2 million users that is <b>12.8 billion potential series</b>. Prometheus runs out of memory, and a hosted vendor billing ~$0.05 per series per month sends a terrifying invoice.', 'Rule: metric labels must have small, bounded value sets. High-cardinality detail (user id, order id, URL with ids) belongs in logs and traces.'],
          status: { metrics: 'hot', db: 'ok' },
          sub: { db: null, metrics: 'OOM: 9M series' },
          highlight: ['metrics'],
          metrics: { 'Before': { value: '6,400 series', tone: 'ok' }, 'With user_id': { value: 'billions', tone: 'bad' } },
          code: 'route(20) × code(8) × pod(40)          =      6,400\n… × user_id(2,000,000)                  = 12,800,000,000'
        },
        {
          title: 'Pillar 3: traces',
          short: 'Traces',
          tag: 'Concept',
          text: ['Metrics say p99 is 4 s; logs show individual errors. Neither shows the <b>path</b> of one slow request through five services. A <b>trace</b> does: it is a tree of timed <em>spans</em>, one per operation, linked by a shared trace id.', 'Clicking the slow trace shows 3.8 s of the 4 s spent in a span called <code>pool.acquire</code>. The next lesson goes deep on tracing.'],
          add: ['traces'],
          addEdges: [['svc', 'traces', 'spans', 'dashed']],
          status: {},
          sub: { metrics: null },
          flows: [['svc', 'traces', 'span tree', 'data']],
          metrics: { 'Trace duration': '4.0 s', 'pool.acquire': { value: '3.8 s', tone: 'bad' } }
        },
        {
          title: 'One pipeline: the OpenTelemetry Collector',
          short: 'Collector',
          tag: 'Design',
          text: ['Instead of every service shipping directly to three vendors, services emit OTLP to an <b>OpenTelemetry Collector</b> (as a sidecar, a node agent, or a gateway tier). It batches, retries, scrubs PII, samples and routes logs, metrics and traces to their backends.', 'Swapping Jaeger for a vendor, or adding a second destination, becomes a config change in the collector instead of a redeploy of 200 services.'],
          add: ['coll'],
          edges: [['user', 'svc', 'HTTPS'], ['svc', 'db', 'SQL'], ['svc', 'coll', 'OTLP', 'thick'], ['coll', 'logs'], ['coll', 'metrics'], ['coll', 'traces'], ['dash', 'metrics', 'PromQL']],
          highlight: ['coll'],
          flows: [['svc', 'coll', 'logs+metrics+spans', 'data'], [['coll', 'logs', 'logs', 'event'], ['coll', 'metrics', 'samples', 'data'], ['coll', 'traces', 'spans', 'data']]]
        },
        {
          title: 'Dashboards that answer questions',
          short: 'Dashboards',
          tag: 'Real world',
          text: ['Good dashboards are built for a question, not to show every metric. A typical service dashboard, top to bottom:<ul><li>SLO status and error budget remaining</li><li>RED panels per route, with deploy markers overlaid</li><li>USE panels for dependencies (DB pool, queue lag, CPU)</li><li>Links: from a latency spike to exemplar traces, from a trace to its logs</li></ul>', 'That linking (metrics → traces → logs, joined on trace id) is what turns three data stores into one investigation.'],
          add: ['oncall'],
          addEdges: [['oncall', 'dash', 'investigate']],
          highlight: ['dash', 'oncall'],
          flows: [['oncall', 'dash', 'open p99 panel'], ['dash', 'traces', 'exemplar trace', 'read'], ['dash', 'logs', 'trace_id=4bf9…', 'read'], ['dash', 'oncall', 'root cause', 'res']],
          metrics: { 'Time to diagnose': { value: '6 min', tone: 'ok' }, 'Before': '3 hours' },
          note: 'Metrics to detect, traces to locate, logs to explain.'
        }
      ],
      quiz: [
        { q: 'You want to alert when the queue depth of a worker pool exceeds 10,000. Which metric type fits?', options: ['Counter', 'Gauge', 'Histogram', 'Log line'], answer: 1, why: 'Queue depth goes up and down and you care about its current value: a gauge.' },
        { q: 'A developer adds <code>order_id</code> as a Prometheus label. What is the main risk?', options: ['Queries become less accurate', 'Unbounded cardinality: millions of series, memory blow-up and huge cost', 'Counters reset', 'Logs stop working'], answer: 1, why: 'Each unique label value creates a new series. Unbounded ids belong in logs or trace attributes.' },
        { q: 'Why use histograms rather than having each pod report its own p99?', options: ['Histograms are smaller', 'Per-pod percentiles cannot be correctly combined; histogram buckets can be summed and then turned into a fleet percentile', 'Prometheus cannot store gauges', 'Histograms avoid the need for traces'], answer: 1, why: 'Percentiles are not additive; bucket counts are.' },
        { q: 'RED shows high latency but low errors. USE shows DB CPU at 40% and a long queue of connection-pool waiters. What is the likely bottleneck?', options: ['Database CPU', 'Connection pool saturation', 'Network bandwidth', 'The load balancer'], answer: 1, why: 'Saturation (waiting) is high while utilisation is moderate: requests are queuing for connections, not for CPU.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'distributed-tracing',
      title: 'Distributed tracing',
      summary: 'Follow one request across many services with traces and spans, propagate context with traceparent, find the slow hop, and sample without losing the traces that matter.',
      minutes: 13,
      level: 'Intermediate',
      objectives: ['Define trace, span and context propagation', 'Read a trace waterfall to find the critical path', 'Explain the W3C traceparent header', 'Compare head-based and tail-based sampling', 'Correlate logs with traces via trace ids'],
      tags: ['tracing', 'opentelemetry', 'jaeger', 'sampling', 'w3c trace context'],
      nodes: {
        user: { label: 'Mobile app', icon: 'mobile', x: 90, y: 280 },
        gw: { label: 'API gateway', icon: 'gateway', x: 300, y: 280 },
        order: { label: 'Order svc', icon: 'service', x: 530, y: 280 },
        inv: { label: 'Inventory svc', icon: 'service', x: 810, y: 130 },
        pay: { label: 'Payment svc', icon: 'service', x: 810, y: 280 },
        fraud: { label: 'Fraud check', icon: 'shield', x: 810, y: 430, sub: 'external API' },
        coll: { label: 'OTel Collector', icon: 'filter', x: 530, y: 460 },
        store: { label: 'Trace store', icon: 'search', x: 280, y: 460, sub: 'Jaeger / Tempo' },
        logs: { label: 'Log store', icon: 'log', x: 300, y: 100, sub: 'Loki' }
      },
      steps: [
        {
          title: 'A request that touches five services',
          short: 'The problem',
          tag: 'Concept',
          text: ['“Place order” on the mobile app goes through the gateway to the order service, which calls inventory and payment; payment calls an external fraud API. p99 is 2.4 s against a 800 ms target.', 'Each service has its own dashboard and every one of them looks “mostly fine”. The slowness lives <em>between</em> them, and no single service’s metrics can show it.'],
          show: ['user', 'gw', 'order', 'inv', 'pay', 'fraud'],
          edges: [['user', 'gw'], ['gw', 'order'], ['order', 'inv'], ['order', 'pay'], ['pay', 'fraud']],
          metrics: { 'p99': { value: '2.4 s', tone: 'bad' }, Target: '800 ms', 'Services': '5' },
          flows: [['user', 'gw', 'POST /orders'], ['gw', 'order', ''], [['order', 'inv', 'reserve'], ['order', 'pay', 'charge']], ['pay', 'fraud', 'score'], ['fraud', 'pay', '', 'res'], ['order', 'gw', '', 'res'], ['gw', 'user', '201 (2.4 s)', 'res']]
        },
        {
          title: 'Traces and spans',
          short: 'Spans',
          tag: 'Concept',
          text: ['A <b>trace</b> is the whole journey of one request. It is made of <b>spans</b>: each span is one timed operation with a name, start, duration, status, attributes, its own <code>span_id</code>, and the <code>parent_span_id</code> of whoever called it.', 'Because every span shares the same <code>trace_id</code> and points to its parent, the backend can rebuild the call tree and draw it as a <b>waterfall</b>.'],
          code: 'trace 4bf92f35…                       0 ms ──────────── 2400 ms\n└ gateway  POST /orders               ████████████████████████\n  └ order  create_order                ███████████████████████\n    ├ inventory reserve                 ██\n    └ payment  charge                     ████████████████████\n      └ fraud  POST /score                 ██████████████████',
          highlight: ['gw', 'order', 'pay', 'fraud']
        },
        {
          title: 'Context propagation: traceparent',
          short: 'traceparent',
          tag: 'Concept',
          text: ['For spans in different processes to join one trace, each outgoing call must carry the <b>trace context</b>. The W3C standard header is <code>traceparent</code>:', '<code>00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01</code><ul><li><code>00</code>: version</li><li>32 hex chars: the trace id (shared by the whole request)</li><li>16 hex chars: the parent span id (the caller’s span)</li><li><code>01</code>: flags; bit 0 = “sampled”</li></ul>', 'Each service reads the header, creates a child span, and sends a new traceparent with <em>its</em> span id downstream. <code>tracestate</code> carries vendor extras; <code>baggage</code> carries app key/values such as tenant id.'],
          flows: [['user', 'gw', 'no header'], ['gw', 'order', 'tp: …-gw01-01'], ['order', 'pay', 'tp: …-ord7-01'], ['pay', 'fraud', 'tp: …-pay3-01']],
          note: 'The trace id never changes along the path; the parent span id changes at every hop.'
        },
        {
          title: 'Broken context: orphan spans',
          short: 'Orphans',
          tag: 'Pitfall',
          text: ['The inventory service hands work to a thread pool and a Kafka consumer, and the context is not carried across. Its spans start a <b>new trace</b>, so the waterfall shows a gap and inventory appears to have no callers.', 'Typical culprits: custom HTTP clients that drop headers, async executors, message queues (put traceparent in message headers), and proxies that strip unknown headers. OpenTelemetry auto-instrumentation handles most libraries; the remaining gaps need explicit <code>context.with(...)</code> or header injection.'],
          status: { inv: 'stale' },
          sub: { inv: 'new trace id!' },
          highlight: ['order', 'inv'],
          flows: [['order', 'inv', 'headers dropped', 'err']]
        },
        {
          title: 'Finding the slow hop',
          short: 'Slow hop',
          tag: 'Example',
          text: ['Back to a healthy trace. Read the waterfall for the <b>critical path</b>: the chain of spans the response actually waited on. Inventory (90 ms) runs in parallel and is not on it.', 'Payment’s span is 2.1 s, but its own work is only 60 ms. Nearly all of it is the child span <code>fraud POST /score</code>: 2.0 s, with a <code>retry=2</code> attribute. The fraud API times out at 1 s and payment retries twice.', 'Fix: lower the timeout, hedge or cache the score, and alert on fraud latency. Without the trace, teams would have tuned the order service for days.'],
          status: { fraud: 'slow' },
          sub: { inv: null, fraud: '2.0 s, retry=2' },
          highlight: ['pay', 'fraud'],
          metrics: { 'order self time': '40 ms', 'payment self time': '60 ms', 'fraud span': { value: '2,000 ms', tone: 'bad' } },
          flows: [['pay', 'fraud', 'try 1'], ['fraud', 'pay', 'timeout 1 s', 'err'], ['pay', 'fraud', 'try 2'], ['fraud', 'pay', '200 (1 s)', 'res']]
        },
        {
          title: 'Instrumenting with OpenTelemetry',
          short: 'OTel',
          tag: 'Real world',
          text: ['<b>OpenTelemetry</b> (OTel) is the vendor-neutral standard: APIs and SDKs for every major language, auto-instrumentation for HTTP, gRPC, SQL and Kafka clients, and the OTLP wire protocol.', 'Services export spans to a <b>Collector</b>, which batches and forwards them to Jaeger, Tempo, Honeycomb, Datadog and so on. Add manual spans around business logic (“price_cart”) and set useful attributes such as <code>order.items=7</code>.'],
          add: ['coll', 'store'],
          addEdges: [['order', 'coll', 'OTLP', 'dashed'], ['pay', 'coll', 'OTLP', 'dashed'], ['coll', 'store']],
          status: {},
          sub: { fraud: null },
          highlight: ['coll', 'store'],
          code: 'with tracer.start_as_current_span("price_cart") as span:\n    span.set_attribute("order.items", len(cart))\n    total = pricing.compute(cart)',
          flows: [[['order', 'coll', 'spans', 'data'], ['pay', 'coll', 'spans', 'data']], ['coll', 'store', 'batch', 'write']]
        },
        {
          title: 'Tracing everything is expensive',
          short: 'Cost',
          tag: 'Math',
          text: ['At 20,000 requests/s with ~15 spans each at ~1 KB, that is <b>300 MB/s</b> of span data, ~26 TB/day. Most of it describes boring, fast, successful requests.', 'So we <b>sample</b>: keep a fraction of traces. The question is <em>when</em> to decide.'],
          status: { coll: 'hot' },
          metrics: { 'Spans/s': '300,000', 'Raw volume': { value: '26 TB/day', tone: 'bad' } },
          code: '20,000 req/s × 15 spans × 1 KB = 300 MB/s ≈ 26 TB/day'
        },
        {
          title: 'Head-based sampling',
          short: 'Head',
          tag: 'Trade-off',
          text: ['<b>Head sampling</b> decides at the first service: roll a die, keep 1%, and set the sampled flag in traceparent so every downstream service obeys. It is simple and cheap, because unsampled requests create no spans at all.', 'The problem: the decision is made <em>before</em> anyone knows whether the request will be slow or fail. With 1% sampling and a 0.1% error rate, you keep one error trace in 100,000 requests. The interesting traces are mostly thrown away.'],
          status: {},
          sub: { gw: 'sample 1%' },
          highlight: ['gw'],
          metrics: { 'Kept': '1%', 'Errors kept': { value: '1 in 100', tone: 'bad' } },
          flows: [['gw', 'order', 'flags=00 (drop)'], ['order', 'pay', 'flags=00']]
        },
        {
          title: 'Tail-based sampling',
          short: 'Tail',
          tag: 'Design',
          text: ['<b>Tail sampling</b> decides after the trace completes. All services send every span to a collector tier that buffers each trace for ~10–30 s, then applies policies: keep 100% of errors, 100% of traces slower than 1 s, and 1% of the rest.', 'Cost: every span must be shipped to and held by the collectors, and all spans of one trace must reach the <em>same</em> collector (a load-balancing exporter routes by trace id). Many teams combine both: head-sample at 10–20% to cut volume, then tail-sample within it.'],
          sub: { gw: null, coll: 'tail policies' },
          highlight: ['coll'],
          code: 'policies:\n  - status_code: ERROR        -> keep\n  - latency > 1000ms          -> keep\n  - probabilistic 1%          -> keep\n  - else                      -> drop',
          metrics: { 'Errors kept': { value: '100%', tone: 'ok' }, 'Slow kept': { value: '100%', tone: 'ok' }, 'Stored volume': '~2%' },
          flows: [[['order', 'coll', 'all spans', 'data'], ['pay', 'coll', 'all spans', 'data']], ['coll', 'store', 'slow trace kept', 'write']]
        },
        {
          title: 'Correlating logs with traces',
          short: 'Logs + traces',
          tag: 'Design',
          text: ['Configure the logging library to stamp every log line with the current <code>trace_id</code> and <code>span_id</code> (OTel log bridges do this automatically).', 'Now an engineer looking at the slow fraud span can jump straight to the 12 log lines written <em>during that span</em> across all services, and from a log error jump back to the full trace. Metrics can carry <b>exemplars</b>: a trace id attached to a histogram bucket, linking a latency spike to a real example request.'],
          add: ['logs'],
          addEdges: [['gw', 'logs', '', 'dashed'], ['pay', 'logs', '', 'dashed']],
          highlight: ['logs', 'store'],
          sub: { coll: null },
          code: '{"level":"warn","msg":"fraud timeout, retrying",\n "trace_id":"4bf92f3577b34da6a3ce929d0e0e4736",\n "span_id":"00f067aa0ba902b7","attempt":1}',
          flows: [['pay', 'logs', 'trace_id=4bf9…', 'event'], ['store', 'logs', 'find by trace_id', 'read']],
          note: 'One id, three pillars: the trace id is the join key that makes metrics, traces and logs a single story.'
        }
      ],
      quiz: [
        { q: 'In a W3C <code>traceparent</code> header, which part changes at every hop?', options: ['The version', 'The trace id', 'The parent span id', 'Nothing changes'], answer: 2, why: 'The trace id is constant for the request; each service sends its own span id as the parent for the next hop.' },
        { q: 'You need to keep every trace that ends in an error. Which sampling approach can guarantee that?', options: ['Head-based probabilistic sampling', 'Tail-based sampling', 'Sampling at the browser', 'Reducing span count'], answer: 1, why: 'Only a decision made after the trace completes knows whether it errored.' },
        { q: 'A trace shows a 2 s payment span whose child fraud-check span takes 1.95 s. Where should you look first?', options: ['Payment service CPU', 'The fraud-check dependency and the timeout/retry policy around it', 'The API gateway', 'The database indexes of the order service'], answer: 1, why: 'Payment’s self time is tiny; the time is spent waiting on its child call.' },
        { q: 'Spans from a Kafka consumer show up as separate traces. Most likely cause?', options: ['Clock skew', 'Trace context was not propagated in the message headers', 'The sampling rate is too high', 'Jaeger is down'], answer: 1, why: 'Async hops need the context injected into message headers and extracted by the consumer.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'alerting-slos',
      title: 'Alerting on SLOs, not on noise',
      summary: 'Page humans only when users are hurting: symptom-based alerts, multi-window burn-rate alerts, runbooks and a sustainable on-call.',
      minutes: 14,
      level: 'Advanced',
      objectives: ['Distinguish symptom-based from cause-based alerts', 'Compute an error-budget burn rate', 'Design multi-window, multi-burn-rate alerts', 'Decide what pages versus what becomes a ticket', 'Write alerts that link to useful runbooks'],
      tags: ['alerting', 'slo', 'burn rate', 'on-call', 'pagerduty', 'runbook', 'sre'],
      nodes: {
        users: { label: 'Users', icon: 'users', x: 90, y: 280 },
        svc: { label: 'Checkout svc', icon: 'service', x: 300, y: 280 },
        db: { label: 'Database', icon: 'db', x: 300, y: 450 },
        prom: { label: 'Prometheus', icon: 'chart', x: 530, y: 280, sub: 'alert rules' },
        am: { label: 'Alertmanager', icon: 'filter', x: 770, y: 280, sub: 'dedupe + route' },
        pager: { label: 'PagerDuty', icon: 'bell', x: 770, y: 110 },
        ticket: { label: 'Ticket queue', icon: 'file', x: 530, y: 110, sub: 'Jira' },
        oncall: { label: 'On-call engineer', icon: 'user', x: 770, y: 450 },
        runbook: { label: 'Runbook', icon: 'file', x: 530, y: 450 }
      },
      steps: [
        {
          title: 'The 3 a.m. alert storm',
          short: 'Storm',
          tag: 'Failure',
          text: ['A team alerts on everything they can measure: CPU &gt; 80%, memory &gt; 75%, disk &gt; 70%, one pod restarted, replication lag &gt; 1 s, GC pause &gt; 200 ms. Last week the on-call engineer was paged 61 times.', 'Most pages required no action: CPU spiked during a batch job, a pod restarted and recovered. Users never noticed. This is the classic <b>cause-based</b> alerting trap.'],
          show: ['svc', 'db', 'prom', 'am', 'pager', 'oncall'],
          edges: [['prom', 'svc', 'scrape', 'dashed'], ['prom', 'db', 'scrape', 'dashed'], ['prom', 'am'], ['am', 'pager'], ['pager', 'oncall', 'page', 'danger']],
          status: { db: 'hot', oncall: 'busy' },
          sub: { db: 'CPU 85% (batch job)' },
          metrics: { 'Pages/week': { value: '61', tone: 'bad' }, 'Actionable': { value: '4', tone: 'bad' } },
          flows: [[['prom', 'am', 'HighCPU'], ['prom', 'am', 'DiskWarn'], ['prom', 'am', 'PodRestart']], ['am', 'pager', '3 alerts', 'err'], ['pager', 'oncall', 'WAKE UP', 'err']]
        },
        {
          title: 'Alert fatigue is a reliability bug',
          short: 'Fatigue',
          tag: 'Pitfall',
          text: ['When 90% of pages are noise, people learn to acknowledge and go back to sleep. Then the one page that matters is ignored, or handled slowly by an exhausted engineer.', 'Google’s SRE guidance targets <b>at most ~2 incidents per 12-hour shift</b>. More than that and there is no time for proper follow-up, and on-call becomes a burnout and retention problem.'],
          highlight: ['oncall'],
          metrics: { 'Ack-and-ignore': { value: 'habit', tone: 'bad' }, 'Healthy target': '≤ 2 per shift' },
          note: 'Every page should be urgent, actionable, and about something users feel. If not, it should be a ticket, a dashboard, or deleted.'
        },
        {
          title: 'Symptoms, not causes',
          short: 'Symptoms',
          tag: 'Concept',
          text: ['<b>Symptom-based</b> alerts fire on what users experience: the checkout error rate, checkout latency, “orders processed per minute dropped to zero”. They catch every cause, including ones you never imagined.', '<b>Cause-based</b> signals (high CPU, a full disk, replica lag) are still useful, but as dashboard panels and investigation aids, or as tickets when they predict a future problem (disk full in 4 days).'],
          add: ['users'],
          addEdges: [['users', 'svc', 'HTTPS']],
          status: {},
          sub: { db: null },
          highlight: ['users', 'svc'],
          code: '# symptom (page)\nsum(rate(http_requests_total{route="/checkout",code=~"5.."}[5m]))\n / sum(rate(http_requests_total{route="/checkout"}[5m]))\n\n# cause (dashboard / ticket)\nnode_cpu_utilisation > 0.8',
          flows: [['users', 'svc', 'POST /checkout'], ['svc', 'users', '200', 'res']]
        },
        {
          title: 'Start from the SLO',
          short: 'SLO',
          tag: 'Concept',
          text: ['Define the SLI as a ratio of good events to total events: “checkout requests that return non-5xx within 800 ms”. Set an SLO: <b>99.9% over 30 days</b>.', 'That gives an <b>error budget</b> of 0.1%: with 100M checkouts a month, 100,000 may be bad. Alerts should answer one question: <em>are we spending that budget fast enough to be in danger?</em>'],
          highlight: ['prom'],
          metrics: { SLO: '99.9% / 30d', 'Budget': '100,000 bad req', 'Spent': '18%' },
          code: 'SLI = good / total\nbudget = (1 − 0.999) × 100M = 100,000 bad requests / 30 days'
        },
        {
          title: 'Why a plain threshold fails',
          short: 'Thresholds',
          tag: 'Pitfall',
          text: ['“Page if error rate &gt; 0.1% for 5 minutes” sounds natural, but:<ul><li>A 5-minute blip at 0.2% costs 0.02% of the monthly budget. Paging for it is noise.</li><li>A steady 0.09% for weeks never fires, yet burns 90% of the budget.</li><li>A full outage (100% errors) only pages after 5 minutes, when 5 minutes of a 43-minute budget are already gone.</li></ul>', 'We need alerts that scale with <em>how fast</em> the budget is burning.'],
          status: { svc: 'slow' },
          metrics: { '5-min blip': { value: 'pages (noise)', tone: 'warn' }, 'Slow leak': { value: 'never pages', tone: 'bad' } },
          flows: [['prom', 'am', 'ErrorRate>0.1%'], ['am', 'pager', 'page', 'err']]
        },
        {
          title: 'Burn rate',
          short: 'Burn rate',
          tag: 'Math',
          text: ['<b>Burn rate</b> = observed error rate ÷ error rate allowed by the SLO. With a 0.1% budget:<ul><li>Burn rate 1 (0.1% errors): exactly exhausts the budget in 30 days.</li><li>Burn rate 14.4 (1.44% errors): burns 2% of the monthly budget in 1 hour and exhausts it in ~2 days.</li><li>Burn rate 1000 (100% errors): the whole budget in ~43 minutes.</li></ul>', 'Alerting on burn rate makes urgency proportional to damage: the faster the burn, the sooner the page.'],
          status: { svc: 'hot' },
          code: 'burn_rate  = error_ratio / (1 − SLO)\n          = 0.0144 / 0.001 = 14.4\nbudget used in 1 h = 14.4 × 1h / 720h = 2%',
          metrics: { 'Error ratio': '1.44%', 'Burn rate': { value: '14.4×', tone: 'bad' }, 'Budget gone in': '~2 days' }
        },
        {
          title: 'Multi-window, multi-burn-rate alerts',
          short: 'Multi-window',
          tag: 'Design',
          text: ['The pattern from the Google SRE workbook combines a <b>long window</b> (is this significant?) with a <b>short window</b> (is it still happening?), so alerts fire fast and also <em>stop</em> fast after recovery:', '<table><tr><th>Severity</th><th>Burn</th><th>Long / short window</th><th>Budget used</th></tr><tr><td>Page</td><td>14.4×</td><td>1 h / 5 min</td><td>2%</td></tr><tr><td>Page</td><td>6×</td><td>6 h / 30 min</td><td>5%</td></tr><tr><td>Ticket</td><td>1×</td><td>3 d / 6 h</td><td>10%</td></tr></table>', 'A total outage pages in ~2 minutes; a slow leak becomes a ticket; a short blip does nothing.'],
          add: ['ticket'],
          addEdges: [['am', 'ticket', 'slow burn', 'dashed']],
          status: { svc: 'hot' },
          code: 'page if  burn(1h)  > 14.4 and burn(5m)  > 14.4\npage if  burn(6h)  > 6    and burn(30m) > 6\nticket if burn(3d) > 1    and burn(6h)  > 1',
          flows: [['prom', 'am', 'burn 14.4× (1h,5m)'], ['am', 'pager', 'SEV2 page', 'err'], ['pager', 'oncall', 'page', 'err']]
        },
        {
          title: 'Route: page, ticket, or nothing',
          short: 'Routing',
          tag: 'Design',
          text: ['Alertmanager (or PagerDuty, Opsgenie) <b>deduplicates</b> identical alerts from 40 pods into one, <b>groups</b> related alerts (“checkout and payment both failing”) into one notification, <b>inhibits</b> downstream alerts when an upstream one fires, and routes by severity.', 'Only fast-burn symptom alerts page a human. Slow burns and predictive cause signals (disk full in 4 days, certificate expiring in 14 days) open tickets for working hours.'],
          status: {},
          highlight: ['am', 'pager', 'ticket'],
          flows: [[['prom', 'am', 'x40 pods'], ['prom', 'am', 'CertExpiry14d']], [['am', 'pager', '1 grouped page', 'event'], ['am', 'ticket', 'ticket', 'write']]],
          metrics: { 'Raw alerts': '41', 'Pages sent': { value: '1', tone: 'ok' }, 'Tickets': '1' }
        },
        {
          title: 'Every page links to a runbook',
          short: 'Runbooks',
          tag: 'Real world',
          text: ['The page arrives with context: the SLO, current burn rate, a dashboard link, recent deploys, and a <b>runbook</b> link. The runbook says what this alert means, how to check impact, the usual causes, and safe mitigations (“roll back the last deploy”, “fail over to the replica”, “shed the batch traffic”).', 'Runbooks let a sleepy engineer who has never touched this service mitigate first and debug later. Good ones are short, tested in game days, and updated after every incident.'],
          add: ['runbook'],
          addEdges: [['oncall', 'runbook', 'follows']],
          highlight: ['oncall', 'runbook'],
          code: 'ALERT CheckoutErrorBudgetFastBurn  (SEV2)\n  burn 14.4× over 1h, 5m  | budget left 71%\n  dashboard: grafana/d/checkout  | last deploy: 12 min ago\n  runbook:   wiki/runbooks/checkout-fast-burn',
          flows: [['pager', 'oncall', 'page + context', 'event'], ['oncall', 'runbook', 'open'], ['runbook', 'oncall', '1. roll back', 'res'], ['oncall', 'svc', 'rollback', 'write']]
        },
        {
          title: 'A sustainable on-call',
          short: 'On-call',
          tag: 'Trade-off',
          text: ['Healthy rotations have 6–8 engineers (one week on every 1–2 months), a primary and secondary, follow-the-sun handoffs for global teams, and compensation or time off for night pages.', 'Track pages per shift and the percentage that were actionable. Review every page weekly: delete, tune or automate anything that did not need a human. The goal is not zero pages; it is that every page is worth waking up for.'],
          status: { oncall: 'ok' },
          highlight: [],
          metrics: { 'Pages/week': { value: '3', tone: 'ok' }, 'Actionable': { value: '100%', tone: 'ok' }, 'Rotation': '7 engineers' },
          note: 'Page on symptoms that burn the error budget fast; ticket the slow burns; dashboard everything else.'
        }
      ],
      quiz: [
        { q: 'Which is the best candidate for a paging alert?', options: ['CPU above 80% on one node', 'Checkout error budget burning at 14× over the last hour and last 5 minutes', 'A pod restarted once', 'Disk 70% full'], answer: 1, why: 'It is a user-facing symptom, significant (long window) and still happening (short window).' },
        { q: 'SLO is 99.9%. The current error ratio is 0.6%. What is the burn rate?', options: ['0.6', '6', '60', '0.06'], answer: 1, why: '0.006 / 0.001 = 6.' },
        { q: 'Why add a short window (e.g. 5 min) to a 1-hour burn-rate alert?', options: ['To make it cheaper to compute', 'So the alert stops soon after the problem is fixed instead of firing for up to an hour', 'To catch slow leaks', 'Because Prometheus requires two windows'], answer: 1, why: 'The short window confirms the burn is still ongoing, which improves reset time and precision.' },
        { q: 'A certificate expires in 14 days. How should this be alerted?', options: ['Page immediately', 'A ticket handled in working hours', 'Do not alert', 'Email all engineers'], answer: 1, why: 'It is real and actionable but not urgent: a ticket, not a page.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'deployment-strategies',
      title: 'Shipping safely: deployment strategies',
      summary: 'Most outages start with a change. Rolling, blue-green and canary releases, feature flags, dark launches and expand/contract migrations keep bad changes small and reversible.',
      minutes: 15,
      level: 'Intermediate',
      objectives: ['Compare rolling, blue-green and canary deployments', 'Explain automated canary analysis and auto-rollback', 'Separate deploy from release with feature flags', 'Run schema changes with expand/contract', 'Design for rollback in minutes'],
      tags: ['deployment', 'canary', 'blue-green', 'feature flags', 'migrations', 'ci/cd', 'rollback'],
      nodes: {
        users: { label: 'Users', icon: 'users', x: 90, y: 280 },
        lb: { label: 'Load balancer', icon: 'lb', x: 300, y: 280 },
        v1: { label: 'v1 fleet', icon: 'server', x: 560, y: 130, sub: '20 pods' },
        v2: { label: 'v2 fleet', icon: 'server', x: 560, y: 300, sub: 'new version' },
        db: { label: 'Database', icon: 'db', x: 830, y: 300, sub: 'PostgreSQL' },
        flags: { label: 'Flag service', icon: 'filter', x: 830, y: 120, sub: 'LaunchDarkly / Unleash' },
        analysis: { label: 'Canary analysis', icon: 'chart', x: 560, y: 470, sub: 'Kayenta / Argo' },
        cd: { label: 'CD pipeline', icon: 'repeat', x: 300, y: 470, sub: 'Argo CD / Spinnaker' }
      },
      steps: [
        {
          title: 'Changes cause most outages',
          short: 'Big bang',
          tag: 'Failure',
          text: ['Industry postmortem data is consistent: roughly <b>70% of outages are triggered by a change</b>: a deploy, a config push, a migration. The classic failure is a “big bang” deploy: stop all v1 servers, start v2 everywhere.', 'If v2 has a bug, 100% of users hit it at once, and rolling back means another full redeploy. The goal of every strategy below is to <b>limit how many users see a bad change, and for how long</b>.'],
          show: ['users', 'lb', 'v2', 'db'],
          edges: [['users', 'lb'], ['lb', 'v2'], ['v2', 'db']],
          status: { v2: 'down' },
          metrics: { 'Users affected': { value: '100%', tone: 'bad' }, 'Rollback time': { value: '25 min', tone: 'bad' } },
          flows: [['users', 'lb', 'GET /'], ['lb', 'v2', ''], ['v2', 'users', '500', 'err']]
        },
        {
          title: 'Rolling deployment',
          short: 'Rolling',
          tag: 'Concept',
          text: ['A <b>rolling</b> deploy replaces pods in batches: take 2 of 20 out of the load balancer, start v2 there, wait for readiness checks, move on. Kubernetes Deployments do this by default (<code>maxSurge</code>, <code>maxUnavailable</code>).', 'No extra capacity is needed and there is no downtime. A health-check failure halts the rollout automatically.'],
          show: ['users', 'lb', 'v1', 'v2', 'db'],
          edges: [['users', 'lb'], ['lb', 'v1'], ['lb', 'v2'], ['v1', 'db'], ['v2', 'db']],
          status: {},
          sub: { v1: '14 pods (v1)', v2: '6 pods (v2)' },
          metrics: { Progress: '6 / 20', 'Extra capacity': 'none' },
          flows: [[['lb', 'v1', '70%'], ['lb', 'v2', '30%']]]
        },
        {
          title: 'Rolling: the mixed-version window',
          short: 'Mixed',
          tag: 'Pitfall',
          text: ['During a rolling deploy, v1 and v2 serve traffic <b>at the same time</b>, possibly for 30 minutes. A user may hit v2 then v1 on consecutive requests. So v2 must be backward compatible: same API contracts, can read data v1 wrote, and v1 must tolerate data v2 writes.', 'Rollback is just another rolling deploy, which takes as long as the rollout. And a bug that only appears under full load may not show up until 80% of pods are already on v2.'],
          highlight: ['v1', 'v2'],
          flows: [['users', 'lb', 'req 1'], ['lb', 'v2', 'writes new field', 'write'], ['users', 'lb', 'req 2'], ['lb', 'v1', 'reads: unknown field?', 'err']]
        },
        {
          title: 'Blue-green deployment',
          short: 'Blue-green',
          tag: 'Concept',
          text: ['Run two complete environments. <b>Blue</b> (v1) serves all traffic while <b>green</b> (v2) is deployed and tested beside it. Then flip the load balancer (or DNS, or a router weight) to green in one step.', 'Rollback is instant: flip back to blue, which is still warm. The cost is 2× capacity during the switch, and the cut-over is all-or-nothing: once flipped, everyone is on v2.'],
          sub: { v1: 'BLUE (idle, warm)', v2: 'GREEN (live)' },
          edges: [['users', 'lb'], ['lb', 'v1', '0%', 'dashed'], ['lb', 'v2', '100%', 'thick'], ['v1', 'db'], ['v2', 'db']],
          metrics: { 'Switch time': { value: 'seconds', tone: 'ok' }, 'Rollback': { value: 'seconds', tone: 'ok' }, 'Capacity': { value: '2×', tone: 'warn' } },
          flows: [['users', 'lb', 'GET /'], ['lb', 'v2', 'all traffic'], ['v2', 'users', '200', 'res']]
        },
        {
          title: 'Canary release',
          short: 'Canary',
          tag: 'Design',
          text: ['A <b>canary</b> sends a small slice of real traffic to v2: 1%, then 5%, 25%, 50%, 100%, pausing at each stage. If v2 is bad, only 1% of users see it, for only as long as the stage lasts.', 'Service meshes (Istio, Linkerd), Argo Rollouts and cloud load balancers can split by weight, or by header, region or cohort (employees first).'],
          sub: { v1: 'baseline 99%', v2: 'canary 1%' },
          edges: [['users', 'lb'], ['lb', 'v1', '99%', 'thick'], ['lb', 'v2', '1%', 'dashed'], ['v1', 'db'], ['v2', 'db']],
          metrics: { Stage: '1 → 5 → 25 → 100%', 'Blast radius': { value: '1%', tone: 'ok' } },
          flows: [[['lb', 'v1', '99 req'], ['lb', 'v2', '1 req']]]
        },
        {
          title: 'Automated canary analysis',
          short: 'Analysis',
          tag: 'Design',
          text: ['Humans staring at dashboards miss things. <b>Automated canary analysis</b> (Netflix/Google Kayenta, Argo Rollouts analysis) compares the canary against a <em>baseline</em> of v1 pods receiving the same traffic share, on error rate, p99 latency, CPU and business metrics, using statistical tests.', 'Compare canary with a fresh baseline, not with the whole fleet: a new pod has a cold cache and JIT, so comparing it with old warm pods produces false alarms.'],
          add: ['analysis', 'cd'],
          addEdges: [['analysis', 'v1', 'baseline', 'dashed'], ['analysis', 'v2', 'canary', 'dashed'], ['cd', 'analysis']],
          highlight: ['analysis'],
          metrics: { 'Error rate': 'v2 0.11% vs 0.10%', 'p99': 'v2 212 vs 205 ms', 'Score': { value: '96 / 100 PASS', tone: 'ok' } },
          flows: [[['v1', 'analysis', 'metrics', 'data'], ['v2', 'analysis', 'metrics', 'data']], ['analysis', 'cd', 'PASS → 25%', 'res']]
        },
        {
          title: 'Automatic rollback',
          short: 'Auto rollback',
          tag: 'Failure',
          text: ['Next release: the canary’s p99 is 3× baseline and its 5xx rate is 2%. The analysis scores it 31/100 and the pipeline <b>rolls back automatically</b>, setting the canary weight to 0, in under two minutes and with no human awake.', 'Total impact: 1% of users for ~6 minutes. The same bug with a big-bang deploy would have hit everyone until someone noticed.'],
          status: { v2: 'down' },
          sub: { v2: 'canary 0% (rolled back)' },
          metrics: { 'Canary score': { value: '31 / 100 FAIL', tone: 'bad' }, 'Users affected': { value: '1% × 6 min', tone: 'ok' } },
          flows: [['v2', 'analysis', '5xx 2%', 'err'], ['analysis', 'cd', 'FAIL'], ['cd', 'lb', 'weight v2 = 0', 'write']]
        },
        {
          title: 'Feature flags: deploy ≠ release',
          short: 'Flags',
          tag: 'Design',
          text: ['A <b>feature flag</b> wraps new code in a runtime check. The code is <em>deployed</em> dark to 100% of servers but <em>released</em> only when the flag is turned on, for internal users, then 1% of customers, then a country, then everyone.', 'Turning a feature off is a config change that propagates in seconds, much faster than any redeploy. Costs: flag debt (stale flags make code paths combinatorial; remove them after launch) and the flag service itself must be highly available, so SDKs cache rules locally.'],
          remove: ['analysis', 'cd'],
          add: ['flags'],
          edges: [['users', 'lb'], ['lb', 'v1'], ['v1', 'db'], ['v1', 'flags', 'rules (cached)', 'dashed']],
          status: {},
          sub: { v1: 'v1.43 (all pods)', v2: null },
          show: ['users', 'lb', 'v1', 'db', 'flags'],
          code: 'if flags.enabled("new-checkout", user):\n    return new_checkout(cart)\nreturn old_checkout(cart)',
          metrics: { 'new-checkout': '5% of users', 'Kill switch': { value: '< 5 s', tone: 'ok' } },
          flows: [['flags', 'v1', 'new-checkout: 5%', 'event'], ['users', 'lb', 'checkout'], ['lb', 'v1', '']]
        },
        {
          title: 'Dark launches and shadow traffic',
          short: 'Dark launch',
          tag: 'Real world',
          text: ['For risky rewrites, <b>dark launch</b>: mirror (shadow) production requests to the new service, discard its responses, and compare them with the old system’s answers. Users see only the old results.', 'Facebook dark-launched chat by having millions of clients silently send chat traffic before the UI existed, to load test the backend. Watch out for side effects: shadow traffic must not send emails, charge cards or write to the real database.'],
          show: ['users', 'lb', 'v1', 'v2', 'db', 'flags'],
          edges: [['users', 'lb'], ['lb', 'v1'], ['lb', 'v2', 'mirror', 'dashed purple'], ['v1', 'db'], ['v1', 'flags', '', 'dashed']],
          sub: { v2: 'shadow (responses dropped)' },
          flows: [['users', 'lb', 'GET /search'], [['lb', 'v1', 'live'], ['lb', 'v2', 'mirror copy', 'data']], ['v1', 'users', 'answer', 'res']],
          metrics: { 'Diff rate': '0.3% mismatched', 'User impact': { value: 'none', tone: 'ok' } }
        },
        {
          title: 'Database migrations: expand',
          short: 'Expand',
          tag: 'Design',
          text: ['Code can be rolled back in seconds; a dropped column cannot. Rename <code>users.name</code> to <code>full_name</code> in one step and every v1 pod breaks mid-rollout. Use <b>expand/contract</b> (parallel change):', '<ol><li><b>Expand</b>: add <code>full_name</code> (nullable, no table rewrite).</li><li>Deploy code that <b>writes both</b> columns and still reads <code>name</code>.</li><li><b>Backfill</b> old rows in small batches (e.g. 5,000 rows at a time) to avoid locking and replication lag.</li></ol>', 'At every point both old and new code work, so any deploy can be rolled back.'],
          show: ['users', 'lb', 'v1', 'v2', 'db'],
          edges: [['users', 'lb'], ['lb', 'v1'], ['lb', 'v2'], ['v1', 'db'], ['v2', 'db']],
          sub: { v1: 'reads name', v2: 'writes both', db: '+ full_name (nullable)' },
          code: 'ALTER TABLE users ADD COLUMN full_name text;   -- instant\nUPDATE users SET full_name = name\n WHERE id BETWEEN $1 AND $1 + 5000 AND full_name IS NULL;',
          flows: [['v2', 'db', 'write name+full_name', 'write'], ['v1', 'db', 'read name', 'read']]
        },
        {
          title: 'Database migrations: contract',
          short: 'Contract',
          tag: 'Design',
          text: ['Once the backfill is verified:<ol start="4"><li>Deploy code that <b>reads</b> <code>full_name</code> (still writes both).</li><li>Deploy code that stops writing <code>name</code>.</li><li><b>Contract</b>: days later, drop <code>name</code>.</li></ol>', 'Six deploys instead of one, but every step is small, backward compatible and reversible. Tools such as gh-ost, pt-online-schema-change or pgroll handle large-table changes online.'],
          show: ['users', 'lb', 'v2', 'db'],
          edges: [['users', 'lb'], ['lb', 'v2'], ['v2', 'db']],
          sub: { v2: 'reads full_name', db: 'DROP name (later)' },
          flows: [['v2', 'db', 'read full_name', 'read'], ['db', 'v2', 'rows', 'data']],
          note: 'Never couple a destructive schema change with the code change that needs it. Expand first, contract last.'
        },
        {
          title: 'Design for fast rollback',
          short: 'Rollback',
          tag: 'Trade-off',
          text: ['Principles that make changes boring:<ul><li><b>Small, frequent deploys</b>: a diff of 50 lines is easy to reason about and revert.</li><li><b>Immutable artifacts</b>: roll back to the exact previous image, never rebuild.</li><li><b>Config is code</b>: config pushes go through the same canary as binaries (many big outages were config pushes).</li><li><b>Roll back first, debug later</b>: if a deploy correlates with a burn-rate alert, revert immediately.</li><li><b>Bake time</b> and progressive rollout across zones and regions, never all regions at once.</li></ul>'],
          show: ['users', 'lb', 'v1', 'v2', 'db', 'cd'],
          edges: [['users', 'lb'], ['lb', 'v1', 'stable'], ['lb', 'v2', '', 'dashed'], ['v1', 'db'], ['v2', 'db'], ['cd', 'lb', 'revert', 'warn']],
          sub: { v1: 'previous image', v2: 'bad release', db: null },
          status: { v2: 'down', v1: 'ok' },
          flows: [['cd', 'lb', 'route → previous'], ['users', 'lb', 'GET /'], ['lb', 'v1', ''], ['v1', 'users', '200', 'res']],
          metrics: { 'Deploys/day': '40', 'Rollback': { value: '< 2 min', tone: 'ok' }, 'Change failure rate': '4%' }
        }
      ],
      quiz: [
        { q: 'What is the main advantage of blue-green over rolling deployment?', options: ['It needs less capacity', 'Instant cut-over and instant rollback to a warm environment', 'It gradually exposes users', 'It removes the need for backward compatibility with the database'], answer: 1, why: 'Blue stays running, so switching back is a router change. It costs 2× capacity and is all-or-nothing.' },
        { q: 'Why compare a canary with a freshly started baseline rather than with the existing fleet?', options: ['To save money', 'New pods have cold caches and JIT, so comparing with warm old pods creates false positives', 'Baselines are required by Kubernetes', 'The fleet has no metrics'], answer: 1, why: 'A like-for-like baseline isolates the effect of the code change.' },
        { q: 'You need to rename a column used by live code. What is the safe approach?', options: ['ALTER TABLE RENAME during the deploy', 'Expand (add new column), write both, backfill, switch reads, stop old writes, then drop', 'Take a maintenance window', 'Rename it in a blue-green switch'], answer: 1, why: 'Expand/contract keeps every step compatible with both old and new code, so each step can be rolled back.' },
        { q: 'What do feature flags separate?', options: ['Build from test', 'Deploying code from releasing a feature to users', 'Reads from writes', 'Staging from production databases'], answer: 1, why: 'Code ships dark; exposure is controlled at runtime and can be turned off in seconds.' },
        { q: 'A dark launch with shadow traffic must be careful about what?', options: ['CPU usage only', 'Side effects such as sending emails, charging cards or writing to production data', 'DNS TTLs', 'TLS certificates'], answer: 1, why: 'Mirrored requests are real requests; their side effects must be suppressed.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'multi-region-dr',
      title: 'Disaster recovery and multi-region',
      summary: 'When a whole region goes dark: RPO and RTO, the DR ladder from backups to active-active, data replication and conflicts, global routing, and practising evacuation.',
      minutes: 16,
      level: 'Advanced',
      objectives: ['Define RPO and RTO and size them to the business', 'Compare backup/restore, pilot light, warm standby and active-active', 'Explain how replication mode sets RPO', 'Route users with GeoDNS and anycast', 'Plan capacity and drills for regional evacuation'],
      tags: ['disaster recovery', 'multi-region', 'rpo', 'rto', 'active-active', 'geodns', 'anycast'],
      nodes: {
        users: { label: 'Users', icon: 'users', x: 90, y: 280 },
        dns: { label: 'GeoDNS', icon: 'dns', x: 300, y: 280, sub: 'Route 53 / anycast' },
        appA: { label: 'App servers', icon: 'server', x: 570, y: 130, sub: 'us-east-1' },
        dbA: { label: 'DB primary', icon: 'db', x: 820, y: 130 },
        appB: { label: 'App servers', icon: 'server', x: 570, y: 420, sub: 'us-west-2' },
        dbB: { label: 'DB replica', icon: 'db', x: 820, y: 420 },
        backup: { label: 'Backups', icon: 'storage', x: 300, y: 470, sub: 'S3, cross-region' }
      },
      groups: {
        ra: { label: 'Region A · us-east-1', x: 450, y: 60, w: 465, h: 130 },
        rb: { label: 'Region B · us-west-2', x: 450, y: 350, w: 465, h: 130 }
      },
      steps: [
        {
          title: 'Regions fail too',
          short: 'Region down',
          tag: 'Failure',
          text: ['Multi-AZ protects against a datacenter fire. It does not protect against a <b>regional</b> failure: a control-plane bug, a bad network config pushed region-wide, a power event. AWS us-east-1 (Dec 2021), Google Cloud europe-west9 (2023 water leak) and others took services down for hours.', 'Our shop runs entirely in us-east-1. When it goes dark, so do we.'],
          show: ['users', 'dns', 'appA', 'dbA', 'ra'],
          edges: [['users', 'dns'], ['dns', 'appA'], ['appA', 'dbA']],
          status: { appA: 'down', dbA: 'down' },
          metrics: { 'Region A': { value: 'DOWN', tone: 'bad' }, 'Our status': { value: 'DOWN', tone: 'bad' } },
          flows: [['users', 'dns', 'shop.example.com'], ['dns', 'appA', ''], ['appA', 'users', 'timeout', 'err']]
        },
        {
          title: 'RPO and RTO',
          short: 'RPO / RTO',
          tag: 'Concept',
          text: ['Two numbers drive every DR design:<ul><li><b>RPO</b> (Recovery Point Objective): how much data loss, measured in time, is acceptable? “At most the last 5 minutes of orders.”</li><li><b>RTO</b> (Recovery Time Objective): how long until service is back? “Within 1 hour.”</li></ul>', 'Both cost money roughly exponentially as they approach zero. A payments ledger may need RPO ≈ 0 and RTO of minutes; an internal analytics tool may accept RPO 24 h and RTO 2 days. Ask the business what an hour of downtime and an hour of lost data cost.'],
          status: {},
          metrics: { 'RPO': 'max data lost', 'RTO': 'max downtime', 'Cost': { value: '↑ as both → 0', tone: 'warn' } },
          code: 'last good backup ──── disaster ──────────── service restored\n        |◄──── RPO ────►|◄────────── RTO ──────────►|'
        },
        {
          title: 'Rung 1: backup and restore',
          short: 'Backup',
          tag: 'Design',
          text: ['Cheapest option: take snapshots and continuous WAL/binlog archives, and copy them to <b>another region</b> (and ideally another account, so a compromised account cannot delete them). Infrastructure is defined as code (Terraform) so it can be recreated.', 'Recovery means provisioning a whole stack and restoring terabytes: <b>RTO of hours</b>. With point-in-time recovery from archived logs, RPO can be minutes. Many teams discover during a real disaster that restores were never tested.'],
          add: ['backup'],
          addEdges: [['dbA', 'backup', 'snapshots + WAL', 'dashed']],
          flows: [['dbA', 'backup', 'WAL every 60 s', 'write']],
          metrics: { RPO: '~5 min', RTO: { value: '4–24 h', tone: 'bad' }, 'Extra cost': { value: '~5%', tone: 'ok' } },
          note: 'A backup you have never restored is a hope, not a backup. Test restores on a schedule and time them.'
        },
        {
          title: 'Rung 2: pilot light',
          short: 'Pilot light',
          tag: 'Design',
          text: ['Keep the <b>data</b> layer live in region B (a continuously replicating database replica) but run no, or almost no, application servers there. Images, configs and IaC are ready.', 'On disaster: promote the replica, scale the app tier from 0 to full, switch DNS. RTO drops to tens of minutes; cost stays low because compute is idle.'],
          add: ['rb', 'dbB'],
          addEdges: [['dbA', 'dbB', 'async replication', 'dashed']],
          sub: { dbB: 'replica (live)' },
          flows: [['dbA', 'dbB', 'changes', 'data']],
          metrics: { RPO: 'seconds', RTO: { value: '30–60 min', tone: 'warn' }, 'Extra cost': '~15%' }
        },
        {
          title: 'Rung 3: warm standby',
          short: 'Warm standby',
          tag: 'Design',
          text: ['Run a <b>scaled-down but fully working</b> copy of the stack in region B: say 20% of production capacity, serving health checks and maybe internal traffic.', 'Failover is: promote DB, scale out the already-running app tier, shift traffic. RTO of minutes. Since the stack is always running, it is continuously tested, which is the biggest benefit.'],
          add: ['appB'],
          addEdges: [['appB', 'dbB']],
          sub: { appB: 'us-west-2 · 20% size' },
          metrics: { RPO: 'seconds', RTO: { value: '5–15 min', tone: 'ok' }, 'Extra cost': '~35%' },
          flows: [['appB', 'dbB', 'health query', 'read']]
        },
        {
          title: 'Active-passive failover',
          short: 'Failover',
          tag: 'Failure',
          text: ['Region A fails. Health checks on the DNS provider see A’s endpoints failing and start answering with region B’s addresses. Low TTLs (30–60 s) matter, though some resolvers and clients ignore TTLs and cache longer.', 'Steps (scripted, not improvised): fence the old primary so it cannot accept writes if it comes back (avoiding split brain), promote the replica, scale B to 100%, flip DNS.'],
          edges: [['users', 'dns'], ['dns', 'appA', '', 'dashed'], ['dns', 'appB', 'failover', 'thick'], ['appA', 'dbA'], ['appB', 'dbB'], ['dbA', 'dbB', '', 'dashed'], ['dbA', 'backup', '', 'dashed']],
          status: { appA: 'down', dbA: 'down', dbB: 'new' },
          sub: { dbB: 'PROMOTED primary', appB: 'us-west-2 · 100%' },
          flows: [['dns', 'appA', 'health check', 'err'], ['users', 'dns', 'lookup'], ['dns', 'users', 'B’s IP', 'res'], ['users', 'appB', 'GET /'], ['appB', 'dbB', 'query', 'read']],
          metrics: { 'Detect': '~1 min', 'Promote + scale': '~6 min', 'RTO': { value: '~8 min', tone: 'ok' } }
        },
        {
          title: 'Replication mode sets your RPO',
          short: 'Replication',
          tag: 'Trade-off',
          text: ['Region A and B are ~70 ms apart. With <b>asynchronous</b> replication, the primary acknowledges writes immediately and ships them afterwards. Whatever was in flight when A died (typically under a second, but minutes under heavy lag) is lost: RPO &gt; 0.', '<b>Synchronous</b> cross-region replication gives RPO = 0 but adds ~70 ms to every write and stalls writes if B is unreachable. Middle grounds: semi-sync to one nearby replica, or consensus systems (Spanner, CockroachDB) that commit on a majority of 3+ regions.'],
          status: { appA: 'down', dbA: 'down', dbB: 'new' },
          metrics: { 'Async lag': { value: '0.4 s (lost)', tone: 'warn' }, 'Sync write penalty': { value: '+70 ms', tone: 'warn' } },
          flows: [['dbA', 'dbB', 'last 0.4 s lost', 'err']],
          deep: 'Monitor replication lag as an SLI. A replica 30 minutes behind turns a “seconds” RPO into 30 minutes the moment you fail over. Some teams block failover automation if lag exceeds the RPO and require a human decision.'
        },
        {
          title: 'Active-active: serve from both',
          short: 'Active-active',
          tag: 'Design',
          text: ['In <b>active-active</b>, both regions take live traffic. <b>GeoDNS</b> (latency-based routing) sends each user to the nearest healthy region, or <b>anycast</b> announces one IP from many locations and lets BGP deliver packets to the closest one (Cloudflare, Google’s global load balancer).', 'Benefits: lower latency for users everywhere, no cold standby (both regions are proven every second), and failover is just “stop routing to A”. Cost: each region must have spare capacity, and the data layer gets hard.'],
          edges: [['users', 'dns'], ['dns', 'appA', 'east users'], ['dns', 'appB', 'west users'], ['appA', 'dbA'], ['appB', 'dbB'], ['dbA', 'dbB', 'bi-directional', 'both dashed'], ['dbA', 'backup', '', 'dashed']],
          status: {},
          sub: { dbA: 'read-write', dbB: 'read-write', appB: 'us-west-2 · 100%' },
          flows: [[['dns', 'appA', 'NY user'], ['dns', 'appB', 'LA user']], [['appA', 'dbA', 'write', 'write'], ['appB', 'dbB', 'write', 'write']], ['dbA', 'dbB', 'replicate', 'data']],
          metrics: { 'p50 latency': { value: '−60 ms', tone: 'ok' }, 'Standby risk': { value: 'none', tone: 'ok' } }
        },
        {
          title: 'Active-active writes conflict',
          short: 'Conflicts',
          tag: 'Pitfall',
          text: ['Two users edit the same cart in two regions at the same moment; both writes succeed locally and replicate. Which wins? Options:<ul><li><b>Last-writer-wins</b> by timestamp (DynamoDB global tables): simple, silently drops one update.</li><li><b>CRDTs</b> or merge functions (Redis Enterprise, Riak): carts, counters and sets merge correctly.</li><li><b>Home region per entity</b>: each user’s writes go to one region, avoiding conflicts entirely (common for accounts and payments).</li><li><b>Global consensus</b> (Spanner, CockroachDB): no conflicts, pays cross-region latency on writes.</li></ul>'],
          status: { dbA: 'hot', dbB: 'hot' },
          sub: { dbA: 'cart:9 = [shoes]', dbB: 'cart:9 = [hat]' },
          flows: [[['appA', 'dbA', 'add shoes', 'write'], ['appB', 'dbB', 'add hat', 'write']], [['dbA', 'dbB', 'cart:9', 'err'], ['dbB', 'dbA', 'cart:9', 'err']]],
          note: 'Pick a conflict strategy per data type: money and inventory usually need a single home or consensus; carts and likes can merge.'
        },
        {
          title: 'Capacity for evacuation',
          short: 'Capacity',
          tag: 'Math',
          text: ['If two active regions each run at 70% utilisation and one fails, the survivor needs 140%: it will collapse, turning one regional outage into a global one.', 'With N regions, each must run at most at <b>(N−1)/N</b> of capacity to absorb one region’s loss: 50% for 2 regions, 67% for 3. This is why many companies prefer 3+ regions: less idle headroom per region. Also reserve capacity or quotas in advance; during big outages, everyone tries to scale in the same surviving region.'],
          status: { appA: 'down', dbA: 'down', appB: 'hot' },
          sub: { dbA: null, dbB: 'primary for all', appB: 'load 140%!' },
          edges: [['users', 'dns'], ['dns', 'appB', 'all users', 'thick'], ['appB', 'dbB'], ['appA', 'dbA'], ['dbA', 'backup', '', 'dashed']],
          code: '2 regions: max 50% each    3 regions: max 67% each\nsurvivor load = current × N / (N − 1)',
          metrics: { 'Before': '70% + 70%', 'After A fails': { value: '140% in B', tone: 'bad' } },
          flows: [['users', 'dns', 'all traffic'], ['dns', 'appB', '2× load', 'err']]
        },
        {
          title: 'Practise regional evacuation',
          short: 'Drills',
          tag: 'Real world',
          text: ['DR plans rot: a new service is added only in region A, a hard-coded endpoint points east, a quota is too low. The only proof is to <b>actually evacuate</b> a region on purpose, during working hours.', 'Netflix runs regular region evacuations (shifting all traffic out of one AWS region in under 10 minutes); Google runs annual DiRT exercises. Start with a game day in staging, then drain 10% of production traffic, then a full region. Measure the real RTO and RPO and fix everything that broke.'],
          status: {},
          sub: { appB: 'us-west-2 · 100%', dbB: 'replica (live)', dbA: 'read-write' },
          edges: [['users', 'dns'], ['dns', 'appA', 'drained', 'dashed'], ['dns', 'appB', 'drill traffic', 'thick'], ['appA', 'dbA'], ['appB', 'dbB'], ['dbA', 'dbB', 'replication', 'dashed'], ['dbA', 'backup', '', 'dashed']],
          flows: [['users', 'dns', 'lookup'], ['dns', 'appB', 'evacuated'], ['appB', 'users', '200', 'res']],
          metrics: { 'Measured RTO': { value: '7 min', tone: 'ok' }, 'Issues found': { value: '3', tone: 'warn' }, 'Drill cadence': 'quarterly' },
          note: 'You do not have disaster recovery until you have recovered from a disaster you caused on purpose.'
        }
      ],
      quiz: [
        { q: 'A business can tolerate losing at most 1 minute of orders and being down for at most 30 minutes. Which values are these?', options: ['RTO 1 min, RPO 30 min', 'RPO 1 min, RTO 30 min', 'SLO 1 min, SLA 30 min', 'MTBF 1 min, MTTR 30 min'], answer: 1, why: 'RPO is allowed data loss (time); RTO is allowed downtime.' },
        { q: 'What distinguishes pilot light from warm standby?', options: ['Pilot light has no data replication', 'Pilot light keeps only data live in the second region; warm standby runs a scaled-down working app stack too', 'Warm standby uses backups only', 'They are the same'], answer: 1, why: 'Warm standby is continuously running (and tested), so its RTO is shorter at higher cost.' },
        { q: 'Why does asynchronous cross-region replication imply a non-zero RPO?', options: ['It compresses data', 'Writes acknowledged by the primary but not yet shipped are lost if the primary region fails', 'It replicates only once a day', 'Replicas reject writes'], answer: 1, why: 'Async replication trades a small window of possible loss for low write latency.' },
        { q: 'Three active regions share load evenly. To survive losing one region, roughly what is the maximum safe utilisation per region?', options: ['33%', '50%', '67%', '90%'], answer: 2, why: '(N−1)/N = 2/3: the two survivors each take 1.5× their load.' },
        { q: 'In active-active, which strategy avoids write conflicts for account balances?', options: ['Last-writer-wins', 'Assign each account a home region (or use global consensus)', 'Increase DNS TTL', 'Asynchronous replication'], answer: 1, why: 'Money cannot silently drop updates; single-homing or consensus guarantees one ordering.' }
      ]
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'chaos-and-incidents',
      title: 'Chaos engineering, blast radius and incidents',
      summary: 'Break things on purpose to find weaknesses first, contain failures with cells, run incidents with clear roles, and learn with blameless postmortems.',
      minutes: 15,
      level: 'Advanced',
      objectives: ['Design a chaos experiment with a steady-state hypothesis', 'Run a game day safely', 'Limit blast radius with cell-based architecture', 'Describe incident roles and the incident commander’s job', 'Write a blameless postmortem with useful action items'],
      tags: ['chaos engineering', 'chaos monkey', 'game day', 'cells', 'incident response', 'postmortem'],
      nodes: {
        users: { label: 'Users', icon: 'users', x: 90, y: 280 },
        router: { label: 'Cell router', icon: 'lb', x: 310, y: 280, sub: 'user → cell' },
        fleet: { label: 'Shared fleet', icon: 'cluster', x: 560, y: 280, sub: '60 servers' },
        cell1: { label: 'Cell 1', icon: 'cluster', x: 560, y: 110, sub: 'users A–H' },
        cell2: { label: 'Cell 2', icon: 'cluster', x: 560, y: 280, sub: 'users I–Q' },
        cell3: { label: 'Cell 3', icon: 'cluster', x: 560, y: 450, sub: 'users R–Z' },
        chaos: { label: 'Chaos Monkey', icon: 'bug', x: 830, y: 110 },
        ic: { label: 'Incident cmdr', icon: 'user', x: 830, y: 280, sub: 'coordinates' },
        pm: { label: 'Postmortem', icon: 'file', x: 830, y: 450, sub: 'blameless' }
      },
      steps: [
        {
          title: 'Failure is not optional',
          short: 'Certainty',
          tag: 'Concept',
          text: ['At scale, something is always broken: disks die, instances are retired, a dependency slows down, a network partition splits a zone. Retries, timeouts, failover and fallbacks exist for these moments, but they are code paths that <b>rarely run</b>, so they are often broken.', 'The question is not whether these paths will be exercised, but whether you find their bugs at 2 p.m. on a Tuesday or at 3 a.m. during an outage.'],
          show: ['users', 'router', 'fleet'],
          edges: [['users', 'router'], ['router', 'fleet']],
          sub: { router: 'load balancer' },
          metrics: { 'Servers': '60', 'Expected failures': '~1 / week' },
          flows: [['users', 'router', 'GET /'], ['router', 'fleet', ''], ['fleet', 'users', '200', 'res']]
        },
        {
          title: 'Chaos Monkey',
          short: 'Chaos Monkey',
          tag: 'Real world',
          text: ['After moving to AWS in 2010, Netflix built <b>Chaos Monkey</b>: during business hours it randomly terminates production instances. Engineers had to build services that tolerate losing any instance, because it <em>would</em> happen, today.', 'The Simian Army followed: Latency Monkey (injects delays), Chaos Gorilla (takes out a whole availability zone), Chaos Kong (a whole region). Today tools like Gremlin, AWS Fault Injection Service, Chaos Mesh and LitmusChaos do the same for Kubernetes and cloud resources.'],
          add: ['chaos'],
          addEdges: [['chaos', 'fleet', 'terminate', 'danger dashed']],
          status: { fleet: 'busy' },
          sub: { fleet: '59 / 60 healthy' },
          flows: [['chaos', 'fleet', 'kill i-0a3f', 'err'], ['users', 'router', 'GET /'], ['router', 'fleet', 'other host'], ['fleet', 'users', '200', 'res']],
          metrics: { 'Instance killed': '1', 'User errors': { value: '0', tone: 'ok' } }
        },
        {
          title: 'Chaos is an experiment, not vandalism',
          short: 'Method',
          tag: 'Design',
          text: ['The Principles of Chaos Engineering define a scientific loop:<ol><li>Define <b>steady state</b> with a business metric (orders/minute, stream starts/second).</li><li><b>Hypothesise</b> it will not change when a failure is injected.</li><li>Inject a <b>realistic</b> fault: kill a node, add 300 ms latency to the payments dependency, drop 5% of packets, fill a disk.</li><li>Look for a difference between the experiment and a control group.</li></ol>', 'Minimise blast radius: start in staging, then 1% of production, with a big red <b>abort button</b> wired to automatic stop conditions (e.g. SLO burn).'],
          status: {},
          sub: { fleet: null },
          code: 'hypothesis: checkout success stays ≥ 99.5%\nfault:      +300 ms latency on payment-api, 5% of pods\nduration:   15 min      abort if: burn rate > 10×',
          highlight: ['chaos']
        },
        {
          title: 'A game day finds a real bug',
          short: 'Game day',
          tag: 'Example',
          text: ['A <b>game day</b> is a scheduled exercise where a team injects failures and practises the response, with everyone watching dashboards.', 'Injecting 300 ms latency into the payment dependency reveals the checkout service has a <b>10 s timeout</b> and an unbounded retry loop. Threads pile up, the pool exhausts, and the <em>entire</em> fleet (including browse and search) stops responding. A slow dependency became a full outage. Found on a Tuesday afternoon, fixed in a day: 800 ms timeout, retry budget, circuit breaker.'],
          status: { fleet: 'down' },
          sub: { fleet: 'threads exhausted' },
          metrics: { 'Injected': '+300 ms on payments', 'Impact': { value: 'whole site', tone: 'bad' }, 'Found': { value: 'in a drill', tone: 'ok' } },
          flows: [['chaos', 'fleet', '+300 ms', 'err'], ['users', 'router', 'GET /search'], ['router', 'fleet', ''], ['fleet', 'users', '503', 'err']]
        },
        {
          title: 'Shared fleets share fate',
          short: 'Blast radius',
          tag: 'Failure',
          text: ['Even with good timeouts, one shared fleet means one <b>blast radius</b>: a poison request (a malformed payload that crashes the parser), a bad config push, or one tenant’s traffic spike can take down every server, and therefore every customer.', 'Redundancy does not help here: all 60 servers are identical and all receive the poison request eventually.'],
          remove: ['chaos'],
          status: { fleet: 'down' },
          sub: { fleet: '0 / 60 (poison request)' },
          flows: [['users', 'router', 'poison payload', 'err'], ['router', 'fleet', 'crash', 'err'], ['users', 'router', 'retry'], ['router', 'fleet', 'crash', 'err']],
          metrics: { 'Customers affected': { value: '100%', tone: 'bad' } }
        },
        {
          title: 'Cell-based architecture',
          short: 'Cells',
          tag: 'Design',
          text: ['Split the system into independent <b>cells</b>: complete copies of the stack (app servers, caches, databases), each serving a fixed subset of customers. A thin <b>cell router</b> maps each customer to a cell.', 'Now the poison request, bad deploy or noisy tenant takes down one cell: <b>a third of users here, 1–5% in real deployments</b> with 20–100 cells. AWS uses cells widely (e.g. for Route 53 and DynamoDB control planes), and Slack moved to cellular architecture after zone-level incidents.'],
          show: ['users', 'router', 'cell1', 'cell2', 'cell3'],
          edges: [['users', 'router'], ['router', 'cell1'], ['router', 'cell2'], ['router', 'cell3']],
          status: { cell2: 'down' },
          sub: { router: 'user → cell', fleet: null },
          flows: [['users', 'router', 'poison (user K)', 'err'], ['router', 'cell2', 'crash', 'err'], [['router', 'cell1', 'user B'], ['router', 'cell3', 'user S']], [['cell1', 'router', '200', 'res'], ['cell3', 'router', '200', 'res']]],
          metrics: { 'Cells': '3', 'Customers affected': { value: '33%', tone: 'warn' }, 'With 50 cells': { value: '2%', tone: 'ok' } },
          deep: 'Shuffle sharding goes further: give each customer a random pair of nodes out of N. Two customers rarely share both nodes, so one bad customer harms very few others. With 100 nodes and pairs, there are 4,950 combinations. Deploys also roll out cell by cell, so a bad release is caught in the first (often internal) cell.'
        },
        {
          title: 'An incident is declared',
          short: 'Declare',
          tag: 'Concept',
          text: ['Real incidents still happen. The burn-rate alert pages the on-call engineer, who confirms user impact and <b>declares an incident</b> with a severity (SEV1: major customer impact). Declaring early is cheap; a quiet five-person debugging session in DMs that should have been an incident is expensive.', 'A dedicated channel (<code>#inc-2026-03-02-checkout</code>) and video bridge open automatically, and the incident timeline starts recording.'],
          add: ['ic'],
          addEdges: [['ic', 'router', 'mitigate', 'dashed']],
          status: { cell2: 'down' },
          highlight: ['ic', 'cell2'],
          metrics: { Severity: { value: 'SEV1', tone: 'bad' }, 'Started': '14:02', 'Declared': '14:06' }
        },
        {
          title: 'Roles: the incident commander',
          short: 'Roles',
          tag: 'Design',
          text: ['Borrowed from firefighting’s Incident Command System:<ul><li><b>Incident commander (IC)</b>: owns the incident. Does <em>not</em> debug; keeps the big picture, assigns tasks, decides, and sets update cadence.</li><li><b>Operations / tech lead</b>: the hands on keyboards doing the investigation and mitigation.</li><li><b>Communications lead</b>: status page, support, executives, every 30 minutes.</li><li><b>Scribe</b>: keeps the timeline of actions and findings.</li></ul>', 'Clear roles prevent the classic failure: ten senior engineers all debugging, nobody deciding, and nobody telling customers anything.'],
          highlight: ['ic'],
          code: '14:06 IC: @ana (IC), @raj ops lead, @li comms, @bot scribe\n14:09 raj: cell 2 crash-looping since 14:02, deploy v3.12 at 14:00\n14:10 IC:  decision: roll back cell 2 to v3.11. raj go.'
        },
        {
          title: 'Mitigate first, root-cause later',
          short: 'Mitigate',
          tag: 'Trade-off',
          text: ['The IC’s first goal is to <b>stop the bleeding</b>, not to understand it. Rolling back the 14:00 deploy, draining traffic from cell 2 to healthy cells, disabling a feature flag or failing over are all valid even before anyone knows why.', 'Here the IC orders cell 2 drained and rolled back. Customers recover at 14:14: 12 minutes total. The exact bug is found the next morning.'],
          status: { cell2: 'busy' },
          sub: { cell2: 'rolling back v3.11' },
          edges: [['users', 'router'], ['router', 'cell1'], ['router', 'cell2', 'drained', 'dashed'], ['router', 'cell3'], ['ic', 'router', 'drain cell 2', 'warn']],
          flows: [['ic', 'router', 'drain cell 2', 'write'], [['router', 'cell1', 'K users'], ['router', 'cell3', 'K users']]],
          metrics: { 'Mitigated': '14:14', 'Duration': { value: '12 min', tone: 'ok' }, 'Root cause': 'later' },
          note: 'Restore service first. Understanding can wait until users are no longer hurting.'
        },
        {
          title: 'Blameless postmortems',
          short: 'Postmortem',
          tag: 'Concept',
          text: ['Within a few days, the team writes a <b>postmortem</b>: summary, impact (users, duration, revenue, SLO budget consumed), timeline, root cause and contributing factors, what went well, what went badly, and action items.', '<b>Blameless</b> means asking “how did our system make this mistake easy?” instead of “who pushed the button?”. The engineer who deployed v3.12 followed the process; the process let an untested config reach a full cell. Punish people and they hide information, and you stop learning.'],
          add: ['pm'],
          addEdges: [['ic', 'pm', 'timeline']],
          status: {},
          sub: { cell2: null },
          edges: [['users', 'router'], ['router', 'cell1'], ['router', 'cell2'], ['router', 'cell3'], ['ic', 'pm', 'timeline']],
          highlight: ['pm'],
          flows: [['ic', 'pm', 'timeline + chat log', 'data']],
          code: 'Impact:   33% of users, 12 min, ~$41k orders delayed, 28% of monthly budget\nTrigger:  config flag in v3.12 parsed as null → crash on startup\nWhy not caught: canary in cell 2 skipped (bake time 0 for config-only changes)'
        },
        {
          title: 'Close the loop',
          short: 'Actions',
          tag: 'Real world',
          text: ['A postmortem is only as good as its action items. Good ones are specific, owned and dated, and prefer <b>systemic fixes</b> over “be more careful”:<ul><li>Config-only changes go through the same canary and bake time (owner: platform, 2 weeks)</li><li>Startup config validation with a safe default (owner: checkout)</li><li>Add a chaos experiment for “bad config pushed to one cell”</li></ul>', 'Share postmortems widely, review them in a weekly meeting, and track recurring themes. Over time, the same failure should never happen twice.'],
          add: ['chaos'],
          addEdges: [['pm', 'chaos', 'new experiment', 'dashed'], ['chaos', 'cell1', 'drill', 'dashed']],
          flows: [['pm', 'chaos', 'action item #3', 'event'], ['chaos', 'cell1', 'inject bad config', 'err'], ['cell1', 'router', 'rejected safely', 'res']],
          metrics: { 'Action items': '7', 'Closed in 30 d': { value: '6', tone: 'ok' }, 'Repeat incidents': { value: '0', tone: 'ok' } },
          note: 'Chaos finds weaknesses before customers do; cells keep the ones you miss small; postmortems make sure each one is only paid for once.'
        }
      ],
      quiz: [
        { q: 'What is the first element of a well-designed chaos experiment?', options: ['Turning off monitoring', 'A steady-state metric and a hypothesis that it will not change under the fault', 'Killing the database primary', 'Running it only at night'], answer: 1, why: 'Chaos engineering is an experiment: define normal, predict, inject, and compare.' },
        { q: 'A system has 50 equally sized cells. A poison request crashes the cell that receives it. Roughly what share of customers is affected?', options: ['100%', '50%', '~2%', '0%'], answer: 2, why: 'Only the customers mapped to that one cell: 1/50.' },
        { q: 'During a SEV1, what should the incident commander mainly do?', options: ['Debug the hardest technical problem personally', 'Coordinate: assign roles and tasks, make decisions, ensure communication', 'Write the postmortem immediately', 'Page every engineer in the company'], answer: 1, why: 'The IC keeps the big picture and decides; others investigate and communicate.' },
        { q: 'An outage is traced to a deploy. Which postmortem action item is best?', options: ['Remind the engineer to be more careful', 'Require config-only changes to go through the same canary and bake time as code', 'Ban deploys on Fridays forever', 'Fire the engineer'], answer: 1, why: 'Blameless postmortems fix the system that allowed the mistake, with specific, owned actions.' }
      ]
    }
  ]
});
