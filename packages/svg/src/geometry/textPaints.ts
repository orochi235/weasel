/** The paints a text node holds, its fill, its stroke, and each run's, put through one map. */
import type { Paint, Stroke } from '@weasel-js/paint';
import { mapFillPaint } from '../paint/fillPaint';
import { carryLateBox } from '../text/lateBox';
import type { SvgTextNode } from '../types';
import { carryUserScale } from './userScale';

/** `node` with each of its paints put through `f`. */
export function mapTextPaints(node: SvgTextNode, f: (paint: Paint) => Paint): SvgTextNode {
  const strokeOf = (s: Stroke): Stroke => (s.paint ? carryUserScale(s, { ...s, paint: f(s.paint) }) : s);
  return {
    ...node,
    ...(node.fill ? { fill: mapFillPaint(node.fill, f) } : {}),
    ...(node.stroke ? { stroke: strokeOf(node.stroke) } : {}),
    ...(node.runs ? {
      runs: carryLateBox(node.runs, node.runs.map((r) => (!r.fill && !r.stroke ? r : {
        ...r, ...(r.fill ? { fill: mapFillPaint(r.fill, f) } : {}), ...(r.stroke ? { stroke: strokeOf(r.stroke) } : {}),
      }))),
    } : {}),
  };
}

/** Whether any paint `node` holds passes `test`. */
export function someTextPaint(node: SvgTextNode, test: (paint: Paint) => boolean): boolean {
  const holds = (p: Paint | undefined): boolean => p !== undefined && test(p);
  return holds(node.fill?.paint) || holds(node.stroke?.paint) || (node.runs?.some((r) => holds(r.fill?.paint) || holds(r.stroke?.paint)) ?? false);
}
