/** `EffectChart` over the real `DiagramView`, whose ref the tests read the view through. */
import { act, cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UseSelectionOptions } from '@weasel-js/editing';
import type { DiagramViewApi, DiagramViewProps } from '../DiagramView';

const picks: { now: () => readonly string[] } = { now: () => [] };
const view: { api: DiagramViewApi | null } = { api: null };
vi.mock('../DiagramView', async (original) => {
  const { forwardRef, useImperativeHandle, useLayoutEffect, useRef } = await import('react');
  const real = await original<typeof import('../DiagramView')>();
  return {
    ...real,
    DiagramView: forwardRef<DiagramViewApi, DiagramViewProps>(function Watched(props, ref) {
      const own = useRef<DiagramViewApi>(null);
      useImperativeHandle(ref, () => own.current!);
      useLayoutEffect(() => { view.api = own.current; });
      return <real.DiagramView {...props} ref={own} />;
    }),
  };
});

vi.mock('@weasel-js/editing', async (original) => {
  const real = await original<typeof import('@weasel-js/editing')>();
  return {
    ...real,
    useSelection: (options: UseSelectionOptions) => {
      const api = real.useSelection(options);
      picks.now = () => api.get();
      return api;
    },
  };
});

import { EffectChart, type EffectChartProps } from './EffectChart';
import { lanes } from './lanes';
import { rack } from './rack';
import { SKIP } from './skipFixture';
import type { EffectPipeline } from './types';

afterEach(() => {
  cleanup();
  view.api = null;
});

const PIPELINE: EffectPipeline = { stages: [{ id: 'blur', title: 'Blur' }], wires: [] };
/** Canvas pixels per world unit. */
const scale = () => 100 / (view.api!.worldAt(100, 0)!.x - view.api!.worldAt(0, 0)!.x);

describe('EffectChart opening scale', () => {
  it('opens at a minScale above 1', () => {
    render(<EffectChart pipeline={PIPELINE} width={400} height={300} minScale={1.5} />);
    expect(scale()).toBeCloseTo(1.5);
  });
});

describe('EffectChart in one view', () => {
  const both = (title: string): EffectPipeline => ({ stages: [{ id: 'blur', title }, { id: 'mix', title: 'Mix' }], wires: [] });
  const only: EffectPipeline = { stages: [{ id: 'mix', title: 'Mix' }], wires: [] };
  const chart = (pipeline: EffectPipeline, extra: Partial<EffectChartProps> = {}) => <EffectChart pipeline={pipeline} width={400} height={300} {...extra} />;
  const click = (container: HTMLElement, id: string) => act(() => {
    const { x, y, width, height } = view.api!.rectOf(id)!;
    for (const type of ['pointerdown', 'pointerup']) {
      container.querySelector('canvas')!.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x + width / 2, clientY: y + height / 2, pointerId: 1, button: 0, buttons: 1 }));
    }
  });
  const pan = (container: HTMLElement) => act(() => {
    container.querySelector('canvas')!.dispatchEvent(new WheelEvent('wheel', { deltaX: 40, deltaY: 30, bubbles: true, cancelable: true }));
  });
  const settle = () => act(async () => {});
  const at = () => view.api!.worldAt(0, 0);

  it('keeps the pick on a stage the next pipeline still has, and hears null for one it lacks', async () => {
    const onSelect = vi.fn();
    const { container, rerender } = render(chart(both('Blur'), { onSelect }));
    click(container, 'blur');
    rerender(chart(both('Soften'), { onSelect }));
    await settle();
    expect(picks.now()).toEqual(['blur']);
    rerender(chart(both('Soften'), { onSelect, look: rack }));
    await settle();
    expect(picks.now()).toEqual(['blur']);
    expect(onSelect.mock.calls).toEqual([['blur']]);
    rerender(chart(only, { onSelect }));
    await settle();
    expect(picks.now()).toEqual([]);
    expect(onSelect.mock.calls).toEqual([['blur'], [null]]);
  });

  it('hears null once when the stage `selected` names goes, and picks it again when it is back', async () => {
    const onSelect = vi.fn();
    const { rerender } = render(chart(both('Blur'), { onSelect, selected: 'blur' }));
    expect(picks.now()).toEqual(['blur']);
    rerender(chart(only, { onSelect, selected: 'blur' }));
    await settle();
    expect(picks.now()).toEqual([]);
    expect(onSelect.mock.calls).toEqual([[null]]);
    rerender(chart(both('Blur'), { onSelect, selected: 'blur' }));
    await settle();
    expect(picks.now()).toEqual(['blur']);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('opens each new pipeline and look as a chart mounted with it does, and leaves the view alone for a run', async () => {
    const opened = (pipeline: EffectPipeline, extra: Partial<EffectChartProps> = {}) => {
      const { unmount } = render(chart(pipeline, extra));
      const got = [at(), scale()];
      unmount();
      return got;
    };
    const wide = opened(SKIP);
    const small = opened(both('Blur'));
    const racked = opened(SKIP, { look: rack });
    const laned = opened(SKIP, { look: lanes });
    const { container, rerender } = render(chart(both('Blur')));
    for (const [next, want] of [[chart(SKIP), wide], [chart(SKIP, { look: rack }), racked], [chart(SKIP, { look: lanes }), laned], [chart(both('Blur')), small]] as const) {
      pan(container);
      rerender(next);
      await settle();
      expect([at(), scale()]).toEqual(want);
    }
    pan(container);
    const panned = at();
    expect(panned).not.toEqual(small[0]);
    rerender(chart(both('Blur'), { run: { stages: { blur: { cost: 3 } } } }));
    await settle();
    expect(at()).toEqual(panned);
  });
});
