import {
  isPrefLeaf,
  isPrefSection,
  type PrefGroup,
  type PrefLeaf,
  type PrefObject,
  type PrefSection,
  prefChildrenOf,
  prefHoldsValue,
  prefSectionLeaves,
  repairPrefValue,
} from '@weasel-js/prefs';
import {
  configSegments,
  configValueAt,
  schemaChildAt,
  schemaNodeAt,
  withConfigValueAt,
} from './path';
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

/** The field among `fields` whose key is `path`, else the one with the longest key `path` lies under (of `style`
 *  and `style.border`, `style.border.width` is the latter's), as prefs reads a section's dotted keys. */
function fieldHolding(
  fields: readonly [string, PrefLeaf][],
  path: string,
): [string, PrefLeaf] | undefined {
  let found: [string, PrefLeaf] | undefined;
  for (const field of fields) {
    if (field[0] === path) return field;
    if (
      path.startsWith(`${field[0]}.`) &&
      (found === undefined || field[0].length > found[0].length)
    )
      found = field;
  }
  return found;
}

/** The leaf at `path` among `fields`, or inside an object leaf among them, a field of a field included. */
function fieldLeafAt(fields: readonly [string, PrefLeaf][], path: string): PrefLeaf | undefined {
  const found = fieldHolding(fields, path);
  if (found === undefined) return undefined;
  const [key, leaf] = found;
  if (key === path) return leaf;
  return leaf.kind === 'object'
    ? fieldLeafAt(prefSectionLeaves(prefChildrenOf(leaf as PrefObject)), path.slice(key.length + 1))
    : undefined;
}

/**
 * The leaf at `path` in `schema`, of either form (a segment per key under a group, a leaf's whole key under a
 * section), and an object leaf's field, at any depth. Not an entry of a list or a map, nor a union's field, which
 * are no setting of their own.
 */
export function schemaLeafAt(schema: PrefGroup | PrefSection, path: string): PrefLeaf | undefined {
  if (isPrefSection(schema)) return fieldLeafAt(prefSectionLeaves(schema.members), path);
  const steps = configSegments(path);
  let node: PrefLeaf | PrefGroup | undefined = schema;
  for (let i = 0; i < steps.length; i++) {
    if (node === undefined) return undefined;
    if (isPrefLeaf(node)) {
      return node.kind === 'object'
        ? fieldLeafAt(
            prefSectionLeaves(prefChildrenOf(node as PrefObject)),
            steps.slice(i).join('.'),
          )
        : undefined;
    }
    node = schemaChildAt(node, steps[i] as string);
  }
  return node !== undefined && isPrefLeaf(node) ? node : undefined;
}

/** The setting at `path`: the leaf holding a value there, an object leaf's field included, in the schema or, where
 *  the schema has no leaf there, in `over`. A label, action or separator is no setting. An alias holds no value,
 *  so its target in `over` answers. */
export function configLeafAt(schema: ConfigLeafSchema, path: string): PrefLeaf | undefined {
  const own = schemaLeafAt(schema.group, path);
  if (own !== undefined && own.kind !== 'alias') return prefHoldsValue(own) ? own : undefined;
  if (own === undefined && schemaNodeAt(schema.group, path) !== undefined) return undefined;
  const found = schema.over && schemaLeafAt(schema.over, path);
  return found !== undefined && prefHoldsValue(found) ? found : undefined;
}
