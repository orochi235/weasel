import type { ReactNode } from 'react';
import { Button as RACButton, DialogTrigger } from 'react-aria-components';
import { PopoverDialog } from '../../Popover';
import { LayeredPopover } from '../../Popover/Popover';
import { Icon } from '../../Icon/Icon';
import { useOverlayPortal } from '../../../overlays/portalHost';
import a from '../../ActionButton/ActionButton.module.css';
import type { BarSide } from '../menus/barSide';
import { useRacHold } from '../../Disabled/racHold';
import { drawBarItem, inBarMenu, type LineItem } from '../line/barItems';
import { BAR_LANE } from '../reorder/barMarks';
import type { BarCellHosts } from './useBarCells';
import s from '../Bar.module.css';
import { useRun } from '../../Run';
import { icon } from '../../../icons.gen';
import { useOverlayMark } from '../../../overlays/overlayOwner';

/** The button at the end of a bar that opens the cells its line had no room for, one under another: `items`, each a slot
 *  that takes its cell's host from `cells`. Its popover opens on the `side` a curved bar gives it, else on its run's. */
export function BarOverflow({ label, open, onOpenChange, items, cells, side: own }: { label: string; open: boolean; onOpenChange: (open: boolean) => void; items: readonly LineItem[]; cells: BarCellHosts; side?: BarSide }) {
  const overlayMark = useOverlayMark();
  const run = useRun();
  const side = own ?? run.side;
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
        <LayeredPopover layer={{ element: cells.layer(), hold: cells.holdLayer }} className={s.popover} {...(side ? { placement: side } : {})} {...overlayMark}>
          <PopoverDialog className={s.menu} aria-label={label}>
            {items.map((item) => drawBarItem(inBarMenu(item), true, { attach: cells.attach }))}
          </PopoverDialog>
        </LayeredPopover>
      )}
    </DialogTrigger>
  );
}

/** The items off a bar's line, laid out as they are on it but out of sight and out of reach, for the bar to measure: each
 *  a slot that takes its cell's host from `cells`. */
export function BarLane({ items, vertical, cells }: { items: readonly LineItem[]; vertical: boolean; cells: BarCellHosts }): ReactNode {
  if (items.length === 0) return null;
  return (
    <span className={s.lane} aria-hidden="true" inert {...{ [BAR_LANE]: '' }}>
      {items.map((item) => drawBarItem(inBarMenu(item), vertical, { attach: cells.attach }))}
    </span>
  );
}
