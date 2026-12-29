import type { Rect } from '@weasel-js/geom';
import { trimNumber } from '../geometry/transform';

interface MaskStroke {
  width?: number | { px: number };
  join?: 'miter' | 'round' | 'bevel';
  miterLimit?: number;
  cap?: 'butt' | 'round' | 'square';
}

/** A mask region and backing rect covering a doubled outer stroke. Pixel widths cover paths down to
 *  a hundredth of a screen pixel across, or down to 1/1000 scale for paths under ten units across. */
export function alignedMaskBox(b: Rect, strokes: readonly MaskStroke[]): string {
  const padding = (stroke: MaskStroke): number => {
    const width = stroke.width ?? 1;
    if (typeof width === 'number') return b.width + b.height + 2 * width;
    const join = (stroke.join ?? 'miter') === 'miter' ? stroke.miterLimit ?? 4 : 1;
    const reach = Math.max(1, join, stroke.cap === 'square' ? Math.SQRT2 : 1);
    return width.px * reach * Math.max(100 * Math.max(b.width, b.height), 1000);
  };
  const pad = strokes.reduce((max, stroke) => Math.min(Number.MAX_VALUE / 4, Math.max(max, padding(stroke))), 0);
  const num = (n: number): string => trimNumber(Math.max(-Number.MAX_VALUE, Math.min(Number.MAX_VALUE, n)));
  return `x="${num(b.x - pad)}" y="${num(b.y - pad)}"`
    + ` width="${num(b.width + 2 * pad)}" height="${num(b.height + 2 * pad)}"`;
}
