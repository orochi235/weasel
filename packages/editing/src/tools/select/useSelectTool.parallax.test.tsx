/**
 * The default pick over a bare adapter crosses into a parallax plane when the
 * tool is told the camera it picks for.
 */
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useScene, useSceneAdapter } from '@weasel-js/core';
import { asNodeId } from '@weasel-js/core/engine';
import { useSelectTool } from './useSelectTool';
import type { Action, ActionDeps } from '@weasel-js/routing';
import type { View } from '@weasel-js/core';
import { useSelection } from '../../selection/useSelection';

type Pose = { x: number; y: number; width: number; height: number };

// Camera at 2x over a plane that does not zoom: plane = 2 * camera, so `sun`
// paints over camera 20..30.
const CAMERA: View = { x: 0, y: 0, scale: { x: 2, y: 2 } };

function pressAt(x: number, y: number): readonly string[] {
  const { result } = renderHook(() => {
    const scene = useScene<unknown, 'sky', Pose>({
      systemLayers: [{ id: 'sky', parallax: { pan: 1, zoom: 0 } }],
      initial: [{ id: asNodeId('sun'), kind: 'mark', layer: 'sky', pose: { x: 40, y: 40, width: 20, height: 20 }, data: {} }],
    });
    const sel = useSelection({ mode: 'single' });
    const adapter = useSceneAdapter(scene, { selection: sel });
    return { tool: useSelectTool(adapter, { getView: () => CAMERA }), sel };
  });
  const tool = result.current.tool as { actions?: readonly Action[] };
  const invoker = tool.actions?.find((a) => a.id === 'select.pick')?.invoker;
  if (invoker?.timing !== 'immediate') throw new Error('select.pick missing');
  act(() => {
    invoker.run({ selection: result.current.sel } as unknown as ActionDeps, {
      world: { x, y }, mods: { alt: false, ctrl: false, meta: false, shift: false },
    });
  });
  return result.current.sel.current;
}

describe('useSelectTool over a bare adapter — parallax layers', () => {
  it('picks a plane node where the camera draws it', () => {
    expect(pressAt(25, 25)).toEqual([asNodeId('sun')]);
  });

  it('does not pick it where its pose sits in the camera world', () => {
    expect(pressAt(50, 50)).toEqual([]);
  });
});

describe('useSelectTool over a bare adapter — a range across parallax layers', () => {
  it('takes a plane node whose painted center lies between the ends, though its stored one does not', () => {
    const { result } = renderHook(() => {
      const scene = useScene<unknown, 'main' | 'sky', Pose>({
        systemLayers: [{ id: 'main' }, { id: 'sky', parallax: { pan: 1, zoom: 0 } }],
        initial: [
          { id: asNodeId('a'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} },
          { id: asNodeId('b'), kind: 'mark', layer: 'main', pose: { x: 60, y: 60, width: 10, height: 10 }, data: {} },
          // Stored centered at 110, painted centered at 55: inside the box a and b span.
          { id: asNodeId('sun'), kind: 'mark', layer: 'sky', pose: { x: 100, y: 100, width: 20, height: 20 }, data: {} },
        ],
      });
      const sel = useSelection({ mode: 'multiple' });
      const adapter = useSceneAdapter(scene, { selection: sel });
      return { tool: useSelectTool(adapter, { getView: () => CAMERA }), sel };
    });
    const invoker = (result.current.tool as { actions?: readonly Action[] }).actions?.find((a) => a.id === 'select.pick')?.invoker;
    if (invoker?.timing !== 'immediate') throw new Error('select.pick missing');
    const press = (x: number, y: number, shift: boolean) => act(() => {
      invoker.run({ selection: result.current.sel } as unknown as ActionDeps, {
        world: { x, y }, mods: { alt: false, ctrl: false, meta: false, shift },
      });
    });
    press(5, 5, false);
    press(65, 65, true);
    expect([...result.current.sel.current].sort()).toEqual(['a', 'b', 'sun']);
  });
});
