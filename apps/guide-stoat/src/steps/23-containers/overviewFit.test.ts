import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DEFAULT_MIN_ZOOM, pagesBounds, zoomAt, type SceneCanvasApi, type SceneCanvasViewport } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { ID, PAGE_SIZE } from './document';
import { useOverviewFit } from './overviewFit';

const SIZE = { width: 240, height: 130 };

/** The box around `count` pages of the document's size, side by side. */
const runOf = (count: number) => (
  pagesBounds(Array.from({ length: count }, (_, i) => ({ id: ID.page1, index: i, x: i * PAGE_SIZE.width, y: 0, ...PAGE_SIZE })))!
);

/** The view a run is fitted at in an overview of `size`, and the overview's zoom limits then. */
function fitted(run: ReturnType<typeof runOf>, size = SIZE) {
  const setView = vi.fn<(view: View) => void>();
  const overview = { setView } as unknown as SceneCanvasApi;
  const { result } = renderHook(() => useOverviewFit(overview, run, size));
  expect(setView).toHaveBeenCalledTimes(1);
  return { view: setView.mock.calls[0]![0], viewport: result.current };
}
const minOf = (limit: SceneCanvasViewport['zoom' | 'touchZoom']) => (limit as { min: number }).min;

it.each([
  [4, SIZE], [5, SIZE], [5, { width: 180, height: 130 }], [12, SIZE],
])('shows the whole run of %i pages in a %o overview, and zooms from there', (count, size) => {
  const run = runOf(count);
  const { view, viewport } = fitted(run, size);
  expect((run.x - view.x) * view.scale.x).toBeGreaterThanOrEqual(0);
  expect((run.x + run.width - view.x) * view.scale.x).toBeLessThanOrEqual(size.width);
  for (const limit of [viewport.zoom, viewport.touchZoom]) {
    const next = zoomAt(view, { x: 0, y: 0 }, 1.25, { min: minOf(limit) });
    expect(next.scale.x / view.scale.x).toBeCloseTo(1.25);
  }
});

it("keeps the canvas's own zoom limit for a run that fits above it", () => {
  const { view, viewport } = fitted(runOf(1));
  expect(view.scale.x).toBeGreaterThan(DEFAULT_MIN_ZOOM);
  expect([viewport.zoom, viewport.touchZoom].map(minOf)).toEqual([DEFAULT_MIN_ZOOM, DEFAULT_MIN_ZOOM]);
});
