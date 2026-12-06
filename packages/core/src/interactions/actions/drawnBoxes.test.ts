/**
 * `drawnBoxes` measures what the document holds: a command such as Align acts
 * on it, so a stroke an override is showing mid-gesture does not move the box.
 */
import { describe, expect, it } from 'vitest';
import { rectPath } from '@weasel-js/geom';
import { createScene } from 'core/scene/scene';
import { asNodeId, type RectPose } from 'core/scene/types';
import { drawnBoxes, drawnBoxesIn, type DrawnBoxesSource } from './drawnBoxes';

const A = asNodeId('a');
const POSE: RectPose = { x: 0, y: 0, width: 20, height: 20 };

describe('drawnBoxes', () => {
  it('measures the stored stroke, not one a data override shows', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{
        id: A, kind: 'mark', layer: 'main', pose: POSE,
        data: { path: rectPath(0, 0, 20, 20), stroke: { paint: { color: '#000' }, width: 2 } },
      }],
    });
    const boxes = () => drawnBoxes({ scene } as never);
    const before = boxes().framed(A, POSE);
    scene.overrides.set(A, { data: (d) => ({ ...(d as object), stroke: { paint: { color: '#000' }, width: 40 } }) });
    expect(boxes().framed(A, POSE)).toEqual(before);
  });

  it('drawnBoxesIn reads the deps a plane bag inherits', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let seen: unknown;
    const source: DrawnBoxesSource = (deps) => {
      seen = deps.boundsIncludeStroke;
      return { framed: () => POSE, aabb: () => POSE, extents: () => ({ left: 0, top: 0, right: 0, bottom: 0 }) };
    };
    const bag = Object.create({ boundsIncludeStroke: false, drawnBoxes: source }) as Record<string, unknown>;
    drawnBoxesIn(scene as never, bag);
    expect(seen).toBe(false);
  });
});
