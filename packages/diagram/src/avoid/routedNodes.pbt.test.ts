/** The held list is the one a walk of the whole scene would make, after any run of edits, undos and layer changes. */
import { describe, expect, it, vi } from 'vitest';
import * as fc from 'fast-check';
import { createScene, type AnyScene, type RectPose } from '@weasel-js/core';
import { EDGE_DERIVE_PATH, withDiagramRegistry } from '../edge';
import { routedNodes } from './routedNodes';

const IDS = ['a', 'b', 'c', 'd', 'e', 'f'] as const;
const LAYERS = ['under', 'over'] as const;
const DATA = {
  shape: { diagram: {} },
  plain: {},
  lane: { diagram: { container: { role: 'lane' } } },
  anchored: { diagram: { anchor: {} } },
} as const;
const pose: RectPose = { x: 0, y: 0, width: 10, height: 10 };

const id = fc.constantFrom(...IDS);
const data = fc.constantFrom(...(Object.keys(DATA) as (keyof typeof DATA)[]));
const layer = fc.constantFrom(...LAYERS);
const edit = fc.oneof(
  fc.record({ op: fc.constant('add' as const), id, data, layer, parent: fc.option(id) }),
  fc.record({ op: fc.constant('remove' as const), id }),
  fc.record({ op: fc.constant('data' as const), id, data }),
  fc.record({ op: fc.constant('pose' as const), id }),
  fc.record({ op: fc.constant('move' as const), id, parent: fc.option(id), index: fc.nat(4) }),
  fc.record({ op: fc.constant('layer' as const), id, layer }),
  fc.record({ op: fc.constantFrom('undo' as const, 'redo' as const) }),
);
type Edit = typeof edit extends fc.Arbitrary<infer T> ? T : never;

const makeScene = () => createScene<unknown, (typeof LAYERS)[number], RectPose>({
  systemLayers: LAYERS.map((l) => ({ id: l })), registry: withDiagramRegistry(),
});
type TestScene = ReturnType<typeof makeScene>;
const routed = (scene: TestScene): string[] => routedNodes(scene as unknown as AnyScene).map((n) => n.id);

function run(scene: TestScene, e: Edit): void {
  // The scene refuses some of these (a cycle, a missing parent): what it refuses changes nothing.
  try {
    if (e.op === 'add') {
      scene.add({ id: e.id, kind: 'group', layer: e.layer, pose, data: DATA[e.data], ...(e.parent === null ? {} : { parent: e.parent }) } as never);
    } else if (e.op === 'remove') scene.remove(e.id as never);
    else if (e.op === 'data') scene.update(e.id as never, { data: DATA[e.data] });
    else if (e.op === 'pose') scene.setPose(e.id as never, { ...pose, x: scene.get(e.id as never)!.pose.x + 1 });
    else if (e.op === 'move') scene.move(e.id as never, e.parent as never, e.index);
    else if (e.op === 'layer') scene.setLayer(e.id as never, e.layer);
    else if (e.op === 'undo') scene.undo();
    else if (e.op === 'redo') scene.redo();
  } catch { /* refused */ }
}

/** What a walk of the whole scene finds. */
const walked = (scene: TestScene): string[] => scene.renderOrderNodes()
  .filter((n) => n.data !== DATA.plain && n.data !== DATA.anchored)
  .filter((n) => { const t = (n.data as { diagram?: object }).diagram; return t !== undefined && !('anchor' in t); })
  .map((n) => n.id);

describe('routedNodes', () => {
  it('holds what a walk of the whole scene finds, in its order', async () => {
    // A read between two edits is what leaves a list to bring up to date; several edits between reads reach it at once.
    await fc.assert(fc.property(fc.array(fc.tuple(edit, fc.boolean()), { maxLength: 40 }), (steps) => {
      const scene = makeScene();
      // Every id in the scene to begin with, so few edits name a node that is not there.
      IDS.forEach((i, n) => run(scene, { op: 'add', id: i, data: n % 2 ? 'plain' : 'shape', layer: 'under', parent: null }));
      for (const [e, read] of steps) {
        run(scene, e);
        if (read) expect(routed(scene)).toEqual(walked(scene));
      }
      expect(routed(scene)).toEqual(walked(scene));
    }), { numRuns: 400 });
  });

  it('walks the scene once, however many edits leave what it holds in order', () => {
    const scene = makeScene();
    const add = (spec: object) => scene.add({ kind: 'mark', layer: 'over', pose, ...spec } as never);
    for (const i of ['a', 'b']) add({ id: i, data: DATA.shape });
    add({ id: 'p', data: {} });
    add({ id: 'ab', data: { diagram: { from: {}, to: {}, router: 'avoid' } }, dependsOn: ['a', 'b'], derivePath: EDGE_DERIVE_PATH });
    routed(scene);
    const walk = vi.spyOn(scene, 'renderOrderNodes');
    scene.setPose('a' as never, { ...pose, x: 5 });
    routed(scene);
    scene.update('p' as never, { data: { other: 1 } });
    add({ id: 'q', data: {}, layer: 'under' });
    expect(routed(scene)).toEqual(['a', 'b', 'ab']);
    scene.remove('b' as never);
    expect(routed(scene)).not.toContain('b');
    expect(walk).not.toHaveBeenCalled();
  });
});
