import React, { createContext, useContext, useState } from 'react'

export type Lang = 'zh' | 'en'

const STORAGE_KEY = 'lazystack.lang'

export function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'zh') return saved
  } catch {
    // Ignore storage errors in restricted environments
  }
  return 'en'
}

export const TEXT = {
  zh: {
    openExisting: '打开已有项目',
    openExistingTitle: '打开已有项目目录以查看架构图并继续扩展',
    clearAll: '清空全部',
    switchToLight: '切换到浅色模式',
    switchToDark: '切换到深色模式',
    updateAvailable: (v: string) => `v${v} 可用`,
    updateTitle: (cur: string, latest: string) => `当前版本 ${cur}。点击打开发布页下载 v${latest}。`,
    tabCart: '应用栈',
    tabDatabases: '数据库',
    tabProxy: '反向代理',
    tabInspector: '蓝图',
    tabEnvironment: '环境检测',
    contractReady: '契约: 就绪',
    couldNotOpen: '无法打开项目：',
    reviewAndApply: '预览并应用更改',
    projectName: '项目名称',
    projectNamePlaceholder: '例如 my-monorepo 或 enterprise-platform',
    parentDir: '父目录',
    location: '路径',
    parentDirPlaceholder: '例如 C:\\Users\\YourName\\Projects 或 /home/user/Projects',
    browse: '浏览',
    destinationContract: '目标路径',
    readOnly: '只读',
    pathPreview: '路径预览...',
    invalidPath: '路径无效',
    emptyDir: '空目录',
    existingItems: (n: number) => `${n} 项`,
    newDir: '新建目录',
    checking: '检测中...',
    unifiedWorkspace: '统一工作区',
    on: '开启',
    off: '关闭',
    unifiedOnDesc: '为 JavaScript 应用和共享包添加根目录工作区文件；原生应用保留各自工具链。',
    unifiedOffDesc: '每个应用仅使用各自原生的项目文件和命令。',
    issues: (n: number) => `${n} 个问题：`,
    notice: '提示：',
    blueprintValidated: '蓝图校验通过：',
    blueprintSummary: (apps: number, dbs: number, proxy: string) => `${apps} 个应用，${dbs} 个数据库，${proxy} 网关`,
    autoFixPorts: '自动修复端口',
    useFreePorts: '使用空闲端口',
    checkPorts: '检查本机端口',
    checkingPorts: '检查中...',
    scaffoldMonorepo: '生成项目',
    noAppsWarning: '应用栈为空，请至少添加一个服务后再生成。',
    allPortsFree: '蓝图中的所有端口在本机均空闲。',
    cannotCheckPorts: '无法检测本机端口占用情况。',
    splashLoading: (n: number) => `正在加载 ${n} 个框架…`,
    // CartBuilder
    appServices: '应用服务',
    inStack: (n: number) => `已选 ${n} 个`,
    appServicesDesc: '自由组合多个前端、后端或后台服务，LazyStack 会按各框架规范检查本地依赖（npm、bun、composer、cargo 等）。',
    addServiceBtn: '添加服务 / 框架',
    presetsLabel: '预设方案：',
    stackEmpty: '应用栈为空',
    stackEmptyDesc: '选择语言和框架以开始构建你的多语言全栈项目。',
    browseTechs: '浏览技术栈',
    roleLabel: '角色',
    runModeLabel: '运行模式',
    portLabel: '端口',
    autoPort: '自动',
    prerequisites: '前置依赖：',
    installBtn: '安装',
    installingBtn: '安装中...',
    selectTechModalTitle: '选择技术 / 框架',
    selectTechModalDesc: '从可用框架中选择，系统会实时校验前置工具链（npm、bun、composer、cargo 等）。',
    searchTechPlaceholder: '搜索框架、语言或描述...',
    dialectLabel: '语言风味：',
    showingTechs: (n: number) => `共显示 ${n} 个技术栈`,
    closeBtn: '关闭',
    // DatabasePicker
    dbInfra: '数据库与基础设施',
    activeInstances: (n: number) => `${n} 个已启用实例`,
    dbInfraDesc: '配置自托管容器数据库（支持为单个微服务添加多个实例）或连接托管云服务。',
    autoHealthchecks: '自动健康检查',
    filterAll: '全部',
    filterSelfHosted: '自托管',
    filterMessaging: '消息与缓存',
    filterCloud: '云服务与 BaaS',
    // ProxyConfigurator
    proxyTitle: '反向代理网关',
    proxyDesc: '为所有服务配置统一入口路由，自动生成代理配置与端口映射。',
    selectGateway: '选择网关服务器',
    proxyPortTitle: '网关监听端口',
    proxyPortDesc: '代理在宿主机上监听的端口（例如 http://localhost:80）',
    // BlueprintInspector
    blueprintTitle: '架构蓝图与预览',
    blueprintDesc: '预览目录结构、Docker Compose、端口拓扑、托管建议与基础设施代码。',
    exportBlueprint: '导出蓝图',
    importBlueprint: '导入蓝图',
    // EnvironmentAuditor
    hostAuditTitle: '宿主机环境诊断',
    hostAuditAvailable: (installed: number, total: number) => `${installed} / ${total} 可用`,
    hostAuditDesc: '检测本机已安装的编译器（NASM、GCC、Zig）、运行时与 Docker 可用性。',
    reAuditHost: '重新检测',
    installedBadge: '已安装',
    missingBadge: '未安装'
  },
  en: {
    openExisting: 'Open Existing Project',
    openExistingTitle: 'Open an existing project folder to view its diagram and add to it',
    clearAll: 'Clear All',
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
    updateAvailable: (v: string) => `v${v} available`,
    updateTitle: (cur: string, latest: string) => `You have ${cur}. Open the v${latest} release page to download it.`,
    tabCart: 'App Stack',
    tabDatabases: 'Databases',
    tabProxy: 'Proxy',
    tabInspector: 'Blueprint',
    tabEnvironment: 'Host Auditor',
    contractReady: 'Contract: Ready',
    couldNotOpen: 'Could not open project: ',
    reviewAndApply: 'Review & Apply Changes',
    projectName: 'Project Name',
    projectNamePlaceholder: 'e.g. my-monorepo or enterprise-platform',
    parentDir: 'Parent Directory',
    location: 'Location',
    parentDirPlaceholder: 'e.g. C:\\Users\\YourName\\Projects or /home/user/Projects',
    browse: 'Browse',
    destinationContract: 'Destination Contract',
    readOnly: 'Read-Only',
    pathPreview: 'Path preview...',
    invalidPath: 'Invalid Path',
    emptyDir: 'Empty',
    existingItems: (n: number) => `${n} items`,
    newDir: 'New',
    checking: 'Checking...',
    unifiedWorkspace: 'Unified workspace',
    on: 'On',
    off: 'Off',
    unifiedOnDesc: 'Adds root workspace files for JavaScript apps and shared packages; native apps keep their own tools.',
    unifiedOffDesc: 'Each app uses only its native project files and commands.',
    issues: (n: number) => `${n} Issue${n > 1 ? 's' : ''}:`,
    notice: 'Notice:',
    blueprintValidated: 'Blueprint Validated:',
    blueprintSummary: (apps: number, dbs: number, proxy: string) => `${apps} apps, ${dbs} databases, ${proxy} gateway`,
    autoFixPorts: 'Auto-fix ports',
    useFreePorts: 'Use free ports',
    checkPorts: 'Check ports',
    checkingPorts: 'Checking...',
    scaffoldMonorepo: 'Scaffold Monorepo',
    noAppsWarning: 'No applications in stack. Add at least one service before generating.',
    allPortsFree: 'All blueprint ports are free on this machine.',
    cannotCheckPorts: 'Could not check ports on this machine.',
    splashLoading: (n: number) => `Loading ${n} frameworks…`,
    // CartBuilder
    appServices: 'Application Services',
    inStack: (n: number) => `${n} in stack`,
    appServicesDesc: 'Add multiple frontends, backends, or workers. LazyStack checks prerequisites (npm, bun, composer, cargo, etc.) per framework.',
    addServiceBtn: 'Add Service / Framework',
    presetsLabel: 'Presets:',
    stackEmpty: 'Stack is empty',
    stackEmptyDesc: 'Select languages and frameworks to begin scaffolding your custom monorepo.',
    browseTechs: 'Browse Technologies',
    roleLabel: 'Role',
    runModeLabel: 'Run Mode',
    portLabel: 'Port',
    autoPort: 'Auto',
    prerequisites: 'Prerequisites:',
    installBtn: 'Install',
    installingBtn: 'Installing...',
    selectTechModalTitle: 'Select Technology / Framework',
    selectTechModalDesc: 'Choose from available technologies. Prerequisites (npm, bun, composer, cargo, etc.) are validated in real-time.',
    searchTechPlaceholder: 'Search framework, language, or description...',
    dialectLabel: 'Dialect:',
    showingTechs: (n: number) => `Showing ${n} technologies`,
    closeBtn: 'Close',
    // DatabasePicker
    dbInfra: 'Database Infrastructure',
    activeInstances: (n: number) => `${n} active ${n === 1 ? 'instance' : 'instances'}`,
    dbInfraDesc: 'Configure self-hosted container databases (multiple instances supported per microservice) or connect managed cloud services.',
    autoHealthchecks: 'Auto Healthchecks',
    filterAll: 'All',
    filterSelfHosted: 'Self-Hosted',
    filterMessaging: 'Messaging & caching',
    filterCloud: 'Cloud & BaaS',
    // ProxyConfigurator
    proxyTitle: 'Reverse Proxy Gateway',
    proxyDesc: 'Configure unified ingress routing and port mapping for your services.',
    selectGateway: 'Select Gateway Server',
    proxyPortTitle: 'Proxy Gateway Port',
    proxyPortDesc: 'Host port where the proxy listens (e.g. http://localhost:80)',
    // BlueprintInspector
    blueprintTitle: 'Blueprint Inspector',
    blueprintDesc: 'Preview folder layout, Docker Compose, port topology, hosting plan, and infrastructure files.',
    exportBlueprint: 'Export Blueprint',
    importBlueprint: 'Import Blueprint',
    // EnvironmentAuditor
    hostAuditTitle: 'Host Environment Diagnostics',
    hostAuditAvailable: (installed: number, total: number) => `${installed} of ${total} Available`,
    hostAuditDesc: 'Audit installed compilers (NASM, GCC, Zig), runtimes, and Docker availability on host machine.',
    reAuditHost: 'Re-Audit Host',
    installedBadge: 'Installed',
    missingBadge: 'Missing'
  }
} as const

interface I18nContextValue {
  lang: Lang
  toggleLang: () => void
  t: (typeof TEXT)[Lang]
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  toggleLang: () => {},
  t: TEXT.en
})

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Lang>(getInitialLang)
  const toggleLang = () => {
    setLang(prev => {
      const next: Lang = prev === 'zh' ? 'en' : 'zh'
      try { localStorage.setItem(STORAGE_KEY, next) } catch { /* ignore */ }
      return next
    })
  }
  return (
    <I18nContext.Provider value={{ lang, toggleLang, t: TEXT[lang] }}>
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n() {
  return useContext(I18nContext)
}

export const DB_CATEGORY_ZH: Record<string, string> = {
  relational: '关系型',
  document: '文档型',
  'key-value': '键值存储',
  cache: '缓存',
  olap: '分析型 OLAP',
  graph: '图数据库',
  embedded: '嵌入式',
  vector: '向量数据库',
  search: '搜索引擎',
  storage: '对象存储',
  'message-broker': '消息队列',
  auth: '身份认证',
  devtools: '开发工具',
  observability: '可观测性',
  ai: '本地 AI',
  workflow: '工作流',
  baas: 'BaaS',
  'cloud-db': '云数据库'
}

export const DB_DESC_ZH: Record<string, string> = {
  sqlite: '零配置嵌入式关系型数据库，支持 ACID 事务。适合本地开发、微服务与轻量后端。',
  postgres: '功能强大的开源关系型数据库，支持 JSONB 与 GIS 空间扩展。',
  mysql: '快速可靠的 Web 应用标准关系型数据库。',
  mariadb: '高性能 MySQL 替代方案，提供丰富的存储引擎。',
  mongodb: '面向文档的 NoSQL 数据库，支持灵活的动态模式设计。',
  redis: '内存数据存储，用于超高速缓存、发布/订阅消息与会话管理。',
  valkey: 'Linux 基金会支持的高性能开源键值存储，可无缝替代 Redis。',
  clickhouse: '面向实时分析报表与海量数据集的列式数据库管理系统。',
  surrealdb: '新一代多模型云数据库（关系型、文档型、图模型），原生支持 GraphQL。',
  neo4j: '原生图数据库引擎，支持 Cypher 查询语言与图分析。',
  qdrant: '高性能向量搜索引擎与数据库，适用于 AI 嵌入、语义检索与 RAG 流程。',
  meilisearch: '超快且支持拼写容错的全文搜索引擎，提供直观 REST API 与即时分面过滤。',
  minio: '高性能分布式 S3 对象存储套件，内置 :9001 端口 Web 管理控制台。',
  scylladb: '使用 C++ 重写的 Apache Cassandra，为高吞吐分布式 NoSQL 提供亚毫秒级 P99 延迟。',
  rabbitmq: '经过实战检验的 AMQP 消息代理，内置 :15672 管理面板，适合事件驱动解耦系统。',
  kafka: '分布式事件流平台，用于高吞吐发布/订阅、实时分析与事件驱动微服务。',
  memcached: '简单极速的内存键值缓存，用于会话与查询结果缓存。',
  mosquitto: '轻量级物联网 MQTT 消息代理，在 :9001 端口支持 WebSockets。',
  redpanda: '单二进制兼容 Kafka 的流式平台，:19092 提供 Kafka API，:9644 提供管理 API。',
  cockroachdb: '兼容 PostgreSQL 的分布式 SQL 数据库，单节点开发模式，:8080 提供控制台。',
  opensearch: 'Elasticsearch 的开源分支，用于全文搜索、日志与分析（开发模式关闭安全插件）。',
  influxdb: '用于指标、传感器数据与事件的时序数据库，内置 UI 与令牌认证。',
  nats: '轻量高性能消息系统，内置 JetStream 持久化与 :8222 监控端点。',
  timescaledb: '基于 PostgreSQL 的时序数据库，支持超表、连续聚合与压缩，兼容 Postgres 驱动。',
  pgvector: '集成 pgvector 扩展的 PostgreSQL 17，在关系数据旁支持向量嵌入与相似度检索。',
  dragonfly: '多线程内存存储，兼容 Redis 与 Memcached，可通过 REDIS_URL 无缝接入。',
  keycloak: '开源身份认证服务。LazyStack 自动导入领域与每应用一个 OIDC 客户端及 dev 用户。',
  mailpit: '捕获应用通过 SMTP 发送的所有邮件并在 :8025 Web 收件箱展示。',
  localstack: '在单一端口模拟 S3、SQS、SNS、DynamoDB、Lambda 等 AWS 服务。',
  'dynamodb-local': '本地 DynamoDB 兼容服务，应用自动注入 AWS 端点与测试凭证。',
  seaweedfs: 'Apache-2.0 分布式文件与对象存储，在 :8333 提供 S3 API。',
  typesense: '快速且支持拼写容错的搜索引擎，提供简洁 API 与即时检索。',
  elasticsearch: '单节点开发模式 Elasticsearch（关闭安全校验，512 MB 堆内存）。',
  'otel-lgtm': '单容器集成 OpenTelemetry 收集器、Grafana (:3300)、Loki、Tempo 与 Prometheus。',
  ollama: '本地运行开源大模型（Llama、Qwen、Mistral、Gemma）并提供 HTTP API。',
  temporal: 'Temporal 开发服务器与 :8233 Web UI，用于持久化工作流与后台任务。',
  'firebase-emulator': '离线运行 Firebase Auth、Firestore 与 Storage 模拟器及 :4000 管理界面。',
  'supabase-local': '通过 Supabase CLI 在本地运行完整 Supabase 栈（Postgres、Auth、Studio :54323）。',
  supabase: '开源 Firebase 替代品，提供托管 Postgres、实时订阅、认证、边缘函数与 S3 存储。',
  firebase: 'Google 应用开发平台，包含 Firestore NoSQL、认证、云存储、托管与云函数。',
  planetscale: '基于 Vitess 的无服务器 MySQL 平台，支持分支与无锁架构变更。',
  neon: '支持自动扩缩容、分支与无上限存储的无服务器 Postgres，闲置时自动缩容至零。',
  turso: '基于 libSQL 构建的边缘托管 SQLite 兼容数据库，支持多区域与嵌入式副本。',
  upstash: '按请求计费的无服务器 Redis 与 Kafka，提供 REST API 与全球复制。',
  appwrite: '开箱即用的自托管或云端后端服务，集成了数据库、认证、函数、存储与实时事件。',
  convex: '全栈 TypeScript 后端，提供实时响应式查询、无服务器函数、文件存储与自动缓存。',
  pocketbase: '单 Go 二进制开源后端：内嵌 SQLite、实时订阅、认证、文件存储与管理后台。'
}

export const ARCH_PRESET_ZH: Record<string, { name: string; tagline: string; description: string }> = {
  monorepo: { name: '标准 Monorepo', tagline: '应用放在 apps/，共享代码放在 packages/', description: '所有应用位于 apps/，共享包位于 packages/，编排配置位于 infra/。适合大多数全栈 Web 项目。' },
  microservices: { name: '解耦微服务', tagline: '每个服务独立目录，独立数据存储', description: '每个服务位于 services/ 下，拥有独立 db/ 与迁移目录；跨服务契约放在 shared/contracts。' },
  'domain-driven': { name: '领域驱动设计 (DDD)', tagline: '领域位于 domains/，共享内核位于 core/', description: '每个应用对应 domains/ 下的一个领域目录并拥有独立存储，跨领域共享代码放在 core/。' },
  polyglot: { name: '多语言分层', tagline: '按角色拆分为 frontend/ 与 backend/', description: '前端放在 frontend/clients，后端放在 backend/services，任务放在 backend/workers，桌面/移动放在 clients/desktop。' },
  'modular-monolith': { name: '模块化单体', tagline: '功能模块在 modules/，共享库在 libs/', description: '每个模块位于 modules/，共享库位于 libs/；数据存储按模块隔离，缓存与消息代理共享。' },
  hexagonal: { name: '六边形 / 端口与适配器', tagline: '服务代码与共享领域核心、适配器分离', description: '服务位于 services/，共享领域逻辑位于 core/，数据库/HTTP/消息适配器位于 adapters/。' },
  serverless: { name: '无服务器与云原生', tagline: '函数放在 functions/，Web 客户端放在 web/', description: '后端函数位于 functions/，前端与全栈应用位于 web/，共享代码在 shared/，云基建在 infra/。' },
  'event-driven': { name: '事件驱动服务', tagline: '服务、消费者与强类型事件契约', description: 'API 服务位于 services/，后台消费者位于 consumers/，前端在 frontend/apps，事件模式在 events/。' },
  'data-platform': { name: '数据平台', tagline: '流水线作业、采集服务、看板与数据契约', description: '流水线作业位于 pipelines/jobs，采集服务位于 services/ingestion，看板在 apps/dashboards，契约在 schemas/。' },
  'ai-ml-platform': { name: 'AI / ML 与大模型平台', tagline: '模型、智能体、推理服务与评测流水线', description: '模型位于 models/，智能体位于 agents/workers，推理服务在 services/inference，提示词在 prompts/。' },
  'clean-architecture': { name: '整洁架构 / 洋葱模型', tagline: '服务、企业领域规则与用例分离', description: '服务位于 services/，共享业务规则位于 domain/，应用用例位于 usecases/。' },
  cqrs: { name: 'CQRS 与事件溯源', tagline: '命令服务、读模型投影与事件契约', description: '写端命令服务在 services/commands，读端投影在 services/projections，读模型界面在 apps/queries-ui。' },
  'jamstack-edge': { name: 'JAMstack 与边缘计算平台', tagline: '静态站点、边缘 Worker 与定时任务', description: '站点位于 sites/，边缘 Worker 位于 edge/workers，定时任务在 edge/schedulers，共享包在 packages/。' },
  'mobile-crossplatform': { name: '移动端与跨平台 Monorepo', tagline: '移动应用、Web 端、API 与共享 UI 包', description: '移动应用在 apps/mobile，Web 端在 apps/web，API 在 services/api，共享 UI 与核心逻辑在 packages/。' },
  custom: { name: '自定义结构', tagline: '自由指定所有根目录与角色映射路径', description: '自定义应用、基础设施、共享包、文档与脚本根目录，并为每个角色映射独立目录。' }
}

export function localizeValidation(msg: string | undefined, lang: Lang): string {
  if (!msg) return ''
  if (lang === 'en') return msg
  return msg
    .replace(/^Parent location:\s*/, '父目录：')
    .replace('Project name cannot be empty', '项目名称不能为空')
    .replace('Folder name cannot be empty', '文件夹名称不能为空')
    .replace('Location path cannot be empty', '路径不能为空')
    .replace('Folder name cannot be "." or ".."', '文件夹名称不能为 "." 或 ".."')
    .replace(/^App folder '([^']+)': /, "应用目录 '$1'：")
}


/**
 * UI strings that are built from shared data (hosting planner, plan tree, testing tools) or were
 * written inline in components. The data stays English because the CLI and generated docs use it;
 * the UI translates at render time with `tr`. Unknown strings fall through unchanged.
 */
export const UI_ZH: Record<string, string> = {
  'All types': '全部类型', 'Unit & component': '单元与组件', 'API & integration': 'API 与集成', 'Browser E2E': '浏览器端到端',
  'Visual & component docs': '视觉与组件文档', 'Performance': '性能', 'Contract': '契约', 'Security': '安全',
  core: '核心', compiler: '编译器', runtime: '运行时', 'package-manager': '包管理器',
  'Binary': '可执行文件', 'not in PATH': '不在 PATH 中', 'Auto-Install': '自动安装',
  'Preview uses sample apps (frontend, backend, worker and desktop) because the cart is empty. It is computed from the files the generator will write.': '应用栈为空，因此预览使用示例应用（前端、后端、后台任务与桌面端），结果根据生成器将写入的文件计算得出。',
  // App rows
  'Prerequisites:': '前置依赖：', 'Quick Install & PATH': '一键安装并配置 PATH', 'Installing...': '安装中…',
  'Port': '端口', '(no port)': '（无端口）', 'Auto': '自动',
  // Service options panel
  'Connections, health & testing': '连接、健康检查与测试', 'Configured': '已配置',
  'Minimal FastAPI': '最简 FastAPI', 'API service · CRUD, database, bearer auth, migrations, tests': 'API 服务 · CRUD、数据库、Bearer 认证、迁移、测试',
  'The API service profile uses an assigned PostgreSQL/MySQL database, or SQLite when no database is configured.': 'API 服务模板使用分配的 PostgreSQL/MySQL 数据库；未配置数据库时使用 SQLite。',
  'Service starter': '服务模板', 'Service connections': '服务连接',
  'Generate URL environment variables and start dependencies for this service.': '为该服务生成 URL 环境变量，并先启动它依赖的服务。',
  'Missing service': '服务不存在', 'Custom URL': '自定义 URL', 'Custom service URL': '自定义服务 URL', 'Choose a service…': '选择服务…', 'Add': '添加',
  'Health check': '健康检查', 'Wait until this service is healthy before dependents start': '等该服务健康后再启动依赖它的服务',
  'Check type': '检查类型', 'Path': '路径', 'Interval (seconds)': '间隔（秒）', 'Retries': '重试次数', 'Timeout (seconds)': '超时（秒）', 'Start period (seconds)': '启动宽限期（秒）',
  'HTTP checks call the configured path on the app’s container port.': 'HTTP 检查会请求应用容器端口上的配置路径。',
  'Testing tools': '测试工具', 'Choose any compatible tools. The catalog spans languages and test types.': '选择任意兼容的工具，涵盖多种语言与测试类型。',
  'Search testing tools…': '搜索测试工具…', 'Search testing tools': '搜索测试工具', 'Filter tools by category': '按类别筛选工具',
  'No tools match this filter.': '没有匹配的工具。', 'Other tool name': '其他工具名称', 'Package or command': '包名或命令',
  'Custom testing tool name': '自定义测试工具名称', 'Custom testing tool package': '自定义测试工具包',
  'Storybook adds a component workbench with a dev server on port 6006.': 'Storybook 会添加一个组件工作台，开发服务器运行在 6006 端口。',
  unit: '单元', api: 'API', e2e: '端到端', visual: '视觉', performance: '性能', contract: '契约', security: '安全',
  // Testing tool descriptions
  'JavaScript and TypeScript unit tests.': 'JavaScript 与 TypeScript 单元测试。',
  'Fast unit tests with Vite configuration reuse.': '快速单元测试，复用 Vite 配置。',
  'Flexible JavaScript test runner.': '灵活的 JavaScript 测试运行器。',
  'Concurrent JavaScript test runner.': '并发执行的 JavaScript 测试运行器。',
  'Built-in node:test runner with no extra package.': '内置 node:test 运行器，无需额外依赖。',
  'User-focused component testing utilities.': '以用户为中心的组件测试工具。',
  'HTTP assertions for Node.js app servers.': '面向 Node.js 应用服务器的 HTTP 断言。',
  'Run Postman API collections from the command line.': '在命令行运行 Postman API 集合。',
  'Git-friendly API collection runner.': '对 Git 友好的 API 集合运行器。',
  'Generate an OpenAPI contract and local Swagger UI service; JavaScript/TypeScript apps also get a Redocly lint command.': '生成 OpenAPI 契约和本地 Swagger UI 服务；JavaScript/TypeScript 应用还会获得 Redocly 校验命令。',
  'Generate endpoint types and a typed Fetch client from a connected service OpenAPI contract.': '根据已连接服务的 OpenAPI 契约生成接口类型和类型化的 Fetch 客户端。',
  'Java DSL for REST API integration tests.': '用于 REST API 集成测试的 Java DSL。',
  'Property-based API testing from OpenAPI schemas.': '基于 OpenAPI 模式的属性测试。',
  'Python unit and integration test framework.': 'Python 单元与集成测试框架。',
  'Property-based testing for Python.': 'Python 属性测试。',
  'Go standard-library test runner.': 'Go 标准库测试运行器。',
  'Assertions and mocks for Go tests.': 'Go 测试的断言与 Mock 工具。',
  'Built-in Rust unit and integration tests.': 'Rust 内置单元与集成测试。',
  'Next-generation Rust test runner.': '新一代 Rust 测试运行器。',
  'Standard Java and JVM test framework.': '标准 Java 与 JVM 测试框架。',
  '.NET unit testing framework.': '.NET 单元测试框架。',
  'PHP unit testing framework.': 'PHP 单元测试框架。',
  'Expressive PHP testing framework.': '表达力强的 PHP 测试框架。',
  'Consumer-driven contract testing.': '消费者驱动的契约测试。',
  'Load and performance testing for APIs and websites.': 'API 与网站的负载和性能测试。',
  'Python-based load testing.': '基于 Python 的负载测试。',
  'Baseline web application security scan.': 'Web 应用基线安全扫描。',
  'Build, document, and visually test UI components in isolation.': '独立构建、记录并视觉测试 UI 组件。',
  // Databases
  'Resource Warning:': '资源警告：', 'Instance Label': '实例名称', 'Remove this database instance': '移除该数据库实例',
  'Scope:': '作用范围：', '🌐 Shared Infrastructure': '🌐 共享基础设施', 'Host Port:': '主机端口：',
  'Database name': '数据库名', 'Database user': '数据库用户', 'Database web UI': '数据库 Web 管理界面', 'No admin UI': '不使用管理界面',
  'A unique password is generated into the local .env file when the project is created.': '创建项目时会在本地 .env 文件中生成唯一的密码。',
  'Add another': '再添加一个', 'instance': '实例',
  'Shared volume (/infra/sqlite/data.db)': '共享卷（/infra/sqlite/data.db）', 'Local file within assigned service': '所属服务内的本地文件', 'Litestream continuous S3 backup': 'Litestream 持续备份到 S3',
  // Structure customizer
  'Resulting layout': '生成的目录结构', 'Computed from the files the generator will write for your current apps.': '根据生成器将为当前应用写入的文件计算得出。',
  'apps or services': 'apps 或 services', 'infra or deploy': 'infra 或 deploy', 'packages or shared': 'packages 或 shared',
  'e.g. apps, services, domains, backend/services': '例如 apps、services、domains、backend/services', 'e.g. infra, deploy, k8s, docker': '例如 infra、deploy、k8s、docker',
  'e.g. packages, shared, libs, core': '例如 packages、shared、libs、core', 'e.g. configs, data, tools': '例如 configs、data、tools', 'Custom folder name': '自定义文件夹名',
  'Database-per-Service (Isolated db/ folders)': '每服务独立数据库（隔离的 db/ 目录）', 'Centralized (All in infra/docker-compose)': '集中式（全部放在 infra/docker-compose）',
  'Hybrid (Per-service data stores, shared caches and brokers)': '混合式（每服务独立数据存储，共享缓存与消息队列）',
  'Added folders are created at the project root.': '新增的文件夹会创建在项目根目录。',
  'Leave a role empty to place its apps in the Apps / Microservices Root.': '某个角色留空时，其应用会放在应用 / 微服务根目录。',
  // Plan tree notes
  'This tree is computed from the files the generator will write. Folders deeper than two levels are collapsed.': '此目录树根据生成器将写入的文件计算得出，超过两层的文件夹会被折叠。',
  'CI/CD automation': 'CI/CD 自动化', 'CI and deploy workflows': 'CI 与部署工作流', 'recommended editor settings': '推荐的编辑器设置',
  'architecture documentation': '架构文档', 'service diagram and network topology (Mermaid)': '服务关系图与网络拓扑（Mermaid）',
  'hosting plan per app (regenerated from the blueprint)': '各应用的托管方案（根据蓝图重新生成）', 'orchestration and cloud export': '编排与云端导出',
  'production Compose file': '生产环境 Compose 文件', 'development override': '开发环境覆盖配置', 'Terraform / OpenTofu modules': 'Terraform / OpenTofu 模块',
  'Kubernetes manifests': 'Kubernetes 清单', 'Helm chart': 'Helm Chart', 'shared SQLite volume': '共享 SQLite 卷',
  'dev orchestrator, dev.sh and dev.ps1': '开发编排器、dev.sh 与 dev.ps1', 'shared packages and contracts': '共享包与契约', 'integration test harness': '集成测试框架',
  'secrets (git-ignored)': '密钥（已被 git 忽略）', 'environment template': '环境变量模板', 'embedded blueprint': '内嵌蓝图', 'JS workspace definition': 'JS 工作区定义',
  'task pipeline': '任务流水线', 'reverse proxy gateway configuration': '反向代理网关配置', 'custom root folder': '自定义根目录',
  'container build': '容器构建', 'service config and connections': '服务配置与连接',
  // Ports map
  'Gateway': '网关', 'Entity': '实体', 'Type': '类型', 'Scope / Assigned To': '作用范围 / 归属', 'Host Port': '主机端口', 'Container Port': '容器端口', 'Run Mode': '运行模式',
  'Self (Microservice)': '自身（微服务）', 'Cloud Hosted': '云端托管', 'HTTPS / API': 'HTTPS / API', 'Managed Provider': '托管服务商',
  'Docker Container (Self-hosted)': 'Docker 容器（自托管）', 'Docker Container': 'Docker 容器', 'Reverse Proxy': '反向代理', 'Global Gateway': '全局网关',
  // Diagrams
  'Add apps or databases to preview this blueprint.': '添加应用或数据库后即可预览此蓝图。',
  'Service diagram': '服务关系图', 'Network topology': '网络拓扑', 'Export SVG': '导出 SVG', 'Export blueprint Markdown': '导出蓝图 Markdown',
  'Who calls whom, through which gateway route, and which data each service uses. Hover a connection for its resolved URL.': '谁调用谁、经过哪条网关路由，以及每个服务使用哪些数据。将鼠标悬停在连线上可查看解析后的 URL。',
  'Where each service runs, the ports it listens on and publishes, and how traffic reaches it from the browser and from other services.': '每个服务运行在哪里、监听和对外发布哪些端口，以及流量如何从浏览器和其他服务到达它。',
  'Containers reach each other by service name on the bridge network. Host processes are reached through ': '容器在桥接网络中通过服务名互相访问。主机进程通过 ',
  '; published ports are how the browser and host processes reach containers.': ' 访问；浏览器和主机进程通过已发布的端口访问容器。',
  // Hosting planner
  'Hosting': '托管', 'Suggested': '建议', 'Alternatives': '备选', 'None': '无', 'Files': '相关文件', 'Stack notes': '技术栈说明', 'Hosting types': '托管类型',
  'Good for': '适合', 'Watch out for': '注意事项', 'Examples': '示例', 'Upkeep': '维护成本', 'LazyStack files': 'LazyStack 生成的文件',
  'VPS vs cloud VM.': 'VPS 与云虚拟机的区别。', 'Before you pick': '选择之前', ' (default)': '（默认）',
  "Runs on the user's device": '运行在用户设备上',
  'Nothing generated for this type; follow the provider’s setup.': '该类型不生成文件，请按服务商的说明配置。',
  'Packaged by its own tooling (see the app README).': '由其自身工具打包（见应用 README）。',
  none: '无', low: '低', medium: '中', high: '高',
  'Local only': '仅本地', 'Static / CDN': '静态 / CDN', 'Serverless': '无服务器', 'Self-hosted PaaS': '自托管 PaaS', 'Managed containers': '托管容器',
  'Cloud VM': '云虚拟机', 'Bare metal': '物理服务器', 'Not hosted (on device)': '不托管（运行在设备上）',
  'Runs on your machine with the generated dev orchestrator and Compose files; not deployed': '用生成的开发编排器和 Compose 文件在你的电脑上运行，不部署',
  'Built files served from a global CDN, no server': '构建产物由全球 CDN 提供，无需服务器',
  'Functions per request, scale to zero': '按请求运行函数，可缩容到零',
  'A hosted backend (auth, database, storage, functions) you call from the client': '由客户端直接调用的托管后端（认证、数据库、存储、函数）',
  'Push code or a Dockerfile; the platform runs and scales it': '推送代码或 Dockerfile，平台负责运行和扩缩容',
  'PaaS-style git-push deploys running on your own server': '在你自己的服务器上实现 PaaS 式的 git push 部署',
  'Your Docker image on a managed runtime, no cluster to run': '在托管运行时上运行你的 Docker 镜像，无需维护集群',
  'Managed cluster running your containers': '运行你的容器的托管集群',
  'A virtual machine from a hyperscaler, inside its network and IAM': '来自大型云厂商的虚拟机，位于其网络与 IAM 之内',
  'A simple virtual server at a flat monthly price': '按月固定价格的简单虚拟服务器',
  'A dedicated physical server (rented or your own/on-prem)': '独享的物理服务器（租用或自有 / 本地机房）',
  'Development': '开发', 'Demos': '演示', 'Personal and LAN-only tools': '个人与仅限局域网的工具',
  'Not reachable from the internet': '无法从互联网访问', 'Stops when your machine does': '电脑关机即停止',
  'SPAs': '单页应用', 'Docs': '文档', 'Marketing sites': '营销网站', 'Static Astro/SvelteKit/Vite builds': 'Astro/SvelteKit/Vite 静态构建',
  "Can't run server code; APIs live elsewhere": '无法运行服务端代码，API 需另行部署',
  'SSR apps': 'SSR 应用', 'Light APIs': '轻量 API', 'Webhooks': 'Webhook', 'Spiky or low traffic': '流量突增或较低',
  'Cold starts': '冷启动', 'Time limits': '执行时长限制', 'No long-lived connections': '不支持长连接', 'Usage-based bills': '按用量计费',
  'Apps whose backend is mostly CRUD + auth': '后端主要是 CRUD + 认证的应用', 'Mobile and frontend-only teams': '移动端与纯前端团队',
  "Lock-in to the provider's APIs": '被服务商的 API 绑定', 'Custom logic squeezed into their functions': '自定义逻辑只能塞进它们的函数里',
  'Full-stack apps': '全栈应用', 'APIs with a database': '带数据库的 API', 'Getting started fast': '快速上手',
  'Always-on services bill when idle': '常驻服务空闲时也计费', 'Managed databases cost extra': '托管数据库需额外付费',
  'Heroku-like workflow at VPS prices': '以 VPS 的价格获得类似 Heroku 的体验', 'Many small apps on one box': '一台机器上运行许多小应用',
  'You still own the server underneath': '底层服务器仍需你自己维护',
  'Docker apps': 'Docker 应用', 'Polyglot stacks': '多语言技术栈', 'Scale-to-zero containers': '可缩容到零的容器', 'More config than a PaaS': '配置比 PaaS 多',
  'Many services': '服务数量多', 'Autoscaling': '自动扩缩容', 'Teams already on K8s': '已在使用 K8s 的团队',
  'Steep learning curve': '学习曲线陡峭', 'Cluster cost even when idle': '空闲时集群也产生费用',
  'Workloads that need the rest of AWS/GCP/Azure (private networking, managed DBs, IAM)': '需要 AWS/GCP/Azure 其他服务的工作负载（私有网络、托管数据库、IAM）',
  'Compliance': '合规要求', 'Reserved/spot pricing': '预留 / 竞价实例定价',
  'Pricier than a VPS for the same size': '同等配置比 VPS 更贵', 'Egress and extras billed separately': '出网流量和附加服务单独计费', 'You manage the OS': '操作系统需你自己维护',
  'Lowest steady cost': '稳定负载下成本最低', 'Full control': '完全掌控', 'Whole stack + DB on one box via Compose': '通过 Compose 把整个技术栈和数据库放在一台机器上',
  'You handle updates, backups, TLS, monitoring': '更新、备份、TLS 与监控都需你自己处理',
  'Heavy steady load': '持续高负载', 'GPUs': 'GPU', 'Data that must stay on your hardware': '必须留在自有硬件上的数据',
  'Hardware failures': '硬件故障', 'No instant scaling': '无法即时扩容', 'Most upkeep of all': '维护工作量最大',
  'Your own homelab or on-prem servers': '自己的家庭实验室或本地服务器',
  'A VPS is a flat-priced box from a simple host; a cloud VM lives inside AWS/GCP/Azure with their networking, IAM and managed services, and bills per resource.': 'VPS 是普通主机商提供的固定价格服务器；云虚拟机位于 AWS/GCP/Azure 之内，可使用它们的网络、IAM 和托管服务，并按资源计费。',
  'Free tiers can be personal-use only, or go offline when credits run out.': '免费套餐可能仅限个人使用，或在额度用完后停止服务。',
  'Usage billing can overshoot: set spending alerts or caps.': '按用量计费可能超支，请设置消费提醒或上限。',
  'Databases are usually a separate bill.': '数据库通常单独计费。',
  'Cloud VMs and hyperscaler services charge for egress (data leaving their network).': '云虚拟机和大型云厂商的服务会对出网流量（离开其网络的数据）收费。',
  'PaaS, serverless and BaaS manage the servers for you; VPS, cloud VM and bare metal are yours to maintain.': 'PaaS、无服务器和 BaaS 会替你管理服务器；VPS、云虚拟机和物理服务器需要你自己维护。',
  "Prices change, so check the provider's pricing page.": '价格会变化，请以服务商的定价页面为准。',
  "Based on Flavio Copes's Where to host your app": '参考 Flavio Copes 的《Where to host your app》',
  'Everything is local only (the default). Pick a type per app when you are ready to deploy; the suggestions are a starting point.': '默认所有应用都仅在本地运行。准备部署时再为每个应用选择托管类型，建议仅供参考。',
  'Whole stack on one bill: a VPS (or Coolify/Dokku on it) with the generated Compose files.': '整个技术栈一份账单：在 VPS（或其上的 Coolify/Dokku）上使用生成的 Compose 文件。',
  'Kubernetes fits: Helm chart and manifests are already generated.': '适合 Kubernetes：Helm Chart 和清单已生成。',
  'Already on AWS/GCP/Azure? Use a cloud VM, or their container service with the generated Terraform (AWS ECS, GCP Cloud Run).': '已经在用 AWS/GCP/Azure？可使用云虚拟机，或借助生成的 Terraform 使用其容器服务（AWS ECS、GCP Cloud Run）。',
  'Serve the built files from the same platform as your API.': '与 API 部署在同一平台上提供构建产物。',
  'Serve them from the same box as the rest of the stack, behind the generated proxy.': '与技术栈其余部分放在同一台机器上，经由生成的代理提供服务。',
  'Needs an always-on process; serverless functions sleep and time out.': '需要常驻进程；无服务器函数会休眠并超时。',
  'Background worker.': '后台任务。',
  'Run the same image on a managed runtime with at least one instance always on.': '在托管运行时上运行同一镜像，并保持至少一个实例常驻。',
  'Cheapest way to keep a process running around the clock.': '让进程全天候运行的最便宜方式。',
  'If the broker is a managed service inside AWS, GCP or Azure.': '如果消息队列是 AWS、GCP 或 Azure 内的托管服务。',
  'Always on, with no cold starts or time limits.': '常驻运行，没有冷启动和时长限制。',
  'Run the generated Dockerfile on a managed runtime.': '在托管运行时上运行生成的 Dockerfile。',
  'Git-push deploys on your own server at VPS prices.': '以 VPS 的价格在自己的服务器上实现 git push 部署。',
  'Cheapest steady cost; the generated Compose file runs it as is.': '稳定成本最低；生成的 Compose 文件可直接运行它。',
  'Cheapest: the database runs on the same box.': '最便宜：数据库运行在同一台机器上。',
  'If you need managed databases or IAM from a hyperscaler.': '如果你需要大型云厂商的托管数据库或 IAM。',
  'Run the image on a managed runtime next to a managed database.': '在托管运行时上运行镜像，并搭配托管数据库。',
  'Push the Dockerfile and let the platform run it.': '推送 Dockerfile，由平台负责运行。',
  'If it joins many other services; the manifests and Helm chart are generated.': '如果它要与许多其他服务一起运行；清单和 Helm Chart 已生成。',
  'Run it with the rest of the stack through the generated Compose file.': '通过生成的 Compose 文件与技术栈其余部分一起运行。',
  'Full control over its runtime and tooling.': '完全掌控其运行时与工具链。',
  'If it must live inside AWS, GCP or Azure.': '如果它必须运行在 AWS、GCP 或 Azure 内。',
  "Runs on the user's device; not hosted.": '运行在用户设备上，不需要托管。',
  'dev orchestrator': '开发编排器', 'proxy config': '代理配置', 'GitHub Actions SSH deploy': 'GitHub Actions SSH 部署', 'cloud service clients': '云服务客户端'
}

const UI_ZH_PATTERNS: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/^(.+) missing$/, m => `缺少 ${m[1]}`],
  [/^Files for (.+)$/, m => `${translateUi('zh', m[1])} 的相关文件`],
  [/^Use suggestion \((.+)\)$/, m => `使用建议（${translateUi('zh', m[1])}）`],
  [/^Easiest path for an API \+ database \((.+)\)\.$/, m => `API + 数据库（${m[1]}）最省事的方案。`],
  [/^(.+) builds to static files \(HTML, JS, CSS\); a CDN serves them without a server\.$/, m => `${m[1]} 构建为静态文件（HTML、JS、CSS），CDN 无需服务器即可提供服务。`],
  [/^(.+) generates a static site; a CDN serves it without a server\.$/, m => `${m[1]} 生成静态网站，CDN 无需服务器即可提供服务。`],
  [/^Your backend is (.+): keep data and auth there, and host only the built files\.$/, m => `你的后端是 ${m[1]}：数据与认证保留在那里，只托管构建产物。`],
  [/^Keeps a long-lived connection to (.+)\.$/, m => `与 ${m[1]} 保持长连接。`],
  [/^(.+) has a serverless\/edge adapter, so pages and API routes run per request and scale to zero\.$/, m => `${m[1]} 有无服务器 / 边缘适配器，页面和 API 路由按请求运行，可缩容到零。`],
  [/^(.+) renders on the server and has no serverless adapter, so it runs as one always-on process\.$/, m => `${m[1]} 在服务端渲染且没有无服务器适配器，因此以一个常驻进程运行。`],
  [/^Light (API|app) on a runtime with serverless\/edge support \((.+)\)\.$/, m => `运行在支持无服务器 / 边缘的运行时上的轻量${m[1] === 'API' ? ' API' : '应用'}（${m[2]}）。`],
  [/^(.+) has no serverless runtime; the generated Dockerfile runs anywhere containers do\.$/, m => `${m[1]} 没有无服务器运行时；生成的 Dockerfile 可在任何支持容器的地方运行。`],
  [/^(.+) runs as a long-lived server process\.$/, m => `${m[1]} 以长期运行的服务进程方式运行。`],
  [/^(.+) runs on the host or on its vendor's platform; LazyStack doesn't deploy it\.$/, m => `${m[1]} 运行在本机或其厂商平台上，LazyStack 不负责部署。`],
  [/^Unknown technology '(.+)'\.$/, m => `未知技术 '${m[1]}'。`],
  [/^(.+) · port (\d+) · (.+)$/, m => `${m[1]} · 端口 ${m[2]} · ${m[3]}`]
]

export function translateUi(lang: Lang, text: string): string {
  if (lang !== 'zh' || !text) return text
  const exact = UI_ZH[text]
  if (exact !== undefined) return exact
  for (const [pattern, render] of UI_ZH_PATTERNS) {
    const match = text.match(pattern)
    if (match) return render(match)
  }
  return text
}

/** `const tr = useTr()` then `tr('English text')`: Chinese when the UI is in 中文, the input otherwise. */
export function useTr() {
  const { lang } = useI18n()
  return (text: string) => translateUi(lang, text)
}
