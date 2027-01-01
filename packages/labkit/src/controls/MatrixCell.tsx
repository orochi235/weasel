import { rgbaToHex, tryNormalizeHex, tryParseColor } from '@weasel-js/paint';
import { isBuiltinPref, isPrefLinearUnit, type PrefLeaf, type PrefNumber } from '@weasel-js/prefs';
import { qty, withUnit } from '@weasel-js/quantity';
import { type ControlAccess, useControlAccess } from '@weasel-js/ui/components/Disabled';
import { prefFieldProps } from '@weasel-js/ui/components/Prefs';
import { defaultDisplay, type PropertyControlProps } from '@weasel-js/ui/components/Properties';
import { Focusable, Tooltip, TooltipTrigger } from '@weasel-js/ui/components/Tooltip';
import {
  type CSSProperties,
  type DOMAttributes,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useId,
} from 'react';
import { AUTO } from '../config/auto';
import { isEncodedLeaf } from '../config/storedDefault';
import { useFieldChoices } from './fieldChoices';
import { fieldValue, isReadoutLeaf } from './fields';
import { numberText, summarizeLeaf, summarizeValue } from './inDialog';

/** A color leaf whose default is empty: unset is a value of its own, not black. */
export const clearable = (leaf: PrefLeaf): boolean => leaf.kind === 'color' && leaf.default === '';

/** How a cell's button is held: natively disabled with no reason to give, else marked and described. */
interface HoldAttrs {
  disabled: boolean;
  'aria-disabled': true | undefined;
  'aria-description': string | undefined;
}

/** How the cell drawing `leaf` is held, by its conditions, its readout, and a `Disabled` or `ReadOnly` scope around
 *  the matrix, as any kit control is. Disabled for a reason, it stays focusable so its tooltip can say why. */
function useCellHold(
  leaf: PrefLeaf,
  disabled: boolean,
): { access: ControlAccess; hold: HoldAttrs } {
  const access = useControlAccess({
    disabled,
    disabledReason: leaf.disabledReason,
    readOnly: isReadoutLeaf(leaf),
  });
  const held = access.state === 'disabled';
  return {
    access,
    hold: {
      disabled: held && !access.reachable,
      'aria-disabled': (held && access.reachable) || undefined,
      'aria-description': access.reason,
    },
  };
}

/** What a cell shows of a value it opens a popover to edit. */
function summaryOf(
  field: PropertyControlProps | null,
  leaf: PrefLeaf,
  value: unknown,
  locale: string,
): ReactNode {
  if (field?.kind === 'number') {
    if (typeof field.value !== 'number') return '—';
    const number = leaf as PrefNumber;
    const unit = number.unit;
    if (
      unit &&
      !isPrefLinearUnit(unit) &&
      unit.format &&
      !isEncodedLeaf(leaf) &&
      typeof value === 'number'
    ) {
      const text = numberText(number, value);
      if (text !== undefined && number.display === undefined && number.infinity === undefined) {
        return text;
      }
    }
    const text = qty(field.value, field.display ?? defaultDisplay(field), { locale }).text;
    return Number.isFinite(field.value) && typeof field.unit === 'string'
      ? withUnit(text, field.unit)
      : text;
  }
  if (field?.kind === 'enum') {
    const option = field.options.find((o) => o.value === field.value);
    if (!option) return '—';
    return typeof option.glyph === 'string' ? option.glyph : option.label;
  }
  if (field?.kind === 'string') return field.value || '—';
  if (field?.kind === 'boolean') return summarizeValue(field.value);
  return summarizeLeaf(leaf, value);
}

export function MatrixCell({
  locale,
  path,
  leaf,
  value,
  name,
  hint,
  canUnpin,
  disabled = false,
  summary,
  siblings,
  custom = false,
  setConfig: given,
  onOpen,
}: {
  locale: string;
  path: string;
  leaf: PrefLeaf;
  value: unknown;
  /** The cell's accessible name: column and row. */
  name: string;
  /** Present while the cell inherits: where from. */
  hint?: string;
  canUnpin: boolean;
  /** The cell takes no input: its `enableIf`, or that of a group above it, does not hold. */
  disabled?: boolean;
  /** What the cell shows of its value, over the built-in reading. */
  summary?: (value: unknown) => ReactNode;
  /** The settings beside the cell's, which an encoding may read. */
  siblings?: Record<string, unknown>;
  /** The setting has an editor of its own, a `.render` or `.dialog`: the cell opens it rather than editing in place. */
  custom?: boolean;
  setConfig: (path: string, value: unknown) => void;
  onOpen: (el: HTMLElement) => void;
}) {
  const valueId = useId();
  const { access, hold } = useCellHold(leaf, disabled);
  const writable = access.state === 'enabled';
  // Every write the cell makes goes through here, so a held cell makes none.
  const setConfig = (at: string, next: unknown): void => {
    if (writable) given(at, next);
  };
  const shown = fieldValue(leaf, value);
  const write = (next: unknown): void => setConfig(path, next);
  const choices = useFieldChoices();
  const field = isBuiltinPref(leaf)
    ? prefFieldProps(
        leaf,
        { value: shown, siblings, setValue: write, fields: choices, disabled },
        'lab',
      )
    : null;
  const label = hint ? `${name}, ${hint}` : name;
  const readOnly = access.state === 'readOnly';
  const held = access.state === 'disabled';

  // Option/Alt-click hands a pinned cell back to the fallback, and does nothing
  // else on any cell — it must not also flip or open what it lands on.
  const unpinned = (e: MouseEvent): boolean => {
    if (!e.altKey) return false;
    e.preventDefault();
    if (canUnpin) setConfig(path, AUTO);
    return true;
  };

  // A switch or swatch edits in place only where nothing else asks to: no editor of the setting's own and no
  // summary to show; a read-only switch shows its state, and a read-only swatch opens the popover's readout.
  const inline = !custom && !summary;

  // The shape `Focusable` asks of the element it makes a tooltip trigger.
  let control: ReactElement<DOMAttributes<HTMLElement>, string>;
  let reading: ReactNode;
  if (inline && field?.kind === 'boolean') {
    const on = field.value === true;
    control = switchCell({
      on,
      label,
      readOnly,
      hold,
      onClick: (e) => {
        if (!unpinned(e)) field.onChange(!on);
      },
    });
  } else if (inline && field?.kind === 'color') {
    // Called, not rendered: `Focusable` attaches its ref and handlers to the element it is handed.
    control = colorCell({
      value: field.value,
      // The native picker writes neither alpha nor nothing, so either of those, or no writing at all, opens the popover.
      inPlace: !field.alpha && !clearable(leaf) && writable,
      label,
      hold,
      held,
      unpinned,
      onChange: field.onChange,
      onOpen,
    });
  } else {
    reading = summary ? summary(shown) : summaryOf(field, leaf, shown, locale);
    const valueClass =
      field?.kind === 'number' ? 'lk-control-matrix__value is-number' : 'lk-control-matrix__value';
    control = valueCell({ valueClass, valueId, reading, label, hold, held, unpinned, onOpen });
  }

  // A narrow column can cut a number short, so its tooltip reads it whole.
  const whole = field?.kind === 'number' ? reading : undefined;
  const note = access.reason ?? hint;
  const tip =
    whole !== undefined && note ? (
      <>
        {whole} · {note}
      </>
    ) : (
      (whole ?? note)
    );
  return withCellTooltip(control, tip, inline && field?.kind === 'boolean');
}

function withCellTooltip(
  control: ReactElement<DOMAttributes<HTMLElement>, string>,
  tip: ReactNode,
  keepTrigger: boolean,
): ReactElement {
  const hasTip = tip !== undefined && tip !== '';
  if (!hasTip && !keepTrigger) return control;
  return (
    <TooltipTrigger isDisabled={!hasTip}>
      <Focusable>{control}</Focusable>
      {hasTip && <Tooltip>{tip}</Tooltip>}
    </TooltipTrigger>
  );
}

function valueCell({
  valueClass,
  valueId,
  reading,
  label,
  hold,
  held,
  unpinned,
  onOpen,
}: {
  valueClass: string;
  valueId: string;
  reading: ReactNode;
  label: string;
  hold: HoldAttrs;
  held: boolean;
  unpinned: (e: MouseEvent) => boolean;
  onOpen: (el: HTMLElement) => void;
}): ReactElement<DOMAttributes<HTMLElement>, string> {
  return (
    <button
      type="button"
      aria-label={label}
      aria-describedby={valueId}
      aria-haspopup="dialog"
      className={valueClass}
      {...hold}
      onClick={(e) => {
        if (!unpinned(e) && !held) onOpen(e.currentTarget);
      }}
    >
      <span id={valueId}>{reading}</span>
    </button>
  );
}

function pickerHex(color: string): string | undefined {
  const hex = tryNormalizeHex(color, 'rgb');
  if (hex !== null) return hex;
  const rgba = tryParseColor(color);
  return rgba === null ? undefined : rgbaToHex(rgba).slice(0, 7);
}

/** A switch cell, which flips in place. */
function switchCell({
  on,
  label,
  readOnly,
  hold,
  onClick,
}: {
  on: boolean;
  label: string;
  readOnly: boolean;
  hold: HoldAttrs;
  onClick: (e: MouseEvent) => void;
}): ReactElement<DOMAttributes<HTMLElement>, string> {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-readonly={readOnly || undefined}
      className="lk-control-matrix__switch"
      {...hold}
      onClick={onClick}
    >
      <span className="lk-control-matrix__track" aria-hidden="true">
        <span className="lk-control-matrix__thumb" />
      </span>
    </button>
  );
}

/** A color cell: a swatch that edits in place, or a chip that opens the popover, where a color can be cleared, given
 *  its alpha, or read without writing. */
function colorCell({
  value,
  inPlace,
  label,
  hold,
  held,
  unpinned,
  onChange,
  onOpen,
}: {
  value: unknown;
  /** Only a writable cell edits in place. */
  inPlace: boolean;
  label: string;
  hold: HoldAttrs;
  held: boolean;
  unpinned: (e: MouseEvent) => boolean;
  onChange: (next: string) => void;
  onOpen: (el: HTMLElement) => void;
}): ReactElement<DOMAttributes<HTMLElement>, string> {
  const set = typeof value === 'string' && value !== '';
  const stored = inPlace ? (set ? pickerHex(value) : '#000000') : undefined;
  if (stored !== undefined) {
    return (
      <input
        type="color"
        aria-label={label}
        className="lk-control-matrix__swatch"
        value={stored}
        onClick={(e) => {
          unpinned(e);
        }}
        onChange={(e) => {
          onChange(e.currentTarget.value);
        }}
      />
    );
  }
  return (
    <button
      type="button"
      aria-label={set ? label : `${label}, unset`}
      aria-haspopup="dialog"
      className="lk-control-matrix__value"
      {...hold}
      onClick={(e) => {
        if (!unpinned(e) && !held) onOpen(e.currentTarget);
      }}
    >
      <span
        className={set ? 'lk-control-matrix__chip' : 'lk-control-matrix__chip is-unset'}
        style={set ? ({ '--lk-chip': value } as CSSProperties) : undefined}
        aria-hidden="true"
      />
    </button>
  );
}
