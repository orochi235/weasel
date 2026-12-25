import { Button } from '@weasel-js/ui/components/Button';
import { COLOR_MODE_OPTIONS, CycleButton } from '@weasel-js/ui/components/CycleButton';
import { Icon } from '@weasel-js/ui/components/Icon';
import { MenuButton } from '@weasel-js/ui/components/MenuButton';
import type { ReactNode } from 'react';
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

/** Controls the menu bar also offers, which give way to it in a narrow header, only while `offered`: the menu that
 *  holds them is drawn and enabled. A lab with no menu bar, or whose menu is hidden or disabled, has nowhere else to
 *  offer them, so there they never give way. The span is always there, so turning that on or off keeps its children
 *  mounted, focus included. */
function InMenus({ offered, children }: { offered: boolean; children: ReactNode }) {
  return (
    <span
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
  addTrial,
  zoom,
  contributions,
  children,
}: {
  /** The menu bar the header draws, or `null` for none. */
  bar: LabMenuBarProps | null;
  addTrial: boolean;
  zoom: boolean;
  contributions: readonly LabContribution[];
  children: ReactNode;
}) {
  const offered = useOfferedLabMenus(bar ?? { contributions, addTrial, zoom });
  const has = (key: string) => bar !== null && offered.has(key);
  return (
    <>
      <InMenus offered={has('lab')}>
        <LabHeader addTrial={addTrial} />
      </InMenus>
      <InMenus offered={has('view')}>{zoom ? <LabZoom /> : null}</InMenus>
      {children}
      <LabHeaderRegion contributions={contributions} />
      <InMenus offered={has('view')}>
        <LabThemeSwitcher />
      </InMenus>
    </>
  );
}

/** The lab's header bar: its menus, then add trial and zoom, the consumer's `children`, the
 *  header contributions, and the theme switch. Neither part draws without the header, and the
 *  menus and zoom do not while presenting. */
export function labBar(input: LabBarInput): { menuBar: ReactNode; header: ReactNode } {
  const { header, presenting, addTrial, zoom, contributions } = input;
  const menus = input.menuBar && !presenting;
  const bar: LabMenuBarProps = {
    ...(input.menus ? { menus: input.menus } : {}),
    contributions,
    addTrial,
    zoom,
    shortcuts: input.shortcuts ?? false,
  };
  return {
    menuBar: menus && <LabMenuBar {...bar} />,
    header: header && (
      <LabHeaderControls
        bar={menus ? bar : null}
        addTrial={addTrial}
        zoom={zoom && !presenting}
        contributions={contributions}
      >
        {input.children}
      </LabHeaderControls>
    ),
  };
}
