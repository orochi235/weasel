import type { Rect } from '@weasel-js/geom';
import type { RenderIdsOptions } from '@weasel-js/renderer';
import type { CanvasIdReadOptions } from '../extension/canvasExtension';

/** Pick with the shader programs that produced the frame's pixels. */
export function paintedIdOptions(rect: Rect, options?: CanvasIdReadOptions): RenderIdsOptions {
  return { rect, minAlpha: options?.minAlpha, exclude: options?.exclude, drawnPrograms: true };
}
