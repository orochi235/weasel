import { toHex8 } from '@weasel-js/paint';
import { isBuiltinPref, type PrefLeaf, type PrefNumber } from '@weasel-js/prefs';
import { qty } from '@weasel-js/quantity';
import { prefFieldProps } from '@weasel-js/ui/components/Prefs';
import { defaultDisplay, type PropertyControlProps } from '@weasel-js/ui/components/Properties';
import { useControlAccess } from '@weasel-js/ui/components/Disabled';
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
import { useFieldChoices } from './fieldChoices';
import { fieldValue } from './fields';
import { numberText, summarizeLeaf } from './inDialog';
import { isReadoutCell } from './matrixTarget';

/** A color leaf whose default is empty: unset is a value of its own, not black. */
export const clearable = (leaf: PrefLeaf): boolean => leaf.kind === 'color' && leaf.default === '';

/** What a cell shows of a value it opens a popover to edit. */
function summaryOf(field: PropertyControlProps | null, leaf: PrefLeaf, value: unknown): ReactNode {
  if (field?.kind === 'number') {
    if (typeof field.value !== 'number') return '—';
    const text = typeof value === 'number' ? numberText(leaf as PrefNumber, value) : undefined;
    return text ?? qty(field.value, field.display ?? defaultDisplay(field)).text;
  }
  if (field?.kind === 'enum') {
    const option = field.options.find((o) => o.value === field.value);
    if (!option) return '—';
    return typeof option.glyph === 'string' ? option.glyph : option.label;
  }
  if (field?.kind === 'string') return field.value || '—';
  return summarizeLeaf(leaf, value);
}

export function MatrixCell({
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
  setConfig,
  onOpen,
}: {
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
  // A `Disabled` or `ReadOnly` scope around the matrix holds its cells as it holds any kit control.
  const access = useControlAccess({ disabled, readOnly: isReadoutCell(leaf) });
  const readOnly = access.state === 'readOnly';
  const off = access.state === 'disabled';
  const writable = access.state === 'enabled';

  // Option/Alt-click hands a pinned cell back to the fallback, and does nothing
  // else on any cell — it must not also flip or open what it lands on.
  const unpinned = (e: MouseEvent): boolean => {
    if (!e.altKey) return false;
    e.preventDefault();
    if (canUnpin && writable) setConfig(path, AUTO);
    return true;
  };

  // A switch or swatch edits in place only where nothing else asks to: no editor of the setting's own and no
  // summary to show; a read-only switch shows its state, and a read-only swatch opens the popover's readout.
  const inline = !custom && !summary;

  // The shape `Focusable` asks of the element it makes a tooltip trigger.
  let control: ReactElement<DOMAttributes<HTMLElement>, string>;
  if (inline && field?.kind === 'boolean') {
    const on = field.value === true;
    control = (
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        aria-readonly={readOnly || undefined}
        className="lk-control-matrix__switch"
        disabled={off}
        onClick={(e) => {
          if (!unpinned(e) && writable) field.onChange(!on);
        }}
      >
        <span className="lk-control-matrix__track" aria-hidden="true">
          <span className="lk-control-matrix__thumb" />
        </span>
      </button>
    );
  } else if (inline && field?.kind === 'color') {
    // Called, not rendered: `Focusable` attaches its ref and handlers to the element it is handed.
    control = colorCell({
      value: field.value,
      // The native picker writes neither alpha nor nothing, so either of those, or no writing at all, opens the popover.
      inPlace: !field.alpha && !clearable(leaf) && writable,
      label,
      disabled: off,
      unpinned,
      onChange: field.onChange,
      onOpen,
    });
  } else {
    const valueClass =
      field?.kind === 'number' ? 'lk-control-matrix__value is-number' : 'lk-control-matrix__value';
    control = (
      <button
        type="button"
        aria-label={label}
        aria-describedby={valueId}
        aria-haspopup="dialog"
        className={valueClass}
        disabled={off}
        onClick={(e) => {
          if (!unpinned(e)) onOpen(e.currentTarget);
        }}
      >
        <span id={valueId}>{summary ? summary(shown) : summaryOf(field, leaf, shown)}</span>
      </button>
    );
  }

  if (!hint) return control;
  return (
    <TooltipTrigger>
      <Focusable>{control}</Focusable>
      <Tooltip>{hint}</Tooltip>
    </TooltipTrigger>
  );
}

/** A color cell: a swatch that edits in place, or a chip that opens the popover, where a color can be cleared, given
 *  its alpha, or read without writing. */
function colorCell({
  value,
  inPlace,
  label,
  disabled,
  unpinned,
  onChange,
  onOpen,
}: {
  value: unknown;
  inPlace: boolean;
  label: string;
  disabled: boolean;
  unpinned: (e: MouseEvent) => boolean;
  onChange: (next: string) => void;
  onOpen: (el: HTMLElement) => void;
}): ReactElement<DOMAttributes<HTMLElement>, string> {
  const set = typeof value === 'string' && value !== '';
  if (inPlace) {
    const stored = set ? toHex8(value) : '#000000ff';
    return (
      <input
        type="color"
        aria-label={label}
        className="lk-control-matrix__swatch"
        disabled={disabled}
        value={stored.slice(0, 7)}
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
      disabled={disabled}
      onClick={(e) => {
        if (!unpinned(e)) onOpen(e.currentTarget);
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
