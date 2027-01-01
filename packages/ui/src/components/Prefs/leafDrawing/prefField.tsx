import { prefNumberDisplay } from '@weasel-js/prefs-kernel/internal';
import { numericWeight } from '@weasel-js/text';
import { isPaint, type Paint } from '@weasel-js/paint';
import { clampToBounds, endlessAllows, withInfinity } from '@weasel-js/quantity';
import { isBuiltinPref, prefLeafLacks, prefQuantityHeld, prefQuantityIn, prefQuantityShown, prefQuantityWith, prefStringHeld, prefUnitAccepts, resolvePrefUnit, type PrefBoolean, type PrefEnum, type PrefEnumOption, type PrefField, type PrefLeaf, type PrefNumber, type PrefPaint, type PrefQuantity } from '@weasel-js/prefs';
import { defaultDisplay } from '../../Properties/number/NumberControls';
import { resolveIcon } from '../../Icon/resolveIcon';
import { RampSwatch } from '../../RampSwatch';
import type { PropertyControlProps } from '../../Properties/PropertyField';
import type { PropertyOption } from '../../Properties/controls/fieldTypes';
import { type LiveControl, type ParamsSurface, withCommitPolicy } from '../form/commitPolicy';
import type { PrefFieldChoice } from '../schemaReads/schema';
import { prefNumberScale } from './prefNumberScale';
import { withSurfaceControl } from './surfaceControls';
import { isReadout } from './readout';

/** What {@link prefFieldProps} is told about one leaf's value. */
export interface PrefFieldState {
  /** The value held at the leaf. `undefined` when `mixed` or `unset`. */
  value: unknown;
  mixed?: boolean;
  unset?: boolean;
  /** The object the leaf is a field of, for an enum `encoding` and a font's
   *  weight and slant. `undefined` for a top-level leaf. */
  siblings?: Record<string, unknown>;
  /** Writes a value in the leaf's stored form. */
  setValue: (value: unknown) => void;
  /**
   * Each selected node's stored value with its own `siblings`. Given with
   * `update`, an `encoding` reads and writes every node against its own object
   * — which a selection whose objects differ needs, having no one `siblings`.
   */
  perNode?: readonly { value: unknown; siblings: Record<string, unknown> | undefined }[];
  /** Writes each node a value derived from its own: from its own `siblings` for an `encoding`, and from its
   *  own number for a `+=` / `-=` typed into a number. */
  update?: (fn: (prev: unknown, siblings?: Record<string, unknown>) => unknown) => void;
  /** A font family's weight and slant, where they are not `siblings`' own
   *  `fontWeight` / `fontStyle`. */
  fontVariant?: { weight?: unknown; style?: unknown };
  /** A font weight's family, where it is not `siblings`' own `fontFamily`. */
  fontFamily?: unknown;
  /** The fields a `field` leaf may name, by the surface's own paths. */
  fields?: readonly PrefFieldChoice[];
  /** The leaf takes no input: its `enableIf`, or that of something above it, does not hold. */
  disabled?: boolean;
}

/**
 * A schema leaf as {@link PropertyControl} props: its value, bounds, and
 * options in the form it is shown in, and a writer that stores what the
 * control reports in the form the leaf holds.
 *
 * A leaf that is not a single control — an `object`, `union`, `list`, `map`,
 * `action`, or an app-defined kind — returns `null`, and the surface draws it.
 * Spread the result and add what the caller decides: `chrome`, `name`, a class.
 *
 * Given a `surface`, the control is the one that surface draws for what the
 * leaf asked for ({@link PARAMS_CONTROLS}), and it writes when that surface
 * writes ({@link PARAMS_SETTLES}, or `settles` where given), its live text
 * waiting `textWaitMs` between keystrokes. A leaf naming no
 * control is left without one; {@link withRowControl} fills in a row's.
 */
export function prefFieldProps(
  leaf: PrefLeaf,
  state: PrefFieldState,
  surface?: ParamsSurface,
  settles?: Readonly<Record<LiveControl, boolean>>,
  textWaitMs?: number,
): PropertyControlProps | null {
  const made = clearable(leaf, state, enabledFieldProps(leaf, state));
  if (made === null) return null;
  const field = surface === undefined ? made : withCommitPolicy(withSurfaceControl(made, surface), surface, settles, textWaitMs);
  const shown = isReadout(leaf) ? { ...field, readOnly: true } : field;
  if (!state.disabled) return shown;
  return leaf.disabledReason === undefined ? { ...shown, disabled: true } : { ...shown, disabled: true, disabledReason: leaf.disabledReason };
}

/**
 * `field` going back to `undefined` where that is a value the leaf may be left at: a clearable number emptied, and a
 * leaf whose default is `undefined` put back there. Text does that by being emptied, and a checkbox by stepping past
 * off, which stays a value of its own: what reads the leaf may take nothing as on.
 */
function clearable(leaf: PrefLeaf, state: PrefFieldState, field: PropertyControlProps | null): PropertyControlProps | null {
  const { setValue } = state;
  const clear = (): void => setValue(undefined);
  if (field?.kind === 'number' && (leaf as PrefNumber).clearable === true) return { ...field, onClear: clear };
  if ((leaf as { default?: unknown }).default !== undefined) return field;
  if (field?.kind === 'boolean' && (leaf as PrefBoolean).encoding === undefined) return { ...field, onClear: clear };
  if (field?.kind === 'string') return { ...field, onChange: (next: string) => setValue(next === '' ? undefined : next) };
  return field;
}

/** A `field` leaf as a select among the fields the surface draws. */
function fieldRefProps(leaf: PrefField, state: PrefFieldState): PropertyControlProps {
  const { value, mixed = false, unset = false, setValue } = state;
  const choices = (state.fields ?? []).filter((f) => !leaf.kinds || leaf.kinds.includes(f.kind));
  const current = mixed || unset ? undefined : typeof value === 'string' && value !== '' ? value : undefined;
  const options = choices.map((f) => ({ value: f.path, label: `${f.name} (${f.path})` }));
  // A reference to a field this surface does not draw still shows what it names.
  if (current !== undefined && !choices.some((f) => f.path === current))
    options.unshift({ value: current, label: current });
  return { kind: 'enum', control: 'select', value: current, mixed, unset, options, onChange: setValue };
}

/** A number leaf as its field, in the unit it shows: the value, its bounds, step and stops convert from the
 *  stored unit, and what is set converts back. A `scale` spaces the shown values. */
function numberFieldProps(leaf: PrefNumber, state: PrefFieldState): PropertyControlProps {
  const { value, mixed = false, unset = false, setValue } = state;
  const coded = leaf.encoding ? throughEncoding(leaf.encoding, state) : undefined;
  const decoded = coded ? coded.value : value;
  const unit = leaf.unit && resolvePrefUnit(leaf.unit);
  // ±Infinity is a value only where an end of the leaf stands for it.
  const held =
    typeof decoded === 'number' && (Number.isFinite(decoded) || endlessAllows(leaf.endless, decoded)) ? decoded : undefined;
  const { bounds, toDisplay, fromDisplay } = prefNumberDisplay(leaf, unit);
  const clamp = (n: number) => clampToBounds(n, bounds);
  const stored = (n: number) => {
    const at = clamp(n);
    // The default as the schema wrote it, which converting what it shows can miss by a rounding: 105° of `7 * Math.PI / 12`.
    return typeof leaf.default === 'number' && toDisplay(leaf.default) === at ? leaf.default : fromDisplay(at);
  };
  const store = (n: number) => (coded?.write ?? setValue)(stored(n));
  const shown = leaf.display ?? unit?.display;
  // Each node moves from its own value; one holding none is left as it is.
  const { update } = state;
  const offset = update
    ? (delta: number) => update((prev, siblings) => {
      const encoding = leaf.encoding;
      const base = encoding ? encoding.read(prev, siblings) : prev;
      if (typeof base !== 'number') return prev;
      const next = stored(toDisplay(base) + delta);
      return encoding ? encoding.write(next, siblings) : next;
    })
    : undefined;
  return {
    kind: 'number',
    control: leaf.control,
    value: held === undefined ? undefined : toDisplay(held),
    mixed: coded ? coded.mixed : mixed,
    unset: coded ? unset && coded.value === undefined : unset,
    min: bounds.min,
    max: bounds.max,
    step: bounds.step,
    unit: unit?.suffix,
    accepts: unit ? prefUnitAccepts(unit) : undefined,
    display: leaf.infinity === undefined ? shown : withInfinity(shown ?? defaultDisplay({ control: leaf.control, step: bounds.step }), leaf.infinity),
    endless: bounds.endless,
    stops: bounds.stops,
    placeholder: leaf.placeholder,
    scale: prefNumberScale(leaf.scale),
    onChange: store,
    ...(offset ? { onOffset: offset } : {}),
  };
}

/** A quantity leaf as its field, in the unit it is held in. A `+=` over several nodes moves each by that much of its own unit. */
function quantityFieldProps(leaf: PrefQuantity, state: PrefFieldState): PropertyControlProps {
  const { value, mixed = false, unset = false, setValue, update } = state;
  const held = mixed || unset ? undefined : value;
  const { units, unit, ...shown } = prefQuantityShown(leaf, held);
  const inUnit = (from: unknown, next: string) => prefQuantityIn(leaf, prefQuantityHeld(leaf, from), next);
  const moved = (from: unknown, delta: number) => {
    const at = prefQuantityShown(leaf, from);
    return at.value === undefined ? from : prefQuantityWith(leaf, from, at.value + delta, at.unit);
  };
  return {
    kind: 'quantity',
    ...shown,
    mixed,
    unset,
    units,
    unit: mixed ? undefined : unit,
    step: leaf.step,
    display: (typeof held === 'object' && held !== null ? (held as { display?: PrefQuantity['display'] }).display : undefined) ?? leaf.display,
    placeholder: leaf.placeholder,
    onChange: (next) => setValue(prefQuantityWith(leaf, held, next, unit)),
    onUnitChange: (next) => (mixed && update ? update((prev) => inUnit(prev, next)) : setValue(inUnit(held, next))),
    ...(update ? { onOffset: (delta: number) => update((prev) => moved(prev, delta)) } : {}),
  };
}

/** An enum leaf's option as its control's: its glyph the icon it names, else a swatch of its ramp. */
function enumOption({ value, label, icon, ramp, short, description, disabled, disabledReason }: PrefEnumOption): PropertyOption<string> {
  return { value, label, glyph: resolveIcon(icon) ?? (ramp && <RampSwatch ramp={ramp} />), short, description, disabled, disabledReason };
}

/** A font weight as its field, against its family: the state's own `fontFamily`, else the sibling one. */
function fontWeightProps(state: PrefFieldState): PropertyControlProps {
  const { value, mixed = false, unset = false, siblings, setValue } = state;
  const family = 'fontFamily' in state ? state.fontFamily : siblings?.fontFamily;
  return {
    kind: 'font-weight',
    value: typeof value === 'number' || typeof value === 'string' ? numericWeight(value) : undefined,
    mixed,
    unset,
    onChange: setValue,
    family: typeof family === 'string' ? family : undefined,
  };
}

/** A font family as its field, previewed in its weight and slant: the state's `fontVariant`, else the siblings'. */
function fontFamilyProps(state: PrefFieldState): PropertyControlProps {
  const { value, mixed = false, unset = false, siblings, setValue } = state;
  const weight = state.fontVariant ? state.fontVariant.weight : siblings?.fontWeight;
  const style = state.fontVariant ? state.fontVariant.style : siblings?.fontStyle;
  return {
    kind: 'font-family',
    value: typeof value === 'string' ? value : undefined,
    mixed,
    unset,
    onChange: setValue,
    weight: typeof weight === 'number' || typeof weight === 'string' ? numericWeight(weight) : undefined,
    fontStyle: style === 'italic' ? 'italic' : undefined,
  };
}

/** A boolean leaf as its field, read and written through its `encoding` where it has one. */
function booleanFieldProps(leaf: PrefBoolean, state: PrefFieldState): PropertyControlProps {
  const { value, mixed = false, unset = false, setValue } = state;
  const coded = leaf.encoding ? throughEncoding(leaf.encoding, state) : undefined;
  return {
    kind: 'boolean',
    control: leaf.control,
    value: coded ? coded.value : typeof value === 'boolean' ? value : undefined,
    mixed: coded ? coded.mixed : mixed,
    unset: coded ? unset && coded.value === undefined : unset,
    glyph: resolveIcon(leaf.icon),
    short: leaf.short,
    onChange: coded ? coded.write : setValue,
  };
}

/** An enum leaf as its field, read and written through its `encoding` where it has one. */
function enumFieldProps(leaf: PrefEnum, state: PrefFieldState): PropertyControlProps {
  const { value, mixed = false, unset = false, setValue } = state;
  // An encoding reads an absent field too (no dash is `solid`), so an encoded
  // leaf that yields a value is not unset, which would blank it.
  const coded = leaf.encoding ? throughEncoding(leaf.encoding, state) : undefined;
  const option = coded
    ? coded.value
    : mixed || unset
      ? undefined
      : typeof value === 'string'
        ? value
        : leaf.default;
  return {
    kind: 'enum',
    control: leaf.control,
    value: option,
    mixed: coded ? coded.mixed : mixed,
    unset: coded ? unset && coded.value === undefined : unset,
    options: leaf.options.map(enumOption),
    onChange: coded ? coded.write : setValue,
    onClear: leaf.clearable ? () => setValue(undefined) : undefined,
  };
}

/** A paint leaf as its field. */
function paintFieldProps(leaf: PrefPaint, state: PrefFieldState): PropertyControlProps {
  const { value, mixed = false, unset = false, setValue } = state;
  // `??` would read an explicit `null` — "no paint" — as absent and show
  // the default over it.
  const paint =
    value === null
      ? null
      : isPaint(value)
        ? value
        : mixed
          ? undefined
          : isPaint(leaf.default)
            ? leaf.default
            : null;
  return {
    kind: 'paint',
    value: paint as Paint | null | undefined,
    alpha: leaf.alpha === true,
    mixed,
    unset,
    onChange: setValue,
  };
}

function enabledFieldProps(leaf: PrefLeaf, state: PrefFieldState): PropertyControlProps | null {
  const { value, mixed = false, unset = false, setValue } = state;
  if (leaf.kind === 'font-weight') return fontWeightProps(state);
  if (leaf.kind === 'font-family') return fontFamilyProps(state);
  if (!isBuiltinPref(leaf)) return null;
  switch (leaf.kind) {
    case 'boolean':
      return booleanFieldProps(leaf, state);
    case 'number':
      return numberFieldProps(leaf, state);
    case 'string':
      return {
        kind: 'string',
        control: leaf.control,
        value: typeof value === 'string' ? prefStringHeld(leaf, value) : '',
        mixed,
        unset,
        onChange: setValue, placeholder: leaf.placeholder, maxLength: leaf.maxLength,
      };
    case 'enum':
      return prefLeafLacks(leaf) === undefined ? enumFieldProps(leaf, state) : null;
    case 'color':
      return {
        kind: 'color',
        value: mixed || unset ? undefined : typeof value === 'string' ? value : leaf.default,
        mixed,
        unset,
        alpha: leaf.alpha ? true : undefined,
        onChange: setValue,
      };
    case 'quantity':
      return prefLeafLacks(leaf) === undefined ? quantityFieldProps(leaf, state) : null;
    case 'paint':
      return paintFieldProps(leaf, state);
    case 'object':
    case 'list':
    case 'map':
    case 'union':
    case 'action':
    case 'actions':
    case 'alias':
    case 'label':
    case 'separator':
      return null;
    case 'field':
      return fieldRefProps(leaf, state);
    default: {
      // Not reachable while every built-in kind has an arm — and a new kind
      // that lacks one is a compile error here, never a blank row.
      const _exhaustive: never = leaf;
      throw new Error(
        `prefFieldProps: no control for built-in pref kind "${(_exhaustive as { kind: string }).kind}"`,
      );
    }
  }
}

/**
 * An encoded leaf's shown value and its writer. Each node is read against its
 * own object and the option is shown only where every node reads the same one;
 * a write is computed per node from that node's object.
 */
function throughEncoding<T>(
  encoding: {
    read: (stored: unknown, siblings: Record<string, unknown> | undefined) => T | undefined;
    write: (option: T, siblings: Record<string, unknown> | undefined) => unknown;
  },
  state: PrefFieldState,
): { value: T | undefined; mixed: boolean; write: (option: T) => void } {
  const { perNode, update } = state;
  if (perNode !== undefined && perNode.length > 0 && update !== undefined) {
    const reads = perNode.map((n) => encoding.read(n.value, n.siblings));
    const agree = reads.every((r) => r === reads[0]);
    return {
      value: agree ? reads[0] : undefined,
      mixed: !agree,
      write: (option) => update((_prev, siblings) => encoding.write(option, siblings)),
    };
  }
  const mixed = state.mixed === true;
  return {
    value: mixed ? undefined : encoding.read(state.value, state.siblings),
    mixed,
    write: (option) => state.setValue(encoding.write(option, state.siblings)),
  };
}
