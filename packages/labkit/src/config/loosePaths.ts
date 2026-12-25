import type { PrefGroup } from '@weasel-js/prefs';
import type { ResolvedConfig } from './types';

/** A group's paths that no section inside it claims, in schema order: what a panel draws first, ahead of the
 *  group's sections, and what a prefs export lists first for the same reason. */
export function loosePathsIn(resolved: ResolvedConfig, group: PrefGroup, at: string): string[] {
  const sectioned = new Set(resolved.sections.filter((s) => s.at === at).flatMap((s) => s.paths));
  return Object.keys(group.children)
    .map((key) => (at === '' ? key : `${at}.${key}`))
    .filter((p) => !sectioned.has(p));
}
