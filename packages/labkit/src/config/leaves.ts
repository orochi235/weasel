import {
  isPrefLeaf,
  type PrefGroup,
  type PrefLeaf,
  prefHoldsValue,
  prefLeafAt,
  repairPrefValue,
} from '@weasel-js/prefs';
import { configValueAt, schemaNodeAt, withConfigValueAt } from './path';
import { heldAsSplit, mapSplitValues } from './splitValue';
import type { ResolvedConfig } from './types';

/** Every leaf in a resolved schema, in schema order, with its dotted path.
 *  Not `prefLeaves`, which rejects the `$version` key a prefs store reserves. */
export function* configLeaves(group: PrefGroup, at = ''): Generator<[string, PrefLeaf]> {
  for (const [key, child] of Object.entries(group.children)) {
    const path = at === '' ? key : `${at}.${key}`;
    if (isPrefLeaf(child)) yield [path, child];
    else yield* configLeaves(child, path);
  }
}

/**
 * `config` with each value its schema describes read the way a prefs store reads a stored one
 * (`repairPrefValue`): a number clamped into its range, and a value of the wrong kind, or an enum's
 * option no longer offered, read as the leaf's default; a split value has each of its values read so. A path holding
 * nothing stays empty, and a
 * key no leaf describes is kept. The input is left alone.
 */
export function repairedConfig<T>(group: PrefGroup, config: T): T {
  let out = config;
  for (const [path, leaf] of configLeaves(group)) {
    if (!prefHoldsValue(leaf)) continue;
    const held = configValueAt(out, path);
    if (held === undefined) continue;
    // A split is repaired option by option, as prefs' store reads one, rather than taken for a value of the leaf's.
    const read = heldAsSplit(leaf, held)
      ? mapSplitValues(held, (value) => repairPrefValue(leaf, value))
      : repairPrefValue(leaf, held);
    if (read !== held) out = withConfigValueAt(out, path, read);
  }
  return out;
}

/** What says which paths hold a setting: a schema, and the one its aliases point into. */
export type ConfigLeafSchema = Pick<ResolvedConfig, 'group' | 'over'>;

/** The leaf at `path`, an object leaf's field included. An alias holds no value, so its target in `over` answers. */
export function configLeafAt(schema: ConfigLeafSchema, path: string): PrefLeaf | undefined {
  const own = schemaNodeAt(schema.group, path);
  if (own && !(isPrefLeaf(own) && own.kind === 'alias')) return isPrefLeaf(own) ? own : undefined;
  return schema.over && prefLeafAt(schema.over, path);
}
