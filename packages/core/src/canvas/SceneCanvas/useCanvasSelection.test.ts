import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { isSelectionApi } from 'core/selection/selectionContract';
import { viewerSelection } from 'core/selection/viewerSelection';
import { useCanvasSelection } from './useCanvasSelection';

const sceneWithMark = () => {
  const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: null });
  return { scene, id };
};

describe('useCanvasSelection', () => {
  it('seeds a swapped-in scene with the `initial` passed alongside it', () => {
    const a = sceneWithMark();
    const b = sceneWithMark();
    const { rerender } = renderHook(({ scene, initial }: { scene: typeof a.scene; initial: readonly NodeId[] }) =>
      useCanvasSelection({ scene, props: { selection: { initial } }, selectable: true, kindOf: undefined }),
    { initialProps: { scene: a.scene, initial: [a.id] } });
    expect(a.scene.getSelection()).toEqual([a.id]);
    rerender({ scene: b.scene, initial: [b.id] });
    expect(b.scene.getSelection()).toEqual([b.id]);
  });

  it('leaves a scene it seeded unseeded on returning to it, so a cleared selection stays cleared', () => {
    const a = sceneWithMark();
    const b = sceneWithMark();
    const { rerender } = renderHook(({ scene }: { scene: typeof a.scene }) =>
      useCanvasSelection({ scene, props: { selection: { initial: [a.id] } }, selectable: true, kindOf: undefined }),
    { initialProps: { scene: a.scene } });
    act(() => { a.scene.setSelection([]); });
    rerender({ scene: b.scene });
    rerender({ scene: a.scene });
    expect(a.scene.getSelection()).toEqual([]);
  });

  it('reads `selection` as an api when it has methods, and as options otherwise', () => {
    const { scene } = sceneWithMark();
    expect(isSelectionApi(viewerSelection(scene))).toBe(true);
    expect(isSelectionApi({ mode: 'multiple', order: () => [] })).toBe(false);
    expect(isSelectionApi(undefined)).toBe(false);
  });
});
