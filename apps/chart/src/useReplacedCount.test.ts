import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { createScene } from '@weasel-js/core';
import { CHART_LAYERS, CHART_REGISTRY, type ChartData, type ChartLayer, type ChartPose } from './chartDocument';
import { emptyChart, replaceChart } from './chartPersistence';
import { useReplacedCount } from './useReplacedCount';

afterEach(cleanup);

describe('useReplacedCount', () => {
  it('counts an undo and a redo across a replacement as replacing the chart again', () => {
    const scene = createScene<ChartData, ChartLayer, ChartPose>({ systemLayers: CHART_LAYERS, registry: CHART_REGISTRY });
    const { result } = renderHook(() => useReplacedCount(scene));
    expect(result.current).toBe(0);
    act(() => { replaceChart(scene, emptyChart('flowchart'), 'New chart'); });
    expect(result.current).toBe(1);
    act(() => { scene.undo(); });
    expect(result.current).toBe(2);
    act(() => { scene.redo(); });
    expect(result.current).toBe(3);
  });
});
