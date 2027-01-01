// The one reset policy every params surface runs: what a reset reaches, and whether a leaf already is at it.
// `resetPlans` says what the reset writes; a source says what it reads.

import { prefNodeAt, prefResets, readingIsAtReset, resetEntries, type LeafReading, type ResetWrite } from '../autoReset';
import { isPrefLeaf, prefAliasTarget, prefLeafAt, type PrefAlias, type PrefGroup, type PrefLeaf, type PrefSection } from '@weasel-js/prefs-schema';
import type { PrefResetTarget, PrefsSource } from './prefsSource';

/** What a reset reads of `source`: nothing for a leaf an `enableIf` disables, which no reset reaches. */
export function resetReader(source: Pick<PrefsSource, 'stateAt' | 'valueAt'>): (path: string, leaf?: PrefLeaf) => LeafReading | undefined {
  return (path, leaf) => (!source.stateAt(path).enabled ? undefined : source.valueAt(path, leaf));
}

/** The schema a source finds the node at `path` in: `over` where `schema` holds nothing there or only an alias,
 *  which holds no value, so an alias sitting at its target's own path does not shadow the target. */
export function sourceRootAt(schema: PrefGroup | PrefSection, over: PrefGroup | PrefSection | undefined, path: string): PrefGroup | PrefSection {
  if (!over) return schema;
  const own = prefNodeAt(schema, path);
  return own === undefined || (isPrefLeaf(own) && own.kind === 'alias') ? over : schema;
}

/** The writes a reset of the leaves and groups `targets` names makes in `source`, one per path where they overlap. A
 *  path names what a read of it does; an alias of the layout is followed where `over` holds nothing at its path. */
export function sourceResetPlan(source: Pick<PrefsSource, 'schema' | 'over' | 'stateAt' | 'valueAt' | 'isAtReset'>, targets: readonly PrefResetTarget[]): ResetWrite[] {
  const { schema, over } = source;
  const read = resetReader(source);
  const atReset = source.isAtReset?.bind(source);
  const targetOf = (leaf: PrefLeaf, at: string) => source.stateAt(at).enabled
    ? prefAliasTarget(leaf as PrefAlias, (path) => prefLeafAt(over ?? schema, path))
    : undefined;
  const plan = targets.flatMap((target) => {
    if (typeof target !== 'string') return prefResets(target.leaf, target.path, targetOf);
    const node = prefNodeAt(sourceRootAt(schema, over, target), target) ?? prefNodeAt(schema, target);
    return node ? prefResets(node, target, targetOf) : [];
  });
  const seen = new Set<string>();
  return resetEntries(plan.filter(({ path }) => !seen.has(path) && seen.add(path)), read, atReset);
}

/** Whether every leaf at or under `path` already is as a reset leaves it. */
export function sourceIsAtReset(source: Pick<PrefsSource, 'schema' | 'over' | 'stateAt' | 'valueAt' | 'isAtReset'>, path: string): boolean {
  return sourceResetPlan(source, [path]).length === 0;
}

/** Whether the leaf at `path` already is as a reset leaves it, disabled or not: what a row's own reset reads. */
export function sourceLeafIsAtReset(source: Pick<PrefsSource, 'valueAt' | 'isAtReset'>, path: string, leaf: PrefLeaf): boolean {
  // A leaf no reset reaches, a readout's, is at its reset whatever its owner says.
  if (source.isAtReset && prefResets(leaf, path).length > 0) return source.isAtReset(path, leaf);
  return readingIsAtReset(leaf, source.valueAt(path, leaf));
}

/** Runs `plan` through `write`, one call per leaf. */
export function writeResetPlan(plan: readonly ResetWrite[], write: (path: string, value: unknown) => void): void {
  for (const { path, value } of plan) write(path, value);
}
