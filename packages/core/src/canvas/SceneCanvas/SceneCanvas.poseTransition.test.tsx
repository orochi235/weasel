import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook } from '@testing-library/react';
import { SceneCanvas } from './SceneCanvas';
import { createScene } from 'core/scene/scene';
import { useAnimator } from '@weasel-js/animator/react';
import { createReflowTransition } from '../../animation/reflow';
import { asNodeId, type RectPose } from 'core/scene/types';
import type { ReflowTransition } from '../../layout/types';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as HTMLCanvasElement['getContext'];
});

const at = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const A = asNodeId('a');

describe('<SceneCanvas poseTransition>', () => {
  it('hands the scene its writes while the prop is set, and stops when it is not', () => {
    const scene = createScene<object, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{ id: A, kind: 'mark', layer: 'main', pose: at(0), data: {} }],
    });
    const settle = vi.fn();
    const transition: ReflowTransition<RectPose> = { glide: vi.fn(), settle, stop: vi.fn(), poseOf: () => undefined };
    const { rerender } = render(<SceneCanvas scene={scene} poseTransition={{ transition }} />);
    act(() => { scene.setPose(A, at(30)); });
    expect(settle).toHaveBeenCalledWith(A, { from: at(0) });
    rerender(<SceneCanvas scene={scene} poseTransition={null} />);
    act(() => { scene.setPose(A, at(60)); });
    expect(settle).toHaveBeenCalledTimes(1);
  });
});

it.each(['shared', 'separate', 'absent'] as const)('undo takes over a layout settle with a %s pose seat', (mode) => {
  const scene = createScene<object, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [{ id: A, kind: 'mark', layer: 'main', pose: at(0), data: {} }],
  });
  const { result } = renderHook(() => useAnimator({ requestFrame: () => 1, cancelFrame: () => {}, now: () => 0 }));
  const layout = createReflowTransition(scene, result.current, { ms: 100 });
  const transition = mode === 'shared' ? layout : createReflowTransition(scene, result.current, { ms: 100 });
  scene.setPose(A, at(100));
  render(<SceneCanvas scene={scene} reflowTransition={layout} poseTransition={mode === 'absent' ? null : { transition }} />);
  act(() => { layout.settle(A, { from: at(40) }); });
  act(() => { scene.undo(); });
  expect(layout.poseOf(A)).toEqual(mode === 'shared' ? at(40) : undefined);
  expect(scene.overrides.read(A)?.pose).toEqual(mode === 'absent' ? undefined : at(40));
  expect(scene.get(A)?.pose).toEqual(at(0));
});
