import { useRef, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { isChoosable, type MenuController, type MenuEntry, type MenuRect } from '@weasel-js/menu';
import { formatShortcut } from '@weasel-js/gestures';
import { Caret } from '../Caret';
import { resolveIcon } from '../Icon/resolveIcon';
import { reasonLabel } from '../ActionBar/reasonLabels';
import { useAppearance } from '../appearance';
import { AccessLabel } from './AccessLabel';
import { MenuNumberValue, MenuTextValue } from './MenuValue';
import { MenuColorValue, editsColor } from './MenuColorValue';
import { viewOf } from './menuDom';
import s from './Menu.module.css';

const leftToBrowser = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey;
// React bubbles an event from a picker the row portals out along the component tree; only the row's own DOM drives it.
const onRow = (e: MouseEvent) => e.currentTarget.contains(e.target as Node);

/** Why a disabled row cannot be chosen, in words, or `undefined` for a row with nothing to say. */
export function disabledReasonText(e: MenuEntry | undefined): string | undefined {
  return e && e.kind !== 'separator' && e.disabled && e.disabledReason
    ? reasonLabel(e.disabledReason) : undefined;
}

/** What describes a row: why it is disabled, else what it does, or `undefined` for a row with nothing to say. */
function rowTipText(e: MenuEntry | undefined): string | undefined {
  const why = disabledReasonText(e);
  if (why !== undefined) return why;
  return (e?.kind === 'item' || e?.kind === 'submenu') && e.description ? e.description : undefined;
}

/** {@link rowTipText} as the row's tooltip draws it: a reason is plain text, which an element keeps from being read as
 *  markdown. */
export function rowTip(e: MenuEntry | undefined): ReactNode | undefined {
  const why = disabledReasonText(e);
  return why === undefined ? rowTipText(e) : <span>{why}</span>;
}

/** One line of a panel. Rows are `div`s: the panel owns focus and points at
 *  the highlighted row with `aria-activedescendant`. An item with an `href` is an `a`, no tab stop either. A number or text row
 *  holds a field, which takes focus only when pressed or on Enter. */
export function MenuRow(props: {
  entry: MenuEntry; id: string; highlighted: boolean; expanded: boolean;
  controller: MenuController;
  /** The id of the panel a submenu row opens. */
  controls: string;
  onHover(e: PointerEvent): void; onPress(): void;
  /** A click the browser follows itself, such as a new-tab one: only the menu closes. */
  onLeave(): void;
  releasePointer: { readonly current: number | null };
  /** A color row's picker is open. */
  picking: boolean;
  /** The menu's reading direction, which sets the side the picker opens on. */
  pickerDir: 'ltr' | 'rtl';
  /** Where the picker is, or null once it goes. */
  onPickerRect(rect: MenuRect | null): void;
  /** The pointer is over the picker. */
  onPickerPointer(): void;
  onPicked(): void;
}) {
  const { entry: e, id, highlighted, expanded } = props;
  const row = useRef<HTMLDivElement>(null);
  const appearance = useAppearance({ grade: e.kind === 'item' || e.kind === 'submenu' ? e.grade : undefined });
  // Over a separator the pointer is over no row, which cancels a submenu about to open.
  if (e.kind === 'separator') return <div role="separator" className={s.separator} onPointerMove={props.onHover} />;
  const checkable = e.kind === 'item' && e.checked !== undefined;
  const link = e.kind === 'item' && e.href !== undefined;
  const current = e.kind === 'item' && e.current;
  const picks = e.kind === 'color' && editsColor(e);
  const why = rowTipText(e);

  const onClick = (ev: MouseEvent) => {
    if (!onRow(ev)) return;
    const browser = link && !e.disabled && leftToBrowser(ev);
    if (link && !browser) ev.preventDefault();
    if (browser) props.onLeave();
    else props.onPress();
  };
  const common = {
    id,
    role: !checkable ? 'menuitem' : e.radio ? 'menuitemradio' : 'menuitemcheckbox',
    className: current ? `${s.row} ${s.current}` : s.row,
    'data-highlighted': highlighted || undefined,
    ...appearance,
    'aria-disabled': !isChoosable(e) || undefined,
    'aria-description': why,
    'aria-checked': checkable ? e.checked : undefined,
    'aria-current': current ? (link ? ('page' as const) : ('true' as const)) : undefined,
    style: e.kind === 'item' && e.depth ? ({ '--menu-row-depth': e.depth } as CSSProperties) : undefined,
    'aria-haspopup': e.kind === 'submenu' ? ('menu' as const) : picks ? ('dialog' as const) : undefined,
    'aria-expanded': e.kind === 'submenu' ? expanded : picks ? props.picking : undefined,
    'aria-controls': e.kind === 'submenu' && expanded ? props.controls : undefined,
    onPointerMove: (ev: PointerEvent) => { if (onRow(ev)) props.onHover(ev); },
    onPointerUp: (ev: PointerEvent) => {
      if (ev.button !== 0 || e.disabled || !onRow(ev) || props.releasePointer.current !== (ev.pointerId ?? 0)) return;
      if (link && leftToBrowser(ev)) {
        const view = viewOf(ev.currentTarget) as Window & typeof globalThis;
        ev.currentTarget.dispatchEvent(new view.MouseEvent('click', {
          bubbles: true, cancelable: true, composed: true, view,
          button: ev.button, ctrlKey: ev.ctrlKey, shiftKey: ev.shiftKey, altKey: ev.altKey, metaKey: ev.metaKey,
        }));
      } else props.onPress();
    },
    onClick,
  };
  const shortcut = (e.kind === 'item' || e.kind === 'submenu') && e.shortcut
    ? <span className={s.shortcut}>{typeof e.shortcut === 'string' ? e.shortcut : formatShortcut(e.shortcut)}</span>
    : null;
  const content = (
    <>
      <span className={s.icon} aria-hidden="true">{e.kind === 'item' && e.checked ? '✓' : resolveIcon(e.kind !== 'color' ? e.icon : undefined, 16)}</span>
      <AccessLabel label={e.label} access={e.access} />
      {e.kind === 'item' && shortcut}
      {e.kind === 'number' && <MenuNumberValue entry={e} rowId={id} controller={props.controller} />}
      {e.kind === 'color' && (
        <MenuColorValue entry={e} controller={props.controller} row={row} rowId={id} picking={props.picking} dir={props.pickerDir} onPicked={props.onPicked}
          onPickerRect={props.onPickerRect} onPickerPointer={props.onPickerPointer} />
      )}
      {e.kind === 'text' && <MenuTextValue entry={e} rowId={id} controller={props.controller} />}
      {e.kind === 'submenu' && (shortcut
        ? <span className={s.opens}>{shortcut}<Caret className={s.caret} /></span>
        : <Caret className={s.caret} />)}
    </>
  );
  if (!link) return <div ref={row} {...common}>{content}</div>;
  return (
    <a
      {...common}
      href={e.kind === 'item' && !e.disabled ? e.href : undefined}
      tabIndex={-1}
      onAuxClick={(ev) => { if (ev.button === 1 && !e.disabled) props.onLeave(); }}
    >
      {content}
    </a>
  );
}
