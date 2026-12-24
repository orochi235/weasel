/**
 * What a gradient costs on the CPU before any GL: baking its 256 texels, which happens once per ramp (and every frame
 * for one that animates), and finding a ramp already baked, which happens for every gradient drawn.
 *
 * A draw asks the atlas twice, as `stageRamps` does: whether the ramp would move a row, then for the row.
 */
import type { ColorSpace, GradientPaint } from '@weasel-js/paint';
import { buildGradientRamp, GradientRampAtlas } from '../../../packages/renderer/src/cache/GradientRampAtlas';
import { webglDevice } from '../../../packages/renderer/src/gpu/webgl/WebGLDevice';
import { createGLRecorder } from '../../../packages/renderer/src/testing/glRecorder';
import { group } from './group';

const DRAWS = 512;

/** A gradient of `count` stops, `seed` telling its colors apart from another's. */
function gradient(count: number, interpolate: ColorSpace | undefined, seed = 0): GradientPaint {
  const channel = (n: number): string => ((n * 67 + seed * 31) % 256).toString(16).padStart(2, '0');
  return {
    kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, interpolate,
    stops: Array.from({ length: count }, (_, i) => ({ offset: i / (count - 1), color: `#${channel(i + 1)}${channel(i * 3 + 2)}${channel(i * 5 + 3)}` })),
  };
}

group('ramp bake — 256 texels', (bench) => {
  for (const space of ['rgb', 'oklch'] as const) {
    for (const count of [2, 8, 32]) {
      const paint = gradient(count, space);
      bench(`${count} stops, ${space}`, () => {
        buildGradientRamp(paint);
      });
    }
  }
});

/** One frame of `DRAWS` gradients cycling through `paints`, every one of them baked already. */
function cachedFrame(paints: readonly GradientPaint[]): () => void {
  const atlas = new GradientRampAtlas(webglDevice(createGLRecorder().gl));
  for (const paint of paints) atlas.upload(paint);
  return () => {
    for (let i = 0; i < DRAWS; i++) {
      const paint = paints[i % paints.length]!;
      atlas.wouldReshape(paint);
      atlas.upload(paint);
    }
  };
}

group(`ramp atlas — ${DRAWS} draws of baked ramps`, (bench) => {
  bench('one ramp, 2 stops', cachedFrame([gradient(2, undefined)]));
  bench('64 ramps, 2 stops', cachedFrame(Array.from({ length: 64 }, (_, i) => gradient(2, undefined, i))));
  bench('64 ramps, 8 stops, oklch', cachedFrame(Array.from({ length: 64 }, (_, i) => gradient(8, 'oklch', i))));
  bench('64 ramps, 32 stops', cachedFrame(Array.from({ length: 64 }, (_, i) => gradient(32, undefined, i))));
});
