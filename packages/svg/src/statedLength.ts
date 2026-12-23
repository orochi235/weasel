/** The length a shape states for itself (`pathLength`), which its dashes are measured by. */
import { pathLengthTable, type Path } from '@weasel-js/geom';
import { dimension } from './propertyLengths';
import { isAnimated } from './smilShapes';
import type { SvgStroke } from './types';

/** `stroke` with its dashes in user units, where `el` gives its own length as a `pathLength`: each is that share of the
 *  shape's real one, which `shape` draws. A `pathLength` of 0 leaves no dash a length, and SVG strokes it solid. */
export function withStatedLength(el: Element, stroke: SvgStroke, shape: () => Path | null, onWarn: (m: string) => void): SvgStroke {
  const length = dimension(el.getAttribute('pathLength')?.trim() ?? '');
  // An empty one, or text that is no SVG number, states nothing.
  if (!stroke.dash?.length || !length || length.unit !== '' || length.n < 0) return stroke;
  const stated = length.n;
  if (isAnimated(el, 'stroke-dasharray') || isAnimated(el, 'stroke-dashoffset')) {
    onWarn('pathLength is not read where a dash is animated; the dashes are measured in user units');
    return stroke;
  }
  const { dash, dashOffset, ...rest } = stroke;
  if (stated === 0) return rest;
  const path = shape();
  const scale = path ? pathLengthTable(path).total / stated : 1;
  return { ...rest, dash: dash.map((d) => d * scale), ...(dashOffset ? { dashOffset: dashOffset * scale } : {}) };
}
