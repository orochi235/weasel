/** Where a glyph puts ink, as a box in the text's own space, for painting to compare with another's. */
import { glyphQuadMargin } from '@weasel-js/font';
import { DEFAULT_MITER_LIMIT } from '@weasel-js/paint';
import type { ResolvedRun } from '../../runs/resolveRuns';
import { glyphTurn } from '../../glyphTurn';
import { syntheticBoldOffset } from '../../syntheticBold';
import { SYNTHETIC_ITALIC_RADIANS } from '../../syntheticItalic';
import { QUAD_STRIDE, writeGlyphQuad } from '../painting/glyphQuads';
import type { PlacedGlyph } from '../measure/layoutRuns';
import { outlineBox } from './outlineBox';
import type { LaidOutGroup } from '../painting/paintRuns';

/** `x0 y0 x1 y1`. */
export type InkBox = [number, number, number, number];

const SHEAR = Math.tan(SYNTHETIC_ITALIC_RADIANS);
const quad: number[] = new Array<number>(QUAD_STRIDE).fill(0);

/**
 * Write into `out` the box of `g`'s ink as `source` draws it, and return
 * false where it has none: the outline `d` grown by `stroke`, or its atlas
 * quad without the blank margin around the glyph, which overlaps the next
 * glyph's in most ordinary text.
 */
export function inkBox(
  g: PlacedGlyph, source: LaidOutGroup['source'], d: string | null, stroke: ResolvedRun['stroke'], out: InkBox,
): boolean {
  let left: number, top: number, right: number, bottom: number;
  if (source === 'outline') {
    const box = d === null ? null : outlineBox(d);
    if (box === null) return false;
    const reach = stroke === undefined ? 0 : strokeReach(stroke);
    if (reach === Infinity) {
      out[0] = out[1] = -Infinity;
      out[2] = out[3] = Infinity;
      return true;
    }
    left = box.left * g.fontSize; top = box.top * g.fontSize;
    right = box.right * g.fontSize; bottom = box.bottom * g.fontSize;
    if (g.resolved.synthetic.italic) { left -= bottom * SHEAR; right -= top * SHEAR; }
    left -= reach; top -= reach; right += reach; bottom += reach;
  } else {
    writeGlyphQuad(g, quad, 0);
    const margin = (glyphQuadMargin(source, g.font!) / g.metrics.size - (syntheticBoldOffset(g.resolved)?.growth ?? 0))
      * g.fontSize;
    left = quad[0] - g.x + margin; top = quad[1] - g.baselineY + margin;
    right = quad[2] - g.x - margin; bottom = quad[3] - g.baselineY - margin;
    if (left >= right || top >= bottom) return false;
    // An emoji is drawn upright whatever its run's style.
    if (source !== 'color' && g.resolved.synthetic.italic) { left -= bottom * SHEAR; right -= top * SHEAR; }
  }
  if (g.rotate) {
    const [cos, sin] = glyphTurn(g.rotate);
    const cx = (left + right) / 2, cy = (top + bottom) / 2;
    const hw = (right - left) / 2, hh = (bottom - top) / 2;
    const x = cx * cos - cy * sin, y = cx * sin + cy * cos;
    const w = hw * Math.abs(cos) + hh * Math.abs(sin), h = hw * Math.abs(sin) + hh * Math.abs(cos);
    left = x - w; right = x + w; top = y - h; bottom = y + h;
  }
  out[0] = g.x + left; out[1] = g.baselineY + top; out[2] = g.x + right; out[3] = g.baselineY + bottom;
  return true;
}

/** How far `stroke` reaches past a glyph's outline: `Infinity` where that depends on the view's scale, which painting
 *  is not told. */
function strokeReach(stroke: NonNullable<ResolvedRun['stroke']>): number {
  if (typeof stroke.width === 'object' || stroke.vertexWidths?.length) return Infinity;
  if (stroke.align === 'inner') return 0;
  const reach = Math.abs(stroke.width ?? 1) * (stroke.align === 'outer' ? 1 : 0.5);
  const spike = (stroke.join ?? 'miter') === 'miter' ? stroke.miterLimit ?? DEFAULT_MITER_LIMIT : 1;
  // A dash's square cap reaches the corner past the ribbon's edge.
  return reach * Math.max(spike, Math.SQRT2);
}
