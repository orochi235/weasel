import { expect, it } from 'vitest';
import type { Scene } from 'core/scene/types';
import type { SceneCanvasProps } from '../SceneCanvas/props';
import type { BareCanvasProps as CanvasProps } from '../../testing/BareCanvas';

const scene = null as unknown as Scene<unknown, string, unknown>;
const paintInto = { canvas: null, x: 0, y: 0 };
const pane = { paintInto, inputElement: null, width: 100, height: 100 };
const map = (): [number, number] => [0, 0];
const worker = null as unknown as NonNullable<CanvasProps['worker']>;

const refusedCanvas: CanvasProps[] = [
  // @ts-expect-error coordinate overrides are a pair
  { layers: {}, clientToWorld: map },
  // @ts-expect-error a detached canvas needs both dimensions
  { layers: {}, paintInto, inputElement: null, width: 100 },
  // @ts-expect-error a detached canvas needs an input element prop
  { layers: {}, paintInto, width: 100, height: 100 },
  // @ts-expect-error a worker canvas needs its own surface
  { layers: {}, ...pane, worker },
];

const refusedScene: SceneCanvasProps<unknown, string, unknown>[] = [
  // @ts-expect-error coordinate overrides are a pair
  { scene, worldToClient: map },
  // @ts-expect-error a detached canvas needs both dimensions
  { scene, paintInto, inputElement: null, height: 100 },
  // @ts-expect-error a detached canvas needs an input element prop
  { scene, paintInto, width: 100, height: 100 },
];

const accepted: [CanvasProps, SceneCanvasProps<unknown, string, unknown>] = [
  { layers: {}, ...pane, clientToWorld: map, worldToClient: map },
  { scene, ...pane, clientToWorld: map, worldToClient: map },
];

it('types detached panes and coordinate override pairs', () => {
  expect(refusedCanvas).toHaveLength(4);
  expect(refusedScene).toHaveLength(3);
  expect(accepted).toHaveLength(2);
});
