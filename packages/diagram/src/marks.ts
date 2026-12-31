/**
 * Marks: what a data node draws besides its rows. A drawn mark is SVG path
 * data in a unit square, stretched over the node's box, so it follows the node
 * wherever layout or a drag puts it. A text mark is pinned to a point on the box.
 */
import { ownRowFont } from './rowStyle';
import { measureRowText } from './rowMeasure';
import { RECT_POSE_DESCRIPTOR, registerNodeShape, type NodeShapeEntry } from '@weasel-js/core';
import { commandFill, commandStroke } from '@weasel-js/renderer';
import { resolveFill, resolveStroke, type Fill, type Inherit, type Stroke } from '@weasel-js/paint';
import { transformPath, type Path, type Point as Vec2 } from '@weasel-js/geom';
import { parseUnitD } from './outlines/fromD';
import type { MeasureRowText, RowTextStyle } from './body';
import type { DiagramTextStyle } from './fromData';
import type { DiagramSpec, NodeStyle } from './dataTypes';
import { entryMemo } from './entryMemo';
import { frameFor, type FrameOptions } from './layoutFrame';
import { ANCHOR_DERIVE_POSE, type DiagramDerivePose } from './clusterBox';
import type { Bounds } from './outline';
import { DIAGRAM_TRAIT_KEY } from './trait';
import type { PortAnchor } from './types';

/** One mark on a `DataNode`. Colors default to the node's stroke and text. */
export type DataMark =
  | { d: string; fill?: string; stroke?: string; strokeWidth?: number; dash?: number[]; opacity?: number }
  | { text: string; at: PortAnchor; self?: PortAnchor; offset?: Vec2; color?: string; style?: RowTextStyle };

/** The trait on a drawn mark's `data`: path data in a unit square. */
export interface DiagramMark { d: string }

/** The mark a scene node carries, or null for a node that is not a drawn
 *  mark: how `markShape` tells which nodes it paints. */
export function diagramMarkOf(node: { data: unknown }): DiagramMark | null {
  const data = node.data;
  if (data === null || typeof data !== 'object') return null;
  const trait = (data as Record<string, unknown>)[DIAGRAM_TRAIT_KEY];
  if (trait === null || typeof trait !== 'object' || !('mark' in trait)) return null;
  const mark = (trait as { mark: unknown }).mark;
  return mark !== null && typeof mark === 'object' && typeof (mark as DiagramMark).d === 'string'
    ? (mark as DiagramMark)
    : null;
}

const PARSED = new Map<string, Path>();
const PARSED_MAX = 256;

function unitPath(d: string, onWarn?: (message: string) => void): Path {
  let path = PARSED.get(d);
  if (path === undefined) {
    const parsed = parseUnitD(d, onWarn);
    path = parsed.path;
    if (parsed.ok) {
      if (PARSED.size >= PARSED_MAX) PARSED.clear();
      PARSED.set(d, path);
    }
  }
  return path;
}

/** Parse a drawn mark's path data now, so a typo surfaces where the diagram
 *  is built rather than at first paint. */
function checkMarkPath(nodeId: string, index: number, d: string): void {
  unitPath(d, (message) => {
    throw new Error(`diagramScene: node "${nodeId}", mark ${index}: path data ${JSON.stringify(d)} does not parse: ${message}`);
  });
}

/** Options for {@link markShape} and {@link registerMarkShape}. */
export interface MarkShapeOptions<TPose> extends FrameOptions<TPose> {
  /** Names the painter. The registry holds one painter per id, so a painter with
   *  its own `poseDescriptor` or `frame` registered beside another (`DiagramView`'s) needs an id
   *  of its own. Default `'diagram:mark'`. */
  id?: string;
  /** Reads the box a mark is stretched over, where no `frame` is given.
   *  Default `RECT_POSE_DESCRIPTOR`. */
  poseDescriptor?: FrameOptions<TPose>['poseDescriptor'];
}

/** The painter for a drawn mark. */
export function markShape<TPose>(opts: MarkShapeOptions<TPose> = {}): NodeShapeEntry<unknown, TPose> {
  const frame = frameFor(opts, RECT_POSE_DESCRIPTOR as never);
  return {
    id: opts.id ?? 'diagram:mark',
    matches: (node) => diagramMarkOf(node) !== null,
    paint: (node, pose, ctx) => {
      const mark = diagramMarkOf(node);
      if (mark === null) return [];
      const box = frame.box(pose);
      const d = node.data as { fill?: Fill | Inherit | null; stroke?: Stroke | Inherit | null };
      const declaredFill = resolveFill(d.fill, ctx?.inherited?.fill);
      const declaredStroke = resolveStroke(d.stroke, ctx?.inherited?.stroke);
      const fill = declaredFill && commandFill(declaredFill, box);
      const stroke = declaredStroke && commandStroke(declaredStroke, box);
      return [{
        kind: 'path',
        path: transformPath(unitPath(mark.d), [box.width, 0, 0, box.height, box.x, box.y]),
        ...(fill ? { fill } : {}),
        ...(stroke ? { stroke } : {}),
      }];
    },
  };
}

/** Register {@link markShape}; returns the disposer. Calls with the same
 *  options register one painter, so each may come and go on its own. */
export function registerMarkShape<TPose>(opts: MarkShapeOptions<TPose> = {}): () => void {
  const entry = markEntries([opts.id, opts.poseDescriptor, opts.frame], () => markShape(opts as MarkShapeOptions<unknown>));
  const unregister = registerNodeShape(entry.value, { priority: 'high' });
  return () => {
    unregister();
    entry.release();
  };
}

/**
 * A `derivePose` that stretches a drawn mark over its node's box, which the
 * scene hands it in the mark's own frame, so it follows any resize: a
 * `setPose`, a layout write, or a gesture. `null`, so the authored pose stands,
 * for a node carrying no mark or whose node is gone.
 */
export function markDerivePose<TPose>(opts: FrameOptions<TPose> = {}): DiagramDerivePose<TPose> {
  const frame = frameFor(opts);
  return (node, deps) => {
    const dep = deps[0];
    return diagramMarkOf(node) === null || dep === undefined ? null : frame.fromBox(frame.box(dep.pose), node.pose);
  };
}

/** Registry key for {@link MARK_DERIVE_POSE}. */
export const DIAGRAM_MARK = 'diagram:mark';

/** The default drawn-mark derivation, a stable reference so `toJSON` can find its key. */
export const MARK_DERIVE_POSE = markDerivePose<unknown>();

const markEntries = entryMemo<NodeShapeEntry<unknown, unknown>>();

/** The specs for one node's marks. `box` is where the node stands. */
export function markSpecs(
  nodeId: string,
  marks: readonly DataMark[],
  box: Bounds,
  ctx: { style: NodeStyle; textStyle: (s: RowTextStyle | undefined) => DiagramTextStyle; measure: MeasureRowText },
): DiagramSpec[] {
  return marks.map((mark, i): DiagramSpec => {
    const id = `${nodeId}/mark:${i}` as never;
    if ('d' in mark) {
      checkMarkPath(nodeId, i, mark.d);
      const paint = (color: string) => ({ color, ...(mark.opacity !== undefined ? { opacity: mark.opacity } : {}) });
      const stroke = mark.stroke ?? (mark.fill === undefined ? ctx.style.stroke : undefined);
      return {
        id,
        kind: 'mark',
        layer: 'main',
        parent: nodeId as never,
        pickable: false,
        pose: { x: box.x, y: box.y, width: box.width, height: box.height },
        dependsOn: [nodeId as never],
        derivePose: MARK_DERIVE_POSE as never,
        data: {
          diagram: { mark: { d: mark.d }, ownStyle: [...(mark.fill !== undefined ? ['fill' as const] : []), ...(mark.stroke !== undefined ? ['stroke' as const] : [])] },
          ...(mark.fill !== undefined ? { fill: { paint: paint(mark.fill) } } : {}),
          ...(stroke !== undefined
            ? { stroke: { paint: paint(stroke), width: mark.strokeWidth ?? 1.5, ...(mark.dash ? { dash: mark.dash } : {}) } }
            : {}),
        },
      };
    }
    const size = measureRowText(mark.text, mark.style ?? {}, ctx.measure);
    const self = mark.self ?? mark.at;
    return {
      id,
      kind: 'mark',
      layer: 'main',
      parent: nodeId as never,
      pickable: false,
      pose: {
        x: box.x + mark.at.u * box.width + (mark.offset?.x ?? 0) - self.u * size.width,
        y: box.y + mark.at.v * box.height + (mark.offset?.y ?? 0) - self.v * size.height,
        width: size.width,
        height: size.height,
      },
      data: {
        diagram: { anchor: { at: mark.at, self, ...(mark.offset ? { offset: mark.offset } : {}) }, ownStyle: mark.color === undefined ? [] : ['text'] },
        text: mark.text,
        style: ctx.textStyle(mark.style),
        ...ownRowFont(mark.style),
        fill: { paint: { color: mark.color ?? ctx.style.text } },
      },
      dependsOn: [nodeId as never],
      derivePose: ANCHOR_DERIVE_POSE as never,
    };
  });
}
