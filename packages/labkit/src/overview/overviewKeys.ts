import type { View } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import { type RefObject, useEffect } from 'react';
import type { CameraContextValue } from '../canvas/CameraInput';

/** The share of the visible extent along its axis one arrow press moves the view by. */
const ARROW_STEP = 0.1;

/** The keys an overview answers, as `aria-keyshortcuts` lists them: the arrows, and Home only where `framed`, since
 *  Home centers the view on content an unframed overview does not know. */
export const overviewKeysFor = (framed: boolean): string =>
  framed ? 'ArrowLeft ArrowRight ArrowUp ArrowDown Home' : 'ArrowLeft ArrowRight ArrowUp ArrowDown';

/**
 * Where `key` moves a camera at `view` over a host `host` px: an arrow moves the visible rect a tenth of its extent
 * that way, and Home centers it on `content`. Null for any other key, or where nothing says how far to move.
 */
export function viewForKey(
  key: string,
  view: View,
  host: { width: number; height: number } | null,
  content: Rect | null | undefined,
): View | null {
  if (!host) return null;
  const w = host.width / view.scale.x;
  const h = host.height / view.scale.y;
  const by = (dx: number, dy: number): View => ({
    ...view,
    x: view.x + dx * w,
    y: view.y + dy * h,
  });
  switch (key) {
    case 'ArrowLeft':
      return by(-ARROW_STEP, 0);
    case 'ArrowRight':
      return by(ARROW_STEP, 0);
    case 'ArrowUp':
      return by(0, -ARROW_STEP);
    case 'ArrowDown':
      return by(0, ARROW_STEP);
    case 'Home':
      return content
        ? {
            ...view,
            x: content.x + content.width / 2 - w / 2,
            y: content.y + content.height / 2 - h / 2,
          }
        : null;
    default:
      return null;
  }
}

/** The overview's keyboard: while its box has focus, the keys {@link viewForKey} answers move the stage's camera. */
export function useOverviewKeys(
  boxRef: RefObject<HTMLDivElement | null>,
  camera: CameraContextValue,
  content: Rect | null | undefined,
): void {
  const root = camera.view;
  const { x = 0, y = 0, width = 0, height = 0 } = content ?? {};
  const framed = content !== null && content !== undefined;
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent): void => {
      // The box's own keys: one bubbling from a control drawn inside it (a field in a `render` picture) is that
      // control's, a caret move or a step, not a camera move.
      if (e.target !== el) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const at = framed ? { x, y, width, height } : null;
      const next = viewForKey(e.key, root.get(), root.hostSize?.() ?? null, at);
      if (!next) return;
      e.preventDefault();
      // The stage's own keyboard would read the same key.
      e.stopPropagation();
      root.set(next);
    };
    el.addEventListener('keydown', onKey);
    return () => el.removeEventListener('keydown', onKey);
  }, [boxRef, root, framed, x, y, width, height]);
}
