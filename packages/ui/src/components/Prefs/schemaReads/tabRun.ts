import {
  isPrefLeaf, prefLeafAt, prefSchemaHolding, prefSectionLeaves, prefValueAt, prefValueOrDefault, prefVariantOf,
  type PrefGroup, type PrefLeaf, type PrefList, type PrefObject, type PrefSection, type PrefUnion,
} from '@weasel-js/prefs';
import { getOwn } from '@weasel-js/registry';
import type { LeafContext } from '../../PrefsSource/types';
import { unionReads } from '../leafKinds/UnionPicker';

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

/** A value known to be held, boxed so that holding nothing (`undefined`) differs from not knowing. */
type Held = { value: unknown } | undefined;

/** What `held`, the value of `leaf`, holds under `key`. */
function heldUnder(leaf: PrefLeaf, held: Held, key: string): Held {
  if (!held) return undefined;
  const value = prefValueOrDefault(leaf, held.value);
  return { value: value !== null && typeof value === 'object' ? getOwn(value as Record<string, unknown>, key) : undefined };
}

/** The variants of `union` a field is looked for in: the one `held` is, a tag naming none read as the default, else
 *  every one, in schema order. */
function variantsHeld(union: PrefUnion, held: Held): PrefObject[] {
  const chosen = held && prefVariantOf(union, unionReads(union, prefValueOrDefault(union, held.value)))?.[1];
  return chosen ? [chosen] : Object.values(union.variants);
}

/**
 * The leaf `steps` below `leaf`: a field of an object or of a union's variant, or an entry of a list or a map. `held`
 * is `leaf`'s value, which picks a union's variant on the way; where it is not known, as over a mixed selection, the
 * first variant with the field is taken.
 */
function leafInside(leaf: PrefLeaf, steps: readonly string[], held: Held): PrefLeaf | undefined {
  if (steps.length === 0) return leaf;
  const under = heldUnder(leaf, held, steps[0]!);
  if (leaf.kind === 'list' || leaf.kind === 'map') {
    const { item } = leaf as Partial<PrefList>;
    return item && leafInside(item, steps.slice(1), under);
  }
  const holders = leaf.kind === 'object' ? [leaf as PrefObject] : leaf.kind === 'union' ? variantsHeld(leaf as PrefUnion, held) : [];
  for (const holder of holders) {
    const field = prefSectionLeaves(holder.children).find(([key]) => key === steps[0])?.[1];
    const found = field && leafInside(field, steps.slice(1), under);
    if (found) return found;
  }
  return undefined;
}

/** The value at `path` as the surface of `ctx` holds it: from its values, else its source where its targets agree. */
function heldAt(ctx: LeafContext, path: string): Held {
  if (ctx.values !== undefined) return { value: prefValueAt(ctx.values, path) };
  const reading = ctx.source.valueAt(path);
  return reading.mixed ? undefined : { value: reading.value };
}

/** The children of the object leaf `ctx` draws, or of the union's variant, as the schema of its source has them before
 *  a condition hides any. Undefined where that schema does not say. */
export function objectChildren(ctx: LeafContext): PrefObject['children'] | undefined {
  const { source, path } = ctx;
  const schema = prefSchemaHolding(source.schema, path, source.over);
  const steps = path.split('.');
  for (let n = steps.length; n > 0; n--) {
    const at = steps.slice(0, n).join('.');
    const top = prefLeafAt(schema, at);
    if (top === undefined) continue;
    const leaf = leafInside(top, steps.slice(n), heldAt(ctx, at));
    if (leaf?.kind === 'object') return (leaf as PrefObject).children;
    return leaf?.kind === 'union' ? prefVariantOf(leaf as PrefUnion, unionReads(leaf as PrefUnion, ctx.mixed ? ctx.each[0] : ctx.value))?.[1].children : undefined;
  }
  return undefined;
}
