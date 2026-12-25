import { type ReactNode, useId, useState } from 'react';
import { Button } from '../Button';
import { Dialog } from '../Dialog';
import { type PropertyRowLayout, PropertyRow } from './PropertyRow';
import { type PropertyMetricProps } from './metrics';
import s from './Properties.module.css';
import { Disabled, useDisabled, type DisableableProps } from '../Disabled';
import { describedBy } from '../Disabled/HoldReason';
import { useFieldControl } from '../Field/fieldSemantics';

/** Props for `<DialogRow>`. Its auto, changed, reset, and error state come from the `<RowScope>` around it. */
export interface DialogRowProps extends PropertyMetricProps, DisableableProps {
  label: ReactNode;
  /** What the row shows of the value, on the button that opens the dialog. One
   *  line; a longer one is cut off with an ellipsis. */
  summary: ReactNode;
  /** The dialog's body. A function runs only while the dialog is open, as a
   *  component — it may use hooks — and is handed `close`. */
  children: ReactNode | ((close: () => void) => ReactNode);
  /** The dialog's heading. Defaults to `label`. */
  title?: ReactNode;
  /** Dialog footer. Defaults to a Done button, with Cancel before it where `onCancel` is given; `null` draws none. */
  footer?: ReactNode | null;
  /** The dialog opened. */
  onOpen?: () => void;
  /** The dialog closed by Done, by its body's `close`, or — with no `onCancel` — by Escape or a press outside it. */
  onDone?: () => void;
  /** Given, the dialog can be closed without keeping its edits: Cancel, Escape, or a press outside it closes it
   *  through this. An owner holding the body's edits as a draft drops them here and keeps them in `onDone`. */
  onCancel?: () => void;
  layout?: PropertyRowLayout;
  description?: string;
  /** Right-aligned readout shown next to the label — see `<PropertyRow readout>`. */
  readout?: ReactNode;
  /** Take the full width of the enclosing grid — see `<PropertyRow span>`. */
  span?: boolean;
}

/**
 * A row for a value too big to edit in place: it shows a one-line summary on a
 * button, and the button opens a modal holding whatever editor the row is
 * given. The dialog is room, not a transaction, unless its owner makes it one
 * with `onDone` and `onCancel`.
 */
export function DialogRow({
  label,
  summary,
  children,
  title,
  footer,
  onOpen,
  onDone,
  onCancel,
  layout,
  description,
  readout,
  span,
  spacing,
  align,
  disabled: own,
  disabledReason,
}: DialogRowProps) {
  const [open, setOpen] = useState(false);
  // Disabled, its button opens nothing and still reads the summary; with a reason it stays focusable.
  const { disabled, reason } = useDisabled({ disabled: own, disabledReason });
  const close = (): void => {
    setOpen(false);
    onDone?.();
  };
  const cancel = (): void => {
    setOpen(false);
    onCancel?.();
  };
  return (
    <PropertyRow
      label={label}
      readout={readout}
      layout={layout}
      description={description}
      span={span}
      spacing={spacing}
      align={align}
      disabled={own}
      disabledReason={disabledReason}
      // A `<label>` hands a click on its text to its button, which would open
      // the dialog from the label — and the label is the auto toggle.
      group
    >
      <DialogTrigger
        summary={summary}
        disabled={disabled}
        reachable={reason !== undefined}
        onPress={() => {
          setOpen(true);
          onOpen?.();
        }}
      />
      <Dialog
        open={open}
        dismissable
        onOpenChange={(next) => {
          if (next) return;
          if (onCancel) cancel();
          else close();
        }}
        title={title ?? label}
        footer={
          footer === undefined ? (
            <>
              {onCancel && (
                <Button variant="ghost" onClick={cancel}>
                  Cancel
                </Button>
              )}
              <Button stance="confirm" onClick={close}>
                Done
              </Button>
            </>
          ) : (
            (footer ?? undefined)
          )
        }
      >
        {/* A row disabled while its dialog is open takes no more edits there. */}
        <Disabled when={own === true} reason={disabledReason}>
          {typeof children === 'function' ? <DialogBody render={children} close={close} /> : children}
        </Disabled>
      </Dialog>
    </PropertyRow>
  );
}

/** The button that opens the dialog, drawn inside the row so it reads the row's label: named "Edit" and the row's
 *  label, and described by the summary it shows. */
function DialogTrigger({ summary, disabled, reachable, onPress }: {
  summary: ReactNode;
  disabled: boolean;
  reachable: boolean;
  onPress: () => void;
}) {
  const field = useFieldControl();
  const id = useId();
  const editId = `${id}-edit`;
  const summaryId = `${id}-summary`;
  const labelledBy = field['aria-labelledby'];
  return (
    <button
      type="button"
      className={s.dialogTrigger}
      aria-haspopup="dialog"
      aria-labelledby={labelledBy === undefined ? undefined : `${editId} ${labelledBy}`}
      // The label replaces the button's text as its name, so the value it shows comes back as its description.
      aria-describedby={describedBy(labelledBy === undefined ? undefined : summaryId, field['aria-describedby'])}
      aria-invalid={field['aria-invalid']}
      disabled={disabled && !reachable}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (disabled) return;
        onPress();
      }}
    >
      <span id={editId} hidden>Edit</span>
      <span id={summaryId} className={s.dialogSummary}>{summary}</span>
      <span className={s.dialogGlyph} aria-hidden="true">
        …
      </span>
    </button>
  );
}

/** Calls a function body as a component, so it runs only while the dialog is
 *  mounted and may use hooks of its own. */
function DialogBody({
  render,
  close,
}: {
  render: (close: () => void) => ReactNode;
  close: () => void;
}) {
  return render(close);
}
