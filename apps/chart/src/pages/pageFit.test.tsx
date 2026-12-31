import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { addPage, createScene, resizePage, zoomAt } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { CHART_LAYERS, CHART_REGISTRY, type ChartData, type ChartLayer, type ChartPose } from '../chartDocument';
import { emptyChart } from '../chartPersistence';
import { useChartPages } from './useChartPages';
import { useFittedView, useViewPlace } from './useFittedView';

afterEach(cleanup);

const DIMS = { width: 800, height: 600 };
const BIG = { width: 10_000, height: 8_000 };

/** Whether all of a {@link BIG} page at the world origin is on screen under `view`. */
const showsAll = (view: View): boolean =>
  view.x <= 0 && view.y <= 0
  && (BIG.width - view.x) * view.scale.x <= DIMS.width && (BIG.height - view.y) * view.scale.y <= DIMS.height;

function chart() {
  const file = emptyChart();
  const scene = createScene<ChartData, ChartLayer, ChartPose>({
    systemLayers: CHART_LAYERS, registry: CHART_REGISTRY, initial: file.specs, doc: file.doc,
  });
  const { result, rerender } = renderHook((dims) => {
    const place = useViewPlace(scene, 0);
    const fitted = useFittedView(scene, dims, place);
    return { ...fitted, pages: useChartPages(scene, fitted.view, dims, fitted.setView, fitted.fitTo, place.moved !== null) };
  }, { initialProps: DIMS });
  return { scene, now: () => result.current, rerender };
}

it('stays on a page it is fitted to when the page is moved, whether or not anyone went to it', () => {
  const { scene, now } = chart();
  act(() => { addPage(scene, { id: 'page-2', width: 1056, height: 816 }); });
  const first = now().view;
  act(() => now().pages.move('page-1', 1));
  expect(now().pages.shown?.id).toBe('page-1');
  expect(now().view.x).toBeCloseTo(first.x + 1096, 6);
  act(() => { scene.undo(); });
  expect(now().view).toEqual(first);
  // The view follows the page visited by tab.
  act(() => now().pages.goTo('page-2'));
  const second = now().view;
  act(() => now().pages.move('page-2', 0));
  expect(now().pages.shown?.id).toBe('page-2');
  expect(now().view.x).toBeCloseTo(second.x - 1096, 6);
});

describe('fitting a page larger than ten workspaces', () => {
  it('shows the whole page, by a recenter and by its tab', () => {
    const { scene, now } = chart();
    act(() => { resizePage(scene, 'page-1', BIG); });
    expect(showsAll(now().view)).toBe(true);
    act(() => now().setView({ x: 5000, y: 5000, scale: { x: 1, y: 1 } }));
    act(() => now().pages.goTo('page-1'));
    expect(showsAll(now().view)).toBe(true);
    // The zoom actions keep their own floor, so a wheel from here comes back to it about the pointer.
    expect(zoomAt(now().view, { x: 400, y: 300 }, 0.9).scale).toEqual({ x: 0.1, y: 0.1 });
  });
});

it('refits a visited page on resize until the view is moved', () => {
  const { scene, now, rerender } = chart();
  act(() => { addPage(scene, { id: 'page-2', width: 1056, height: 816 }); });
  act(() => now().pages.goTo('page-2'));
  const before = now().view.scale.x;
  rerender({ width: 400, height: 600 });
  expect(now().view.scale.x).toBeLessThan(before);
  expect(now().pages.shown?.id).toBe('page-2');
  const moved = { ...now().view, x: now().view.x + 20 };
  act(() => now().setView(moved));
  rerender(DIMS);
  expect(now().view).toEqual(moved);
});

it('fits the page that takes a deleted page’s place and restores the fit on undo', () => {
  const { scene, now } = chart();
  act(() => {
    addPage(scene, { id: 'page-2', width: 1056, height: 816 });
    addPage(scene, { id: 'page-3', width: 1056, height: 816 });
  });
  act(() => now().fitTo('page-2'));
  act(() => now().pages.remove('page-2'));
  expect(now().pages.shown?.id).toBe('page-3');
  act(() => { scene.undo(); });
  expect(now().pages.shown?.id).toBe('page-2');
});
