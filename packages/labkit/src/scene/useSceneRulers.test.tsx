import { act, renderHook } from '@testing-library/react';
import { assertSnapSourceIds } from '@weasel-js/core';
import { createGuidesLayer, guideSnapSource } from '@weasel-js/guides';
import type { Op } from '@weasel-js/history';
import { describe, expect, it } from 'vitest';
import { TrialGuidesContext, useTrialGuides } from '../rulers/trialGuides';
import { requireValue } from '../testing/require';
import { TRIAL_GUIDES_OP } from '../trial/trialEditOp';
import { useSceneRulers } from './useSceneRulers';

/** The id the trial's guides take as a layer and a snap source in `rulers`. */
function trialGuidesId(rulers: { layers: unknown }): string {
  const id = Object.keys(rulers.layers ?? {}).find((k) => k.startsWith('lk-guides:'));
  return requireValue(id);
}

function mount(
  option: boolean | undefined,
  given: Parameters<typeof useSceneRulers>[1] = { layers: { grid: null } },
) {
  const recorded: (Op | undefined)[] = [];
  const outer = renderHook(() =>
    useTrialGuides((_event, op) => {
      recorded.push(op);
      return true;
    }),
  );
  const guides = () => outer.result.current;
  const inner = renderHook(() => useSceneRulers(option, given), {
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
    const keys = Object.keys(scene().layers ?? {});
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe('grid');
    expect(keys[1]).toMatch(/^lk-guides:/);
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
    expect(scene().snap?.sources?.map((s) => s.id)).toEqual([trialGuidesId(scene())]);
  });

  it('stops snapping to the guides mid-session once either switch turns off', () => {
    const { scene, guides, rerender } = mount(true);
    act(() => {
      // Placing a guide shows the guides.
      guides().store.addGuide({ id: 'g', axis: 'x', offset: 50 });
      guides().toggle('snap');
    });
    rerender();
    expect(guides().shownNow()).toMatchObject({ guides: true, snap: true });
    const [source] = scene().snap?.sources ?? [];
    // What the session holds through the drag: the source it began with, asked again on each sample.
    const sample = () =>
      [
        ...requireValue(source).collect({
          probes: [{ id: 'p', at: { x: 49, y: 0 } }],
          reachBounds: () => ({ min: { x: 0, y: -10 }, max: { x: 100, y: 10 } }),
          exclude: [],
        } as never),
      ].length;
    expect(sample()).toBe(1);
    act(() => guides().toggle('snap'));
    expect(sample()).toBe(0);
    act(() => {
      guides().toggle('snap');
      guides().toggle('guides');
    });
    expect(sample()).toBe(0);
  });

  it('draws the guides after the scene in a listed layer order', () => {
    const { scene } = mount(true, {
      layers: { grid: null },
      layerOrder: ['grid', 'scene:main', 'scene:top', 'selection'],
    });
    expect(scene().layerOrder).toEqual([
      'grid',
      'scene:main',
      'scene:top',
      trialGuidesId(scene()),
      'selection',
    ]);
    const unordered = mount(true);
    expect(unordered.scene().layerOrder).toBeUndefined();
  });

  it("keeps a caller's own guides layer, source, and preset, whatever they are named", () => {
    const own = createGuidesLayer({ id: 'lk-guides', getGuides: () => [] });
    const ownEntry = { layer: own };
    const named = (id: string) => guideSnapSource({ getGuides: () => [], id });
    const { scene, guides, rerender } = mount(true, {
      layers: { 'lk-guides': ownEntry },
      snap: { sources: [named('lk-guides')] },
    });
    const layers = () => scene().layers as Record<string, { layer: { id: string } }>;
    expect(layers()['lk-guides']).toBe(ownEntry);
    const id = trialGuidesId(scene());
    expect(layers()[id].layer.id).toBe(id);
    act(() => {
      guides().toggle('guides');
      guides().toggle('snap');
    });
    rerender();
    expect(layers()['lk-guides']).toBe(ownEntry);
    const sources = scene().snap?.sources ?? [];
    expect(sources.map((s) => s.id)).toEqual(['lk-guides', id]);
    // What a preset, one it includes, or `useSnapSource` adds beside them, under the names a caller would pick.
    const elsewhere = ['lk-guides-2', 'guides'].map(named);
    expect(() => assertSnapSourceIds([...sources, ...elsewhere])).not.toThrow();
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
