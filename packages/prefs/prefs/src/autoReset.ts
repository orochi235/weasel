// What "auto" and "reset" mean for a leaf, answered once for every surface that edits one: a store, a form, a
// lab's controls.

import { type PrefGroup, type PrefSection, isPrefLeaf, isPrefSection, prefHoldsValue, prefDecodedValue, type PrefLeaf, prefValueOrDefault } from '@weasel-js/prefs-schema';
import { prefIsEncoded, prefStoredDefault } from '@weasel-js/prefs-schema/internal';
import { sameLeafValue } from './sameLeafValue';

/** Whether a leaf can be auto: one holding a value that opts in by declaring `auto`. A leaf without it never is. */
export function prefCanAuto(leaf: PrefLeaf): boolean {
  return typeof leaf.auto === 'object' && leaf.auto !== null && prefHoldsValue(leaf);
}

/** Whether a leaf starts auto, unpinned: one that says `auto: { on: true }`. */
export function prefStartsAuto(leaf: PrefLeaf): boolean {
  return prefCanAuto(leaf) && leaf.auto!.on === true;
}

/**
 * What a leaf reads while it is auto: what its owner `computed` (a labkit `.auto(fn)` resolver, a value an
 * instrument reports), where it computed one; else its `auto.value`. Never its `default`: with neither, it reads
 * `undefined`.
 */
export function prefAutoValue(leaf: PrefLeaf, computed?: unknown): unknown {
  return computed !== undefined ? computed : leaf.auto?.value;
}

/** What a reset makes of a leaf: unpinned (`auto`) where its schema starts it so, else pinned at its default.
 *  `value` is what it reads afterward where nothing computes it. */
export interface PrefReset {
  auto: boolean;
  value: unknown;
}

/** What resetting `leaf` makes of it: back to what its schema says. */
export function prefResetOf(leaf: PrefLeaf): PrefReset {
  const auto = prefStartsAuto(leaf);
  return { auto, value: auto ? prefAutoValue(leaf) : leaf.default };
}

/** What a holder that keeps a leaf's stored form and no auto state writes to reset it: nothing for a leaf with
 *  an `encoding`, which reads holding nothing as its default; else its default. */
export function prefStoredReset(leaf: PrefLeaf): unknown {
  return prefStoredDefault(leaf);
}

/**
 * Whether `leaf` already is what a reset makes of it. `auto` is whether it is unpinned now, or `undefined` on a
 * surface that keeps no auto state, where nothing is auto and a reset leaves the leaf at its default; `value`
 * is the value it holds while pinned, at its default in whatever form a control wrote it (`#ffffff` for `#fff`).
 * A leaf that starts auto and is pinned at the value it reads as auto is not at its reset: a reset unpins it.
 */
export function prefIsAtReset(leaf: PrefLeaf, state: { auto: boolean | undefined; value: unknown }): boolean {
  if (state.auto === undefined) return sameLeafValue(leaf, state.value, leaf.default);
  const reset = prefResetOf(leaf);
  if (reset.auto) return state.auto;
  return !state.auto && sameLeafValue(leaf, state.value, reset.value);
}

/** Whether a stored reading already shows the value a reset would show. */
export function prefStoredIsAtReset(
  leaf: PrefLeaf, value: unknown, siblings?: Record<string, unknown>, auto?: boolean,
): boolean {
  if (prefIsEncoded(leaf)) return auto !== undefined && prefStartsAuto(leaf) ? auto : !auto && value === prefStoredReset(leaf);
  return prefIsAtReset(leaf, { auto, value: prefValueOrDefault(leaf, prefDecodedValue(leaf, value, siblings)) });
}

/** One leaf a reset reaches, at its path, with what the reset makes of it. */
export interface PrefResetEntry extends PrefReset {
  path: string;
  leaf: PrefLeaf;
}

const joined = (at: string, key: string): string => (at === '' ? key : `${at}.${key}`);

/**
 * Every leaf a reset of `node` reaches, with what it makes of each: the leaf itself, or each leaf holding a
 * value under a group or a section, readouts left out. `at` is the node's path; for a section, whose key adds
 * nothing to its members' paths, the path they are relative to.
 */
export function prefResets(
  node: PrefLeaf | PrefGroup | PrefSection,
  at: string,
  alias?: (leaf: PrefLeaf, path: string) => Pick<PrefResetEntry, 'path' | 'leaf'> | undefined,
): PrefResetEntry[] {
  if (isPrefLeaf(node)) {
    if (node.kind === 'alias') {
      const target = alias?.(node, at);
      return target ? prefResets(target.leaf, target.path) : [];
    }
    if (!prefHoldsValue(node) || (node as { readout?: boolean }).readout === true) return [];
    return [{ path: at, leaf: node, ...prefResetOf(node) }];
  }
  if (isPrefSection(node)) {
    return Object.entries(node.members).flatMap(([key, child]) =>
      prefResets(child, isPrefLeaf(child) ? joined(at, key) : at, alias),
    );
  }
  return Object.entries(node.children).flatMap(([key, child]) => prefResets(child, joined(at, key), alias));
}

/** Written at a leaf's path to unpin it: "let the owner decide". labkit's `auto` sentinel is this symbol. */
export const AUTO: unique symbol = Symbol('weasel.auto');

/** The type of {@link AUTO}, for widening a value parameter. */
export type Auto = typeof AUTO;

/**
 * What a surface reads at a leaf's path. `value` is the value as shown, an encoded leaf's read through its
 * encoding; `each` holds one value as shown per target (one for a form or a lab, one per selected node), and
 * `mixed` says they disagree. `auto` is whether the leaf is unpinned now, or undefined where it cannot be auto
 * here: it does not opt in, or the surface keeps no auto state for it.
 */
export interface LeafReading<T = unknown> {
  value: T | undefined;
  mixed: boolean;
  each: readonly T[];
  auto?: boolean;
}

/** Whether a reset of `leaf` would leave every target as it is: a readout, which no reset reaches, always is. */
export function readingIsAtReset(leaf: PrefLeaf, reading: LeafReading): boolean {
  if (!prefHoldsValue(leaf) || (leaf as { readout?: boolean }).readout === true) return true;
  if (reading.mixed) return false;
  return reading.each.every((value) => prefIsAtReset(leaf, { auto: reading.auto, value: prefValueOrDefault(leaf, value) }));
}

/** One write a reset makes: {@link AUTO} to unpin, else the value the leaf stores at its default. */
export interface ResetWrite {
  path: string;
  leaf: PrefLeaf;
  value: unknown;
}

/**
 * The writes that put `node`, a leaf or every leaf under a group or a section, back as its schema starts it.
 * `read` answers for a path the surface reads, holding `leaf`, or `undefined` for a leaf it does not let a reset reach
 * (one an `enableIf` disables). A leaf already at its reset is left out; one that starts auto is unpinned where the
 * surface keeps its auto state, and pinned at its default where it does not. `isAtReset`, given, says whether a leaf
 * is at its reset in place of the value `read` shows: an owner that holds more than it shows (a scoped value's other
 * members) answers it.
 */
export function resetPlan(
  node: PrefLeaf | PrefGroup | PrefSection,
  path: string,
  read: (path: string, leaf: PrefLeaf) => LeafReading | undefined,
  isAtReset?: (path: string, leaf: PrefLeaf) => boolean,
  alias?: (leaf: PrefLeaf, path: string) => Pick<PrefResetEntry, 'path' | 'leaf'> | undefined,
): ResetWrite[] {
  return resetEntries(prefResets(node, path, alias), read, isAtReset);
}

export function resetEntries(
  entries: readonly PrefResetEntry[],
  read: (path: string, leaf: PrefLeaf) => LeafReading | undefined,
  isAtReset?: (path: string, leaf: PrefLeaf) => boolean,
): ResetWrite[] {
  return entries.flatMap((r) => {
    const reading = read(r.path, r.leaf);
    if (reading === undefined || (isAtReset ? isAtReset(r.path, r.leaf) : readingIsAtReset(r.leaf, reading))) return [];
    return [{ path: r.path, leaf: r.leaf, value: r.auto && reading.auto !== undefined ? AUTO : prefStoredReset(r.leaf) }];
  });
}

/** The leaf, group, or section whose path is `path` under `root`, as {@link prefResets} builds paths: a segment
 *  per key under a group, a leaf's own key under a section, and nothing for a section's key. `''` is the root. */
export function prefNodeAt(
  root: PrefLeaf | PrefGroup | PrefSection,
  path: string,
): PrefLeaf | PrefGroup | PrefSection | undefined {
  if (path === '') return root;
  if (isPrefLeaf(root)) return undefined;
  if (isPrefSection(root)) {
    for (const [key, child] of Object.entries(root.members)) {
      const found = isPrefLeaf(child) ? (key === path ? child : undefined) : prefNodeAt(child, path);
      if (found) return found;
    }
    return undefined;
  }
  const dot = path.indexOf('.');
  const head = dot === -1 ? path : path.slice(0, dot);
  if (!Object.hasOwn(root.children, head)) return undefined;
  return prefNodeAt(root.children[head]!, dot === -1 ? '' : path.slice(dot + 1));
}

/** {@link resetPlan} for each of `paths` under `root`, a leaf's or a group's. */
export function resetPlans(
  root: PrefGroup | PrefSection,
  paths: readonly string[],
  read: (path: string) => LeafReading | undefined,
  isAtReset?: (path: string) => boolean,
): ResetWrite[] {
  return paths.flatMap((path) => {
    const node = prefNodeAt(root, path);
    return node ? resetPlan(node, path, read, isAtReset) : [];
  });
}
