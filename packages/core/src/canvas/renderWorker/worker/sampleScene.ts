/**
 * A render worker's answer to `colorAt`: the document's color at a point, the scene drawn again by
 * the worker module's own `drawOne`, as the last frame had it.
 */
import type { DrawCommand } from '@weasel-js/renderer';
import type { AnyScene } from '../../../core/scene/anyScene';
import { annotationLayerIds } from '../../../core/scene/layers/annotation';
import { readingWith } from '../../../core/scene/sessions/editingSession';
import { NONE_PROPOSED } from '../../../core/scene/poseOverrides/poseHold';
import type { PoseOverrides } from '../../../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import { createLayerSampler, planCommandSample } from '../../pixelReads/layerSample';
import type { RasterSessionOptions } from '../../headless/renderSceneToPixelsTypes';
import { paintedSceneLayers, sceneLayerKey } from '../../sceneView/sceneLayerPaint';
import type { SceneViewLayers } from '../../sceneView/sceneViewRender';

/** `layers` with none of `scene`'s annotation layers. */
export function documentLayers(scene: AnyScene, layers: SceneViewLayers): SceneViewLayers {
  const annotations = annotationLayerIds(scene.layers);
  return {
    ...layers,
    layerOrder: paintedSceneLayers(scene.layers, layers).filter((l) => !annotations.has(l.id)).map((l) => sceneLayerKey(l.id)),
  };
}

const refuse = (): never => {
  throw new Error('weasel render worker: a sample reads the scene and writes no override');
};

/**
 * What a sample walks: `scene` in every respect but its overrides, which leave out the nodes a gesture is
 * ghosting, so each of those is read where the scene holds it (its stored pose, path, data and alpha), and
 * the nodes a gesture only proposes, which are not in the document. Every other override, an animated pose
 * or a rig, stays as the last frame painted it. One view per sampler and scene, its ghosted set replaced per
 * sample, so nothing is written to the scene and nothing it notifies moves.
 */
function samplingView(scene: AnyScene): { scene: AnyScene; ghost(ids: ReadonlySet<string>): void } {
  const base = scene.overrides as PoseOverrides<unknown, unknown>;
  let ghosted: ReadonlySet<string> = new Set();
  // Moves with each change of the ghosted set, so a memo keyed on the generation does not hand one sample's walk another's.
  let stamp = 0;
  const shown = (id: NodeId) => !ghosted.has(id);
  const overrides: PoseOverrides<unknown, unknown> = {
    set: refuse,
    get: (id) => (shown(id) ? base.get(id) : undefined),
    read: (id) => (shown(id) ? base.read(id) : undefined),
    has: (id, entry) => shown(id) && base.has(id, entry),
    ids: () => base.ids().filter(shown),
    clear: refuse,
    clearAll: refuse,
    commit: refuse,
    subscribe: () => () => {},
    proposed: () => NONE_PROPOSED,
    getGeneration: () => base.getGeneration() + stamp,
    hold: refuse,
  };
  return {
    scene: readingWith(scene, overrides as AnyScene['overrides']),
    ghost(ids) {
      if (ids.size === 0 && ghosted.size === 0) return;
      ghosted = ids;
      stamp++;
    },
  };
}

/** The frame a sample draws again. */
export interface SampledFrame {
  view: View;
  size: { width: number; height: number; dpr: number };
  /** The commands of the frame, walked over `scene`, the scene as a sample reads it. */
  build(scene: AnyScene): DrawCommand[];
}

export interface SceneSampler {
  /** Straight RGBA bytes at `point`, CSS pixels from the canvas's top-left, of `scene` drawn as `frame` has it, with
   *  the nodes in `ghosted` where the scene holds them; `null` off the canvas, or with no context to draw in. */
  sample(scene: AnyScene, frame: SampledFrame, point: { x: number; y: number }, ghosted: ReadonlySet<string>): Uint8ClampedArray | null;
  dispose(): void;
}

/** A sampler drawing through a renderer of its own, opened on the first sample, set up as `options` say: the worker
 *  passes what its own renderer was opened with, so a sample reads the scene as the worker paints it. */
export function createSceneSampler(options: Pick<RasterSessionOptions, 'shaders' | 'imageMinification' | 'flattenTolerance'> = {}): SceneSampler {
  const sampler = createLayerSampler(options);
  let view: { of: AnyScene; reading: ReturnType<typeof samplingView> } | null = null;
  return {
    sample(scene, f, point, ghosted) {
      if (view?.of !== scene) view = { of: scene, reading: samplingView(scene) };
      view.reading.ghost(ghosted);
      const reading = view.reading.scene;
      return sampler.rgbaOf(planCommandSample(() => f.build(reading), { view: f.view, dims: f.size, point }));
    },
    dispose: sampler.dispose,
  };
}

/** `layers`, straight RGBA bottom first, laid over each other. */
export function composeSamples(layers: readonly ArrayLike<number>[]): number[] {
  // Premultiplied until the end.
  let [r, g, b, a] = [0, 0, 0, 0];
  for (const px of layers) {
    const over = px[3]! / 255;
    const keep = 1 - over;
    r = px[0]! * over + r * keep;
    g = px[1]! * over + g * keep;
    b = px[2]! * over + b * keep;
    a = over + a * keep;
  }
  return a === 0 ? [0, 0, 0, 0] : [r / a, g / a, b / a, a * 255].map(Math.round);
}
