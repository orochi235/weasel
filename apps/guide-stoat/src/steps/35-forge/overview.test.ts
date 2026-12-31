import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  DEFAULT_MIN_ZOOM, asNodeId, pagesBounds, zoomAt, type SceneCanvasApi, type SceneCanvasViewport,
} from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { OVERVIEW } from '../31-themes/shell';
import { PAGE_SIZE } from './document';
import { useOverviewFit } from './overview';

/** The box around `count` of Stoat's pages, side by side with the page run's gap between them. */
const runOf = (count: number) => pagesBounds(Array.from({ length: count }, (_, i) => (
  { id: asNodeId(`page-${i + 1}`), index: i, x: i * (PAGE_SIZE.width + 40), y: 0, ...PAGE_SIZE }
)))!;

/** The overview over `run`, the views it was handed, and its zoom limits. */
function overviewOf(run: ReturnType<typeof runOf>) {
  const setView = vi.fn<(view: View) => void>();
  const overview = { setView } as unknown as SceneCanvasApi;
  const hook = renderHook(({ key }) => useOverviewFit(overview, run, key), { initialProps: { key: 0 } });
  return { setView, hook };
}
const minOf = (limit: SceneCanvasViewport['zoom' | 'touchZoom']) => (limit as { min: number }).min;

it('shows all four pages of a run the page strip grew, and zooms from there one step at a time', () => {
  const run = runOf(4);
  const { setView, hook } = overviewOf(run);
  const view = setView.mock.calls[0]![0];
  expect((run.x - view.x) * view.scale.x).toBeGreaterThanOrEqual(0);
  expect((run.x + run.width - view.x) * view.scale.x).toBeLessThanOrEqual(OVERVIEW.width);
  for (const limit of [hook.result.current.zoom, hook.result.current.touchZoom]) {
    expect(minOf(limit)).toBeLessThanOrEqual(view.scale.x);
    const next = zoomAt(view, { x: 0, y: 0 }, 1.25, { min: minOf(limit) });
    expect(next.scale.x / view.scale.x).toBeCloseTo(1.25);
  }
});

it("keeps the canvas's own zoom limit for a run that fits above it", () => {
  const { setView, hook } = overviewOf(runOf(1));
  expect(setView.mock.calls[0]![0].scale.x).toBeGreaterThan(DEFAULT_MIN_ZOOM);
  expect(minOf(hook.result.current.zoom)).toBe(DEFAULT_MIN_ZOOM);
});

it('fits the overview again for another document whose pages take the same room', () => {
  const { setView, hook } = overviewOf(runOf(2));
  expect(setView).toHaveBeenCalledTimes(1);
  hook.rerender({ key: 0 });
  expect(setView).toHaveBeenCalledTimes(1);
  hook.rerender({ key: 1 });
  expect(setView).toHaveBeenCalledTimes(2);
  expect(setView.mock.calls[1]![0]).toEqual(setView.mock.calls[0]![0]);
});
