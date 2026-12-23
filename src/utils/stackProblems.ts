import type { ProjectSettings } from '../types'
import { validateAppVariables } from './appVariables'
import { validateFolderName, validatePath } from './pathValidation'
import { describePortConflict, findPortConflicts, findReservedPortWarnings } from './portCheck'

export interface StackProblems { errors: string[]; warnings: string[] }

/** What stops this stack from being generated, and what is only worth knowing. */
export function findStackProblems(settings: ProjectSettings): StackProblems {
  const errors: string[] = []
  const name = validateFolderName(settings.projectName, 'project')
  if (!name.valid) errors.push(name.error || 'Project name is invalid')
  const parent = validatePath(settings.parentDir)
  if (!parent.valid) errors.push(`Parent location: ${parent.error}`)
  for (const app of settings.apps) {
    const folder = validateFolderName(app.folderName, 'app')
    if (!folder.valid) errors.push(`App folder '${app.folderName || 'unnamed'}': ${folder.error}`)
    const variables = validateAppVariables(app)
    if (variables) errors.push(variables)
  }
  const folders = settings.apps.map(app => app.folderName?.trim().toLowerCase()).filter(Boolean)
  const duplicates = [...new Set(folders.filter((item, index) => folders.indexOf(item) !== index))]
  if (duplicates.length) errors.push(`Duplicate app folder name: ${duplicates.join(', ')}`)
  for (const conflict of findPortConflicts(settings)) errors.push(describePortConflict(conflict))
  return { errors, warnings: findReservedPortWarnings(settings) }
}
