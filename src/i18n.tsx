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
  return 'zh'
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
    splashLoading: (n: number) => `正在加载 ${n} 个框架…`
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
    splashLoading: (n: number) => `Loading ${n} frameworks…`
  }
} as const

interface I18nContextValue {
  lang: Lang
  toggleLang: () => void
  t: (typeof TEXT)[Lang]
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'zh',
  toggleLang: () => {},
  t: TEXT.zh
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
