import { getOwn } from '@weasel-js/registry';
import { isPrefCondition, isPrefLeaf, isPrefScope, isPrefSection, PREF_ELSE, prefHoldsValue, PREF_ENTRY, prefConditionInGroup, prefSchemaHolding, type PrefConditionField, type PrefLeaf, type PrefScopeSpec, type PrefTest } from '../index';
import { mapPrefTests, prefConditionFieldsOf } from '@weasel-js/prefs-schema/internal';
import { childrenOf, innerOf, isUnder, joinPath, keysOf, nodeAt, ownChildrenOf, pathOf, slotOf, withChildren, type ChildMap, type SchemaNode, type SchemaRoot } from './schemaTree';

/**
 * The path a leaf's value is read and written at, which is what an alias names: every key down to it but a
 * section's, which is a heading. So under a section root it is the leaf's own key, and a field's after it. A field
 * of a list's or a map's entry is read in every entry, so the entry's step is written `*` (`'phases.*.mode'`).
 */
export function valuePathOf(root: SchemaRoot, path: string): string {
  const keys = keysOf(path);
  const out: string[] = [];
  keys.forEach((key, i) => {
    // A path a node is about to take has no node at its end yet.
    const node = nodeAt(root, pathOf(keys.slice(0, i + 1)));
    if (node !== undefined && isPrefSection(node)) return;
    out.push(key);
    if (node !== undefined && i < keys.length - 1 && slotOf(node) === 'item') out.push(PREF_ENTRY);
  });
  return out.join('.');
}

/**
 * The tree path of the node whose {@link valuePathOf} is `path`, or `undefined` where none is. A field under an
 * `object` leaf may be keyed by a dotted path of its own, and a section on the way is no step of `path`; none names a
 * section itself.
 */
export function treePathOf(root: SchemaRoot, path: string): string | undefined {
  const find = (node: SchemaNode, at: string | null, rest: string): string | undefined => {
    for (const [key, kid] of Object.entries(childrenOf(node) ?? {})) {
      const here = joinPath(at, key);
      let under: string | undefined;
      if (isPrefSection(kid)) under = rest;
      else if (rest === key) return here;
      else if (rest.startsWith(`${key}.`)) under = rest.slice(key.length + 1);
      if (under !== undefined && slotOf(kid) === 'item') under = under.startsWith(`${PREF_ENTRY}.`) ? under.slice(PREF_ENTRY.length + 1) : undefined;
      const found = under === undefined ? undefined : find(kid, here, under);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  return find(root, null, path);
}

/**
 * The value paths the node at tree path `path` holds: its own, which every path beneath it extends, or for a
 * section, and for the root, each of its children's.
 */
export function valuePathsAt(root: SchemaRoot, path: string | null, node: SchemaNode): string[] {
  return valueRootsAt(root, path, node).map(([at]) => at);
}

/** Whether `node` is a row that holds no value, a label or a separator: nothing lies beneath its path, so only a
 *  path naming it exactly is about it. */
const valueless = (node: SchemaNode): boolean => isPrefLeaf(node) && !prefHoldsValue(node);

/** {@link valuePathsAt}, each with whether it is a valueless row's, which no longer path extends. */
export function valueRootsAt(root: SchemaRoot, path: string | null, node: SchemaNode): Array<readonly [path: string, exact: boolean]> {
  return rootNodesAt(root, path, node).map(([at, exact]) => [at, exact] as const);
}

/** {@link valueRootsAt}, each with the node that holds it. */
function rootNodesAt(root: SchemaRoot, path: string | null, node: SchemaNode): Array<readonly [path: string, exact: boolean, node: SchemaNode, tree: string]> {
  if (path !== null && !isPrefSection(node)) return [[valuePathOf(root, path), valueless(node), node, path]];
  return Object.entries(childrenOf(node) ?? {}).flatMap(([key, kid]) => rootNodesAt(root, joinPath(path, key), kid));
}

/**
 * Every value path a node of `root` holds: a leaf's, a group's, and a field's inside an `object` leaf, which no
 * alias can show and a path can still name.
 */
export function heldValuePaths(root: SchemaRoot): Set<string> {
  const out = new Set<string>();
  const walk = (node: SchemaNode, path: string | null): void => {
    for (const [key, kid] of Object.entries(childrenOf(node) ?? {})) {
      const at = joinPath(path, key);
      if (!isPrefSection(kid)) out.add(valuePathOf(root, at));
      walk(kid, at);
    }
  };
  walk(root, null);
  return out;
}

/** A value path before and after a move; `exact` where it is a valueless row's, which carries no path under it. */
export type ValueMove = readonly [from: string, to: string, exact?: boolean];

/**
 * The value paths a node going from tree path `from` in `before` to `to` in `after` takes along: its own, or for a
 * section, whose key is no part of one, each value path it holds, since the path above it may have changed. A
 * section's member keeps its object when re-keyed, so is found by it; one rebuilt since, by its place.
 */
export function valueMoves(before: SchemaRoot, from: string, after: SchemaRoot, to: string): ValueMove[] {
  const node = nodeAt(before, from);
  if (!node) return [];
  if (!isPrefSection(node)) return [[valuePathOf(before, from), valuePathOf(after, to), valueless(node)]];
  const is = rootNodesAt(after, to, nodeAt(after, to) ?? node);
  const was = rootNodesAt(before, from, node);
  const byTree = new Map(is.map((entry) => [entry[3], entry]));
  const stable = new Map<string, string>();
  const reserved = new Set<string>();
  for (const [, , held, tree] of was) {
    const same = byTree.get(to + tree.slice(from.length));
    if (same?.[2] !== held) continue;
    stable.set(tree, same[0]);
    reserved.add(same[3]);
  }
  const byNode = new Map<SchemaNode, string[]>();
  for (const [at, , held, tree] of is) {
    if (reserved.has(tree)) continue;
    const paths = byNode.get(held) ?? [];
    paths.push(at);
    byNode.set(held, paths);
  }
  return was.map(([at, exact, held, tree], i): ValueMove => [
    at, stable.get(tree) ?? byNode.get(held)?.shift() ?? is[i]?.[0] ?? at, exact,
  ]);
}

/** The fields of an `object` leaf made from a named type, which the tree draws as one row. */
const typedFieldsOf = (node: SchemaNode): ChildMap | undefined =>
  (isPrefLeaf(node) && node.kind === 'object' && slotOf(node) === undefined ? (node as { children?: ChildMap }).children : undefined);

const under = (at: string, key: string): string => (at === '' ? key : key === '' ? at : `${at}.${key}`);

/**
 * `root` with `fn` applied to every node, a list's or a map's entry and a union's variants among them; the same
 * object where none changed. `fn` is told the value path of the entry the node is drawn in, its step written `*`
 * (`'phases.*'`): the item's own for the item, and `undefined` outside every list and map, and the value path of the
 * group the node's tests read from: the one it is declared in, and a group's own; the node's own value path; and its
 * tree path, `undefined` for an entry, a variant, or a typed object's field, which have no row of their own.
 */
function mapNodes<R extends SchemaRoot>(root: R, fn: (node: SchemaNode, entry: string | undefined, group: string, at: string, tree: string | null | undefined) => SchemaNode): R {
  /** `at(key, kid)` is the value path of each kid, and `rows` the tree path its row sits under, where it has one. */
  const each = <M extends ChildMap>(kids: M, at: (key: string, kid: SchemaNode) => string, entry: string | undefined, group: string, rows: string | null | undefined): M => {
    const mapped = Object.fromEntries(Object.entries(kids).map(([key, kid]) => [key, go(kid, at(key, kid), entry, group, rows === undefined ? undefined : joinPath(rows, key))]));
    return Object.keys(kids).every((key) => getOwn(mapped, key) === kids[key]) ? kids : (mapped as M);
  };
  /** `rows` is the tree path the rows of `node`'s fields sit under: its own, or for an entry, its list's. */
  const go = (node: SchemaNode, at: string, entry: string | undefined, group: string, tree: string | null | undefined, rows = tree): SchemaNode => {
    // A group's children are declared in it, and its own tests read from it; anything else's sit in the group it does.
    const inside = !isPrefLeaf(node) && !isPrefSection(node) ? at : group;
    let self = fn(node, entry, inside, at, tree);
    const { item, variants } = innerOf(node);
    const itemAt = under(at, PREF_ENTRY);
    const held = item && go(item, itemAt, itemAt, group, undefined, tree);
    if (held !== item) self = { ...self, item: held } as SchemaNode;
    // A variant's fields are read at the union's own path.
    const shapes = variants && each(variants, () => at, entry, group, undefined);
    if (shapes !== variants) self = { ...self, variants: shapes } as SchemaNode;
    // An entry's fields were mapped with the entry. A typed object's fields have no rows, and are read all the same.
    const own = ownChildrenOf(node);
    const kids = own ?? typedFieldsOf(node);
    // A section's key is a heading, and no part of the paths under it.
    const mapped = kids && each(kids, (key, kid) => (isPrefSection(kid) ? at : under(at, key)), entry, inside, own ? rows : undefined);
    if (mapped === kids) return self;
    return own ? withChildren(self, mapped!) : ({ ...self, children: mapped } as SchemaNode);
  };
  return go(root, '', undefined, '', null) as R;
}

/** The step each `*` of `from` meets in `path`, which `from` leads, or `undefined` where it does not: a moved
 *  entry field names every entry with `*`, and a path that reads one entry names it by its own step. */
function entryStepsOf(path: readonly string[], from: readonly string[]): string[] | undefined {
  if (path.length < from.length) return undefined;
  const took: string[] = [];
  for (const [i, step] of from.entries()) {
    if (step === PREF_ENTRY) took.push(path[i]!);
    else if (step !== path[i]) return undefined;
  }
  return took;
}

/** `path` where `moves` leave it: a moved value path, or one under it, goes where that went, in the same entry. */
function rebased(path: string, moves: readonly ValueMove[]): string {
  const steps = path.split('.');
  for (const [from, to, exact] of moves) {
    const took = entryStepsOf(steps, from.split('.'));
    if (took === undefined || (exact && steps.length !== from.split('.').length)) continue;
    const dest = to.split('.');
    // A field moved into or out of an entry has no one entry to follow it to.
    if (dest.filter((s) => s === PREF_ENTRY).length !== took.length) continue;
    let k = 0;
    return [...dest.map((s) => (s === PREF_ENTRY ? took[k++]! : s)), ...steps.slice(from.split('.').length)].join('.');
  }
  return path;
}

/** `value` with the selector of each split it holds, at any depth, followed through `moves`; itself where none moved.
 *  Where `paths`, the value is a `field` leaf's, so each it splits into is a value path, followed too. */
function rebasedScope(value: unknown, moves: readonly ValueMove[], paths = false): unknown {
  if (!isPrefScope(value)) return paths && typeof value === 'string' ? rebased(value, moves) : value;
  const by = rebased(value.$by, moves);
  const options = Object.entries(value.$in).map(([k, v]): [string, unknown] => [k, rebasedScope(v, moves, paths)]);
  const held = Object.hasOwn(value, PREF_ELSE) ? rebasedScope(value[PREF_ELSE], moves, paths) : undefined;
  const same = by === value.$by && options.every(([k, v]) => v === getOwn(value.$in, k)) && held === value[PREF_ELSE];
  if (same) return value;
  return { ...value, $by: by, $in: Object.fromEntries(options), ...(Object.hasOwn(value, PREF_ELSE) ? { [PREF_ELSE]: held } : {}) };
}

/** `spec` with its selector followed through `moves`, and where `paths`, each value its override list starts an
 *  option on. */
function rebasedSpec(spec: PrefScopeSpec, moves: readonly ValueMove[], paths: boolean): PrefScopeSpec {
  const selector = rebased(spec.selector, moves);
  const { overrides } = spec;
  const starts = paths && overrides !== undefined && !Array.isArray(overrides)
    ? Object.entries(overrides).map(([k, v]): [string, unknown] => [k, rebasedScope(v, moves, true)])
    : undefined;
  const moved = starts?.some(([k, v]) => v !== getOwn(overrides as Record<string, unknown>, k)) ?? false;
  if (selector === spec.selector && !moved) return spec;
  return { ...spec, selector, ...(moved ? { overrides: Object.fromEntries(starts!) } : {}) };
}

/** `leaf` with the selectors its value is split by followed through `moves`: its `scopes`, and the splits its
 *  `defaultScope` and its auto value hold. A `field` leaf's auto value and the values it splits into are value
 *  paths, and follow too. */
function rebasedScopes(leaf: PrefLeaf, moves: readonly ValueMove[]): PrefLeaf {
  let next = leaf;
  const paths = leaf.kind === 'field';
  const scopes = leaf.scopes?.map((s) => rebasedSpec(s, moves, paths));
  if (scopes && scopes.some((s, i) => s !== leaf.scopes![i])) next = { ...next, scopes } as PrefLeaf;
  const split = rebasedScope(leaf.defaultScope, moves, paths);
  if (split !== leaf.defaultScope) next = { ...next, defaultScope: split } as PrefLeaf;
  const auto = leaf.auto && rebasedScope(leaf.auto.value, moves, paths);
  if (leaf.auto && auto !== leaf.auto.value) next = { ...next, auto: { ...leaf.auto, value: auto } } as PrefLeaf;
  return next;
}

/** The value paths a leaf holds to others, followed through `moves`: an alias's `of`, a pair's `with`, a `field`
 *  leaf's default, and the selectors its value is split by. */
function rebasedLeaf(leaf: PrefLeaf, moves: readonly ValueMove[]): PrefLeaf {
  let next = rebasedScopes(leaf, moves);
  const held = leaf.kind === 'alias' ? 'of' : leaf.kind === 'field' ? 'default' : undefined;
  const path = held === undefined ? undefined : (leaf as unknown as Record<string, unknown>)[held];
  if (held !== undefined && typeof path === 'string' && rebased(path, moves) !== path) next = { ...next, [held]: rebased(path, moves) } as PrefLeaf;
  const pair = leaf.pair;
  if (pair !== undefined) {
    const partners = typeof pair.with === 'string' ? rebased(pair.with, moves) : pair.with.map((p) => rebased(p, moves));
    if (String(partners) !== String(pair.with)) next = { ...next, pair: { ...pair, with: partners } };
  }
  return next;
}

/** Where a node's relative tests read from: its entry's value path, and its group's. */
interface Scope { entry: string | undefined; group: string }

/** A node's move by tree path: where it was, and where it is now. */
export type TreeMove = readonly [from: string, to: string];

/** The {@link Scope} of each node of `root`, by its value path and, for a node with a row, by its tree path. */
function scopesOf(root: SchemaRoot): { byValue: Map<string, Scope>; byTree: Map<string, Scope> } {
  const byValue = new Map<string, Scope>();
  const byTree = new Map<string, Scope>();
  mapNodes(root, (node, entry, group, at, tree) => {
    if (!byValue.has(at)) byValue.set(at, { entry, group });
    if (typeof tree === 'string') byTree.set(tree, { entry, group });
    return node;
  });
  return { byValue, byTree };
}

/** The scope the node now at value path `at`, and at tree path `tree`, was declared in before the moves, where one
 *  took it or a node above it there; `undefined` where none did. A tree move finds a section, which shares its
 *  value path with what holds it and so has no value move of its own. */
function priorScopeAt(at: string, tree: string | null | undefined, moves: readonly ValueMove[], rows: readonly TreeMove[], was: ReturnType<typeof scopesOf>): Scope | undefined {
  const row = typeof tree === 'string'
    ? rows.filter(([, to]) => tree === to || isUnder(tree, to)).sort((x, y) => y[1].length - x[1].length)[0]
    : undefined;
  const byRow = row && was.byTree.get(row[0] + tree!.slice(row[1].length));
  if (byRow) return byRow;
  const took = moves
    .filter(([, to, exact]) => at === to || (!exact && at.startsWith(`${to}.`)))
    .sort((x, y) => y[1].length - x[1].length)[0];
  return took && was.byValue.get(took[0] + at.slice(took[1].length));
}

/** `to`, an absolute value path, written from `base`; `path` where it lies outside `base`. */
const within = <T>(to: string, base: string, path: T): string | T => (to.startsWith(`${base}.`) ? to.slice(base.length + 1) : path);

function withTestPath(test: PrefTest, path: string): PrefTest {
  return path === test.path ? test : { ...test, path };
}

function groupTest(test: PrefTest, absolute: string, group: string): PrefTest {
  if (absolute === group) return withTestPath(test, '');
  const relative = group === '' ? absolute : within(absolute, group, undefined);
  if (relative !== undefined) return withTestPath(test, relative);
  const { from: _from, ...rest } = test;
  return { ...rest, path: absolute };
}

/**
 * `root` with every value path a node holds to a leaf followed through `moves`: the paths a condition (`showIf`,
 * `enableIf`, an action's `activeIf`) reads, on a leaf, a group, a section, or anything inside a list's entry or a union's variants, and a
 * leaf's own (an alias's `of`, a pair's `with`, a `field`
 * leaf's default). A path a condition reads from its entry (`from: 'item'`) follows a move of that field of the
 * entry, which a move names with `*` for the entry's step (`'phases.*.mode'`), and nothing outside the entry.
 *
 * `root` is the tree after the moves. Given `before`, the tree they were made in, a relative path of a node that
 * moved is read in the entry or the group it was declared in there, followed, and written from where it is now; `rows`,
 * the moves by tree path, find where a moved section was declared.
 */
export function rebaseValuePaths<R extends SchemaRoot>(root: R, moves: ReadonlyArray<ValueMove | null>, before?: SchemaRoot, rows: readonly TreeMove[] = []): R {
  const live = moves.filter((m): m is ValueMove => m !== null && m[0] !== m[1]);
  if (live.length === 0 && rows.length === 0) return root;
  const was = before && scopesOf(before);
  return mapNodes(root, (node, entry, group, at, tree) => {
    const prior = was && priorScopeAt(at, tree, live, rows, was);
    const inEntry = (path: string): string => {
      if (entry === undefined || path === '') return path;
      if (prior?.entry !== undefined) return within(rebased(`${prior.entry}.${path}`, live), entry, path);
      return within(rebased(`${entry}.${path}`, live), rebased(entry, live), path);
    };
    let next: SchemaNode = isPrefLeaf(node) ? rebasedLeaf(node, live) : node;
    for (const field of prefConditionFieldsOf(node)) {
      const held = (node as { [F in PrefConditionField]?: unknown })[field];
      // Anything else that sits where a condition goes is left for the check that reports it.
      if (!isPrefCondition(held)) continue;
      const followed = mapPrefTests(held, (test) => {
        if (test.from === 'item') return withTestPath(test, inEntry(test.path));
        if (test.from !== 'group') return withTestPath(test, rebased(test.path, live));
        const target = rebased(under(prior?.group ?? group, test.path), live);
        return groupTest(test, target, prior ? group : rebased(group, live));
      });
      if (followed !== held) next = { ...next, [field]: followed } as SchemaNode;
    }
    return next;
  });
}

/** Follow a layout's own condition targets while keeping pointers into its dialog at their original paths. */
export function rebaseLayoutConditions<R extends SchemaRoot>(root: R, before: R, rows: readonly TreeMove[]): R {
  const moves = rows.flatMap(([from, to]) => valueMoves(before, from, root, to)).filter(([from, to]) => from !== to);
  const previous = scopesOf(before);
  // An empty schema lets prefSchemaHolding distinguish a layout setting from a dialog pointer.
  const empty = { name: '', children: {} };
  return mapNodes(root, (node, entry, group, at, tree) => {
    const prior = priorScopeAt(at, tree, moves, rows, previous);
    const oldGroup = prior?.group ?? group;
    let next = node;
    for (const field of prefConditionFieldsOf(node)) {
      const condition = (node as { [F in PrefConditionField]?: unknown })[field];
      if (!isPrefCondition(condition)) continue;
      const absolute = oldGroup === group ? condition : prefConditionInGroup(condition, oldGroup);
      const followed = mapPrefTests(absolute, (test) => {
        if (test.from === 'item') {
          if (entry === undefined || test.path === '') return test;
          const target = rebased(under(prior?.entry ?? entry, test.path), moves);
          return withTestPath(test, within(target, entry, test.path));
        }
        const target = test.from === 'group' ? under(oldGroup, test.path) : test.path;
        if (prefSchemaHolding(before, target, empty) !== before) return test;
        const moved = rebased(target, moves);
        return test.from === 'group' ? groupTest(test, moved, group) : withTestPath(test, moved);
      });
      if (followed !== condition) next = { ...next, [field]: followed };
    }
    return next;
  });
}
