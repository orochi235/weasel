import { act, renderHook } from '@testing-library/react';
import type { Op } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { TrialGuidesContext, useTrialGuides } from '../rulers/trialGuides';
import { TRIAL_GUIDES_OP } from '../trial/trialEditOp';
import { useSceneRulers } from './useSceneRulers';

function mount(option: boolean | undefined) {
  const recorded: (Op | undefined)[] = [];
  const outer = renderHook(() =>
    useTrialGuides((_event, op) => {
      recorded.push(op);
      return true;
    }),
  );
  const guides = () => outer.result.current;
  const inner = renderHook(() => useSceneRulers(option, { layers: { grid: null } }), {
    wrapper: ({ children }) => (
      <TrialGuidesContext.Provider value={guides()}>{children}</TrialGuidesContext.Provider>
    ),
  });
  return {
    guides,
    recorded,
    scene: () => inner.result.current,
    rerender: () => inner.rerender(),
  };
}

describe('useSceneRulers', () => {
  it('passes the props through with no rulers asked for', () => {
    const { scene, guides } = mount(undefined);
    expect(scene().ambient).toBeUndefined();
    expect(scene().layers).toEqual({ grid: null });
    expect(guides().offered).toBe(false);
  });

  it('installs the rulers, draws the guides over the scene, and offers them to the trial', () => {
    const { scene, guides } = mount(true);
    expect(scene().ambient?.map((e) => e.id)).toEqual(['lk-rulers']);
    expect(Object.keys(scene().layers ?? {})).toEqual(['grid', 'lk-guides']);
    expect(guides().offered).toBe(true);
    expect(scene().chrome).toBeNull();
  });

  it('adds the guides to the snap sources only while the guides show and snap', () => {
    const { scene, guides, rerender } = mount(true);
    expect(scene().snap).toBeUndefined();
    act(() => guides().toggle('snap'));
    rerender();
    expect(scene().snap).toBeUndefined();
    act(() => guides().toggle('guides'));
    rerender();
    expect(scene().snap?.sources?.map((s) => s.id)).toEqual(['guides']);
  });
  it("commits guide edits as the trial's named guides step, which a saved history leaves out", () => {
    const { scene, recorded } = mount(true);
    const provide = scene().ambient?.[0]?.deps?.applyOps as
      | ((below: () => unknown) => (ops: Op[], label: string) => void)
      | undefined;
    const applyOps = provide?.(() => undefined);
    let applied = 0;
    const op: Op = {
      label: 'Guide',
      apply: () => {
        applied += 1;
      },
      invert: () => op,
    };
    applyOps?.([op], 'Guide');
    expect(applied).toBe(1);
    expect(recorded.map((o) => o?.name)).toEqual([TRIAL_GUIDES_OP]);
  });
});
