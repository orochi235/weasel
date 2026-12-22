import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useLatest, useVisibleRaf, watchResize } from '@weasel-js/react';
import { placeMenu, placeMenuUnder, placeSubmenu, type MenuController, type MenuRect } from '@weasel-js/menu';
import type { OpenMenu } from '@weasel-js/routing';
import { inlineDirection } from '../../useRovingTabIndex';
import { blockFrame, clientToBlock, containingBlock, rectInLocalUnits } from '../../overlays/blockFrame';
import { byIdNear, viewOf } from './menuDom';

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
    const bounds = { x: 0, y: 0, width: view.innerWidth, height: view.innerHeight };
    const under = open.trigger?.isConnected ? rectOf(open.trigger.getBoundingClientRect()) : open.under;
    for (let level = 0; level < stack.length; level++) {
      const el = panels.current.get(level);
      if (!el) break;
      const row = level > 0 ? visibleRow(panels.current.get(level - 1), rowId(level - 1)) : null;
      if (level > 0 && !row) {
        controller.collapse(level - 1);
        break;
      }
      const rect = placePanel(el, bounds, open, under, row);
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
  const across = { x: el.offsetWidth * frame.scaleX, y: el.offsetWidth * (frame.skewY ?? 0) };
  const down = { x: el.offsetHeight * (frame.skewX ?? 0), y: el.offsetHeight * frame.scaleY };
  const size = { width: Math.abs(across.x) + Math.abs(down.x), height: Math.abs(across.y) + Math.abs(down.y) };
  const dir = open.dir ?? inlineDirection(el);
  const at = row ? placeSubmenu(size, row, bounds, dir)
    : under ? placeMenuUnder(size, under, bounds, open.side, dir)
      : placeMenu(size, open.client, bounds, dir);
  const own = clientToBlock({
    x: at.x - Math.min(0, across.x) - Math.min(0, down.x),
    y: at.y - Math.min(0, across.y) - Math.min(0, down.y),
  }, frame);
  const left = `${own.x}px`;
  const top = `${own.y}px`;
  if (style.left !== left) style.left = left;
  if (style.top !== top) style.top = top;
  return { ...at, ...size };
}
