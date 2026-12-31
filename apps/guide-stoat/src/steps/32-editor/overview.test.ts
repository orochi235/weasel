import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DEFAULT_MIN_ZOOM, pagesBounds, zoomAt, type SceneCanvasApi, type SceneCanvasViewport } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { ID, PAGE_SIZE } from './document';
import { OVERVIEW, useOverviewFit } from './overview';

/** The box around `count` default pages side by side, with a page run's gap between each two. */
const runOf = (count: number) => pagesBounds(Array.from({ length: count }, (_, i) => (
  { id: ID.page1, index: i, x: i * (PAGE_SIZE.width + 40), y: 0, ...PAGE_SIZE }
)))!;
const minOf = (limit: SceneCanvasViewport['zoom' | 'touchZoom']) => (limit as { min: number }).min;

/** The overview's fit over a run, as a hook whose run and document count can change. */
function overviewOf(count: number) {
  const setView = vi.fn<(view: View) => void>();
  const overview = { setView } as unknown as SceneCanvasApi;
  const hook = renderHook(
    ({ run, documents }) => useOverviewFit(overview, run, documents),
    { initialProps: { run: runOf(count), documents: 0 } },
  );
  return { setView, hook };
}

it.each([4, 5])('shows all %i default pages, and zooms from there one step at a time', (count) => {
  const { setView, hook } = overviewOf(count);
  const run = runOf(count);
  const view = setView.mock.calls[0]![0];
  expect((run.x - view.x) * view.scale.x).toBeGreaterThanOrEqual(0);
  expect((run.x + run.width - view.x) * view.scale.x).toBeLessThanOrEqual(OVERVIEW.width);
  for (const limit of [hook.result.current.zoom, hook.result.current.touchZoom]) {
    const next = zoomAt(view, { x: 0, y: 0 }, 1.25, { min: minOf(limit) });
    expect(next.scale.x / view.scale.x).toBeCloseTo(1.25);
  }
});

it("keeps the canvas's own zoom limit for the two-page starter", () => {
  const { setView, hook } = overviewOf(2);
  expect(setView.mock.calls[0]![0].scale.x).toBeGreaterThan(DEFAULT_MIN_ZOOM);
  expect([hook.result.current.zoom, hook.result.current.touchZoom].map(minOf)).toEqual([DEFAULT_MIN_ZOOM, DEFAULT_MIN_ZOOM]);
});

it('fits again for another document with the same page bounds, and not on a render that changes neither', () => {
  const setView = vi.fn<(view: View) => void>();
  const overview = { setView } as unknown as SceneCanvasApi;
  // Stoat memoizes the box on its numbers, so a rename hands the same object back.
  const run = runOf(2);
  const hook = renderHook(({ documents }) => useOverviewFit(overview, run, documents), { initialProps: { documents: 0 } });
  hook.rerender({ documents: 0 });
  expect(setView).toHaveBeenCalledTimes(1);
  hook.rerender({ documents: 1 });
  expect(setView).toHaveBeenCalledTimes(2);
});
