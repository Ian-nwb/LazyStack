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

