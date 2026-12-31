import { useEffect, useRef } from 'react';
import { pageName, type PlacedPage, type SceneCanvasApi } from '@weasel-js/core';
import { viewWorldToScreen, type View } from '@weasel-js/geom';

/** A DOM caption naming a page, pinned to its top-left corner on screen and moved with the view rather than by React. The
 *  stylesheet holds it to the paper's size on screen, so it never runs onto the workspace or the next page. */
export function PageCaption({ canvas, page }: { canvas: SceneCanvasApi | null; page: PlacedPage }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!canvas || !el) return;
    // The paper's rect on screen, from two opposite corners: a mirrored or y-up view puts the world's top-left at
    // another screen corner, so the screen's top-left is the least of each axis.
    const place = (view: View) => {
      const a = viewWorldToScreen(view, page);
      const b = viewWorldToScreen(view, { x: page.x + page.width, y: page.y + page.height });
      el.style.setProperty('--at-x', `${Math.min(a.x, b.x)}px`);
      el.style.setProperty('--at-y', `${Math.min(a.y, b.y)}px`);
      el.style.setProperty('--paper-w', `${Math.abs(b.x - a.x)}px`);
      el.style.setProperty('--paper-h', `${Math.abs(b.y - a.y)}px`);
    };
    place(canvas.getView());
    return canvas.subscribeView(place);
  }, [canvas, page]);
  return <div ref={ref} className="stoat-page-caption">{pageName(page, page.index)}</div>;
}
