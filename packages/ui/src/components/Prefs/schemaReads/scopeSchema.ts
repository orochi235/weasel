import { isPrefLeaf, isPrefSection, prefAliasTarget, prefLeafAt, type PrefAlias, type PrefGroup, type PrefLeaf, type PrefSection } from '@weasel-js/prefs';
import type { PrefsFormLayer, PrefsFormScope } from '@weasel-js/prefs/react';
import { setOwn } from '@weasel-js/registry';
import { prefDrawsNoControl } from '../leafKinds/PrefWords';
import { heldLeaf } from '../leafDrawing/readout';
import { heldReason } from '../row/rowNotes';

/** What is left of a node: `null` for one dropped. */
interface Left<T> {
  node: T | null;
  /** It holds a leaf that shows a value or runs something, and not text alone. */
  live: boolean;
  /** Something under it was dropped. */
  cut: boolean;
}

const runs = (leaf: PrefLeaf): boolean => leaf.kind === 'action' || leaf.kind === 'actions';

/** Draws `leaf`, whose value lives at `path`, as the scope and the layer leave it. */
function leafIn(leaf: PrefLeaf, path: string, scope: PrefsFormScope | undefined, layer: PrefsFormLayer | undefined): PrefLeaf | null {
  const row = scope?.rows.get(path);
  if (scope?.option !== undefined && !row) return null;
  if (layer?.rows.get(path)?.held?.why === 'layer') return null;
  const disabledReason = heldReason(layer, path);
  if (!row?.held && disabledReason === undefined) return leaf;
  return {
    ...(row?.held ? heldLeaf(leaf) : leaf),
    // No part of an empty `any` holds, so the form's conditions disable the leaf with every field in it.
    ...(disabledReason === undefined ? {} : { enableIf: { any: [] }, disabledReason }),
  };
}

/** `schema` as a scope draws it. Below the shared value: leaves with no row dropped, with groups left holding no split pref.
 *  Anywhere: held leaves marked `readout`. The same object when nothing changes. */
export function scopeSchema<T extends PrefGroup | PrefSection>(
  schema: T, scope: PrefsFormScope | undefined, layer: PrefsFormLayer | undefined, over?: PrefGroup | PrefSection,
): T {
  if (!scope && !layer) return schema;
  const isBelow = scope?.option !== undefined;
  const targets = over ?? schema;

  const leafLeft = (leaf: PrefLeaf, own: string): Left<PrefLeaf> => {
    if (prefDrawsNoControl(leaf)) return { node: leaf, live: false, cut: false };
    // An alias of nothing is drawn as the fault it is.
    const target = leaf.kind === 'alias' ? prefAliasTarget(leaf as PrefAlias, (at) => prefLeafAt(targets, at)) : { path: own, leaf };
    if (!target) return { node: leaf, live: true, cut: false };
    const node = runs(target.leaf) ? (isBelow ? null : leaf) : leafIn(leaf, target.path, scope, layer);
    return { node, live: node !== null, cut: node === null };
  };

  const childrenLeft = <C extends PrefLeaf | PrefGroup | PrefSection>(held: Record<string, C>, pathOf: (key: string, child: C) => string): Left<Record<string, C>> => {
    const out: Record<string, C> = {};
    let live = false;
    let cut = false;
    let changed = false;
    for (const [key, child] of Object.entries(held)) {
      const at = pathOf(key, child);
      const left = isPrefLeaf(child) ? leafLeft(child, at) : groupLeft(child, at);
      live ||= left.live;
      cut ||= left.cut;
      changed ||= left.node !== child;
      if (left.node !== null) setOwn(out, key, left.node as C);
    }
    return { node: changed ? out : held, live, cut };
  };

  const inside = <G extends PrefGroup | PrefSection>(group: G, path: string): Left<G> => {
    if (isPrefSection(group)) {
      // A section adds nothing to its members' paths.
      const { node, ...rest } = childrenLeft<PrefLeaf | PrefSection>(group.members, (key, child) => (isPrefLeaf(child) ? (path === '' ? key : `${path}.${key}`) : path));
      return { node: node === group.members ? group : { ...group, members: node! }, ...rest };
    }
    const { children } = group as PrefGroup;
    const { node, ...rest } = childrenLeft<PrefLeaf | PrefGroup>(children, (key) => (path === '' ? key : `${path}.${key}`));
    return { node: node === children ? group : { ...group, children: node! }, ...rest };
  };

  const groupLeft = (group: PrefGroup | PrefSection, path: string): Left<PrefGroup | PrefSection> => {
    const left = inside(group, path);
    const isBare = Object.keys(isPrefSection(group) ? group.members : group.children).length === 0;
    // One the schema left empty is the form's to draw or not (`showEmpty`).
    const dropped = !left.live && !isBare && (left.cut || isBelow);
    return dropped ? { node: null, live: false, cut: true } : left;
  };

  return inside(schema, '').node!;
}
