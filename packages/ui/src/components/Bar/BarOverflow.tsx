import type { ReactNode } from 'react';
import { Button as RACButton, DialogTrigger } from 'react-aria-components';
import { Popover, PopoverDialog } from '../Popover';
import { Icon } from '../Icon/Icon';
import { useOverlayPortal } from '../../overlays/portalHost';
import { BarMarkContext } from './barOrder';
import a from '../ActionButton/ActionButton.module.css';
import type { BarSide } from './barSide';
import { useRacHold } from '../Disabled/racHold';
import { drawBarItem, inBarMenu, type LineItem } from './barItems';
import { BAR_LANE } from './barMarks';
import { OpenedFromBar } from './barOpened';
import { BarLaneScope } from './barOnce';
import s from './Bar.module.css';
import { icon } from '../../icons.gen';
import { useOverlayMark } from '../../overlays/overlayOwner';

/** The button at the end of a bar that opens the cells its line had no room for, one under another. A curved bar gives it the `side` its popover opens on. */
export function BarOverflow({ label, open, onOpenChange, children, side }: { label: string; open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode; side?: BarSide }) {
  const overlayMark = useOverlayMark();
  const { anchor, provide, ready } = useOverlayPortal();
  // Held as any of the bar's controls is: a bar disabled for a reason leaves More focusable, saying why.
  const hold = useRacHold({});
  const off = hold.access.state === 'disabled';
  return (
    <DialogTrigger isOpen={open && !off} onOpenChange={onOpenChange}>
      {anchor}
      {hold.wrap(<RACButton
        isDisabled={hold.rac.isDisabled}
        aria-describedby={hold.rac['aria-describedby']}
        {...(off && hold.access.reachable ? { 'data-held': 'disabled' } : {})}
        {...hold.focus}
        aria-label={label}
        className={a.action}>
        <Icon name={icon('more')} size={16} />
      </RACButton>)}
      {ready && provide(
        <Popover className={s.popover} {...(side ? { placement: side } : {})} {...overlayMark}>
          <PopoverDialog className={s.menu} aria-label={label}>
            <OpenedFromBar form="menu">{children}</OpenedFromBar>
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
      <BarLaneScope>
        <BarMarkContext.Provider value={false}>{items.map((item) => drawBarItem(inBarMenu(item), vertical))}</BarMarkContext.Provider>
      </BarLaneScope>
    </span>
  );
}
