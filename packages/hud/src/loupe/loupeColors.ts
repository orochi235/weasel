/** What color a loupe is over: the picture it drew, sampled exactly where it can be, the framebuffer elsewhere. */
import { createLayerSampler, type LayerSamplePlan, type RasterSessionOptions } from '@weasel-js/core';
import { createSampler, type LoupePoint } from '@weasel-js/loupe';
import { DEFAULT_FLATTEN_TOLERANCE } from '@weasel-js/geom';
import { opaqueHexOfBytes } from '@weasel-js/paint';

/** Where {@link createLoupeColors} reads. */
export interface LoupeColorSources {
  /** The framebuffer's RGBA at a point, premultiplied as a WebGL readback is; null where it has none of the content. */
  pixel: (at: LoupePoint) => ArrayLike<number> | null;
  /** The lens's own picture where it shows a point, or null where only the framebuffer can say. */
  exactAt: (at: LoupePoint) => LayerSamplePlan | null;
}

export function createLoupeColors(
  sources: LoupeColorSources,
  {
    imageMinification = 'auto',
    flattenTolerance = { px: DEFAULT_FLATTEN_TOLERANCE },
    shaders,
  }: Pick<RasterSessionOptions, 'imageMinification' | 'flattenTolerance' | 'shaders'> = {},
) {
  const framebuffer = createSampler([{ premultiplied: true, pixel: sources.pixel }]);
  const exact = createLayerSampler({ imageMinification, flattenTolerance, shaders });
  let fellBack = false;
  return {
    /** Whether the last sample came from the framebuffer, as one with no exact answer does. */
    get fellBack() { return fellBack; },
    sample(at: LoupePoint): string | null {
      const px = exact.rgbaOf(sources.exactAt(at));
      fellBack = !px;
      return px ? opaqueHexOfBytes(px) : (framebuffer.sample(at) as string | null);
    },
    /** The color a planned sample of the picture draws, or null where nothing is drawn or it cannot be drawn again. */
    of(plan: LayerSamplePlan | null): string | null {
      const px = exact.rgbaOf(plan);
      return px && opaqueHexOfBytes(px);
    },
    dispose() {
      exact.dispose();
    },
  };
}
