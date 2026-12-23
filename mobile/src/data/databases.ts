/** A published figure, always with where it was printed. */
export interface Figure { value: string; label: string; source: string; url: string }

export interface ServiceNote {
  use: string
  concurrency: string
  tips: string[]
  services: string
  figures?: Figure[]
  /** Builder model. r/w = simple reads/writes per second for one core, or for the whole instance with `per: 'instance'`. */
  cap?: { r: number; w: number; per: 'core' | 'instance'; basis: 'measured' | 'published' | 'assumed'; why: string; /** Copies help reads only (one primary takes the writes). */ primary?: boolean; ms?: number }
}

const TFB = { source: 'TechEmpower Round 23, March 2025', url: 'https://www.techempower.com/benchmarks/#section=data-r23' }
const REDIS = { source: 'Redis documentation', url: 'https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/benchmarks/' }
const DRAGON = { source: 'Dragonfly README', url: 'https://github.com/dragonflydb/dragonfly' }
const KAFKA = { source: 'LinkedIn Engineering, 2014', url: 'https://engineering.linkedin.com/kafka/benchmarking-apache-kafka-2-million-writes-second-three-cheap-machines' }
const QDRANT = { source: 'Qdrant benchmarks (run by Qdrant)', url: 'https://qdrant.tech/benchmarks/' }
const TYPESENSE = { source: 'Typesense README', url: 'https://github.com/typesense/typesense' }
const SEAWEED = { source: 'SeaweedFS README', url: 'https://github.com/seaweedfs/seaweedfs' }
const VALKEY = { source: 'Valkey blog, 8.0 release candidate', url: 'https://valkey.io/blog/valkey-8-0-0-rc1/' }
const RABBIT = { source: 'RabbitMQ blog, 3.12', url: 'https://www.rabbitmq.com/blog/2023/05/17/rabbitmq-3.12-performance-improvements' }
const SCYLLA = { source: 'ScyllaDB documentation', url: 'https://docs.scylladb.com/manual/master/operating-scylla/procedures/tips/benchmark-tips.html' }
const SQLITE = { source: 'SQLite: when to use', url: 'https://www.sqlite.org/whentouse.html' }

const PG_CAP = { r: 25900, w: 6500, per: 'core' as const, basis: 'measured' as const, primary: true, why: 'Reads: 1,448,274 single-row queries per second on 56 cores (TechEmpower). Writes: assumed to cost four times as much.' }
const assumed = (r: number, w: number, per: 'core' | 'instance' = 'core', extra: object = {}) => ({ r, w, per, basis: 'assumed' as const, why: 'A cautious assumption. No comparable published result was found, so set your own number after a test.', ...extra })

export const DATABASE_NOTES: Record<string, ServiceNote> = {
  postgres: {
    use: 'The safe default for almost any product: relations, JSON, full-text search and extensions in one database.',
    concurrency: 'Each connection is a process of its own, and the default limit is 100. Readers do not block writers, because each sees its own version of the rows. Many quick requests over few connections beat many connections.',
    tips: ['Put PgBouncer or your framework\'s pool in front; start near 2 × cores connections in total.', 'Read plans with EXPLAIN (ANALYZE, BUFFERS) and index what you filter and join on.', 'Set shared_buffers to about a quarter of the memory.', 'Page by key (WHERE id > last) and not with a large OFFSET.', 'Turn on pg_stat_statements to find your costliest queries.', 'Leave autovacuum on; make it more eager on busy tables.'],
    services: 'Give each service its own database or schema and user. Other services ask its API and never read its tables. Use an outbox table to publish events safely.',
    figures: [{ value: '1.45M/s', label: 'single-row reads, the best of 425 framework setups, on 56 cores', ...TFB }, { value: '59K/s', label: 'requests that each update 20 rows', ...TFB }], cap: PG_CAP
  },
  mysql: {
    use: 'Read-heavy websites and shops, and wherever PHP and WordPress live.',
    concurrency: 'One thread per connection, 151 connections by default. InnoDB locks rows, not tables, and readers do not block writers.',
    tips: ['Set innodb_buffer_pool_size to 60 to 75% of memory on its own server.', 'Rows are stored in primary key order, so keep that key short and growing.', 'Use utf8mb4.', 'Turn on the slow query log.', 'Keep transactions short to avoid deadlocks, and retry when one happens.'],
    services: 'Replicas scale reads, with a small delay. Read your own fresh writes from the primary.',
    figures: [{ value: '862K/s', label: 'single-row reads, the best of 199 framework setups, on 56 cores', ...TFB }],
    cap: { r: 15400, w: 3800, per: 'core', basis: 'measured', primary: true, why: 'Reads: 861,888 single-row queries per second on 56 cores (TechEmpower). Writes: assumed to cost four times as much.' }
  },
  mariadb: {
    use: 'An open fork of MySQL with extra storage engines and a built-in thread pool.',
    concurrency: 'Works like MySQL. Its thread pool keeps performance steady with thousands of connections.',
    tips: ['Try thread_handling=pool-of-threads with many short connections.', 'Size innodb_buffer_pool_size first.', 'It is no longer a drop-in copy of MySQL 8; test your queries.'],
    services: 'Galera clustering gives several writable nodes, but conflicting writes fail and must be retried.',
    cap: { r: 15400, w: 3800, per: 'core', basis: 'assumed', primary: true, why: 'Assumed equal to MySQL, whose code it began from.' }
  },
  sqlite: {
    use: 'Apps on one server, devices, tests and mobile apps. A real database in one file, with no server.',
    concurrency: 'Any number of readers, but one writer at a time. In WAL mode readers go on while a write runs.',
    tips: ['Set PRAGMA journal_mode=WAL and busy_timeout=5000.', 'Group many inserts into one transaction; it is often a hundred times faster.', 'Turn on foreign_keys; it is off by default.', 'Do not put the file on a network drive.', 'Back up with Litestream or VACUUM INTO, not by copying the open file.'],
    services: 'The file belongs to one service on one machine. When you need a second copy of the app, move to Postgres or libSQL.',
    figures: [{ value: '100K/day', label: 'hits per day that SQLite calls safe for "any site", and calls conservative', ...SQLITE }], cap: assumed(50000, 1000, 'instance')
  },
  mongodb: {
    use: 'Documents that differ in shape and are read as a whole, such as catalogues and content.',
    concurrency: 'Locks single documents, so writes to different documents run together. Drivers keep a pool of up to 100 connections per process.',
    tips: ['Model by how you read: embed what you load together, link what grows without end.', 'Order compound indexes by equality, sort, range.', 'Check explain() for COLLSCAN.', 'Keep the working set in memory.', 'Use writeConcern majority for data you cannot lose.'],
    services: 'Change streams tell other services about changes. Choose a shard key late and carefully, since it decides how well you scale.',
    figures: [{ value: '458K/s', label: 'single-document reads, the best of 34 framework setups, on 56 cores', ...TFB }],
    cap: { r: 8200, w: 4100, per: 'core', basis: 'measured', primary: true, why: 'Reads: 458,312 single-document reads per second on 56 cores (TechEmpower). Writes: assumed to cost twice as much.' }
  },
  redis: {
    use: 'Cache, sessions, rate limits, leaderboards, locks and light queues. Data is in memory.',
    concurrency: 'Commands run one after another on one thread, so each is atomic. One slow command, such as KEYS on a big set, holds up everybody.',
    tips: ['Give every cache key an expiry time and set maxmemory with allkeys-lru.', 'Send commands in pipelines: about 8 times the speed in Redis\' own example.', 'Use SCAN and never KEYS in production.', 'Avoid huge keys; delete them with UNLINK.', 'Add random seconds to expiry times so keys do not all expire at once.'],
    services: 'Share a server only with a key prefix per service. Use Streams for simple events, and do not let services change each other\'s keys.',
    figures: [{ value: '180K/s', label: 'SET without pipelining, p50 0.143 ms', ...REDIS }, { value: '1.54M/s', label: 'SET with 16 commands per pipeline on a MacBook Air 11"', ...REDIS }],
    cap: { r: 180000, w: 180000, per: 'instance', basis: 'published', primary: true, ms: 0.14, why: '180,180 SET per second without pipelining (Redis documentation). More cores hardly help, because commands use one thread.' }
  },
  valkey: {
    use: 'The open-source continuation of Redis under the Linux Foundation. Same commands and clients.',
    concurrency: 'Commands run on one main thread, and version 8 spreads reading and writing the network over I/O threads.',
    tips: ['Set io-threads on larger machines; that is where version 8 gains.', 'Everything said about expiry, SCAN and large keys in Redis holds here.', 'Redis clients work unchanged.'],
    services: 'A direct replacement for Redis in most stacks, with an open licence.',
    figures: [{ value: '1.2M/s', label: 'queries per second it is designed to reach on an AWS r7g, against 380K before', ...VALKEY }],
    cap: { r: 380000, w: 380000, per: 'instance', basis: 'published', primary: true, ms: 0.14, why: 'The 380,000 per second Valkey gives for the version before 8.0. Version 8 goes up to 1.2 million on a large machine with I/O threads.' }
  },
  dragonfly: {
    use: 'A Redis-compatible store that uses all cores of one large machine.',
    concurrency: 'Splits the keys over threads, one per core, so work on different keys runs in parallel.',
    tips: ['Use one large instance where you would have used a Redis cluster.', 'Check that it supports the modules and scripts you use.', 'Mind its licence (BSL) if you sell hosting.'],
    services: 'Works with Redis clients. Good when one cache serves many busy services.',
    figures: [{ value: '3.8M/s', label: 'queries on an AWS c6gn.16xlarge (64 vCPU), measured by its makers', ...DRAGON }],
    cap: { r: 59000, w: 59000, per: 'core', basis: 'published', primary: true, ms: 0.2, why: '3.8 million queries per second on 64 vCPU (Dragonfly README).' }
  },
  memcached: {
    use: 'A plain, quick cache for small values, and nothing else.',
    concurrency: 'Uses several threads (4 by default), so it scales with cores inside one process.',
    tips: ['Values are limited to 1 MB by default.', 'Set -m to the memory it may use; it starts at 64 MB.', 'Everything is lost on restart; plan for a cold cache.'],
    services: 'Clients spread keys over servers themselves with consistent hashing.', cap: assumed(100000, 100000, 'core', { ms: 0.14 })
  },
  clickhouse: {
    use: 'Analytics over billions of rows: logs, events and reports.',
    concurrency: 'One query uses many cores, so it is made for few heavy queries at a time and not thousands of tiny ones.',
    tips: ['Insert in batches of at least 1,000 rows, or turn on async_insert.', 'ORDER BY in the table is the main index; put your common filters first.', 'Avoid UPDATE and DELETE; use ReplacingMergeTree.', 'Make materialized views for dashboards.'],
    services: 'Feed it from Kafka or by change capture, and leave the live data in your main database.', cap: assumed(25, 100)
  },
  influxdb: {
    use: 'Metrics and sensor values over time.',
    concurrency: 'Handles many writers best when each sends batches.',
    tips: ['Write batches of about 5,000 lines.', 'Keep ids out of tags; too many series use up memory.', 'Set how long each bucket keeps data.', 'Downsample old data with tasks.'],
    services: 'Send metrics through one collector such as Telegraf, not from each service.', cap: assumed(200, 1000)
  },
  timescaledb: {
    use: 'Time series inside Postgres, with normal SQL and joins.',
    concurrency: 'The same as Postgres. Data is split into chunks by time, so recent writes stay quick.',
    tips: ['Choose a chunk size so recent chunks fit in memory.', 'Compress old chunks.', 'Use continuous aggregates for dashboards.', 'Set a retention policy.'],
    services: 'One database for both business data and time series keeps small systems simple.', cap: { ...PG_CAP, basis: 'assumed', why: 'Assumed equal to PostgreSQL, which it extends.' }
  },
  pgvector: {
    use: 'Search by meaning next to your normal data, without a second database.',
    concurrency: 'The same as Postgres. Searches use much CPU, so limit how many run together.',
    tips: ['Use an HNSW index and raise ef_search for better matches.', 'Load data first and build the index after, with more maintenance_work_mem.', 'Use halfvec to halve the size.', 'Filters run after the index; use iterative scans if you get too few rows.'],
    services: 'Good up to some millions of vectors. Move to a vector database if search slows down the rest.', cap: assumed(120, 200, 'core', { primary: true, ms: 5 })
  },
  qdrant: {
    use: 'Vector search with rich filters: semantic search, recommendations and retrieval for AI.',
    concurrency: 'Written in Rust. Searches run in parallel over segments and cores.',
    tips: ['Create payload indexes for the fields you filter on.', 'Turn on quantization to save memory.', 'Upload in batches, and build the index afterwards for large loads.'],
    services: 'Let one search service own it, so the embedding model and the collection change together.',
    figures: [{ value: '1,261/s', label: 'searches at 0.95 precision or better, 1M OpenAI vectors, 100 clients', ...QDRANT }, { value: '1.64 ms', label: 'mean time with one client on the same data', ...QDRANT }],
    cap: { r: 1260, w: 1000, per: 'instance', basis: 'published', ms: 1.6, why: '1,261 searches per second on 1 million vectors (Qdrant\'s own benchmark). Writes are assumed.' }
  },
  meilisearch: {
    use: 'Search as you type for apps and shops, ready in minutes.',
    concurrency: 'Searches run in parallel. Changes to an index go through a queue, one batch after another.',
    tips: ['Set searchable and filterable attributes before you add documents.', 'Send documents in large batches.', 'Use tenant tokens for per-user limits; never give the master key to a browser.'],
    services: 'Fill it from events or a job. Your main database stays the source of truth.', cap: assumed(100, 50)
  },
  typesense: {
    use: 'Quick, typo-tolerant search with simple clustering.',
    concurrency: 'Holds the index in memory and searches on several threads.',
    tips: ['Plan memory at 2 to 3 times the size of the fields you search.', 'Give the schema by hand for steady results.', 'Use scoped keys in the browser.'],
    services: 'Run three nodes for high availability. Fill it from your main database.',
    figures: [{ value: '104/s', label: 'searches on 2.2M recipes with 4 vCPU, 11 ms on average', ...TYPESENSE }, { value: '46/s', label: 'searches on 28M books with 4 vCPU, 28 ms on average', ...TYPESENSE }],
    cap: { r: 26, w: 100, per: 'core', basis: 'published', ms: 11, why: '104 searches per second on 4 vCPU with 2.2 million records (Typesense README). Smaller data is much quicker.' }
  },
  opensearch: {
    use: 'Full-text search, logs and dashboards, with an open licence.',
    concurrency: 'Each shard is searched by one thread, so shards decide how parallel a query is.',
    tips: ['Keep shards between 10 and 50 GB, and do not make many small ones.', 'Give the heap half the memory, at most about 31 GB.', 'Write with the bulk API.', 'Set mappings yourself; guessed ones cause trouble.'],
    services: 'Use it for search and logs and never as the only copy of the data.', cap: assumed(100, 1000, 'core', { ms: 8 })
  },
  elasticsearch: {
    use: 'Search with fine control over ranking, plus logs and vectors.',
    concurrency: 'A search thread pool with a queue. When the queue is full, requests get error 429.',
    tips: ['Use filter context where you need no score; it is cached.', 'Raise refresh_interval while loading much data.', 'Use search_after for deep pages.', 'Keep shards between 10 and 50 GB.'],
    services: 'Fill it through a queue so a slow index never slows down orders.',
    figures: [{ value: '717/s', label: 'vector searches at 0.95 precision, 1M vectors (measured by a competitor)', ...QDRANT }], cap: assumed(100, 1000, 'core', { ms: 8 })
  },
  surrealdb: {
    use: 'Documents, relations and live queries in one database. Good for prototypes.',
    concurrency: 'Transactions can fail on conflict; retry them.',
    tips: ['Choose the storage engine on purpose; memory loses everything on restart.', 'Define fields and permissions when the model settles.', 'Use record links instead of joins.'],
    services: 'Young, so back up often and test upgrades.', cap: assumed(3000, 1500, 'core', { primary: true })
  },
  neo4j: {
    use: 'Questions about connections: fraud, recommendations, networks.',
    concurrency: 'Writes lock the nodes and relations they touch. The community edition runs on one server.',
    tips: ['Create an index for the node where each query starts.', 'Always pass parameters, so plans are reused.', 'Limit path length in patterns.', 'Check queries with PROFILE.'],
    services: 'Keep it as a special view, filled from events, and not as the main store.', cap: assumed(1000, 250, 'core', { primary: true, ms: 2 })
  },
  scylladb: {
    use: 'Huge numbers of writes and reads by key, with steady low delay.',
    concurrency: 'Each core owns part of the data and shares nothing with the others, so speed grows with cores and nodes.',
    tips: ['Make one table per question; there are no joins.', 'Keep partitions under about 100 MB.', 'Use a shard-aware driver and prepared statements.', 'Never use ALLOW FILTERING in production.'],
    services: 'Fits the one service with extreme volume. For the rest it is more work than it gives back.',
figures: [{ value: '12.5K/s', label: 'simple operations per physical core that its makers tell you to expect, at least', ...SCYLLA }],
    cap: { r: 12500, w: 12500, per: 'core', basis: 'published', why: '12,500 simple operations per second and physical core (ScyllaDB documentation). A cloud vCPU is usually half a core.' }
  },
  cockroachdb: {
    use: 'SQL that survives the loss of a server or region.',
    concurrency: 'Transactions are strictly isolated and spread over nodes. A conflict gives a retry error (40001) that your code must handle.',
    tips: ['Use UUID keys; a growing number puts all writes on one node.', 'Keep transactions small and retry on 40001.', 'Each write waits for a majority of nodes, so keep them close.'],
    services: 'Speaks the Postgres protocol, so most drivers work. Worth it when you need several regions.', cap: assumed(2500, 800, 'core', { ms: 2 })
  },
  kafka: {
    use: 'A lasting stream of events that many services read at their own pace.',
    concurrency: 'A topic is split into partitions. Within a consumer group each partition goes to one consumer, so partitions are the limit on parallel work.',
    tips: ['Start with some more partitions than you need; adding later changes the order of keys.', 'Use a key to keep related events in order.', 'Set acks=all and idempotence for data that matters.', 'Raise linger.ms a little for much better batches.', 'Watch consumer lag above all.'],
    services: 'The backbone of event-driven systems. Agree on event formats with a schema registry, and make consumers safe to run twice.',
    figures: [{ value: '2.02M/s', label: 'records of 100 bytes written, 3 machines, 3 copies each (async)', ...KAFKA }, { value: '2 ms', label: 'typical end-to-end delay in the same test, 14 ms at p99.9', ...KAFKA }],
    cap: { r: 670000, w: 670000, per: 'instance', basis: 'published', ms: 2, why: '2,024,032 records per second on three machines (LinkedIn, 2014).' }
  },
  redpanda: {
    use: 'Kafka\'s API without the JVM: quick to start and easy to run.',
    concurrency: 'One thread per core, each with its own partitions.',
    tips: ['Kafka clients and tools work as they are.', 'Use fast NVMe disks; it writes safely by default.', 'Check the licence (BSL) for your use.'],
    services: 'Nice for development, since one small container is enough.',
    cap: { r: 670000, w: 670000, per: 'instance', basis: 'assumed', ms: 2, why: 'Assumed equal to one Kafka broker.' }
  },
  rabbitmq: {
    use: 'Job queues and flexible routing between services.',
    concurrency: 'A queue is handled by one process, so one queue uses about one core. Use more queues for more speed.',
    tips: ['Acknowledge after the work is done, and set a prefetch limit.', 'Use quorum queues for data you cannot lose.', 'Open few connections and many channels.', 'Send failed messages to a dead-letter exchange.', 'Keep queues short.'],
    services: 'The usual choice for commands and jobs. Choose Kafka when others need to read the history again.',
    figures: [{ value: '25K/s', label: 'messages in one classic queue in a published test', ...RABBIT }],
    cap: { r: 25000, w: 25000, per: 'instance', basis: 'published', ms: 1, why: 'About 25,000 messages per second through one queue (RabbitMQ blog, 3.12). Several queues reach more.' }
  },
  nats: {
    use: 'Very light messaging between services, with storage when you need it (JetStream).',
    concurrency: 'One small server holds very many connections. Plain NATS delivers at most once; JetStream stores and repeats.',
    tips: ['Use queue groups to share work between copies.', 'Use JetStream when a message must not be lost.', 'Name subjects like orders.eu.created so you can subscribe with wildcards.'],
    services: 'Can replace service discovery, load balancing and request-reply calls with one tool.', cap: assumed(200000, 200000, 'instance', { ms: 0.5 })
  },
  mosquitto: {
    use: 'MQTT messages for devices and sensors.',
    concurrency: 'One thread handles all clients. That is plenty for thousands of quiet devices.',
    tips: ['Choose QoS 1 for most data; QoS 2 costs four messages.', 'Set a password and TLS; the default allows only local use.', 'Use last-will messages to notice lost devices.'],
    services: 'Bridge it into Kafka or NATS for the rest of your system.', cap: assumed(20000, 20000, 'instance', { ms: 1 })
  },
  minio: {
    use: 'Files, images and backups behind the S3 API on your own servers.',
    concurrency: 'Many requests at once; the disk and the network are the limit.',
    tips: ['Upload and download from the browser with presigned URLs, so files skip your API.', 'Use multipart upload for large files.', 'Set lifecycle rules for temporary files.', 'Check the current state of the community edition before you rely on it.'],
    services: 'Share files by object key or presigned link and not over a shared disk.', cap: assumed(2000, 1000, 'instance', { ms: 5 })
  },
  seaweedfs: {
    use: 'Billions of small files with little overhead, with an S3 API.',
    concurrency: 'A master hands out ids and volume servers do the reading and writing, so clients go straight to the data.',
    tips: ['Set replication when you start; the default keeps one copy.', 'Back up the filer\'s own database as well.', 'Give many small files their own collection.'],
    services: 'Useful when MinIO\'s per-file cost gets too high.',
    figures: [{ value: '47,019/s', label: 'random reads of small files', ...SEAWEED }, { value: '15,708/s', label: 'writes of small files', ...SEAWEED }],
    cap: { r: 47000, w: 15700, per: 'instance', basis: 'published', ms: 0.3, why: '47,019 reads and 15,708 writes per second (SeaweedFS README).' }
  },
  'dynamodb-local': {
    use: 'Building against DynamoDB on your own machine, free and offline.',
    concurrency: 'The real service splits data by key: one partition gives about 3,000 reads and 1,000 writes per second. The local copy does not enforce this.',
    tips: ['Design the keys from your questions.', 'Use Query and avoid Scan.', 'Test throttling against the real service.'],
    services: 'One table per service. DynamoDB Streams tell others about changes.', cap: assumed(3000, 1000, 'instance', { ms: 3 })
  },
  keycloak: {
    use: 'Logins, single sign-on and social accounts without writing them yourself.',
    concurrency: 'Hashing passwords is slow on purpose, so logins cost far more than checking tokens.',
    tips: ['Check tokens in your services with the public keys; do not call Keycloak each time.', 'Keep access tokens short, about 5 minutes.', 'Use a real database and start mode in production.', 'Keep the realm as an exported file in Git.'],
    services: 'One identity provider for all services. Pass the user\'s token along and check it in each.', cap: assumed(15, 15, 'core', { ms: 60 })
  },
  mailpit: { use: 'Catching all mail in development, so nobody gets a test message.', concurrency: 'Made for development. Not a mail server.', tips: ['Open its web page to see each mail.', 'Use its API in tests to check that a mail was sent.'], services: 'Let all services send to the same Mailpit in development.' },
  localstack: { use: 'Trying AWS services such as S3, SQS and Lambda on your own machine.', concurrency: 'One container pretends to be many services. Its speed says nothing about AWS.', tips: ['Start only the services you need.', 'Create resources with an init script.', 'Set a dummy region and keys.'], services: 'Point each AWS client at one endpoint with AWS_ENDPOINT_URL.' },
  'otel-lgtm': { use: 'Logs, metrics and traces of all your apps in one container while you develop.', concurrency: 'Collects in the background and does not slow requests down.', tips: ['Start with automatic instrumentation.', 'Send a sample of traces when there is much traffic.', 'Put the trace id in each log line.', 'Use separate Grafana, Loki, Tempo and Mimir in production.'], services: 'The first thing to add when you have more than two services. A trace shows which one is slow.' },
  ollama: {
    use: 'Running language models on your own machine.',
    concurrency: 'Few requests at a time; more wait in line. OLLAMA_NUM_PARALLEL sets how many share one model.',
    tips: ['Choose a model that fits fully in GPU memory; it is many times faster.', 'Use smaller quantised versions such as Q4.', 'Set keep_alive so the model stays loaded.', 'Stream the answer.'],
    services: 'Put a queue in front, with one service that owns the prompts.', cap: assumed(1, 1, 'instance', { ms: 2000 })
  },
  temporal: {
    use: 'Long processes with many steps that must finish: payments, sign-ups, orders.',
    concurrency: 'Workers take tasks from queues; add workers for more speed. State survives crashes.',
    tips: ['Keep workflow code free of random values, clocks and network calls; use activities.', 'Set timeouts and retries for each activity.', 'Version workflows that are still running.'],
    services: 'Replaces home-made sagas: one workflow calls each service and undoes steps on failure.', cap: assumed(200, 200, 'instance', { ms: 10 })
  },
  'firebase-emulator': { use: 'Building on Firebase offline and free.', concurrency: 'For development only.', tips: ['Test your security rules here.', 'Save data between runs with --export-on-exit.'], services: 'Point all apps at the emulator with environment variables.' },
  'supabase-local': { use: 'The whole of Supabase on your machine, started with its CLI.', concurrency: 'About ten containers, so it needs some 4 GB of memory.', tips: ['Keep changes as migrations with supabase db diff.', 'Fill test data with seed.sql.'], services: 'Use it to test row-level security before you deploy.', cap: { ...PG_CAP, basis: 'assumed', why: 'Assumed equal to PostgreSQL, which does the work.' } },
  supabase: {
    use: 'Postgres with logins, storage and realtime, ready in minutes.',
    concurrency: 'Postgres underneath. Use the pooler address from serverless code.',
    tips: ['Turn on row-level security for every table; the anon key is public.', 'Index the columns your policies use.', 'Wrap auth.uid() in a select in policies, which is much quicker.'],
    services: 'Good as the backend of one product. Add your own services with the service key on the server only.', cap: { ...PG_CAP, basis: 'assumed', ms: 5, why: 'Assumed equal to PostgreSQL. Your plan sets the real limit.' }
  },
  firebase: {
    use: 'Mobile and web apps with realtime data, logins and push messages and no server.',
    concurrency: 'Scales by itself. One document takes about one lasting write per second.',
    tips: ['You pay per document read; design lists with that in mind.', 'Write security rules first.', 'Spread counters over several documents.'],
    services: 'Cloud Functions react to changes. Keep other logic in your own API to stay free to move.', cap: assumed(10000, 5000, 'instance', { ms: 20 })
  },
  planetscale: { use: 'Hosted MySQL that changes its tables without downtime.', concurrency: 'Built on Vitess, which holds very many connections for MySQL.', tips: ['Use branches and deploy requests for table changes.', 'Read its query insights each week.', 'Foreign keys need to be turned on.'], services: 'One database per service, with branches for tests.', cap: { r: 15400, w: 3800, per: 'core', basis: 'assumed', primary: true, ms: 3, why: 'Assumed equal to MySQL. Your plan sets the real limit.' } },
  neon: { use: 'Hosted Postgres that sleeps when idle and makes a branch in seconds.', concurrency: 'Use the pooled address (-pooler) for serverless code.', tips: ['The first query after a sleep takes some hundred milliseconds.', 'Make a branch for each pull request.', 'Turn sleeping off for production.'], services: 'Cheap enough for one database per service and test.', cap: { ...PG_CAP, basis: 'assumed', ms: 3, why: 'Assumed equal to PostgreSQL. Your plan sets the real limit.' } },
  turso: { use: 'SQLite close to your users, with copies in many places.', concurrency: 'Reads come from a near copy; writes go to the primary.', tips: ['Use embedded replicas for reads without network.', 'Give each customer their own database.', 'Send writes in batches.'], services: 'Many small databases fit services with separate customers.', cap: assumed(20000, 1000, 'instance', { ms: 3 }) },
  upstash: { use: 'Hosted Redis paid per request; works from edge code over HTTP.', concurrency: 'HTTP calls need no lasting connection, which suits serverless code.', tips: ['Use the pipeline call to save round trips.', 'Use its rate-limit library.', 'Choose a region near your code.'], services: 'Good for serverless apps. Self-hosted Redis is cheaper with steady heavy traffic.', cap: assumed(10000, 10000, 'instance', { ms: 3 }) },
  appwrite: { use: 'An open backend for apps: logins, data, files and functions, hosted by you or them.', concurrency: 'A group of containers; add workers for functions and mail.', tips: ['Set permissions for each collection.', 'Create indexes for every query.', 'Use server keys only on servers.'], services: 'Its functions react to events; keep larger logic in your own service.', cap: assumed(300, 100, 'core', { ms: 15 }) },
  convex: { use: 'Realtime apps in TypeScript where queries update by themselves.', concurrency: 'Functions are transactions; conflicts are retried for you.', tips: ['Use withIndex and not filter for large tables.', 'Keep functions short; use actions for outside calls.', 'Check arguments with validators.'], services: 'Best as the one backend of an app; others call it through HTTP actions.', cap: assumed(1000, 500, 'instance', { ms: 15 }) },
  pocketbase: { use: 'A whole backend in one file: database, logins, files and admin page.', concurrency: 'SQLite inside: many readers and one writer, on one server.', tips: ['Set API rules for every collection.', 'Pass skipTotal=1 to lists that do not need the count.', 'Back up pb_data.'], services: 'Fine for small products. It runs on one server, so it grows with a bigger machine and not with more copies.', cap: assumed(5000, 500, 'instance', { ms: 1 }) }
}

const NGINX = { source: 'NGINX blog', url: 'https://blog.nginx.org/blog/testing-the-performance-of-nginx-and-nginx-plus-web-servers' }
export interface ProxyNote extends ServiceNote { id: 'nginx' | 'caddy' | 'traefik' | 'apache'; name: string }
export const PROXIES: ProxyNote[] = [
  {
    id: 'nginx', name: 'NGINX', use: 'The standard front door: TLS, static files, load balancing and caching with very little memory.',
    concurrency: 'One event loop per core, each holding thousands of connections. Slow clients cost almost nothing, so your app never waits for them.',
    tips: ['Reuse connections to your app with keepalive in the upstream block.', 'Set proxy_read_timeout and client_max_body_size.', 'Turn on gzip or brotli for text.', 'Send long-lived cache headers for hashed files.', 'Limit logins with limit_req.'],
    services: 'Routes by path or host to each service. For many changing services, Traefik or a Kubernetes ingress saves work.',
    figures: [{ value: '145,551/s', label: 'empty responses on 1 core over HTTP', ...NGINX }, { value: '74,091/s', label: '1 KB files on 1 core', ...NGINX }, { value: '1.32M/s', label: '1 KB files on 32 cores', ...NGINX }],
    cap: { r: 37000, w: 37000, per: 'core', basis: 'published', ms: 0.05, why: 'Half of the 74,091 one-kilobyte files per second and core that NGINX published, because a proxy also talks to your app.' }
  },
  {
    id: 'caddy', name: 'Caddy', use: 'HTTPS that sets itself up, with a configuration of a few lines.',
    concurrency: 'Written in Go: one goroutine per request over all cores.',
    tips: ['Point the domain at the server and certificates arrive by themselves.', 'Keep the /data folder; it holds the certificates.', 'Use encode zstd gzip.', 'Add health checks in reverse_proxy.'],
    services: 'reverse_proxy takes several addresses and balances between them.', cap: assumed(15000, 15000, 'core', { ms: 0.1 })
  },
  {
    id: 'traefik', name: 'Traefik', use: 'Containers that come and go: it finds them by their labels.',
    concurrency: 'Written in Go: one goroutine per request over all cores.',
    tips: ['Set exposedByDefault=false so nothing is public by accident.', 'Protect the dashboard.', 'Mount the Docker socket read-only or through a socket proxy.', 'Use middlewares for limits, retries and headers.'],
    services: 'New services appear without editing the proxy, a good fit for microservices in Docker or Kubernetes.', cap: assumed(12000, 12000, 'core', { ms: 0.1 })
  },
  {
    id: 'apache', name: 'Apache httpd', use: 'Classic hosting, .htaccess files and a module for almost anything.',
    concurrency: 'Use the event module: threads handle requests while idle connections wait outside. The old prefork module needs one process per connection.',
    tips: ['Use mpm_event with PHP-FPM, not mod_php.', 'Turn .htaccess off (AllowOverride None) when you can; it is read on each request.', 'Load only the modules you use.'],
    services: 'Works as a proxy with mod_proxy. For many services the others are easier.', cap: assumed(8000, 8000, 'core', { ms: 0.1 })
  }
]
