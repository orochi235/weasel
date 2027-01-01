import { isDev, useLatest } from '@weasel-js/react';
import { useControlAccess } from '@weasel-js/ui/components/Disabled';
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
  /** Whether the leaf is unpinned, which the body drafts as it does the value. */
  auto?: boolean;
  /** Unpins the leaf or pins it: Done calls it with the body's drafted choice where that differs from `auto`. */
  setAuto?: (next: boolean) => void;
  /** The dialog's body, editing `value` as a draft; `update` folds into the latest draft, and `drafted` holds
   *  whether the leaf is unpinned as the body has drafted it. */
  children: (
    value: unknown,
    setValue: (value: unknown) => void,
    update: (fn: (value: unknown) => unknown) => void,
    drafted: { auto: boolean; setAuto: (next: boolean) => void },
  ) => ReactNode;
}

/** What an opening's body has drafted: the value where it wrote one, and the auto choice where it made one. */
interface Draft {
  value?: { value: unknown };
  auto?: boolean;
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
  auto = false,
  setAuto,
  children,
  ...row
}: DraftDialogRowProps) {
  const held = useControlAccess({ disabled: row.disabled, readOnly }).state !== 'enabled';
  const [draft, setDraft] = useState<Draft>({});
  // Which opening is live, 0 while closed: a body's write lands only in the draft of the opening that drew it.
  const live = useRef(0);
  const openings = useRef(0);
  const closed = (): void => {
    live.current = 0;
    setDraft({});
  };
  // A body may write after an await: it reads the row as it is then, not as the render that drew it.
  const now = useLatest({ value, held });
  const drafter =
    (opening: number) =>
    (fn: (prev: Draft) => Draft): void => {
      if (opening !== 0 && live.current === opening) {
        if (!now.current.held) setDraft(fn);
      } else if (isDev()) console.warn(lateWrite(row.label));
    };
  return (
    <DialogRow
      {...row}
      onOpen={() => {
        openings.current += 1;
        live.current = openings.current;
        setDraft({});
      }}
      onDone={() => {
        if (!now.current.held) done(draft, auto, { setValue, commit, setAuto });
        closed();
      }}
      onCancel={closed}
    >
      {() => {
        // Read as the body draws, after `onOpen`, which need not draw this row again.
        const write = drafter(live.current);
        const update = (fn: (prev: unknown) => unknown): void =>
          write((prev) => ({
            ...prev,
            value: { value: fn(prev.value === undefined ? now.current.value : prev.value.value) },
          }));
        return children(
          draft.value === undefined ? value : draft.value.value,
          (next) => update(() => next),
          update,
          {
            auto: draft.auto ?? auto,
            setAuto: (next) => write((prev) => ({ ...prev, auto: next })),
          },
        );
      }}
    </DialogRow>
  );
}

/** Writes what an opening drafted. An unpinned leaf's value is written before it is unpinned, and a pinned one's
 *  after, so a value edit does not pin again a leaf the body unpinned. */
function done(
  draft: Draft,
  auto: boolean,
  { setValue, commit, setAuto }: Pick<DraftDialogRowProps, 'setValue' | 'commit' | 'setAuto'>,
): void {
  const chosen = draft.auto;
  const pin =
    chosen !== undefined && chosen !== auto && setAuto ? () => setAuto(chosen) : undefined;
  const held = draft.value;
  const write = held && (() => setValue(commit ? commit(held.value) : held.value));
  if (chosen === false) pin?.();
  write?.();
  if (chosen === true) pin?.();
}
