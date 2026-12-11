import { CartApp, ProxyConfig, ServiceConnection } from '../types'

/** Mobile apps whose code runs on the device/WebView rather than in a server process. */
const CLIENT_SIDE_APPS = new Set(['react-native-expo', 'capacitor-app', 'ionic-framework'])

/**
 * Full-stack apps that render on the server and call other services from there (PHP), so they
 * need the in-network address and an unprefixed variable name, like a backend.
 */
const SERVER_RENDERED_APPS = new Set(['fullstack-laravel', 'php-laravel-livewire'])
const callsFromBrowser = (app: CartApp) =>
  !SERVER_RENDERED_APPS.has(app.techId) && (app.role === 'frontend' || app.role === 'fullstack' || app.role === 'static-site')

/** Prefix the app's bundler exposes to browser code (`VITE`, `NEXT_PUBLIC`, ...), or null for server-side apps. */
export function publicEnvPrefix(app: CartApp): string | null {
  if (app.techId === 'react-native-expo') return 'EXPO_PUBLIC'
  if (app.techId === 'capacitor-app' || app.techId === 'ionic-framework') return 'VITE'
  if (!callsFromBrowser(app)) return null
  if (app.techId.includes('nextjs')) return 'NEXT_PUBLIC'
  if (app.techId.includes('svelte') || app.techId.includes('astro')) return 'PUBLIC'
  if (app.techId.includes('angular')) return 'NG_APP'
  return 'VITE'
}

export function getDefaultConnectionEnvVar(source: CartApp, target: CartApp): string {
  const targetName = target.folderName.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '')
  // Browser and mobile clients only see variables with their bundler's public prefix.
  const prefix = publicEnvPrefix(source)
  return prefix ? `${prefix}_${targetName}_API_URL` : `${targetName}_API_URL`
}

export function resolveServiceConnectionUrl(
  source: CartApp,
  target: CartApp,
  proxy: ProxyConfig,
  connection: Pick<ServiceConnection, 'protocol' | 'customUrl'>
): string {
  if (connection.protocol === 'custom') return connection.customUrl || ''

  const scheme = connection.protocol
  // Browser and WebView clients call the API from the user's device, so they need a host-reachable URL.
  if (callsFromBrowser(source) || CLIENT_SIDE_APPS.has(source.techId)) {
    const route = proxy.type !== 'none' && proxy.httpPort > 0
      ? (target.routePrefix && target.routePrefix !== '/' ? `/${target.routePrefix.replace(/^\/+|\/+$/g, '')}` : '')
      : ''
    const port = proxy.type !== 'none' && proxy.httpPort > 0 ? proxy.httpPort : target.port
    return `${scheme}://localhost:${port}${route}`
  }

  const targetHost = source.runMode === 'docker'
    ? target.runMode === 'docker' ? target.folderName : 'host.docker.internal'
    : 'localhost'
  return `${scheme}://${targetHost}:${target.port}`
}

/**
 * Route prefix without a trailing slash ('/' for the root app). Every proxy strips this prefix
 * before forwarding, because the starters serve their routes from '/' (e.g. GET /health).
 */
export const getRoutePrefix = (app: Pick<CartApp, 'routePrefix' | 'folderName'>) =>
  (app.routePrefix || `/${app.folderName}`).replace(/\/+$/, '') || '/'
