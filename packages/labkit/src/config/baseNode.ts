import type { IconSpec } from '@weasel-js/icons';
import type { PrefCondition, PrefLeaf, PrefPair, PrefScopeSpec } from '@weasel-js/prefs';
import type { ConfigAsker } from './asker';
import { type Auto, isAuto } from './auto';
import type {
  Annotations,
  AutoReadsMark,
  AutoReadsOf,
  AutoResolverConfig,
  ConfigNode,
  ConfigPredicate,
  InDialogOptions,
  LeafRenderer,
  NodeOptions,
  SectionOption,
} from './types';

/** `annotations` and `options` with `when` under `field` in the one that holds
 *  its form, and nothing under it in the other. */
export function conditioned<A extends object, O extends object>(
  annotations: A,
  options: O,
  field: 'showIf' | 'enableIf',
  when: PrefCondition | ConfigPredicate,
): [A, O] {
  const { [field]: _data, ...said } = annotations as A & { showIf?: unknown; enableIf?: unknown };
  const { [field]: _code, ...rest } = options as O & { showIf?: unknown; enableIf?: unknown };
  return typeof when === 'function'
    ? [said as A, { ...rest, [field]: when } as O]
    : [{ ...said, [field]: when } as A, rest as O];
}

/** What every row says, whether or not it holds a value. Every method clones, so a node can be reused as a
 *  base for several leaves without one bleeding into the next. */
export abstract class RowNode<T> implements ConfigNode<T> {
  abstract readonly kind: PrefLeaf['kind'] | null;

  // `default` is a reserved word in a parameter position, so the field is
  // declared rather than taken as a parameter property.
  readonly default: T;

  constructor(
    defaultValue: T,
    readonly annotations: Readonly<Annotations> = {},
    readonly options: Readonly<NodeOptions> = {},
  ) {
    this.default = defaultValue;
  }

  /** Clone into the same subclass. Subclasses with extra constructor
   *  arguments override this. */
  protected with(annotations: Annotations, options: NodeOptions): this {
    const Ctor = this.constructor as new (d: T, a: Annotations, o: NodeOptions) => this;
    return new Ctor(this.default, annotations, options);
  }

  protected ann(patch: Annotations): this {
    return this.with({ ...this.annotations, ...patch }, this.options);
  }

  protected opt(patch: NodeOptions): this {
    return this.with(this.annotations, { ...this.options, ...patch });
  }

  /** Human-readable label. Defaults to the key, title-cased. */
  label(name: string): this {
    return this.ann({ name });
  }

  /** Longer help text, surfaced as a tooltip on the row label. */
  describe(description: string): this {
    return this.ann({ description });
  }

  /** A glyph naming the leaf, drawn where its label has no room: a boolean's
   *  toggle in a bar, a field of a `pair`ed row. The label stays its name. */
  icon(icon: IconSpec): this {
    return this.ann({ icon });
  }

  /** Shorter forms of the label, longest first; a surface short of room shows
   *  the longest that fits, and the label stays the accessible name. */
  short(...forms: string[]): this {
    return this.ann({ short: forms });
  }

  /** Omit from the panel unless it is asked to show hidden leaves. */
  hidden(): this {
    return this.ann({ hidden: true });
  }

  /** Draw the control across the whole row, with no label beside it: for an
   *  editor too wide for the control column. Showing the leaf's name and
   *  description is then the control's job. */
  block(): this {
    return this.ann({ block: true });
  }

  /** Draw the control in the title row of the heading above it — the section,
   *  the group, or the panel's `title` — with that title as its accessible
   *  name: a section's on/off switch or kind picker. A boolean or enum only. */
  heading(): this {
    return this.ann({ heading: true });
  }

  /** Share one row with the fields `pair.with` names, by full config path
   *  (`'offset.y'`), labeled `pair.label` or else this field's label. */
  pair(pair: PrefPair): this {
    return this.ann({ pair });
  }

  /** Hang data of your own on this leaf: it rides the resolved leaf as `meta`, merged across calls, and the
   *  kit never reads it — no settings search matches it, unlike `tags`. */
  meta(patch: Readonly<Record<string, unknown>>): this {
    return this.ann({ meta: { ...this.annotations.meta, ...patch } });
  }

  /** Render under a named section heading. `collapsed` opens the section
   *  folded, and `layout` and `pack` lay out its rows — say each on any one of
   *  the section's leaves. An empty `label` is no section. */
  section(label: string, opts: Omit<SectionOption, 'label'> = {}): this {
    return this.opt({ section: { label, ...opts } });
  }

  /** Show this row only while `when` holds. Presentational — the value stays
   *  in config and the instrument still reads it. A condition
   *  (`{ path: 'mode', is: 'row' }`) is data: it rides the resolved leaf, so
   *  it exports and can be edited. A function is for what one cannot say. */
  showIf(when: PrefCondition | ConfigPredicate): this {
    return this.with(...conditioned(this.annotations, this.options, 'showIf', when));
  }

  /** Disable this row while `when` does not hold; as `showIf`, a condition or a function. */
  enableIf(when: PrefCondition | ConfigPredicate): this {
    return this.with(...conditioned(this.annotations, this.options, 'enableIf', when));
  }

  /** Draw this one row yourself, keeping the kind, default and validation. */
  render(renderer: LeafRenderer): this {
    return this.opt({ render: renderer, dialog: undefined });
  }

  /** Draw this row as a button that opens a dialog, with `body` as the
   *  dialog's content — for an editor too big for the row. */
  dialog(body: LeafRenderer, opts?: InDialogOptions): this {
    return this.opt({ dialog: { ...opts, body }, render: undefined });
  }
}

/** A row holding no value: an action, an alias, a label or a separator. It has no key in the config, so what only
 *  a value does (`.per`, `.auto`, `.initial`, `.quote`) is not offered on it. */
export abstract class ValuelessNode extends RowNode<undefined> {
  /** Marks the node as holding no value, so `InferConfig` gives it no key. Type-only. */
  declare readonly valueless: true;
}

/** `N` marked as reading what its resolver computes while auto. Type-only. */
export type AutoResolved<N> = N & AutoReadsMark<'resolved'>;
/** `N` marked as reading `undefined` while auto. Type-only. */
export type AutoUnresolved<N> = N & AutoReadsMark<'unresolved'>;
/** `N` let be auto without a word about a resolver: still resolved where it was, else reading `undefined`. */
export type AutoAllowed<N> = AutoReadsOf<N> extends 'resolved' ? N : AutoUnresolved<N>;

/** The chaining surface of a leaf that holds a value: every row's, and what only a value does. */
export abstract class BaseNode<T> extends RowNode<T> {
  /** How the leaf reads while auto, for `InferConfig`: never auto until a call says otherwise. Type-only. */
  declare readonly autoReads: () => 'pinned';

  /**
   * Keep this leaf's value separately for each option of the selector at
   * `selector`, a full path. Chain once per selector, outermost first. With
   * `overrides` (option names, or option → proposed value) the selector is
   * closed: only those options keep their own value and the rest share one.
   * Without, it is open, and the value starts as one across every option
   * until a reader splits it; then an option keeps its own once written.
   */
  per(selector: string, overrides?: PrefScopeSpec['overrides']): this {
    const per: PrefScopeSpec = overrides === undefined ? { selector } : { selector, overrides };
    return this.ann({ scopes: [...(this.annotations.scopes ?? []), per] });
  }

  /**
   * Let this leaf be auto: its row's label then toggles it. A leaf that never
   * says so is always pinned. With `resolve`, the leaf's value while it is
   * auto is what that computes, given the config with every other auto path
   * already resolved; without, it reads `undefined` and the instrument
   * substitutes its own value. The config a resolver is given is the trial's
   * own: a schema drawn over another (`f.schema(nodes, { over })`) does not
   * show it that schema's values, which an instrument reads through `ctx.over`.
   * It has no prototype ({@link AutoResolverConfig}): ask `Object.hasOwn(c, 'x')`
   * or `'x' in c`, never `c.hasOwnProperty('x')`.
   *
   * Make a lever auto wherever the instrument can work out a good value for it
   * (a count from the data, a spacing from the size, a scale that fits the
   * view), and add {@link BaseNode.initial}`(AUTO)` when that value is the
   * better start. Don't add a separate "Auto X" checkbox beside the lever.
   * Leave it pinned-only when `undefined` must never reach the instrument.
   *
   * The config type says so: without a resolver the leaf's value is `T | undefined`, with one it is `T`, whatever
   * order this, `.initial(AUTO)` and `.quote()` are called in. `.auto()` after `.auto(fn)` drops the resolver, and
   * the `undefined` with it.
   */
  auto(): AutoUnresolved<this>;
  auto(resolve: (config: AutoResolverConfig, asker?: ConfigAsker) => T): AutoResolved<this>;
  auto(
    resolve: ((config: AutoResolverConfig, asker?: ConfigAsker) => T) | undefined,
  ): AutoUnresolved<this>;
  auto(resolve?: (config: AutoResolverConfig, asker?: ConfigAsker) => T): this {
    const { autoResolve: _replaced, ...options } = this.options;
    const auto = { ...this.options.auto };
    return this.with(
      this.annotations,
      resolve === undefined ? { ...options, auto } : { ...options, auto, autoResolve: resolve },
    );
  }

  /**
   * Start this leaf auto rather than pinned at its default, which also lets it
   * be auto. Takes `AUTO` and nothing else — the constructor argument already
   * declares the value, and a second way to say it would fight with the first.
   */
  initial(value: Auto): AutoAllowed<this> {
    if (!isAuto(value)) throw new Error('[labkit] .initial() takes `AUTO` and nothing else');
    return this.opt({ auto: { ...this.options.auto, on: true } }) as AutoAllowed<this>;
  }

  /**
   * Read out the value this leaf's auto row came to beside the word, `auto · 12`, wherever one is known: its
   * resolver's, or what the instrument reported. Without, the row reads `auto` alone and quotes the value
   * only in its tooltip. Also lets the leaf be auto.
   */
  quote(): AutoAllowed<this> {
    return this.opt({ auto: { ...this.options.auto }, autoQuote: true }) as AutoAllowed<this>;
  }
}
