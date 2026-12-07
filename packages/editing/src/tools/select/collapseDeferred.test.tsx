import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { Action, ActionDeps, SelectionApi } from '@weasel-js/routing';
import { sceneToAdapter } from '@weasel-js/core';
import { createScene, asNodeId, type RectPose } from '@weasel-js/core/engine';
import { createSelectTool } from './useSelectTool';
import { useSelection } from '../../selection/useSelection';

const NO_MODS = { alt: false, ctrl: false, meta: false, shift: false };

describe('select.collapseDeferred across canvases', () => {
  it('keeps each canvas its own deferred click when one tool serves both', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    for (const [id, x] of [['a', 0], ['b', 50]] as const) {
      scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', data: {}, pose: { x, y: 0, width: 10, height: 10 } });
    }
    const { result } = renderHook(() => {
      const one = useSelection({ mode: 'multiple', initial: ['a', 'b'] });
      const two = useSelection({ mode: 'multiple', initial: ['a', 'b'] });
      return { one, two, adapter: sceneToAdapter(scene, { selection: one }) };
    });
    const tool = createSelectTool(() => result.current.adapter as never, () => ({}));
    const invoke = (id: string, selection: SelectionApi, x: number) => {
      const action = (tool as { actions?: readonly Action[] }).actions?.find((a) => a.id === id);
      if (action?.invoker?.timing !== 'immediate') throw new Error(`${id} missing`);
      const deps = { selection, enteredGroup: { get: () => null } } as unknown as ActionDeps;
      if (action.enabled && action.enabled(deps) !== true) return;
      const run = action.invoker.run;
      act(() => { run(deps, { world: { x, y: 5 }, mods: NO_MODS }); });
    };
    const { one, two } = result.current;
    // Press a member of each canvas's multi-selection: each defers its click.
    invoke('select.pick', one, 5);
    invoke('select.pick', two, 55);
    invoke('select.collapseDeferred', one, 5);
    invoke('select.collapseDeferred', two, 55);
    expect(result.current.one.current).toEqual(['a']);
    expect(result.current.two.current).toEqual(['b']);
  });
});
