import { dropShadowLayers, shadowReaches, shadowStackCommand, spreadRadius, type DrawCommand } from '@weasel-js/core/renderer';
import { pathFromD, type Path } from '@weasel-js/geom';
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

type Corner = readonly [rx: number, ry: number];
type Corners = readonly [Corner, Corner, Corner, Corner];

function innerCorners(b: WidgetBounds, padding: WidgetBounds, radius: number): Corners {
  const r = Math.min(radius, b.width / 2, b.height / 2);
  const left = Math.max(0, r - (padding.x - b.x));
  const top = Math.max(0, r - (padding.y - b.y));
  const right = Math.max(0, r - (b.x + b.width - padding.x - padding.width));
  const bottom = Math.max(0, r - (b.y + b.height - padding.y - padding.height));
  return [[left, top], [right, top], [right, bottom], [left, bottom]];
}

function insetOutline(b: WidgetBounds, corners: Corners, spread: number, reach: number, x = 0, y = 0): string {
  const left = b.x + x + reach, top = b.y + y + reach;
  const w = b.width - 2 * reach, h = b.height - 2 * reach;
  if (w <= 0 || h <= 0) return '';
  const right = left + w, bottom = top + h;
  const adjust = (r: number) => Math.max(0, spreadRadius(r, -spread) - (reach - spread));
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = corners;
  const topLeftX = adjust(ax), topLeftY = adjust(ay), topRightX = adjust(bx), topRightY = adjust(by);
  const bottomRightX = adjust(cx), bottomRightY = adjust(cy), bottomLeftX = adjust(dx), bottomLeftY = adjust(dy);
  const scale = Math.min(1, w / (topLeftX + topRightX), w / (bottomLeftX + bottomRightX),
    h / (topLeftY + bottomLeftY), h / (topRightY + bottomRightY));
  const tlx = topLeftX * scale, tly = topLeftY * scale, trx = topRightX * scale, tryRadius = topRightY * scale;
  const brx = bottomRightX * scale, bry = bottomRightY * scale, blx = bottomLeftX * scale, bly = bottomLeftY * scale;
  return `M ${left + tlx} ${top} H ${right - trx} A ${trx} ${tryRadius} 0 0 1 ${right} ${top + tryRadius} `
    + `V ${bottom - bry} A ${brx} ${bry} 0 0 1 ${right - brx} ${bottom} `
    + `H ${left + blx} A ${blx} ${bly} 0 0 1 ${left} ${bottom - bly} `
    + `V ${top + tly} A ${tlx} ${tly} 0 0 1 ${left + tlx} ${top} Z`;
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
function inset(b: WidgetBounds, corners: Corners, s: BoxShadow, color: string): DrawCommand {
  // Past every hole, so the ring's own outer edge stays outside the clip.
  const margin = Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.spread) + s.blur + 1;
  const outerD = roundRectD(b.x - margin, b.y - margin, b.width + margin * 2, b.height + margin * 2, 0);
  const ring = (reach: number): Path => evenOddPath(outerD, insetOutline(b, corners, s.spread, reach, s.x, s.y));
  return {
    kind: 'group',
    clip: pathFromD(insetOutline(b, corners, 0, 0)),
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
  let corners: Corners | undefined;
  for (const s of [...layers].reverse()) {
    const color = resolveCurrentColor(s.color, current);
    if (s.inset) over.push(inset(padding, corners ??= innerCorners(b, padding, radius), s, color));
    else under.push(outer(b, radius, s, color));
  }
  return { under, over };
}
