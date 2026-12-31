import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useMovedHosts } from '../../../movedHosts';
import { FormScope } from '../../ActionButton/controlForm';
import { FitShelf } from '../../FitLabel/FitLabel';
import { RunScope } from '../../Run';
import { barKey, type LineItem } from '../line/barItems';
import { BAR_HOST } from '../reorder/barMarks';
import { BarLaneScope } from './barOnce';
import { BarMarkContext, useBarMarks } from '../reorder/barOrder';
import type { BarSide } from '../menus/barSide';
import type { BarFold } from './useBarFold';
import s from '../Bar.module.css';

/** The hosts of a bar that folds: one for each of its cells, and the layer its More menu portals through. */
export interface BarCellHosts {
  /** The ref that takes the host of the item keyed `key` into the slot it is set on. */
  attach: (key: string) => (slot: Element | null) => void;
  /** The element the More menu's popover portals into. */
  layer: () => HTMLElement;
  /** Takes the layer into the container a popover opens in, and out for null. */
  holdLayer: (container: Element | null) => void;
  /** Every cell's content, each in its host: drawn after the slots, inside the bar's own scopes. `sideOf` says which side
   *  the overlays of the cell at an index on the line open on. */
  draw: (fold: Pick<BarFold, 'line' | 'menu'>, sideOf?: (index: number) => BarSide | undefined) => ReactNode;
}

const LAYER = barKey('more', 'layer');

const dress = (host: HTMLElement, key: string): void => {
  host.className = s.host!;
  if (key !== LAYER) host.setAttribute(BAR_HOST, '');
};

/**
 * Draws the cells of a bar that folds each once, in a host element the bar moves between its line, its lane, and its
 * open More menu, so a fold never remounts a cell. Nothing is drawn on the server.
 */
export function useBarCells(items: readonly LineItem[]): BarCellHosts {
  const cells = items.filter(holdsCell);
  const { live, host, attach } = useMovedHosts([LAYER, ...cells.map((item) => item.key)], dress);
  const layer = (): HTMLElement => host(LAYER);
  return {
    attach,
    layer,
    holdLayer: attach(LAYER),
    draw: ({ line, menu }, sideOf) => {
      if (!live) return null;
      const onLine = new Map(line.map((item, i) => [item.key, i]));
      const opened = new Set(menu.map((item) => item.key));
      // Portaled through the layer, so React finds the menu's container above a cell it draws in the menu and sends the
      // cell's events up the bar alone; otherwise it would send them up through the menu's popover as well.
      return createPortal(cells.map((item) => {
        const at = onLine.get(item.key);
        const place = at !== undefined ? 'line' : opened.has(item.key) ? 'menu' : 'lane';
        return createPortal(<PlacedCell place={place} side={at === undefined ? undefined : sideOf?.(at)}>{item.content}</PlacedCell>, host(item.key), item.key);
      }), layer());
    },
  };
}

/** Whether `item` holds content of the caller's, rather than being drawn by the bar alone. */
export const holdsCell = (item: LineItem): boolean => !item.divider && !item.spacer && !item.rule;

/** A cell's content under what its place says of it. Every scope is always there, since one coming or going would remount
 *  the cell: in the menu the run is not the bar's, controls take their menu form, and labels show their full forms while
 *  still counting toward the bar's fit; a reorder finds units on the line alone. */
function PlacedCell({ place, side, children }: { place: 'line' | 'lane' | 'menu'; side: BarSide | undefined; children: ReactNode }) {
  const marks = useBarMarks();
  const menu = place === 'menu';
  return (
    <BarLaneScope lane={place === 'lane'}>
      <FitShelf on={menu}>
        <RunScope fresh={menu} {...(side ? { side } : {})}>
          <BarMarkContext.Provider value={marks && place === 'line'}>
            <FormScope form={menu ? 'menu' : 'bar'}>{children}</FormScope>
          </BarMarkContext.Provider>
        </RunScope>
      </FitShelf>
    </BarLaneScope>
  );
}
