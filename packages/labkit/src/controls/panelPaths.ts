import { isPrefLeaf, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { drawsOwn } from '../config/drawsOwn';
import { schemaNodeAt } from '../config/path';
import type { LeafRenderer, ResolvedConfig } from '../config/types';
import { isSliderLeaf, probeField } from './fields';

/** Whether anything at `path` draws: a visible leaf, or a group with one inside it. */
export function drawsAnyAt(
  resolved: ResolvedConfig,
  visible: (path: string) => boolean,
  path: string,
): boolean {
  if (!visible(path)) return false;
  const found = schemaNodeAt(resolved.group, path);
  if (!found || isPrefLeaf(found)) return found !== undefined;
  return Object.keys(found.children).some((key) => drawsAnyAt(resolved, visible, `${path}.${key}`));
}

/** A group's paths that no section inside it claims, in schema order. */
export function loosePathsIn(resolved: ResolvedConfig, group: PrefGroup, at: string): string[] {
  const sectioned = new Set(resolved.sections.filter((s) => s.at === at).flatMap((s) => s.paths));
  return Object.keys(group.children)
    .map((key) => (at === '' ? key : `${at}.${key}`))
    .filter((p) => !sectioned.has(p));
}

/**
 * The leaf at `path` if it may share a row with its neighbors: `pair` is
 * presentational, so a leaf whose control the lab draws itself, or one whose
 * control needs the whole row, keeps its own row instead.
 */
export function pairableAt(
  resolved: ResolvedConfig,
  renderers: Record<string, LeafRenderer> | undefined,
  visible: (path: string) => boolean,
  path: string,
): readonly [path: string, leaf: PrefLeaf] | undefined {
  const found = schemaNodeAt(resolved.group, path);
  if (!found || !isPrefLeaf(found)) return undefined;
  if (!visible(path)) return undefined;
  if (drawsOwn(resolved, renderers, path, found)) return undefined;
  // A cell is one bare control, so a leaf with no one field keeps its row.
  if (isSliderLeaf(found) || probeField(found) === null) return undefined;
  return [path, found];
}

/** The key of the strip of tabs whose first drawn tab is `first`, among sibling `paths`: the first of the tabs
 *  running up to it in schema order, drawn or not, so hiding a tab ahead of the picked one keeps the strip and
 *  its pick. */
export function tabRunKey(
  paths: readonly string[],
  first: string,
  isTab: (path: string) => boolean,
): string {
  let i = paths.indexOf(first);
  while (i > 0 && isTab(paths[i - 1] as string)) i--;
  return paths[i] ?? first;
}

