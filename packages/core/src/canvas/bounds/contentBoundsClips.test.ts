import { describe, expect, it } from 'vitest';
import { translate, type Path } from '@weasel-js/geom';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import type { RectPose } from 'core/scene/posing/composePose';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import { createScene } from 'core/scene/scene';
import type { NodeId } from 'core/scene/types';
import { planeMap } from 'core/viewport/parallax';
import { worldPoses } from 'interactions/actions/transforms/poseFrame';
import { sceneContentBounds, type ContentBoundsOptions } from './contentBounds';
import { drawnBoundsScene } from '../nodeDraw/derivedPath';
import { contentBoxes, drawnAabbOf } from './drawnBounds';
import { ContentLevels } from './contentLevels';
import { registerNodeShape } from '../shapeTrait/NodeShape';

type Layer = 'main' | 'off' | 'far';
interface Spec {
  kind?: 'mark' | 'group'; in?: NodeId; at: RectPose; clip?: Path | 'outline' | null; copies?: [number, number][]; data?: object; layer?: Layer;
}

const box = (x: number, y: number, width: number, height: number): RectPose => ({ x, y, width, height });
const rect = (x: number, y: number, width: number, height: number): Path => ({ kind: 'rect', x, y, width, height });
const FILL = { paint: { kind: 'solid', color: '#000' } };

const make = () => createScene<unknown, Layer, RectPose>({
  systemLayers: [{ id: 'off', visible: false }, { id: 'main' }, { id: 'far', parallax: { pan: 0.5 } }], composition: IDENTITY_POSE_COMPOSITION as never,
});
type TestScene = ReturnType<typeof make>;

const add = (scene: TestScene, s: Spec): NodeId => scene.add({
  kind: s.kind ?? 'group', layer: s.layer ?? 'main', pose: s.at, data: s.data ?? (s.kind === 'mark' ? { shape: 'rect' } : {}),
  ...(s.in ? { parent: s.in } : {}),
  ...(s.clip === 'outline' ? { clip: 'outline' } : s.clip !== undefined ? { clipFromPose: () => s.clip as Path | null } : {}),
  ...(s.copies ? { copiesFromPose: () => s.copies!.map(([x, y]) => translate(x, y)) } : {}),
} as never);
const mark = (scene: TestScene, parent: NodeId | undefined, at: RectPose, layer?: Layer) =>
  add(scene, { kind: 'mark', at, ...(parent ? { in: parent } : {}), ...(layer ? { layer } : {}) });

/** The content's box read as `contentBoxes` boxes it. */
const fit = (scene: TestScene, opts: ContentBoundsOptions = {}) => {
  const { boxOf, ...rest } = contentBoxes(drawnBoundsScene(scene), (id) => scene.get(id)?.pose);
  return sceneContentBounds(scene, boxOf, undefined, { ...rest, ...opts });
};

describe('sceneContentBounds under clips', () => {
  it('leaves out what a group clips away, and the box of a group that paints none', () => {
    const scene = make();
    const g = add(scene, { at: box(0, 0, 500, 500), clip: rect(0, 0, 50, 50) });
    const wide = mark(scene, g, box(10, 10, 400, 5));
    expect(fit(scene)).toEqual(box(10, 10, 40, 5));
    expect(fit(scene, { of: [g] })).toEqual(box(10, 10, 40, 5));
    expect(fit(scene, { of: [wide] })).toEqual(box(10, 10, 40, 5));
  });

  it('cuts each child by itself, so one out of the clip widens nothing', () => {
    const scene = make();
    const g = add(scene, { at: box(0, 0, 50, 50), clip: rect(0, 0, 50, 50) });
    mark(scene, g, box(10, 10, 5, 5));
    mark(scene, g, box(40, 200, 5, 5));
    const inner = add(scene, { at: box(20, 10, 5, 5), in: g });
    mark(scene, inner, box(20, 10, 5, 5));
    mark(scene, inner, box(45, 300, 5, 5));
    expect(fit(scene)).toEqual(box(10, 10, 15, 5));
  });

  it('counts whole what a clipping container paints itself, its label included', () => {
    const scene = make();
    const g = add(scene, { at: box(0, 0, 100, 100), clip: rect(0, 0, 10, 10), data: { background: FILL } });
    mark(scene, g, box(0, 0, 400, 5));
    expect(fit(scene)).toEqual(box(0, 0, 100, 100));
    scene.update(g, { data: { label: 'over' } } as never);
    expect(fit(scene)).toEqual(box(0, 0, 100, 100));
    scene.update(g, { data: {} } as never);
    expect(fit(scene)).toEqual(box(0, 0, 10, 5));
  });

  it('keeps the box of a container that does not clip, around one that does', () => {
    const scene = make();
    const outer = add(scene, { at: box(-20, 0, 60, 60) });
    const g = add(scene, { at: box(0, 0, 500, 500), clip: rect(0, 0, 50, 50), in: outer });
    mark(scene, g, box(0, 0, 400, 5));
    expect(fit(scene)).toEqual(box(-20, 0, 70, 60));
    expect(fit(scene, { of: [outer] })).toEqual(box(-20, 0, 70, 60));
  });

  it('counts what clips cut away where asked to, boxing a container whole', () => {
    const scene = make();
    const g = add(scene, { at: box(0, 0, 10, 10), clip: rect(0, 0, 50, 50), copies: [[0, 100]] });
    const m = mark(scene, g, box(0, 0, 400, 5));
    expect(fit(scene, { clips: false })).toEqual(box(0, 0, 400, 105));
    expect(fit(scene, { clips: false, of: [m] })).toEqual(box(0, 0, 400, 105));
  });

  it('keeps the pages of a document, whatever is on them', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], pages: { pages: [{ id: 'p', width: 200, height: 100 }], layout: {} },
    } as never);
    const read = () => {
      const { boxOf, ...rest } = contentBoxes(drawnBoundsScene(scene), worldPoses(scene));
      return sceneContentBounds(scene, boxOf, (n) => worldPoses(scene)(n.id), rest);
    };
    expect(read()).toEqual(box(0, 0, 200, 100));
    scene.add({ kind: 'mark', layer: 'main', pose: box(150, 10, 500, 10), data: { shape: 'rect' }, parent: 'p' } as never);
    expect(read()).toEqual(box(0, 0, 200, 100));
  });

  it('derives an outline clip from the supplied drawing poses', () => {
    const scene = make();
    const driver = mark(scene, undefined, box(0, 0, 40, 40));
    const clipper = scene.add({
      kind: 'mark', layer: 'main', pose: box(0, 0, 0, 0), data: {}, clip: 'outline',
      dependsOn: [driver],
      derivePath: (_node, deps) => {
        const at = deps[0]?.pose;
        return at ? { kind: 'rect', ...at } : null;
      },
    });
    const child = mark(scene, clipper, box(10, 10, 20, 20));
    const moved = box(110, 10, 20, 20);
    expect(sceneContentBounds(scene, () => moved, (node) => ({
      ...node.pose, x: node.pose.x + 100,
    }), { of: [child] })).toEqual(moved);
  });

  it('takes no clip from `clipFromPose` answering null', () => {
    const scene = make();
    const g = add(scene, { at: box(0, 0, 100, 100), clip: null });
    mark(scene, g, box(0, 0, 400, 5));
    expect(fit(scene)).toEqual(box(0, 0, 400, 100));
  });

  it('is null where the clip leaves nothing: none of it meets, it only touches, or the clip is empty', () => {
    for (const clip of [rect(0, 0, 10, 10), rect(90, 0, 10, 10), rect(100, 0, 0, 10), { kind: 'polygon', commands: [], coords: [] } as unknown as Path]) {
      const scene = make();
      const g = add(scene, { at: box(0, 0, 100, 100), clip });
      const m = mark(scene, g, box(100, 0, 5, 5));
      expect(fit(scene)).toBeNull();
      expect(fit(scene, { of: [m] })).toBeNull();
    }
  });

  it('keeps a flat line inside the clip', () => {
    const scene = make();
    const g = add(scene, { at: box(0, 0, 100, 100), clip: rect(0, 0, 50, 50) });
    mark(scene, g, box(10, 20, 100, 0));
    expect(fit(scene)).toEqual(box(10, 20, 40, 0));
  });

  it('puts the clip inside the container\'s own copies and outside those below it', () => {
    const scene = make();
    const outer = add(scene, { at: box(0, 0, 1, 1), clip: rect(0, 0, 50, 50), copies: [[0, 1000]] });
    const inner = add(scene, { at: box(0, 0, 1, 1), in: outer, copies: [[30, 0], [300, 0]] });
    const m = mark(scene, inner, box(0, 0, 10, 10));
    expect(fit(scene)).toEqual(box(0, 0, 40, 1010));
    expect(fit(scene, { of: [m] })).toEqual(box(0, 0, 40, 1010));
    expect(fit(scene, { of: [inner] })).toEqual(box(0, 0, 40, 1010));
  });

  it('cuts through nested clips, with copies between them', () => {
    const scene = make();
    const a = add(scene, { at: box(0, 0, 1, 1), clip: rect(0, 0, 100, 100), copies: [[500, 0]] });
    const b = add(scene, { at: box(0, 0, 1, 1), clip: rect(0, 0, 40, 40), copies: [[80, 0]], in: a });
    const m = mark(scene, b, box(10, 10, 400, 5));
    // In b 10..40; its copy at 90..120 is cut by a to 90..100; a draws both again 500 on.
    for (const opts of [{}, { of: [a] }, { of: [b] }, { of: [m] }, { of: [m, b, a] }]) expect(fit(scene, opts)).toEqual(box(10, 10, 590, 5));
  });

  it('clips what a container on a hidden layer holds', () => {
    const scene = make();
    const g = add(scene, { at: box(0, 0, 500, 500), clip: rect(0, 0, 50, 50), layer: 'off', data: { background: FILL } });
    mark(scene, g, box(10, 10, 400, 5), 'main');
    expect(fit(scene)).toEqual(box(10, 10, 40, 5));
  });

  it('takes a turned container\'s clip where it is drawn, by the box around it', () => {
    const scene = make();
    const g = add(scene, { at: { ...box(0, 0, 100, 100), rotation: Math.PI / 4 }, clip: 'outline' });
    mark(scene, g, box(-500, 45, 1000, 10));
    const got = fit(scene)!;
    const half = 100 / Math.SQRT2;
    expect(got.x).toBeCloseTo(50 - half, 6);
    expect(got.width).toBeCloseTo(2 * half, 6);
    expect([got.y, got.height]).toEqual([45, 10]);
  });

  it('never cuts where `boxOf` is all it is given: a container\'s box counts whole, and its copies are cut', () => {
    const scene = make();
    const g = add(scene, { at: box(0, 0, 10, 10), clip: rect(0, 0, 50, 50), copies: [[0, 100]] });
    mark(scene, g, box(0, 0, 400, 5));
    const reads = drawnBoundsScene(scene);
    const boxOf = (id: NodeId) => drawnAabbOf(reads, id, scene.get(id)!.pose, { descriptor: AUTO_POSE_DESCRIPTOR });
    expect(sceneContentBounds(scene, boxOf)).toEqual(box(0, 0, 400, 105));
  });

  it('counts copies below nested clips with only whole boxes', () => {
    const scene = make();
    const root = add(scene, { at: box(10, 10, 10, 10) });
    const outer = add(scene, { at: box(10, 10, 10, 10), in: root, clip: rect(0, 0, 200, 100) });
    const inner = add(scene, { at: box(10, 10, 10, 10), in: outer, clip: rect(0, 0, 115, 100) });
    const copier = add(scene, { at: box(10, 10, 10, 10), in: inner, copies: [[100, 0]] });
    mark(scene, copier, box(10, 10, 10, 10));
    const read = (of?: readonly NodeId[]) => sceneContentBounds(scene, (id) => scene.get(id)?.pose ?? null, undefined, { of });
    expect(read()).toEqual(box(10, 10, 105, 10));
    expect(read([root])).toEqual(box(10, 10, 105, 10));
  });

  it('past 4,096 places carries a clipped group\'s pieces as one box', () => {
    const scene = make();
    const copies = Array.from({ length: 4096 }, (_, k): [number, number] => [0, k + 1]);
    const outer = add(scene, { at: box(0, 0, 1, 1), clip: rect(0, 0, 50, 100) });
    const g = add(scene, { at: box(0, 0, 1, 1), in: outer, copies });
    mark(scene, g, box(0, 0, 10, 10));
    mark(scene, g, box(20, 0, 10, 10));
    expect(fit(scene)).toEqual(box(0, 0, 30, 100));
  });

  it('reads a clip and a copy made in a parallax plane where the camera shows them', () => {
    const scene = make();
    const plane = planeMap({ x: 100, y: 0, scale: { x: 1, y: 1 } }, { pan: 0.5 });
    const g = add(scene, { at: box(0, 0, 1, 1), clip: rect(0, 0, 50, 50), copies: [[200, 0]], layer: 'far' });
    mark(scene, g, box(0, 0, 400, 5), 'far');
    // The plane shows its world 50 to the right of where the camera has it.
    const shift = -plane.offset.x / plane.scale.x;
    const { boxOf, ownBoxOf } = contentBoxes(drawnBoundsScene(scene), (id) => scene.get(id)?.pose);
    const at = (b: RectPose | null) => b && { ...b, x: b.x + shift };
    expect(shift).toBe(50);
    expect(sceneContentBounds(scene, (id) => at(boxOf(id)), undefined, {
      ownBoxOf: (id, clips) => at(ownBoxOf(id, clips)), planeOf: (l) => (l === 'far' ? plane : null),
    })).toEqual(box(50, 0, 250, 5));
  });
});

it('measures a screen-sized outline at the scale of its own plane', () => {
  const dispose = registerNodeShape({
    id: 'test:pixel-outline',
    matches: (node) => (node.data as { pixelOutline?: boolean })?.pixelOutline === true,
    paint: () => [],
    silhouette: (_node, _pose, ctx) => rect(0, 0, 100 / (ctx?.scale ?? 1), 20),
  }, { priority: 'high' });
  try {
    const scene = make();
    const id = add(scene, { kind: 'mark', at: box(0, 0, 100, 20), clip: 'outline', layer: 'far', data: { pixelOutline: true } });
    const levels = new ContentLevels(scene, (node) => node.pose, {
      scale: { x: 4, y: 4 },
      planeOf: (layer) => layer === 'far' ? { scale: { x: 2, y: 2 }, offset: { x: 0, y: 0 } } : null,
    });
    expect(levels.clipOf(id)?.box?.width).toBeCloseTo(25);
  } finally {
    dispose();
  }
});
