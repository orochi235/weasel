import { useLatest } from '@weasel-js/react';
import { type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '../../Button';
import { Dialog } from '../../Dialog';
import { type PropertyRowLayout, PropertyRow } from '../row/PropertyRow';
import { type PropertyMetricProps } from '../lists/metrics';
import s from '../Properties.module.css';
import { Disabled, ReadOnly, useDisabled, useReadOnly, type DisableableProps } from '../../Disabled';
import { Unheld } from '../../Disabled/Disabled';
import { useNativeHold } from '../../Disabled/nativeHold';
import { describedBy } from '../../Disabled/HoldReason';
import { useFieldControl } from '../../Field/fieldSemantics';
import { inertWhen } from '../../../inertWhen';

interface DialogSession {
  close: () => void;
  exit: () => void;
}

/** Props for `<DialogRow>`. Its auto, changed, reset, and error state come from the `<RowScope>` around it. */
export interface DialogRowProps extends PropertyMetricProps, DisableableProps {
  label: ReactNode;
  /** What the row shows of the value, on the button that opens the dialog. One
   *  line; a longer one is cut off with an ellipsis. */
  summary: ReactNode;
  /** The dialog's body. A function runs only while the dialog is open, as a
   *  component — it may use hooks — and is handed `close`. A disabled row makes the body
   *  inert. Native editors must read the read-only scope themselves. */
  children: ReactNode | ((close: () => void) => ReactNode);
  /** The dialog's heading. Defaults to `label`. */
  title?: ReactNode;
  /** Dialog footer. Defaults to a Done button, with Cancel before it where `onCancel` is given; `null` draws none. */
  footer?: ReactNode | null;
  /** The dialog opened. */
  onOpen?: () => void;
  /** The dialog closed by Done, by its body's `close`, or — with no `onCancel` — by Escape, the close button or a press
   *  outside it. Never while the row is disabled: then each of those closes it as a cancel. */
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
  // Held by its own props or any scope around it. A row held while its dialog is open keeps it open, takes no
  // edit in it and commits nothing: every way out closes it as a cancel.
  const { disabled: held, reason } = useDisabled({ disabled: own, disabledReason });
  const { readOnly, reason: readOnlyReason } = useReadOnly();
  const [session, setSession] = useState<DialogSession | null>(null);
  const [open, setOpen] = useState(false);
  const active = useRef<DialogSession | null>(null);
  const settlement = useLatest({ held, onDone, onCancel });
  useLayoutEffect(() => () => { active.current = null; }, []);

  const openDialog = (): void => {
    if (active.current) return;
    const settle = (dismiss: boolean): void => {
      if (active.current !== opening) return;
      active.current = null;
      setOpen(false);
      const { held, onDone, onCancel } = settlement.current;
      const callback = held || (dismiss && onCancel) ? onCancel : onDone;
      callback?.();
    };
    const opening: DialogSession = { close: () => settle(false), exit: () => settle(true) };
    active.current = opening;
    setSession(opening);
    setOpen(true);
    onOpen?.();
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
      <DialogTrigger summary={summary} onPress={openDialog} />
      {/* The row's hold reaches through the portal; Cancel and the close button stay live under it. */}
      <Unheld>
        <Dialog
          open={open}
          dismissable
          onOpenChange={(next) => { if (!next) session?.exit(); }}
          title={title ?? label}
          footer={
            footer === undefined ? (
              <>
                {onCancel && (
                  <Button variant="ghost" onClick={session?.exit}>
                    Cancel
                  </Button>
                )}
                <Button stance="confirm" onClick={session?.close} disabled={held} disabledReason={reason}>
                  Done
                </Button>
              </>
            ) : (
              footer === null ? undefined : <DialogRegion held={held} reason={reason}>{footer}</DialogRegion>
            )
          }
        >
          <DialogRegion held={held} reason={reason} className={s.dialogBody}>
            <ReadOnly when={readOnly} reason={readOnlyReason}>
              {typeof children === 'function' ? session && <DialogBody render={children} close={session.close} /> : children}
            </ReadOnly>
          </DialogRegion>
        </Dialog>
      </Unheld>
    </PropertyRow>
  );
}

function DialogRegion({ held, reason, className = s.dialogFooterRegion, children }: {
  held: boolean;
  reason: string | undefined;
  className?: string;
  children: ReactNode;
}) {
  const region = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = region.current;
    if (held && el?.contains(el.ownerDocument.activeElement)) {
      el.closest<HTMLElement>('[role="dialog"]')?.focus();
    }
    inertWhen(held)(el);
  }, [held]);
  return <div ref={region} className={className}><Disabled when={held} reason={reason}>{children}</Disabled></div>;
}

/** The button that opens the dialog, drawn inside the row so it reads the row's label and hold: named "Edit" and
 *  the row's label, and described by the summary it shows and by the reason it is held. Disabled, it opens nothing;
 *  with a reason it stays focusable and shows it. */
function DialogTrigger({ summary, onPress }: { summary: ReactNode; onPress: () => void }) {
  const field = useFieldControl();
  const hold = useNativeHold({ 'aria-describedby': field['aria-describedby'] }, { readOnly: false });
  const id = useId();
  const editId = `${id}-edit`;
  const summaryId = `${id}-summary`;
  const labelledBy = field['aria-labelledby'];
  return hold.wrap(
    <button
      type="button"
      className={s.dialogTrigger}
      aria-haspopup="dialog"
      aria-labelledby={labelledBy === undefined ? undefined : `${editId} ${labelledBy}`}
      aria-invalid={field['aria-invalid']}
      {...hold.attrs}
      // The label replaces the button's text as its name, so the value it shows comes back as its description.
      aria-describedby={describedBy(labelledBy === undefined ? undefined : summaryId, hold.attrs['aria-describedby'])}
      onClick={() => {
        if (hold.refuses) return;
        onPress();
      }}
    >
      <span id={editId} hidden>Edit</span>
      <span id={summaryId} className={s.dialogSummary}>{summary}</span>
      <span className={s.dialogGlyph} aria-hidden="true">
        …
      </span>
    </button>,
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
