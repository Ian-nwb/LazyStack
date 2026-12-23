import type { AppVariable, CartApp, ProjectSettings } from '../types'

const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

/** Why an app's own variables cannot be written, or undefined when they can. */
export function validateAppVariables(app: Pick<CartApp, 'folderName' | 'environment'>): string | undefined {
  if (app.environment === undefined) return undefined
  if (!Array.isArray(app.environment)) return `Variables of '${app.folderName}' must be a list.`
  const seen = new Set<string>()
  for (const item of app.environment) {
    if (!item || typeof item.name !== 'string' || typeof item.value !== 'string') return `Variables of '${app.folderName}' need a name and a value.`
    if (!NAME.test(item.name)) return `'${item.name}' on '${app.folderName}' is not a valid variable name: use letters, digits and underscores.`
    if (item.name === 'PORT') return `PORT on '${app.folderName}' comes from the app's port. Change it there.`
    if (seen.has(item.name)) return `The variable '${item.name}' is listed twice on '${app.folderName}'.`
    if (/[\r\n\0]/.test(item.value)) return `The value of '${item.name}' on '${app.folderName}' must be a single line.`
    seen.add(item.name)
  }
  return undefined
}

/** Single quotes keep `$`, `#` and spaces literal in Compose, dotenv and shells. */
export function formatEnvValue(value: string): string {
  if (/^[A-Za-z0-9_./:@%+,=-]*$/.test(value)) return value
  if (!value.includes("'")) return `'${value}'`
  return `"${value.replace(/[\\"$`]/g, '\\$&')}"`
}

/** Reads KEY=value lines, as pasted from an existing .env file. */
export function parseEnvText(text: string): AppVariable[] {
  const result = new Map<string, string>()
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!match) continue
    const quoted = match[2].match(/^(['"])(.*)\1$/)
    result.set(match[1], quoted ? quoted[2] : match[2].replace(/\s+#.*$/, ''))
  }
  return [...result].map(([name, value]) => ({ name, value }))
}

/** Settings that are safe to commit or share: variable names stay, their values do not. */
export function withoutVariableValues<T extends Pick<ProjectSettings, 'apps'>>(settings: T): T {
  if (!settings.apps.some(app => app.environment?.length)) return settings
  return { ...settings, apps: settings.apps.map(app => app.environment?.length ? { ...app, environment: app.environment.map(item => ({ name: item.name, value: '' })) } : app) }
}
