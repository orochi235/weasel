import type { DragSample, DragWatch } from '@weasel-js/routing';
import type { Scene } from 'core/scene/types';
import type { ParallaxOptions } from 'core/viewport/parallax';
import type { View } from 'core/viewport/view';

type LayerFactors = ReadonlyMap<string, ParallaxOptions>;
interface SampleMap {
  camera: View;
  layers: LayerFactors;
}

export class PlaneWatch implements DragWatch {
  readonly samples: SampleMap[];
  readonly parallaxLayers: Set<string>;
  private revision: number | undefined;
  private layers: LayerFactors = new Map();

  constructor(
    private readonly camera: () => View,
    private readonly scene: Scene<unknown, string, unknown> | undefined,
    readonly inner: DragWatch | undefined,
    passed: DragWatch | undefined,
  ) {
    this.samples = passed instanceof PlaneWatch ? passed.samples.slice() : [];
    this.parallaxLayers = new Set(passed instanceof PlaneWatch ? passed.parallaxLayers : undefined);
  }

  private factors(): LayerFactors {
    const scene = this.scene;
    if (!scene) return this.layers;
    const version = scene.getVersion();
    if (version === this.revision) return this.layers;
    this.revision = version;
    let count = 0;
    let same = true;
    for (const layer of scene.layers) {
      if (!layer.parallax) continue;
      count++;
      if (this.layers.get(layer.id) !== layer.parallax) same = false;
    }
    if (same && count === this.layers.size) return this.layers;
    const layers = new Map<string, ParallaxOptions>();
    for (const layer of scene.layers) {
      if (!layer.parallax) continue;
      layers.set(layer.id, layer.parallax);
      this.parallaxLayers.add(layer.id);
    }
    this.layers = layers;
    return layers;
  }

  sampled(trail: readonly DragSample[]): void {
    const samples = this.samples;
    if (trail.length < samples.length) samples.length = trail.length;
    if (samples.length < trail.length) {
      const camera = this.camera();
      const layers = this.factors();
      const last = samples.at(-1);
      const sample = last?.camera === camera && last.layers === layers ? last : { camera, layers };
      while (samples.length < trail.length) samples.push(sample);
    }
    this.inner?.sampled(trail);
  }
}
