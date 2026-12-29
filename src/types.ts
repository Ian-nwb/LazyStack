export type AppRole = 'frontend' | 'backend' | 'fullstack' | 'worker' | 'desktop-mobile' | 'static-site' | 'other'

export type RunMode = 'docker' | 'host'

export type LanguageFlavor = 'typescript' | 'javascript'

export type TechCategory = 
  | 'systems'
  | 'frontend'
  | 'backend'
  | 'fullstack'
  | 'mobile-desktop'
  | 'scripting'

export interface TechRequirement {
  /** Binary name to check in PATH (e.g. 'node', 'go', 'cargo') */
  binary: string
  /** Human-readable label */
  label: string
  /** Install hint or URL */
  installHint?: string
}

export interface TechItem {
  id: string
  name: string
  language: string
  category: TechCategory
  role: AppRole
  defaultPort: number
  description: string
  badgeColor: string
  iconName?: string
  isHighlighted?: boolean
  supportsFlavor?: boolean
  /** Marks non-production or exploratory templates (e.g. bare-metal NASM) */
  experimental?: boolean
  /** Pre-requisite runtimes / package managers that must be installed on host */
  requires?: TechRequirement[]
  /** Desktop/mobile/hosted apps that run on the host only and never get a Docker service */
  hostOnly?: boolean
  /** Targets phones and tablets (iOS, Android). The picker shows these under Mobile instead of Desktop. */
  mobile?: boolean
  /** Builds to plain files (HTML/JS/CSS) that a CDN can serve without a server process. */
  staticOutput?: boolean
  /** Has an official adapter or runtime for serverless/edge platforms (Vercel, Netlify, Cloudflare, Lambda). */
  serverlessAdapter?: boolean
}

/**
 * Where an app runs. `local` (the default when a blueprint omits it) means the project only runs
 * on this machine; the other ten are deploy targets the hosting planner can suggest.
 */
export type HostingType =
  | 'local'
  | 'static'
  | 'serverless'
  | 'baas'
  | 'paas'
  | 'self-hosted-paas'
  | 'containers'
  | 'kubernetes'
  | 'cloud-vm'
  | 'vps'
  | 'bare-metal'

export interface CartApp {
  id: string
  folderName: string
  role: AppRole
  techId: string
  port: number
  runMode: RunMode
  routePrefix: string
  flavor?: LanguageFlavor
  starterProfile?: 'minimal' | 'api-service'
  connections?: ServiceConnection[]
  healthCheck?: AppHealthCheck
  testingTools?: string[]
  customTestingTools?: CustomTestingTool[]
  /** The user's own variables, written to the app's .env. Values never reach lazystack.json or share codes. */
  environment?: AppVariable[]
  /** Chosen hosting. Absent means `local`; the hosting planner's suggestion is advice only. */
  hosting?: HostingType
}

export interface AppVariable {
  name: string
  value: string
}

export interface ServiceConnection {
  targetAppId: string
  envVar: string
  protocol: 'http' | 'https' | 'grpc' | 'custom'
  customUrl?: string
}

export interface AppHealthCheck {
  enabled: boolean
  type: 'http' | 'command'
  path?: string
  command?: string
  intervalSeconds: number
  timeoutSeconds: number
  retries: number
  startPeriodSeconds: number
}

export interface CustomTestingTool {
  name: string
  packageName?: string
}

export type DatabaseType = 
  | 'sqlite'
  | 'postgres'
  | 'mysql'
  | 'mariadb'
  | 'mongodb'
  | 'redis'
  | 'valkey'
  | 'clickhouse'
  | 'surrealdb'
  | 'neo4j'
  | 'qdrant'
  | 'meilisearch'
  | 'minio'
  | 'scylladb'
  | 'rabbitmq'
  | 'kafka'
  | 'nats'
  | 'memcached'
  | 'mosquitto'
  | 'redpanda'
  | 'cockroachdb'
  | 'opensearch'
  | 'influxdb'
  | 'timescaledb'
  | 'pgvector'
  | 'dragonfly'
  // Developer services (2.0)
  | 'keycloak'
  | 'mailpit'
  | 'localstack'
  | 'otel-lgtm'
  | 'ollama'
  | 'typesense'
  | 'elasticsearch'
  | 'dynamodb-local'
  | 'seaweedfs'
  | 'temporal'
  | 'firebase-emulator'
  | 'supabase-local'
  // Cloud & BaaS providers
  | 'supabase'
  | 'firebase'
  | 'planetscale'
  | 'neon'
  | 'turso'
  | 'upstash'
  | 'appwrite'
  | 'convex'
  | 'pocketbase'

export type DatabaseAdminUi = 'adminer' | 'pgadmin' | 'phpmyadmin' | 'mongo-express' | 'redis-commander' | 'kafka-ui' | 'nats-nui' | 'prisma-studio'

export interface DatabaseOption {
  id: DatabaseType
  name: string
  defaultPort: number
  category: 'relational' | 'document' | 'key-value' | 'cache' | 'olap' | 'graph' | 'embedded' | 'vector' | 'search' | 'storage' | 'message-broker' | 'auth' | 'devtools' | 'observability' | 'ai' | 'workflow' | 'baas' | 'cloud-db'
  /** Port the service listens on inside its container when it differs from the default host port. */
  containerPort?: number
  description: string
  isHeavyMemory?: boolean
  imageTag?: string
  healthcheckCmd?: string
  /** True for managed cloud services that don't need Docker containers */
  isCloud?: boolean
  /** Runs locally through its own CLI (which manages its containers), not as a Compose service. */
  cliManaged?: boolean
  /** SDK packages per ecosystem — keys: npm, pip, go, cargo, nuget, composer, etc. */
  sdkPackages?: Record<string, string>
  /** Required environment variables for this service */
  envVars?: string[]
  /** URL to the provider's dashboard or docs */
  docsUrl?: string
  badgeColor?: string
}

export interface SelectedDatabase {
  id?: string                  // Unique instance identifier (e.g. 'inst-postgres-1', 'auth-db')
  type: DatabaseType
  enabled: boolean
  port: number
  customName?: string          // e.g. 'Auth Service DB', 'Orders DB'
  assignedAppId?: string       // ID of the microservice app it is assigned to, or 'global'
  databaseName?: string        // Custom DB name (e.g. 'auth_db', 'orders_db')
  username?: string            // Database login name; secret password is generated into .env
  adminUi?: DatabaseAdminUi    // Optional database-specific web administration UI
  adminUiPort?: number         // Local port for the selected admin UI
  sqliteStorage?: 'shared-volume' | 'app-local' | 'litestream'
}

export type ArchitecturePreset =
  | 'monorepo'             // apps/, packages/, infra/
  | 'microservices'        // services/, shared/, infra/, gateway/
  | 'domain-driven'        // domains/<domain>/, core/, infra/
  | 'polyglot'             // backend/services/, frontend/clients/, deploy/
  | 'modular-monolith'     // modules/<feature>/, libs/, infra/
  | 'hexagonal'            // services/, adapters/, core/, infra/
  | 'serverless'           // functions/, web/, infra/
  | 'event-driven'         // services/, consumers/, events/contracts/
  | 'data-platform'        // pipelines/, schemas/, analytics apps/
  | 'ai-ml-platform'       // models/, agents/, services/inference, pipelines/eval
  | 'clean-architecture'   // domain/, usecases/, adapters/, services/
  | 'cqrs'                 // services/commands, services/projections, events/
  | 'jamstack-edge'        // sites/, edge/workers, deploy/
  | 'mobile-crossplatform' // apps/mobile, apps/web, apps/desktop, packages/ui
  | 'custom'               // User custom paths

export type DatabaseIsolationMode =
  | 'service-isolated'   // Database-per-Service: db/ folder inside each service + service-scoped env
  | 'centralized'        // Centralized: all databases declared in root infra/
  | 'hybrid'             // Service-isolated relational DBs + shared caches/brokers

export interface FolderStructureConfig {
  preset: ArchitecturePreset
  isCustom: boolean
  appsDir: string         // e.g. 'apps', 'services', 'domains', 'backend/services'
  appDirectories?: Partial<Record<AppRole, string>>
  infraDir: string        // e.g. 'infra', 'deploy'
  packagesDir: string     // e.g. 'packages', 'shared', 'libs', 'core'
  docsDir: string         // e.g. 'docs'
  scriptsDir: string      // e.g. 'scripts'
  databaseIsolation: DatabaseIsolationMode
  customAppPaths?: Record<string, string> // Map appId -> custom relative directory
  customFolders?: string[]  // Additional root-level directories to create
}

export type ProxyType = 'nginx' | 'apache' | 'caddy' | 'traefik' | 'none'

export interface ProxyConfig {
  type: ProxyType
  httpPort: number
}

export interface ScaffoldExtras {
  /** Terraform / OpenTofu AWS ECS configs (infra/terraform/) */
  terraform?: boolean
  /** Kubernetes manifests and Helm chart (infra/k8s/, infra/helm/) */
  kubernetes?: boolean
  /** Fly.io (fly.toml) and Render (render.yaml) configs */
  paas?: boolean
  /** GitHub Actions (.github/workflows/) and GitLab CI (.gitlab-ci.yml) */
  ci?: boolean
  /** Devcontainer, mise.toml, lefthook.yml, renovate.json, .editorconfig */
  devTooling?: boolean
  /** VS Code workspace settings, launch configs, and extension recommendations (.vscode/) */
  vscode?: boolean
  /** Root healthcheck script (tests/healthcheck.sh) */
  healthcheck?: boolean
  /** Generated architecture and hosting docs (docs/architecture.md, docs/hosting.md) */
  docs?: boolean
}

export interface ProjectSettings {
  projectName: string
  parentDir: string
  targetDir: string
  proxy: ProxyConfig
  databases: SelectedDatabase[]
  apps: CartApp[]
  structureConfig?: FolderStructureConfig
  /** Whether to generate optional root JS workspace integration files. Defaults on for older blueprints. */
  useUnifiedWorkspace?: boolean
  /** Optional extra files to include (Terraform, K8s/Helm, PaaS, CI/CD, dev tooling, VS Code, healthcheck, docs). Omitted keys default to true. */
  extras?: ScaffoldExtras
  includeAdminGui?: boolean
  includeSharedPackage?: boolean
  /** Optional planner overlay (users, hosts, cities, positions, goals). Holds no secrets or variable values. */
  plan?: import('./planner/projectPlan').ProjectPlan
}
