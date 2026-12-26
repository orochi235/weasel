import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  DEFAULT_MIN_ZOOM, HOME_VIEW, asNodeId, pagesBounds, zoomAt,
  type SceneCanvasApi, type SceneCanvasViewport, type View,
} from '@weasel-js/core';
import { PAGE_SIZE } from './document';
import { useOverviewFit } from './overview';

const OVERVIEW = { width: 240, height: 130 };

/** The box around `count` default pages side by side, with the page run's gap between them. */
const runOf = (count: number) => pagesBounds(Array.from({ length: count }, (_, i) => (
  { id: asNodeId(`page-${i}`), index: i, x: i * (PAGE_SIZE.width + 40), y: 0, ...PAGE_SIZE }
)))!;

/** The view a run is fitted at, from home, and the overview's zoom limits then. */
function fitted(run: ReturnType<typeof runOf>) {
  const setView = vi.fn<(next: (view: View) => View) => void>();
  const overview = { setView } as unknown as SceneCanvasApi;
  const { result } = renderHook(() => useOverviewFit(overview, run, OVERVIEW));
  expect(setView).toHaveBeenCalledTimes(1);
  return { view: setView.mock.calls[0]![0](HOME_VIEW), viewport: result.current };
}
const minOf = (limit: SceneCanvasViewport['zoom' | 'touchZoom']) => (limit as { min: number }).min;

it.each([4, 12])('shows the whole run of %i pages, and zooms from there one step at a time', (count) => {
  const run = runOf(count);
  const { view, viewport } = fitted(run);
  expect(view.scale.x).toBeLessThan(DEFAULT_MIN_ZOOM);
  expect((run.x - view.x) * view.scale.x).toBeGreaterThanOrEqual(0);
  expect((run.x + run.width - view.x) * view.scale.x).toBeLessThanOrEqual(OVERVIEW.width);
  for (const limit of [viewport.zoom, viewport.touchZoom]) {
    const next = zoomAt(view, { x: 0, y: 0 }, 1.25, { min: minOf(limit) });
    expect(next.scale.x / view.scale.x).toBeCloseTo(1.25);
  }
});

it("keeps the canvas's own zoom limit for a run that fits above it", () => {
  const { view, viewport } = fitted(runOf(2));
  expect(view.scale.x).toBeGreaterThan(DEFAULT_MIN_ZOOM);
  expect([viewport.zoom, viewport.touchZoom].map(minOf)).toEqual([DEFAULT_MIN_ZOOM, DEFAULT_MIN_ZOOM]);
});
