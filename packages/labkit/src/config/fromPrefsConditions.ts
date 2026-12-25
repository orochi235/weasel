import {
  isPrefLeaf,
  type PrefCondition,
  type PrefGroup,
  type PrefLeaf,
  type PrefList,
  type PrefMap,
  type PrefObject,
  type PrefSection,
  type PrefUnion,
  prefConditionPaths,
  resolvePrefGroupConditions,
} from '@weasel-js/prefs';
import { ownAt, setOwn } from './path';

/** The conditions a node of a prefs schema says of itself. */
export type Owner = { showIf?: PrefCondition; enableIf?: PrefCondition };

/** Every condition of each kind a node sits under, outermost first. */
type Conditions = { showIf: readonly PrefCondition[]; enableIf: readonly PrefCondition[] };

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

/** An enclosing section's `enableIf`, read from the root: what it says, the paths it reads, and the paths of the
 *  leaves it holds, through any sections inside it. */
export interface Gate {
  readonly when: PrefCondition;
  readonly reads: readonly string[];
  readonly holds: readonly string[];
}

/** What a leaf sits under: every enclosing section's `showIf`, and every enclosing `enableIf` as a {@link Gate},
 *  outermost first. */
export interface Seat {
  readonly showIf: readonly PrefCondition[];
  readonly gates: readonly Gate[];
}

export const NO_SEAT: Seat = { showIf: [], gates: [] };

/** Whether one of `reads` is `path` (`'at'`) or a path inside it (`'inside'`). A `*` step, an entry of a list or a
 *  map, matches any step. */
function readOf(reads: readonly string[], path: string): 'at' | 'inside' | undefined {
  const ours = path.split('.');
  let found: 'at' | 'inside' | undefined;
  for (const read of reads) {
    const theirs = read.split('.');
    if (theirs.length < ours.length) continue;
    if (!ours.every((step, i) => step === theirs[i] || step === '*')) continue;
    if (theirs.length === ours.length) return 'at';
    found = 'inside';
  }
  return found;
}

/** The paths of every leaf among `members`, through any sections, under `at`. */
function leafPathsIn(members: PrefSection['members'], at: string): string[] {
  return Object.entries(members).flatMap(([key, child]) =>
    isPrefLeaf(child) ? [under(at, key)] : leafPathsIn(child.members, at),
  );
}

/** `seat` inside a section, at `at`, whose own conditions read from the root are `own`. */
function seatIn(seat: Seat, own: Owner, members: PrefSection['members'], at: string): Seat {
  const showIf = own.showIf === undefined ? seat.showIf : [...seat.showIf, own.showIf];
  if (own.enableIf === undefined) return { showIf, gates: seat.gates };
  const gate: Gate = {
    when: own.enableIf,
    reads: prefConditionPaths(own.enableIf),
    holds: leafPathsIn(members, at),
  };
  return { showIf, gates: [...seat.gates, gate] };
}

/**
 * A gate's condition as it lands on the leaf at `path`, from `gates[i]`, as prefs judges it. Each inner gate out to
 * the innermost whose section holds what this one reads is on the way to this one's switch, so while one of them
 * fails, this one leaves the leaf to it: the leaf then answers to that inner gate's own landing, which spares only the
 * way to its switch in turn. Otherwise a chain of switches, each sitting in the next one's section, could lock each
 * other off. Inside a leaf holding this one's switch, the nearest failing gate is the one whose way is spared.
 */
function landing(gates: readonly Gate[], i: number, path: string): PrefCondition {
  const gate = gates[i] as Gate;
  for (let j = gates.length - 1; j > i; j -= 1) {
    const inner = gates[j] as Gate;
    if (!inner.holds.some((held) => readOf(gate.reads, held) !== undefined)) continue;
    const between = gates.slice(i + 1, j + 1).map((g): PrefCondition => ({ not: g.when }));
    return { any: [gate.when, ...between] };
  }
  return gate.when;
}

/** One gate's condition with the paths it reads, as it stands at a leaf. */
interface Landing {
  when: PrefCondition;
  reads: readonly string[];
}

/** `leaf`, at `path`, under `landings` and the `showIf`s given: each lands on the leaf but one that reads it, which
 *  spares its switch, and one that reads a field inside it, which goes inside to land on everything but the way to
 *  that field: an object's fields, the sections among them, each variant's of a union, and a list's or a map's item. */
function landed(
  leaf: PrefLeaf,
  path: string,
  landings: readonly Landing[],
  showIf: readonly PrefCondition[],
): PrefLeaf {
  const on = landings.filter((l) => readOf(l.reads, path) === undefined).map((l) => l.when);
  const inside = landings.filter((l) => readOf(l.reads, path) === 'inside');
  const out = conditioned(leaf, { showIf, enableIf: on });
  return inside.length === 0 ? out : within(out, path, inside);
}

/** `leaf`'s fields, at `path`, each under the landings that go inside it. */
function within(leaf: PrefLeaf, path: string, landings: readonly Landing[]): PrefLeaf {
  const fields = (members: PrefSection['members'], at: string): PrefSection['members'] => {
    const out: PrefSection['members'] = {};
    for (const [key, child] of Object.entries(members)) {
      const kept = isPrefLeaf(child)
        ? landed(child, under(at, key), landings, [])
        : { ...child, members: fields(child.members, at) };
      setOwn(out, key, kept);
    }
    return out;
  };
  if (leaf.kind === 'object') {
    const { children } = leaf as Partial<PrefObject>;
    return children === undefined
      ? leaf
      : ({ ...leaf, children: fields(children, path) } as PrefLeaf);
  }
  if (leaf.kind === 'union') {
    const { variants } = leaf as Partial<PrefUnion>;
    if (variants === undefined) return leaf;
    const next: Record<string, PrefObject> = {};
    for (const [key, variant] of Object.entries(variants)) {
      const { children } = variant;
      setOwn(
        next,
        key,
        children === undefined ? variant : { ...variant, children: fields(children, path) },
      );
    }
    return { ...leaf, variants: next } as PrefLeaf;
  }
  if (leaf.kind === 'list' || leaf.kind === 'map') {
    const { item } = leaf as Partial<PrefList | PrefMap>;
    if (item === undefined) return leaf;
    return { ...leaf, item: landed(item, `${path}.*`, landings, []) } as PrefLeaf;
  }
  return leaf;
}

/** `leaf`, answering to the conditions above it as well as its own, each kind folded into one. */
function conditioned(leaf: PrefLeaf, above: Conditions): PrefLeaf {
  const out = { ...leaf };
  for (const field of ['showIf', 'enableIf'] as const) {
    const all = leaf[field] === undefined ? above[field] : [...above[field], leaf[field]];
    if (all.length > 0) out[field] = all.length === 1 ? all[0] : { all };
  }
  return out;
}

/**
 * `child`, a leaf at `path`, under the sections of `seat`, with its tests read from the root as prefs reads them in
 * the group at `group`. Every `showIf` lands on it. Each `enableIf` lands on it as prefs judges it
 * (`prefStatusIn`, `prefSectionOwner`): it passes over a leaf it reads, at any depth below its section, goes inside a
 * leaf holding a field it reads, and over an inner section's switch, lands only while that section's own holds.
 */
export function seated(child: PrefLeaf, path: string, seat: Seat, group: string): PrefLeaf {
  const leaf = resolvedLeaf(child, group, path);
  const landings = seat.gates.map((gate, i) => ({
    when: landing(seat.gates, i, path),
    reads: gate.reads,
  }));
  return landed(leaf, path, landings, seat.showIf);
}

/** Each leaf in `section` at its key, under its own and every enclosing section's conditions, read from the root as
 *  prefs reads them in the group at `group`. Keys are relative to `at`. */
export function sectionLeaves(
  section: PrefSection,
  at: string,
  seat: Seat,
  group: string,
): Array<[string, PrefLeaf]> {
  const inner = seatIn(seat, ownConditions(section, group), section.members, at);
  return Object.entries(section.members).flatMap(
    ([key, child]): Array<[string, PrefLeaf]> =>
      isPrefLeaf(child)
        ? [[key, seated(child, under(at, key), inner, group)]]
        : sectionLeaves(child, at, inner, group),
  );
}

/** What the members of a prefs schema's root sit under: its own conditions, read from the root. */
export function rootSeat(root: PrefSection): Seat {
  return seatIn(NO_SEAT, ownConditions(root, ''), root.members, '');
}
