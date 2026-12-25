import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useLatest, useVisibleRaf, watchResize } from '@weasel-js/react';
import { placeMenu, placeMenuUnder, placeSubmenu, type MenuController, type MenuRect } from '@weasel-js/menu';
import type { OpenMenu } from '@weasel-js/routing';
import { inlineDirection } from '../../useRovingTabIndex';
import { blockFrame, clientToBlock, containingBlock, rectInClientUnits, rectInLocalUnits } from '../../overlays/blockFrame';
import { byIdNear, rectBetweenViews, viewOf } from './menuDom';

export function usePanelPlacement(
  panels: RefObject<Map<number, HTMLElement>>,
  stack: readonly (number | null)[],
  controller: MenuController,
  open: OpenMenu & { trigger?: Element },
  rowId: (level: number) => string,
): void {
  const last = useRef(new WeakMap<HTMLElement, MenuRect>());
  const place = useLatest(() => {
    const first = panels.current.get(0);
    if (!first) return;
    const view = viewOf(first);
    const bounds = { x: 0, y: 0, ...viewportSize(view) };
    const trigger = open.trigger;
    // A point or rect the request measured where it was raised, which may be another window than the panel's.
    const raised = open.from ? viewOf(open.from) : view;
    const anchor = trigger?.isConnected ? trigger.getBoundingClientRect() : open.under;
    const under = anchor && rectBetweenViews(anchor, trigger ? viewOf(trigger) : raised, view);
    const client = rectBetweenViews({ ...open.client, width: 0, height: 0 }, raised, view);
    for (let level = 0; level < stack.length; level++) {
      const el = panels.current.get(level);
      if (!el) break;
      const row = level > 0 ? visibleRow(panels.current.get(level - 1), rowId(level - 1)) : null;
      if (level > 0 && !row) {
        controller.collapse(level - 1);
        break;
      }
      const rect = placePanel(el, bounds, { ...open, client }, under, row);
      const previous = last.current.get(el);
      if (!previous || previous.x !== rect.x || previous.y !== rect.y ||
        previous.width !== rect.width || previous.height !== rect.height) {
        last.current.set(el, rect);
        controller.setPanel(level, rect);
      }
    }
  });
  const frame = useVisibleRaf((_, loop) => {
    place.current();
    loop.request();
  }, { target: () => panels.current.get(0) ?? null });
  useLayoutEffect(() => { last.current = new WeakMap(); }, [stack]);
  useLayoutEffect(() => {
    place.current();
    frame.request();
  });
  useLayoutEffect(() => {
    const first = panels.current.get(0);
    if (!first) return;
    const view = viewOf(first);
    const root = first.getRootNode();
    const update = () => place.current();
    const stop = watchResize([...panels.current.values()], update);
    view.addEventListener('resize', update);
    view.addEventListener('scroll', update, { capture: true, passive: true });
    if (root !== first.ownerDocument) root.addEventListener('scroll', update, { capture: true, passive: true });
    return () => {
      stop();
      view.removeEventListener('resize', update);
      view.removeEventListener('scroll', update, true);
      root.removeEventListener('scroll', update, true);
    };
  }, [panels, place, stack]);
}

/** The room a fixed panel has in `view`: its viewport less the scrollbars, which a classic scrollbar would draw over
 *  the panel's edge. A root that reports no width yet (unlaid, as in jsdom) counts as the whole viewport. */
function viewportSize(view: Window): { width: number; height: number } {
  const root = view.document.documentElement;
  return {
    width: root.clientWidth > 0 ? Math.min(view.innerWidth, root.clientWidth) : view.innerWidth,
    height: root.clientHeight > 0 ? Math.min(view.innerHeight, root.clientHeight) : view.innerHeight,
  };
}

function visibleRow(panel: HTMLElement | undefined, id: string): MenuRect | null {
  const row = byIdNear(panel, id);
  if (!row) return null;
  const rect = row.getBoundingClientRect();
  const box = panel?.getBoundingClientRect();
  if (box && box.height > 0 && (rect.bottom <= box.top || rect.top >= box.bottom)) return null;
  return rectOf(rect);
}

function rectOf({ x, y, width, height }: DOMRect): MenuRect {
  return { x, y, width, height };
}

function placePanel(el: HTMLElement, bounds: MenuRect, open: OpenMenu, under: MenuRect | undefined, row: MenuRect | null): MenuRect {
  const frame = blockFrame(containingBlock(el), el);
  const local = rectInLocalUnits(new DOMRect(0, 0, bounds.width, bounds.height), 0, 0, frame);
  const maxWidth = `${local.width}px`;
  const maxHeight = `${local.height}px`;
  const style = el.style;
  if (style.getPropertyValue('--menu-max-width') !== maxWidth) style.setProperty('--menu-max-width', maxWidth);
  if (style.getPropertyValue('--menu-max-height') !== maxHeight) style.setProperty('--menu-max-height', maxHeight);
  const drawn = rectInClientUnits(new DOMRect(0, 0, el.offsetWidth, el.offsetHeight), frame);
  const size = { width: drawn.width, height: drawn.height };
  const dir = open.dir ?? inlineDirection(el);
  const at = row ? placeSubmenu(size, row, bounds, dir)
    : under ? placeMenuUnder(size, under, bounds, open.side, dir)
      : placeMenu(size, open.client, bounds, dir);
  const own = clientToBlock({
    x: at.x - (drawn.left - frame.left),
    y: at.y - (drawn.top - frame.top),
  }, frame);
  const left = `${own.x}px`;
  const top = `${own.y}px`;
  if (style.left !== left) style.left = left;
  if (style.top !== top) style.top = top;
  return { ...at, ...size };
}
