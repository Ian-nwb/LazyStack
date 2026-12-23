import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import electron from 'vite-plugin-electron'
import renderer from 'vite-plugin-electron-renderer'
import path from 'path'
import { fileURLToPath } from 'url'
import appPackage from './package.json'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // The startup screen paints before the bundle loads, so its version is filled in at build time.
    { name: 'lazystack-version', transformIndexHtml: (html: string) => html.replace('%APP_VERSION%', appPackage.version) },
    // Content-Security-Policy for the packaged app only: the dev server needs inline scripts for HMR.
    // Inline styles stay allowed (startup screen, React style props); icons come from the Devicon CDN.
    {
      name: 'lazystack-csp',
      apply: 'build',
      transformIndexHtml: (html: string) => html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://cdn.jsdelivr.net; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'" />`
      )
    },
    electron([
      {
        entry: 'electron/main.ts',
        vite: {
          build: {
            outDir: 'dist-electron',
            rollupOptions: {
              external: ['electron', 'fs-extra', 'detect-port']
            }
          }
        }
      },
      {
        entry: 'electron/preload.ts',
        onstart(options) {
          options.reload()
        },
        vite: {
          build: {
            outDir: 'dist-electron',
            lib: {
              entry: 'electron/preload.ts',
              formats: ['cjs'],
              fileName: () => '[name].js'
            },
            rollupOptions: {
              external: ['electron']
            }
          }
        }
      },
    ]),
    renderer(),
    {
      name: 'lazystack-host-api',
      configureServer(server) {
        server.middlewares.use('/api/get-default-path', async (_req, res) => {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ defaultPath: '' }))
        })

        server.middlewares.use('/api/check-directory', async (req, res) => {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            try {
              const { targetPath } = JSON.parse(body || '{}')
              const fs = await import('fs-extra')
              const path = await import('path')
              if (!targetPath) {
                res.setHeader('Content-Type', 'application/json')
                return res.end(JSON.stringify({ exists: false, empty: true, writable: false, error: 'Path is empty' }))
              }
              const normalized = path.normalize(targetPath)
              const exists = await fs.pathExists(normalized)
              if (!exists) {
                let ancestor = path.dirname(normalized)
                let prev = ''
                while (ancestor && ancestor !== prev && !(await fs.pathExists(ancestor))) {
                  prev = ancestor
                  ancestor = path.dirname(ancestor)
                }
                let writable = true
                let error: string | undefined
                if (ancestor && (await fs.pathExists(ancestor))) {
                  try {
                    const testFile = path.join(ancestor, `.lazystack_test_${Date.now()}`)
                    await fs.writeFile(testFile, 'test')
                    await fs.remove(testFile)
                  } catch (wErr: any) {
                    writable = false
                    error = wErr.message
                  }
                } else {
                  writable = false
                  error = 'Root or drive does not exist'
                }
                res.setHeader('Content-Type', 'application/json')
                return res.end(JSON.stringify({ exists: false, empty: true, writable, error }))
              }
              const files = await fs.readdir(normalized)
              let writable = true
              let error: string | undefined
              try {
                const testFile = path.join(normalized, `.lazystack_test_${Date.now()}`)
                await fs.writeFile(testFile, 'test')
                await fs.remove(testFile)
              } catch (wErr: any) {
                writable = false
                error = wErr.message
              }
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ exists: true, empty: files.length === 0, fileCount: files.length, writable, error }))
            } catch (err: any) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: err.message }))
            }
          })
        })

        // Mirrors the check-update IPC handler (browser-only dev mode).
        server.middlewares.use('/api/check-update', async (_req, res) => {
          const { checkForUpdate } = await import('./electron/environment/updates')
          const { version } = JSON.parse(await import('node:fs').then(fs => fs.readFileSync('package.json', 'utf8')))
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(await checkForUpdate(version)))
        })

        server.middlewares.use('/api/audit', async (_req, res) => {
          try {
            const { auditEnvironment } = await import('./electron/environment/auditor')
            const results = await auditEnvironment()
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify(results))
          } catch (err: any) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: err.message }))
          }
        })

        server.middlewares.use('/api/ports', async (req, res) => {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            res.setHeader('Content-Type', 'application/json')
            try {
              const { probePorts } = await import('./electron/environment/ports')
              const ports = body ? JSON.parse(body) : []
              res.end(JSON.stringify(await probePorts(Array.isArray(ports) ? ports : [])))
            } catch (err: any) {
              res.statusCode = 500
              res.end(JSON.stringify({ error: err.message }))
            }
          })
        })

        server.middlewares.use('/api/install', async (req, res) => {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            try {
              const { binaryId } = JSON.parse(body || '{}')
              const { installBinary } = await import('./electron/environment/installer')
              const result = await installBinary(binaryId)
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify(result))
            } catch (err: any) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: err.message }))
            }
          })
        })

        server.middlewares.use('/api/scaffold', async (req, res) => {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            try {
              const payload = JSON.parse(body || '{}')
              // Accepts either raw ProjectSettings or { settings, options } (augment / dry-run).
              const settings = payload.settings && payload.options !== undefined ? payload.settings : payload
              const options = payload.settings && payload.options !== undefined ? payload.options : undefined
              const { scaffoldProject } = await import('./electron/scaffolding/generator')
              const result = await scaffoldProject(settings, options)
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify(result))
            } catch (err: any) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ success: false, error: err.message }))
            }
          })
        })

        // Streams install progress as newline-delimited JSON events (browser dev mode).
        server.middlewares.use('/api/install-deps', async (req, res) => {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            res.setHeader('Content-Type', 'application/x-ndjson')
            try {
              const { targetPath } = JSON.parse(body || '{}')
              const { installDependencies } = await import('./electron/environment/dependencies')
              await installDependencies(targetPath, progress => res.write(JSON.stringify(progress) + '\n'))
            } catch (err: any) {
              res.write(JSON.stringify({ type: 'done', result: { success: false, steps: [], output: '', error: err.message } }) + '\n')
            }
            res.end()
          })
        })

        server.middlewares.use('/api/import', async (req, res) => {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            try {
              const { projectDir } = JSON.parse(body || '{}')
              const { importProject } = await import('./electron/project/importer')
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify(await importProject(projectDir)))
            } catch (err: any) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ success: false, error: err.message }))
            }
          })
        })

        server.middlewares.use('/api/open-folder', async (req, res) => {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            try {
              const { targetPath } = JSON.parse(body || '{}')
              const { exec } = await import('child_process')
              const opener = process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open'
              exec(`${opener} "${targetPath}"`)
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ success: true }))
            } catch (err: any) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: err.message }))
            }
          })
        })

        server.middlewares.use('/api/open-vscode', async (req, res) => {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            try {
              const { targetPath } = JSON.parse(body || '{}')
              const { exec } = await import('child_process')
              exec(`code "${targetPath}"`)
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ success: true }))
            } catch (err: any) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: err.message }))
            }
          })
        })

        server.middlewares.use('/api/start-stack', async (req, res) => {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            try {
              const { targetPath } = JSON.parse(body || '{}')
              const { runStack } = await import('./electron/environment/stack')
              const result = await runStack(targetPath, 'up')
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify(result))
            } catch (err: any) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ success: false, error: err.message }))
            }
          })
        })

        server.middlewares.use('/api/stop-stack', async (req, res) => {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            try {
              const { targetPath } = JSON.parse(body || '{}')
              const { runStack } = await import('./electron/environment/stack')
              const result = await runStack(targetPath, 'down')
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify(result))
            } catch (err: any) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ success: false, error: err.message }))
            }
          })
        })
        server.middlewares.use('/api/select-directory', async (req, res) => {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', async () => {
            try {
              const { defaultPath } = JSON.parse(body || '{}')
              const { exec } = await import('child_process')
              const os = await import('os')
              const fs = await import('fs-extra')
              const path = await import('path')

              let startDir = defaultPath || os.homedir()
              try {
                if (!(await fs.pathExists(startDir))) startDir = os.homedir()
              } catch { startDir = os.homedir() }

              let cmd: string
              if (process.platform === 'win32') {
                cmd = `powershell -NoProfile -Command "[System.Reflection.Assembly]::LoadWithPartialName('System.Windows.Forms') | Out-Null; $f = New-Object System.Windows.Forms.FolderBrowserDialog; $f.SelectedPath = '${startDir.replace(/'/g, "''")}'; $f.Description = 'Select Parent Directory'; if($f.ShowDialog() -eq 'OK'){Write-Output $f.SelectedPath}"`
              } else if (process.platform === 'darwin') {
                cmd = `osascript -e 'tell application "Finder" to set result to POSIX path of (choose folder with prompt "Select Parent Directory" default location POSIX file "${startDir}")'`
              } else {
                cmd = `zenity --file-selection --directory --title="Select Parent Directory" --filename="${startDir}/" 2>/dev/null || kdialog --getexistingdirectory "${startDir}" 2>/dev/null`
              }

              exec(cmd, { timeout: 120000 }, (error, stdout) => {
                res.setHeader('Content-Type', 'application/json')
                if (error || !stdout?.trim()) {
                  res.end(JSON.stringify({ selected: null }))
                } else {
                  res.end(JSON.stringify({ selected: stdout.trim() }))
                }
              })
            } catch (err: any) {
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ selected: null, error: err.message }))
            }
          })
        })
      }
    }
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
  }
})
