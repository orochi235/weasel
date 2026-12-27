import { useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import type { MenuController, MenuEntry } from '@weasel-js/menu';
import { inlineDirection } from '../../useRovingTabIndex';
import { imeKey } from '@weasel-js/ui-input';
import { useLatest } from '@weasel-js/react';
import { MenuRow, rowTip } from './MenuRow';
import { RowTip } from '../Tree/RowTip';
import { menuFieldId } from './MenuValue';
import { editsColor } from './MenuColorValue';
import { revealInBox } from '../../revealInBox';
import { MENU_FIELD } from './menuParts';
import { byIdNear, menuTriggerName } from './menuDom';
import s from './Menu.module.css';
import { useOverlayMark } from '../../overlays/overlayOwner';

/** One level of the open menu, positioned in the viewport. */
export function MenuPanel(props: {
  controller: MenuController; level: number; entries: readonly MenuEntry[];
  highlight: number | null; childOpen: boolean; idBase: string;
  /** The row a submenu hangs from. */
  labelledBy?: string;
  label?: string;
  labelElement?: Element;
  dir?: 'ltr' | 'rtl';
  /** A release over a row from this pointer presses it. Read at the event, never rendered from. */
  releasePointer: { readonly current: number | null };
  close(): void;
  register(el: HTMLElement | null): void;
  /** Where the panel files its answer to the controller's `onEdit` for its level. */
  editors: Map<number, (index: number) => void>;
}) {
  const overlayMark = useOverlayMark();
  const { controller: c, level, entries, highlight, idBase, editors } = props;
  const ref = useRef<HTMLDivElement>(null);
  // The key of the color row whose picker is open.
  const [picking, setPicking] = useState<string | null>(null);
  // The side its picker opens on: the menu's direction, as a submenu's is, not React Aria's locale.
  const [pickerDir, setPickerDir] = useState<'ltr' | 'rtl'>('ltr');
  // What Enter, Space, a click or a release does to a value row: focus its field or open its picker. False for any other row.
  const activate = (i: number): boolean => {
    const at = entries[i];
    if ((at?.kind === 'number' || at?.kind === 'text') && !at.disabled) {
      byIdNear(ref.current, menuFieldId(`${idBase}-${level}-${i}`))?.focus();
      return true;
    }
    if (at?.kind !== 'color') return false;
    if (editsColor(at)) {
      setPickerDir(props.dir ?? (ref.current ? inlineDirection(ref.current) : 'ltr'));
      setPicking((was) => (was === at.key ? null : at.key));
    }
    return true;
  };

  const activateNow = useLatest(activate);
  useLayoutEffect(() => {
    editors.set(level, (i) => activateNow.current(i));
    return () => { editors.delete(level); };
  }, [editors, level, activateNow]);

  // The picker goes once the menu moves on; a highlight cleared by the pointer leaving for the picker keeps it.
  const highlightKey = highlight == null ? null : entries[highlight]?.key ?? null;
  if (picking !== null && (
    props.childOpen || (highlightKey !== null && highlightKey !== picking)
    || !entries.some((entry) => entry.key === picking && entry.kind === 'color' && editsColor(entry))
  )) setPicking(null);

  useLayoutEffect(() => {
    const row = highlight == null ? null : byIdNear(ref.current, `${idBase}-${level}-${highlight}`);
    if (row && ref.current) revealInBox(row, ref.current);
  }, [entries, highlight, idBase, level]);

  const { labelledBy, label, labelElement } = props;
  useLayoutEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    if (labelElement && labelElement.getRootNode() !== panel.getRootNode()) {
      panel.removeAttribute('aria-labelledby');
      const name = menuTriggerName(labelElement);
      if (name) panel.setAttribute('aria-label', name);
      else panel.removeAttribute('aria-label');
    } else {
      if (labelledBy) panel.setAttribute('aria-labelledby', labelledBy);
      else panel.removeAttribute('aria-labelledby');
      if (label) panel.setAttribute('aria-label', label);
      else panel.removeAttribute('aria-label');
    }
  });

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => panelKey(e, c, props.dir, (target) => {
    const row = target.closest('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]');
    const index = entries.findIndex((_, i) => row?.id === `${idBase}-${level}-${i}`);
    if (index >= 0) c.hover(level, index);
  });

  const escapedFocus = useEscapedFocus();
  const highlightId = highlight == null ? '' : `${idBase}-${level}-${highlight}`;

  return (
    <div
      ref={(el) => { ref.current = el; props.register(el); }}
      id={`${idBase}-panel-${level}`}
      role="menu"
      dir={props.dir}
      {...overlayMark}
      // Opened from inside a React Aria modal, it is neither inert nor outside its focus trap or its press.
      data-react-aria-top-layer=""
      tabIndex={-1}
      className={s.panel}
      aria-activedescendant={highlight == null ? undefined : `${idBase}-${level}-${highlight}`}
      {...escapedFocus}
      onKeyDown={onKeyDown}
      onPointerLeave={() => c.hover(level, null)}
      onPointerMove={(e) => { if (e.target === e.currentTarget) c.hover(level, null, { x: e.clientX, y: e.clientY }); }}
      onContextMenu={(e) => {
        e.stopPropagation();
        // A row's field, and a picker a row portals out of the panel, keep the browser's menu, for cut, copy, and paste.
        if (e.currentTarget.contains(e.target as Node) && !(e.target as Element).closest?.(MENU_FIELD)) e.preventDefault();
      }}
    >
      {entries.map((entry, i) => (
        <MenuRow
          key={entry.key}
          entry={entry}
          controller={c}
          id={`${idBase}-${level}-${i}`}
          highlighted={highlight === i}
          expanded={highlight === i && props.childOpen}
          controls={`${idBase}-panel-${level + 1}`}
          onHover={(e) => c.hover(level, i, { x: e.clientX, y: e.clientY })}
          onPress={() => { c.press(level, i); activate(i); }}
          picking={picking === entry.key}
          pickerDir={pickerDir}
          onPickerRect={(rect) => c.setRowChild?.(level, rect)}
          // Over the picker of the highlighted row, as over that row; a picker kept open past the pointer leaving the
          // panel leaves the cleared highlight alone.
          onPickerPointer={() => { if (c.stack()[level] === i) c.hover(level, i); }}
          onPicked={() => setPicking(null)}
          onLeave={props.close}
          releasePointer={props.releasePointer}
        />
      ))}
      <RowTip
        rowId={highlightId}
        // Found from the panel, which may be in a shadow root or another document.
        el={{ get current() { return byIdNear(ref.current, highlightId); } }}
        // Once the row's submenu is open the tip would cover it.
        why={highlight == null || props.childOpen ? undefined : rowTip(entries[highlight])}
      />
    </div>
  );
}

/** Gives the panel the focus a field in it drops on Escape: a number field ending its typing keeps the key, and only
 *  blurs. */
function useEscapedFocus() {
  const escaping = useRef(false);
  return {
    onKeyDownCapture: (e: KeyboardEvent<HTMLDivElement>): void => {
      escaping.current = e.key === 'Escape' && !imeKey(e.nativeEvent) && e.currentTarget.contains(e.target as Node);
    },
    onBlur: (e: FocusEvent<HTMLDivElement>): void => {
      const back = escaping.current && e.relatedTarget === null;
      escaping.current = false;
      if (back) e.currentTarget.focus();
    },
  };
}

/** A key pressed in a panel. Every key stops here, so Shift+F10 or the ContextMenu key inside a menu never
 *  reaches the canvas; a key held with Ctrl, Meta or Alt is a command, not typeahead. */
function panelKey(e: KeyboardEvent<HTMLDivElement>, c: MenuController, dir: 'ltr' | 'rtl' | undefined, highlightRow: (el: Element) => void): void {
  e.stopPropagation();
  // A key typed into a row's field is the field's; Enter, Escape, and Tab, which end the edit, give focus back. Enter
  // or Tab in a picker a row portals out of the panel stays there: Enter may be opening the system's color dialog.
  const target = e.target as Element;
  const own = e.currentTarget.contains(target);
  if (!own || target.closest?.(MENU_FIELD)) {
    const ends = e.key === 'Escape' || (own && (e.key === 'Enter' || e.key === 'Tab'));
    if (!ends || imeKey(e.nativeEvent)) return;
    e.currentTarget.focus();
    // Tab ends the edit and then does what it does on the panel: closes the menu.
    if (e.key === 'Tab') {
      e.preventDefault();
      c.key('Tab', dir ?? inlineDirection(e.currentTarget));
    }
    return;
  }
  // A key an input method is composing with is its own, as in a field.
  if (imeKey(e.nativeEvent)) return;
  // AltGr, which types letters on many layouts, reports itself as Ctrl and Alt on Windows.
  if ((e.ctrlKey || e.metaKey || e.altKey) && !e.getModifierState('AltGraph')) return;
  if (target !== e.currentTarget) {
    highlightRow(target);
    e.currentTarget.focus();
  }
  if (c.key(e.key, dir ?? inlineDirection(e.currentTarget), e.repeat)) e.preventDefault();
}
