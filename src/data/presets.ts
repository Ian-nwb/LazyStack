import { CartApp, SelectedDatabase, ProxyConfig } from '../types'

export interface StackPreset {
  id: string
  name: string
  tagline: string
  icon: string
  badgeColor: string
  /** Connections name their target by folder name; instantiatePresetApps turns that into an app id. */
  apps: Omit<CartApp, 'id'>[]
  databases: SelectedDatabase[]
  proxy: ProxyConfig
}

export const STACK_PRESETS: StackPreset[] = [
  {
    id: 't3-stack',
    name: 'T3 Next.js Stack',
    tagline: 'Next.js App Router with Postgres and Nginx Reverse Proxy',
    icon: '⚡',
    badgeColor: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
    apps: [
      {
        folderName: 'web',
        role: 'fullstack',
        techId: 'fullstack-nextjs',
        port: 3000,
        runMode: 'docker',
        routePrefix: '/'
      }
    ],
    databases: [
      { type: 'postgres', enabled: true, port: 5432 }
    ],
    proxy: { type: 'nginx', httpPort: 80 }
  },
  {
    id: 'fastapi-react',
    name: 'FastAPI + React Stack',
    tagline: 'Async Python backend with React frontend & Redis cache',
    icon: '🚀',
    badgeColor: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    apps: [
      {
        folderName: 'client',
        role: 'frontend',
        techId: 'react-vite',
        port: 3000,
        runMode: 'docker',
        routePrefix: '/'
      },
      {
        folderName: 'api',
        role: 'backend',
        techId: 'python-fastapi',
        port: 8000,
        runMode: 'docker',
        routePrefix: '/api'
      }
    ],
    databases: [
      { type: 'postgres', enabled: true, port: 5432 },
      { type: 'redis', enabled: true, port: 6379 }
    ],
    proxy: { type: 'nginx', httpPort: 80 }
  },
  {
    id: 'modern-mern',
    name: 'Modern MERN Stack',
    tagline: 'React TypeScript frontend with Express & MongoDB',
    icon: '🌐',
    badgeColor: 'border-green-500/40 bg-green-500/10 text-green-300',
    apps: [
      {
        folderName: 'frontend',
        role: 'frontend',
        techId: 'react-vite',
        port: 3000,
        runMode: 'docker',
        routePrefix: '/'
      },
      {
        folderName: 'backend',
        role: 'backend',
        techId: 'ts-express',
        port: 5000,
        runMode: 'docker',
        routePrefix: '/api'
      }
    ],
    databases: [
      { type: 'mongodb', enabled: true, port: 27017 }
    ],
    proxy: { type: 'nginx', httpPort: 80 }
  },
  {
    id: 'go-vue',
    name: 'Go Echo + Vue 3',
    tagline: 'Ultra-fast Go microservice with Vue 3 and Postgres',
    icon: '🐹',
    badgeColor: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    apps: [
      {
        folderName: 'web',
        role: 'frontend',
        techId: 'vue-vite',
        port: 3000,
        runMode: 'docker',
        routePrefix: '/'
      },
      {
        folderName: 'service',
        role: 'backend',
        techId: 'go-echo',
        port: 8080,
        runMode: 'docker',
        routePrefix: '/api'
      }
    ],
    databases: [
      { type: 'postgres', enabled: true, port: 5432 }
    ],
    proxy: { type: 'nginx', httpPort: 80 }
  },
  {
    id: 'rust-axum',
    name: 'Rust Axum High-Perf',
    tagline: 'Type-safe memory-efficient Rust server with SolidJS & Valkey',
    icon: '🦀',
    badgeColor: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
    apps: [
      {
        folderName: 'ui',
        role: 'frontend',
        techId: 'solidjs-vite',
        port: 3000,
        runMode: 'docker',
        routePrefix: '/'
      },
      {
        folderName: 'engine',
        role: 'backend',
        techId: 'rust-axum',
        port: 8080,
        runMode: 'docker',
        routePrefix: '/api'
      }
    ],
    databases: [
      { type: 'valkey', enabled: true, port: 6379 }
    ],
    proxy: { type: 'nginx', httpPort: 80 }
  },

  {
    id: 'laravel-go',
    name: 'Laravel + Go Services',
    tagline: 'Laravel application backed by a Go (Gin) service, with Postgres and Nginx',
    icon: '🐘',
    badgeColor: 'border-red-500/40 bg-red-500/10 text-red-300',
    apps: [
      {
        folderName: 'web',
        role: 'fullstack',
        techId: 'fullstack-laravel',
        port: 8000,
        runMode: 'docker',
        routePrefix: '/',
        connections: [{ targetAppId: 'go-service', envVar: 'GO_SERVICE_URL', protocol: 'http' }]
      },
      {
        folderName: 'go-service',
        role: 'backend',
        techId: 'go-gin',
        port: 8080,
        runMode: 'docker',
        routePrefix: '/api'
      }
    ],
    databases: [
      { type: 'postgres', enabled: true, port: 5432 }
    ],
    proxy: { type: 'nginx', httpPort: 80 }
  },
  {
    id: 'laravel-rust',
    name: 'Laravel + Rust Services',
    tagline: 'Laravel application backed by a Rust (Axum) service, with Postgres and Nginx',
    icon: '🐘',
    badgeColor: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
    apps: [
      {
        folderName: 'web',
        role: 'fullstack',
        techId: 'fullstack-laravel',
        port: 8000,
        runMode: 'docker',
        routePrefix: '/',
        connections: [{ targetAppId: 'rust-service', envVar: 'RUST_SERVICE_URL', protocol: 'http' }]
      },
      {
        folderName: 'rust-service',
        role: 'backend',
        techId: 'rust-axum',
        port: 8080,
        runMode: 'docker',
        routePrefix: '/api'
      }
    ],
    databases: [
      { type: 'postgres', enabled: true, port: 5432 }
    ],
    proxy: { type: 'nginx', httpPort: 80 }
  },
  {
    id: 'modernjs-hertz',
    name: 'Modern.js + Hertz',
    tagline: 'ByteDance Modern.js app backed by a CloudWeGo Hertz Go service, with Postgres, Redis and Nginx',
    icon: '⚡',
    badgeColor: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
    apps: [
      {
        folderName: 'web',
        role: 'fullstack',
        techId: 'modernjs',
        port: 8080,
        runMode: 'docker',
        routePrefix: '/',
        connections: [{ targetAppId: 'hertz-api', envVar: 'API_URL', protocol: 'http' }]
      },
      {
        folderName: 'hertz-api',
        role: 'backend',
        techId: 'go-hertz',
        port: 8888,
        runMode: 'docker',
        routePrefix: '/api'
      }
    ],
    databases: [
      { type: 'postgres', enabled: true, port: 5432 },
      { type: 'redis', enabled: true, port: 6379 }
    ],
    proxy: { type: 'nginx', httpPort: 80 }
  },
  {
    id: 'umijs-kratos',
    name: 'UmiJS + Kratos',
    tagline: 'Ant Group UmiJS React app backed by a Bilibili Kratos Go microservice, with Postgres and Nginx',
    icon: '🚀',
    badgeColor: 'border-blue-500/40 bg-blue-500/10 text-blue-300',
    apps: [
      {
        folderName: 'web',
        role: 'frontend',
        techId: 'umijs',
        port: 8000,
        runMode: 'docker',
        routePrefix: '/',
        connections: [{ targetAppId: 'kratos-api', envVar: 'API_URL', protocol: 'http' }]
      },
      {
        folderName: 'kratos-api',
        role: 'backend',
        techId: 'go-kratos',
        port: 8001,
        runMode: 'docker',
        routePrefix: '/api'
      }
    ],
    databases: [
      { type: 'postgres', enabled: true, port: 5432 }
    ],
    proxy: { type: 'nginx', httpPort: 80 }
  },
  {
    id: 'umijs-midway',
    name: 'UmiJS + MidwayJS',
    tagline: 'Ant Group UmiJS frontend with Alibaba MidwayJS TypeScript IoC backend, Postgres and Nginx',
    icon: '🧩',
    badgeColor: 'border-teal-500/40 bg-teal-500/10 text-teal-300',
    apps: [
      {
        folderName: 'web',
        role: 'frontend',
        techId: 'umijs',
        port: 8000,
        runMode: 'docker',
        routePrefix: '/',
        connections: [{ targetAppId: 'midway-api', envVar: 'API_URL', protocol: 'http' }]
      },
      {
        folderName: 'midway-api',
        role: 'backend',
        techId: 'ts-midway',
        port: 7001,
        runMode: 'docker',
        routePrefix: '/api'
      }
    ],
    databases: [
      { type: 'postgres', enabled: true, port: 5432 }
    ],
    proxy: { type: 'nginx', httpPort: 80 }
  },

  // ─── Cloud & BaaS Presets ──────────────────────────────────────────
]

/** Gives a preset's apps ids and points their connections (written with target folder names) at those ids. */
export function instantiatePresetApps(preset: StackPreset, makeId: (index: number) => string): CartApp[] {
  const ids = new Map(preset.apps.map((app, index) => [app.folderName, makeId(index)]))
  return preset.apps.map(app => ({
    ...app,
    id: ids.get(app.folderName)!,
    ...(app.connections ? { connections: app.connections.map(connection => ({ ...connection, targetAppId: ids.get(connection.targetAppId) ?? connection.targetAppId })) } : {})
  }))
}
