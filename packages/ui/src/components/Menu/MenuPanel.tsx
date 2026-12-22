import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { MenuController, MenuEntry } from '@weasel-js/menu';
import { inlineDirection } from '../../useRovingTabIndex';
import { imeKey } from '@weasel-js/ui-input';
import { useLatest } from '@weasel-js/react';
import { MenuRow, rowTipText } from './MenuRow';
import { RowTip } from '../Tree/RowTip';
import { menuFieldId } from './MenuValue';
import { editsColor } from './MenuColorValue';
import { revealInBox } from '../../revealInBox';
import { MENU_FIELD } from './menuParts';
import { byIdNear, navigateMenuLink } from './menuDom';
import s from './Menu.module.css';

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
  const { controller: c, level, entries, highlight, idBase, editors } = props;
  const ref = useRef<HTMLDivElement>(null);
  // The key of the color row whose picker is open.
  const [picking, setPicking] = useState<string | null>(null);
  // What Enter, Space, a click or a release does to a value row: focus its field or open its picker. False for any other row.
  const activate = (i: number): boolean => {
    const at = entries[i];
    if ((at?.kind === 'number' || at?.kind === 'text') && !at.disabled) {
      byIdNear(ref.current, menuFieldId(`${idBase}-${level}-${i}`))?.focus();
      return true;
    }
    if (at?.kind !== 'color') return false;
    if (editsColor(at)) setPicking((was) => (was === at.key ? null : at.key));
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
  }, [highlight, idBase, level]);

  const { labelledBy, label, labelElement } = props;
  useLayoutEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    if (labelElement && labelElement.getRootNode() !== panel.getRootNode()) {
      panel.removeAttribute('aria-labelledby');
      const name = labelElement.getAttribute('aria-label') || labelElement.textContent?.trim();
      if (name) panel.setAttribute('aria-label', name);
      else panel.removeAttribute('aria-label');
    } else {
      if (labelledBy) panel.setAttribute('aria-labelledby', labelledBy);
      else panel.removeAttribute('aria-labelledby');
      if (label) panel.setAttribute('aria-label', label);
      else panel.removeAttribute('aria-label');
    }
  });

  const onKeyDown = (e: KeyboardEvent) => panelKey(e, c, () => ref.current?.focus(), props.dir);

  return (
    <div
      ref={(el) => { ref.current = el; props.register(el); }}
      id={`${idBase}-panel-${level}`}
      role="menu"
      dir={props.dir}
      data-weasel-overlay=""
      tabIndex={-1}
      className={s.panel}
      aria-activedescendant={highlight == null ? undefined : `${idBase}-${level}-${highlight}`}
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
          onPicked={() => setPicking(null)}
          onLeave={props.close}
          onRelease={(modified, pointerId) => {
            if (props.releasePointer.current !== pointerId) return;
            if (modified && entry.kind === 'item' && entry.href !== undefined) {
              if (ref.current) navigateMenuLink(ref.current, entry.href, true);
              props.close();
            } else {
              c.press(level, i);
              activate(i);
            }
          }}
        />
      ))}
      <RowTip
        rowId={highlight == null ? '' : `${idBase}-${level}-${highlight}`}
        why={highlight == null ? undefined : rowTipText(entries[highlight])}
      />
    </div>
  );
}

/** A key pressed in a panel. Every key stops here, so Shift+F10 or the ContextMenu key inside a menu never
 *  reaches the canvas; a key held with Ctrl, Meta or Alt is a command, not typeahead. `refocus` gives the panel focus. */
function panelKey(e: KeyboardEvent, c: MenuController, refocus: () => void, dir: 'ltr' | 'rtl' | undefined): void {
  e.stopPropagation();
  // A key typed into a row's field is the field's; Enter, Escape, and Tab, which end the edit, give focus back. Enter
  // or Tab in a picker a row portals out of the panel stays there: Enter may be opening the system's color dialog.
  if (e.target !== e.currentTarget) {
    const own = e.currentTarget.contains(e.target as Node);
    const ends = e.key === 'Escape' || (own && (e.key === 'Enter' || e.key === 'Tab'));
    if (!ends || imeKey(e.nativeEvent)) return;
    refocus();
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
  if (c.key(e.key, dir ?? inlineDirection(e.currentTarget))) e.preventDefault();
}
