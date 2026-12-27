import type { Result, Stack } from '../../../src/planner/engine'
import { diagram, loadTest as sharedLoadTest, markdown as sharedMarkdown } from '../../../src/planner/export'
import { toSettings } from './store'

export { diagram }
export const markdown = (stack: Stack, result: Result, title: string) => sharedMarkdown(stack, result, title, 'LazyStack Pocket')
export const loadTest = (stack: Stack, result: Result) => sharedLoadTest(stack, result, 'LazyStack Pocket')
/** The project file that `lazystack scaffold --config` and the desktop app open. */
export const blueprint = (stack: Stack) => `${JSON.stringify(toSettings(stack), null, 2)}\n`
/** The same Compose file LazyStack writes. Loaded only when asked for: it brings the generator along. */
export async function compose(stack: Stack): Promise<string> {
  const { generateDockerCompose } = await import('../../../electron/scaffolding/templates/docker')
  return generateDockerCompose(toSettings(stack))
}
