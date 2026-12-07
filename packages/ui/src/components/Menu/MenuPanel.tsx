import { useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import type { MenuController, MenuEntry, MenuSide, MenuRect } from '@weasel-js/menu';
import { placeMenu, placeMenuUnder, placeSubmenu } from '@weasel-js/menu';
import { inlineDirection } from '../../useRovingTabIndex';
import { imeKey } from '@weasel-js/ui-input';
import { useLatest, watchResize } from '@weasel-js/react';
import { blockFrame, clientToBlock, containingBlock } from '../../overlays/blockFrame';
import { MenuRow, rowTipText } from './MenuRow';
import { RowTip } from '../Tree/RowTip';
import { menuFieldId } from './MenuValue';
import { editsColor } from './MenuColorValue';
import { revealInBox } from '../../revealInBox';
import { MENU_FIELD } from './menuParts';
import { byIdNear, viewOf } from './menuDom';
import s from './Menu.module.css';

/** One level of the open menu, positioned in the viewport. */
export function MenuPanel(props: {
  controller: MenuController; level: number; entries: readonly MenuEntry[];
  highlight: number | null; childOpen: boolean; idBase: string;
  /** The row a submenu hangs from. */
  labelledBy?: string;
  anchor: PanelAnchor;
  parentRow: () => MenuRect | null;
  focus: boolean;
  /** While true, a pointerup over a row presses it. Read at the event, never rendered from. */
  releaseRuns: { readonly current: boolean };
  close(): void;
  register(el: HTMLElement | null): void;
  /** Where the panel files its answer to the controller's `onEdit` for its level. */
  editors: Map<number, (index: number) => void>;
}) {
  const { controller: c, level, entries, highlight, idBase, parentRow, anchor, focus, editors } = props;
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

  usePlacement(ref, c, level, anchor, parentRow, idBase);
  const activateNow = useLatest(activate);
  useLayoutEffect(() => {
    editors.set(level, (i) => activateNow.current(i));
    return () => { editors.delete(level); };
  }, [editors, level, activateNow]);

  // The picker goes once the menu moves on; a highlight cleared by the pointer leaving for the picker keeps it.
  const highlightKey = highlight == null ? null : entries[highlight]?.key ?? null;
  if (picking !== null && (props.childOpen || (highlightKey !== null && highlightKey !== picking))) setPicking(null);

  useLayoutEffect(() => { if (focus) ref.current?.focus(); }, [focus]);

  useLayoutEffect(() => {
    const row = highlight == null ? null : byIdNear(ref.current, `${idBase}-${level}-${highlight}`);
    if (row && ref.current) revealInBox(row, ref.current);
  }, [highlight, idBase, level]);

  const onKeyDown = (e: KeyboardEvent) => panelKey(e, c, () => ref.current?.focus());

  return (
    <div
      ref={(el) => { ref.current = el; props.register(el); }}
      id={`${idBase}-panel-${level}`}
      role="menu"
      data-weasel-overlay=""
      tabIndex={-1}
      aria-labelledby={props.labelledBy}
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
          onRelease={(modified) => {
            if (!props.releaseRuns.current) return;
            if (modified && entry.kind === 'item' && entry.href !== undefined) {
              window.open(entry.href, '_blank', 'noopener');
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
function panelKey(e: KeyboardEvent, c: MenuController, refocus: () => void): void {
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
      c.key('Tab', inlineDirection(e.currentTarget as HTMLElement));
    }
    return;
  }
  // A key an input method is composing with is its own, as in a field.
  if (imeKey(e.nativeEvent)) return;
  // AltGr, which types letters on many layouts, reports itself as Ctrl and Alt on Windows.
  if ((e.ctrlKey || e.metaKey || e.altKey) && !e.getModifierState('AltGraph')) return;
  if (c.key(e.key, inlineDirection(e.currentTarget as HTMLElement))) e.preventDefault();
}

type PanelAnchor = { client: { x: number; y: number }; under?: MenuRect; side?: MenuSide } | null;

/** Place panel `ref` in the viewport: beside the row it hangs from, under `anchor.under`, or at `anchor.client`;
 *  again whenever the panel resizes, as a row's value widens it, and for a submenu whenever a panel it hangs from
 *  resizes or anything scrolls, either of which can move its row. A submenu whose row is out of sight closes. */
function usePlacement(
  ref: RefObject<HTMLDivElement | null>, c: MenuController, level: number, anchor: PanelAnchor, parentRow: () => MenuRect | null,
  idBase: string,
): void {
  const rowOf = useLatest(parentRow);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const view = viewOf(el);
    const place = () => {
      // Placed in client px, and written in the px of the box the panel is fixed in, which a magnifier may draw larger.
      const frame = blockFrame(containingBlock(el));
      const size = { width: el.offsetWidth * frame.scaleX, height: el.offsetHeight * frame.scaleY };
      const bounds = { x: 0, y: 0, width: view.innerWidth, height: view.innerHeight };
      const row = rowOf.current();
      if (level > 0 && !row) {
        c.collapse(level - 1);
        return;
      }
      const dir = inlineDirection(el);
      const at = row ? placeSubmenu(size, row, bounds, dir)
        : anchor?.under ? placeMenuUnder(size, anchor.under, bounds, anchor.side, dir)
          : placeMenu(size, anchor?.client ?? { x: 0, y: 0 }, bounds, dir);
      const own = clientToBlock(at, frame);
      el.style.left = `${own.x}px`;
      el.style.top = `${own.y}px`;
      c.setPanel(level, { x: at.x, y: at.y, width: size.width, height: size.height });
    };
    place();
    const above = Array.from({ length: level }, (_, l) => byIdNear(el, `${idBase}-panel-${l}`));
    const stopResize = watchResize([el, ...above], place);
    if (level === 0) return stopResize;
    view.addEventListener('scroll', place, { capture: true, passive: true });
    return () => { stopResize(); view.removeEventListener('scroll', place, { capture: true }); };
  }, [ref, rowOf, c, level, anchor, idBase]);
}
