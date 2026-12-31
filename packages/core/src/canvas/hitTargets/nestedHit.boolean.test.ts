/** Nested picking hits a boolean group by the path it paints, never the inputs it paints in place of. */
import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import { booleanGroupFields } from 'core/scene/derived/booleanGroup';
import { createNestedHitTester } from './nestedHit';
import type { RectPose } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';

const fill = { paint: { kind: 'solid', color: '#fff' } };
type Data = { shape?: string; boolean?: string; fill?: typeof fill };
const box = (x: number, y: number, width = 100, height = 100): RectPose => ({ x, y, width, height });

describe('nested picking over a boolean group', () => {
  /** A mark behind a boolean difference: a square with a square cut from its middle. */
  function setup() {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const behind = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0), data: { shape: 'rect', fill } });
    const bool = scene.add({ ...booleanGroupFields<RectPose>(), layer: 'main', pose: box(0, 0, 0, 0), data: { boolean: 'subtract', fill } });
    scene.add({ kind: 'mark', layer: 'main', parent: bool, pose: box(0, 0), data: { shape: 'rect', fill } });
    scene.add({ kind: 'mark', layer: 'main', parent: bool, pose: box(25, 25, 50, 50), data: { shape: 'rect', fill } });
    const tester = createNestedHitTester(
      {
        getNode: (id) => scene.get(id as NodeId),
        getNodes: () => [...scene.nodes.values()],
        getPose: (id) => scene.get(id as NodeId)!.pose,
        getParent: (id) => scene.get(id as NodeId)?.parent ?? null,
      },
      { composePose: (_parent: RectPose, child: RectPose) => child, isGroup: (_id, obj) => obj?.kind === 'group' || obj?.consumesChildren === true },
    );
    return { behind, bool, tester };
  }

  it('picks the group where it paints', () => {
    const { bool, tester } = setup();
    expect(tester.pickOutermost({ x: 10, y: 10 })).toBe(bool);
    expect(tester.pickBest({ x: 10, y: 10 }, true, [])).toBe(bool);
  });

  it('passes through its cutout to the mark behind, never to an input', () => {
    const { behind, tester } = setup();
    expect(tester.pickOutermost({ x: 50, y: 50 })).toBe(behind);
    expect(tester.pickBest({ x: 50, y: 50 }, true, [])).toBe(behind);
  });
});
