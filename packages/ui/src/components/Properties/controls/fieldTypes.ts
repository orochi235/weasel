import type { ReactNode } from 'react';
import type { Inherit, Paint } from '@weasel-js/paint';
import type { PaintKind } from '@weasel-js/paint-kinds';
import type { PaintInherit } from '../../PaintInput';
import type { Display, Endless, UnitTable } from '@weasel-js/quantity';
import type { ContinuousScaleFactory } from '@weasel-js/scale';
import type { DisableableProps } from '../../Disabled';

/** One choice of an enum field. */
export interface PropertyOption<T extends string> {
  value: T;
  /** The option's name. A string also names its segment for a screen reader. */
  label: ReactNode;
  /** Shorter forms of `label`, longest first. A segment too narrow for
   *  `label` shows the longest that fits; `label` stays the accessible name.
   *  A select has room for the label and leaves these out. */
  short?: readonly string[];
  /** A glyph a segment draws in place of any text form, with `label` as its
   *  tooltip. A select draws it beside the label. */
  glyph?: ReactNode;
  /** Help for the option, read in its tooltip where the control draws one. */
  description?: string;
  /** Shown but not choosable: a value the control reports and cannot author. */
  disabled?: boolean;
  /** Why it is not choosable, read in its tooltip where the control draws one. */
  disabledReason?: string;
}

/** Props every kind of field shares. */
export interface PropertyFieldBase extends DisableableProps {
  /** The control's accessible name. Omitted, a control in a row is named by the row's label. */
  name?: string;
  /** The sources the field reads disagree — a multi-selection whose nodes
   *  differ. The control shows no value, in whatever form it has for that. */
  mixed?: boolean;
  /**
   * The sources agree on holding nothing: whatever is in effect comes from a
   * fallback further down. The control shows no chosen value rather than
   * inventing one, since the next edit would write the invention back.
   */
  unset?: boolean;
  /** The field shows its value and offers nothing to change it with: it draws
   *  as that value in words (`PropertyReadout`), not as a control. */
  readOnly?: boolean;
  /** Class on the control element itself. */
  className?: string;
  /** Id for the control element, for a `<label htmlFor>` outside it. A control no `<label>` may name — a radio
   *  group, a toggle, a menu, a paint — takes no id; a switch puts it on its box. In a row, the row supplies it. */
  id?: string;
}

/** A boolean field. */
export interface PropertyBooleanFieldProps extends PropertyFieldBase {
  kind: 'boolean';
  /** `checkbox` (default), `switch`, or `toggle` — a one-segment pressable bar. */
  control?: 'checkbox' | 'switch' | 'toggle';
  /** Absent reads as not set, as `unset` does: off and dimmed in a checkbox or switch, the dash in a readout. */
  value: boolean | undefined;
  onChange: (next: boolean) => void;
  /**
   * Given, not set is a value of its own, for a field that may hold neither: a `checkbox` draws it as the mixed
   * mark, and a click steps it from not set to on, on to off, and off back to not set, calling this. A `switch` or
   * `toggle`, which has no third state to show, ignores it.
   */
  onClear?: () => void;
  /** Shorter forms of `name`, longest first, for a `toggle` segment too
   *  narrow for the whole name. */
  short?: readonly string[];
  /** A glyph a `toggle` segment draws in place of any text form. */
  glyph?: ReactNode;
}

/** A number field. */
export interface PropertyNumberFieldProps extends PropertyFieldBase {
  kind: 'number';
  /** `input` (default) for a typed number; `slider` for a track with an
   *  editable readout, where the range matters more than the exact value. */
  control?: 'input' | 'slider';
  /** Absent reads as an empty field. */
  value: number | null | undefined;
  /**
   * `onInput`, `onChange` and `onCancel` are the kit's edit protocol (`docs/conventions.md`, "Edit callbacks"). A
   * typed field's edit ends on blur, Enter, or a step, or once typing rests where `settleWhenIdle` holds; a slider's
   * when the drag ends. Escape, or text the field cannot read, cancels a typed edit.
   */
  onChange: (next: number) => void;
  onInput?: (next: number) => void;
  onCancel?: () => void;
  /** A typed field was emptied and left by blur or Enter: the value is to be unset. Without it an emptied
   *  field puts its value back. */
  onClear?: () => void;
  /** A `+=` or `-=` entry in a typed field or a slider's readout, as an amount rather than a value:
   *  what a mixed field takes, for each value it stands for to move by. Without it the amount moves the value. */
  onOffset?: (delta: number) => void;
  /** A slider's track runs 0..100 where these are omitted. */
  min?: number;
  max?: number;
  /**
   * The values a slider may hold, where they reach past its track: `min` and `max` then only lay out the track, and a
   * value typed into the readout or stepped past either end is kept, held to these bounds instead. An absent end holds
   * none back. Omitted, the declared `min` and `max` bound the value too. A number typed into the readout is held
   * to these bounds and stays finite: only `display`'s word for infinity stands for an `endless` end.
   */
  valueRange?: { readonly min?: number; readonly max?: number };
  step?: number;
  /** Which end stop of a slider stands for infinity: dragged there, or stepped past
   *  the end by a key, it reports `Infinity` (`-Infinity` at `min`), and a value of ±Infinity sits
   *  there. The readout shows `display`'s word for it — `withInfinity(unit('ms'),
   *  'never')` reads `never` — else `∞`, and drops `unit` beside it. Typing that word
   *  reaches it too; a typed number never does, however far past the end. */
  endless?: Endless;
  /** Values a slider catches on, drawn on its track: a drag passing within
   *  the `targets.sliderStopSnapPx` kit setting of one lands on it unless alt
   *  is held, and an arrow key stepping across one stops there. */
  stops?: readonly number[];
  /** How a slider spaces values along its track, as `Slider`'s `scale` does — `logScale` from
   *  `@weasel-js/scale` for even ratios. Only the track moves: typed values, `step`, `stops` and the
   *  arrow keys stay in value units. Default linear. */
  scale?: ContinuousScaleFactory;
  /**
   * The unit after the value. A string is written as the unit catalog writes it (`deg` shows `°`): a dim
   * word unit (`px`), or a glyph that attaches to the number (`°`, `″`, `%`), which stays on the value's line
   * in every layout and takes no room in it. Other JSX is drawn as given. Display only — the value stays a number.
   */
  unit?: ReactNode;
  /** Units a person may type into a typed field, each mapped to the factor
   *  that turns it into the unit shown: `{ mm: 0.1, cm: 1 }`. */
  accepts?: Readonly<UnitTable>;
  /** How the value shows, is spoken, and reads back when typed —
   *  `compact()` reads `2.00M`. A slider readout defaults to the value at
   *  `step`'s precision. */
  display?: Display;
  /** A slider readout's text, for what no display expresses — a derived
   *  value. Wins over `display`, and is spoken as shown. */
  format?: (value: number) => ReactNode;
  /** Reads text typed into a slider's readout as a value, NaN for none: the inverse of a `format` that shows a
   *  derived value. Typed text goes to it alone, with a plain `-` for a minus: `display` and `accepts` read none of
   *  it, and `+=` is no offset. Without it, typed text is read as the value itself whatever `format` shows. */
  parse?: (text: string) => number;
  placeholder?: string;
  /** A typed field's up and down buttons. Default `false`: a dense panel
   *  drives its numbers by typing, the arrow keys and the wheel. */
  steppers?: boolean;
  /** A typed field, or a slider's readout, commits once typing rests, as well as on blur or Enter. Defaults to
   *  the `typing.settleWhenIdle` kit setting. */
  settleWhenIdle?: boolean;
}

/** A number held in a unit of its own, with the unit picked beside it. */
export interface PropertyQuantityFieldProps extends PropertyFieldBase,
  Pick<PropertyNumberFieldProps, 'onChange' | 'onInput' | 'onCancel' | 'onOffset' | 'min' | 'max' | 'step' | 'accepts' | 'display' | 'placeholder' | 'settleWhenIdle'> {
  kind: 'quantity';
  /** The number, in `unit`. Absent reads as an empty field. */
  value: number | null | undefined;
  /** The unit the number is in, one of `units`. Absent chooses none, as where a selection's differ. */
  unit: string | undefined;
  /** The units offered, by name. With one, it is written after the number and there is nothing to pick. */
  units: readonly string[];
  /** A unit was picked. The amount is to stay the same, so `value` comes back as another number. */
  onUnitChange: (next: string) => void;
}

/** A text field. */
export interface PropertyStringFieldProps extends PropertyFieldBase {
  kind: 'string';
  control?: 'input' | 'textarea';
  /** Absent reads as an empty field. */
  value: string | null | undefined;
  /**
   * The kit's edit protocol (`docs/conventions.md`, "Edit callbacks"): an edit ends on blur, on Enter in an
   * `input` (in a `textarea` Enter types a new line), or once typing rests where `settleWhenIdle` holds, and
   * commits only if the text changed. Escape cancels it. Apply or refuse the committed value before the next render.
   */
  onChange: (next: string) => void;
  /** Apply or refuse debounced input before the next render. */
  onInput?: (next: string) => void;
  onCancel?: () => void;
  /** How long `onInput` waits for the next keystroke before it gets the text, in ms. Whatever is waiting is
   *  sent when the edit settles, before `onChange`. Absent or 0, every keystroke. */
  inputWaitMs?: number;
  placeholder?: string;
  maxLength?: number;
  /** Commit once typing rests, as well as on blur, or on Enter in an `input`; in a `textarea` Enter types a new
   *  line. Defaults to the `typing.settleWhenIdle` kit setting. */
  settleWhenIdle?: boolean;
}

/** A choice among fixed options. */
export interface PropertyEnumFieldProps<T extends string = string> extends PropertyFieldBase {
  kind: 'enum';
  /**
   * `select` (default) is a dropdown. `radio` and `toggle` show every option
   * at once — a radio group lists them, and a toggle is a row of segments.
   * `menu` is a button reading the value, as wide as that value and no wider.
   */
  control?: 'select' | 'radio' | 'toggle' | 'menu';
  /** Absent, or not one of `options`, chooses nothing. */
  value: T | undefined;
  options: ReadonlyArray<PropertyOption<T>>;
  onChange: (next: T) => void;
  /**
   * Given, choosing nothing is a value of its own: a `toggle` lets the chosen
   * segment be clicked off, and a select, a menu, and a radio group list an
   * "Unset" entry first; each calls this. Absent, the field always holds one.
   */
  onClear?: () => void;
  /** Shown while no option is chosen, by the `select` and `menu` controls. Defaults to "Choose option…", or
   *  "—" while `unset`. */
  placeholder?: string;
}

/** A single color. */
export interface PropertyColorFieldProps extends PropertyFieldBase {
  kind: 'color';
  /** `#rrggbb`, or `#rrggbbaa` when `alpha` is `true`. */
  value: string | undefined;
  /**
   * The kit's edit protocol (`docs/conventions.md`, "Edit callbacks"): an edit ends as the picker closes or the
   * opacity track is let go, and a drag of that track abandoned by Escape cancels it.
   */
  onChange: (next: string) => void;
  onInput?: (next: string) => void;
  onCancel?: () => void;
  /**
   * Offer an opacity track. `true` keeps the alpha in `value` as `#rrggbbaa`;
   * a number is the 0..1 alpha held apart from it, reported through
   * `onAlphaChange` / `onAlphaInput`. A color pick on a `mixed` or `unset` field
   * reports `#rrggbb` and no alpha, so each target keeps its own opacity.
   */
  alpha?: boolean | number;
  /** The alpha's own `onChange` and `onInput`, where `alpha` is a number. */
  onAlphaChange?: (next: number) => void;
  onAlphaInput?: (next: number) => void;
  /** Draw the opacity track inert, for a consumer that drops alpha. */
  alphaDisabled?: boolean;
  /** Given, a clear button beside the swatch unsets the color by calling this, for a field that may hold none. It is
   *  drawn inert while the field is `unset`. */
  onClear?: () => void;
}

/** A whole paint: a solid, a gradient, a pattern, or none. */
export interface PropertyPaintFieldProps extends PropertyFieldBase {
  kind: 'paint';
  /** `swatch` (default) opens the editor in a popover, for a narrow slot;
   *  `inline` draws the kind bar and its editor in place. */
  control?: 'swatch' | 'inline';
  /** `null` is an explicit "no paint"; `undefined` is nothing to show;
   *  `'inherit'` takes the enclosing container's. */
  value: Paint | Inherit | null | undefined;
  /** The kit's edit protocol (`docs/conventions.md`, "Edit callbacks"). */
  onChange: (next: Paint | null) => void;
  onInput?: (next: Paint | null) => void;
  onCancel?: () => void;
  /** Offer "None". Default `true`. */
  allowNone?: boolean;
  /** Offer an opacity control. Default `true`. Off, a paint keeps the opacity it has. */
  alpha?: boolean;
  /** Present, "Inherit" is offered beside "None". */
  inherit?: PaintInherit;
  /** Restrict the kinds offered. Default: every registered kind. */
  kinds?: readonly PaintKind[];
}

/** A font family, picked from the live font registry. */
export interface PropertyFontFamilyFieldProps extends PropertyFieldBase {
  kind: 'font-family';
  value: string | undefined;
  onChange: (next: string) => void;
  /** The weight and slant the family is drawn at, so the picker names the
   *  variant that will actually paint. */
  weight?: number;
  fontStyle?: 'normal' | 'italic';
}

/** A font weight, picked from the weights its family has registered. */
export interface PropertyFontWeightFieldProps extends PropertyFieldBase {
  kind: 'font-weight';
  value: number | undefined;
  onChange: (next: number) => void;
  /** The family whose weights to offer. */
  family?: string;
}

/**
 * One field for {@link PropertyControl} and {@link PropertyField}, keyed by
 * `kind`.
 */
export type PropertyControlProps<T extends string = string> =
  | PropertyBooleanFieldProps
  | PropertyNumberFieldProps
  | PropertyQuantityFieldProps
  | PropertyStringFieldProps
  | PropertyEnumFieldProps<T>
  | PropertyColorFieldProps
  | PropertyPaintFieldProps
  | PropertyFontFamilyFieldProps
  | PropertyFontWeightFieldProps;

/** The kinds a {@link PropertyControl} draws. */
export type PropertyFieldKind = PropertyControlProps['kind'];
