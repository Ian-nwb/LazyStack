/**
 * Prints {"<techId>": "<sha256>"} for every Docker-capable framework: a fingerprint of its starter
 * files plus its Dockerfile and .dockerignore. The "Build starters" workflow runs it on the base and
 * head commits and Docker-builds only the frameworks whose fingerprint changed (or that are new).
 * Run with `npm run starter:hashes`.
 */
import crypto from 'node:crypto'
import { getStarterFilesForTech } from '../electron/scaffolding/templates/appTemplates'
import { getDockerfileForTech } from '../electron/scaffolding/templates/docker'
import { TECH_CATALOG, isHostOnlyTech } from '../src/data/frameworks'

const hashes: Record<string, string> = {}
for (const tech of TECH_CATALOG) {
  if (isHostOnlyTech(tech.id)) continue
  const port = tech.defaultPort || 8080
  const files = getStarterFilesForTech(tech.id, 'app', port)
  const { dockerfile, dockerignore } = getDockerfileForTech(tech.id, port, 'app')
  const hash = crypto.createHash('sha256')
  for (const name of Object.keys(files).sort()) hash.update(`${name}\0${files[name]}\0`)
  hash.update(`${dockerfile}\0${dockerignore}`)
  hashes[tech.id] = hash.digest('hex')
}
console.log(JSON.stringify(hashes))
