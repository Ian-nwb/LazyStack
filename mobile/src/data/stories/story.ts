/**
 * Where each entry comes from. The first year is that of the first commit, package or public release. The years of
 * versions were checked against Git tags and the package registries in December 2026; mobile/scripts/releases.mjs reads the
 * newest version from there. The stories, and what an entry is good and bad at, are common knowledge told in a few words.
 */
export interface Story {
  since: number
  by: string
  text: string
  moments: Array<[year: number, what: string]>
  strong: string[]
  weak: string[]
  /** Ids of entries it grew out of or copies its style from. */
  from: string[]
}
const parts = (list: string) => list.split(' | ')
/** `moments` reads '1996 First release | 2007 Version 2', oldest first. */
export function story(by: string, text: string, moments: string, strong: string, weak: string, from = ''): Story {
  const list = parts(moments).map((item): [number, string] => [+item.slice(0, 4), item.slice(5)])
  return { since: list[0][0], by, text, moments: list, strong: parts(strong), weak: parts(weak), from: from.split(' ').filter(Boolean) }
}
