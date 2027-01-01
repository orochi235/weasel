import {
  isPrefLeaf, prefLeafAt, prefSchemaHolding, prefValueAt, prefValueOrDefault, prefVariantOf,
  type PrefGroup, type PrefLeaf, type PrefObject, type PrefSection, type PrefUnion,
} from '@weasel-js/prefs';
import { prefLeavesHoldingIn } from '@weasel-js/prefs-schema/internal';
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

/** Read the walker’s relative path, where a literal map-key dot is escaped. */
function heldInside(held: Held, path: string): Held {
  if (!held || path === '') return held;
  let value = held.value;
  for (const step of path.match(/(?:\\[.\\]|[^.])+/g) ?? []) {
    value = value !== null && typeof value === 'object'
      ? getOwn(value as Record<string, unknown>, step.replace(/\\([.\\])/g, '$1'))
      : undefined;
  }
  return { value };
}

function leafInside(top: PrefLeaf, path: string, held: Held): PrefLeaf | undefined {
  const root = held && { value: prefValueOrDefault(top, held.value) };
  const found = prefLeavesHoldingIn(top, path, {
    hasEntry: (at, key) => {
      if (!root) return true;
      const value = heldInside(root, at)?.value;
      return value === undefined || (value !== null && typeof value === 'object' && Object.hasOwn(value, key));
    },
    readsObject: () => true,
  });
  if (!Array.isArray(found)) return undefined;
  return found.find(({ variants }) => variants?.every(({ at, key }) => {
    const value = heldInside(root, at);
    if (!value) return true;
    const union = leafInside(top, at, root);
    if (union?.kind !== 'union') return false;
    const schema = union as PrefUnion;
    return prefVariantOf(schema, unionReads(schema, prefValueOrDefault(schema, value.value)))?.[0] === key;
  }) ?? true)?.leaf;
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
    const leaf = leafInside(top, steps.slice(n).join('.'), heldAt(ctx, at));
    if (leaf?.kind === 'object') return (leaf as PrefObject).children;
    return leaf?.kind === 'union' ? prefVariantOf(leaf as PrefUnion, unionReads(leaf as PrefUnion, ctx.mixed ? ctx.each[0] : ctx.value))?.[1].children : undefined;
  }
  return undefined;
}
