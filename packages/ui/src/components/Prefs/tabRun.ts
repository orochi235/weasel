import {
  isPrefLeaf, prefLeafAt, prefSchemaHolding, prefSectionLeaves, prefVariantOf,
  type PrefGroup, type PrefLeaf, type PrefList, type PrefObject, type PrefSection, type PrefUnion,
} from '@weasel-js/prefs';
import { getOwn } from '@weasel-js/registry';
import type { LeafContext } from '../PrefsSource/types';

/** The children of a group or a section by key, in schema order. */
export type Siblings = Readonly<Record<string, PrefLeaf | PrefGroup | PrefSection>>;

/**
 * What a strip holding the tab `key` is keyed by: the first of the neighboring tabs `key` sits among in `siblings`,
 * the children as the schema has them before a condition hides any. A strip so keyed stays one strip, with its open
 * tab, while the tabs ahead of that one come and go. `key` itself where `siblings` lacks it, as for a drop's placeholder.
 */
export function tabRunKey(siblings: Siblings | undefined, key: string): string {
  let first: string | undefined;
  for (const [at, node] of Object.entries(siblings ?? {})) {
    first = !isPrefLeaf(node) && node.as === 'tab' ? first ?? at : undefined;
    if (at === key) return first ?? key;
  }
  return key;
}

/** The children of the group at `path` under `root`, which has no conditions applied. */
export function groupChildren(root: PrefGroup | undefined, path: string): Siblings | undefined {
  let node: PrefLeaf | PrefGroup | undefined = root;
  for (const key of path === '' ? [] : path.split('.')) {
    if (node === undefined || isPrefLeaf(node)) return undefined;
    node = getOwn(node.children, key);
  }
  return node === undefined || isPrefLeaf(node) ? undefined : node.children;
}

/** The leaf `steps` below `leaf`: a field of an object or of a union's variant, or an entry of a list or a map. */
function leafInside(leaf: PrefLeaf, steps: readonly string[]): PrefLeaf | undefined {
  if (steps.length === 0) return leaf;
  if (leaf.kind === 'list' || leaf.kind === 'map') {
    const { item } = leaf as Partial<PrefList>;
    return item && leafInside(item, steps.slice(1));
  }
  const holders = leaf.kind === 'object' ? [leaf as PrefObject] : leaf.kind === 'union' ? Object.values((leaf as PrefUnion).variants) : [];
  for (const holder of holders) {
    const field = prefSectionLeaves(holder.children).find(([key]) => key === steps[0])?.[1];
    const found = field && leafInside(field, steps.slice(1));
    if (found) return found;
  }
  return undefined;
}

/** The children of the object leaf `ctx` draws, or of the union's variant, as the schema of its source has them before
 *  a condition hides any. Undefined where that schema does not say. */
export function objectChildren(ctx: LeafContext): PrefObject['children'] | undefined {
  const { source, path } = ctx;
  const schema = prefSchemaHolding(source.schema, path, source.over);
  const steps = path.split('.');
  for (let n = steps.length; n > 0; n--) {
    const top = prefLeafAt(schema, steps.slice(0, n).join('.'));
    if (top === undefined) continue;
    const leaf = leafInside(top, steps.slice(n));
    if (leaf?.kind === 'object') return (leaf as PrefObject).children;
    return leaf?.kind === 'union' ? prefVariantOf(leaf as PrefUnion, ctx.value)?.[1].children : undefined;
  }
  return undefined;
}
