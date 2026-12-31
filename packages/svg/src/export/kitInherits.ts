/** How `svgNodesFromKit` carries a container's paint to the leaves that inherit it. */
import { getOwn } from '@weasel-js/registry';
import { INHERIT, isSolidPaint, resolveFill, resolveStroke, type Fill, type Stroke } from '@weasel-js/paint';
import type { SvgKitLeafData } from './fromKit';
import { hasWidth, svgPaintFromKit, svgStrokeFromKit, type SvgKitPose } from './kitPaint';
import { NO_STROKE } from '../paint/groupPaint';
import type { SvgGroupNode, SvgNode } from '../types';

/** What a leaf's `'inherit'` fill and stroke resolve to — its nearest
 *  enclosing container's; `null` for none. */
export interface SvgKitInherited {
  fill: Fill | null;
  stroke: Stroke | null;
}
export const NO_UP_PAINT: SvgKitInherited = { fill: null, stroke: null };

/** What a container with data `own`, under `up`, hands its children. */
export function paintBelow(own: SvgKitLeafData | null, up: SvgKitInherited): SvgKitInherited {
  return {
    fill: own?.fill === INHERIT ? up.fill : resolveFill(own?.fill),
    stroke: own?.stroke === INHERIT ? up.stroke : resolveStroke(own?.stroke),
  };
}

/** Whether SVG's cascade can carry `p` to a child as is: a box-relative
 *  paint resolves against the group's box there, and the kit's against the child's. */
const carries = (p: { paint?: unknown } | null): boolean => p != null && isSolidPaint(p.paint as never);

/** {@link carries} for a stroke, which a group writes only where it has a width. */
const carriesStroke = (s: Stroke | null): boolean => s != null && carries(s) && hasWidth(s);

/** A container's paint as its group's: its own where it has one, marked
 *  inherited where it takes it from above and a group written above, `carried`, holds it. */
export function groupPaintFromKit(
  own: SvgKitLeafData | null, up: SvgKitInherited, below: SvgKitInherited, pose: SvgKitPose, carried: boolean,
): Partial<SvgGroupNode> {
  const out: Partial<SvgGroupNode> = {};
  if (below.fill?.paint) out.fill = svgPaintFromKit(below.fill.paint, pose);
  const stroke = svgStrokeFromKit(below.stroke, pose);
  if (stroke) out.stroke = stroke;
  // A container with none under one with a paint states it, or SVG's cascade would hand the outer one on.
  if (!out.fill && carried && up.fill?.paint) out.fill = { kind: 'none' };
  if (!out.stroke && carried && svgStrokeFromKit(up.stroke, pose)) out.stroke = NO_STROKE;
  const fill = carried && own?.fill === INHERIT && carries(below.fill);
  const strokes = carried && own?.stroke === INHERIT && carriesStroke(below.stroke);
  if (fill || strokes) out.inherits = { ...(fill ? { fill: true } : {}), ...(strokes ? { stroke: true } : {}) };
  return out;
}

/** `data` with its `'inherit'` fields replaced by what they resolve to. */
export function resolvedData(data: SvgKitLeafData, up: SvgKitInherited): SvgKitLeafData {
  if (data.fill !== INHERIT && data.stroke !== INHERIT) return data;
  return {
    ...data,
    ...(data.fill === INHERIT ? { fill: up.fill } : {}),
    ...(data.stroke === INHERIT ? { stroke: up.stroke } : {}),
  };
}

/** `out` marked as taking from its group what `data` inherits, where SVG's cascade carries it as it is and `out`
 *  is written in that paint, so the serializer leaves it to the group. A leaf written in a paint of its own, as an
 *  app's `leaf` may write one, keeps it. */
export function markInherits(out: SvgNode | null, data: SvgKitLeafData, up: SvgKitInherited, pose: SvgKitPose): SvgNode | null {
  if (out === null || (out.kind !== 'path' && out.kind !== 'text')) return out;
  const writtenFill = out.kind === 'path' ? out.fill : svgPaintFromKit(out.fill?.paint ?? null, pose);
  const writtenStroke = out.kind === 'path' ? out.stroke : svgStrokeFromKit(out.stroke, pose);
  const fill = data.fill === INHERIT && carries(up.fill) && sameValue(writtenFill, svgPaintFromKit(up.fill!.paint!, pose));
  const stroke = data.stroke === INHERIT && carriesStroke(up.stroke) && sameValue(writtenStroke, svgStrokeFromKit(up.stroke, pose));
  if (fill || stroke) out.inherits = { ...(fill ? { fill: true } : {}), ...(stroke ? { stroke: true } : {}) };
  return out;
}

/** Deep equality of plain values, a key whose value is `undefined` being absent. */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === 'string' && typeof b === 'string') return a.toLowerCase() === b.toLowerCase();
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(ra), ...Object.keys(rb)]);
  for (const k of keys) if (!sameValue(getOwn(ra, k), getOwn(rb, k))) return false;
  return true;
}
