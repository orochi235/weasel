import { isBuiltinPref, type PrefGroup, type PrefSection } from '@weasel-js/prefs';
import { useControlAccess } from '@weasel-js/ui/components/Disabled';
import { enumControlAt, prefFieldProps } from '@weasel-js/ui/components/Prefs';
import type { ResolvedConfig } from '../config/types';
import type { ControlMatrixColumn } from './ControlMatrix';
import { ControlRow, FieldRow } from './ControlRow';
import { useFieldChoices } from './fieldChoices';
import { leafValueAt, siblingsAt } from './fields';
import { drawsOwnCell, type MatrixTarget } from './matrixTarget';

const optionSelector = 'input[type="radio"], button[role="radio"], button[aria-pressed]';

function enabledOption(target: EventTarget): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const option =
    target.closest(optionSelector) ??
    target.closest('label[data-rac]')?.querySelector('input[type="radio"]');
  return option instanceof HTMLElement &&
    !option.closest(':disabled, [aria-disabled="true"], [data-held="disabled"]')
    ? option
    : null;
}

/** The open popover: which cell, and the element it hangs off. */
export interface OpenCell {
  path: string;
  /** What the cell shows, read afresh while it is open. */
  cell: MatrixTarget;
  column: ControlMatrixColumn;
  first: boolean;
  label: string;
}

/**
 * The control a cell opens. An enum draws the control it asks for, except that
 * one which would open a popup of its own lists its options as radios instead
 * (`PARAMS_ENUM_PLACES`).
 * Arrow keys can change the selection while the editor stays open. Activating
 * a choice closes it. A setting with a `.render` or `.dialog` draws its own editor.
 */
export function MatrixEditor({
  open,
  schema,
  over,
  config,
  setConfig,
  close,
  disabled,
}: {
  open: OpenCell;
  schema: ResolvedConfig;
  over?: PrefGroup | PrefSection;
  config: Record<string, unknown>;
  setConfig: (path: string, value: unknown) => void;
  close: () => void;
  /** The cell's conditions do not hold. */
  disabled: boolean;
}) {
  const { path } = open;
  const writable = useControlAccess({ disabled }).state === 'enabled';
  // The matrix hands the open cell the fields of the schema its leaf lives in.
  const choices = useFieldChoices();
  // The field is the leaf the cell draws, at its path: an alias's target, where the cell is an alias.
  const { leaf: shown, at } = open.cell;
  const field = isBuiltinPref(shown)
    ? prefFieldProps(
        shown,
        {
          value: leafValueAt(config, at, shown),
          siblings: siblingsAt(config, at),
          setValue: (next) => setConfig(at, next),
          fields: choices,
          disabled,
        },
        'lab',
      )
    : null;
  if (field?.kind === 'enum' && !drawsOwnCell(schema, path, open.cell)) {
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: Observe activation from the controls inside this editor.
      <div
        onClickCapture={(event) => {
          if (writable && enabledOption(event.target)) close();
        }}
        onKeyDownCapture={(event) => {
          if (!writable || (event.key !== 'Enter' && event.key !== ' ')) return;
          const option = enabledOption(event.target);
          if (!option || (event.key === ' ' && option instanceof HTMLInputElement)) return;
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) option.click();
        }}
      >
        <FieldRow
          block={shown.block === true}
          pack="one-up"
          row={{
            label: shown.name,
            description: shown.description,
            layout: undefined,
            readout: undefined,
          }}
          state={{}}
          field={{
            ...field,
            control: enumControlAt(field.control, 'popover'),
          }}
        />
      </div>
    );
  }
  return (
    <ControlRow
      path={path}
      leaf={open.cell.node}
      resolved={schema}
      over={over}
      config={config}
      shown={config}
      setConfig={setConfig}
      pack="one-up"
      disabled={disabled}
    />
  );
}
