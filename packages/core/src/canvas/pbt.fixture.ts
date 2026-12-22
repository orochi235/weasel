/**
 * fast-check arbitraries shared by the canvas layer's property tests, and the scenes of `boxScene.fixture.ts` they
 * generate. Test-only: nothing in the package imports it.
 */
import * as fc from 'fast-check';
import type { Rect } from '@weasel-js/geom';
import { LAYERS, resolveParents, type NodeSpec, type SceneSpec } from './boxScene.fixture';

export * from './boxScene.fixture';

/** An integer box in `[0, 200]²`, at least 1 on a side. */
export const intBox: fc.Arbitrary<Rect> = fc.record({
  x: fc.integer({ min: 0, max: 180 }),
  y: fc.integer({ min: 0, max: 180 }),
  width: fc.integer({ min: 1, max: 120 }),
  height: fc.integer({ min: 1, max: 120 }),
});

/** True one time in ten. */
export const rare = fc.integer({ min: 0, max: 9 }).map((n) => n === 0);

export const nodeSpec: fc.Arbitrary<NodeSpec> = fc.record({
  group: fc.integer({ min: 0, max: 2 }).map((n) => n === 0),
  parent: fc.option(fc.nat(), { nil: null, freq: 2 }),
  layer: fc.constantFrom(...LAYERS),
  pose: intBox,
  hidden: rare,
  locked: rare,
  unpickable: rare,
  faded: rare,
  clip: fc.integer({ min: 0, max: 3 }).map((n) => n !== 0),
});

export const sceneSpec: fc.Arbitrary<SceneSpec> = fc.record({
  layers: fc.tuple(
    ...LAYERS.map((id) => fc.record({
      id: fc.constant(id),
      visible: fc.integer({ min: 0, max: 7 }).map((n) => n !== 0),
      locked: fc.integer({ min: 0, max: 7 }).map((n) => n === 0),
    })),
  ).map((ls) => [...ls]),
  nodes: fc.array(nodeSpec, { minLength: 1, maxLength: 14 }),
}).map((s) => ({
  ...s,
  nodes: resolveParents(s.nodes),
}));
