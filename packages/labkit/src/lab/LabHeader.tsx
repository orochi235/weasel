import { Button } from '@weasel-js/ui/components/Button';
import { COLOR_MODE_OPTIONS, CycleButton } from '@weasel-js/ui/components/CycleButton';
import { Icon } from '@weasel-js/ui/components/Icon';
import type { MenuBarTitleFocus } from '@weasel-js/ui/components/MenuBar';
import { MenuButton } from '@weasel-js/ui/components/MenuButton';
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from 'react';
import { LabHeaderRegion } from '../chrome/LabChrome';
import type { LabContribution } from '../chrome/labTypes';
import { icon } from '../icons.gen';
import { useLabContext } from './LabContext';
import { LabMenuBar, type LabMenuBarProps, useOfferedLabMenus } from './LabMenuBar';
import { LabZoom } from './LabZoom';
import type { LabMenus } from './labMenus';

/** The control `<Lab>` puts at the start of its header: add a trial. It drives
 *  `LabContext`, which carried it with no UI at all — so every consumer rebuilt
 *  it. Rendered before a consumer's own header content. */
export function LabHeader({ addTrial = true }: { addTrial?: boolean }) {
  const lab = useLabContext();
  const only = lab.instruments.length === 1 ? lab.instruments[0] : null;

  return (
    <>
      {!addTrial ? null : only ? (
        <Button
          leadingIcon={<Icon name={icon('ui:add')} size={16} />}
          onClick={() => lab.addTrial(only.name)}
        >
          Add trial
        </Button>
      ) : (
        <MenuButton
          aria-label="Add trial"
          label="Add trial…"
          items={lab.instruments.map((i) => ({ value: i.name, label: i.title ?? i.name }))}
          onAction={(name) => lab.addTrial(name)}
        />
      )}
    </>
  );
}

/** The lab's color-mode switch, which `<Lab>` puts at the end of its header,
 *  after a consumer's own header content. */
export function LabThemeSwitcher() {
  const lab = useLabContext();
  return (
    <CycleButton
      value={lab.mode}
      onChange={lab.setMode}
      options={COLOR_MODE_OPTIONS}
      aria-label="Theme"
    />
  );
}

/** Controls that give way to an enabled menu in a narrow header. */
function InMenus({
  offered,
  title,
  menuFocus,
  children,
}: {
  offered: boolean;
  title: 'lab' | 'view';
  menuFocus: RefObject<MenuBarTitleFocus | null>;
  children: ReactNode;
}) {
  const span = useRef<HTMLSpanElement>(null);
  const focused = useRef(false);

  useLayoutEffect(() => {
    const element = span.current;
    const doc = element?.ownerDocument;
    if (!element || !doc) return;
    const track = (event: FocusEvent) => {
      focused.current = event.composedPath().includes(element);
    };
    const blur = (event: FocusEvent) => {
      // Hiding the control can blur it before ResizeObserver delivers its entry.
      if (event.relatedTarget || doc.defaultView?.getComputedStyle(element).display !== 'none') {
        focused.current = false;
      }
    };
    doc.addEventListener('focusin', track, true);
    element.addEventListener('focusout', blur);
    return () => {
      doc.removeEventListener('focusin', track, true);
      element.removeEventListener('focusout', blur);
    };
  }, []);

  useLayoutEffect(() => {
    const element = span.current;
    const win = element?.ownerDocument.defaultView;
    const header = element?.closest('.lk-shell-header');
    if (!offered || !element || !win || !header) return;
    const transfer = () => {
      if (focused.current && win.getComputedStyle(element).display === 'none') {
        focused.current = false;
        menuFocus.current?.focusTitle(title);
      }
    };
    const observer = win.ResizeObserver ? new win.ResizeObserver(transfer) : null;
    observer?.observe(header);
    transfer();
    return () => observer?.disconnect();
  }, [offered, title, menuFocus]);

  return (
    <span
      ref={span}
      className={
        offered ? 'lk-lab-header__controls lk-lab-header__in-menus' : 'lk-lab-header__controls'
      }
    >
      {children}
    </span>
  );
}

/** What `<Lab>` draws in its header bar. */
export interface LabBarInput {
  header: boolean;
  menuBar: boolean;
  presenting: boolean;
  menus: LabMenus | undefined;
  addTrial: boolean;
  zoom: boolean;
  contributions: readonly LabContribution[];
  /** Whether the lab offers the shortcut sheet, which the Lab menu then lists. */
  shortcuts?: boolean;
  children?: ReactNode;
}

/** The header's own controls around `children`: add trial (in the Lab menu), zoom and the theme (in View). Each
 *  gives way in a narrow header only while the menu holding it is really offered. */
function LabHeaderControls({
  bar,
  menuFocus,
  addTrial,
  zoom,
  contributions,
  children,
}: {
  /** The menu bar the header draws, or `null` for none. */
  bar: LabMenuBarProps | null;
  menuFocus: RefObject<MenuBarTitleFocus | null>;
  addTrial: boolean;
  zoom: boolean;
  contributions: readonly LabContribution[];
  children: ReactNode;
}) {
  const offered = useOfferedLabMenus(bar ?? { contributions, addTrial, zoom });
  const has = (key: string) => bar !== null && offered.has(key);
  return (
    <>
      <InMenus offered={has('lab')} title="lab" menuFocus={menuFocus}>
        <LabHeader addTrial={addTrial} />
      </InMenus>
      <InMenus offered={has('view')} title="view" menuFocus={menuFocus}>
        {zoom ? <LabZoom /> : null}
      </InMenus>
      {children}
      <LabHeaderRegion contributions={contributions} />
      <InMenus offered={has('view')} title="view" menuFocus={menuFocus}>
        <LabThemeSwitcher />
      </InMenus>
    </>
  );
}

/** The lab's header bar: its menus, then add trial and zoom, the consumer's `children`, the
 *  header contributions, and the theme switch. Neither part draws without the header, and the
 *  menus and zoom do not while presenting. */
export function useLabBar(input: LabBarInput): { menuBar: ReactNode; header: ReactNode } {
  const { header, presenting, addTrial, zoom, contributions } = input;
  const menuFocus = useRef<MenuBarTitleFocus>(null);
  const menus = input.menuBar && !presenting;
  const bar: LabMenuBarProps = {
    ...(input.menus ? { menus: input.menus } : {}),
    contributions,
    addTrial,
    zoom,
    shortcuts: input.shortcuts ?? false,
  };
  return {
    menuBar: menus && <LabMenuBar {...bar} titleFocusRef={menuFocus} />,
    header: header && (
      <LabHeaderControls
        bar={menus ? bar : null}
        menuFocus={menuFocus}
        addTrial={addTrial}
        zoom={zoom && !presenting}
        contributions={contributions}
      >
        {input.children}
      </LabHeaderControls>
    ),
  };
}
