import { type KeyboardEvent, useRef, useState } from 'react';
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

/** Whether `item`'s label can be edited in place under `props`; `locked` is whether it or a layer around it is. */
export function canRename(props: LayerListProps, item: LayerListItem, locked: boolean): boolean {
  return props.onRename !== undefined && !item.fixed && !locked && item.renamable !== false;
}

/**
 * A row's label, or the field renaming it while `renaming` holds. Enter or
 * leaving the field reports a changed, non-blank name; Escape drops it. Either
 * way focus goes back to the row. A `title` is only looked at: the label,
 * out of sight, still names the row.
 */
export function RowLabel({
  item,
  props,
  locked,
  renaming,
  setRenaming,
}: {
  item: LayerListItem;
  props: LayerListProps;
  locked: boolean;
  renaming: boolean;
  setRenaming: (on: boolean) => void;
}) {
  const held = useControlAccess().state !== 'enabled';
  const renamable = canRename(props, item, locked) && !held;
  if (renaming && renamable) return <RenameField item={item} props={props} close={() => setRenaming(false)} />;
  return (
    <span className={s.label} onDoubleClick={renamable ? () => setRenaming(true) : undefined}>
      {item.title == null ? item.label : (
        <>
          <span aria-hidden="true">{item.title}</span>
          <span className={s.name}>{item.label}</span>
        </>
      )}
    </span>
  );
}

function RenameField({ item, props, close }: { item: LayerListItem; props: LayerListProps; close: () => void }) {
  const [draft, setDraft] = useState(item.label);
  // An untouched draft is the label the field opened with, even after the label changes from outside.
  const [opened] = useState(item.label);
  // Enter and Escape close the field, and its removal can blur it again after.
  const closed = useRef(false);
  const finish = (commit: boolean, row: HTMLElement | null) => {
    if (closed.current) return;
    closed.current = true;
    close();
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
      className={s.rename}
      aria-label={`Rename ${item.label}`}
      value={draft}
      // The field opens on the user's own gesture, so taking focus is expected.
      autoFocus
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setDraft(e.target.value)}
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
