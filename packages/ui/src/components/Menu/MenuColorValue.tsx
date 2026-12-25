import { useSyncExternalStore, type RefObject } from 'react';
import type { MenuColorEntry, MenuController } from '@weasel-js/menu';
import { ColorField } from '../ColorField';
import { Popover, PopoverDialog } from '../Popover';
import { Swatch } from '../Properties/PropertyReadout';
import { useOverlayPortal } from '../../overlays/portalHost';
import { MENU_PART_OF, useMenuPart } from './menuParts';
import s from './Menu.module.css';
import { useOverlayMark } from '../../overlays/overlayOwner';

/** True for a color row the menu can edit: one with a `set`, not disabled. */
export const editsColor = (e: MenuColorEntry): boolean => e.set !== undefined && !e.disabled;

/** A color row's swatch and hex, or a dash for none. While `picking`, the kit's color field sits in a popover
 *  beside the row, and each color it commits is written through the controller; the menu stays open. */
export function MenuColorValue({ entry: e, controller: c, row, rowId, picking, dir, onPicked }: {
  entry: MenuColorEntry; controller: MenuController;
  /** The row the popover sits beside, and its id. */
  row: RefObject<HTMLElement | null>;
  rowId: string;
  picking: boolean;
  /** The menu's reading direction: the picker opens on the side its submenus do, whatever the locale. */
  dir: 'ltr' | 'rtl';
  onPicked(): void;
}) {
  const overlayMark = useOverlayMark();
  const value = useSyncExternalStore(c.subscribe, () => c.colorValue(e), () => c.colorValue(e));
  const register = useMenuPart();
  const { anchor, provide, ready } = useOverlayPortal();
  return (
    <span className={s.value}>
      {value === undefined ? <span className={s.unit}>—</span> : <><Swatch color={value} /><span className={s.notation}>{value}</span></>}
      {anchor}
      {ready && picking && editsColor(e) && provide(
        <Popover
          ref={(el) => register(e.key, el)}
          triggerRef={row}
          open
          isNonModal
          onOpenChange={(open) => { if (!open) onPicked(); }}
          // The menu closes the picker itself when a press in its panel moves on (its row pressed again, the highlight
          // moving, a submenu opening); focus leaving for that panel must not close it first, or a press on its row
          // would close it and reopen it. Focus leaving for the page still closes it.
          shouldCloseOnInteractOutside={(el) => !row.current?.closest('[role="menu"]')?.contains(el)}
          placement={dir === 'rtl' ? 'left top' : 'right top'}
          {...overlayMark}
          {...{ [MENU_PART_OF]: rowId }}
        >
          <PopoverDialog className={s.picker} aria-label={`${e.label} color`}>
            <ColorField
              value={value}
              // A row holding no color is not black: the slider waits for a pick, and every pick is a change.
              unset={value === undefined}
              alpha={e.alpha}
              aria-label={e.label}
              onChange={(hex) => c.setColor(e, hex)}
            />
          </PopoverDialog>
        </Popover>,
      )}
    </span>
  );
}
