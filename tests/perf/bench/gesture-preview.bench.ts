/**
 * A frame of a scene, at rest and while a gesture previews.
 *
 * The frames at rest and the drags that add nothing are what nodes a gesture would add (`previewAdds`) cost everything
 * that has none. A drag frame moves the dragged nodes, publishes them, resolves the ghosts and walks the scene once, as
 * another view of it does. The last group is what adding costs, and is skipped on a tree that cannot.
 */
import { group } from './group';
import { scatterScene, type BenchScene } from './fixtures';
import type { OngoingHandle } from '@weasel-js/routing';
import type { DrawCommand } from '@weasel-js/renderer';
import type { NodeId } from '@weasel-js/routing';
import { buildSceneLayers } from 'canvas/sceneSlot/buildSceneLayer';
import { publishPreviews } from 'canvas/previews/publishPreviews';
import { sceneToAdapter } from 'canvas/sceneAdapter/sceneAdapter';
import { wireSceneSlotToScene } from 'canvas/sceneSlot/sceneSlotWiring';
import { buildSceneViewCommands } from 'canvas/sceneView/sceneViewRender';
import { createTransformPreview } from 'interactions/actions/transforms/transformFinish';
import { resolvePreviews } from 'interactions/actions/previews/resolvePreviews';

type RectPose = { x: number; y: number; width: number; height: number };

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 1200, height: 800, dpr: 1 };
const drawOne = (_node: unknown, pose: unknown): DrawCommand[] => {
  const p = pose as RectPose;
  return [{ kind: 'path', path: { kind: 'rect', x: p.x, y: p.y, width: p.width, height: p.height }, fill: { paint: { kind: 'solid', color: '#888' } } }];
};
const paintBounds = (_node: unknown, pose: unknown): RectPose => pose as RectPose;

const walk = (scene: BenchScene): unknown => buildSceneViewCommands(scene as never, VIEW, drawOne as never);

/** A canvas's own scene layers over `scene`. */
function canvasLayers(scene: BenchScene, cull: boolean): () => void {
  const slot = wireSceneSlotToScene({ drawOne, paintBounds, cull } as never, scene as never);
  const layers = buildSceneLayers(slot as never, sceneToAdapter(scene as never) as never, () => null, () => null);
  return () => { for (const { layer } of layers) layer.draw(undefined, VIEW, DIMS); };
}

/** A transform dragging `dragged` nodes of `scene`, as `move` runs one, adding `adds` nodes: one call per frame. */
function drag(scene: BenchScene, dragged: number, adds: number): () => void {
  const ids = [...scene.renderOrder()].slice(0, dragged) as NodeId[];
  const from = ids.map((id) => scene.get(id)!.pose as RectPose);
  const layer = scene.get(ids[0]!)!.layer;
  let frame = new Map<NodeId, unknown>();
  let x = 0;
  const follower = {
    preview: () => Array.from({ length: adds }, (_, i) => ({
      id: `added-${i}`, kind: 'mark', layer, index: i * 2, pose: { x: x + i, y: 0, width: 10, height: 10 }, data: {},
    })),
    finish: (ops: readonly unknown[]) => [...ops],
  };
  const preview = createTransformPreview({ transformFollowers: adds > 0 ? [follower] : [] } as never, scene as never, () => frame);
  const handle = { ...preview } as unknown as OngoingHandle;
  const hold = scene.overrides.hold();
  let pump = (): void => {};
  publishPreviews(scene as never, { inFlight: () => new Map([['g', handle]]), subscribe: (fn: () => void) => { pump = fn; return () => {}; } } as never);
  return () => {
    x = (x + 1) % 100;
    frame = new Map(ids.map((id, i) => [id, { ...from[i]!, x: from[i]!.x + x }]));
    hold.set(preview.poses() as never);
    pump();
    resolvePreviews([handle], scene as never);
    walk(scene);
  };
}

for (const n of [100, 10_000]) {
  group(`a frame at rest — ${n} nodes`, (bench) => {
    const scene = scatterScene(n, { shape: 'rect' });
    const whole = canvasLayers(scene, false);
    const culled = canvasLayers(scene, true);
    bench('detached view', () => { walk(scene); });
    bench('canvas', () => { whole(); });
    bench('canvas, culled', () => { culled(); });
  });
}

group('a drag that adds nothing', (bench) => {
  for (const [n, dragged] of [[100, 1], [1000, 1], [1000, 500]] as const) {
    const step = drag(scatterScene(n, { shape: 'rect' }), dragged, 0);
    bench(`${dragged} of ${n} nodes`, () => { step(); });
  }
});

if ('proposed' in scatterScene(1, { shape: 'rect' }).overrides) {
  group('a drag that adds nodes to 1000', (bench) => {
    for (const adds of [5, 100]) {
      const step = drag(scatterScene(1000, { shape: 'rect' }), 1, adds);
      bench(`${adds} added`, () => { step(); });
    }
  });
}
