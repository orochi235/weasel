import { type KeyboardEvent, useLayoutEffect, useRef } from 'react';
import { imeKey } from '@weasel-js/ui-input';
import { useControlAccess } from '../Disabled';
import { useNativeHold } from '../Disabled/nativeHold';
import type { LayerListItem, LayerListProps } from './layerListProps';
import { reportToggle } from './layerSolo';
import s from './LayerList.module.css';
import { icon } from '../../icons.gen';
import { Icon } from '../Icon/Icon';

// Keeps a press, a double-click, or a context menu in the rename field the field's own: a right-click there wants the
// browser's text menu, not the row's.
const stop = (e: { stopPropagation(): void }) => e.stopPropagation();

/** An open rename, held by the list, since a layer moved to another parent draws a new row, and a new field in it. */
export interface RenameSession {
  readonly id: string;
  readonly draft: string;
  /** The label the field opened with. A draft still equal to it is untouched, even after the label changes from outside. */
  readonly opened: string;
  /** What the last field drawn had selected as it left, for the next to take up. */
  readonly selection: { current: readonly [start: number, end: number, direction: 'forward' | 'backward' | 'none'] | null };
}

/** The rename a list has open, if any, and how its rows change it. */
export interface Renaming {
  session: RenameSession | null;
  open(item: LayerListItem): void;
  edit(draft: string): void;
  close(): void;
}

/** Whether `item`'s label can be edited in place under `props`; `locked` is whether it or a layer around it is. */
export function canRename(props: LayerListProps, item: LayerListItem, locked: boolean): boolean {
  return props.onRename !== undefined && !item.fixed && !locked && item.renamable !== false;
}

/**
 * A row's label, or the field renaming it while `renaming` is of this row. Enter or
 * leaving the field reports a changed, non-blank name; Escape drops it. Either
 * way focus goes back to the row. A `title` is only looked at: the label,
 * out of sight, still names the row.
 */
export function RowLabel({
  item,
  props,
  locked,
  renaming,
}: {
  item: LayerListItem;
  props: LayerListProps;
  locked: boolean;
  renaming: Renaming;
}) {
  const held = useControlAccess().state !== 'enabled';
  const renamable = canRename(props, item, locked) && !held;
  const { session } = renaming;
  if (session?.id === item.id && renamable) return <RenameField item={item} props={props} session={session} renaming={renaming} />;
  return (
    <span className={s.label} onDoubleClick={renamable ? () => renaming.open(item) : undefined}>
      {item.title == null ? item.label : (
        <>
          <span aria-hidden="true">{item.title}</span>
          <span className={s.name}>{item.label}</span>
        </>
      )}
    </span>
  );
}

function RenameField({ item, props, session, renaming }: {
  item: LayerListItem;
  props: LayerListProps;
  session: RenameSession;
  renaming: Renaming;
}) {
  const { draft, opened, selection } = session;
  const input = useRef<HTMLInputElement>(null);
  // Enter and Escape close the field, and its removal, which ends no rename itself, can blur it after.
  const closed = useRef(false);
  // The field opens on the user's own gesture, so taking focus is expected.
  useLayoutEffect(() => {
    const el = input.current!;
    closed.current = false;
    el.focus();
    if (selection.current) el.setSelectionRange(...selection.current);
    else el.select();
    return () => {
      closed.current = true;
      selection.current = [el.selectionStart ?? 0, el.selectionEnd ?? 0, el.selectionDirection ?? 'none'];
    };
  }, [selection]);
  const finish = (commit: boolean, row: HTMLElement | null) => {
    if (closed.current) return;
    closed.current = true;
    renaming.close();
    const name = draft.trim();
    if (commit && draft !== opened && name !== '' && name !== item.label) props.onRename?.(item.id, name);
    row?.focus();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if ((e.key !== 'Enter' && e.key !== 'Escape') || imeKey(e.nativeEvent)) return;
    e.preventDefault();
    finish(e.key === 'Enter', e.currentTarget.closest<HTMLElement>('[role="row"], [role="treeitem"]'));
  };
  return (
    <input
      ref={input}
      className={s.rename}
      aria-label={`Rename ${item.label}`}
      value={draft}
      onChange={(e) => renaming.edit(e.target.value)}
      onKeyDown={onKeyDown}
      onPointerDown={stop}
      onDoubleClick={stop}
      onContextMenu={stop}
      onBlur={() => finish(true, null)}
    />
  );
}

/** The lock toggle on a layer that is not fixed, when the list has `onLockChange`. */
export function LockToggle({ item, props }: { item: LayerListItem; props: LayerListProps }) {
  const hold = useNativeHold({}, { readonlyRole: false, changes: true });
  const { onLockChange } = hold.callbacks({ onLockChange: props.onLockChange });
  if (!onLockChange) return null;
  if (item.fixed) return <span className={s.lockToggle} />;
  const locked = item.locked === true;
  return hold.wrap(
    <button
      type="button"
      className={s.lockToggle}
      aria-label={`Lock ${item.label}`}
      aria-pressed={locked}
      {...hold.attrs}
      onClick={(e) => reportToggle(props.items, item.id, 'locked', { on: !locked, alt: e.altKey }, onLockChange)}
    >
      <Icon name={icon(locked ? 'lock' : 'unlock')} size={12} />
    </button>,
  );
}
