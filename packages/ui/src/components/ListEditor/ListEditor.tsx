import { useMemo, type KeyboardEvent, type ReactNode } from 'react';
import { dropSide, imeKey } from '@weasel-js/ui-input';
import type { ReorderDragState } from '../../useReorderDragList';
import { Button, CLOSE_BUTTON_PROPS } from '../Button';
import { ReorderHandle } from '../ReorderHandle/ReorderHandle';
import f from '../Field/Field.module.css';
import { AddEntry, type ListEntryKind } from './AddEntry';
import { useEntryDraft } from './entryDraft';
import { useEntryIds } from '../../entryIds';
import { type PendingFocus, useEntryMoves, useListFocus } from './listEntries';
import { useListEdits } from './listEdits';
import s from './ListEditor.module.css';
import { holdScope, useControlAccess, type HoldProps } from '../Disabled';
import { useHeldCallbacks } from '../Disabled/heldCallbacks';

export type { ListEntryKind };

/** Props for {@link ListEditor}. Disabled or read-only, no entry is typed in, added, moved, or removed, and a
 *  `renderEntry`'s controls read the scope. */
export interface ListEditorProps<T = string> extends HoldProps {
  value: readonly T[];
  /** Every edit, add, removal and move, with the whole list. A text entry is written like any typed field: on
   *  blur or Enter, or once typing rests where it settles when idle. An empty one stays until it is removed. */
  onChange: (next: T[]) => void;
  /** Draws one entry's control, named `name` for assistive tech. Without it
   *  the entries are strings, each a text field. */
  renderEntry?: (entry: T, set: (next: T) => void, name: string, index: number,
    edit: (change: (rows: readonly T[], at: number) => T, preview?: (rows: readonly T[]) => void) => void) => ReactNode;
  /** What an added entry starts as. Several kinds make the add button a menu of them, each by its
   *  label, which Enter in a text entry opens too. */
  newEntry?: (() => T) | readonly ListEntryKind<T>[];
  /** Entries can be moved: each has a handle to drag, and Alt+Up / Alt+Down anywhere in an entry moves it. */
  reorder?: boolean;
  /** Entries cannot be removed at this many. */
  minItems?: number;
  /** Entries cannot be added at this many. */
  maxItems?: number;
  /** A text entry commits once typing rests, as well as on blur or Enter. Defaults to the
   *  `typing.settleWhenIdle` kit setting. */
  settleWhenIdle?: boolean;
  /** Receives changes as text entries are typed, in addition to settled changes. */
  onInput?: (next: readonly T[]) => void;
  inputWaitMs?: number;
  onCancel?: () => void;
  /** Shown in an empty entry. */
  placeholder?: string;
  /** The most characters a text entry takes, counted as an `<input>`'s `maxLength` counts them. */
  maxLength?: number;
  /** The text entries take no typing, and can still be read, added, moved, and removed. `readOnly` holds the whole
   *  list. */
  entryReadOnly?: boolean;
  /** Shown in place of the entries when there are none. */
  empty?: string;
  /** Text of the add button. */
  addLabel?: string;
  /** Whether the text field of the entry at `index` takes no typing. The entry can still be removed. */
  entryDisabled?: (index: number) => boolean;
  /** Names the list for assistive tech; each entry is named from it. */
  'aria-label'?: string;
  className?: string;
}

/** {@link ListEditorProps} for entries that are not strings, which have to be drawn and made. */
export type ItemListEditorProps<T> = ListEditorProps<T> &
  Required<Pick<ListEditorProps<T>, 'renderEntry' | 'newEntry'>>;

// The overloads leave `newEntry` out only for a list of strings.
function kindsOf<T>(newEntry: ListEditorProps<T>['newEntry'], label: string): readonly ListEntryKind<T>[] {
  if (typeof newEntry === 'function') return [{ label, make: newEntry }];
  return newEntry ?? [{ label, make: () => '' as T }];
}

/** Marks the entry being dragged, and the edge of the one a drop would land against. */
function dropAttrs(i: number, count: number, { targetIndex, draggedIds }: ReorderDragState) {
  const side = dropSide(targetIndex, i, count);
  return {
    'data-drop-before': side === 'before' ? '' : undefined,
    'data-drop-after': side === 'after' ? '' : undefined,
    'data-dragging': draggedIds?.includes(String(i)) ? '' : undefined,
  };
}

/**
 * An editable list: one control per entry, a remove button beside each, and
 * an add button under them. Entries are strings in text fields unless
 * `renderEntry` draws them. A text field holds what is typed until blur,
 * Enter or a rest, like any typed field; Enter adds an entry after it, chosen
 * from the add menu where there are several kinds, and Backspace in an empty
 * one removes it. With `reorder`, entries move by
 * their handles or Alt+Up / Alt+Down.
 */
export function ListEditor(props: ListEditorProps): ReactNode;
export function ListEditor<T>(props: ItemListEditorProps<T>): ReactNode;
export function ListEditor<T>({
  value,
  onChange: report,
  placeholder,
  empty = 'None',
  addLabel = 'Add',
  'aria-label': ariaLabel,
  className,
  renderEntry,
  newEntry,
  reorder = false,
  minItems = 0,
  maxItems = Infinity,
  maxLength,
  entryReadOnly = false,
  entryDisabled,
  settleWhenIdle,
  onInput: preview,
  inputWaitMs,
  onCancel: cancel,
  ...hold
}: ListEditorProps<T>) {
  const access = useControlAccess(hold);
  const disabled = access.state !== 'enabled';
  const { onChange, onInput, onCancel } = useHeldCallbacks(access)({ onChange: report, onInput: preview, onCancel: cancel });
  const kinds = useMemo(() => kindsOf(newEntry, addLabel), [newEntry, addLabel]);
  const { entries: held, write } = useEntryIds<T, PendingFocus>(value, onChange);
  const { ids } = held;
  const focus = useListFocus(held.focus);
  const entries = useEntryDraft(held, write, { settleWhenIdle, held: disabled || entryReadOnly, onInput, inputWaitMs, onCancel });
  const list = entries.typed;

  const { insert, remove, edit, menu } = useListEdits({ entries: held, write, draft: entries, focus, canAdd: !disabled && value.length < maxItems, canRemove: !disabled && value.length > minItems });
  const { drag, move } = useEntryMoves(list, ids, entries.write, focus, reorder && !disabled);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>, at: number): void => {
    if (imeKey(e.nativeEvent)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (kinds.length > 1) menu.openAfter(at);
      else if (kinds[0]) insert(at + 1, kinds[0].make);
      else entries.settle();
    } else if (e.key === 'Backspace' && entries.shown(at) === '') {
      e.preventDefault();
      remove(at);
    } else entries.keyDown(e);
  };
  const name = (i: number): string => `${ariaLabel ?? 'Entry'} ${i + 1}`;

  return holdScope(hold, (
    <div className={[s.editor, className].filter(Boolean).join(' ')} role="group" aria-label={ariaLabel}>
      {value.length === 0 ? (
        <div className={s.empty}>{empty}</div>
      ) : (
        // Safari drops the implicit role of a list drawn without markers.
        <ul className={s.list} role="list" ref={drag.containerProps.ref}>
          {value.map((entry, i) => (
            <li
              key={ids[i]}
              className={s.entry}
              {...dropAttrs(i, value.length, drag.state)}
              onKeyDown={(e) => move(e, i)}
            >
              {reorder && (
                <ReorderHandle
                  className={s.handle}
                  label={name(i)}
                  disabled={disabled}
                  disabledReason={access.reason}
                  ancestorNudges
                  ref={(el) => {
                    focus.handles.current[i] = el;
                  }}
                  onPointerDown={drag.rowProps(String(i), i).onPointerDown}
                />
              )}
              {renderEntry ? (
                <div className={s.control}>{renderEntry(entry, (next) => edit(ids[i]!, () => next), name(i), i, (change, preview) => edit(ids[i]!, change, preview))}</div>
              ) : (
                <input
                  ref={(el) => {
                    focus.inputs.current[i] = el;
                  }}
                  type="text"
                  className={`${f.frame} ${s.input}`}
                  aria-label={name(i)}
                  value={entries.shown(i)}
                  placeholder={placeholder}
                  maxLength={maxLength}
                  disabled={(disabled && !access.reachable) || entryDisabled?.(i) === true}
                  readOnly={disabled || entryReadOnly} aria-disabled={access.state === 'disabled' || undefined}
                  onFocus={() => entries.focus(i)}
                  onChange={(e) => entries.type(i, e.target.value)}
                  onBlur={entries.settle}
                  onKeyDown={(e) => onKeyDown(e, i)}
                />
              )}
              <span className={s.remove}>
                <Button {...CLOSE_BUTTON_PROPS}
                  ref={(el) => { focus.removes.current[i] = el; }}
                  aria-label={`Remove ${name(i)}`}
                  disabled={disabled || value.length <= minItems}
                  disabledReason={access.reason}
                  onClick={() => remove(i)}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className={s.actions}>
        <AddEntry
          kinds={kinds}
          label={addLabel}
          disabled={disabled || value.length >= maxItems}
          disabledReason={access.reason}
          onAdd={menu.add}
          onMenuClose={menu.closed}
          addRef={focus.add}
        />
      </div>
    </div>
  ));
}
