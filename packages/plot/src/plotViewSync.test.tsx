import { createScene, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { act, renderHook } from '@testing-library/react';
import { flushSync } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { plotRootOf, plotSpecs, replacePlotData, type PlotSceneData, type PlotSpec } from './plotScene';
import { usePlotPropsSync, type PlotDrawing } from './plotViewSync';
import { PLOT_THEME } from './theme';
import { setXyValue } from './xychart/edit';
import type { XyChartData } from './xychart/types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const DATA: XyChartData = {
  kind: 'xychart',
  x: { kind: 'band', categories: ['a', 'b'] },
  y: { min: 0, max: 10 },
  series: [{ kind: 'bar', values: [4, 6] }],
};
const DARK = { ...PLOT_THEME, axis: '#123456' };

function mounted(onChange = vi.fn()) {
  const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  for (const spec of plotSpecs(DATA, { id: 'p', box: { x: 0, y: 0, width: 400, height: 300 }, measure })) scene.add(spec as PlotSpec);
  const hook = renderHook((p: { data: XyChartData; drawing: PlotDrawing }) => usePlotPropsSync(scene, 'p', p.data, p.drawing, onChange), {
    initialProps: { data: DATA, drawing: { width: 400, height: 300, measure } as PlotDrawing },
  });
  return { scene, onChange, hook };
}

const barPose = (scene: ReturnType<typeof mounted>['scene']) => scene.get('p/bar:0:1' as NodeId)!.pose;

describe('usePlotPropsSync', () => {
  it('redraws for the current size and theme when an undo puts back marks drawn for older ones', () => {
    const { scene, onChange, hook } = mounted();
    const edited = setXyValue(DATA, 0, 1, 9);
    act(() => replacePlotData(scene, 'p', edited, { label: 'Edit value', measure }));
    expect(onChange).toHaveBeenLastCalledWith(edited);
    hook.rerender({ data: edited, drawing: { width: 800, height: 300, theme: DARK, measure } });
    act(() => scene.history.undo());
    const root = plotRootOf(scene.get('p' as NodeId))!;
    expect(root.data).toBe(DATA);
    expect(root.theme).toBe(DARK);
    const want = plotSpecs(DATA, { id: 'p', box: { x: 0, y: 0, width: 800, height: 300 }, theme: DARK, measure }).find((m) => m.id === 'p/bar:0:1')!;
    expect(barPose(scene)).toEqual(want.pose);
    expect(onChange).toHaveBeenLastCalledWith(DATA);
    act(() => scene.history.redo());
    const redone = plotSpecs(edited, { id: 'p', box: { x: 0, y: 0, width: 800, height: 300 }, theme: DARK, measure }).find((m) => m.id === 'p/bar:0:1')!;
    expect(barPose(scene)).toEqual(redone.pose);
  });

  it('leaves marks an undo puts back alone when nothing they were drawn for has changed', () => {
    const { scene, hook } = mounted();
    const before = barPose(scene);
    act(() => replacePlotData(scene, 'p', setXyValue(DATA, 0, 1, 9), { label: 'Edit value', measure }));
    hook.rerender({ data: DATA, drawing: { width: 400, height: 300, measure } });
    const entries = scene.historyEntries().length;
    act(() => scene.history.undo());
    expect(barPose(scene)).toEqual(before);
    expect(scene.historyEntries().length).toBe(entries);
  });

  it('keeps an edit when only the size changes, with the data prop left as it was', () => {
    const { scene, hook } = mounted();
    const edited = setXyValue(DATA, 0, 1, 9);
    act(() => replacePlotData(scene, 'p', edited, { label: 'Edit value', measure }));
    hook.rerender({ data: DATA, drawing: { width: 800, height: 300, measure } });
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toBe(edited);
    const want = plotSpecs(edited, { id: 'p', box: { x: 0, y: 0, width: 800, height: 300 }, measure }).find((m) => m.id === 'p/bar:0:1')!;
    expect(barPose(scene)).toEqual(want.pose);
  });

  const OTHER: XyChartData = { ...DATA, title: 'Other', series: [{ kind: 'bar', values: [1, 2] }] };

  it('clears the history when the host hands in a different chart, and keeps it for a copy of the one reported', () => {
    const { scene, onChange, hook } = mounted();
    const edited = setXyValue(DATA, 0, 1, 9);
    act(() => replacePlotData(scene, 'p', edited, { label: 'Edit value', measure }));
    // A structural copy of what onChange reported keeps undo.
    hook.rerender({ data: structuredClone(onChange.mock.lastCall![0]) as XyChartData, drawing: { width: 400, height: 300, measure } });
    expect(scene.history.canUndo()).toBe(true);
    // Another chart replaces the one the entries edited, so undo cannot bring the old one back over it.
    hook.rerender({ data: OTHER, drawing: { width: 400, height: 300, measure } });
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toBe(OTHER);
    expect(scene.history.canUndo()).toBe(false);
    act(() => { scene.history.undo(); });
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toBe(OTHER);
    expect(onChange).not.toHaveBeenCalledWith(DATA);
  });

  it('reports an undo only once its marks are drawn for the current theme', () => {
    let seen: unknown = null;
    const { scene, hook } = mounted(vi.fn(() => {
      seen = { theme: plotRootOf(scene.get('p' as NodeId))!.theme, bar: barPose(scene) };
    }));
    act(() => replacePlotData(scene, 'p', setXyValue(DATA, 0, 1, 9), { label: 'Edit value', measure }));
    hook.rerender({ data: DATA, drawing: { width: 400, height: 300, theme: DARK, measure } });
    act(() => { scene.history.undo(); });
    const want = plotSpecs(DATA, { id: 'p', box: { x: 0, y: 0, width: 400, height: 300 }, theme: DARK, measure }).find((m) => m.id === 'p/bar:0:1')!;
    expect(seen).toEqual({ theme: DARK, bar: want.pose });
  });

  it('lets a chart onChange hands in synchronously during an undo win, and does not report it back', () => {
    const calls: unknown[] = [];
    let hook: ReturnType<typeof mounted>['hook'] | null = null;
    const m = mounted(vi.fn((data: unknown) => {
      calls.push(data);
      if (data === DATA) flushSync(() => hook!.rerender({ data: OTHER, drawing: { width: 800, height: 300, measure } }));
    }));
    hook = m.hook;
    const { scene } = m;
    act(() => replacePlotData(scene, 'p', setXyValue(DATA, 0, 1, 9), { label: 'Edit value', measure }));
    hook.rerender({ data: DATA, drawing: { width: 800, height: 300, measure } });
    calls.length = 0;
    act(() => { scene.history.undo(); });
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toBe(OTHER);
    const want = plotSpecs(OTHER, { id: 'p', box: { x: 0, y: 0, width: 800, height: 300 }, measure }).find((k) => k.id === 'p/bar:0:1')!;
    expect(barPose(scene)).toEqual(want.pose);
    expect(calls).toEqual([DATA]);
    expect([scene.history.canUndo(), scene.history.canRedo()]).toEqual([false, false]);
  });
});
