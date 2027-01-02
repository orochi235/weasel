// The status of one node: whether it is drawn and whether it takes input,
// with everything above it counted.

import { prefAliasTarget, type PrefAlias } from './alias';
import { prefConditionPaths, type PrefCondition } from './condition';
import type { PrefGroup, PrefSection } from './groups';
import { isPrefLeaf, isPrefSection, prefLeafAt, sectionLeavesUnchecked } from './helpers';
import { prefChildrenOf, prefVariantsOf } from './lacks';
import { fieldHolding, prefEntrySplits, prefEntryStep, prefHeldEntrySplit, prefPathSteps } from './holding';
import { resolvePrefGroupConditions } from './groupConditions';
import { deferEntryConditions, type PrefConditionJudge } from './judge';
import type { PrefList } from './list';
import type { PrefMap } from './map';
import type { PrefLeaf, PrefObject } from './schema';
import type { PrefUnion } from './union';

/** Whether a node is drawn and whether it takes input, with what is above it counted. */
export interface PrefStatus {
  shown: boolean;
  enabled: boolean;
}

/** The step that stands for any entry of a `list` or a `map` in a path: `'phases.*.hold'` answers for that field of
 *  each, by every condition that comes to the same for every entry. */
export const PREF_ENTRY = '*';

/**
 * The path a section is named by where a set of paths names it, such as `applyPrefConditions`'s `disabled`: `at`, the
 * path of what holds it, then its key marked so no value path can be the same. `at` is the path of the `object`
 * leaf holding it, empty at a section root, or the path of the section holding it: `'stroke.#edge'`,
 * `'#look.#more'`.
 */
export const prefSectionPath = (at: string, key: string): string => (at === '' ? `#${key}` : `${at}.#${key}`);

/** The status a schema's root sits in. */
export const ROOT_PREF_STATUS: PrefStatus = Object.freeze({ shown: true, enabled: true });

/** The status of `node`, which sits directly under something whose status is `above`. */
export function prefStatusUnder(
  above: PrefStatus,
  node: { showIf?: PrefCondition; enableIf?: PrefCondition },
  holds: PrefConditionJudge,
): PrefStatus {
  const shown = above.shown && (node.showIf === undefined || holds(node.showIf, 'showIf'));
  const enabled = above.enabled && (node.enableIf === undefined || holds(node.enableIf, 'enableIf'));
  return shown === above.shown && enabled === above.enabled ? above : { shown, enabled };
}

/** What holds a node: a group, a section, or a leaf with fields, with its own status and the status it sits in. */
export interface PrefOwner {
  node: { showIf?: PrefCondition; enableIf?: PrefCondition };
  status: PrefStatus;
  above: PrefStatus;
  /** The path of the list's or the map's entry the owner sits in (`'phases.2'`), under which a condition that reads
   *  the entry (`from: 'item'`) names its paths. Unset outside an entry, or where it has no one path. */
  entry?: string;
  /** An owner whose `enableIf` reads a field inside this owner's leaf, and so spares that leaf only on the way to the
   *  field: everything else in it stays disabled by that owner's condition. The nearest such owner: one further out
   *  is on its `switchOf`, and was answered on the way to this leaf. */
  switchOf?: PrefOwner;
  /** The paths `node`'s `enableIf` reads, a test reading the entry read under `entry`, where a map on the way has settled
   *  them: each key of that map's entries written as the step the walk names the entry by. Unset, they are read from
   *  `enableIf`. */
  reads?: readonly string[];
}

/** An owner, with `entry` and `switchOf` set only where they are given. */
export function prefOwner(node: PrefOwner['node'], status: PrefStatus, above: PrefStatus, entry?: string, switchOf?: PrefOwner): PrefOwner {
  return { node, status, above, ...(entry === undefined ? {} : { entry }), ...(switchOf === undefined ? {} : { switchOf }) };
}

type Reads = 'at' | 'inside' | undefined;

/** The paths `owner`'s `enableIf` reads, a test that reads the entry read under `owner.entry`. */
function readsOf({ node, entry, reads }: PrefOwner): readonly string[] {
  if (reads !== undefined) return reads;
  if (node.enableIf === undefined) return [];
  const paths = prefConditionPaths(node.enableIf);
  if (entry !== undefined) paths.push(...prefConditionPaths(node.enableIf, 'item').map((p) => `${entry}.${p}`));
  return paths;
}

/** Whether `owner`'s `enableIf` reads the value at `path`: `'at'` that value, `'inside'` a field of it. */
function switchReads(owner: PrefOwner, path: string): Reads {
  if (owner.node.enableIf === undefined) return undefined;
  let found: Reads;
  for (const read of readsOf(owner)) found = found === 'at' ? found : (pathReads(read, path) ?? found);
  return found;
}

/** How many of `read`'s steps the steps `ours` match, one for one: a {@link PREF_ENTRY} step on either side matches any
 *  one step. `undefined` where they differ, or `read` is shorter. */
function stepsMatched(theirs: readonly string[], ours: readonly string[]): number | undefined {
  if (theirs.length < ours.length) return undefined;
  return ours.every((step, i) => step === theirs[i] || step === PREF_ENTRY || theirs[i] === PREF_ENTRY) ? ours.length : undefined;
}

/**
 * Whether the path `read` is `path` or a path inside it. A {@link PREF_ENTRY} step on either side matches any one
 * step, so where the walk names every entry at once, a switch in one entry (`'rows.0.on'`) is read in each. A dot
 * escaped as `\.` is part of a map key's step.
 */
function pathReads(read: string, path: string): Reads {
  if (read === path) return 'at';
  if (read.startsWith(`${path}.`)) return 'inside';
  const theirs = prefPathSteps(read);
  const ours = prefPathSteps(path);
  if (!theirs.includes(PREF_ENTRY) && !ours.includes(PREF_ENTRY)) return undefined;
  const matched = stepsMatched(theirs, ours);
  if (matched === undefined) return undefined;
  return theirs.length === matched ? 'at' : 'inside';
}

/**
 * The step `rest` starts with as an entry of `leaf`, a list or a map, and the path inside that entry; `undefined` where
 * it names no entry. {@link PREF_ENTRY} as a whole step is any entry of either. A list's entry is otherwise an index,
 * and a map's the key {@link prefEntrySplits} finds, its dots escaped, so every spelling of one key is one step.
 */
function entryStepOf(leaf: PrefLeaf, rest: string, path: string, holds?: PrefConditionJudge): [step: string, inner: string | undefined] | undefined {
  if (rest === PREF_ENTRY) return [PREF_ENTRY, undefined];
  if (rest.startsWith(`${PREF_ENTRY}.`)) return [PREF_ENTRY, rest.slice(PREF_ENTRY.length + 1)];
  const held = holds && !prefPathSteps(path).includes(PREF_ENTRY)
    ? prefHeldEntrySplit(leaf, rest, (key) => holds({ path: under(path, prefEntryStep(key)), isNot: null }, 'showIf'))
    : undefined;
  const split = held ?? prefEntrySplits(leaf, rest)[0];
  return split && [prefEntryStep(split[0]), split[1]];
}

/**
 * `owner`, and every owner it is the way to a switch of, with each path they read through the map at `path` written
 * as {@link entryStepOf} writes the entry's step: `presets.office.east.on` and `presets.office\.east.on` both as the
 * latter, where `office.east` is a key and `on` a field of its entry. Only the map can tell where its key ends.
 */
export function prefSettledThrough(owner: PrefOwner, map: PrefLeaf, path: string, holds?: PrefConditionJudge): PrefOwner {
  const ours = prefPathSteps(path);
  const reads = readsOf(owner).map((read) => {
    const theirs = prefPathSteps(read);
    if (stepsMatched(theirs, ours) === undefined || theirs.length === ours.length) return read;
    const step = entryStepOf(map, theirs.slice(ours.length).join('.'), path, holds);
    if (step === undefined) return read;
    return [...theirs.slice(0, ours.length), step[0], ...(step[1] === undefined ? [] : [step[1]])].join('.');
  });
  const switchOf = owner.switchOf && prefSettledThrough(owner.switchOf, map, path, holds);
  return { ...owner, reads, ...(switchOf === undefined ? {} : { switchOf }) };
}

/** Whether `owner` disables what is in it by its own `enableIf`, and so has a switch to spare. */
const disablesOwn = ({ node, status, above }: PrefOwner): boolean => !status.enabled && above.enabled && node.enableIf !== undefined;

/**
 * The owner whose switch is a field inside the leaf at `path`, directly in `owner`, which is to be the `switchOf` of
 * that leaf's own owner: `owner`, where its own condition reads a field of that leaf, else the one `owner` carries,
 * where that one's does.
 */
export function prefSwitchOf(owner: PrefOwner, path: string): PrefOwner | undefined {
  if (disablesOwn(owner) && switchReads(owner, path) === 'inside') return owner;
  return owner.switchOf !== undefined && switchReads(owner.switchOf, path) === 'inside' ? owner.switchOf : undefined;
}

/**
 * The status a leaf at `path` directly in `owner` sits in: the owner's, except
 * that the owner's own `enableIf` does not disable a leaf it reads, or one
 * holding a field it reads. That leaf is the owner's switch, or the way to it,
 * and disabled by its own condition it could never be turned back on. A test
 * that reads the entry reads the leaf at its path under `owner.entry`. Inside
 * a leaf spared only on the way to its switch (`owner.switchOf`), everything
 * but the way stays disabled.
 */
export function prefStatusIn(owner: PrefOwner, path: string, holds: PrefConditionJudge): PrefStatus {
  // The owner's own switch stays live whatever an owner further out reads, or the two could each lock the other's.
  if (disablesOwn(owner) && switchReads(owner, path) !== undefined) return prefStatusUnder(owner.above, { showIf: owner.node.showIf }, holds);
  const own = owner.status;
  const { switchOf } = owner;
  if (switchOf === undefined || !own.enabled || switchReads(switchOf, path) !== undefined) return own;
  return { shown: own.shown, enabled: false };
}

const under = (prefix: string, key: string): string => (prefix === '' ? key : `${prefix}.${key}`);

/**
 * The owner `node` makes for what it holds, directly in `owner`: a section, or a union's variant, whose leaves sit at
 * `paths`. Neither adds a step to a path, so where `owner`'s switch is among those leaves or inside one, `node` is on
 * the way to it, as such a leaf would be.
 */
export function prefSectionOwner(owner: PrefOwner, node: PrefOwner['node'], paths: readonly string[], holds: PrefConditionJudge): PrefOwner {
  const reads = (by: PrefOwner): boolean => paths.some((path) => switchReads(by, path) !== undefined);
  const spared = disablesOwn(owner) && reads(owner);
  const { status, switchOf } = owner;
  const sits = spared
    ? prefStatusUnder(owner.above, { showIf: owner.node.showIf }, holds)
    : switchOf === undefined || !status.enabled || reads(switchOf) ? status : { shown: status.shown, enabled: false };
  return prefOwner(node, prefStatusUnder(sits, node, holds), sits, owner.entry, spared ? owner : switchOf);
}

/** The paths of the leaves a section's `members` or an object's `children` hold, under `prefix`. */
export const prefLeafPathsIn = (members: PrefSection['members'], prefix: string): string[] =>
  sectionLeavesUnchecked(members).map(([key]) => under(prefix, key));

/**
 * The keys of the variants `holds` says the union at `path` holds, every key where it names none (a judge over
 * several values that differ, or a path through any entry). Inside the entry at `entry`, its tag is read from the
 * entry.
 */
export function prefHeldVariants(union: PrefUnion, path: string, holds: PrefConditionJudge, entry?: string): string[] {
  const keys = Object.keys(prefVariantsOf(union));
  const inEntry = entry === undefined ? undefined : path === entry ? '' : path.startsWith(`${entry}.`) ? path.slice(entry.length + 1) : undefined;
  const test = (key: string): PrefCondition => (inEntry === undefined
    ? { path: under(path, union.tag), is: key }
    : { from: 'item', path: under(inEntry, union.tag), is: key });
  const held = keys.filter((key) => holds(test(key), 'showIf'));
  return held.length === 0 ? keys : held;
}

/**
 * Whether a path is marked where several variants of a union are held, each saying whether it `has` the path and
 * whether it `marks` it. A variant without the path has no say. With `agreed`, inside an entry whose tag cannot be read,
 * the path is marked only where every variant with it marks it, the entry's own pass marking the rest; otherwise, a judge
 * over several values that differ, where any of them marks it. The walk over a schema and the lookup of one path both
 * answer by this.
 */
export function prefVariantsMark(held: readonly { has: boolean; marks: boolean }[], agreed: boolean): boolean {
  const having = held.filter((one) => one.has);
  return agreed ? having.length > 0 && having.every((one) => one.marks) : having.some((one) => one.marks);
}

/** The owner a path has where each of several held variants of a union has one, `found`: their statuses combined by
 *  {@link prefVariantsMark}. It carries the owner of the first variant whose own answer is the combined one, so what
 *  is asked of it inside is spared by a switch only as a variant that agrees spares it; else the first's. */
function agreedOwner(found: readonly PrefOwner[], agreed: boolean): PrefOwner {
  const mark = (marks: (one: PrefOwner) => boolean): boolean => prefVariantsMark(found.map((one) => ({ has: true, marks: marks(one) })), agreed);
  const status: PrefStatus = { shown: !mark((one) => !one.status.shown), enabled: !mark((one) => !one.status.enabled) };
  const above: PrefStatus = { shown: !mark((one) => !one.above.shown), enabled: !mark((one) => !one.above.enabled) };
  const like = found.find((one) => one.status.shown === status.shown && one.status.enabled === status.enabled) ?? found[0]!;
  return { ...like, status, above };
}

/** The field at `rest` among the members of `owner`, whose leaves' paths start at `prefix`, as an owner, or `undefined` when none is there.
 *  A member keyed by all of `rest` answers ahead of one whose key only begins it. */
function ownerAmong(
  held: PrefSection['members'], prefix: string, rest: string, owner: PrefOwner, holds: PrefConditionJudge, narrow: Narrow,
): PrefOwner | undefined {
  const found = fieldHolding(sectionLeavesUnchecked(held), rest);
  return found && ownerMatching(held, prefix, rest, owner, holds, narrow, found[0]);
}

/** A leaf's status by its own conditions, narrowed as the walk narrows an alias by the leaf it shows. */
type Narrow = (leaf: PrefLeaf, own: PrefStatus) => PrefStatus;
const UNNARROWED: Narrow = (_leaf, own) => own;

function ownerMatching(
  held: PrefSection['members'], prefix: string, rest: string, owner: PrefOwner, holds: PrefConditionJudge, narrow: Narrow, match: string,
): PrefOwner | undefined {
  for (const [key, child] of Object.entries(held)) {
    if (!isPrefLeaf(child)) {
      const inner = prefSectionOwner(owner, child, prefLeafPathsIn(child.members, prefix), holds);
      const found = ownerMatching(child.members, prefix, rest, inner, holds, narrow, match);
      if (found) return found;
      continue;
    }
    if (key !== match) continue;
    const path = under(prefix, key);
    const sits = prefStatusIn(owner, path, holds);
    const status = narrow(child, prefStatusUnder(sits, child, holds));
    const inner = prefOwner(child, status, sits, owner.entry, prefSwitchOf(owner, path));
    return rest === key ? inner : ownerInside(child, path, rest.slice(key.length + 1), inner, holds, narrow);
  }
  return undefined;
}

/** What is at `rest` inside `owner`'s leaf, at `path`, as an owner: a field, or the leaf where `rest` names none. */
function ownerInside(leaf: PrefLeaf, path: string, rest: string, owner: PrefOwner, holds: PrefConditionJudge, narrow: Narrow): PrefOwner {
  if (leaf.kind === 'object') return ownerAmong(prefChildrenOf(leaf as PrefObject), path, rest, owner, holds, narrow) ?? owner;
  if (leaf.kind === 'list' || leaf.kind === 'map') {
    const { item } = leaf as Partial<PrefList | PrefMap>;
    if (item === undefined) return owner;
    const step = entryStepOf(leaf, rest, path, holds);
    // A step that names no entry, a list's `length`, runs past the schema, and answers for the leaf.
    if (step === undefined) return owner;
    const [key, inner] = step;
    const inItem = deferEntryConditions(holds);
    const at = `${path}.${key}`;
    const by = leaf.kind === 'map' ? prefSettledThrough(owner, leaf, path, holds) : owner;
    const sits = prefStatusIn(by, at, inItem);
    const node = { enableIf: item.enableIf };
    const entry = prefOwner(node, prefStatusUnder(sits, node, inItem), sits, undefined, prefSwitchOf(by, at));
    return inner === undefined ? entry : ownerInside(item, at, inner, entry, inItem, narrow);
  }
  if (leaf.kind !== 'union') return owner;
  const { tag } = leaf as PrefUnion;
  if (rest === tag) {
    // The tag sits directly in the union, so a union enabled by its own tag leaves it live.
    const at = under(path, tag);
    const sits = prefStatusIn(owner, at, holds);
    return prefOwner({}, sits, sits, owner.entry, prefSwitchOf(owner, at));
  }
  // A field only a variant the value does not hold has is not there, and answers for the union, as the walk marks it.
  const held = prefHeldVariants(leaf as PrefUnion, path, holds);
  const found: PrefOwner[] = [];
  for (const [key, variant] of Object.entries(prefVariantsOf(leaf as PrefUnion))) {
    if (!held.includes(key)) continue;
    const fields = prefChildrenOf(variant);
    const one = ownerAmong(fields, path, rest, prefSectionOwner(owner, variant, prefLeafPathsIn(fields, path), holds), holds, narrow);
    if (one) found.push(one);
  }
  if (found.length <= 1) return found[0] ?? owner;
  // Where this lookup cannot read the tag, it passes through any entry, as the walk's unread entries do.
  return agreedOwner(found, prefPathSteps(path).includes(PREF_ENTRY));
}

function ownerAt(schema: PrefGroup | PrefSection, path: string, holds: PrefConditionJudge, narrow = UNNARROWED): PrefOwner {
  let owner: PrefOwner = { node: schema, status: prefStatusUnder(ROOT_PREF_STATUS, schema, holds), above: ROOT_PREF_STATUS };
  if (path === '') return owner;
  if (isPrefSection(schema)) return ownerAmong(schema.members, '', path, owner, holds, narrow) ?? owner;
  let node: PrefGroup = schema;
  const steps = path.split('.');
  for (let i = 0; i < steps.length; i++) {
    if (!Object.hasOwn(node.children, steps[i]!)) return owner;
    const child: PrefLeaf | PrefGroup = node.children[steps[i]!]!;
    const at = steps.slice(0, i + 1).join('.');
    const sits = prefStatusIn(owner, at, holds);
    const status = prefStatusUnder(sits, child, holds);
    owner = prefOwner(child, isPrefLeaf(child) ? narrow(child, status) : status, sits, undefined, prefSwitchOf(owner, at));
    if (isPrefLeaf(child)) return i === steps.length - 1 ? owner : ownerInside(child, at, steps.slice(i + 1).join('.'), owner, holds, narrow);
    node = child;
  }
  return owner;
}

/** `own`, an alias's status by its own conditions, narrowed by that of the leaf it shows in `over`, as `holds` judges `over`. */
export function prefAliasStatus(own: PrefStatus, alias: PrefAlias, overGiven: PrefGroup | PrefSection, holds: PrefConditionJudge): PrefStatus {
  const over = resolvePrefGroupConditions(overGiven);
  const target = prefAliasTarget(alias, (path) => prefLeafAt(over, path));
  if (target === undefined) return own;
  const theirs = ownerAt(over, target.path, holds).status;
  const shown = own.shown && theirs.shown;
  const enabled = own.enabled && theirs.enabled;
  return shown === own.shown && enabled === own.enabled ? own : { shown, enabled };
}

/** What {@link prefStatusAt} is told beyond the schema. */
export interface PrefStatusAtOptions {
  /** The schema an alias's `of` names a leaf of. Default: the schema asked. */
  aliasOver?: PrefGroup | PrefSection;
  /** Says which conditions of `aliasOver` hold, where its values are not the ones `holds` reads. Default: `holds`. */
  aliasHolds?: PrefConditionJudge;
}

/**
 * The status of the node at `path`: a group, a leaf, a field of an `object`
 * or a `union` leaf, or an entry of a `list` or a `map`: {@link PREF_ENTRY}
 * for any entry, an index of a list, or a map key. Escape dots as
 * `\.` and backslashes as `\\` within a key. Under a {@link PrefSection} schema a leaf's key is its whole
 * path. A path that runs past the schema answers for the last node it
 * reaches. An alias answers for itself and for the leaf it shows, as
 * `applyPrefConditions` has it. Inside an entry, a condition that reads the
 * entry (`from: 'item'`) is not asked and counts as holding, there being no
 * entry here to read: `applyPrefEntryConditions` answers it.
 */
export function prefStatusAt(
  schema: PrefGroup | PrefSection, path: string, holds: PrefConditionJudge, options: PrefStatusAtOptions = {},
): PrefStatus {
  return prefOwnerAt(schema, path, holds, options).status;
}

/**
 * The node at `path` as the owner of what it holds: its status, as {@link prefStatusAt} answers it, with its own
 * conditions, the status it sits in, and the switch it is on the way to. A renderer drawing the fields of a leaf it
 * found by path asks {@link prefStatusIn} with it, so a switch among them stays live.
 */
export function prefOwnerAt(
  schema: PrefGroup | PrefSection, path: string, holds: PrefConditionJudge, { aliasOver, aliasHolds }: PrefStatusAtOptions = {},
): PrefOwner {
  schema = resolvePrefGroupConditions(schema);
  const over = aliasOver ?? schema;
  const narrow: Narrow = (leaf, own) => (leaf.kind === 'alias' ? prefAliasStatus(own, leaf as PrefAlias, over, aliasHolds ?? holds) : own);
  return ownerAt(schema, path, holds, narrow);
}
