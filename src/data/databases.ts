import { DatabaseOption, DatabaseType } from '../types'

export const MESSAGING_CATEGORIES = ['cache', 'message-broker'] as const

/** Postgres-compatible images: same credentials, `postgresql://` URL, pg_isready and admin UIs. */
export const POSTGRES_FAMILY: DatabaseType[] = ['postgres', 'timescaledb', 'pgvector']
export const isPostgresFamily = (type: DatabaseType) => POSTGRES_FAMILY.includes(type)
/** Redis-protocol caches: `redis://` URL, REDIS_URL and the Redis client examples. */
export const REDIS_FAMILY: DatabaseType[] = ['redis', 'valkey', 'dragonfly']
export const isRedisFamily = (type: DatabaseType) => REDIS_FAMILY.includes(type)

export const DATABASE_CATALOG: DatabaseOption[] = [
  {
    id: 'sqlite',
    name: 'SQLite (Embedded / Shared File)',
    defaultPort: 0,
    category: 'embedded',
    description: 'Zero-config embedded relational database with ACID compliance. Ideal for local dev, microservices, and lightweight backends.',
    imageTag: 'keinos/sqlite3:latest',
    healthcheckCmd: 'sqlite3 /infra/sqlite/data.db "SELECT 1;"',
    badgeColor: 'bg-sky-500/20 text-sky-300 border-sky-500/40'
  },
  {
    id: 'postgres',
    name: 'PostgreSQL 16',
    defaultPort: 5432,
    category: 'relational',
    description: 'World’s most advanced open source relational database with JSONB and GIS support.',
    imageTag: 'postgres:16-alpine',
    healthcheckCmd: 'pg_isready -U $$POSTGRES_USER -d $$POSTGRES_DB',
    badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40'
  },
  {
    id: 'mysql',
    name: 'MySQL 8.4 LTS',
    defaultPort: 3306,
    category: 'relational',
    description: 'Fast and reliable relational database standard for web applications.',
    imageTag: 'mysql:8.4',
    healthcheckCmd: 'mysqladmin ping -h localhost',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
  },
  {
    id: 'mariadb',
    name: 'MariaDB 11',
    defaultPort: 3307,
    category: 'relational',
    description: 'High-performance drop-in MySQL replacement with advanced storage engines.',
    imageTag: 'mariadb:11',
    healthcheckCmd: 'mariadb-admin ping -h localhost',
    badgeColor: 'bg-amber-600/20 text-amber-400 border-amber-600/40'
  },
  {
    id: 'mongodb',
    name: 'MongoDB 7',
    defaultPort: 27017,
    category: 'document',
    description: 'Document-oriented NoSQL database for flexible and dynamic schema designs.',
    isHeavyMemory: true,
    imageTag: 'mongo:7.0',
    healthcheckCmd: 'mongosh --eval "db.runCommand({ping:1})"',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  },
  {
    id: 'redis',
    name: 'Redis 7 (Alpine)',
    defaultPort: 6379,
    category: 'cache',
    description: 'In-memory data store for ultra-fast caching, pub/sub messaging, and sessions.',
    imageTag: 'redis:7.2-alpine',
    healthcheckCmd: 'redis-cli ping',
    badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40'
  },
  {
    id: 'valkey',
    name: 'Valkey 8 (Linux Foundation)',
    defaultPort: 6380,
    category: 'cache',
    description: 'High-performance, community-driven open source key-value datastore & drop-in Redis alternative backed by Linux Foundation.',
    imageTag: 'valkey/valkey:8.0-alpine',
    healthcheckCmd: 'valkey-cli ping',
    badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/40'
  },
  {
    id: 'clickhouse',
    name: 'ClickHouse OLAP',
    defaultPort: 8123,
    category: 'olap',
    description: 'Column-oriented DBMS for real-time analytical reporting and massive datasets.',
    isHeavyMemory: true,
    imageTag: 'clickhouse/clickhouse-server:24.3-alpine',
    healthcheckCmd: 'wget --no-verbose --tries=1 --spider http://localhost:8123/ping || exit 1',
    badgeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40'
  },
  {
    id: 'surrealdb',
    name: 'SurrealDB v2',
    defaultPort: 8000,
    category: 'document',
    description: 'Next-gen multi-model cloud database (relational, document, graph) with GraphQL.',
    imageTag: 'surrealdb/surrealdb:v2.0',
    healthcheckCmd: 'curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/health',
    badgeColor: 'bg-pink-500/20 text-pink-300 border-pink-500/40'
  },
  {
    id: 'neo4j',
    name: 'Neo4j Graph Database',
    defaultPort: 7474,
    category: 'graph',
    description: 'Native graph database engine with Cypher query language and graph analytics.',
    isHeavyMemory: true,
    imageTag: 'neo4j:5.19',
    healthcheckCmd: 'cypher-shell "RETURN 1"',
    badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
  },
  {
    id: 'qdrant',
    name: 'Qdrant Vector DB (AI & Embeddings)',
    defaultPort: 6333,
    category: 'vector',
    description: 'High-performance vector search engine & database for AI embeddings, semantic search, and RAG pipelines.',
    imageTag: 'qdrant/qdrant:v1.9.0',
    healthcheckCmd: 'bash -c "</dev/tcp/localhost/6333"',
    badgeColor: 'bg-red-500/20 text-red-300 border-red-500/40'
  },
  {
    id: 'meilisearch',
    name: 'Meilisearch (Instant Full-Text)',
    defaultPort: 7700,
    category: 'search',
    description: 'Ultra-fast, typo-tolerant full-text search engine with intuitive REST API and instant faceted filtering.',
    imageTag: 'getmeili/meilisearch:v1.8',
    healthcheckCmd: 'curl -f http://localhost:7700/health',
    badgeColor: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40'
  },
  {
    id: 'minio',
    name: 'MinIO (S3-Compatible Object Store)',
    defaultPort: 9000,
    category: 'storage',
    description: 'High-performance distributed S3 object storage suite with integrated web management console on :9001.',
    imageTag: 'cgr.dev/chainguard/minio:latest',
    healthcheckCmd: 'curl -f http://localhost:9000/minio/health/live',
    badgeColor: 'bg-rose-600/20 text-rose-300 border-rose-600/40'
  },
  {
    id: 'scylladb',
    name: 'ScyllaDB (Ultra-Fast Cassandra)',
    defaultPort: 9042,
    category: 'relational',
    description: 'C++ rewrite of Apache Cassandra delivering sub-millisecond p99 latencies for high-throughput distributed NoSQL.',
    isHeavyMemory: true,
    imageTag: 'scylladb/scylla:5.4',
    healthcheckCmd: 'nodetool status | grep -q "UN"',
    badgeColor: 'bg-sky-600/20 text-sky-300 border-sky-600/40'
  },
  {
    id: 'rabbitmq',
    name: 'RabbitMQ (Message Broker + GUI)',
    defaultPort: 5672,
    category: 'message-broker',
    description: 'Battle-tested AMQP message broker with web management dashboard on :15672 for event-driven decoupled systems.',
    imageTag: 'rabbitmq:3-management-alpine',
    healthcheckCmd: 'rabbitmq-diagnostics check_running',
    badgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/40'
  },
  {
    id: 'kafka',
    name: 'Apache Kafka (Event Streaming / KRaft)',
    defaultPort: 9092,
    category: 'message-broker',
    description: 'Distributed event streaming platform for high-throughput pub/sub, real-time analytics, and event-driven microservices.',
    imageTag: 'apache/kafka:3.7.0',
    healthcheckCmd: '/opt/kafka/bin/kafka-broker-api-versions.sh --bootstrap-server localhost:29092',
    badgeColor: 'bg-indigo-600/20 text-indigo-300 border-indigo-600/40'
  },

  {
    id: 'memcached',
    name: 'Memcached (Distributed Cache)',
    defaultPort: 11211,
    category: 'cache',
    description: 'Simple, very fast in-memory key-value cache for session and query caching.',
    imageTag: 'memcached:1.6-alpine',
    healthcheckCmd: 'echo stats | nc -w 1 localhost 11211',
    badgeColor: 'bg-lime-500/20 text-lime-300 border-lime-500/40'
  },
  {
    id: 'mosquitto',
    name: 'Eclipse Mosquitto (MQTT Broker)',
    defaultPort: 1883,
    category: 'message-broker',
    description: 'Lightweight MQTT broker for IoT devices and telemetry, with WebSockets on :9001.',
    imageTag: 'eclipse-mosquitto:2',
    healthcheckCmd: 'mosquitto_sub -t $SYS/# -C 1 -W 3',
    badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40'
  },
  {
    id: 'redpanda',
    name: 'Redpanda (Kafka API, no JVM)',
    defaultPort: 19092,
    category: 'message-broker',
    description: 'Kafka-compatible streaming platform in a single binary, with the Kafka API on :19092 and an admin API on :9644.',
    imageTag: 'redpandadata/redpanda:v24.2.7',
    healthcheckCmd: 'rpk cluster health',
    badgeColor: 'bg-red-600/20 text-red-300 border-red-600/40'
  },
  {
    id: 'cockroachdb',
    name: 'CockroachDB (Distributed SQL)',
    defaultPort: 26257,
    category: 'relational',
    description: 'PostgreSQL-compatible distributed SQL database, single insecure node for development, with a console on :8080.',
    isHeavyMemory: true,
    imageTag: 'cockroachdb/cockroach:v24.2.4',
    healthcheckCmd: 'curl -f http://localhost:8080/health?ready=1',
    badgeColor: 'bg-violet-500/20 text-violet-300 border-violet-500/40'
  },
  {
    id: 'opensearch',
    name: 'OpenSearch (Search & Analytics)',
    defaultPort: 9200,
    category: 'search',
    description: 'Open source fork of Elasticsearch for full-text search, logs and analytics. Single node, security plugin disabled for development.',
    isHeavyMemory: true,
    imageTag: 'opensearchproject/opensearch:2.17.1',
    healthcheckCmd: 'curl -f http://localhost:9200/_cluster/health',
    badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40'
  },
  {
    id: 'influxdb',
    name: 'InfluxDB 2 (Time Series)',
    defaultPort: 8086,
    category: 'olap',
    description: 'Time series database for metrics, sensor data and events, with a built-in UI and token auth.',
    imageTag: 'influxdb:2.7-alpine',
    healthcheckCmd: 'curl -f http://127.0.0.1:8086/health',
    badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
  },
  {
    id: 'nats',
    name: 'NATS (JetStream Messaging)',
    defaultPort: 4222,
    category: 'message-broker',
    description: 'Lightweight, high-performance messaging system with JetStream persistence and a monitoring endpoint on :8222.',
    imageTag: 'nats:2-alpine',
    healthcheckCmd: 'wget -q --spider http://localhost:8222/healthz',
    badgeColor: 'bg-green-600/20 text-green-300 border-green-600/40'
  },

  // ─── Cloud & BaaS Providers ────────────────────────────────────────

  {
    id: 'timescaledb',
    name: 'TimescaleDB (Postgres Time Series)',
    defaultPort: 5433,
    containerPort: 5432,
    category: 'olap',
    description: 'PostgreSQL with hypertables, continuous aggregates and compression for time-series data. Same SQL, drivers and admin UIs as Postgres.',
    imageTag: 'timescale/timescaledb:latest-pg17',
    healthcheckCmd: 'pg_isready',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
  },
  {
    id: 'pgvector',
    name: 'pgvector (Postgres + Vector Search)',
    defaultPort: 5434,
    containerPort: 5432,
    category: 'vector',
    description: 'PostgreSQL 17 with the pgvector extension for embeddings and similarity search next to your relational data.',
    imageTag: 'pgvector/pgvector:pg17',
    healthcheckCmd: 'pg_isready',
    badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
  },
  {
    id: 'dragonfly',
    name: 'Dragonfly (Redis-Compatible)',
    defaultPort: 6380,
    containerPort: 6379,
    category: 'cache',
    description: 'Multi-threaded, Redis- and Memcached-compatible in-memory store. Drop-in for Redis clients via REDIS_URL.',
    imageTag: 'docker.dragonflydb.io/dragonflydb/dragonfly:latest',
    healthcheckCmd: 'healthcheck.sh',
    badgeColor: 'bg-violet-500/20 text-violet-300 border-violet-500/40'
  },
  {
    id: 'keycloak',
    name: 'Keycloak (OIDC / SSO)',
    defaultPort: 8085,
    containerPort: 8080,
    category: 'auth',
    description: 'Open-source identity provider. LazyStack imports a realm with one OIDC client per app and a dev/dev user, and gives apps OIDC_ISSUER_URL and OIDC_CLIENT_ID.',
    isHeavyMemory: true,
    imageTag: 'quay.io/keycloak/keycloak:26.4',
    healthcheckCmd: 'GET :9000/health/ready',
    badgeColor: 'bg-sky-600/20 text-sky-300 border-sky-600/40'
  },
  {
    id: 'mailpit',
    name: 'Mailpit (Dev SMTP + Inbox)',
    defaultPort: 1025,
    category: 'devtools',
    description: 'Catches every email your apps send over SMTP and shows it in a web inbox on :8025. Apps get SMTP_HOST, SMTP_PORT and SMTP_URL.',
    imageTag: 'axllent/mailpit:latest',
    healthcheckCmd: '/mailpit readyz',
    badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/40'
  },
  {
    id: 'localstack',
    name: 'LocalStack (AWS Emulator)',
    defaultPort: 4566,
    category: 'devtools',
    description: 'Emulates S3, SQS, SNS, DynamoDB, Lambda and more on one port. Apps get AWS_ENDPOINT_URL and test credentials.',
    isHeavyMemory: true,
    imageTag: 'localstack/localstack:4',
    healthcheckCmd: 'GET /_localstack/health',
    badgeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40'
  },
  {
    id: 'dynamodb-local',
    name: 'DynamoDB Local',
    defaultPort: 8004,
    containerPort: 8000,
    category: 'key-value',
    description: "Amazon's official local DynamoDB (in-memory). Apps get DYNAMODB_ENDPOINT and dummy AWS credentials.",
    imageTag: 'amazon/dynamodb-local:latest',
    healthcheckCmd: 'curl http://127.0.0.1:8000',
    badgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/40'
  },
  {
    id: 'seaweedfs',
    name: 'SeaweedFS (S3-Compatible Storage)',
    defaultPort: 8333,
    category: 'storage',
    description: 'Apache-2.0 distributed file and object store with an S3 API on :8333. Apps get S3_ENDPOINT and AWS-style keys.',
    imageTag: 'chrislusf/seaweedfs:latest',
    healthcheckCmd: 'GET /healthz',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  },
  {
    id: 'typesense',
    name: 'Typesense (Typo-Tolerant Search)',
    defaultPort: 8108,
    category: 'search',
    description: 'Fast, typo-tolerant search engine with a simple API. Apps get TYPESENSE_URL and TYPESENSE_API_KEY.',
    imageTag: 'typesense/typesense:29.0',
    healthcheckCmd: 'GET /health',
    badgeColor: 'bg-pink-500/20 text-pink-300 border-pink-500/40'
  },
  {
    id: 'elasticsearch',
    name: 'Elasticsearch 9 (Single Node)',
    defaultPort: 9201,
    containerPort: 9200,
    category: 'search',
    description: 'Elasticsearch in single-node dev mode with security off and a 512 MB heap. Apps get ELASTICSEARCH_URL.',
    isHeavyMemory: true,
    imageTag: 'docker.elastic.co/elasticsearch/elasticsearch:9.2.0',
    healthcheckCmd: 'GET /_cluster/health',
    badgeColor: 'bg-yellow-600/20 text-yellow-300 border-yellow-600/40'
  },
  {
    id: 'otel-lgtm',
    name: 'Grafana LGTM (OpenTelemetry)',
    defaultPort: 4318,
    category: 'observability',
    description: 'One container with an OpenTelemetry collector, Grafana (:3300), Loki, Tempo and Prometheus. Apps get OTEL_EXPORTER_OTLP_ENDPOINT and OTEL_SERVICE_NAME.',
    isHeavyMemory: true,
    imageTag: 'grafana/otel-lgtm:latest',
    healthcheckCmd: 'GET :3000/api/health',
    badgeColor: 'bg-orange-600/20 text-orange-300 border-orange-600/40'
  },
  {
    id: 'ollama',
    name: 'Ollama (Local LLMs)',
    defaultPort: 11434,
    category: 'ai',
    description: 'Runs open models (Llama, Qwen, Mistral, Gemma) locally behind an HTTP API. Pull a model with `docker compose exec ollama ollama pull <model>`. Apps get OLLAMA_HOST.',
    isHeavyMemory: true,
    imageTag: 'ollama/ollama:latest',
    healthcheckCmd: 'ollama list',
    badgeColor: 'bg-zinc-500/20 text-zinc-200 border-zinc-500/40'
  },
  {
    id: 'temporal',
    name: 'Temporal (Durable Workflows)',
    defaultPort: 7233,
    category: 'workflow',
    description: 'Temporal dev server with its web UI on :8233, for durable workflows and background jobs. Apps get TEMPORAL_ADDRESS.',
    imageTag: 'temporalio/temporal:latest',
    healthcheckCmd: 'temporal operator cluster health',
    badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40'
  },
  {
    id: 'firebase-emulator',
    name: 'Firebase Emulator Suite (local)',
    defaultPort: 4000,
    category: 'baas',
    description: 'Firebase Auth, Firestore and Cloud Storage emulators with the Emulator UI on :4000. Runs offline under a demo- project, so no Google account is needed. Apps get FIRESTORE_EMULATOR_HOST and friends, which the Firebase SDKs pick up.',
    isHeavyMemory: true,
    healthcheckCmd: 'wget -q -O /dev/null http://127.0.0.1:4000/',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
  },
  {
    id: 'supabase-local',
    name: 'Supabase (local, via CLI)',
    defaultPort: 54321,
    category: 'baas',
    description: 'The full Supabase stack on your machine through the Supabase CLI: Postgres, Auth, REST, Realtime, Storage and Studio on :54323. LazyStack writes supabase/config.toml and starts it with the dev command; apps get SUPABASE_URL and the local keys.',
    cliManaged: true,
    isHeavyMemory: true,
    sdkPackages: {
      npm: '@supabase/supabase-js',
      pip: 'supabase',
      go: 'github.com/supabase-community/supabase-go',
      nuget: 'Supabase',
      composer: 'supabase/supabase-php'
    },
    envVars: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],
    docsUrl: 'https://supabase.com/docs/guides/local-development',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  },
  {
    id: 'supabase',
    name: 'Supabase (Postgres + Auth + Realtime)',
    defaultPort: 0,
    category: 'baas',
    description: 'Open-source Firebase alternative with managed Postgres, real-time subscriptions, authentication, edge functions, and S3-compatible storage.',
    isCloud: true,
    sdkPackages: {
      npm: '@supabase/supabase-js',
      pip: 'supabase',
      go: 'github.com/supabase-community/supabase-go',
      cargo: 'postgrest-rs',
      nuget: 'Supabase',
      composer: 'supabase/supabase-php'
    },
    envVars: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],
    docsUrl: 'https://supabase.com/dashboard',
    badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  },
  {
    id: 'firebase',
    name: 'Firebase (Firestore + Auth + Storage)',
    defaultPort: 0,
    category: 'baas',
    description: 'Google\'s app development platform with Firestore NoSQL database, Authentication, Cloud Storage, Hosting, and Cloud Functions.',
    isCloud: true,
    sdkPackages: {
      npm: 'firebase firebase-admin',
      pip: 'firebase-admin',
      go: 'firebase.google.com/go/v4',
      nuget: 'FirebaseAdmin',
      composer: 'kreait/firebase-php'
    },
    envVars: ['FIREBASE_PROJECT_ID', 'FIREBASE_API_KEY', 'FIREBASE_AUTH_DOMAIN', 'FIREBASE_STORAGE_BUCKET'],
    docsUrl: 'https://console.firebase.google.com',
    badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
  },
  {
    id: 'planetscale',
    name: 'PlanetScale (Serverless MySQL)',
    defaultPort: 0,
    category: 'cloud-db',
    description: 'Serverless MySQL platform built on Vitess with branching, non-blocking schema changes, and unlimited scale.',
    isCloud: true,
    sdkPackages: {
      npm: '@planetscale/database',
      pip: 'planetscale-connector-python',
      go: 'github.com/planetscale/planetscale-go'
    },
    envVars: ['DATABASE_URL'],
    docsUrl: 'https://app.planetscale.com',
    badgeColor: 'bg-slate-400/20 text-slate-200 border-slate-400/40'
  },
  {
    id: 'neon',
    name: 'Neon (Serverless Postgres)',
    defaultPort: 0,
    category: 'cloud-db',
    description: 'Serverless Postgres with autoscaling, branching, and bottomless storage. Scale to zero when inactive.',
    isCloud: true,
    sdkPackages: {
      npm: '@neondatabase/serverless',
      pip: 'psycopg2-binary',
      go: 'github.com/jackc/pgx/v5'
    },
    envVars: ['DATABASE_URL', 'NEON_DATABASE_URL'],
    docsUrl: 'https://console.neon.tech',
    badgeColor: 'bg-green-400/20 text-green-300 border-green-400/40'
  },
  {
    id: 'turso',
    name: 'Turso (Edge SQLite / libSQL)',
    defaultPort: 0,
    category: 'cloud-db',
    description: 'Edge-hosted SQLite-compatible database built on libSQL with multi-region replication and embedded replicas.',
    isCloud: true,
    sdkPackages: {
      npm: '@libsql/client',
      pip: 'libsql-experimental',
      go: 'github.com/tursodatabase/libsql-client-go',
      cargo: 'libsql'
    },
    envVars: ['TURSO_DATABASE_URL', 'TURSO_AUTH_TOKEN'],
    docsUrl: 'https://turso.tech/app',
    badgeColor: 'bg-teal-400/20 text-teal-300 border-teal-400/40'
  },
  {
    id: 'upstash',
    name: 'Upstash (Serverless Redis + Kafka)',
    defaultPort: 0,
    category: 'cloud-db',
    description: 'Serverless Redis and Kafka with per-request pricing, REST API, and global replication. Perfect for edge functions.',
    isCloud: true,
    sdkPackages: {
      npm: '@upstash/redis @upstash/ratelimit',
      pip: 'upstash-redis',
      go: 'github.com/upstash/redis-go'
    },
    envVars: ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
    docsUrl: 'https://console.upstash.com',
    badgeColor: 'bg-red-400/20 text-red-300 border-red-400/40'
  },
  {
    id: 'appwrite',
    name: 'Appwrite (Open-Source BaaS)',
    defaultPort: 0,
    category: 'baas',
    description: 'Self-hosted or cloud backend server with databases, auth, functions, storage, and real-time events out of the box.',
    isCloud: true,
    sdkPackages: {
      npm: 'appwrite node-appwrite',
      pip: 'appwrite',
      go: 'github.com/appwrite/sdk-for-go',
      composer: 'appwrite/appwrite'
    },
    envVars: ['APPWRITE_ENDPOINT', 'APPWRITE_PROJECT_ID', 'APPWRITE_API_KEY'],
    docsUrl: 'https://cloud.appwrite.io',
    badgeColor: 'bg-pink-500/20 text-pink-300 border-pink-500/40'
  },
  {
    id: 'convex',
    name: 'Convex (Reactive Backend)',
    defaultPort: 0,
    category: 'baas',
    description: 'Full-stack TypeScript backend with real-time reactive queries, serverless functions, file storage, and automatic caching.',
    isCloud: true,
    sdkPackages: {
      npm: 'convex'
    },
    envVars: ['CONVEX_URL', 'CONVEX_DEPLOY_KEY'],
    docsUrl: 'https://dashboard.convex.dev',
    badgeColor: 'bg-violet-500/20 text-violet-300 border-violet-500/40'
  },
  {
    id: 'pocketbase',
    name: 'Pocketbase (Single-Binary BaaS)',
    defaultPort: 8090,
    category: 'baas',
    description: 'Open-source backend in a single Go binary: embedded SQLite database, real-time subscriptions, auth, file storage, and admin dashboard.',
    imageTag: 'ghcr.io/muchobien/pocketbase:latest',
    healthcheckCmd: 'wget --no-verbose --tries=1 --spider http://localhost:8090/api/health || exit 1',
    sdkPackages: {
      npm: 'pocketbase',
      pip: 'pocketbase'
    },
    envVars: ['POCKETBASE_URL'],
    docsUrl: 'https://pocketbase.io/docs',
    badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
  }
]
