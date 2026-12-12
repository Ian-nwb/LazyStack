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
