import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { createScene, resizePage, zoomAt, type View } from '@weasel-js/core';
import { CHART_LAYERS, CHART_REGISTRY, type ChartData, type ChartLayer, type ChartPose } from '../chartDocument';
import { emptyChart } from '../chartPersistence';
import { useChartPages } from './useChartPages';
import { useFittedView } from './useFittedView';

afterEach(cleanup);

const DIMS = { width: 800, height: 600 };
const BIG = { width: 10_000, height: 8_000 };

/** Whether all of a {@link BIG} page at the world origin is on screen under `view`. */
const showsAll = (view: View): boolean =>
  view.x <= 0 && view.y <= 0
  && (BIG.width - view.x) * view.scale.x <= DIMS.width && (BIG.height - view.y) * view.scale.y <= DIMS.height;

describe('fitting a page larger than ten workspaces', () => {
  it('shows the whole page, by a recenter and by its tab', () => {
    const file = emptyChart();
    const scene = createScene<ChartData, ChartLayer, ChartPose>({
      systemLayers: CHART_LAYERS, registry: CHART_REGISTRY, initial: file.specs, doc: file.doc,
    });
    resizePage(scene, 'page-1', BIG);
    const { result } = renderHook(() => {
      const fitted = useFittedView(scene, DIMS);
      return { ...fitted, pages: useChartPages(scene, fitted.view, DIMS, fitted.setView) };
    });
    expect(showsAll(result.current.view)).toBe(true);
    act(() => result.current.setView({ x: 5000, y: 5000, scale: { x: 1, y: 1 } }));
    act(() => result.current.pages.goTo('page-1'));
    expect(showsAll(result.current.view)).toBe(true);
    // The zoom actions keep their own floor, so a wheel from here comes back to it about the pointer.
    expect(zoomAt(result.current.view, { x: 400, y: 300 }, 0.9).scale).toEqual({ x: 0.1, y: 0.1 });
  });
});
