import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DEFAULT_MIN_ZOOM, pagesBounds, zoomAt, type SceneCanvasApi, type SceneCanvasViewport } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { ID, PAGE_SIZE } from './document';
import { LARGE, LARGE_PAGE_SIZE } from './large';
import { OVERVIEW, useOverviewFit } from './overview';

/** The box around `count` pages of one size, side by side. */
const runOf = (count: number, size: { width: number; height: number }) => (
  pagesBounds(Array.from({ length: count }, (_, i) => ({ id: ID.page1, index: i, x: i * size.width, y: 0, ...size })))!
);

/** The view a run is fitted at, and the overview's zoom limits then. */
function fitted(run: ReturnType<typeof runOf>) {
  const setView = vi.fn<(view: View) => void>();
  const overview = { setView } as unknown as SceneCanvasApi;
  const { result } = renderHook(() => useOverviewFit(overview, run, 0));
  expect(setView).toHaveBeenCalledTimes(1);
  return { view: setView.mock.calls[0]![0], viewport: result.current };
}
const minOf = (limit: SceneCanvasViewport['zoom' | 'touchZoom']) => (limit as { min: number }).min;

it('shows every page of the large document, and zooms from there one step at a time', () => {
  const run = runOf(LARGE.pages, LARGE_PAGE_SIZE);
  const { view, viewport } = fitted(run);
  const left = (run.x - view.x) * view.scale.x;
  const right = (run.x + run.width - view.x) * view.scale.x;
  expect(left).toBeGreaterThanOrEqual(0);
  expect(right).toBeLessThanOrEqual(OVERVIEW.width);
  for (const limit of [viewport.zoom, viewport.touchZoom]) {
    const next = zoomAt(view, { x: 0, y: 0 }, 1.25, { min: minOf(limit) });
    expect(next.scale.x / view.scale.x).toBeCloseTo(1.25);
  }
});

it("keeps the canvas's own zoom limit for a document that fits above it", () => {
  const { view, viewport } = fitted(runOf(2, PAGE_SIZE));
  expect(view.scale.x).toBeGreaterThan(DEFAULT_MIN_ZOOM);
  expect([viewport.zoom, viewport.touchZoom].map(minOf)).toEqual([DEFAULT_MIN_ZOOM, DEFAULT_MIN_ZOOM]);
});

it('fits again for another document over the same pages, and not for a change that moves none', () => {
  const setView = vi.fn<(view: View) => void>();
  const overview = { setView } as unknown as SceneCanvasApi;
  const run = runOf(2, PAGE_SIZE);
  const { rerender } = renderHook(({ documents, box }) => useOverviewFit(overview, box, documents), {
    initialProps: { documents: 0, box: run },
  });
  expect(setView).toHaveBeenCalledTimes(1);
  // A rename hands the hook the same box.
  rerender({ documents: 0, box: run });
  expect(setView).toHaveBeenCalledTimes(1);
  // New puts another document in the scene's place, its pages where the last one's were.
  rerender({ documents: 1, box: run });
  expect(setView).toHaveBeenCalledTimes(2);
  expect(setView.mock.calls[1]![0]).toEqual(setView.mock.calls[0]![0]);
});
