/** The history behind every framework, database and proxy in one list. */
import { JS } from './stories/js'
import { NATIVE } from './stories/native'
import { SERVER } from './stories/server'
import { STORES } from './stories/stores'
import type { Story } from './stories/story'

export type { Story }
export const STORIES: Record<string, Story> = { ...NATIVE, ...JS, ...SERVER, ...STORES }
