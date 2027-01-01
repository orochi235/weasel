// Where a pref's value comes from, and which options hold their own: read from
// what one snapshot of a store holds.

import { createPart, getOwn, setOwn } from '@weasel-js/registry';
import { isPrefScope, PREF_ELSE, prefOverrideOptions, prefScopeValue, type PrefLeaf, type PrefSelection } from '@weasel-js/prefs-schema';
import { declaredSelectorsOf, PREF_NO_MEMBER, prefScopeSupplier } from '@weasel-js/prefs-schema/internal';
import { repairedOverridesOf } from './repairedOverrides';
import { sameHeld } from './sameLeafValue';
import { givenMemberOf, isBelow, proposedMemberOf, sameScope } from './scopeReset';
import { readSelectorsOf } from './selectors';
import { pinnedUnsetHeld, resolveSelection, selectionAt, type Snapshot, type SnapshotSource } from './snapshot';

/** Where the value a pref reads comes from. */
export interface PrefOrigin {
  /** `value`: stored. `proposed`: the schema gives it, by a closed list or `defaultScope`; a stored value equal to the
   *  one `defaultScope` gives the same option counts as this. `default`: nothing holds one. `auto`: the pref is auto. */
  from: 'value' | 'proposed' | 'default' | 'auto';
  /** For each selector met on the way, outermost first, the option that supplied the value, or `PREF_ELSE` for the
   *  shared one, as for each of the pref's own selectors its value is not split by. For a selector read with itself in
   *  `at`, the option named there too. Read with this as `at`, the pref gives the same value.
   *
   *  In a store of several layers, a stored value's `at` is where the layer that supplied it holds it, so read it back
   *  with `layer` as `layer` too: a nearer layer that held nothing for the option asked may hold a value here. For any
   *  other value, `at` is what all the layers read as one give, so it can name an option that only a layer holds. Read it
   *  back naming the layer the first read named, if any. */
  at: PrefSelection;
  /** The layer that supplied the value, or that marks the pref auto, for a store that reads several. Absent where the
   *  schema did. */
  layer?: string;
}

export type Read = { at?: PrefSelection };

/** The option each selector is read at. */
export const selectionOf = (source: SnapshotSource, now: Snapshot, read: Read | undefined): PrefSelection =>
  read?.at ? resolveSelection(source, now.selectorsHeld, read.at) : now.selection;

const givenIn = createPart((source: SnapshotSource) => createPart((leaf: PrefLeaf): unknown => {
  const given = pinnedUnsetHeld(source, leaf);
  return isPrefScope(given) ? given : PREF_NO_MEMBER;
}));

/** What the schema splits the leaf's value into, repaired: its `defaultScope`, or scopes holding nothing. `PREF_NO_MEMBER`
 *  where it splits it into nothing the leaf can hold. */
export const scopeGivenBy = (source: SnapshotSource, leaf: PrefLeaf): unknown => givenIn(source)(leaf);

const schemaMember = (given: unknown, by: string, option: string, lists: ReturnType<typeof repairedOverridesOf>): unknown => {
  const member = givenMemberOf(given, by, option, lists);
  if (member !== PREF_NO_MEMBER) return member;
  const proposal = proposedMemberOf(given, by, option, lists);
  return isPrefScope(proposal) ? proposal : PREF_NO_MEMBER;
};

const matchesProposal = (leaf: PrefLeaf, held: unknown, given: unknown, lists: ReturnType<typeof repairedOverridesOf>): boolean =>
  given !== PREF_NO_MEMBER && sameScope(held, given, { overridesOf: lists, same: (a, b) => sameHeld(leaf, a, b) });

/** Puts in `at`, the options a value came from, what the walk to it does not meet: the shared value of the leaf's own
 *  selectors, and the option `read` names of the leaf itself. */
export function fillOrigin(source: SnapshotSource, path: string, leaf: PrefLeaf, read: Read | undefined, at: Record<string, string>): void {
  for (const by of declaredSelectorsOf(leaf) ?? []) if (!Object.hasOwn(at, by)) setOwn(at, by, PREF_ELSE);
  const itself = read?.at && getOwn(selectionAt(readSelectorsOf(source), {}, read.at, source.admitted, source.groups), path);
  if (itself !== undefined) setOwn(at, path, itself);
}

/** Where the value the leaf at `path` reads comes from: its current one, or the one `read` names. */
export function originOf(source: SnapshotSource, now: Snapshot, path: string, read?: Read): PrefOrigin {
  const leaf = source.leaves.get(path);
  if (!leaf) return { from: 'default', at: {} };
  const selection = selectionOf(source, now, read);
  const lists = repairedOverridesOf(leaf, source.validators);
  const at: Record<string, string> = {};
  let held = now.held.get(path);
  let given = scopeGivenBy(source, leaf);
  let proposed = false;
  while (isPrefScope(held)) {
    const by = held.$by;
    const supplier = prefScopeSupplier(held, getOwn(selection, by), lists, source.chainOf);
    setOwn(at, by, supplier.option);
    proposed ||= supplier.proposed;
    given = schemaMember(given, by, supplier.option, lists);
    held = supplier.value;
  }
  fillOrigin(source, path, leaf, read, at);
  if (now.auto.has(path)) return { from: 'auto', at };
  if (held === PREF_NO_MEMBER) return { from: 'default', at };
  if (proposed || matchesProposal(leaf, held, prefScopeValue(given, selection, PREF_NO_MEMBER, lists, source.chainOf), lists)) return { from: 'proposed', at };
  return { from: now.unset.has(path) ? 'default' : 'value', at };
}

/**
 * The options of `selector` below the one `read` names that hold a value of their own for the leaf at `path`: the
 * stored ones, then those the schema gives. Every such option where it names the shared value. None while the leaf is
 * auto, or where the value read is not split by `selector`.
 */
export function overridesBelow(source: SnapshotSource, now: Snapshot, path: string, selector: string, read?: Read): readonly string[] {
  const leaf = source.leaves.get(path);
  if (!leaf || now.auto.has(path)) return [];
  const selection = selectionOf(source, now, read);
  const lists = repairedOverridesOf(leaf, source.validators);
  let held = now.held.get(path);
  let given = scopeGivenBy(source, leaf);
  while (isPrefScope(held) && held.$by !== selector) {
    const supplier = prefScopeSupplier(held, getOwn(selection, held.$by), lists, source.chainOf);
    given = schemaMember(given, held.$by, supplier.option, lists);
    held = supplier.value;
  }
  if (!isPrefScope(held)) return [];
  const { $in } = held;
  const isGiven = (option: string): boolean => matchesProposal(leaf, getOwn($in, option), schemaMember(given, selector, option, lists), lists);
  const kept: string[] = [];
  const equivalent: string[] = [];
  for (const option of Object.keys($in)) (isGiven(option) ? equivalent : kept).push(option);
  const list = lists(selector);
  const proposals = list && !Array.isArray(list) ? prefOverrideOptions(list).filter((option) => !Object.hasOwn($in, option)) : [];
  const under = getOwn(selection, selector) ?? PREF_ELSE;
  return [...kept, ...equivalent, ...proposals]
    .filter((option) => isBelow(source.chainOf, selector, option, under));
}
