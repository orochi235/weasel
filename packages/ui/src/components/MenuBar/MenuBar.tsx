import { useCallback, useId, useImperativeHandle, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { useLatest } from '@weasel-js/react';
import { isNode } from '@weasel-js/gestures';
import type { OpenMenu } from '@weasel-js/routing';
import type { PrefGroup } from '@weasel-js/prefs';
import { PrefsBar } from '../PrefsBar/PrefsBar';
import { barReader } from '../PrefsBar/barValues';
import { useBarLead } from '../Bar/line/barLeadHandle';
import { useBarMenuResolver } from '../Bar/menus/BarMenu';
import { useMenuWrites, useRedrawOnChange } from '../Bar/menus/useRedrawOnChange';
import { DockBarContext } from '../ToolbarDock/dockContext';
import barStyles from '../Bar/Bar.module.css';
import { useControlAccess } from '../Disabled';
import { useHeldCallbacks } from '../Disabled/heldCallbacks';
import { barMenuRoot } from '../Bar/menus/barMenuRoot';
import { OpenPanels } from '../Menu/ContextMenuHost';
import { menuUnder, type ButtonMenu } from '../Menu/menuUnder';
import { useMenuPortal } from '../Menu/useMenuPortal';
import { useDismiss } from '../Menu/useDismiss';
import { runValues, useShownMenuBar, type MenuBarPart as Title } from './menuBarTitles';
import { MenuBarTitle } from './MenuBarTitle';
import { useMenuBarFocus } from './useMenuBarFocus';
import { MenuBarHandleContext, type MenuAccessChord, type MenuBarHandle } from './menuBarHandle';
import { MenuBarKeys } from './useMenuBarKeys';
import { inlineDirection, rovingTarget } from '../../useRovingTabIndex';
import { idTokenFor } from '../../idTokenFor';
import s from './MenuBar.module.css';

export type { MenuAccessChord } from './menuBarHandle';

/** Programmatic access to a menu title without opening its rows. */
export interface MenuBarTitleFocus {
  focusTitle(key: string): void;
}

/** Props for {@link MenuBar}. */
export interface MenuBarProps {
  /** A bar of menu groups: each top-level group drawn `as: 'menu'` is a title. Anything else at the top level is
   *  drawn after the titles as a {@link Bar} draws it. A title is hidden by its `showIf` and disabled by its
   *  `enableIf`. */
  schema: PrefGroup;
  /** The schema an alias in a menu points into. Default: `schema`. */
  over?: PrefGroup;
  /** Each leaf's value, keyed by dotted path. */
  values?: Readonly<Record<string, unknown>>;
  /** A leaf edit, as the dotted path it was declared at and its new value. */
  onChange?: (path: string, value: unknown) => void;
  /** Names the bar. Default `'Menu bar'`. */
  label?: string;
  /** What is held with a title's access letter to open it, while focus is on a title. Default `{ alt: true }`.
   *  Outside the bar the chord is left to the page and the browser, whose own menus Alt+F and the like open. */
  accessChord?: MenuAccessChord;
  className?: string;
  /** Focuses an enabled title by its schema key. */
  titleFocusRef?: Ref<MenuBarTitleFocus>;
}

type MenuTitle = Extract<Title, { kind: 'menu' }>;
/** The bar's open title. `menu` is null for a title the pointer passed onto with no rows to show, which keeps the bar
 *  tracking the pointer with nothing drawn. */
interface Opened { key: string; menu: ButtonMenu | null }
export const DEFAULT_ACCESS_CHORD: MenuAccessChord = { alt: true };

/**
 * A bar of menus across the top of an app: a title per menu group, each opening its group as the context menu's
 * panels do, with the pointer and keyboard behavior of a desktop menu bar. Drawn as a bar of a movable `ToolbarDock`,
 * a grip ahead of the titles is its handle.
 */
export function MenuBar({ schema, over, values, onChange, label = 'Menu bar', accessChord = DEFAULT_ACCESS_CHORD, className, titleFocusRef }: MenuBarProps) {
  const read = barReader(schema, values, over);
  const { titles, disabled } = useShownMenuBar(schema, read, over);
  const menus = titles.filter((t): t is MenuTitle => t.kind === 'menu');
  const write = useHeldCallbacks(useControlAccess())({ onChange }).onChange;
  const writeNow = useLatest(write);
  const resolve = useBarMenuResolver();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const bar = useRef<HTMLDivElement>(null);
  const panels = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const seq = useRef(0);
  const armed = useRef<number | null>(null);
  const disarm = useCallback((id: number) => { if (armed.current === id) armed.current = null; }, []);
  const focus = useMenuBarFocus(bar, panels);
  const idBase = useId();
  const titleId = (key: string) => `${idBase}-${idTokenFor(key)}`;
  const { anchor, target } = useMenuPortal();
  const lead = useBarLead(null);

  const [writes, wrote] = useMenuWrites();
  const entriesOf = ({ group, key }: MenuTitle) => resolve(barMenuRoot(group, key), {
    values: read, valuesChanged: wrote, over: over ?? schema,
    ...(write ? { onChange: (path: string, value: unknown) => { writeNow.current?.(path, value); wrote(); } } : {}),
  });
  const show = (key: string, source: OpenMenu['source'], release: number | null = null) => {
    const title = menus.find((m) => m.key === key);
    const el = buttons.current.get(key);
    if (!title || !el || disabled.has(key)) return;
    // The tabbable title is the one that last had focus; a menu the pointer opens does not move it.
    if (source !== 'pointer') setActive(key);
    const entries = entriesOf(title);
    armed.current = entries.length === 0 ? null : release;
    if (entries.length === 0) {
      setOpened(source === 'pointer' && opened !== null ? { key, menu: null } : null);
      // A menu unmounting with focus in it would drop focus out of the bar.
      if (source === 'keyboard' || opened !== null) el.focus();
      return;
    }
    focus.opening();
    setOpened({ key, menu: menuUnder(el, entries, source, ++seq.current) });
  };
  const showNow = useLatest(show);

  const closeNow = useLatest(() => {
    const key = opened?.key;
    armed.current = null;
    setOpened(null);
    focus.closed(key === undefined ? undefined : buttons.current.get(key));
  });
  const close = useCallback(() => closeNow.current(), [closeNow]);

  useRedrawOnChange({ writes, values, schema, over, canWrite: write !== undefined }, () => {
    const title = opened?.menu ? menus.find((m) => m.key === opened.key) : undefined;
    if (!title) return;
    const entries = entriesOf(title);
    if (entries.length === 0) close();
    else setOpened((o) => (o?.menu && o.key === title.key ? { ...o, menu: { ...o.menu, entries } } : o));
  });

  // Tracking the pointer with no menu drawn ends as a drawn menu is dismissed, or when focus leaves the bar.
  const endTracking = useCallback(() => setOpened((o) => (o?.menu === null ? null : o)), []);
  const onBarBlur = (e: FocusEvent) => {
    if (!(isNode(e.relatedTarget) && bar.current?.contains(e.relatedTarget))) endTracking();
  };

  // A title that can no longer open takes its menu with it; set during render so the stranded menu never commits.
  if (opened !== null && (disabled.has(opened.key) || !menus.some((m) => m.key === opened.key))) setOpened(null);

  const inside = useCallback(
    (t: EventTarget | null) => isNode(t) && [...buttons.current.values()].some((b) => b.contains(t)),
    [],
  );

  const handle = useMemo(() => barHandle(bar, (key) => showNow.current(key, 'keyboard')), [showNow]);

  useImperativeHandle(titleFocusRef, () => ({
    focusTitle(key) {
      if (!disabled.has(key)) buttons.current.get(key)?.focus();
    },
  }), [disabled]);

  const activeKey = menus.some((m) => m.key === active) ? active : menus[0]?.key;
  return (
    <MenuBarHandleContext.Provider value={handle}>
      <DockBarContext.Provider value={null}>
      {anchor}
      <MenuBarKeys titles={menus} disabled={disabled} chord={accessChord} />
      <div className={className ? `${s.root} ${className}` : s.root}>
        {lead && <span className={barStyles.lead} {...lead.attrs}>{lead.content}</span>}
        <div ref={bar} role="menubar" aria-label={label} className={s.bar} onFocus={focus.onFocus} onBlur={onBarBlur}>
          {menus.map((t) => (
            <MenuBarTitle
              key={t.key}
              id={titleId(t.key)}
              name={t.name}
              access={t.access}
              expanded={opened?.key === t.key && opened.menu !== null}
              disabled={disabled.has(t.key)}
              tabbable={t.key === activeKey}
              register={(el) => { if (el) buttons.current.set(t.key, el); else buttons.current.delete(t.key); }}
              onFocus={() => setActive(t.key)}
              onPress={(pointerId) => { if (opened?.key === t.key || (opened && disabled.has(t.key))) close(); else show(t.key, 'pointer', pointerId); }}
              onEnter={(pointerId) => {
                if (opened && opened.key !== t.key) show(t.key, 'pointer', pointerId === armed.current ? pointerId : null);
              }}
              onActivate={() => { if (opened?.key !== t.key) show(t.key, 'keyboard'); }}
              onKey={(e) => titleKey(e, t.key, { menus, disabled, buttons, setActive, show, opened, close, leave: focus.leave })}
            />
          ))}
        </div>
        {titles.map((t) => t.kind === 'other' && (
          <PrefsBar key={t.key} schema={t.schema} over={over ?? schema} values={runValues(schema, t.schema, values, read)} onChange={onChange} />
        ))}
      </div>
      {opened && opened.menu === null && <TrackingDismiss inside={inside} end={endTracking} bar={bar} />}
      {opened?.menu && target && createPortal(
        <div ref={panels} className={s.panels}>
          <OpenPanels
            key={opened.menu.seq}
            open={opened.menu}
            close={close}
            labelledBy={titleId(opened.key)}
            inside={inside}
            onEdge={(dir) => { const to = neighborIn(menus, disabled, opened.key, dir); if (to !== opened.key) show(to, 'keyboard'); }}
            releasePointer={armed}
            onDisarm={disarm}
          />
        </div>,
        target,
      )}
      </DockBarContext.Provider>
    </MenuBarHandleContext.Provider>
  );
}

function titleKey(e: KeyboardEvent<HTMLButtonElement>, key: string, {
  menus, disabled, buttons, setActive, show, opened, close, leave,
}: {
  menus: readonly MenuTitle[]; disabled: ReadonlySet<string>;
  buttons: { readonly current: ReadonlyMap<string, HTMLButtonElement> };
  setActive(key: string): void; show(key: string, source: 'keyboard'): void;
  opened: Opened | null; close(): void; leave(from: HTMLElement): void;
}): void {
  const index = menus.findIndex((m) => m.key === key);
  const to = rovingTarget(index, e.key, menus.map((m) => !disabled.has(m.key)), 'horizontal', inlineDirection(e.currentTarget));
  if (to !== null) {
    const next = menus[to]!.key;
    setActive(next);
    buttons.current.get(next)?.focus();
  } else if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
    show(key, 'keyboard');
  } else if (e.key === 'Escape') {
    if (opened) close();
    else leave(e.currentTarget);
  } else return;
  e.preventDefault();
}

/** Ends the bar's pointer tracking on a press or wheel off its titles, the window's blur, or a resize. */
function TrackingDismiss({ inside, end, bar }: {
  inside(t: EventTarget | null): boolean; end(): void; bar: { readonly current: HTMLElement | null };
}): null {
  useDismiss(inside, end, () => bar.current ?? undefined);
  return null;
}

/** What the bar's key layer drives `bar` through. */
function barHandle(bar: { readonly current: HTMLElement | null }, open: (key: string) => void): MenuBarHandle {
  return {
    focus: () => bar.current?.querySelector<HTMLElement>('[role="menuitem"][tabindex="0"]')?.focus(),
    open,
    hasFocus: () => bar.current?.contains(bar.current.ownerDocument.activeElement) ?? false,
    element: () => bar.current,
  };
}

/** The next title of `menus` along from `key` that can open, wrapping; `key` itself when no other can. */
function neighborIn(menus: readonly MenuTitle[], disabled: ReadonlySet<string>, key: string, dir: -1 | 1): string {
  let i = menus.findIndex((m) => m.key === key);
  for (let n = 0; n < menus.length; n++) {
    i = (i + dir + menus.length) % menus.length;
    if (!disabled.has(menus[i]!.key)) return menus[i]!.key;
  }
  return key;
}
