import { isPrefLeaf, type PrefGroup, type PrefLeaf, prefCanAuto } from '@weasel-js/prefs';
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

/** Whether the leaf at `path` needs its whole row, so no pair or bar takes its control alone: something else draws
 *  it, or it can go auto, which only its row shows and toggles. */
export function keepsOwnRow(
  resolved: ResolvedConfig,
  renderers: Record<string, LeafRenderer> | undefined,
  path: string,
  leaf: PrefLeaf,
): boolean {
  return drawsOwn(resolved, renderers, path, leaf) || prefCanAuto(leaf);
}

/**
 * The leaf at `path` if it may share a row with its neighbors: `pair` is
 * presentational, so a leaf that needs its whole row (`keepsOwnRow`), or whose
 * control does, keeps its own row instead.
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
  if (keepsOwnRow(resolved, renderers, path, found)) return undefined;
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
