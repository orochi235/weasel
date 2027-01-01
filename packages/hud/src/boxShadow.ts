import { dropShadowLayers, shadowReaches, shadowStackCommand, spreadRadius, type DrawCommand } from '@weasel-js/core/renderer';
import { pathFromD, roundRectPath, type Path } from '@weasel-js/geom';
import { resolveCurrentColor, type BoxShadow } from '@weasel-js/theme';
import type { WidgetBounds } from './widget';
import { solidFill } from '@weasel-js/paint';

function roundRectD(x: number, y: number, w: number, h: number, r: number): string {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  if (k === 0) return `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z`;
  return `M ${x + k} ${y} H ${x + w - k} A ${k} ${k} 0 0 1 ${x + w} ${y + k} V ${y + h - k} `
    + `A ${k} ${k} 0 0 1 ${x + w - k} ${y + h} H ${x + k} A ${k} ${k} 0 0 1 ${x} ${y + h - k} `
    + `V ${y + k} A ${k} ${k} 0 0 1 ${x + k} ${y} Z`;
}

function evenOddPath(outside: string, hole: string): Path {
  const path = pathFromD(`${outside} ${hole}`);
  return path.kind === 'polygon' ? { ...path, fillRule: 'evenodd' } : path;
}

function outer(b: WidgetBounds, radius: number, s: BoxShadow, color: string): DrawCommand {
  const margin = Math.max(Math.abs(s.x), Math.abs(s.y)) + Math.max(0, s.spread + s.blur / 2) + 1;
  const outside = roundRectD(b.x - margin, b.y - margin, b.width + 2 * margin, b.height + 2 * margin, 0);
  const clip = evenOddPath(outside, roundRectD(b.x, b.y, b.width, b.height, radius));
  return { ...shadowStackCommand(dropShadowLayers(b, radius, s).paths, color), clip };
}

/**
 * An inset layer: the box less a hole, itself moved by the offset and shrunk by the spread. A blurred one stacks such
 * rings, their holes stepping from half the blur further in to half the blur further out, as `dropShadowCommand`
 * stacks an outer shadow's shapes.
 */
function inset(b: WidgetBounds, radius: number, s: BoxShadow, color: string): DrawCommand {
  // Past every hole, so the ring's own outer edge stays outside the clip.
  const margin = Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.spread) + s.blur + 1;
  const outerD = roundRectD(b.x - margin, b.y - margin, b.width + margin * 2, b.height + margin * 2, 0);
  const holeRadius = spreadRadius(radius, -s.spread);
  const ring = (reach: number): Path => {
    const w = b.width - reach * 2;
    const h = b.height - reach * 2;
    // A reach past the middle leaves no inner box, and the ring covers the whole box.
    const hole = w > 0 && h > 0
      ? roundRectD(b.x + s.x + reach, b.y + s.y + reach, w, h, holeRadius - (reach - s.spread))
      : '';
    return evenOddPath(outerD, hole);
  };
  return {
    kind: 'group',
    clip: roundRectPath(b.x, b.y, b.width, b.height, radius),
    children: [s.blur > 0
      ? shadowStackCommand(shadowReaches(s.spread, s.blur).map(ring), color)
      : { kind: 'path', path: ring(s.spread), fill: solidFill(color) }],
  };
}

/**
 * A CSS `box-shadow` list cast by a rounded box, as draw commands: `under` goes beneath the box's
 * face and `over` on top of it, for `inset` layers, which fall inside `padding` (the box less its
 * border). Layers draw last-first, so the first is topmost, as in CSS. `current` is what a layer
 * written in `currentColor` takes.
 */
export function boxShadowCommands(
  b: WidgetBounds, radius: number, layers: readonly BoxShadow[], current: string, padding: WidgetBounds = b,
): { under: DrawCommand[]; over: DrawCommand[] } {
  const under: DrawCommand[] = [];
  const over: DrawCommand[] = [];
  // The border comes off the corner the box draws, which is never past half a side.
  const innerRadius = Math.max(0, Math.min(radius, b.width / 2, b.height / 2) - (padding.x - b.x));
  for (const s of [...layers].reverse()) {
    const color = resolveCurrentColor(s.color, current);
    if (s.inset) over.push(inset(padding, innerRadius, s, color));
    else under.push(outer(b, radius, s, color));
  }
  return { under, over };
}
