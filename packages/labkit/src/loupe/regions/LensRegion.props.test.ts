import { describe, expectTypeOf, it } from 'vitest';
import type { SceneViewSource } from '../sources/sceneSource';
import type { LensRegionProps } from './LensRegion';

const scene = {} as SceneViewSource<unknown, string, unknown>;
const render = () => null;
const canvas = {} as HTMLCanvasElement;

describe('LensRegionProps', () => {
  it('takes `render` or `sceneView`, each beside `source`, but never the two renderers together', () => {
    expectTypeOf({ render }).toExtend<LensRegionProps>();
    expectTypeOf({ sceneView: scene }).toExtend<LensRegionProps>();
    expectTypeOf({ render, source: canvas }).toExtend<LensRegionProps>();
    expectTypeOf({ sceneView: scene, source: canvas }).toExtend<LensRegionProps>();
    expectTypeOf({ mode: 'pixel' as const }).toExtend<LensRegionProps>();
    expectTypeOf({ render, sceneView: scene }).not.toExtend<LensRegionProps>();
  });

  it('takes mode only for the implicit stack source', () => {
    const mode = 'pixel' as const;
    expectTypeOf({ source: canvas }).toExtend<LensRegionProps>();
    expectTypeOf({ render, mode }).not.toExtend<LensRegionProps>();
    expectTypeOf({ sceneView: scene, mode }).not.toExtend<LensRegionProps>();
    expectTypeOf({ source: canvas, mode }).not.toExtend<LensRegionProps>();
  });
});
