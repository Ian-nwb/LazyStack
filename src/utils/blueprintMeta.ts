import cliPackage from '../../packages/cli/package.json'

/**
 * Version of the CLI that writes the same files as this build, recorded in every generated
 * `lazystack.json` as `$generator`. `upgrade` runs it from npm, so it must be a published version:
 * raise it whenever generated files change, and leave it alone for releases that skip npm.
 */
export const GENERATOR_VERSION: string = cliPackage.version

/** Metadata keys in an embedded `lazystack.json` that are not part of `ProjectSettings`. */
export interface BlueprintMeta {
  /** Blueprint format version. */
  $lazystack?: number
  /** LazyStack version that generated the project (added in 2.1.0). */
  $generator?: string
}

/** Splits an embedded blueprint into its metadata and the plain settings. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function splitBlueprint(raw: any): { meta: BlueprintMeta; settings: any } {
  const { $lazystack, $generator, ...settings } = raw || {}
  return { meta: { $lazystack, $generator }, settings }
}
