/** The axis handles on a `<SceneCanvas>` whose mode allows, or does not allow, transforming the selection. */
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { act, cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { SceneCanvas, type SceneCanvasProps } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { createCamera } from '../orbit/camera';
import { createPickNearest, createPoseDescriptor } from '../world/deps';
import type { Viewport3d } from '../projection/project';
import { boundsOfTestNode, createTestScene, type TestData, type TestLayer } from '../testScene';
import type { World3d } from '../world/world';
import { createAxisMove } from './action';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});
afterEach(() => cleanup());

/** Drags 60 px out along the first solid's x handle in a mode allowing all but `barred`, and answers how far it went. */
function dragHandle(barred: string[]): number {
  const mode = { id: 'm', allows: { except: barred } };
  const modes = {
    current: () => mode, list: () => [mode], byId: () => mode, setMode: () => {}, getVersion: () => 0, subscribe: () => () => {},
  } as unknown as NonNullable<SceneCanvasProps<TestData, TestLayer, never>['modes']>;
  const scene = createTestScene();
  const id = [...scene.renderOrder()][0]! as NodeId;
  const viewport = (): Viewport3d => ({
    camera: createCamera({ distance: 12, pitch: 0.4, yaw: 0.3, target: { x: 0, y: 0.5, z: 0 } }), width: 800, height: 600,
  });
  const world: World3d<TestData, TestLayer> = { scene, viewport, bounds: boundsOfTestNode };
  const move = createAxisMove(world, { selection: { get: () => [id] }, axes: ['x'] });
  const poseDescriptor = createPoseDescriptor(world);
  function Canvas() {
    const selection = useSelection({ mode: 'multiple', initial: [id] });
    return (
      <SceneCanvas scene={scene} layers={{ axes: { layer: move.layer } }} width={800} height={600} selection={selection}
        features={[presets.pick, presets.select, presets.move]} modes={modes} poseDescriptor={poseDescriptor} geometry={{ pickEvery: createPickNearest(world) }}
        ambient={[move.contribution]} />
    );
  }
  const canvas = render(<Canvas />).container.querySelector('canvas')!;
  const before = scene.get(id)!.pose.position.x;
  const [tip] = move.handles(viewport())[0]!.head;
  for (const [type, dx] of [['pointerdown', 0], ['pointermove', 30], ['pointermove', 60], ['pointerup', 60]] as const) {
    act(() => {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, clientX: tip.x + dx, clientY: tip.y, pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1,
      }));
    });
  }
  return scene.get(id)!.pose.position.x - before;
}

describe('axis handles on a canvas with modes', () => {
  it('move the selection where the mode allows transforming it, and nowhere else', () => {
    expect(dragHandle([])).toBeGreaterThan(0.1);
    expect(dragHandle(['selection.transform'])).toBe(0);
  });
});
