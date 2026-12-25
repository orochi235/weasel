import { isPrefLeaf, type PrefLeaf, prefFitsHeading } from '@weasel-js/prefs';
import { drawsOwn } from './drawsOwn';
import { schemaNodeAt } from './path';
import { repeatsExactly, stutters, warnOfStutter, warnOnce } from './stutter';
import type { LeafRenderer, ResolvedConfig } from './types';

/** The leaf heading a run of rows: the first marked `.heading()` whose
 *  control fits there, as prefs picks it, or a first row whose label is
 *  `heading`'s exactly, which is warned about as the authoring mistake it is
 *  (one that only looks like a form of it is warned about and stays a row). Undefined
 *  when neither applies, or the leaf's control is too big to sit beside a
 *  title — only a switch, a checkbox, a select or segments fit, on a leaf that
 *  cannot go auto. */
export function headingLeaf(
  resolved: ResolvedConfig,
  heading: unknown,
  paths: readonly string[],
  renderers?: Record<string, LeafRenderer>,
): { path: string; leaf: PrefLeaf } | undefined {
  const leafAt = (path: string): PrefLeaf | undefined => {
    const found = schemaNodeAt(resolved.group, path);
    return found && isPrefLeaf(found) ? found : undefined;
  };
  const fits = (path: string, leaf: PrefLeaf): boolean =>
    prefFitsHeading(leaf) && !drawsOwn(resolved, renderers, path, leaf);
  const marks = paths.flatMap((p) => {
    const leaf = leafAt(p);
    return leaf?.heading === true ? [{ path: p, leaf }] : [];
  });
  if (marks.length > 0) {
    const first = marks.find((m) => fits(m.path, m.leaf));
    for (const m of marks) {
      if (m === first) continue;
      const why =
        first !== undefined && fits(m.path, m.leaf)
          ? `${first.path}, marked before it, takes the heading`
          : 'only a boolean or enum with a built-in control and no auto can sit in a heading';
      warnOnce(
        resolved,
        `heading|${m.path}`,
        `${m.path} is marked .heading(), but ${why}; it stays a row.`,
      );
    }
    return first;
  }
  const path = paths[0];
  const leaf = path === undefined ? undefined : leafAt(path);
  if (path === undefined || leaf === undefined) return undefined;
  if (typeof heading !== 'string' || !stutters(heading, leaf.name)) return undefined;
  const lifted = repeatsExactly(heading, leaf.name) && fits(path, leaf);
  warnOfStutter(resolved, heading, path, leaf.name, lifted);
  return lifted ? { path, leaf } : undefined;
}
