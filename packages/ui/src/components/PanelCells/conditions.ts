import { prefIsEncoded } from '@weasel-js/prefs-kernel/internal';
import {
  applyPrefConditions, createAliasTargets, isPrefLeaf, PREF_ENTRY, prefChildrenOf, prefJudge, prefLeafAt, prefObjectField, prefObjectOf, prefSchemaHolding,
  prefSectionLeaves, prefSectionPath, prefVariantOf, prefVariantsOf,
  type PrefAliasTargets, type PrefConditionJudge, type PrefEntry, type PrefGroup, type PrefLeaf, type PrefList, type PrefMap, type PrefObject, type PrefSection,
  type PrefUnion,
} from '@weasel-js/prefs';
import { setOwn } from '@weasel-js/registry';
import { entryApplier, type EntryAt } from '../Prefs/entries/entry';
import { effectiveSections, narrowSections, nodeLeafValue, panelLeafKey, type PanelRecord, type PanelSchemaEntry, type PanelSection } from './model';

/** No leaf of the schema answers for the path. */
const UNKNOWN = Symbol('unknown');

/**
 * What a panel shows at `rest`, the path of a field inside the value `value` of `leaf`, a value already read as the
 * panel reads it: walked down through object fields and a union's held variant, each read as `objectFieldContext`
 * reads it. A field of an object the record does not hold is `undefined`; one it holds without the field is the
 * field's default only where the field is `absentIsDefault`. `UNKNOWN` where no field answers for `rest`.
 */
function fieldShown(leaf: PrefLeaf, value: unknown, rest: string): unknown {
  if (rest === '') return value;
  const fields = leaf.kind === 'object' ? (leaf as PrefObject) : leaf.kind === 'union' ? prefVariantOf(leaf as PrefUnion, value)?.[1] : undefined;
  if (fields === undefined) return leaf.kind === 'union' ? undefined : UNKNOWN;
  let best: readonly [string, PrefLeaf] | undefined;
  for (const field of prefSectionLeaves(prefChildrenOf(fields))) {
    const [key] = field;
    if ((rest === key || rest.startsWith(`${key}.`)) && (best === undefined || key.length > best[0].length)) best = field;
  }
  if (best === undefined) return UNKNOWN;
  const [key, child] = best;
  const held = prefObjectOf(fields, value);
  const shown = held === undefined ? undefined : conditionValue(child, prefObjectField(held, key));
  return fieldShown(child, shown, rest.slice(key.length + 1));
}

const conditionValue = (leaf: PrefLeaf, stored: unknown): unknown => prefIsEncoded(leaf) ? stored : nodeLeafValue(leaf, stored);

/** What `record` shows at `path` as a panel over `schema` draws it: read at the leaf holding the path, the longest
 *  leaf key it lies under, and down through that leaf's fields. What no leaf answers for is read as held. */
function shownAt(schema: PrefGroup | PrefSection, record: PanelRecord, path: string): unknown {
  const segments = path.split('.');
  for (let i = segments.length; i > 0; i--) {
    const at = i === segments.length ? path : segments.slice(0, i).join('.');
    const leaf = prefLeafAt(schema, at);
    if (leaf === undefined) continue;
    const shown = fieldShown(leaf, conditionValue(leaf, record.valueAt(at)), path.slice(at.length + 1));
    return shown === UNKNOWN ? record.valueAt(path) : shown;
  }
  return record.valueAt(path);
}

/**
 * Whether a condition of `schema` holds across `records`, each read at its own
 * values: a `showIf` holds while it does for any record, an `enableIf` only
 * while it does for all of them. A test that reads from an entry of a list
 * or a map reads `entry`, the one being drawn. `over` is the schema `schema`
 * is drawn over: a path no leaf of `schema` holds is read as the leaf of
 * `over` there says, a record holding nothing included.
 */
export function selectionJudge(
  schema: PrefGroup | PrefSection, records: readonly PanelRecord[], entry?: PrefEntry, over?: PrefGroup | PrefSection,
): PrefConditionJudge {
  const judges = records.map((record) =>
    prefJudge(schema, (path) => shownAt(prefSchemaHolding(schema, path, over), record, path), entry, over),
  );
  return (condition, field) =>
    field === 'showIf' ? judges.some((holds) => holds(condition, field)) : judges.every((holds) => holds(condition, field));
}

/**
 * {@link effectiveSections} with each kind's conditions applied against its own records, `kinds` and `records`
 * being parallel (the kind of each record): the sections without what a `showIf` hides, and the key of every
 * leaf, and the path of every field of an object leaf, an `enableIf` disables, and in `active` the key of every
 * action whose `activeIf` holds for every record. Each kind's schema, its defaults included, judges only its
 * own records; a path several kinds hold is then disabled where any kind disables it, hidden only where every
 * kind hides it, and active only where every kind has it active, as {@link selectionJudge} combines records.
 * With `keepHidden` nothing a `showIf` hides is left out, and `hidden` names each such leaf and field the same
 * way. `entryAt` answers the conditions that read an entry of a list or a map, for the entry it is given.
 * `over` is the schema the kinds' aliases point into, read across all of `records`, and the one a kind's own
 * condition reads a path at that no leaf of the kind holds; without it an alias points into its own kind's
 * schema. `targets` is that schema as its conditions leave it, which what is inside an alias's row answers to,
 * and is handed back only with `over`. Where `records` does not run parallel to `kinds`, every kind judges
 * every record.
 */
export function conditionedSections(
  kinds: readonly string[],
  entries: readonly PanelSchemaEntry[],
  records: readonly PanelRecord[],
  rawAliases = false,
  keepHidden = false,
  over?: PrefGroup | PrefSection,
): { sections: PanelSection[]; disabled: ReadonlySet<string>; hidden: ReadonlySet<string>; active: ReadonlySet<string>; entryAt: EntryAt; targets?: PrefAliasTargets } {
  const recordsOf = (kind: string): readonly PanelRecord[] =>
    kinds.length === records.length ? records.filter((_, i) => kinds[i] === kind) : records;
  // A panel draws every field a leaf holds, so its aliases do.
  const targetsIn = (of: PrefGroup | PrefSection, read: readonly PanelRecord[]): PrefAliasTargets =>
    createAliasTargets(of, (entry) => selectionJudge(of, read, entry), { showHidden: true, markHidden: keepHidden });
  const shared = over && targetsIn(over, records);
  const judged: Array<{ schema: PrefSection; read: readonly PanelRecord[]; marks: KindMarks }> = [];
  // Every kind is walked keeping what it hides, so a leaf one kind hides and another shows survives to be combined.
  const walked = effectiveSections(kinds, entries, rawAliases, (schema, kind) => {
    const read = recordsOf(kind);
    const targets = shared ?? targetsIn(schema, read);
    const applied = applyPrefConditions(schema, selectionJudge(schema, read, undefined, over), { keepHidden: true, aliasOver: over ?? schema, aliasHolds: targets.holds });
    judged.push({ schema, read, marks: { ...applied, sections: sectionPathsOf(schema) } });
    return { schema: applied.shown, targets };
  });
  const { disabled, hidden, active } = combined(judged.map((kind) => kind.marks));
  const sections = keepHidden ? walked : withoutHidden(walked, hidden);
  // The rule of `selectionJudge`, across every kind selected as across every record.
  const entryAt = entryApplier((entry) => {
    const judges = judged.map(({ schema, read }) => selectionJudge(schema, read, entry, over));
    return (condition, field) =>
      field === 'showIf' ? judges.some((holds) => holds(condition, field)) : judges.every((holds) => holds(condition, field));
  }, keepHidden, over && shared ? { aliasOver: over, aliasHolds: shared.holds } : {});
  return { sections, disabled, hidden: keepHidden ? hidden : NONE, active, entryAt, ...(shared ? { targets: shared } : {}) };
}

const NONE: ReadonlySet<string> = new Set();

/** What one kind's conditions mark, and the path of every section its schema holds. */
interface KindMarks {
  disabled: ReadonlySet<string>;
  hidden: ReadonlySet<string>;
  active: ReadonlySet<string>;
  sections: ReadonlySet<string>;
}

/** The path of every section `schema` holds, those inside its object leaves and union variants included. */
function sectionPathsOf(schema: PrefSection): Set<string> {
  const out = new Set<string>();
  const walk = (members: PrefSection['members'], prefix: string, within: string): void => {
    for (const [key, child] of Object.entries(members)) {
      if (!isPrefLeaf(child)) {
        const path = prefSectionPath(within, key);
        out.add(path);
        walk(child.members, prefix, path);
        continue;
      }
      const at = prefix === '' ? key : `${prefix}.${key}`;
      if (child.kind === 'object') walk(prefChildrenOf(child as PrefObject), at, at);
      else if (child.kind === 'union') for (const variant of Object.values(prefVariantsOf(child as PrefUnion))) walk(prefChildrenOf(variant), at, at);
    }
  };
  walk(schema.members, '', '');
  return out;
}

/**
 * Each kind's marks as one: a path disabled where any kind disables it, hidden only where every kind holding it
 * hides it, and active only where every kind holding it has it active. Every kind holds a leaf the panel draws,
 * the intersection having dropped the rest, and its fields alike; a section only where its schema has one there.
 */
function combined(kinds: readonly KindMarks[]): { disabled: Set<string>; hidden: Set<string>; active: Set<string> } {
  const holds = (kind: KindMarks, path: string): boolean => !path.split('.').some((segment) => segment.startsWith('#')) || kind.sections.has(path);
  const everyHolding = (path: string, marked: (kind: KindMarks) => boolean): boolean =>
    kinds.every((kind) => !holds(kind, path) || marked(kind));
  const disabled = new Set(kinds.flatMap((kind) => [...kind.disabled]));
  const hidden = new Set(kinds.flatMap((kind) => [...kind.hidden]).filter((path) => everyHolding(path, (kind) => kind.hidden.has(path))));
  const active = new Set(kinds.flatMap((kind) => [...kind.active]).filter((path) => everyHolding(path, (kind) => kind.active.has(path))));
  return { disabled, hidden, active };
}

/** `sections` without what `hidden` names: leaves, sections, and the fields of an object leaf, a union's variants,
 *  and a list's or a map's item. */
function withoutHidden(sections: readonly PanelSection[], hidden: ReadonlySet<string>): PanelSection[] {
  if (hidden.size === 0) return [...sections];
  return narrowSections(
    sections,
    (leaf) => (hidden.has(panelLeafKey(leaf)) ? null : { ...leaf, leaf: leafWithout(leaf.leaf, panelLeafKey(leaf), hidden) }),
    (section) => !hidden.has(section.path),
  );
}

/** `leaf`, at `path`, without the parts of its value `hidden` names, the same leaf where it names none. */
function leafWithout(leaf: PrefLeaf, path: string, hidden: ReadonlySet<string>): PrefLeaf {
  const members = (held: PrefSection['members'], within: string): PrefSection['members'] => {
    let changed = false;
    const out: PrefSection['members'] = {};
    for (const [key, child] of Object.entries(held)) {
      let kept: PrefLeaf | PrefSection | null;
      if (isPrefLeaf(child)) {
        const at = `${path}.${key}`;
        kept = hidden.has(at) ? null : leafWithout(child, at, hidden);
      } else {
        const at = prefSectionPath(within, key);
        const inner = hidden.has(at) ? {} : members(child.members, at);
        kept = Object.keys(inner).length === 0 ? null : inner === child.members ? child : { ...child, members: inner };
      }
      changed ||= kept !== child;
      if (kept !== null) setOwn(out, key, kept);
    }
    return changed ? out : held;
  };
  if (leaf.kind === 'object') {
    const declared = prefChildrenOf(leaf as PrefObject);
    const children = members(declared, path);
    return children === declared ? leaf : ({ ...leaf, children } as PrefLeaf);
  }
  if (leaf.kind === 'union') {
    let changed = false;
    const variants: PrefUnion['variants'] = {};
    for (const [key, variant] of Object.entries(prefVariantsOf(leaf as PrefUnion))) {
      const declared = prefChildrenOf(variant);
      const children = members(declared, path);
      changed ||= children !== declared;
      setOwn(variants, key, children === declared ? variant : { ...variant, children });
    }
    return changed ? ({ ...leaf, variants } as PrefLeaf) : leaf;
  }
  if (leaf.kind === 'list' || leaf.kind === 'map') {
    const { item } = leaf as Partial<PrefList | PrefMap>;
    if (item === undefined) return leaf;
    const entry = leafWithout(item, `${path}.${PREF_ENTRY}`, hidden);
    return entry === item ? leaf : ({ ...leaf, item: entry } as PrefLeaf);
  }
  return leaf;
}
