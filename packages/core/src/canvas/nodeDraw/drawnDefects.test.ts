/**
 * Where a reader of a scene disagrees with the painter, one case each, numbered as in
 * `docs/superpowers/specs/2026-12-15-drawn-walk-design.md`. Each still open is an expected failure: the change that fixes one
 * turns it into a plain test, and puts the feature back into that reader's scenes in `drawnScene.pbt.test.ts` or
 * `drawnGhosts.pbt.test.ts`. Defects 4 to 6, 9 and 17 were in `export`, `svg`, `symmetry` and `minimap`, whose tests name them; 8 is in `lodWorkerPick.test.tsx`.
 */
import { describe, expect, it } from 'vitest';
import type { Rect } from '@weasel-js/geom';
import type { AnyScene } from 'core/scene/anyScene';
import { AUTO_POSE_DESCRIPTOR as descriptor } from 'core/geometry/autoPoseDescriptor';
import { departureGhostItems, previewGhostItems, sentAway } from '../testing/drawnGhosts.fixture';
import { defaultPaintBounds } from './defaultDrawOne';
import { createLodState } from '../lod/lodState';
import { LAYERS, nodeIdOf } from '../testing/pbt.fixture';
import { pickWalk, scenePickSource } from '../picking/pickWalk';
import { pointPick } from '../pickIndex/pickIndexFixture';
import { buildDrawnScene, dataOf, drawMarked, type DrawnNodeSpec, type DrawnSpec } from '../testing/drawnScene.fixture';
import { itemsOf, modelItems, paintedItems, type DrawnItem } from '../testing/drawnItems.fixture';
import { PRUNE_FROM_NODES } from '../reach/sceneVisibility';
import { buildSceneViewCommands } from '../sceneView/sceneViewRender';

const box = (x: number, y = 0, width = 10, height = 10): Rect => ({ x, y, width, height });

/** A scene of `nodes`, each a mark on layer `a` but for what it says. */
function drawn(nodes: Partial<DrawnNodeSpec>[], more: Partial<DrawnSpec> = {}): DrawnSpec {
  return {
    layers: LAYERS.map((id) => ({ id, visible: true, locked: false, annotation: false, parallax: null })),
    composes: false, grid: false, view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
    ...more,
    nodes: nodes.map((n) => ({
      group: false, parent: null, layer: 'a', pose: box(0), hidden: false, locked: false, unpickable: false, faded: false, clip: false,
      consumes: false, copies: [], badge: false, bare: false, lod: null, poseOverride: null, dataOverride: false, hiddenOverride: null, ...n,
    })),
  };
}

const brief = (items: readonly DrawnItem[]) => items.map((t) => `n${t.i} ${t.part} ${t.box.x},${t.box.y}${t.alpha === 1 ? '' : ` @${t.alpha}`}`);

/** The ghost of `i` dragged to where it already is. */
const dragged = (spec: DrawnSpec, i = 0) =>
  brief(previewGhostItems(buildDrawnScene(spec), spec, new Map([[nodeIdOf(i) as string, { pose: spec.nodes[i]!.pose, data: null }]])));

const removed = (spec: DrawnSpec, i = 0) => {
  const scene = buildDrawnScene(spec);
  return departureGhostItems(scene, spec, sentAway(scene, nodeIdOf(i)));
};

/** The top node under a press at `(x, y)` in what `spec`'s view last drew. */
function pressed(spec: DrawnSpec, x: number, y: number): string | undefined {
  const scene = buildDrawnScene(spec);
  const state = createLodState();
  itemsOf(scene, spec, { lod: { state } });
  return pickWalk(scenePickSource(scene as unknown as AnyScene, { camera: spec.view, lod: state }), pointPick(descriptor, x, y, spec.view.scale, 0)).at(-1);
}

const right = (dx: number) => [{ turn: 0 as const, dx, dy: 0 }];
const COLLAPSED = { none: 0, box: 50 };

describe('what a ghost draws beside what the painter draws', () => {
  const consumer = drawn([{ group: true, consumes: true }, { parent: 0, pose: box(20) }]);
  const labelled = drawn([{ group: true, badge: true }, { parent: 0 }]);
  const collapsed = drawn([{ group: true, lod: COLLAPSED }, { parent: 0, pose: box(2) }]);

  it('1: a dragged node that consumes its children ghosts without them', () => {
    expect(dragged(consumer)).toEqual(['n0 self 0,0']);
  });

  it('1: so does a removed one', () => {
    expect(brief(removed(consumer))).toEqual(['n0 self 0,0']);
  });

  it('2: a dragged group’s paint over its children ghosts over them', () => {
    expect(dragged(labelled)).toEqual(['n0 self 0,0', 'n1 self 0,0', 'n0 over 0,0']);
  });

  it('2: so does a removed one’s', () => {
    expect(brief(removed(labelled))).toEqual(['n0 self 0,0', 'n1 self 0,0', 'n0 over 0,0']);
  });

  it('3: a dragged group drawn as its box ghosts as its box', () => {
    expect(dragged(collapsed)).toEqual(['n0 self 0,0']);
  });

  it('3: so does a removed one', () => {
    expect(brief(removed(collapsed))).toEqual(['n0 self 0,0']);
  });

  it('14: a node an override fades ghosts as faded', () => {
    expect(dragged(drawn([{ faded: true }]))).toEqual(['n0 self 0,0 @0']);
  });

  it('14: so does a removed one', () => {
    expect(brief(removed(drawn([{ faded: true }])))).toEqual(['n0 self 0,0 @0']);
  });

  it('15: a removed node leaves in the data an override showed it with', () => {
    expect(removed(drawn([{ dataOverride: true }]))[0]!.shown).toBe(true);
  });

  const onPlane = drawn([{ group: true, copies: [{ turn: 2, dx: 50, dy: 0 }] }, { parent: 0, pose: box(5) }], { view: { x: 0, y: 40, scale: { x: 1, y: 1 } } });
  onPlane.layers[0]!.parallax = { pan: 0.5, anchor: { x: 0, y: 0 } };

  it('16: a copy drawn on a parallax layer by a container above a dragged node ghosts on its plane', () => {
    const want = brief(itemsOf(buildDrawnScene(onPlane), onPlane).filter((t) => t.i === 1));
    expect(dragged(onPlane, 1)).toEqual(want);
  });

  it('16: so does one above a removed node', () => {
    const want = brief(itemsOf(buildDrawnScene(onPlane), onPlane).filter((t) => t.i === 1));
    expect(brief(removed(onPlane, 1))).toEqual(want);
  });
});

describe('what a press lands on beside what is painted on top', () => {
  it('7: a copy drawn over a later sibling is the one pressed', () => {
    // n1's copy lands on n2, and a container draws its copies after all its children.
    const spec = drawn([{ group: true, copies: right(20) }, { parent: 0, pose: box(0) }, { parent: 0, pose: box(20) }]);
    expect(brief(itemsOf(buildDrawnScene(spec), spec)).slice(1)).toEqual(['n1 self 0,0', 'n2 self 20,0', 'n1 self 20,0', 'n2 self 40,0']);
    expect(pressed(spec, 25.5, 5.5)).toBe('n1');
  });

  it('11: a container drawn as its box is pressed where the box stands in for a copy', () => {
    expect(pressed(drawn([{ group: true, copies: right(20), lod: COLLAPSED }]), 25.5, 5.5)).toBe('n0');
  });

  it('11: so does a press the pick index narrows', () => {
    const spec = drawn([{ group: true, copies: right(20), lod: COLLAPSED }, ...Array.from({ length: 20 }, (_, k) => ({ pose: box(1000 + 20 * k) }))]);
    const scene = buildDrawnScene(spec);
    const lod = createLodState();
    itemsOf(scene, spec, { lod: { state: lod } });
    const src = scenePickSource(scene as unknown as AnyScene, { camera: spec.view, lod, index: { descriptor } });
    const q = pointPick(descriptor, 25.5, 5.5, spec.view.scale, 0);
    // The first pick only records the scene; the second builds the index.
    pickWalk(src, q);
    expect(src.candidates!(() => q.broad)?.length).toBe(1);
    expect(pickWalk(src, q)).toEqual(['n0']);
  });

  it('12: a group is pressed before its children only where it paints over them', () => {
    const scene = buildDrawnScene(drawn([{ group: true, pose: box(0, 0, 40, 40) }, { parent: 0, pose: box(0, 0, 40, 40) }]));
    const lod = createLodState();
    const walk = lod.begin('scene');
    walk.recordOver!(nodeIdOf(0), [{ kind: 'path', path: { kind: 'rect', ...box(0) }, fill: { paint: { color: '#000' } } }]);
    walk.end();
    const at = (x: number) => pickWalk(scenePickSource(scene as unknown as AnyScene, { lod }), pointPick(descriptor, x, 5.5, { x: 1, y: 1 }, 0));
    expect(at(5.5)).toEqual(['n1', 'n0']);
    expect(at(25.5)).toEqual(['n0', 'n1']);
  });

  it('12: a group’s paint over its children is pressed before them', () => {
    expect(pressed(drawn([{ group: true, badge: true }, { parent: 0 }]), 5.5, 5.5)).toBe('n0');
  });
});

describe('the painter beside its own rules', () => {
  it('10: a node that consumes its children draws no copies of them as a box either', () => {
    const spec = drawn([{ group: true, consumes: true, copies: right(20), lod: COLLAPSED }]);
    expect(brief(modelItems(spec))).toEqual(['n0 self 0,0']);
    expect(brief(itemsOf(buildDrawnScene(spec), spec))).toEqual(['n0 self 0,0']);
  });

  it('13: a cut to the view keeps a container whose box stands in for a copy there', () => {
    const spec = drawn([{ group: true, copies: right(500), lod: COLLAPSED }], { view: { x: 450, y: 0, scale: { x: 1, y: 1 } } });
    const scene = buildDrawnScene(spec);
    scene.batch('pad', () => {
      for (let k = 0; k < PRUNE_FROM_NODES; k++) scene.add({ kind: 'mark', layer: 'a', pose: box(1e5 + 20 * k), data: dataOf(spec.nodes[0]!, 1) } as never);
    });
    const [top] = buildSceneViewCommands(
      scene, spec.view, drawMarked as never, undefined, undefined, undefined, undefined,
      { width: 100, height: 100, dpr: 1, paintBounds: defaultPaintBounds as never }, 1,
    );
    expect(brief(paintedItems((top as unknown as { children: never[] }).children))).toContain('n0 self 500,0');
  });
});
