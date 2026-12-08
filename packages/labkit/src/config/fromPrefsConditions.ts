import {
  isPrefLeaf,
  type PrefCondition,
  type PrefGroup,
  type PrefLeaf,
  type PrefObject,
  type PrefSection,
  prefConditionPaths,
  resolvePrefGroupConditions,
} from '@weasel-js/prefs';
import { ownAt, setOwn } from './path';

/** The conditions a node of a prefs schema says of itself. */
export type Owner = { showIf?: PrefCondition; enableIf?: PrefCondition };

/** Every condition of each kind a node sits under, outermost first. */
export type Conditions = { showIf: readonly PrefCondition[]; enableIf: readonly PrefCondition[] };

export const NONE: Conditions = { showIf: [], enableIf: [] };

const under = (at: string, key: string): string => (at === '' ? key : `${at}.${key}`);

/** Whether `leaf` is a group's `object` leaf, as `prefsFromConfig` marks one. */
export const isGroupLeaf = (leaf: PrefLeaf): boolean => {
  const { group } = leaf as { group?: unknown };
  return leaf.kind === 'object' && typeof group === 'object' && group !== null;
};

/** `node`, declared in the group at `group`, with every test it and what it holds read from that group
 *  (`from: 'group'`) read from the root, as prefs reads it there. */
function resolvedIn<T extends object>(node: T, group: string): T {
  const segments = group === '' ? [] : group.split('.');
  let tree: Record<string, unknown> = { name: '', children: { node } };
  for (const segment of [...segments].reverse()) {
    const children: Record<string, unknown> = {};
    setOwn(children, segment, tree);
    tree = { name: '', children };
  }
  let out = resolvePrefGroupConditions(tree as unknown as PrefGroup) as unknown as Record<
    string,
    unknown
  >;
  for (const segment of segments)
    out = ownAt(out.children as Record<string, unknown>, segment) as typeof out;
  return (out.children as { node: T }).node;
}

/** A section's own conditions, read from the root. */
function ownConditions({ showIf, enableIf }: Owner, group: string): Owner {
  const said: Owner = {};
  if (showIf !== undefined) said.showIf = showIf;
  if (enableIf !== undefined) said.enableIf = enableIf;
  return resolvedIn(said, group);
}

/** `leaf`, at `path` in the group at `group`, with its tests read from the root. A group's `object` leaf is that
 *  group: its own tests read from itself, and its children, declared in it, are left for their own walk. */
function resolvedLeaf(leaf: PrefLeaf, group: string, path: string): PrefLeaf {
  if (!isGroupLeaf(leaf)) return resolvedIn(leaf, group);
  const { children, ...own } = leaf as PrefObject;
  return { ...resolvedIn(own, path), children } as PrefLeaf;
}

const withOwn = (above: Conditions, { showIf, enableIf }: Owner): Conditions => ({
  showIf: showIf === undefined ? above.showIf : [...above.showIf, showIf],
  enableIf: enableIf === undefined ? above.enableIf : [...above.enableIf, enableIf],
});

/** `leaf` answering to the conditions of the sections above it as well as its own, each kind folded into one. */
function conditioned(leaf: PrefLeaf, above: Conditions): PrefLeaf {
  const out = { ...leaf };
  for (const field of ['showIf', 'enableIf'] as const) {
    const all = leaf[field] === undefined ? above[field] : [...above[field], leaf[field]];
    if (all.length > 0) out[field] = all.length === 1 ? all[0] : { all };
  }
  return out;
}

/** `members`, at `at`, with `enableIf` on each leaf but the way to a path among `reads`. */
function sparedMembers(
  members: PrefSection['members'],
  at: string,
  reads: readonly string[],
  enableIf: PrefCondition,
): PrefSection['members'] {
  const out: PrefSection['members'] = {};
  for (const [key, child] of Object.entries(members)) {
    const path = under(at, key);
    const kept = !isPrefLeaf(child)
      ? { ...child, members: sparedMembers(child.members, at, reads, enableIf) }
      : reads.includes(path)
        ? child
        : reads.some((read) => read.startsWith(`${path}.`))
          ? sparedToward(child, path, reads, enableIf)
          : conditioned(child, { showIf: [], enableIf: [enableIf] });
    setOwn(out, key, kept);
  }
  return out;
}

/** `leaf`, at `path`, holding a field a switch's `enableIf` reads: that condition on each of its fields but the way
 *  to the switch, as prefs keeps only the way enabled. */
function sparedToward(
  leaf: PrefLeaf,
  path: string,
  reads: readonly string[],
  enableIf: PrefCondition,
): PrefLeaf {
  const { children } = leaf as Partial<PrefObject>;
  if (leaf.kind !== 'object' || children === undefined) return leaf;
  return { ...leaf, children: sparedMembers(children, path, reads, enableIf) } as PrefLeaf;
}

/**
 * `child`, a leaf directly at `path` in a section or a schema whose own conditions are `own`, under those and the
 * `above` ones, with its tests read from the root. A section's `enableIf` passes over a leaf directly in it that the
 * condition reads, its switch, and over one holding a field it reads, whose other fields it lands on instead.
 */
export function seated(
  child: PrefLeaf,
  path: string,
  own: Owner,
  above: Conditions,
  group: string,
): PrefLeaf {
  const leaf = resolvedLeaf(child, group, path);
  const within = withOwn(above, own);
  if (own.enableIf === undefined) return conditioned(leaf, within);
  const reads = prefConditionPaths(own.enableIf);
  const spared = { ...within, enableIf: above.enableIf };
  if (reads.includes(path)) return conditioned(leaf, spared);
  if (reads.some((read) => read.startsWith(`${path}.`)))
    return conditioned(sparedToward(leaf, path, reads, own.enableIf), spared);
  return conditioned(leaf, within);
}

/** Each leaf in `section` at its key, under its own and every enclosing section's `showIf` and `enableIf`, read from
 *  the root as prefs reads them in the group at `group`. Keys are relative to `at`. */
export function sectionLeaves(
  section: PrefSection,
  at: string,
  above: Conditions,
  group: string,
): Array<[string, PrefLeaf]> {
  const own = ownConditions(section, group);
  const within = withOwn(above, own);
  return Object.entries(section.members).flatMap(
    ([key, child]): Array<[string, PrefLeaf]> =>
      isPrefLeaf(child)
        ? [[key, seated(child, under(at, key), own, above, group)]]
        : sectionLeaves(child, at, within, group),
  );
}

/** The root of a prefs schema's own conditions, read from the root, and what its sections sit under. */
export function rootConditions(root: PrefSection): { own: Owner; within: Conditions } {
  const own = ownConditions(root, '');
  return { own, within: withOwn(NONE, own) };
}
