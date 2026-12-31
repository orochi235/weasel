/** What one cell's style and value say in diagram terms: an outline, colors, text, a router, markers, ports. */
import type { MarkerRef } from '@weasel-js/paint';
import {
  DEFAULT_PORTS, LANE_STROKE_WIDTH, containerShape, type ContainerRole, type DataNode, type DiagramLabel, type DiagramRouter, type EdgeStyle,
  type NodeStyle, type Outline, type Row, type RowTextStyle,
} from '@weasel-js/diagram';
import type { Point as Vec2 } from '@weasel-js/geom';
import { hasText, offsetOf, type CellGeometry, type RawCell } from './cells';
import { BOX_NAMES, ORTHOGONAL_EDGE_STYLES, STADIUM_ARC, flippedAway, markerOf, shapeEntry, turnedAway } from './mapping';
import { checkedColor } from '../colorCheck';
import { hasStyleName, shapeOf, styleFlag, styleNumber, type CellStyle } from './style';
import type { ColoredStyle, EdgeCellStyle, RegionStyle, VertexStyle } from './vocabulary';
import { getOwn } from '@weasel-js/registry';

/** Records one sentence about what a file had that a diagram cannot hold; with `item`, adds it to the one sentence that
 *  starts `message` and names every item. */
export type Warn = (message: string, item?: string) => void;

/** mxGraph's `LINE_ARCSIZE`, the arc an `absoluteArcSize` style naming none draws. */
const ABSOLUTE_ARC = 20;

/** Whether a rounded box's corners meet across its shorter side. `arcSize` is a percent of that side, or with
 *  `absoluteArcSize` a corner's diameter in pixels, as a draw app reads it. */
function roundEnded(style: CellStyle<'arcSize' | 'absoluteArcSize'>, box: { width: number; height: number } | undefined): boolean {
  if (!styleFlag(style, 'absoluteArcSize')) return (styleNumber(style, 'arcSize') ?? 0) >= STADIUM_ARC;
  if (box === undefined) return false;
  return (styleNumber(style, 'arcSize') ?? ABSOLUTE_ARC) >= Math.min(box.width, box.height);
}

/** The entry of the shapes table `style` names. */
const entryOf = (style: VertexStyle) => shapeEntry(shapeOf(style), (key) => style.values.get(key));

/** Warns where a figure is drawn in other proportions than its style gives, or the text it holds, if `worded`, is set above or
 *  below it, less what the shape is written with. */
function placeLosses(style: VertexStyle, entry: ReturnType<typeof entryOf>, worded: boolean, warn: Warn): void {
  if (!style.values.has('size') && !style.values.has('verticalLabelPosition')) return;
  const own = (key: string, plain: readonly string[]): boolean => {
    const value = style.values.get(key as 'size') ?? '';
    return value === '' || plain.includes(value) || (entry?.write ?? []).some((part) => Array.isArray(part) && part[0] === key && String(part[1]) === value);
  };
  if (!own('size', [])) warn('Figures were drawn in the diagram\'s own proportions; the sizes their styles give were dropped.');
  if (worded && !own('verticalLabelPosition', ['middle'])) warn('Text set beside its cell was drawn on it.');
}

/** The outline a vertex `box` big draws as. A shape it does not know is a rect, and one its `direction`, `rotation`, or a flip
 *  turns from how the diagram draws it is drawn unturned, each with a warning. `worded` is whether the vertex holds text. */
export function outlineOf(style: VertexStyle, warn: Warn, box?: { width: number; height: number }, worded = true): Outline {
  if ((styleNumber(style, 'rotation') ?? 0) % 360 !== 0) warn('Rotated shapes were drawn unrotated.');
  const shape = shapeOf(style);
  const known = entryOf(style);
  placeLosses(style, known, worded, warn);
  if (known !== undefined) {
    if (turnedAway(known, style.values.get('direction'))) warn(`Shapes of kind "${shape}" turned another way were drawn as the diagram turns them.`);
    if (flippedAway(known, (key) => style.values.get(key as 'flipH' | 'flipV'))) warn(`Shapes of kind "${shape}" flipped another way were drawn as the diagram draws them.`);
    return known.outline;
  }
  const rounded = styleFlag(style, 'rounded');
  if (shape !== undefined && !BOX_NAMES.has(shape)) warn(`Shapes of kind "${shape}" were drawn as ${rounded ? 'rounded ' : ''}rects.`);
  if (rounded) return roundEnded(style, box) ? 'stadium' : 'roundRect';
  return 'rect';
}

/** A color value: `none` is transparent, `default` or nothing is unset, and one a diagram cannot draw is dropped. */
export function colorOf<K extends string>(style: CellStyle<K>, key: NoInfer<K>, warn: Warn, otherwise?: string): string | undefined {
  const raw = style.values.get(key);
  if (raw === undefined || raw === '' || raw === 'default') return otherwise;
  return raw === 'none' ? 'transparent' : checkedColor(raw, 'Draw-style XML', warn);
}

/** A stroke's dash in world units. A draw app scales `dashPattern` by the stroke's width unless `fixDash` is set. */
function dashOf(style: CellStyle<'dashed' | 'dashPattern' | 'fixDash' | 'strokeWidth'>): number[] | undefined {
  if (!styleFlag(style, 'dashed')) return undefined;
  const parsed = (style.values.get('dashPattern') ?? '').split(/\s+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  const pattern = parsed.length > 0 ? parsed : [3, 3];
  const scale = styleFlag(style, 'fixDash') ? 1 : styleNumber(style, 'strokeWidth') ?? 1;
  return scale > 0 ? pattern.map((n) => n * scale) : pattern;
}

const defined = <T extends object>(o: { [K in keyof T]?: T[K] | undefined }): Partial<T> | undefined => {
  const out = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
  return Object.keys(out).length > 0 ? out : undefined;
};

/** The colors and outline width a vertex's style names. A text cell draws no fill or stroke unless it says otherwise. */
function paintOf(style: ColoredStyle, warn: Warn) {
  // By its bare name, whatever `shape` overrides it: the named `text` style sets fill and stroke to none, and those keys
  // hold under another shape.
  const bare = hasStyleName(style, 'text') ? 'transparent' : undefined;
  return {
    fill: colorOf(style, 'fillColor', warn, bare), stroke: colorOf(style, 'strokeColor', warn, bare), text: colorOf(style, 'fontColor', warn),
    strokeWidth: styleNumber(style, 'strokeWidth'),
  };
}

/** A shape's colors and dash. */
export const nodeColorsOf = (style: VertexStyle, warn: Warn): Partial<NodeStyle> | undefined =>
  defined<NodeStyle>({ ...paintOf(style, warn), dash: dashOf(style) });

/** What a swimlane says, held to what the diagram draws for the region it became, `role` in a pool stacking along `axis`:
 *  its colors, with a warning for each thing it sets that the role draws otherwise. A region's header is as deep as
 *  `containerShape` makes it, on the side it gives, so a `startSize` or `horizontal` naming another warns (an unset one
 *  goes without saying). A swimlane's body is its `swimlaneFillColor`, where it names one, and else its `fillColor`, which
 *  a draw app paints in the header and the diagram over the whole region, so a header filled apart warns. A lane is
 *  outlined `LANE_STROKE_WIDTH` wide and filled not at all, so neither is kept, and either set otherwise warns. The
 *  diagram outlines a region undashed, so a dash warns. */
export function regionColorsOf(style: RegionStyle, role: ContainerRole, axis: 'x' | 'y', warn: Warn): Partial<NodeStyle> | undefined {
  const { header } = containerShape(role, axis);
  const depth = styleNumber(style, 'startSize');
  if (depth !== undefined && depth !== header.size) warn('Swimlane headers were drawn as deep as the diagram draws them; the depths their styles give were dropped.');
  const horizontal = style.values.get('horizontal');
  if (horizontal !== undefined && horizontal !== '' && (horizontal === '0' ? 'left' : 'top') !== header.side) {
    warn(role === 'lane' ? 'Lanes\' headers were drawn on the side their pool\'s are; the sides their styles give were dropped.'
      : 'Containers\' headers were drawn on top; the sides their styles give were dropped.');
  }
  const colors = paintOf(style, warn);
  if (styleFlag(style, 'dashed')) warn('Dashed outlines on containers, pools, and lanes were drawn solid.');
  const body = colorOf(style, 'swimlaneFillColor', warn);
  if (body !== undefined && colors.fill !== undefined && colors.fill !== body) warn('Swimlane headers filled apart from their bodies were filled as their bodies.');
  const fill = body ?? colors.fill;
  if (role !== 'lane') return defined<NodeStyle>({ ...colors, fill });
  if (colors.strokeWidth !== undefined && colors.strokeWidth !== LANE_STROKE_WIDTH) {
    warn('Lanes were outlined as wide as the diagram outlines them; the widths their styles give were dropped.');
  }
  if (fill !== undefined && fill !== 'transparent') warn('Lanes draw no fill; their fills were dropped.');
  return defined<NodeStyle>({ ...colors, fill: undefined, strokeWidth: undefined });
}

/** A cell's value as text. */
export const valueLines = (cell: RawCell): readonly string[] => cell.lines;

/** A vertex's text: plain lines, or label rows when its style sets a font. `fontStyle`'s underline and strikethrough
 *  bits, which a row has no style for, warn. */
export function textOf(cell: RawCell, own: VertexStyle, warn: Warn): Pick<DataNode, 'lines' | 'rows'> {
  const lines = valueLines(cell);
  const fontStyle = styleNumber(own, 'fontStyle');
  const worded = hasText(cell);
  if (worded && fontStyle !== undefined && (fontStyle & 4) === 4) warn('Underlined text was drawn without its underline.');
  if (worded && fontStyle !== undefined && (fontStyle & 8) === 8) warn('Struck-through text was drawn without its line.');
  const style = defined<RowTextStyle>({
    fontSize: styleNumber(own, 'fontSize'),
    fontFamily: own.values.get('fontFamily') || undefined,
    bold: fontStyle !== undefined && (fontStyle & 1) === 1 ? true : undefined,
    italic: fontStyle !== undefined && (fontStyle & 2) === 2 ? true : undefined,
  });
  if (style === undefined) return { lines };
  return { rows: lines.map((text): Row => ({ kind: 'label', text, style })) };
}

const VERTICAL: Readonly<Record<string, DataNode['verticalAlign']>> = { top: 'top', middle: 'center', bottom: 'bottom' };

/** Where a vertex's text sits, when its style says, and not only because its shape is written that way: a `verticalAlign`
 *  is the shape's own only beside the `verticalLabelPosition` the shape is written with, since the two together place the
 *  text, and one alone means something else. */
export function verticalAlignOf(style: VertexStyle): DataNode['verticalAlign'] {
  const raw = style.values.get('verticalAlign') ?? '';
  const written = (key: string): string | undefined => {
    const part = entryOf(style)?.write?.find((p) => Array.isArray(p) && p[0] === key);
    return Array.isArray(part) ? String(part[1]) : undefined;
  };
  const position = style.values.get('verticalLabelPosition') || 'middle';
  if (written('verticalAlign') === raw && (written('verticalLabelPosition') ?? 'middle') === position) return undefined;
  return getOwn(VERTICAL, raw);
}

/** The router an edge style draws with. `noEdgeStyle` turns its `edgeStyle` off, as a draw app reads it, so the edge runs
 *  straight between its points. */
export function routerOf(style: EdgeCellStyle): DiagramRouter {
  if (styleFlag(style, 'curved')) return 'bezier';
  if (styleFlag(style, 'noEdgeStyle')) return 'straight';
  return ORTHOGONAL_EDGE_STYLES.has(style.values.get('edgeStyle') ?? '') ? 'orthogonal' : 'straight';
}

/** The marker at one end. An end the style does not name is unset: the diagram's own, an arrow at the end and none at the
 *  start, as a color the style does not name is the theme's. */
function markerAt(style: EdgeCellStyle, end: 'start' | 'end', warn: Warn): MarkerRef | null {
  const name = style.values.get(`${end}Arrow`);
  if (name === undefined) return end === 'end' ? 'arrow' : null;
  const marker = markerOf(name, style.values.get(`${end}Fill`), (near, hollow) =>
    warn(hollow ? `Hollow arrowheads of kind "${name}" were drawn as filled ${near}s.` : `Arrowheads of kind "${name}" were drawn as ${near}s.`));
  if (marker !== undefined) return marker;
  warn(`Arrowheads of kind "${name}" were drawn as arrows.`);
  return 'arrow';
}

/** The stroke, label color, and markers an edge style names. Markers are kept only where they differ from a connector's own. */
export function edgeColorsOf(style: EdgeCellStyle, warn: Warn): Partial<EdgeStyle> | undefined {
  const start = markerAt(style, 'start', warn);
  const end = markerAt(style, 'end', warn);
  return defined<EdgeStyle>({
    stroke: colorOf(style, 'strokeColor', warn), label: colorOf(style, 'fontColor', warn),
    width: styleNumber(style, 'strokeWidth'), dash: dashOf(style),
    markerStart: start === null ? undefined : start,
    markerEnd: end === 'arrow' ? undefined : end,
  });
}

/** The compass port nearest an exit or entry point given as fractions of the box, or `undefined` for none. A point
 *  off that port, or offset from it by `Dx` or `Dy`, warns. */
export function portAt(style: EdgeCellStyle, end: 'exit' | 'entry', warn: Warn): string | undefined {
  const u = styleNumber(style, `${end}X`);
  const v = styleNumber(style, `${end}Y`);
  if (u === undefined || v === undefined) return undefined;
  let best = DEFAULT_PORTS[0]!;
  for (const port of DEFAULT_PORTS) {
    if (Math.hypot(port.at.u - u, port.at.v - v) < Math.hypot(best.at.u - u, best.at.v - v)) best = port;
  }
  const offset = (styleNumber(style, `${end}Dx`) ?? 0) !== 0 || (styleNumber(style, `${end}Dy`) ?? 0) !== 0;
  if (offset || best.at.u !== u || best.at.v !== v) {
    warn('Connector ends fixed to a point other than the middle of a side were moved to the nearest side\'s middle.');
  }
  return best.id;
}

/** The point `fraction` of the way along `line`, by length, and the unit direction of the stretch it is on. */
function pointAlong(line: readonly Vec2[], fraction: number): { at: Vec2; dir: Vec2 } | undefined {
  const lengths = line.slice(1).map((b, i) => Math.hypot(b.x - line[i]!.x, b.y - line[i]!.y));
  const total = lengths.reduce((t, l) => t + l, 0);
  if (total === 0) return undefined;
  let left = fraction * total;
  let last = lengths.length - 1;
  while (last > 0 && lengths[last] === 0) last--;
  for (let i = 0; i < lengths.length; i++) {
    const l = lengths[i]!;
    if (l === 0 || (left > l && i < last)) {
      left -= l;
      continue;
    }
    const a = line[i]!;
    const b = line[i + 1]!;
    const dir = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
    const t = Math.min(left, l);
    return { at: { x: a.x + dir.x * t, y: a.y + dir.y * t }, dir };
  }
  return undefined;
}

/** The point on `line` nearest `p`, and the unit direction of the stretch it is on; `undefined` for a line of no length. */
function nearestOn(line: readonly Vec2[], p: Vec2): { at: Vec2; dir: Vec2 } | undefined {
  let best: { at: Vec2; dir: Vec2; distance: number } | undefined;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l === 0) continue;
    const dir = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
    const t = Math.max(0, Math.min(l, (p.x - a.x) * dir.x + (p.y - a.y) * dir.y));
    const at = { x: a.x + dir.x * t, y: a.y + dir.y * t };
    const distance = Math.hypot(p.x - at.x, p.y - at.y);
    if (best === undefined || distance < best.distance) best = { at, dir, distance };
  }
  return best;
}

/** To the left of the direction of travel, as a draw app turns a label's `y` off its line. */
const leftOf = (dir: Vec2): Vec2 => ({ x: dir.y, y: -dir.x });

/** Where a label is drawn on the page, as a draw app works it out, or `undefined` where it cannot be. */
function labelPoint(cell: RawCell, geo: CellGeometry, line: readonly Vec2[], origin: Vec2, fraction: number): Vec2 | undefined {
  const off = offsetOf(cell);
  if (!geo.relative) {
    // An edge's own label off a relative geometry stands at the middle of its ends, its `x` and `y` unread; a label cell's
    // box stands where `x` and `y` put it from the corner its edge measures from, its text in the box's middle.
    if (cell.edge) {
      const a = line[0];
      const b = line.at(-1);
      return a === undefined || b === undefined ? undefined : { x: (a.x + b.x) / 2 + off.x, y: (a.y + b.y) / 2 + off.y };
    }
    return { x: origin.x + geo.x + geo.width / 2 + off.x, y: origin.y + geo.y + geo.height / 2 + off.y };
  }
  const along = pointAlong(line, fraction);
  if (along === undefined) return undefined;
  const across = leftOf(along.dir);
  return { x: along.at.x + across.x * geo.y + off.x, y: along.at.y + across.y * geo.y + off.y };
}

/**
 * Where a label sits along its edge, from an edge or edge-label geometry. A relative one that was not dragged keeps its
 * place as a fraction: `x` runs from -1 to 1, and `y` is how far off the line. Any other is first placed on the page as a
 * draw app places it, an `offset` point added to where its geometry puts it, and then projected once onto `line` (the
 * edge's ends and bends, straight between): `near` is the point on it nearest the label, and `offset` how far the label
 * stands to the left of the stretch that point is on. `origin` is the corner the edge's own geometry measures from.
 */
export function labelPlacementOf(cell: RawCell, geo: CellGeometry, line: readonly Vec2[] = [], origin: Vec2 = { x: 0, y: 0 }): DiagramLabel | undefined {
  const g = cell.geometry;
  const off = offsetOf(cell);
  const moved = off.x !== 0 || off.y !== 0;
  if (g === null || (!g.hasAttribute('x') && !g.hasAttribute('y') && !moved)) return undefined;
  // An edge's own label on a geometry that is not relative stands at the middle of its ends unless dragged, where the
  // diagram puts one too.
  if (cell.edge && !geo.relative && !moved) return undefined;
  const fraction = Math.min(1, Math.max(0, geo.x / 2 + 0.5));
  if (geo.relative && !moved) {
    const at = fraction === 0.5 ? 'mid' : fraction === 0 ? 'start' : fraction === 1 ? 'end' : fraction;
    return { at, ...(geo.y !== 0 ? { offset: geo.y } : {}) };
  }
  const p = labelPoint(cell, geo, line, origin, fraction);
  if (p === undefined) {
    // A line of no length, as a self-loop's with no bends is, has no direction to turn `y` by or to measure `offset` across.
    const at = line[0];
    return at === undefined ? undefined : { at: { near: { x: at.x + off.x, y: at.y + off.y } }, ...(geo.y !== 0 ? { offset: geo.y } : {}) };
  }
  const near = nearestOn(line, p);
  if (near === undefined) return { at: { near: p } };
  const across = leftOf(near.dir);
  const offset = (p.x - near.at.x) * across.x + (p.y - near.at.y) * across.y;
  return { at: { near: near.at }, ...(offset !== 0 ? { offset } : {}) };
}
