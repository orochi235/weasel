import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { View } from '@weasel-js/core';
import { openingView, useOpeningView, type Opening } from './opening';

const PAGE = { x: 0, y: 0, width: 400, height: 300 };
const OPENING: Opening = { start: { x: 0, y: 0, scale: { x: 1, y: 1 } }, inset: 10 };

/** A canvas handle that keeps the view it is given, as a camera does. */
function camera() {
  let view = OPENING.start;
  return { getView: (): View => view, setView: (next: View) => { view = next; } };
}

it('fits the page to each size a settling frame reports, then leaves a view the reader moved', () => {
  const canvas = camera();
  const { result } = renderHook(() => useOpeningView(PAGE, OPENING));
  result.current.ref(canvas);
  result.current.onResize({ width: 0, height: 0 });
  expect(canvas.getView()).toEqual(OPENING.start);
  result.current.onResize({ width: 800, height: 600 });
  expect(canvas.getView()).toEqual(openingView(PAGE, { width: 800, height: 600 }, OPENING));
  // The frame narrows before anyone has touched the camera, so the page is fitted to the size it settles at.
  result.current.onResize({ width: 200, height: 600 });
  const settled = openingView(PAGE, { width: 200, height: 600 }, OPENING);
  expect(canvas.getView()).toEqual(settled);
  expect(settled.scale.x).toBeLessThan(1);
  // The reader pans; a later resize keeps the camera where they put it, and so does one after that.
  const panned = { ...settled, x: settled.x + 40 };
  canvas.setView(panned);
  result.current.onResize({ width: 800, height: 600 });
  expect(canvas.getView()).toEqual(panned);
  canvas.setView(settled);
  result.current.onResize({ width: 300, height: 600 });
  expect(canvas.getView()).toEqual(settled);
});
