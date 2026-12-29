/** One edge of a page as a draw-style edge cell. */
import type { Vec2 } from '@weasel-js/core/math';
import {
  DEFAULT_PORTS, edgeIdOf, endLabelIdOf, type DataEdge, type DataNode, type DiagramLabel, type DiagramTheme,
} from '@weasel-js/diagram';
import { freshId } from '@weasel-js/registry';
import { DODGE_KEY } from './cells';
import type { Warn } from './readStyle';
import { writeStyle, type StylePart } from './style';
import { edgeLabelColor, edgeStyle } from './writeStyle';
import { edgeXml, endLabelXml } from './writeXml';
import { lerp, type Rect } from '@weasel-js/geom';

/** What an edge needs of the page it is on. */
export interface EdgePage {
  theme: DiagramTheme;
  layer: string;
  nodes: ReadonlyMap<string, DataNode>;
  /** The box of every shape, region, lane, and cluster, by id. */
  boxes: ReadonlyMap<string, Rect>;
  /** The cell ids already written. An edge takes its own id, numbered on when another cell has it. */
  taken: Set<string>;
  warn: Warn;
}

const center = (b: Rect): Vec2 => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/** How far along `line` the point nearest `p` is, as a fraction of its length. */
function fractionNear(line: readonly Vec2[], p: Vec2): number {
  let total = 0;
  let best = { distance: Infinity, along: 0 };
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (length * length)));
    const distance = Math.hypot(lerp(a.x, b.x, t) - p.x, lerp(a.y, b.y, t) - p.y);
    if (distance < best.distance) best = { distance, along: total + t * length };
    total += length;
  }
  return total === 0 ? 0.5 : best.along / total;
}

/** A label placement as the format's `x` from -1 to 1 along the edge and `y` off it. */
function labelGeometry(placement: DiagramLabel | undefined, line: readonly Vec2[], warn: Warn): { x: number; y: number } | undefined {
  if (placement === undefined) return undefined;
  const { at } = placement;
  if ((placement.inset ?? 0) !== 0 && (at === 'start' || at === 'end')) warn('Room kept between a label and the end of its connector was left out.');
  if (placement.inherited === true) warn('The diagram-wide origin of an inherited label placement was left out.');
  if (placement.run === 'last') warn('The destination run of a dragged label was left out.');
  if (placement.draggedFrom !== undefined) warn('Where dragged labels stood before they were dragged was left out; Reset label cannot put them back.');
  const fraction = at === 'start' ? 0 : at === 'mid' ? 0.5 : at === 'end' ? 1 : typeof at === 'number' ? at : fractionNear(line, at.near);
  return { x: fraction * 2 - 1, y: placement.offset ?? 0 };
}

/** Where on its end's box a port sits, as fractions across it; `undefined` for a port that is not on the perimeter. */
const anchorOf = (page: EdgePage, end: string, port: string | undefined) =>
  port === undefined ? undefined : (page.nodes.get(end)?.ports ?? DEFAULT_PORTS).find((p) => p.id === port)?.at;

function portParts(page: EdgePage, end: string, port: string | undefined, side: 'exit' | 'entry'): StylePart[] {
  if (port === undefined) return [];
  const anchor = anchorOf(page, end, port);
  if (anchor === undefined) {
    page.warn('Connectors ending on a port in a row were written meeting the shape wherever it is nearest.');
    return [];
  }
  return [[`${side}X`, anchor.u], [`${side}Y`, anchor.v], [`${side}Dx`, 0], [`${side}Dy`, 0]];
}

/** Where the written connector leaves or meets a box: its port, where it is fixed to one, else the box's middle. */
function endPoint(page: EdgePage, end: string, port: string | undefined, box: Rect): Vec2 {
  const anchor = anchorOf(page, end, port);
  return anchor === undefined ? center(box) : { x: box.x + anchor.u * box.width, y: box.y + anchor.v * box.height };
}

/** An edge cell on the page's layer, or `null`, with a warning, when an end is not on the page. */
export function writeEdge(edge: DataEdge, page: EdgePage): string | null {
  const from = page.boxes.get(edge.from);
  const to = page.boxes.get(edge.to);
  if (from === undefined || to === undefined) {
    page.warn('Connectors whose ends are not on their page were left out.');
    return null;
  }
  const points = edge.waypoints ?? edge.routed ?? [];
  const fromPort = edge.fromPort ?? edge.routedPorts?.from;
  const toPort = edge.toPort ?? edge.routedPorts?.to;
  const style = writeStyle([
    ...edgeStyle(edge, page.theme, page.warn),
    ...portParts(page, edge.from, fromPort, 'exit'),
    ...portParts(page, edge.to, toPort, 'entry'),
    [DODGE_KEY, edge.labelPlacement?.dodge === false ? 0 : undefined],
  ]);
  const line = [endPoint(page, edge.from, fromPort, from), ...points, endPoint(page, edge.to, toPort, to)];
  const label = labelGeometry(edge.labelPlacement, line, page.warn);
  const id = freshId(edgeIdOf(edge), page.taken, { from: 2, bare: true });
  page.taken.add(id);
  const labelColor = edgeLabelColor(edge, page.theme);
  const ends = (['from', 'to'] as const).filter((end) => edge.endLabels?.[end]).map((end) => {
    const labelId = freshId(endLabelIdOf(id, end), page.taken, { from: 2, bare: true });
    page.taken.add(labelId);
    return endLabelXml({ id: labelId, value: edge.endLabels![end]!, parent: id }, end === 'from' ? -1 : 1, labelColor);
  });
  return edgeXml({ id, value: edge.label ?? '', style, parent: page.layer, source: edge.from, target: edge.to }, label, points)
    + ends.join('');
}
