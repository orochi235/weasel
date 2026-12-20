/**
 * A render worker's answer to `colorAt`: the document's color at a point, the scene drawn again by
 * the worker module's own `drawOne`, as the last frame had it.
 */
import type { AnyScene } from '../../core/scene/anyScene';
import { annotationLayerIds } from '../../core/scene/annotation';
import type { View } from '../../core/viewport/view';
import { createLayerSampler, planCommandSample } from '../layerSample';
import { readingLodState, type LodState } from '../lod/lodState';
import type { LodOptions } from '../lod/lodWalk';
import type { PaintOverrides } from '../paintOverrides';
import { paintedSceneLayers, sceneLayerKey } from '../sceneLayerPaint';
import { buildSceneViewCommands, type SceneViewCull, type SceneViewDrawOne, type SceneViewLayers } from '../sceneViewRender';

/** The frame a sample draws again. */
export interface SampledFrame {
  scene: AnyScene;
  view: View;
  size: { width: number; height: number; dpr: number };
  layers: SceneViewLayers;
  drawOne: SceneViewDrawOne<unknown, string, unknown>;
  alphaFor: (id: string) => number;
  overrides: PaintOverrides;
  cull?: Pick<SceneViewCull<unknown, string, unknown>, 'paintBounds'>;
  lod: { options?: LodOptions; state: LodState };
}

/** `layers` with none of `scene`'s annotation layers. */
function documentLayers(scene: AnyScene, layers: SceneViewLayers): SceneViewLayers {
  const annotations = annotationLayerIds(scene.layers);
  return {
    ...layers,
    layerOrder: paintedSceneLayers(scene.layers, layers).filter((l) => !annotations.has(l.id)).map((l) => sceneLayerKey(l.id)),
  };
}

export interface SceneSampler {
  /** Straight RGBA bytes at `point`, CSS pixels from the canvas's top-left; `null` off the canvas, or with no context
   *  to draw in. */
  sample(frame: SampledFrame, point: { x: number; y: number }): Uint8ClampedArray | null;
  dispose(): void;
}

/** A sampler drawing through a renderer of its own, opened on the first sample. */
export function createSceneSampler(): SceneSampler {
  const sampler = createLayerSampler();
  return {
    sample(f, point) {
      const { scene, view, size, lod } = f;
      const build = () => buildSceneViewCommands(
        scene, view, f.drawOne, undefined, f.alphaFor, documentLayers(scene, f.layers), f.overrides,
        f.cull ? { ...size, ...f.cull } : undefined, size.dpr, view,
        { state: readingLodState(lod.state), ...(lod.options ? { options: lod.options } : {}) },
      );
      return sampler.rgbaOf(planCommandSample(build, { view, dims: size, point }));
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
