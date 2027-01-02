/**
 * The painter for a node whose trait names an `outline`. A participant that
 * already had a look of its own (a text block, an image, a path) keeps it by
 * naming no outline at all.
 *
 * Rows are **not** painted here. A built body's rows are ordinary scene nodes
 * under the container, so the kit's own text painter draws them.
 */
import {
  RECT_POSE_DESCRIPTOR, refreshNodeShapes, registerNodeShape, type NodePaintCtx, type NodeShapeEntry,
} from '@weasel-js/core';
import { commandFill, commandStroke, strokeReachAt, type DrawCommand } from '@weasel-js/renderer';
import { resolveFill, resolveStroke, type Stroke, type Fill, type Inherit } from '@weasel-js/paint';
import { headerBandBox } from './bodyStack';
import { bodyRules } from './bodyRules';
import { entryMemo } from './entryMemo';
import { frameFor, type FrameOptions } from './layoutFrame';
import { onOutlinesChange } from './outlines/table';
import { outlineDetail, outlinePath, outlineSolid, type Outline, type OutlineContext } from './outline';
import { outlineContextOf } from './outlineContext';
import { diagramContainerOf, headerBox, laneOutlineOf } from './containers/trait';
import { containerLadder } from './containerLadder';
import { diagramNodeOf, type DiagramNodeReader } from './trait';
import { sequencePartOf } from './sequence/trait';
import { boundsOfPath, type Rect, polylineFromPoints, type Path } from '@weasel-js/geom';

/** Options for {@link diagramShape} and {@link registerDiagramShape}. */
export interface DiagramShapeOptions<TPose> extends FrameOptions<TPose> {
  /** Names the painter. The registry holds one painter per id, so painters built
   *  with different options register under different ids. Default `'diagram:outline'`. */
  id?: string;
  /** How the trait is read. Default: the node's own `data.diagram`. */
  read?: DiagramNodeReader;
  /** Reads the box the outline is built in, where no `frame` is given.
   *  Default `RECT_POSE_DESCRIPTOR`. */
  poseDescriptor?: FrameOptions<TPose>['poseDescriptor'];
}

/** The outline a node is drawn as, and what the outline is told of the node. */
interface Drawn {
  outline: Outline;
  context: OutlineContext;
}

/** The entry, for a consumer composing their own painter list. */
export function diagramShape<TPose>(
  opts: DiagramShapeOptions<TPose> = {},
): NodeShapeEntry<unknown, TPose> {
  const frame = frameFor(opts, RECT_POSE_DESCRIPTOR as never);
  const drawnOf = (node: { id: string; kind: 'mark' | 'group'; data: unknown }): Drawn | undefined => {
    const trait = diagramNodeOf(node, opts.read);
    if (trait?.outline !== undefined) return { outline: trait.outline, context: outlineContextOf(trait) };
    const lane = laneOutlineOf(node);
    return lane !== undefined ? { outline: lane, context: {} } : sequenceOutlineOf(node);
  };

  /** The outline with everything painted in it but, with `headerOnly`, the rules between the rows it leaves out. */
  const paint = (
    node: Parameters<NodeShapeEntry<unknown, TPose>['paint']>[0], pose: TPose, ctx: NodePaintCtx | undefined, headerOnly: boolean,
  ): DrawCommand[] => {
    const drawn = drawnOf(node);
    if (drawn === undefined) return [];
    const { outline, context } = drawn;
    const d = node.data as { fill?: Fill | Inherit | null; stroke?: Stroke | Inherit | null };
    const box = frame.box(pose);
    const declaredFill = resolveFill(d.fill, ctx?.inherited?.fill);
    const declaredStroke = resolveStroke(d.stroke, ctx?.inherited?.stroke);
    const fill = declaredFill && commandFill(declaredFill, box);
    const stroke = declaredStroke && commandStroke(declaredStroke, box);
    const declaredHeader = diagramContainerOf(node)?.header;
    const header = headerBox(box, declaredHeader);
    const divider = header === null || !stroke ? [] : [{ kind: 'path' as const, path: dividerPath(box, header, declaredHeader!.side), stroke }];
    const detailPath = stroke ? outlineDetail(outline, box, context) : null;
    const detail = stroke && detailPath ? [{ kind: 'path' as const, path: detailPath, stroke }] : [];
    const solidPath = declaredStroke ? outlineSolid(outline, box, context) : null;
    const solidFill = declaredStroke && solidPath ? commandFill({ paint: declaredStroke.paint }, box) : null;
    const solid = solidPath && solidFill ? [{ kind: 'path' as const, path: solidPath, fill: solidFill }] : [];
    const trait = diagramNodeOf(node, opts.read);
    const rules = stroke && trait !== null && !headerOnly ? bodyRules(trait, box).map((path) => ({ kind: 'path' as const, path, stroke })) : [];
    const path = outlinePath(outline, box, context);
    const bandPaint = (d as { headerFill?: Fill }).headerFill ?? (declaredStroke ? { paint: declaredStroke.paint } : null);
    const bandFill = trait?.header === undefined || bandPaint === null ? null : commandFill(bandPaint, box);
    const band = trait?.header === undefined || !bandFill ? [] : [{
      kind: 'group' as const,
      clip: path,
      children: [{ kind: 'path' as const, path: { kind: 'rect' as const, ...headerBandBox(outline, box, trait.header) }, fill: bandFill }],
    }];
    // A band goes between the fill and the stroke, so the outline is drawn over its edge.
    const body = band.length === 0
      ? [{ kind: 'path' as const, path, ...(fill ? { fill } : {}), ...(stroke ? { stroke } : {}) }]
      : [...(fill ? [{ kind: 'path' as const, path, fill }] : []), ...band, ...(stroke ? [{ kind: 'path' as const, path, stroke }] : [])];
    return [...body, ...solid, ...detail, ...rules, ...divider];
  };

  return {
    id: opts.id ?? 'diagram:outline',
    matches: (node) => drawnOf(node) !== undefined,
    paint: (node, pose, ctx) => paint(node, pose, ctx, false),
    ladder: containerLadder<TPose>({
      header: (node, pose, ctx) => paint(node, pose, ctx, true),
      headerBounds: (node, pose, ctx) => {
        const drawn = drawnOf(node);
        const box = frame.box(pose);
        if (drawn === undefined) return { x: box.x, y: box.y, width: 0, height: 0 };
        // The outline, its band and detail inside it, and a divider across the box, each stroked.
        const stroke = resolveStroke((node.data as { stroke?: Stroke | Inherit | null }).stroke, ctx?.inherited?.stroke);
        const reach = stroke ? strokeReachAt(stroke, ctx?.scale ?? 1, ctx?.leastScale) : 0;
        const path = boundsOfPath(outlinePath(drawn.outline, box, drawn.context));
        const x = Math.min(box.x, path.x), y = Math.min(box.y, path.y);
        const right = Math.max(box.x + box.width, path.x + path.width), bottom = Math.max(box.y + box.height, path.y + path.height);
        return { x: x - reach, y: y - reach, width: right - x + 2 * reach, height: bottom - y + 2 * reach };
      },
      box: (pose) => frame.box(pose), trait: (node) => diagramNodeOf(node, opts.read),
    }),
    // The drawn boundary, so picking and clipping follow the diamond rather
    // than its bounding box.
    silhouette: (node, pose) => {
      const drawn = drawnOf(node);
      return drawn === undefined ? null : outlinePath(drawn.outline, frame.box(pose), drawn.context);
    },
  };
}

/** A sequence part's outline: its head, note, or box, which the sequence draws and no connector meets. */
function sequenceOutlineOf(node: { data: unknown }): Drawn | undefined {
  const part = sequencePartOf(node)?.part;
  const outline = part === undefined ? undefined : (node.data as { diagram?: { outline?: Outline } }).diagram?.outline;
  return outline === undefined ? undefined : { outline, context: { labeled: part === 'head' || part === 'note' } };
}

/** The line between a container's header and its body, across the side the header is declared on: a side header
 *  clamped to the whole width still divides along its right edge. */
function dividerPath(box: Rect, header: Rect, side: 'top' | 'left'): Path {
  return side === 'left'
    ? polylineFromPoints([{ x: header.x + header.width, y: box.y }, { x: header.x + header.width, y: box.y + box.height }])
    : polylineFromPoints([{ x: box.x, y: header.y + header.height }, { x: box.x + box.width, y: header.y + header.height }]);
}

const diagramEntries = entryMemo<NodeShapeEntry<unknown, unknown>>();

/**
 * Register {@link diagramShape}. Returns the disposer, and takes `'high'`
 * priority so a body outline wins over a `data.shape` or `data.path` the same
 * node may also carry. Calls with the same options register one painter, so
 * each may come and go on its own; a painter with its own `read`, `poseDescriptor` or `frame`
 * registered beside another (`DiagramView`'s) needs an `id` of its own.
 */
export function registerDiagramShape<TPose>(opts: DiagramShapeOptions<TPose> = {}): () => void {
  const entry = diagramEntries([opts.id, opts.read, opts.poseDescriptor, opts.frame], () => diagramShape(opts as DiagramShapeOptions<unknown>));
  const unregister = registerNodeShape(entry.value, { priority: 'high' });
  // A node already drawn by an outline's name was painted and picked by what the name resolved to then.
  const unwatch = onOutlinesChange(refreshNodeShapes);
  return () => {
    unwatch();
    unregister();
    entry.release();
  };
}
