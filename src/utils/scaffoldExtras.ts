import type { ScaffoldExtras } from '../types'

export type ScaffoldExtraKey = keyof Required<ScaffoldExtras>

export interface ScaffoldExtraItem {
  key: ScaffoldExtraKey
  label: string
  files: string
  description: string
}

export const SCAFFOLD_EXTRA_ITEMS: ScaffoldExtraItem[] = [
  {
    key: 'terraform',
    label: 'Terraform',
    files: 'infra/terraform/',
    description: 'AWS ECS Fargate infrastructure templates'
  },
  {
    key: 'kubernetes',
    label: 'Kubernetes & Helm',
    files: 'infra/k8s/, infra/helm/',
    description: 'Cluster manifests, ConfigMap, Ingress and Helm chart'
  },
  {
    key: 'paas',
    label: 'Fly.io & Render',
    files: 'fly.toml, render.yaml',
    description: 'One-file PaaS deployment configs'
  },
  {
    key: 'ci',
    label: 'CI/CD pipelines',
    files: '.github/workflows/, .gitlab-ci.yml',
    description: 'GitHub Actions and GitLab CI build/deploy workflows'
  },
  {
    key: 'devTooling',
    label: 'Dev tooling',
    files: '.devcontainer/, mise.toml, lefthook.yml, renovate.json, .editorconfig',
    description: 'Devcontainer, toolchain versions, git hooks and dependency bot'
  },
  {
    key: 'vscode',
    label: 'VS Code settings',
    files: '.vscode/',
    description: 'Workspace settings, launch configs and recommended extensions'
  },
  {
    key: 'healthcheck',
    label: 'Healthcheck script',
    files: 'tests/healthcheck.sh',
    description: 'Shell script that probes every service health endpoint'
  },
  {
    key: 'docs',
    label: 'Architecture & hosting docs',
    files: 'docs/architecture.md, docs/hosting.md',
    description: 'Generated topology diagrams and hosting recommendations'
  }
]

export const ALL_SCAFFOLD_EXTRAS: Required<ScaffoldExtras> = {
  terraform: true,
  kubernetes: true,
  paas: true,
  ci: true,
  devTooling: true,
  vscode: true,
  healthcheck: true,
  docs: true
}

export const MINIMAL_SCAFFOLD_EXTRAS: Required<ScaffoldExtras> = {
  terraform: false,
  kubernetes: false,
  paas: false,
  ci: false,
  devTooling: false,
  vscode: false,
  healthcheck: false,
  docs: false
}

/** Resolves omitted keys to `true` so older blueprints stay backwards-compatible. */
export function resolveScaffoldExtras(extras?: ScaffoldExtras): Required<ScaffoldExtras> {
  return {
    terraform: extras?.terraform !== false,
    kubernetes: extras?.kubernetes !== false,
    paas: extras?.paas !== false,
    ci: extras?.ci !== false,
    devTooling: extras?.devTooling !== false,
    vscode: extras?.vscode !== false,
    healthcheck: extras?.healthcheck !== false,
    docs: extras?.docs !== false
  }
}

/** Sanitizes untrusted extras input (e.g. from share codes or imported blueprints). */
export function sanitizeScaffoldExtras(raw: unknown): ScaffoldExtras | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const record = raw as Record<string, unknown>
  const out: ScaffoldExtras = {}
  let hasFalse = false
  for (const item of SCAFFOLD_EXTRA_ITEMS) {
    if (typeof record[item.key] === 'boolean') {
      out[item.key] = record[item.key] as boolean
      if (record[item.key] === false) hasFalse = true
    }
  }
  return hasFalse ? out : undefined
}
