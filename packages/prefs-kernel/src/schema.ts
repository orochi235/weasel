// The preferences schema's typed leaves. `groups.ts` holds the branch nodes
// that arrange them: tools declare their options as a `PrefGroup`, and apps
// compose those into one registry, which `PrefsForm` renders and `openPrefs`
// stores.

import type { PrefAction, PrefActions } from './action';
import type { PrefAlias } from './alias';
import type { PrefCondition } from './condition';
import type { PrefSection } from './groups';
import type { PrefIcon, PrefRamp } from './host';
import type { PrefHostKinds } from './index';
import type { PrefLabel, PrefSeparator } from './label';
import type { PrefList } from './list';
import type { PrefScope } from './scope';
import type { PrefMap } from './map';
import type { PrefScopeSpec } from './scopeSpec';
import type { PrefUnion } from './union';
import type { PrefNumber } from './number';

export type { PrefNumber, PrefNumberBase, PrefNumberControl, PrefNumberScale } from './number';

/** The plain kinds, which this package defines. */
export type PrefCoreKind =
  | 'number' | 'boolean' | 'string' | 'enum' | 'object' | 'list' | 'map' | 'union' | 'field' | 'action' | 'actions' | 'alias' | 'label' | 'separator';

/** Leaves that share one row in a compact property UI, declared on the first
 *  of them. Purely presentational. */
export interface PrefPair {
  /** The other leaves on the row, by the full path their values are read and
   *  written at (`'pose.y'`, `'camera.type'`), in order. Each must follow the
   *  one before it among its siblings. */
  with: string | readonly string[];
  /** What the row reads. Default: the declaring leaf's `name`. */
  label?: string;
}

/** The fields every leaf pref shares, keyed by its `kind` and typed by its stored value. */
export interface PrefBase<K extends string, Value> {
  kind: K;
  /** Human-readable label. */
  name: string;
  /** Longer help text — shown in tooltips / a settings pane. */
  description: string;
  /** Fallback when nothing is persisted. */
  default: Value;
  /** Words the leaf is also found by and gathered under: a settings search
   *  matches them as it matches `name`, and `prefLeavesTagged` gathers every
   *  leaf carrying one. A leaf also carries the tags of every group above it
   *  (`prefLeafTags`). Unrelated to a union leaf's `tag`, which names the
   *  field its value's variant is read from. */
  tags?: readonly string[];
  /** The consumer's own data on this leaf, carried and never read by the kit: no search matches it and nothing
   *  draws it. Plain data, so a schema that exports keeps it. Unlike `tags`, it is the leaf's own and does not
   *  come down from the groups above. */
  meta?: Readonly<Record<string, unknown>>;
  /** The letter that picks this in a menu, and with the menu bar's chord opens a top-level menu. One character; supported, never required. */
  access?: string;
  /** Hide from a host app's settings UI by default. */
  hidden?: boolean;
  /** Drawn only while this holds. Presentational: the value stays stored
   *  and readable while the leaf is not drawn. */
  showIf?: PrefCondition;
  /** Drawn, and disabled while this does not hold. */
  enableIf?: PrefCondition;
  /** Why the leaf is disabled, in words, read in its tooltip while it is: what has to change to enable it. */
  disabledReason?: string;
  /** Nothing held where this leaf's value is read means `default`, because
   *  whoever reads the value takes it that way (`pose.rotation ?? 0`). A
   *  surface over sparse settings reads every leaf so already. One over a
   *  scene node, where a missing key otherwise means the node has no such
   *  property, shows the default only for a leaf that says this, and still
   *  writes nothing until an edit. */
  absentIsDefault?: boolean;
  /** Render full-width with no label row in schema-driven settings UIs
   *  (`@weasel-js/ui`'s `PrefsForm` honors this for leaves whose control brings
   *  its own chrome). */
  block?: boolean;
  /** Draw the control in the heading of the group or section holding the
   *  leaf, in place of a row of its own. Only a built-in `boolean` or `enum`
   *  that cannot go auto fits there (`prefFitsHeading`); any other leaf stays a row. Honored by
   *  `@weasel-js/ui`'s `PrefsForm` and labkit's `ControlPanel`. A group whose
   *  `enableIf` reads this leaf is switched by it: see `PrefGroup.enableIf`. */
  heading?: boolean;
  /** Glyph naming this leaf, as `PrefHostTypes` types one. This package draws nothing. Read where a leaf's `name` has nowhere to go — a
   *  `pair`ed row is labeled by the pair, so its fields have only the glyph
   *  to tell them apart. */
  icon?: PrefIcon;
  /** Puts this leaf and the ones it names on one row. */
  pair?: PrefPair;
  /** Shorter forms of `name`, longest first. A surface short of room for
   *  `name` — a strip of controls on one line, a segment in a `pair`ed row —
   *  shows the longest of them that fits. `name` stays the accessible name, so
   *  these abbreviate without costing anything. */
  short?: readonly string[];
  /** Opts the leaf into being auto: unpinned, reading what its owner computes (`prefAutoValue`), never its
   *  `default`. Unset, the leaf can never be auto. A store and every surface honor it alike. */
  auto?: PrefAuto<Value>;
  /** The names of the store's layers that may hold this leaf: the rest are never read or written for it. A write that
   *  names no layer goes to the first listed here that can be written, and is refused where none can. Unset, any layer may
   *  hold it, and such a write goes to the one the store's `writes` names. */
  layers?: readonly string[];
  /** The name of the type this leaf was made from, set by `namedPrefType`. A
   *  schema editor shows such a leaf as one closed thing and prints the name
   *  in place of its literal. */
  type?: string;
  /** The selectors this pref's value is kept separately for, one entry each,
   *  outermost first ({@link PrefScopeSpec}). Each names an `enum` pref by its full
   *  path, which must be plain: not `clearable`, with no `encoding`, and not
   *  scoped itself; or a selector the schema's root `admits`. The
   *  stored value is a {@link PrefScope} whose shared value holds the next
   *  entry in; an option's own value stops there and is not split further.
   *  An open entry (no `overrides`) starts as one value every option shares,
   *  and an option keeps a value of its own once one is written for it. A
   *  read never splits or joins a value: only this declaration and writes do. */
  scopes?: readonly PrefScopeSpec[];
  /** What the leaf holds while nothing is stored for it, where that is a
   *  split value: a default that differs by option. Split only by selectors
   *  `scopes` names; without it, the default is an empty scope per entry,
   *  nested. `default` stays what a value it leaves out reads as, and
   *  what the leaf's value type is read from. */
  defaultScope?: PrefScope;
}

/** Common fields for leaves that own no stored value. */
export interface PrefValuelessBase<K extends string> extends PrefBase<K, undefined> {
  auto?: never;
  scopes?: never;
  defaultScope?: never;
  absentIsDefault?: never;
}

/** How a leaf that opts into auto is auto; `{}` opts in and says neither. */
export interface PrefAuto<Value = unknown> {
  /** Starts auto, unpinned, where it would start pinned at `default`; a reset puts it back so. */
  on?: boolean;
  /** What it reads while auto, where its owner computes nothing; on a leaf with `scopes`, a split value as
   *  `defaultScope` is one. Unset, `undefined`: never its `default`. */
  value?: Value | PrefScope;
}

/** The fields every leaf holding a value shares, besides {@link PrefBase}'s. */
export interface PrefValueBase<K extends string, Value> extends PrefBase<K, Value> {
  /** Drawn showing its value but not editable. */
  readout?: boolean;
}

/** How a schema-driven UI should present a boolean pref. */
export type PrefBooleanControl = 'checkbox' | 'switch' | 'toggle';
/** How a schema-driven UI should present a string pref. */
export type PrefStringControl = 'input' | 'textarea';
/** How a schema-driven UI should present an enum pref. */
export type PrefEnumControl = 'select' | 'radio' | 'toggle' | 'menu';

/**
 * Stored-value bridge for a boolean leaf whose field is not a boolean — the
 * flag counterpart of {@link PrefEnumEncoding}. `TextStyle.fontStyle` is
 * the case: it stores `'italic'`, and the control is an Italic toggle.
 */
export interface PrefBooleanEncoding {
  /** Whether `stored` reads as on. */
  read: (stored: unknown, siblings: Record<string, unknown> | undefined) => boolean;
  /** What to store for `on`. `undefined` removes the field. */
  write: (on: boolean, siblings: Record<string, unknown> | undefined) => unknown;
}

/** An on/off pref. */
export interface PrefBoolean extends PrefValueBase<'boolean', boolean> {
  control?: PrefBooleanControl;
  encoding?: PrefBooleanEncoding;
}
/** A free-text pref. */
export interface PrefString extends PrefValueBase<'string', string> {
  control?: PrefStringControl;
  /** What an empty field shows in its place: the value something else falls back to, as a file name does. */
  placeholder?: string;
  /** The most characters the field takes, counted as an `<input>`'s `maxLength` counts them. A longer stored
   *  value reads cut to this length, or one shorter where that would split a surrogate pair. */
  maxLength?: number;
}
/**
 * Stored-value bridge for an enum leaf whose value is not the option string —
 * the counterpart of {@link PrefNumberUnit}, which does the same for a
 * number stored in a canonical unit.
 *
 * A dash array is the case that needs it: `Stroke.dash` stores lengths, and
 * the thing a person chooses is a style. The presets scale by the stroke's
 * width, so both directions are given the object's other fields.
 */
export interface PrefEnumEncoding<T extends string = string> {
  /**
   * The option `stored` reads as, or `undefined` for none — which a UI shows
   * the way it shows a mixed selection, by selecting nothing.
   *
   * `siblings` is the object the leaf is a field of, or `undefined` when the
   * node does not hold that object (and for a top-level leaf, which has none).
   */
  read: (stored: unknown, siblings: Record<string, unknown> | undefined) => T | undefined;
  /** What to store for `option`. `undefined` removes the field. */
  write: (option: T, siblings: Record<string, unknown> | undefined) => unknown;
}

/** One choice of an enum leaf: see {@link PrefEnumBase.options}. */
export interface PrefEnumOption<T extends string = string> {
  value: T;
  label: string;
  short?: readonly string[];
  icon?: PrefIcon;
  /** The color ramp the option stands for, drawn as a swatch where an icon would be. An `icon` that resolves is drawn instead. */
  ramp?: PrefRamp;
  /** Help for the option, read in its tooltip. */
  description?: string;
  disabled?: boolean;
  /** Why it is disabled, read in its tooltip. */
  disabledReason?: string;
  /** The option or {@link PrefEnumBase.groups | group} whose value a pref split by this enum reads under this option,
   *  while it holds none of the option's own. Unset, it reads the shared value next. */
  parent?: string;
}

/** A parent for an enum's options that is no option itself: see {@link PrefEnumBase.groups}. */
export interface PrefEnumGroup {
  value: string;
  label: string;
  /** The option or group this one reads next, as an option's `parent` is. */
  parent?: string;
}

/** What every enum leaf carries; {@link PrefEnum} adds `clearable`. */
export interface PrefEnumBase<T extends string = string>
  extends PrefValueBase<'enum', T | undefined> {
  /** `short` holds shorter forms of `label`, longest first, for a segmented
   *  control too narrow for the full one — down to a capital or two. `icon`
   *  names a glyph, drawn in place of any text form where it resolves, as a
   *  leaf's `icon` does. This package draws nothing. The full `label` stays the accessible name, so neither the abbreviation nor the glyph becomes the only thing naming
   *  the option.
   *
   *  `disabled` marks an option a control reports but cannot author — the
   *  value a stored form reads as when it matches nothing offered. Dropping it
   *  from the list instead would leave the control selecting nothing and
   *  claiming the field is unset. `disabledReason` says why, in the option's
   *  tooltip, and `description` is that tooltip while it is choosable. */
  options: readonly PrefEnumOption<T>[];
  /** What options may name as their `parent` besides each other. A pref split by this enum can hold a value for a group,
   *  but the enum itself is never set to one, and no control offers it. */
  groups?: readonly PrefEnumGroup[];
  control?: PrefEnumControl;
  encoding?: PrefEnumEncoding<T>;
}

/**
 * A pref with a fixed set of labeled choices.
 *
 * `clearable` says the field may hold none of the options, and that absence
 * is a state of its own rather than a missing value — a script that is
 * neither super nor sub. A toggle control then lets the chosen segment be
 * clicked off, which removes the field. Such a leaf's `default` is
 * `undefined`: a missing value is the only stored form of cleared, so a
 * default would bring an option back the moment the field was cleared.
 */
export type PrefEnum<T extends string = string> = PrefEnumBase<T> & (
  | { clearable?: false }
  | { clearable: true; default: undefined }
);

/**
 * Open leaf: any node with a `kind` outside the built-ins. Schema-driven
 * UIs dispatch it to an app-supplied renderer. Deliberately NOT
 * index-signatured so concrete app interfaces stay assignable.
 */
export type PrefCustom = PrefValueBase<string, unknown>;

/**
 * A leaf whose value is one object, with its own fields hanging off it as
 * `children`; every edit commits the parent object whole. Sibling leaves
 * addressing into the value (`data.stroke.width`, `data.stroke.cap`) would
 * each write one field of a value they can only half see, and writing into
 * something that is not an object yet corrupts it.
 *
 * `children` paths are relative to the object. They are ordinary leaves, so a
 * field that is itself a union (a stroke's `paint`) declares the kind that
 * edits that union. A child may also be a {@link PrefSection}, which
 * organizes the fields under a heading without contributing to the path.
 */
export interface PrefObject extends PrefValueBase<'object', unknown> {
  children: Record<string, PrefLeaf | PrefSection>;
  /**
   * Lift a non-object value into the object form, for a consumer field that
   * may also be held as a scalar. Called before a child edit is applied;
   * without it a scalar-valued leaf shows its children empty, and an edit
   * starts from the leaf's `default`.
   */
  fromScalar?: (value: unknown) => Record<string, unknown>;
}

/**
 * A reference to another field of the same schema, held as the full path its
 * value is read and written at (`'camera.type'`) — the currency fields refer
 * to each other in. A surface offers the fields it draws as the choices.
 */
export interface PrefField extends PrefValueBase<'field', string> {
  /** Only fields of these kinds may be named. Default: any leaf. */
  kinds?: readonly string[];
}

/** One leaf of a plain kind. `PrefLeaf` widens this to include
 *  the kinds a layer above adds. */
export type PrefCoreLeaf =
  | PrefNumber
  | PrefBoolean
  | PrefString
  | PrefEnum
  | PrefObject
  | PrefList
  | PrefMap
  | PrefUnion
  | PrefField
  | PrefAction
  | PrefActions
  | PrefAlias
  | PrefLabel
  | PrefSeparator;

// Compile-time tie: every plain leaf kind must appear in PrefCoreKind
// and vice versa (PrefBase's K is open for PrefCustom's sake, so
// the union no longer enforces it).
type _CoreKindsExact = [PrefCoreLeaf['kind']] extends [PrefCoreKind]
  ? [PrefCoreKind] extends [PrefCoreLeaf['kind']] ? true : never
  : never;
const _coreKindsExact: _CoreKindsExact = true;
void _coreKindsExact;

/**
 * The plain kinds, as a table. A kind added to {@link PrefCoreKind} is a
 * compile error here, and from here it is one in every renderer's `never`
 * guard.
 */
export const PREF_CORE_KINDS: Record<PrefCoreKind, true> = {
  number: true,
  boolean: true,
  string: true,
  enum: true,
  object: true,
  list: true,
  map: true,
  union: true,
  field: true,
  action: true,
  actions: true,
  alias: true,
  label: true,
  separator: true,
};

/** Which row each pairing among `leaves` puts a path on: a `key` the row's
 *  members share (the first declaring leaf's path) and the `label` it reads. A
 *  leaf a row already holds that declares a pair of its own adds its partners
 *  to that row, so a chain of pairs is one row. Of two leaves naming one path
 *  the later takes it, being the nearer. A path no `pair` names is absent. `leaves` are given by the path each surface reads and writes them
 *  at, so references resolve in its terms. */
export function prefPairRows(
  leaves: Iterable<readonly [path: string, leaf: PrefLeaf]>,
): Map<string, { key: string; label: string }> {
  const rows = new Map<string, { key: string; label: string }>();
  for (const [path, leaf] of leaves) {
    if (!leaf.pair) continue;
    const row = rows.get(path) ?? { key: path, label: leaf.pair.label ?? leaf.name };
    rows.set(path, row);
    const partners = typeof leaf.pair.with === 'string' ? [leaf.pair.with] : leaf.pair.with;
    for (const partner of partners) rows.set(partner, row);
  }
  return rows;
}

/**
 * Narrows a leaf to the plain kinds, so a switch discriminates
 * on {@link PrefCoreKind} instead of the open `string` that
 * {@link PrefCustom} widens `kind` to.
 */
export function isPrefCoreLeaf(leaf: PrefLeaf): leaf is PrefCoreLeaf {
  return Object.hasOwn(PREF_CORE_KINDS, leaf.kind);
}

/** A leaf of a plain kind, of one a layer above declares in `PrefHostKinds`, or of any other. */
export type PrefLeaf = PrefCoreLeaf | PrefHostKinds[keyof PrefHostKinds] | PrefCustom;
