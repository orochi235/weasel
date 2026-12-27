import { describe, it, expect, vi, beforeAll } from 'vitest';
import { useMemo, useState } from 'react';
import { renderHook, act } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { reportRouteConflicts, resolveParams, type ActionsRegistry } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { createScene, type NodeId, type Scene, SceneCanvas, useHandTool } from '@weasel-js/core';
import { useMeasureTool } from './useMeasureTool';
import { createMeasurements, measureIds } from './measurements';
import { measureEndsOf } from './measurement';
import { createMeasurementsContribution } from './measureContribution';
import { measureEndSource } from './measureHit';
import { MEASURE_ACTION_IDS } from './actionIds';
import { useEyedropperTool, useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';

const ms0 = () => createMeasurements({ layer: 'notes' });

describe('useMeasureTool — the tool', () => {
  it('declares the ruler glyph and the M key', () => {
    const { result } = renderHook(() => useMeasureTool({ measurements: ms0() }));
    expect(result.current.presentation?.icon).toBe('core:measure');
    expect(result.current.keybinding).toEqual({ key: 'M' });
  });

  it('hands the drag the latest angle step, without minting a new tool', () => {
    const ms = ms0();
    const { result, rerender } = renderHook(({ step }) => useMeasureTool({ measurements: ms, angleStep: step }), {
      initialProps: { step: Math.PI / 4 },
    });
    const tool = result.current;
    const drag = tool.bindings?.find((b) => b.actionId === MEASURE_ACTION_IDS.measure);
    expect(resolveParams(drag?.opts?.params)).toEqual({ angleStep: Math.PI / 4 });
    rerender({ step: Math.PI / 2 });
    expect(result.current).toBe(tool);
    expect(resolveParams(drag?.opts?.params)).toEqual({ angleStep: Math.PI / 2 });
  });

  it('shares its angle step on the measurements, so an end drag under any tool turns at it', () => {
    const ms = ms0();
    const { rerender, unmount } = renderHook(({ step }) => useMeasureTool({ measurements: ms, angleStep: step }), {
      initialProps: { step: Math.PI / 4 as number | undefined },
    });
    expect(ms.angleStep?.get()).toBe(Math.PI / 4);
    rerender({ step: undefined });
    expect(ms.angleStep?.get()).toBeUndefined();
    rerender({ step: Math.PI / 2 });
    expect(ms.angleStep?.get()).toBe(Math.PI / 2);
    unmount();
    expect(ms.angleStep?.get()).toBeUndefined();
  });

  it('reports no route conflicts', () => {
    const { result } = renderHook(() => useMeasureTool({ measurements: ms0() }));
    expect(reportRouteConflicts({ registry: [result.current] }, () => {})).toEqual([]);
  });

  it('says while it is active, and drops a drawing in progress when it is not', () => {
    const ms = ms0();
    const { result } = renderHook(() => useMeasureTool({ measurements: ms }));
    act(() => { result.current.onActivate?.(); });
    expect(ms.measuring.get()).toBe(true);
    act(() => { result.current.onDeactivate?.(); });
    expect(ms.measuring.get()).toBe(false);
  });
});

describe('measurements through <SceneCanvas>', () => {
  beforeAll(() => {
    const proto = HTMLCanvasElement.prototype as unknown as {
      getContext: (...args: unknown[]) => unknown;
      setPointerCapture: (...args: unknown[]) => void;
      releasePointerCapture: (...args: unknown[]) => void;
    };
    proto.getContext = vi.fn(() => null);
    proto.setPointerCapture = vi.fn();
    proto.releasePointerCapture = vi.fn();
  });

  type Pose = { x: number; y: number; width: number; height: number };
  type S = Scene<{ kind?: string }, 'main' | 'notes', Pose>;
  let registry: ActionsRegistry | null = null;
  let selectionApi: ReturnType<typeof useSelection>;
  let scene: S;
  let ms: ReturnType<typeof createMeasurements>;
  const onPick = vi.fn();
  const onView = vi.fn();

  function Probe() {
    registry = useActionsRegistry();
    return null;
  }

  function Harness({ shortcut }: { shortcut?: string }) {
    const [m] = useState(ms0);
    ms = m;
    const measure = useMeasureTool({ measurements: m, ...(shortcut ? { keybinding: { key: shortcut } } : {}) });
    const eyedropper = useEyedropperTool({ onPick, colorOf: () => '#7fb069' });
    const hand = useHandTool();
    const [s] = useState(() => {
      const made = createScene<{ kind?: string }, 'main' | 'notes', Pose>({
        systemLayers: [{ id: 'main' }, { id: 'notes', annotation: true }],
      });
      made.add({ kind: 'mark', layer: 'main', data: { kind: 'box' }, pose: { x: 300, y: 300, width: 20, height: 20 } });
      return made;
    });
    scene = s;
    const selection = useSelection({ mode: 'multiple', scene: s });
    selectionApi = selection;
    const ambient = useMemo(() => [createMeasurementsContribution(s as never, m)], [s, m]);
    const snap = useMemo(() => ({ sources: [measureEndSource()] }), []);
    return (
      <SceneCanvas
        features={[presets.draw]} scene={s} selection={selection} layers={{}} width={400} height={400}
        tools={{ measure, eyedropper, hand }} ambient={ambient} snap={snap} onViewChange={onView}
      >
        <Probe />
      </SceneCanvas>
    );
  }

  const pointer = (canvas: Element, type: string, x: number, y: number) =>
    canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
  const drag = (canvas: Element, from: [number, number], to: [number, number]) => act(() => {
    pointer(canvas, 'pointerdown', ...from);
    pointer(canvas, 'pointermove', (from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
    pointer(canvas, 'pointermove', ...to);
    pointer(canvas, 'pointerup', ...to);
  });
  const click = (canvas: Element, x: number, y: number) => act(() => {
    pointer(canvas, 'pointerdown', x, y);
    pointer(canvas, 'pointerup', x, y);
  });
  const press = (k: string, code: string) => act(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: k, code }));
  });
  const key = (k: string) => act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
  const ids = () => measureIds(scene as never, ms);
  const box = () => [...scene.renderOrder()].find((id) => scene.get(id)!.layer === 'main')!;

  function mountWithTwo() {
    const { container } = render(<Harness />);
    const canvas = container.querySelector('canvas')!;
    press('m', 'KeyM');
    drag(canvas, [20, 20], [80, 100]);
    drag(canvas, [20, 200], [120, 200]);
    return canvas;
  }

  it.each([['the same', 'M'], ['another', 'K']])('keeps the drawing in progress when a render hands it %s shortcut, inline', (_, next) => {
    const { container, rerender } = render(<Harness shortcut="M" />);
    const canvas = container.querySelector('canvas')!;
    press('m', 'KeyM');
    act(() => {
      pointer(canvas, 'pointerdown', 20, 20);
      pointer(canvas, 'pointermove', 50, 60);
      pointer(canvas, 'pointermove', 80, 100);
    });
    const draft = ms.draft.get();
    expect(draft).not.toBeNull();
    rerender(<Harness shortcut={next} />);
    expect(ms.draft.get()).toBe(draft);
    expect(ms.measuring.get()).toBe(true);
    act(() => { pointer(canvas, 'pointerup', 80, 100); });
    expect(ids()).toHaveLength(1);
  });

  it('keeps the measurements, and the pick, when the tool changes', () => {
    mountWithTwo();
    expect(ids()).toHaveLength(2);
    const picked = ms.picked.get();
    press('v', 'KeyV');
    expect(ids()).toHaveLength(2);
    expect(ms.picked.get()).toBe(picked);
  });

  it('leaves the pick alone on Escape under the select tool', () => {
    mountWithTwo();
    const picked = ms.picked.get();
    press('v', 'KeyV');
    key('Escape');
    expect(ms.picked.get()).toBe(picked);
  });

  it('drops the pick on Escape under the measure tool', () => {
    mountWithTwo();
    key('Escape');
    expect(ms.picked.get()).toBeNull();
  });

  it('picks a measurement clicked under the select tool, keeping the selection, and moves the selection by it', () => {
    const canvas = mountWithTwo();
    const [first] = ids();
    press('v', 'KeyV');
    act(() => { selectionApi.set([box() as NodeId]); });
    click(canvas, 50, 60);
    expect(ms.picked.get()).toBe(first);
    expect(selectionApi.get()).toEqual([box()]);
    act(() => { registry!.trigger(MEASURE_ACTION_IDS.moveBy); });
    expect(scene.get(box())!.pose).toMatchObject({ x: 360, y: 380 });
  });

  it('samples under the eyedropper a click on a measurement, which is chrome, not content', () => {
    const canvas = mountWithTwo();
    const picked = ms.picked.get();
    press('i', 'KeyI');
    act(() => { scene.add({ kind: 'mark', layer: 'main', data: { kind: 'box' }, pose: { x: 30, y: 40, width: 40, height: 40 } }); });
    onPick.mockClear();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      click(canvas, 50, 60);
      expect(onPick).toHaveBeenCalledExactlyOnceWith('#7fb069');
      expect(ms.picked.get()).toBe(picked);
      expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('exclusive claim'));
    } finally {
      warn.mockRestore();
    }
  });

  it('pans under the hand tool a drag starting on a measurement, leaving the measurement where it was', () => {
    const canvas = mountWithTwo();
    const [first] = ids();
    const ends = measureEndsOf(scene.get(first));
    const picked = ms.picked.get();
    press('h', 'KeyH');
    onView.mockClear();
    drag(canvas, [50, 60], [150, 160]);
    expect(measureEndsOf(scene.get(first))).toEqual(ends);
    expect(ms.picked.get()).toBe(picked);
    expect(onView).toHaveBeenCalled();
  });

  it('measures from an existing end, which its snap source offers', () => {
    const canvas = mountWithTwo();
    drag(canvas, [82, 98], [200, 98]);
    const newest = ids().at(-1)!;
    expect(measureEndsOf(scene.get(newest))?.start).toEqual({ x: 80, y: 100 });
  });
});
