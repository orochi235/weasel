/** Reading a `<marker>`'s own attributes and its parts' paint into what a `MarkerEntry` holds. */

import { solid } from '@weasel-js/paint';
import type { MarkerPaint } from '@weasel-js/stroke';
import { DEG_TO_RAD } from '@weasel-js/geom';
import type { GradientTable } from '../paint/readGradients';
import { styleValue, type StyleContext } from '../cascade/cascade';
import { readProperty } from '../properties/properties';
import { readPaint } from '../paint/readPaint';
import { fadeFill } from '../paint/fadePaint';
import { resolveLength } from '../properties/lengths';

/** `marker`'s `refX` or `refY`: SVG 2's keyword forms, a percentage of `span` from `lo`, else a length in the
 *  marker's user units, its absolute and font-relative units converted as any geometry length's are. */
export function markerRef(marker: Element, name: 'refX' | 'refY', lo: number, span: number): number {
  const v = marker.getAttribute(name)?.trim();
  if (!v) return 0;
  if (v === 'left' || v === 'top') return lo;
  if (v === 'center') return lo + span / 2;
  if (v === 'right' || v === 'bottom') return lo + span;
  if (v.endsWith('%')) {
    const n = parseFloat(v);
    return Number.isFinite(n) ? lo + (n / 100) * span : 0;
  }
  return resolveLength(v, marker, name, name === 'refX' ? 'x' : 'y', 0, () => {});
}

const ANGLE = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(deg|rad|grad|turn)?$/i;

/** `orient` as the kit's `'auto' | radians`, with whether a start reference
 *  has to be turned around to match what SVG draws. Absent is SVG's `0`. */
export function markerOrient(raw: string | null): { orient: 'auto' | number; reverseAtStart: boolean } {
  const v = raw?.trim() ?? '';
  if (v === 'auto') return { orient: 'auto', reverseAtStart: true };
  if (v === 'auto-start-reverse') return { orient: 'auto', reverseAtStart: false };
  const m = ANGLE.exec(v);
  if (!m) return { orient: 0, reverseAtStart: false };
  const n = parseFloat(m[1]);
  const unit = (m[2] ?? 'deg').toLowerCase();
  const rad = unit === 'rad' ? n
    : unit === 'grad' ? (n * Math.PI) / 200
    : unit === 'turn' ? n * 2 * Math.PI
    : n * DEG_TO_RAD;
  return { orient: rad, reverseAtStart: false };
}

/** A marker part's `fill` or `stroke` as the entry's paint, at `alpha`, the opacity of the part and the groups
 *  around it: `none` where that comes to no alpha. A context paint is the line's, drawn whole at a partial alpha. */
export function markerPaint(
  style: StyleContext,
  attr: 'fill' | 'stroke',
  gradients: GradientTable,
  onWarn: (m: string) => void,
  alpha = 1,
): MarkerPaint {
  const context = readProperty(attr, style[attr]);
  if (context?.kind === 'context') {
    if (context.of === 'fill') onWarn(`a marker's ${attr}="context-fill" is read as the line's stroke paint`);
    const a = (styleValue(style, `${attr}-opacity`) ?? 1) * alpha;
    if (a <= 0) return 'none';
    if (a < 1) onWarn(`a marker's ${attr}="context-${context.of}" is drawn at the line's own opacity; its ${a} is dropped`);
    return 'line';
  }
  const paint = readPaint(style, attr, gradients, onWarn);
  if (paint.kind === 'none') return 'none';
  const own = paint.kind === 'gradient' ? paint.paint.opacity : paint.opacity;
  if ((own ?? 1) * alpha <= 0) return 'none';
  if (paint.kind === 'gradient') return fadeFill(paint.paint, alpha);
  if (own == null && alpha === 1) return solid(paint.color);
  return { ...solid(paint.color), opacity: (own ?? 1) * alpha };
}
