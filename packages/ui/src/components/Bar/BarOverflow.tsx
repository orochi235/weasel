import type { ReactNode } from 'react';
import { Button as RACButton, DialogTrigger } from 'react-aria-components';
import { Popover, PopoverDialog } from '../Popover';
import { Icon } from '../Icon/Icon';
import { useOverlayPortal } from '../../overlays/portalHost';
import { BarMarkContext } from './barOrder';
import { FormScope } from '../ActionButton/controlForm';
import a from '../ActionButton/ActionButton.module.css';
import type { BarSide } from './barSide';
import { useDisabled } from '../Disabled';
import { drawBarItem, inBarMenu, type LineItem } from './barItems';
import { BAR_LANE } from './barMarks';
import { RunScope } from '../Run';
import s from './Bar.module.css';
import { icon } from '../../icons.gen';
import { useOverlayMark } from '../../overlays/overlayOwner';

/** The button at the end of a bar that opens the cells its line had no room for, one under another. A curved bar gives it the `side` its popover opens on. */
export function BarOverflow({ label, open, onOpenChange, children, side }: { label: string; open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode; side?: BarSide }) {
  const overlayMark = useOverlayMark();
  const { anchor, provide, ready } = useOverlayPortal();
  const { disabled } = useDisabled();
  return (
    <DialogTrigger isOpen={open} onOpenChange={onOpenChange}>
      {anchor}
      <RACButton isDisabled={disabled} aria-label={label} className={a.action}>
        <Icon name={icon('more')} size={16} />
      </RACButton>
      {ready && provide(
        <Popover className={s.popover} {...(side ? { placement: side } : {})} {...overlayMark}>
          <PopoverDialog className={s.menu} aria-label={label}>
            <RunScope fresh><BarMarkContext.Provider value={false}><FormScope form="menu">{children}</FormScope></BarMarkContext.Provider></RunScope>
          </PopoverDialog>
        </Popover>
      )}
    </DialogTrigger>
  );
}

/** The items off a bar's line, drawn as they are on it but out of sight and out of reach, for the bar to measure. */
export function BarLane({ items, vertical }: { items: readonly LineItem[]; vertical: boolean }): ReactNode {
  if (items.length === 0) return null;
  return (
    <span className={s.lane} aria-hidden="true" inert {...{ [BAR_LANE]: '' }}>
      <BarMarkContext.Provider value={false}>{items.map((item) => drawBarItem(inBarMenu(item), vertical))}</BarMarkContext.Provider>
    </span>
  );
}
