// What a schema's conditions come to once nesting is counted: a node is drawn
// only while it and everything above it is shown, and takes input only while
// it and everything above it is enabled. Every surface that draws a schema
// asks here.

import type { PrefAction } from './action';
import { prefAliasTarget, type PrefAlias } from './alias';
import { type PrefCondition, prefConditionReadsItem } from './condition';
import type { PrefGroup, PrefSection } from './groups';
import { isPrefLeaf, isPrefSection, prefLeafAt, setOwnPrefValue } from './helpers';
import { prefChildrenOf, prefVariantsOf } from './lacks';
import { resolvePrefGroupConditions } from './groupConditions';
import { deferEntryConditions, type PrefConditionJudge } from './judge';
import type { PrefList } from './list';
import type { PrefMap } from './map';
import type { PrefLeaf, PrefObject } from './schema';
import { PREF_ENTRY, ROOT_PREF_STATUS, prefAliasStatus, prefHeldVariants, prefLeafPathsIn, prefOwner, prefSectionOwner, prefSettledThrough, prefStatusIn, prefVariantsMark, prefSwitchOf, prefStatusUnder, prefSectionPath, type PrefOwner, type PrefStatus } from './statusAt';
import type { PrefUnion } from './union';

export { PREF_CONDITION_FIELDS, prefJudge, prefReader, type PrefConditionField, type PrefConditionJudge, type PrefEntry } from './judge';
export { PREF_ENTRY, ROOT_PREF_STATUS, prefLeafPathsIn, prefOwnerAt, prefSectionOwner, prefStatusAt, prefStatusIn, prefStatusUnder, prefSectionPath, prefSwitchOf, type PrefOwner, type PrefStatus, type PrefStatusAtOptions } from './statusAt';

const under = (prefix: string, key: string): string => (prefix === '' ? key : `${prefix}.${key}`);

/** A schema with its conditions applied. */
export interface PrefConditionsApplied<T> {
  /** The schema without the nodes that are not shown, its tests read from a group read from the root as
   *  {@link resolvePrefGroupConditions} reads them. That schema itself when it is all of it (the schema given, where
   *  no test reads from a group), and `null` when its root is not shown. */
  shown: T | null;
  /**
   * The value path of every leaf that is disabled, a field of an `object` or
   * a `union` leaf included (`'stroke.width'`), and under a {@link PrefGroup}
   * schema the path of every group that is, and of every section by
   * {@link prefSectionPath}. A `list`'s or a `map`'s item is
   * named once for every entry, with {@link PREF_ENTRY} as the entry's step:
   * `'phases.*'`, and `'phases.*.hold'` for a field of it.
   */
  disabled: ReadonlySet<string>;
  /**
   * With `keepHidden`, the path of everything `shown` holds that is not
   * shown, named as `disabled` names what is disabled. Empty without it,
   * since `shown` then holds none.
   */
  hidden: ReadonlySet<string>;
  /** The value path of every `action` leaf whose `activeIf` holds, and of every alias of one, named as `disabled` names
   *  what is disabled. */
  active: ReadonlySet<string>;
}

/** How {@link applyPrefConditions} treats what it would leave out. */
export interface PrefConditionsOptions {
  /** Keep a group or a section that leaves with nothing to draw. */
  keepEmpty?: boolean;
  /**
   * Keep every node whose `showIf` fails, and name it in `hidden`: for a
   * surface that edits the schema, where a node not drawn cannot be picked.
   */
  keepHidden?: boolean;
  /** The schema an alias's `of` names a leaf of. Default: the schema walked. */
  aliasOver?: PrefGroup | PrefSection;
  /** Says which conditions of `aliasOver` hold, where its values are not the ones `holds` reads. Default: `holds`. */
  aliasHolds?: PrefConditionJudge;
}

interface WalkOptions {
  keepEmpty: boolean;
  keepHidden: boolean;
  /** Asked inside the item of a list or a map met on the way, whose entries the walk does not have. */
  inItem: PrefConditionJudge;
  aliasOver?: PrefGroup | PrefSection;
  aliasHolds?: PrefConditionJudge;
  /** Whether `holds` gives `condition` its real answer, rather than one deferred to another pass. */
  answers: (condition: PrefCondition, holds: PrefConditionJudge) => boolean;
  /** Asked inside the variant a union holds where this pass reads its tag from an entry: every condition there, since
   *  the schema's pass leaves what only one variant decides to the entry's. Default: what is asked around it. */
  inVariant?: PrefConditionJudge;
}

/** What walking each variant of a union adds to `marks` and to `seen`, every path walked, taken out as it is walked and
 *  put back for the variants held. */
function variantMarks(marks: readonly Set<string>[], seen: Set<string>) {
  const sets = [...marks, seen];
  const added = new Map<string, { marked: Set<string>[]; saw: Set<string> }>();
  return {
    sizes: (): number[] => sets.map((set) => set.size),
    /** Takes out what was added since `sizes` gave `start`, as the variant `key`'s. */
    take(key: string, start: readonly number[]): void {
      const taken = sets.map((set, i) => {
        const each = [...set].slice(start[i]);
        for (const one of each) set.delete(one);
        return new Set(each);
      });
      added.set(key, { marked: taken.slice(0, -1), saw: taken.at(-1)! });
    },
    /** Puts back what the variants `holding` added; with `agreed`, a mark only where every one of them that has the path marks it. */
    putBack(holding: readonly string[], agreed: boolean): void {
      const held = [...added].filter(([key]) => holding.includes(key)).map(([, each]) => each);
      for (const { saw } of held) for (const one of saw) seen.add(one);
      marks.forEach((set, i) => {
        for (const { marked } of held) {
          for (const one of marked[i]!) {
            if (prefVariantsMark(held.map((other) => ({ has: other.saw.has(one), marks: other.marked[i]!.has(one) })), agreed)) set.add(one);
          }
        }
      });
    },
  };
}

/** The walk over leaves and what is inside them, which the schema's pass and an entry's share. */
function leafWalk({ keepEmpty, keepHidden, inItem, aliasOver, aliasHolds, answers, inVariant }: WalkOptions) {
  const disabled = new Set<string>();
  const hidden = new Set<string>();
  const active = new Set<string>();
  /** The path of every leaf, field, and section walked, so a union can tell which of its variants has one. */
  const seen = new Set<string>();

  const leaf = (
    node: PrefLeaf, path: string, above: PrefStatus, holds: PrefConditionJudge, entry?: string, switchOf?: PrefOwner,
  ): PrefLeaf | null => {
    const own = prefStatusUnder(above, node, holds);
    const isAlias = node.kind === 'alias' && aliasOver !== undefined;
    const status = isAlias ? prefAliasStatus(own, node as PrefAlias, aliasOver, aliasHolds ?? holds) : own;
    if (!status.shown && !keepHidden) return dropped(node, path);
    if (isAlias) activeThrough(node as PrefAlias, path, aliasHolds ?? holds);
    return inside(node, path, status, holds, above, entry, false, switchOf);
  };

  /** Nothing, for `node` at `path` dropped unwalked, with its path and every path declared inside it seen: a variant
   *  that hides a field still has it, and so has a say in whether the field is marked. */
  const dropped = (node: PrefLeaf, path: string): null => {
    seen.add(path);
    if (node.kind === 'object') droppedMembers(prefChildrenOf(node as PrefObject), path, path);
    if (node.kind === 'list' || node.kind === 'map') {
      const { item } = node as Partial<PrefList | PrefMap>;
      if (item !== undefined) dropped(item, under(path, PREF_ENTRY));
    }
    if (node.kind === 'union') for (const variant of Object.values(prefVariantsOf(node as PrefUnion))) droppedMembers(prefChildrenOf(variant), path, path);
    return null;
  };

  const droppedMembers = (held: PrefSection['members'], prefix: string, within: string): void => {
    for (const [key, child] of Object.entries(held)) {
      if (isPrefLeaf(child)) dropped(child, under(prefix, key));
      else {
        seen.add(prefSectionPath(within, key));
        droppedMembers(child.members, prefix, prefSectionPath(within, key));
      }
    }
  };

  /** Marks an alias of an action active while the action's `activeIf` holds, asked of the action's side. */
  const activeThrough = (alias: PrefAlias, path: string, theirs: PrefConditionJudge): void => {
    const target = prefAliasTarget(alias, (at) => prefLeafAt(aliasOver!, at));
    const activeIf = target?.leaf.kind === 'action' ? (target.leaf as PrefAction).activeIf : undefined;
    if (activeIf !== undefined && answers(activeIf, theirs) && theirs(activeIf, 'activeIf')) active.add(path);
  };

  /** `node`, whose status is `status` in `above`, without what its own value hides: a field, or part of a list's or a
   *  map's item. `entry` is the path of the entry it sits in, if any, and `switchOf` as {@link PrefOwner} has it. */
  const inside = (
    node: PrefLeaf, path: string, status: PrefStatus, holds: PrefConditionJudge, above = status, entry?: string, asItem = false,
    switchOf?: PrefOwner,
  ): PrefLeaf => {
    seen.add(path);
    if (!status.shown) hidden.add(path);
    if (!status.enabled) disabled.add(path);
    const { activeIf } = node as Partial<PrefAction>;
    if (node.kind === 'action' && activeIf !== undefined && answers(activeIf, holds) && holds(activeIf, 'activeIf')) active.add(path);
    // An item's own `showIf` is never asked, so it cannot hide the switch its `enableIf` spares.
    const held = asItem ? { enableIf: node.enableIf } : node;
    const owner = prefOwner(held, status, above, entry, switchOf);
    if (node.kind === 'object') {
      const declared = prefChildrenOf(node as PrefObject);
      const children = members(declared, path, owner, holds);
      return children === declared ? node : ({ ...node, children } as PrefLeaf);
    }
    if (node.kind === 'list' || node.kind === 'map') {
      const { item } = node as Partial<PrefList | PrefMap>;
      // A leaf an app's renderer draws under a built-in's kind may hold no item.
      if (item === undefined) return node;
      // An item is drawn with its entry, so its own `showIf` is not asked.
      const at = under(path, PREF_ENTRY);
      // Only a map can tell where a key a switch's path names ends.
      const by = node.kind === 'map' ? prefSettledThrough(owner, node, path, holds) : owner;
      // An entry sits in the leaf as a field does, so a switch read inside it spares only the way there.
      const sits = prefStatusIn(by, at, inItem);
      const entry = inside(item, at, prefStatusUnder(sits, { enableIf: item.enableIf }, inItem), inItem, sits, at, true, prefSwitchOf(by, at));
      return entry === item ? node : ({ ...node, item: entry } as PrefLeaf);
    }
    return node.kind === 'union' ? union(node as PrefUnion, path, owner, holds, entry) : node;
  };

  /** A union leaf's variants, held by `owner`. Variants name their fields by the same paths, so only those of a
   *  variant the value holds are marked. Inside an entry this pass cannot read the tag of, every variant is held,
   *  and a path is marked only where every variant that has it marks it: the entry's pass marks the rest. */
  const union = (node: PrefUnion, path: string, owner: PrefOwner, holds: PrefConditionJudge, entry?: string): PrefLeaf => {
    const holding = prefHeldVariants(node, path, holds, entry);
    const unread = holds === inItem && entry !== undefined;
    const within = inVariant !== undefined && holds !== inItem ? inVariant : holds;
    const marks = variantMarks([disabled, hidden, active], seen);
    let changed = false;
    const next: PrefUnion['variants'] = {};
    for (const [key, variant] of Object.entries(prefVariantsOf(node))) {
      const start = marks.sizes();
      const declared = prefChildrenOf(variant);
      const parts = prefSectionOwner(owner, variant, prefLeafPathsIn(declared, path), within);
      const children = members(declared, path, parts, within);
      marks.take(key, start);
      changed ||= children !== declared;
      setOwnPrefValue(next, key, children === declared ? variant : { ...variant, children });
    }
    marks.putBack(holding, unread);
    // The tag is a field of the union's value beside every variant's, marked once for the union.
    const tag = under(path, node.tag);
    const chosen = prefStatusIn(owner, tag, holds);
    seen.add(tag);
    if (!chosen.shown) hidden.add(tag);
    if (!chosen.enabled) disabled.add(tag);
    return changed ? ({ ...node, variants: next } as PrefLeaf) : node;
  };

  /** A section's members or an object leaf's children, held by `owner`. `prefix` is the object leaf's path, empty in a
   *  section schema, and `within` the path a section among them is named under (`prefSectionPath`). */
  const members = (
    held: PrefSection['members'], prefix: string, owner: PrefOwner, holds: PrefConditionJudge, within = prefix,
  ): PrefSection['members'] => {
    let changed = false;
    const out: PrefSection['members'] = {};
    for (const [key, child] of Object.entries(held)) {
      const at = under(prefix, key);
      const kept = isPrefLeaf(child)
        ? leaf(child, at, prefStatusIn(owner, at, holds), holds, owner.entry, prefSwitchOf(owner, at))
        : section(child, prefix, prefSectionPath(within, key), owner, holds);
      changed ||= kept !== child;
      if (kept !== null) setOwnPrefValue(out, key, kept);
    }
    return changed ? out : held;
  };

  const section = (node: PrefSection, prefix: string, path: string, outer: PrefOwner, holds: PrefConditionJudge): PrefSection | null => {
    const owner = prefSectionOwner(outer, node, prefLeafPathsIn(node.members, prefix), holds);
    const { status } = owner;
    seen.add(path);
    if (!status.shown && !keepHidden) {
      droppedMembers(node.members, prefix, path);
      return null;
    }
    if (!status.shown) hidden.add(path);
    if (!status.enabled) disabled.add(path);
    const kept = members(node.members, prefix, owner, holds, path);
    if (Object.keys(kept).length === 0 && !keepEmpty) return unmarked(path);
    return kept === node.members ? node : { ...node, members: kept };
  };

  /** Nothing, for a node at `path` dropped after it was marked, now unmarked: the marks name only what is kept. */
  const unmarked = (path: string): null => {
    hidden.delete(path);
    disabled.delete(path);
    return null;
  };

  return { disabled, hidden, active, leaf, inside, members, unmarked };
}

/**
 * `schema` as it is drawn while `holds` says which conditions hold. A node
 * whose `showIf` fails is dropped with everything under it, unless
 * `keepHidden`, and so is a group or a section that leaves with nothing to
 * draw, unless `keepEmpty`. A node
 * whose `enableIf` fails is disabled with everything under it. The item of
 * a `list` or a `map` is walked as its entries are drawn: its fields hide and
 * disable by their conditions, and its own `enableIf` disables every entry.
 * A condition there that reads the entry (`from: 'item'`) has no one answer
 * for every entry and is left holding: {@link applyPrefEntryConditions}
 * answers it for each. Nor has a union's variant there, so a field of one
 * is marked only where every variant with that field marks it.
 * An alias is shown only while it and the leaf it shows both are, and enabled
 * only while both are, with everything above that leaf counted. That leaf is
 * looked for in `aliasOver`, and its side is asked of `aliasHolds`.
 * Parts with nothing dropped come back as the objects {@link resolvePrefGroupConditions} gives for them.
 */
export function applyPrefConditions(schema: PrefGroup, holds: PrefConditionJudge, options?: PrefConditionsOptions): PrefConditionsApplied<PrefGroup>;
export function applyPrefConditions(schema: PrefSection, holds: PrefConditionJudge, options?: PrefConditionsOptions): PrefConditionsApplied<PrefSection>;
export function applyPrefConditions(
  schema: PrefGroup | PrefSection, holds: PrefConditionJudge, options?: PrefConditionsOptions,
): PrefConditionsApplied<PrefGroup | PrefSection>;
export function applyPrefConditions(
  given: PrefGroup | PrefSection,
  holds: PrefConditionJudge,
  { keepEmpty = false, keepHidden = false, aliasOver: overGiven, aliasHolds }: PrefConditionsOptions = {},
): PrefConditionsApplied<PrefGroup | PrefSection> {
  const schema = resolvePrefGroupConditions(given);
  const aliasOver = overGiven && resolvePrefGroupConditions(overGiven);
  const inItem = deferEntryConditions(holds);
  const answers = (condition: PrefCondition, by: PrefConditionJudge): boolean => by !== inItem || !prefConditionReadsItem(condition);
  const walk = leafWalk({ keepEmpty, keepHidden, inItem, aliasOver: aliasOver ?? schema, aliasHolds, answers });
  const { disabled, hidden, active } = walk;

  /** `node` at `path`, sitting in `above`; `switchOf` as {@link PrefOwner} has it, for a group on the way to the switch of
   *  a group further out, where everything but the way stays disabled. */
  const group = (node: PrefGroup, path: string, above: PrefStatus, switchOf?: PrefOwner): PrefGroup | null => {
    const status = prefStatusUnder(above, node, holds);
    if (!status.shown && !keepHidden) return null;
    if (!status.shown && path !== '') hidden.add(path);
    if (!status.enabled && path !== '') disabled.add(path);
    let changed = false;
    const children: PrefGroup['children'] = {};
    for (const [key, child] of Object.entries(node.children)) {
      const at = under(path, key);
      const owner = prefOwner(node, status, above, undefined, switchOf);
      // A group, like a leaf, holding the switch of the group it is in is on the way to it, and spared.
      const sits = prefStatusIn(owner, at, holds);
      const kept = isPrefLeaf(child) ? walk.leaf(child, at, sits, holds, undefined, prefSwitchOf(owner, at)) : group(child, at, sits, prefSwitchOf(owner, at));
      changed ||= kept !== child;
      if (kept !== null) setOwnPrefValue(children, key, kept);
    }
    if (Object.keys(children).length === 0 && !keepEmpty && path !== '') return walk.unmarked(path);
    return changed ? { ...node, children } : node;
  };

  if (!isPrefSection(schema)) return { shown: group(schema, '', ROOT_PREF_STATUS), disabled, hidden, active };
  const status = prefStatusUnder(ROOT_PREF_STATUS, schema, holds);
  if (!status.shown && !keepHidden) return { shown: null, disabled, hidden, active };
  const kept = walk.members(schema.members, '', { node: schema, status, above: ROOT_PREF_STATUS }, holds);
  return { shown: kept === schema.members ? schema : { ...schema, members: kept }, disabled, hidden, active };
}

/** One entry of a list or a map with the conditions that read it applied. */
export interface PrefEntryApplied {
  /** The item as this entry draws it: without the fields not shown, and the item itself when that is all of them. */
  item: PrefLeaf;
  /** The path of the entry, and of every field in it, that is disabled, named as {@link PrefConditionsApplied} names them. */
  disabled: ReadonlySet<string>;
  /** With `keepHidden`, the path of every field of the entry that is not shown. */
  hidden: ReadonlySet<string>;
  /** The path of every action in the entry whose `activeIf`, which reads the entry, holds. */
  active: ReadonlySet<string>;
}

/**
 * The conditions {@link applyPrefConditions} leaves unanswered, answered for
 * one entry: `item`, as that pass left it, drawn for the entry at `path`
 * (`'phases.2'`) while `holds` says which conditions hold. `holds` reads the
 * entry: `prefJudge` given it. A condition that reads the entry is asked; one
 * that does not was applied by that pass, but inside the variant a union of
 * the entry holds every condition is, the schema's pass not knowing which
 * variant that is. Inside a list or a map within the entry, a condition that
 * reads the entry there is left for that one's own entries, and the rest are
 * asked, so the marks inside it name its entries with {@link PREF_ENTRY}
 * (`'sections.0.rows.*.size'`). An alias is narrowed by the leaf it shows in
 * `aliasOver`, asked of `aliasHolds`, as {@link applyPrefConditions} narrows
 * one.
 */
export function applyPrefEntryConditions(
  item: PrefLeaf,
  path: string,
  holds: PrefConditionJudge,
  { keepEmpty = false, keepHidden = false, aliasOver, aliasHolds }: PrefConditionsOptions = {},
): PrefEntryApplied {
  const asked: PrefConditionJudge = (condition, field) => !prefConditionReadsItem(condition) || holds(condition, field);
  const inItem = deferEntryConditions(holds);
  const answers = (condition: PrefCondition, by: PrefConditionJudge): boolean =>
    by === holds || by === aliasHolds || (by === asked && prefConditionReadsItem(condition)) || (by === inItem && !prefConditionReadsItem(condition));
  const over = aliasOver && resolvePrefGroupConditions(aliasOver);
  const walk = leafWalk({ keepEmpty, keepHidden, inItem, answers, inVariant: holds, ...(over === undefined ? {} : { aliasOver: over }), ...(aliasHolds === undefined ? {} : { aliasHolds }) });
  const status = prefStatusUnder(ROOT_PREF_STATUS, { enableIf: item.enableIf }, asked);
  return { item: walk.inside(item, path, status, asked, ROOT_PREF_STATUS, path, true), disabled: walk.disabled, hidden: walk.hidden, active: walk.active };
}
