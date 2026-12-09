import { isDev, useLatest } from '@weasel-js/react';
import { DialogRow, type DialogRowProps } from '@weasel-js/ui/components/Properties';
import { type ReactNode, useRef, useState } from 'react';

/** Props for {@link DraftDialogRow}: a `DialogRow`'s, with the value its body edits. */
export interface DraftDialogRowProps
  extends Omit<DialogRowProps, 'children' | 'onOpen' | 'onDone' | 'onCancel'> {
  value: unknown;
  setValue: (value: unknown) => void;
  /** The body shows the value and writes none, as a disabled row's: Done writes nothing. */
  readOnly?: boolean;
  /** Turns the draft into the value Done writes. Runs once at Done, and only on a draft that was edited. */
  commit?: (draft: unknown) => unknown;
  /** The dialog's body, editing `value` as a draft; `update` folds into the latest draft. */
  children: (
    value: unknown,
    setValue: (value: unknown) => void,
    update: (fn: (value: unknown) => unknown) => void,
  ) => ReactNode;
}

const lateWrite = (label: ReactNode): string =>
  `[labkit] the dialog for ${typeof label === 'string' ? `"${label}"` : 'a row'} had closed, so a write ` +
  'from its body was dropped. A dialog body should write each edit into the draft as it is made, not when it closes.';

/**
 * A dialog row whose body edits a draft: Done writes it, once, and Cancel or
 * Escape drops it. So an edit made in the dialog is one undo step, and the
 * states a body passes through on the way are never written. A disabled row
 * takes no edit and writes nothing at Done, and neither does a read-only one.
 */
export function DraftDialogRow({
  value,
  setValue,
  readOnly = false,
  commit,
  children,
  ...row
}: DraftDialogRowProps) {
  const held = row.disabled === true || readOnly;
  const [draft, setDraft] = useState<{ value: unknown } | null>(null);
  // Which opening is live, 0 while closed: a body's write lands only in the draft of the opening that drew it.
  const live = useRef(0);
  const openings = useRef(0);
  const closed = (): void => {
    live.current = 0;
    setDraft(null);
  };
  // A body may write after an await: it reads the row as it is then, not as the render that drew it.
  const now = useLatest({ value, held });
  const writer =
    (opening: number) =>
    (fn: (prev: unknown) => unknown): void => {
      if (opening !== 0 && live.current === opening) {
        if (!now.current.held)
          setDraft((prev) => ({ value: fn(prev === null ? now.current.value : prev.value) }));
      } else if (isDev()) console.warn(lateWrite(row.label));
    };
  return (
    <DialogRow
      {...row}
      onOpen={() => {
        openings.current += 1;
        live.current = openings.current;
        setDraft(null);
      }}
      onDone={() => {
        if (draft !== null && !held) setValue(commit ? commit(draft.value) : draft.value);
        closed();
      }}
      onCancel={closed}
    >
      {() => {
        // Read as the body draws, after `onOpen`, which need not draw this row again.
        const write = writer(live.current);
        return children(draft === null ? value : draft.value, (next) => write(() => next), write);
      }}
    </DialogRow>
  );
}
