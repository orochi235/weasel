import { getOwn, setOwn } from '@weasel-js/registry';
import {
  prefLeafLacks,
  isPrefLeaf,
  isPrefSection,
  PREF_KINDS,
  prefHoldsValue,
  type PrefColor,
  type PrefEnum,
  type PrefField,
  type PrefGroup,
  type PrefKind,
  type PrefLeaf,
  type PrefList,
  type PrefNumber,
  type PrefQuantity,
  type PrefSection,
} from '../index';
import { replaceNode, nodeAt, type SchemaNode, type SchemaRoot } from './schemaEdit';
import { containsCode, STUB } from './schemaExport';
import { findType, NO_TYPES, typeNamed, type PrefTypes } from './types';
import { actionChoice, registeredFacts, type RegisteredAction } from './registeredActionAttrs';
import { autoRowsOf, withAutoRow, type LeafAuto } from './autoRows';

import {
  choice, ENABLE_IF, ENTRY_ENABLE_IF, flag, KIND_ATTRS, LEAF_BASE, SHOW_IF, strings, text,
  type CustomKinds, type KindAttr, type KindAttrs,
} from './kindAttrTable';

export type { CustomKinds, KindAttr, KindAttrs } from './kindAttrTable';
export { CONDITION_KIND, ICON_KIND } from './kindAttrTable';

/** Every pref kind `@weasel-js/prefs` defines, in its own order. */
export const BUILTIN_KINDS = Object.keys(PREF_KINDS) as readonly PrefKind[];

const BAR_OVERFLOW = choice('Overflow', 'For a bar: what happens to items that do not fit on its line. scroll keeps them all on the line, and menu moves the extras into a menu at its end. Unset: scroll.', ['scroll', 'menu']);

const BAR_LEAD = choice('Lead', 'For a bar: what comes first on its line. label shows its name there, and icon its icon. Unset: its first item.', ['label', 'icon']);

const GROUP_ICON_ATTR = { ...LEAF_BASE.icon!, description: 'Its icon: first on its line in a bar whose Lead is icon, and beside its name on the button a bar opens it from and on its row in a menu. An icon from the app\'s registered icon sets, by its full name.' } as PrefLeaf;

/** The attributes asked after how a group is drawn, which only some forms read. */
const AS_ATTRS: Partial<Record<string, Array<[string, KindAttr]>>> = {
  bar: [['overflow', BAR_OVERFLOW], ['lead', BAR_LEAD], ['icon', GROUP_ICON_ATTR]],
  menu: [['icon', GROUP_ICON_ATTR]],
  page: [['icon', GROUP_ICON_ATTR]],
  tab: [['icon', GROUP_ICON_ATTR]],
  panel: [['icon', GROUP_ICON_ATTR]],
};

const GROUP_ATTRS: KindAttrs = {
  name: LEAF_BASE.name!,
  description: LEAF_BASE.description!,
  tags: strings('Tags', 'Tags every pref inside it carries too. A search for one finds all of them.'),
  as: choice('Drawn as', 'How it is shown. page: its own page in the sidebar. tab: a tab beside its neighbors. panel: a bordered box. section: a heading over its rows. fragment: its rows among its neighbors\', with nothing around them. bar: its prefs on one line, in their compact forms. menu: a menu opened from a button on a bar, a submenu in a menu, and a panel in a form. Unset: a page at the top level, a section inside another group.', ['page', 'tab', 'panel', 'section', 'fragment', 'bar', 'menu']),
  access: LEAF_BASE.access!,
  showIf: SHOW_IF,
  enableIf: ENABLE_IF,
};
const SECTION_ATTRS: KindAttrs = {
  name: LEAF_BASE.name!,
  description: LEAF_BASE.description!,
  tags: strings('Tags', 'Tags every pref inside it carries too. A search for one finds all of them.'),
  as: choice('Drawn as', 'How it is shown. tab: a tab beside its neighbors. panel: a bordered box. section: a heading over its rows. fragment: its rows among its neighbors\', with nothing around them. bar: its prefs on one line, in their compact forms. menu: a menu opened from a button on a bar, a submenu in a menu, and a panel in a form. Unset: a section.', ['tab', 'panel', 'section', 'fragment', 'bar', 'menu']),
  access: LEAF_BASE.access!,
  showIf: SHOW_IF,
  enableIf: ENABLE_IF,
};

const AUTO_FLAGS: KindAttrs = {
  can: flag('Can be auto', 'The app may choose its value, and its row offers Auto. Off, the value is always the one set, else the default.'),
  on: flag('Starts auto', 'Starts with the app choosing its value, instead of at its default.'),
};

/** Written even when empty: a leaf without them is not a leaf. */
const REQUIRED = new Set(['name', 'description', 'default', 'options', 'tag', 'of', 'group']);

/** Where a node keeps the nodes and leaves inside it, which no attribute row lists. */
const SLOTS = new Set(['children', 'members', 'variants', 'item']);

/** The fields a leaf made from a type sets where it is used; the rest are its type's. */
const USE_SITE = new Set(['name', 'description', 'tags', 'default', 'access', 'hidden', 'showIf', 'enableIf', 'disabledReason', 'block', 'heading', 'icon', 'pair', 'short', 'absentIsDefault', 'readout', 'auto']);

function valueAttr(leaf: PrefLeaf, base: { name: string; description: string }): PrefLeaf | null {
  switch (leaf.kind) {
    case 'number': {
      const n = leaf as PrefNumber;
      return { ...base, kind: 'number', default: 0, min: n.min, max: n.max, step: n.step, unit: n.unit, stops: n.stops, scale: n.scale, endless: n.endless, infinity: n.infinity } as PrefLeaf;
    }
    case 'boolean': return { ...base, kind: 'boolean', default: false };
    case 'string': return { ...base, kind: 'string', default: '' } as PrefLeaf;
    case 'enum': return { ...base, kind: 'enum', default: undefined, clearable: true, options: (leaf as PrefEnum).options } as PrefLeaf;
    case 'color': return { ...base, kind: 'color', default: '#000000', alpha: (leaf as PrefColor).alpha } as PrefLeaf;
    case 'quantity': {
      const { units, min, max, step, display } = leaf as PrefQuantity;
      return prefLeafLacks(leaf) === undefined ? { ...base, kind: 'quantity', default: { value: 0, unit: units.base }, units, min, max, step, display } as PrefLeaf : null;
    }
    case 'field': return { ...base, kind: 'field', default: '', kinds: (leaf as PrefField).kinds } as PrefLeaf;
    case 'list': {
      const l = leaf as PrefList;
      return { ...base, kind: 'list', default: [], item: l.item, minItems: l.minItems, maxItems: l.maxItems, control: l.control } as PrefLeaf;
    }
    default: return null;
  }
}

/** A leaf made from a type edits its value with the control the type itself draws. */
function ownControl(leaf: PrefLeaf, base: { name: string; description: string }): PrefLeaf {
  const rest = Object.fromEntries(Object.entries(leaf).filter(([k]) => !USE_SITE.has(k)));
  return { ...rest, ...base, default: leaf.default } as PrefLeaf;
}

function defaultAttr(leaf: PrefLeaf, description = 'Its value until one is stored.'): PrefLeaf | null {
  if (leaf.kind === 'enum' && (leaf as PrefEnum).clearable) return null;
  const base = { name: 'Default', description };
  if (leaf.kind === 'enum') return { ...base, kind: 'enum', default: leaf.default, options: (leaf as PrefEnum).options } as PrefLeaf;
  return valueAttr(leaf, base) ?? (leaf.type !== undefined ? ownControl(leaf, base) : null);
}

/** The leaf a list or a map describes each of its entries by. */
export const entryOf = (leaf: PrefLeaf): PrefLeaf | undefined => (leaf.kind === 'list' || leaf.kind === 'map' ? (leaf as PrefList).item : undefined);

/** What a list or a map says about one entry: its name, what a new one starts as, a plain kind's own attributes, and what enables it. */
function entryAttrs(item: PrefLeaf, custom: CustomKinds): KindAttrs {
  const def = defaultAttr(item, 'What a new entry starts as.');
  return {
    name: text('Name', 'What one entry is called.'),
    ...(def ? { default: def } : {}),
    ...(item.type === undefined ? kindAttrs(item.kind, custom) : {}),
    enableIf: ENTRY_ENABLE_IF,
  };
}

function autoAttrs(leaf: PrefLeaf): KindAttrs {
  if (!prefHoldsValue(leaf)) return {};
  const value = valueAttr(leaf, { name: 'Auto value', description: 'What it reads while the app is choosing, if the app computes nothing for it. Off: no value at all. It need not match the default.' });
  return { ...AUTO_FLAGS, ...(value ? { value } : {}) };
}

const READOUT = flag('Readout', 'Shows its value but cannot be edited.');
const LAYERS = strings('Layers', 'In a store of several layers, the only ones that may hold it, by name. A write that names no layer goes to the first of them that can be written. Empty: any layer.');

/** The leaf kinds a menu draws a row for, besides a label, and so can give a letter. */
const LETTERED: ReadonlySet<string> = new Set(['action', 'boolean', 'alias']);

/** The attributes a leaf shares with every other, less the ones nothing draws for it: a label is its
 *  name and its description, and a separator neither, and neither has a control to enable. An actions
 *  pref is a run of buttons, and only a leaf holding a value can be a readout of it. */
function sharedAttrs(leaf: PrefLeaf): KindAttrs {
  const { kind } = leaf;
  if (kind === 'separator') return { hidden: LEAF_BASE.hidden!, showIf: SHOW_IF };
  if (kind === 'label') return { name: LEAF_BASE.name!, description: LEAF_BASE.description!, access: LEAF_BASE.access!, hidden: LEAF_BASE.hidden!, showIf: SHOW_IF };
  if (kind === 'actions') {
    const { name, description, tags, hidden, showIf, enableIf, disabledReason } = LEAF_BASE;
    return { name: name!, description: description!, tags: tags!, hidden: hidden!, showIf: showIf!, enableIf: enableIf!, disabledReason: disabledReason! };
  }
  const { access, ...noLetter } = LEAF_BASE;
  const base = LETTERED.has(kind) ? { ...noLetter, access: access! } : noLetter;
  return prefHoldsValue(leaf) ? { ...base, readout: READOUT, layers: LAYERS } : base;
}

/** What every leaf carries and nothing draws for a separator, so no row lists it. */
const SEPARATOR_UNDRAWN: ReadonlySet<string> = new Set(['name', 'description']);
const NO_ATTRS: ReadonlySet<string> = new Set();

function kindAttrs(kind: string, custom: CustomKinds): KindAttrs {
  if (Object.hasOwn(KIND_ATTRS, kind)) return KIND_ATTRS[kind as PrefKind];
  return Object.hasOwn(custom, kind) ? custom[kind]! : {};
}

/** A schema node's attributes, split by where the editor shows them. */
export interface AttributeSchema {
  /** Attributes every kind has, edited beside the key and the kind. */
  shared: KindAttrs;
  /** The default and the attributes only this kind has; empty for a group. */
  own: KindAttrs;
  /** Whether it can be auto, whether it starts so, and what it reads while it is; empty for a group and for a kind with no value. */
  auto: KindAttrs;
  /** A list's or a map's entry; empty for any other node. */
  entry: KindAttrs;
  /** Attributes shown but not edited: code, and anything the kind's schema does not describe. */
  readOnly: Array<[string, unknown]>;
}

/** Editable attributes, rendered with `PrefsForm` over the node itself as values. */
export function attributeSchema(
  node: SchemaNode, custom: CustomKinds = {}, actions?: readonly RegisteredAction[],
): AttributeSchema {
  if (!isPrefLeaf(node)) {
    const attrs = Object.entries(isPrefSection(node) ? SECTION_ATTRS : GROUP_ATTRS);
    const shared = attrs.flatMap((attr): Array<[string, KindAttr]> => (attr[0] === 'as' ? [attr, ...(getOwn(AS_ATTRS, node.as ?? '') ?? [])] : [attr]));
    return { shared: Object.fromEntries(shared), own: {}, auto: {}, entry: {}, readOnly: [] };
  }
  const typed = node.type !== undefined;
  const def = defaultAttr(node);
  const item = entryOf(node);
  const shared: KindAttrs = sharedAttrs(node);
  const own: KindAttrs = { ...(def ? { default: def } : {}), ...(typed ? {} : kindAttrs(node.kind, custom)) };
  if (own.action && node.kind === 'action' && actions && actions.length > 0) own.action = actionChoice(own.action, actions, (node as { action?: string }).action);
  const auto = autoAttrs(node);
  const entry = item && !typed ? entryAttrs(item, custom) : {};
  const fields = node as unknown as Record<string, unknown>;
  for (const attrs of [shared, own]) for (const k of Object.keys(attrs)) if (containsCode(getOwn(fields, k))) delete attrs[k];
  const rows = autoRowsOf(node) as Record<string, unknown>;
  for (const k of Object.keys(auto)) if (containsCode(getOwn(rows, k))) delete auto[k];
  for (const k of Object.keys(entry)) if (containsCode(getOwn(item as unknown as Record<string, unknown>, k))) delete entry[k];
  // What a type holds beyond the fields its use sets is the type's to show, where it is declared.
  const undrawn = node.kind === 'separator' ? SEPARATOR_UNDRAWN : NO_ATTRS;
  // Every leaf carries a `default`, which says nothing of one that holds no value.
  const listed = (k: string): boolean => k !== 'kind' && !SLOTS.has(k) && !undrawn.has(k) && !(k === 'default' && !prefHoldsValue(node));
  const readOnly = typed ? [] : Object.entries(fields).filter(([k]) => listed(k) && !Object.hasOwn(shared, k) && !Object.hasOwn(own, k) && !(k === 'auto' && Object.keys(auto).length > 0));
  if (node.kind === 'action') readOnly.push(...registeredFacts(actions?.find((a) => a.key === (node as { action?: string }).action)));
  return { shared, own, auto, entry, readOnly };
}

const isEmpty = (value: unknown): boolean => value === undefined || value === '' || value === false || (Array.isArray(value) && value.length === 0);

/**
 * The value to store for an edited attribute: an optional one left empty is removed rather than written, unless its
 * control's default is not empty, which a removed one would read back as.
 */
export function normalizeAttr(key: string, value: unknown, attr?: KindAttr): unknown {
  if (REQUIRED.has(key) || attr?.required) return value;
  return isEmpty(value) && isEmpty(attr?.default) ? undefined : value;
}

/** A new leaf of `kind`, a built-in or one of `custom`, holding that kind's plainest default. */
export function blankLeaf(kind: string, custom: CustomKinds = {}): PrefLeaf {
  const base = { kind, name: 'New pref', description: '' };
  switch (kind) {
    case 'number': return { ...base, default: 0 } as PrefLeaf;
    case 'boolean': return { ...base, default: false } as PrefLeaf;
    case 'string': return { ...base, default: '' } as PrefLeaf;
    case 'enum': return { ...base, default: 'a', options: [{ value: 'a', label: 'A' }] } as PrefLeaf;
    case 'color': return { ...base, default: '#000000' } as PrefLeaf;
    case 'paint': return { ...base, default: { color: '#000000' } } as PrefLeaf;
    case 'quantity': return { ...base, default: { value: 0, unit: 'mm' }, units: KIND_ATTRS.quantity.units!.default } as PrefLeaf;
    case 'object': return { ...base, default: {}, children: {} } as PrefLeaf;
    case 'field': return { ...base, default: '' } as PrefLeaf;
    case 'list': return { ...base, default: [], item: { kind: 'string', name: 'Entry', description: '', default: '' } } as PrefLeaf;
    case 'map': return { ...base, default: {}, item: { kind: 'string', name: 'Value', description: '', default: '' } } as PrefLeaf;
    case 'union': return {
      ...base, default: { type: 'a' }, tag: 'type',
      variants: { a: { kind: 'object', name: 'A', description: '', default: {}, children: {} } },
    } as PrefLeaf;
    case 'action': return { ...base, default: undefined, run: STUB } as PrefLeaf;
    case 'actions': return { ...base, default: undefined, group: '' } as PrefLeaf;
    case 'label': return { kind, name: 'Label', description: '', default: undefined } as PrefLeaf;
    // A rule has no words: nothing draws a name or a description for one.
    case 'separator': return { kind, name: '', description: '', default: undefined } as PrefLeaf;
    // Named for what it shows until it is given a name of its own.
    case 'alias': return { kind, name: '', description: '', default: undefined, of: '' } as PrefLeaf;
    default: {
      const attrs = kindAttrs(kind, custom);
      const required = Object.entries(attrs).filter(([, attr]) => attr.required).map(([k, attr]) => [k, attr.default]);
      return { ...base, default: attrs.default?.default, ...Object.fromEntries(required) } as PrefLeaf;
    }
  }
}

/** The group a new branch starts as. */
export function blankGroup(): PrefGroup {
  return { name: 'New group', description: '', children: {} };
}

/** The section a new branch starts as, under a root that holds sections. */
export function blankSection(): PrefSection {
  return { name: 'New section', description: '', members: {} };
}

const PRIMITIVES = new Set(['string', 'number', 'boolean']);

/** Whether `v` can stand as the default of `made`, a converted leaf, against the options it ends up holding. */
function carriesDefault(v: unknown, made: Record<string, unknown>): boolean {
  if (!PRIMITIVES.has(typeof v) || typeof v !== typeof made.default) return false;
  const options = made.options as Array<{ value: unknown }> | undefined;
  return made.kind !== 'enum' || Array.isArray(options) && options.some((o) => o.value === v);
}

/** Whether `attr`, a kind's attribute, can hold `v`: a choice holds only what it offers. Any other attribute, and a shared one (`undefined`), holds what it is given. */
function offers(attr: PrefLeaf | undefined, v: unknown): boolean {
  return attr?.kind !== 'enum' || prefLeafLacks(attr) !== undefined || (attr as PrefEnum).options.some((o) => o.value === v);
}

/** A new leaf of what a kind picker's `choice` names: a blank one of a kind, or a type as it was declared. */
export function leafOf(choice: string, types: PrefTypes = NO_TYPES, custom: CustomKinds = {}): PrefLeaf {
  const type = findType(types, typeNamed(choice));
  return type ? { ...type } : blankLeaf(choice, custom);
}

/**
 * `leaf` as what `choice` names. Base fields carry over, as does a default of the same type onto a kind; the rest
 * is named in `dropped`. A type's own default stands, being a value of the type's shape.
 */
export function convertLeaf(leaf: PrefLeaf, choice: string, custom: CustomKinds = {}, types: PrefTypes = NO_TYPES): { leaf: PrefLeaf; dropped: string[] } {
  const typed = typeNamed(choice) !== undefined;
  const blank = leafOf(choice, types, custom) as unknown as Record<string, unknown>;
  const attrs = kindAttrs(choice, custom);
  const made = blank as unknown as PrefLeaf;
  const keep = new Set([...Object.keys(sharedAttrs(made)), ...(typed ? [] : Object.keys(attrs))]);
  const next: Record<string, unknown> = { ...blank };
  const dropped: string[] = [];
  for (const [k, v] of Object.entries(leaf)) {
    if (k === 'kind' || k === 'type' || k === 'default' || v === undefined) continue;
    if (k === 'auto') {
      if (!prefHoldsValue(made)) {
        dropped.push('auto');
        continue;
      }
      // What it reads while auto is a value of the old kind.
      const kept = withAutoRow(v as LeafAuto, 'value', undefined);
      if (kept !== undefined) next.auto = kept;
      if (autoRowsOf(leaf).value !== undefined) dropped.push('auto.value');
      continue;
    }
    if (SLOTS.has(k)) {
      // What is inside a leaf goes with it to any kind that keeps it the same way.
      if (!typed && Object.hasOwn(blank, k)) setOwn(next, k, v);
      else dropped.push(k);
      continue;
    }
    if (keep.has(k) && (typed || offers(getOwn(attrs, k), v))) setOwn(next, k, v);
    else dropped.push(k);
  }
  if (leaf.default !== undefined) {
    if (!typed && carriesDefault(leaf.default, next)) next.default = leaf.default;
    else dropped.push('default');
  }
  if (next.kind === 'enum') {
    const options = (next as unknown as PrefEnum).options;
    if (next.clearable === true) next.default = undefined;
    else if (!options.some((option) => option.value === next.default)) next.default = options[0]?.value;
  }
  return { leaf: next as unknown as PrefLeaf, dropped };
}

/** Change what the leaf at `path` is, by {@link convertLeaf}. `root` itself where no leaf is there: one of several changed together may have gone with its parent's children. */
export function changeKind<R extends SchemaRoot>(root: R, path: string, choice: string, custom: CustomKinds = {}, types: PrefTypes = NO_TYPES): { root: R; dropped: string[] } {
  const node = nodeAt(root, path);
  if (!node || !isPrefLeaf(node)) return { root, dropped: [] };
  const { leaf, dropped } = convertLeaf(node, choice, custom, types);
  return { root: replaceNode(root, path, () => leaf as SchemaNode), dropped };
}
