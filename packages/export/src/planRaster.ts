import { viewToMat3 } from '@weasel-js/geom';
import type { PixelRenderPlan, RasterImage, RasterSession } from '@weasel-js/core';

/**
 * The pixels of `plan`, drawn through `session`: in one render where the session's context holds the whole plan,
 * and otherwise in tiles as large as it holds, each drawn as its part of the whole frame and copied into one image.
 * Every tile draws the one plan, so the image is of the moment the plan was read. Throws where the image itself
 * cannot be allocated.
 */
export function rasterOfPlan(session: RasterSession, plan: PixelRenderPlan): RasterImage {
  const { width, height } = plan;
  const limit = session.bufferSize(width, height);
  if (limit.width >= width && limit.height >= height) return session.renderPlan(plan);
  const tileW = Math.max(1, Math.min(width, limit.width));
  const tileH = Math.max(1, Math.min(height, limit.height));
  const data = imageBytes(width, height);
  const view = viewToMat3(plan.view);
  const dims = { width, height, dpr: 1 };
  for (let y = 0; y < height; y += tileH) {
    for (let x = 0; x < width; x += tileW) {
      const w = Math.min(tileW, width - x), h = Math.min(tileH, height - y);
      const tile = session.renderCommands(plan.commands, { width: w, height: h }, {
        view, ...(plan.screen ? { screen: plan.screen } : {}), window: { x, y, dims },
      });
      for (let row = 0; row < h; row++) {
        data.set(tile.data.subarray(row * w * 4, (row + 1) * w * 4), ((y + row) * width + x) * 4);
      }
    }
  }
  return { width, height, data };
}

/** Room for a `width × height` RGBA image, or an error saying it is past what this environment allocates. */
function imageBytes(width: number, height: number): Uint8ClampedArray {
  try {
    return new Uint8ClampedArray(width * height * 4);
  } catch (cause) {
    throw new Error(`exportRegionPng: a ${width} × ${height} image is larger than this environment can hold — lower \`scale\``, { cause });
  }
}
