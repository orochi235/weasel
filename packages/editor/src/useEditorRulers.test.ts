import { act, renderHook } from '@testing-library/react';
import {
  createScene, HOME_VIEW, type CanvasExtensionApi, type ContributionFrameCtx, type SnapCollect,
} from '@weasel-js/core';
import type { ActionDeps, InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import type { UnitScope } from '@weasel-js/quantity';
import type { RulersSettings } from '@weasel-js/guides';
import { describe, expect, it } from 'vitest';
import { useEditorRulers } from './useEditorRulers';

const ROOT: UnitScope = { system: { base: 'px', units: { px: 1 } } };

/** The hook over settings held in state, as an app's prefs would hold them. */
function renderHeld(initial: RulersSettings) {
  let settings = initial;
  const writes: RulersSettings[] = [];
  const hook = renderHook(() => useEditorRulers({
    settings,
    setSettings: (next) => {
      settings = next;
      writes.push(next);
    },
    root: ROOT,
    origin: { x: 12, y: 24 },
  }));
  return { hook, writes };
}

describe('useEditorRulers', () => {
  it('hands out the rulers only while shown, and keeps the guides layer and snap source either way', () => {
    const { hook } = renderHeld({ visible: false });
    const hidden = hook.result.current;
    expect(hidden.visible).toBe(false);
    expect(hidden.rulers).toBeNull();
    expect(hidden.layer).toBeDefined();
    expect(hidden.snapSource).toBeDefined();
  });

  it('toggles the setting, and the rulers it hands out keep their identity across renders', () => {
    const { hook, writes } = renderHeld({ visible: false });
    act(() => hook.result.current.toggle());
    expect(writes).toEqual([{ visible: true }]);
    hook.rerender();
    const shown = hook.result.current;
    expect(shown.visible).toBe(true);
    expect(shown.rulers).not.toBeNull();
    hook.rerender();
    expect(hook.result.current.rulers).toBe(shown.rulers);
    expect(hook.result.current.layer).toBe(shown.layer);
    expect(hook.result.current.snapSource).toBe(shown.snapSource);
  });
});

it('excludes a guide from concurrent snap queries while it moves', () => {
  const { hook } = renderHeld({ visible: true });
  const { rulers, snapSource } = hook.result.current;
  const contribution = rulers!.contribution;
  const dims = { width: 400, height: 300 };
  const api = {
    requestRedraw: () => {},
    getSurfaceRect: () => ({ x: 0, y: 0, ...dims }),
  } as unknown as CanvasExtensionApi;
  contribution.attach!(api, { get: () => undefined });
  contribution.beforePaint!({ view: HOME_VIEW } as ContributionFrameCtx);
  const scene = createScene({ systemLayers: [{ id: 'main' }] });
  const deps = { scene, view: { get: () => HOME_VIEW } } as unknown as ActionDeps;
  const action = contribution.actions!.find((entry) => entry.id === 'rulers.guide')!.invoker as OngoingInvoker;
  const at = (y: number, payload: unknown): InvocationCtx => {
    const point = { x: 100, y };
    return {
      world: point, modifiers: { shift: false, ctrl: false, meta: false, alt: false }, deps,
      drag: { start: point, current: point, delta: { x: 0, y: 0 }, affordance: { payload } as never },
    };
  };
  const top = { part: 'top' };
  const created = action.start(at(5, top));
  act(() => created.onEnd?.(at(80, top), 'commit'));

  const hit = contribution.layers!.find((layer) => layer.id === 'rulers-hit')!;
  const affordance = hit.hitTest!(100, 80, undefined, HOME_VIEW, dims) as { initialScratch: unknown };
  const query = {
    probes: [{ id: 'cursor', at: { x: 100, y: 80 } }],
    exclude: [],
    reachBounds: () => ({ min: { x: 95, y: 75 }, max: { x: 105, y: 85 } }),
  } as unknown as SnapCollect;
  expect([...snapSource.collect(query)]).toHaveLength(1);

  const moving = action.start(at(80, affordance.initialScratch));
  moving.onMove?.(at(120, affordance.initialScratch));
  expect([...snapSource.collect(query)]).toHaveLength(0);
  moving.onEnd?.(at(120, affordance.initialScratch), 'cancel');
  expect([...snapSource.collect(query)]).toHaveLength(1);
});
