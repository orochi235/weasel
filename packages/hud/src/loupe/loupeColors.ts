/** What color a loupe is over: the source layers redrawn exactly where it can, the framebuffer elsewhere. */
import { createLayerSampler, type LayerSampleArgs } from '@weasel-js/core';
import { createSampler, type LoupePoint } from '@weasel-js/loupe';
import { opaqueHexOfBytes } from '@weasel-js/paint';

/** Where {@link createLoupeColors} reads. */
export interface LoupeColorSources {
  /** The framebuffer's RGBA at a point, premultiplied as a WebGL readback is. */
  pixel: (at: LoupePoint) => ArrayLike<number> | null;
  /** The layers to sample exactly now, or null where only the framebuffer can say. */
  exactAt: (at: LoupePoint) => LayerSampleArgs | null;
}

export function createLoupeColors(sources: LoupeColorSources) {
  const framebuffer = createSampler([{ premultiplied: true, pixel: sources.pixel }]);
  const exact = createLayerSampler();
  return {
    sample(at: LoupePoint): string | null {
      const args = sources.exactAt(at);
      const px = args ? exact.rgba(args) : null;
      return px ? opaqueHexOfBytes(px) : (framebuffer.sample(at) as string | null);
    },
    dispose() {
      exact.dispose();
    },
  };
}
