import { Fragment, useRef } from 'react';
import type { MenuEntry } from '@weasel-js/menu';
import { Caret } from '../Caret';
import type { DisableableProps } from '../Disabled';
import { MenuButton } from '../MenuButton';
import { pathTo, treeOf } from './pathTree';
import s from './PathPicker.module.css';

/** One place a {@link PathPicker} goes to. */
export interface PathPickerItem<T extends string = string> {
  value: T;
  label: string;
  /** The `value` of the place it is in. One that names no item leaves it at the top. */
  parent?: T;
}

/** Props for {@link PathPicker}. */
export interface PathPickerProps<T extends string = string> extends DisableableProps {
  /** What is being picked, for the group of buttons: `Place`. */
  'aria-label': string;
  /** Every place there is, in the order the list shows those side by side. */
  items: readonly PathPickerItem<T>[];
  /** The place the reader is at. */
  value: T;
  onChange: (value: T) => void;
  /** What the list says at the end of a place's row: `2 set here`. Asked as the list opens. */
  note?: (value: T) => string | undefined;
  className?: string;
}

/**
 * Where the reader is in a tree of places, as the path down to it, and a way to go to any other. Each place on the way
 * is a button that goes there; the last opens the whole tree as a list, each place a step in from the one it is in.
 */
export function PathPicker<T extends string = string>({ 'aria-label': label, items, value, onChange, note, className, disabled, disabledReason }: PathPickerProps<T>) {
  const here = useRef<HTMLButtonElement>(null);
  const path = pathTo(items, value);
  const above = path.slice(0, -1);
  const entries = (): MenuEntry[] => treeOf(items).map(({ item, depth }): MenuEntry => {
    const said = note?.(item.value);
    return {
      kind: 'item', key: item.value, label: item.label, depth,
      ...(said ? { shortcut: said } : {}),
      ...(item.value === value ? { current: true } : {}),
      run: () => { if (item.value !== value) onChange(item.value); },
    };
  });
  return (
    <div role="group" aria-label={label} className={className ? `${s.path} ${className}` : s.path}>
      {above.map((item) => (
        <Fragment key={item.value}>
          <button type="button" className={s.above} disabled={disabled}
            onClick={() => {
              // The button leaves the path as the reader arrives there, and the one for where they are stays.
              here.current?.focus();
              onChange(item.value);
            }}>
            {item.label}
          </button>
          <Caret className={s.into} />
        </Fragment>
      ))}
      <MenuButton ref={here} className={s.here} current label={path.at(-1)?.label ?? value} entries={entries} disabled={disabled} disabledReason={disabledReason} />
    </div>
  );
}
