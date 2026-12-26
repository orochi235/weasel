import type { IconSpec } from '@weasel-js/icons';
import type {
  PrefActionContext,
  PrefAuto,
  PrefBarLead,
  PrefBarOverflow,
  PrefCondition,
  PrefGroup,
  PrefGroupAs,
  PrefLeaf,
  PrefNumberScale,
  PrefNumberUnit,
  PrefObject,
  PrefPair,
  PrefScopeSpec,
  PrefSection,
} from '@weasel-js/prefs';
import type { Display, InfinityText } from '@weasel-js/quantity';
import type { Motif } from '@weasel-js/ui/components/MotifFrame';
import type { LeafRenderer } from '@weasel-js/ui/components/PrefsSource';
import type { ReactNode } from 'react';
import type { ConfigAsker } from './asker';

export type { LeafRenderer };

/** One labeled choice in an `enum` leaf. */
export interface ConfigOption<V extends string = string> {
  value: V;
  label: string;
  /** A qualified icon ref (`icon('ui:gradeSuccess')`) in the registry in scope. A segmented row draws it in
   *  place of `label`, which stays the accessible name and becomes the tooltip;
   *  a select draws it beside `label`. */
  icon?: IconSpec;
  /** Shorter forms of `label`, longest first, for a segmented row too narrow for it. */
  short?: readonly string[];
  /** Shown but cannot be chosen: a value the control reports and cannot author. */
  disabled?: boolean;
  /** Why it cannot be chosen, while `disabled`. */
  disabledReason?: string;
  /** What choosing it does: a segment's tooltip, a row's description. */
  description?: string;
}

/** Everything a leaf can carry beyond its kind and default. A flat union of
 *  every `Pref*` leaf's extras, plus labkit's own `debounceMs`. */
export interface Annotations {
  name?: string;
  description?: string;
  hidden?: boolean;
  /** Draw the row only while this holds. Set by `.showIf` given a condition. */
  showIf?: PrefCondition;
  /** Disable the row while this does not hold. Set by `.enableIf` given a condition. */
  enableIf?: PrefCondition;
  block?: boolean;
  pair?: PrefPair;
  /** Glyph naming the leaf, drawn where its name has no room: a boolean's toggle, a `pair`ed field. */
  icon?: IconSpec;
  /** Shorter forms of `name`, longest first, for a surface short of room for it. */
  short?: readonly string[];
  /** Draw the control in the title row of the section or group holding it. */
  heading?: boolean;
  min?: number;
  max?: number;
  step?: number;
  /** A number leaf may be unset: emptying its field writes `undefined`. */
  clearable?: boolean;
  /** How a number's value shows, speaks and reads back — `compact()` reads `2.00M`. */
  display?: Display;
  /** Display-unit conversion for a number stored in a canonical unit — the
   *  value, its bounds and its step all convert at the control's edge. */
  unit?: PrefNumberUnit;
  /** The values a number's slider catches on, in the stored unit. */
  stops?: readonly number[];
  /** How a number's slider spaces values along its track. Only the track moves. */
  scale?: PrefNumberScale;
  /** Which end of a number's slider gets a stop for infinity, one step beyond the range. */
  endless?: 'min' | 'max' | 'both';
  /** The word a number's infinity shows as — `'never'`. Default `∞`. */
  infinity?: InfinityText;
  /** A color leaf's value carries alpha (`#rrggbbaa`) and its row edits it. */
  alpha?: boolean;
  control?: string;
  options?: readonly ConfigOption[];
  placeholder?: string;
  maxLength?: number;
  /** Milliseconds to debounce a string leaf's live writes. Default 150. */
  debounceMs?: number;
  /** What each entry of a list leaf is. */
  item?: PrefLeaf;
  minItems?: number;
  maxItems?: number;
  /** An object leaf's fields. */
  children?: PrefObject['children'];
  /** The field of a union leaf's value that names its variant. */
  tag?: string;
  variants?: Record<string, PrefObject>;
  /** What an object or union value reads as where it is one entry of a list or a map's summary. */
  summary?: (value: never) => string;
  /** What an action leaf's button calls. */
  run?: ConfigActionRun;
  /** The path of the leaf an alias shows. */
  of?: string;
  /** The selectors the leaf's value is kept separately for, outermost first. Set by `.per`. */
  scopes?: readonly PrefScopeSpec[];
  /** The consumer's own data on the leaf, which the kit carries and never reads. Set by `.meta`. */
  meta?: Readonly<Record<string, unknown>>;
}

/** What an `f.action`'s run is told where labkit draws it: its path, and the config of the
 *  panel drawing it, with that panel's writer. A prefs surface drawing it, once exported by
 *  `prefsFromConfig`, tells it the same, read and written through that surface. */
export interface ConfigActionContext extends Pick<PrefActionContext, 'path'> {
  config: Record<string, unknown>;
  setConfig: (path: string, value: unknown) => void;
  /** The value at a path as the panel drawing the action shows it: an auto setting's value in effect, a default
   *  where nothing is held, a value of the schema it is drawn over. A labkit panel always tells it; a caller of a
   *  run that leaves it out has it read `config`. */
  read?: (path: string) => unknown;
}

/** What an `f.action` calls. */
export type ConfigActionRun = (ctx: ConfigActionContext) => void | Promise<void>;

/** What a rule contributes. `kind` is honored only while it is still unset,
 *  which is what makes `f.value` claimable and a kinded factory final. */
export type LeafPatch = Annotations & { kind?: string };

/** What a rule is given for the leaf it is deciding about. */
export interface ConfigRuleContext {
  /** The leaf's own key — its last path segment, and what a label is titled
   *  from. */
  key: string;
  /** Dotted path within the schema, which is the path the value is written
   *  at. Equal to `key` for a leaf sitting at the root. */
  path: string;
  /** The leaf's default value. A rule may read it but never change it. */
  default: unknown;
  /** What earlier rules and the author's own annotations have settled. */
  leaf: Readonly<LeafPatch>;
}

/**
 * Decides part of how a leaf is presented. Returns a patch, or null to
 * abstain. Merging is gap-filling: a property already settled is never
 * overwritten, so the author's annotations beat every rule and a consumer's
 * rules beat labkit's built-ins.
 */
export type ConfigRule = (ctx: ConfigRuleContext) => LeafPatch | null;

/** A presentational bucket of nodes, rendered under one heading. Buckets
 *  siblings: a section never nests a value, which is what separates it from
 *  `f.group`. */
export interface SectionSpec {
  /** Dotted path of the group whose children this buckets. `''` is the root,
   *  which is where every section of a flat schema sits. */
  at: string;
  label: string;
  /** Full dotted paths, so a section under a group names its children the way
   *  everything else does. */
  paths: readonly string[];
  /** Whether the section opens folded. Set, the panel folds this section
   *  whether or not it was given a panel-wide `collapse`; a fold the reader
   *  has since toggled outranks it. */
  collapsed?: boolean;
  /** Where the section's rows put their labels, over the panel's `layout`, `'inline'` by default. */
  layout?: 'block' | 'inline';
  /** How the section packs its rows, over the panel's `pack`, `'pairs'` by default. */
  pack?: 'auto' | 'pairs' | 'one-up';
  /** A class on the section's frame, for a look the section alone takes. */
  className?: string;
  /** The `MotifFrame` motif the section is drawn in, as `stereo()`. Unset, the panel's `motif`, else the default card. */
  motif?: Motif;
}

/** A schema resolved against a set of rules: the vocabulary weasel-ui renders,
 *  plus what labkit keeps on the side because a `PrefLeaf` cannot hold it. */
export interface ResolvedConfig {
  /** The schema as a `PrefGroup` tree: an `f.group` is a nested group, so a
   *  leaf's dotted path within it is the path its value is written at. */
  group: PrefGroup;
  sections: readonly SectionSpec[];
  /** The `.showIf` predicates written as functions, keyed by path. One
   *  written as a condition is on its node in `group`. */
  showIf: ReadonlyMap<string, ConfigPredicate>;
  /** The `.enableIf` predicates written as functions, as `showIf`. */
  enableIf?: ReadonlyMap<string, ConfigPredicate>;
  /** Node-level `.render` overrides, keyed by path. */
  renderers: Readonly<Record<string, LeafRenderer>>;
  /** Node-level `.dialog` rows, keyed by path. */
  dialogs: Readonly<Record<string, DialogSpec>>;
  /** Each `f.custom` leaf's `validate`, keyed by path. */
  validators?: ReadonlyMap<string, NonNullable<NodeOptions['validate']>>;
  /** The motif each group set with `.motif()` is drawn in, keyed by the group's path. */
  motifs?: ReadonlyMap<string, Motif>;
  /** The schema this one was resolved over, which its aliases point into and its conditions may read. */
  over?: PrefGroup | PrefSection;
  /** Who the functions beside and in this schema are asked for. Absent outside a trial. */
  asker?: ConfigAsker;
}

/** Options for a row drawn as a button that opens a dialog. */
export interface InDialogOptions {
  /** What the row's button shows of the value. Defaults to a list joined with
   *  commas, or the value itself. */
  summary?: (value: unknown) => ReactNode;
  /** The dialog's heading. Defaults to the row's label. */
  title?: ReactNode;
  /** Turns the body's draft into the value Done writes, so the draft may pass
   *  through states the saved value never should (a blank entry, a half-typed
   *  duplicate) and be cleaned once. Runs once at Done, only on a draft that was
   *  edited; Cancel never runs it. */
  commit?: (draft: unknown) => unknown;
}

/** A `.dialog` row: `body` is the dialog's content, handed the context a row
 *  renderer gets. */
export interface DialogSpec extends InDialogOptions {
  body: LeafRenderer;
}

/** How a node names the section it belongs to: the heading, and how that
 *  section opens. Every node in one section repeats the heading; only one of
 *  them has to say `collapsed`. */
export interface SectionOption {
  label: string;
  collapsed?: boolean;
  /** Where the section's rows put their labels, over the panel's `layout`, `'inline'` by default. */
  layout?: 'block' | 'inline';
  /** How the section packs its rows, over the panel's `pack`, `'pairs'` by default. */
  pack?: 'auto' | 'pairs' | 'one-up';
  /** A class on the section's frame, for a look the section alone takes. */
  className?: string;
  /** The `MotifFrame` motif the section is drawn in, as `stereo()`. Unset, the panel's `motif`, else the default card. */
  motif?: Motif;
}

/** Per-node extras that do not belong on a `PrefLeaf`. */
export interface NodeOptions extends BranchOptions {
  render?: LeafRenderer;
  /** Draw the row as a button that opens a dialog. Set by `.dialog`; the
   *  config entry records it, and `ControlPanel` draws it. */
  dialog?: DialogSpec;
  /** Errors for this leaf under `config`, the instrument's whole config. */
  validate?: (leaf: PrefLeaf, config: Record<string, unknown>, asker?: ConfigAsker) => string[];
  /** The leaf may be auto, and its row's label toggles it: `.auto()` sets
   *  it, and `.initial(AUTO)` sets it with `on`. It becomes the resolved
   *  leaf's `auto`; a leaf without it is always pinned. */
  auto?: PrefAuto;
  /** Computes this leaf's value while it is auto. Attaching one is what gives
   *  the row a real value to pin back to and keeps the instrument off
   *  `?? compute()`. */
  autoResolve?: (config: AutoResolverConfig, asker?: ConfigAsker) => unknown;
  /** The auto row reads out its value beside the word, where one is known. Set by `.quote()`. */
  autoQuote?: boolean;
}

/**
 * The config an auto resolver reads (`.auto(fn)`, `NodeOptions.autoResolve`). It is built with no prototype, so a
 * setting named like an `Object` member (`constructor`, `toString`) reads as absent rather than as the inherited
 * function; those names are declared `unknown` here, so calling one (`c.hasOwnProperty('x')`) is a compile error.
 * Ask `Object.hasOwn(c, 'x')` or `'x' in c`. A resolver taking a `Record<string, unknown>` is still accepted.
 */
export type AutoResolverConfig = Record<string, unknown> & {
  readonly [K in keyof typeof Object.prototype]?: unknown;
};

/** A `.showIf` or `.enableIf` written as code, for what a condition cannot say. One whose answer depends on more
 *  than the config says when it moves through `Instrument.answers`. */
export type ConfigPredicate = (config: Record<string, unknown>, asker?: ConfigAsker) => boolean;

/** What a branch can say about itself, beyond its children. */
export interface BranchOptions {
  section?: SectionOption;
  /** Show this node only while the predicate holds. On a group it hides the
   *  whole subtree; the values stay in config either way. */
  showIf?: ConfigPredicate;
  /** Disable this node while the predicate does not hold; on a group, the whole subtree. */
  enableIf?: ConfigPredicate;
  /** Put a reset on this group's heading that puts every value beneath it back as its schema says: the
   *  resolved `PrefGroup`'s `resettable`. Groups only. */
  resettable?: boolean;
  /** The `MotifFrame` motif this group's card is drawn in. Groups only. */
  motif?: Motif;
}

/** A group's own annotations: what it is called, optionally why, and how it is drawn. */
export interface BranchAnnotations {
  name?: string;
  description?: string;
  as?: PrefGroupAs;
  overflow?: PrefBarOverflow;
  /** Drawn `as: 'bar'`: whether its line starts with its `icon` or its label. */
  lead?: PrefBarLead;
  /** Glyph naming the group. */
  icon?: IconSpec;
  showIf?: PrefCondition;
  enableIf?: PrefCondition;
}

/** The builder's leaf: a kind (or null, to be decided by rules), a default,
 *  an annotation bag, and the extras above. */
export interface ConfigNode<T = unknown> {
  readonly kind: string | null;
  readonly default: T;
  readonly annotations: Readonly<Annotations>;
  readonly options: Readonly<NodeOptions>;
}

/** The builder's branch: named children, nested as deeply as the schema
 *  wants. A branch nests the value too — `grid: f.group({ size })` puts the
 *  value at `grid.size`, where `.section('Grid')` would have left it at
 *  `size`. */
export interface ConfigBranch<S extends ConfigShape = ConfigShape> {
  readonly children: S;
  readonly annotations: Readonly<BranchAnnotations>;
  readonly options: Readonly<BranchOptions>;
}

/** Either half of a schema tree. */
export type ConfigEntry = ConfigNode | ConfigBranch;

/** The children of a schema or a group. */
export type ConfigShape = { readonly [key: string]: ConfigEntry };

/** The value type a node produces. */
export type NodeValue<N> = N extends ConfigNode<infer T> ? T : never;

/**
 * How a leaf reads while auto, as {@link InferConfig} types it: `'pinned'` for one that never is, `'resolved'` for one
 * a resolver computes (`.auto(fn)`), `'unresolved'` for one that reads `undefined` while auto (`.auto()`, or
 * `.initial(AUTO)` or `.quote()` with no resolver). Each call that changes it adds a marker; the latest one says.
 */
export type AutoReads = 'pinned' | 'resolved' | 'unresolved';

/** The type-only marker a leaf's auto calls leave: its {@link AutoReads}, the last of them where several were left. */
export interface AutoReadsMark<R extends AutoReads> {
  readonly autoReads: () => R;
}

/** How the node `N` reads while auto: its latest marker's, `'pinned'` where it has none. A function type intersected
 *  with another is inferred from the last, so the latest call wins. */
export type AutoReadsOf<N> = N extends AutoReadsMark<infer R> ? R : 'pinned';

/** The value type a schema entry produces — a leaf's own, or a branch's
 *  nested record. A leaf that reads `undefined` while auto produces that too. */
export type EntryValue<E> =
  E extends ConfigBranch<infer S>
    ? InferConfig<S>
    : E extends ConfigNode<infer T>
      ? AutoReadsOf<E> extends 'unresolved'
        ? T | undefined
        : T
      : never;

/** The config type a builder shape produces. A node holding no value (an action, an alias, a label, a separator)
 *  has no key in it, as it has none in the shape's defaults. */
export type InferConfig<S> = {
  [K in keyof S as S[K] extends { readonly valueless: true } ? never : K]: EntryValue<S[K]>;
};

/** Whether a config value has children a path can descend into. Arrays,
 *  functions, and the built-ins a write replaces whole (`Date`, `Map`, `Set`,
 *  `RegExp`) are values, not branches. A union answers for each member. */
export type Branching<V> = V extends readonly unknown[]
  ? false
  : V extends (...args: never[]) => unknown
    ? false
    : V extends Date | ReadonlyMap<unknown, unknown> | ReadonlySet<unknown> | RegExp
      ? false
      : V extends object
        ? true
        : false;

/**
 * Every dotted path a config offers, a group's own path included, an
 * optional group's children and a numeric key's too. A config whose shape is
 * not known — `unknown`, or a bare record — gives `string`, which is what
 * keeps a generic instrument writable.
 */
export type ConfigPath<T> = unknown extends T
  ? string
  : T extends object
    ? {
        [K in keyof T]-?: K extends string | number
          ? true extends Branching<T[K]>
            ? `${K}` | `${K}.${ConfigPath<T[K]>}`
            : `${K}`
          : never;
      }[keyof T]
    : never;

/** The key of `T` a dotted path's segment `S` names, a numeric key and an index signature included:
 *  a segment names a key when it is one of the strings the key spells (`'0'` is a `${number}`), and
 *  a segment not yet narrowed to one (`string`) names every key it could be. */
export type ConfigKeyNamed<T, S extends string> = {
  [K in keyof T]-?: K extends string | number
    ? S extends `${K}`
      ? K
      : `${K}` extends S
        ? K
        : never
    : never;
}[keyof T];

/** {@link ValueAtPath} in each member of the union `T`, `never` where a member has no such path. */
export type ValueAtPathIn<T, P extends string> = T extends unknown
  ? P extends `${infer Head}.${infer Rest}`
    ? [ConfigKeyNamed<T, Head>] extends [never]
      ? never
      : unknown extends T[ConfigKeyNamed<T, Head>]
        ? unknown
        : ValueAtPathIn<NonNullable<T[ConfigKeyNamed<T, Head>]>, Rest>
    : [ConfigKeyNamed<T, P>] extends [never]
      ? never
      : T[ConfigKeyNamed<T, P>]
  : never;

/** The type at a dotted path, through an optional record and into each
 *  variant of a union that has it, or `unknown` where the path is not one the
 *  config's type spells out. */
export type ValueAtPath<T, P extends string> = unknown extends T
  ? unknown
  : [ValueAtPathIn<NonNullable<T>, P>] extends [never]
    ? unknown
    : ValueAtPathIn<NonNullable<T>, P>;

/** An instrument's config, declared once. */
export interface ConfigSchema<TC> {
  readonly nodes: ConfigShape;
  /** The starting config, which a new trial opens on. */
  defaults(): TC;
  /** Another schema this one is drawn over: an `f.alias` may show a leaf of it, and a condition may
   *  read a setting of it. Its values are not the config's; a lab keeps them (`<Lab over>`). */
  readonly over?: PrefGroup | PrefSection;
  /** The selectors that are no setting of this schema which its settings' `.per` may name: set by `.admits`. */
  readonly admitted?: readonly string[];
}

/** What `f.schema` returns: a {@link ConfigSchema} that can still say what it admits. */
export interface ConfigSchemaBuilder<TC> extends ConfigSchema<TC> {
  /** Admit selectors that are no setting of the schema, whose option the app names as it reads and writes: a
   *  document, a layout from a server. A `.per` naming a path that is neither is a schema problem. */
  admits(...selectors: string[]): ConfigSchemaBuilder<TC>;
}

/** The config type behind a schema: `ConfigOf<typeof sceneConfig>`. */
export type ConfigOf<S> = S extends ConfigSchema<infer TC> ? TC : never;
