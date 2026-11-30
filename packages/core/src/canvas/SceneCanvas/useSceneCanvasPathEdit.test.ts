import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/types';
import { viewerSelection } from 'core/selection/viewerSelection';
import { useSceneCanvasPathEdit } from './useSceneCanvasPathEdit';

describe('useSceneCanvasPathEdit', () => {
  it('keeps the path-edit shift-click lock under a selectTool whose extendClickLocked is undefined', () => {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: null });
    scene.setSelection([id]);
    const { result } = renderHook(() => useSceneCanvasPathEdit({
      host: undefined, opening: undefined, getActiveMode: undefined, scene,
      selection: viewerSelection(scene as never), extensions: [],
      selectTool: { extendClickLocked: undefined } as never,
    }));
    act(() => { result.current.setPathEdit({ id }); });
    expect(result.current.pathEditState.getEditingId()).toBe(id);
    expect(result.current.selectToolWithDefaults.extendClickLocked?.()).toBe(true);
  });

  function setup() {
    const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const add = () => scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: null });
    const p = add();
    const q = add();
    scene.setSelection([p, q]);
    const { result } = renderHook(() => useSceneCanvasPathEdit({
      host: undefined, opening: undefined, getActiveMode: undefined, scene,
      selection: viewerSelection(scene as never), extensions: [], selectTool: undefined,
    }));
    return { scene, p, q, result };
  }

  it('closes a path whose edit is masked by the selection, so it does not reopen', () => {
    const { scene, p, q, result } = setup();
    act(() => { result.current.setPathEdit({ id: p }); });
    act(() => { scene.setSelection([q]); });
    expect(result.current.pathEditState.getEditingId()).toBe('');
    act(() => { result.current.setPathEdit(null); });
    act(() => { scene.setSelection([p, q]); });
    expect(result.current.pathEditState.getEditingId()).toBe('');
  });

  it("drops the previous path's mark and marquee when it opens another", () => {
    const { p, q, result } = setup();
    const state = result.current.pathEditState;
    act(() => {
      result.current.setPathEdit({ id: p });
      state.setSelectedMark({ owner: 'x', index: 0 } as never);
      state.setMarquee({ x: 0, y: 0, width: 1, height: 1 });
    });
    act(() => { result.current.setPathEdit({ id: q, anchors: [0] }); });
    expect(state.getEditingId()).toBe(q);
    expect(state.getSelectedMark()).toBeNull();
    expect(state.getMarquee()).toBeNull();
  });
});
