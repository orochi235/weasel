import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { type FeaturePreset } from '@weasel-js/core';
import * as textTools from '@weasel-js/text-tools/presets';
import { chartPrefs } from './prefs';
import { useChartSnap } from './useChartSnap';
import * as presets from '@weasel-js/editing/presets';

afterEach(() => {
  // The store caches what it read, so clearing storage alone would leak prefs into the next test.
  chartPrefs().reset();
  localStorage.clear();
});

const PAGE = { x: 0, y: 0, width: 1056, height: 816 };
const PAGES = [{ ...PAGE, id: 'page-1', index: 0 }];

const presetOf = (features: readonly FeaturePreset[]) => features.find((f) => f !== presets.draw && f !== textTools.textTools);
const sourceIds = (preset: FeaturePreset | undefined) => (preset?.snapSources ?? []).map((s) => s.id).sort();

describe('useChartSnap', () => {
  it('starts with no grid, no grid snap, and alignment and spacing snaps on', () => {
    const { result } = renderHook(() => useChartSnap(PAGE, PAGES, '#ffffff'));
    expect(result.current.gridLayer).toBeUndefined();
    expect(result.current.snap.sources ?? []).toEqual([]);
    expect(result.current.features.slice(0, 2)).toEqual([presets.draw, textTools.textTools]);
    expect(sourceIds(presetOf(result.current.features))).toEqual(['alignment', 'spacing']);
  });

  it('draws the grid and snaps to it while their prefs are on', () => {
    const { result } = renderHook(() => useChartSnap(PAGE, PAGES, '#ffffff'));
    act(() => { chartPrefs().set('view.gridVisible', true); });
    expect(result.current.gridLayer).toBeDefined();
    expect(result.current.snap.sources ?? []).toEqual([]);
    act(() => { chartPrefs().set('view.snapToGrid', true); });
    expect(result.current.snap.sources?.map((s) => s.id)).toEqual(['grid']);
  });

  it('keeps alignment without spacing and its readout, and drops the preset with both off', () => {
    const { result } = renderHook(() => useChartSnap(PAGE, PAGES, '#ffffff'));
    act(() => { chartPrefs().set('view.spacingSnap', false); });
    expect(sourceIds(presetOf(result.current.features))).toEqual(['alignment']);
    expect(presetOf(result.current.features)?.contributions ?? []).toEqual([]);
    act(() => { chartPrefs().set('view.alignmentSnap', false); });
    expect(result.current.features).toEqual([presets.draw, textTools.textTools]);
  });

  it('keeps every value by identity across renders until its prefs change', () => {
    act(() => {
      chartPrefs().set('view.gridVisible', true);
      chartPrefs().set('view.snapToGrid', true);
    });
    const { result, rerender } = renderHook(() => useChartSnap(PAGE, PAGES, '#ffffff'));
    const first = result.current;
    rerender();
    expect(result.current.gridLayer).toBe(first.gridLayer);
    expect(result.current.snap).toBe(first.snap);
    expect(result.current.features).toBe(first.features);
    act(() => { chartPrefs().set('view.gridSpacing', 24); });
    expect(result.current.snap).not.toBe(first.snap);
    expect(result.current.gridLayer).not.toBe(first.gridLayer);
    expect(result.current.features).toBe(first.features);
  });
});
