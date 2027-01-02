/** Whether what a draft is painted in shows: what a fit leaves out, since a paint that is there and transparent draws nothing. */
import {
  derivedPartsOf, findNodeShape, inheritedPaintIn, paintsGroupBox, resolvePartPaint, type InheritedPaint,
  type NodeShapes, type SceneNode,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Path } from '@weasel-js/geom';
import {
  isGradientPaint, isSolidPaint, strokeHasInk, tryParseColor, resolveFill, resolveStroke, type Fill, type MarkerRef,
  type Paint, type Stroke,
} from '@weasel-js/paint';
import { widthHasInk, markerOf, type MarkerPaint } from '@weasel-js/stroke';
import type { SvgKitLeafData } from '../export/fromKit';

/** The node an ink test reads, and what it is read from. */
export interface InkScene {
  readonly shapes: NodeShapes;
  get(id: NodeId): SceneNode<unknown, string, unknown> | undefined;
  /** The path a node that derives one shows, `null` for one showing its own. */
  derivedPathOf(id: NodeId): Path | null | undefined;
}

const colorShows = (color: string): boolean => tryParseColor(color)?.[3] !== 0;

function paintShows(paint: Paint | null | undefined): boolean {
  if (paint == null || (paint.opacity ?? 1) <= 0) return false;
  if (isSolidPaint(paint)) return colorShows(paint.color);
  return !isGradientPaint(paint) || paint.stops.some((s) => colorShows(s.color));
}

const fillShows = (fill: Fill | null | undefined): boolean => paintShows(resolveFill(fill)?.paint);

function headShows(ref: MarkerRef | undefined, line: Paint | undefined): boolean {
  if (ref === undefined) return false;
  const entry = markerOf(ref);
  const shows = (paint: MarkerPaint = 'line'): boolean => (paint === 'line' ? paintShows(line) : paint !== 'none' && paintShows(paint));
  return !!entry && (shows(entry.fill) || (!!entry.outline && widthHasInk(entry.outline.width) && shows(entry.outline.paint)));
}

/** Whether `stroke` draws a line that shows, or a marker head that does, which one with no paint of its own still can. */
export function strokeShows(stroke: Stroke | null | undefined): boolean {
  const drawn = resolveStroke(stroke);
  if (!drawn) return false;
  if (strokeHasInk(drawn) && paintShows(drawn.paint)) return true;
  const width = drawn.width ?? 1;
  return widthHasInk(typeof width === 'object' ? width.px : width)
    && [drawn.markerStart, drawn.markerMid, drawn.markerEnd].some((ref) => headShows(ref, drawn.paint));
}

function textShows(d: SvgKitLeafData, inherited: InheritedPaint | undefined): boolean {
  // An edge takes its background's color and not its opacity.
  if (d.background && (fillShows(d.background) || (d.shadow?.alpha ?? 0) > 0 || (d.edge?.width ?? 0) > 0)) return true;
  // Text with no fill stated paints in the default ink.
  const fill = d.fill === undefined || fillShows(resolveFill(d.fill, inherited?.fill));
  const stroke = strokeShows(resolveStroke(d.stroke, inherited?.stroke));
  if (!d.runs?.length) return fill || stroke;
  return d.runs.some((r) => (r.fill === undefined ? fill : fillShows(r.fill)) || (r.stroke === undefined ? stroke : strokeShows(r.stroke)));
}

const isEmptyPath = (path: Path): boolean => path.kind !== 'rect' && path.commands.length === 0;

/** Whether `node` itself draws anything that shows, what it holds not asked. One the kit's painters do not draw is taken to. */
export function drawsInk(node: SceneNode<unknown, string, unknown>, scene: InkScene): boolean {
  const d = (node.data ?? {}) as SvgKitLeafData;
  if (node.kind === 'group') return paintsGroupBox(d, node.pose) && (fillShows(d.background) || strokeShows(d.border));
  const inherited = inheritedPaintIn(scene, node);
  const shows = ({ fill, stroke }: { fill: Fill | null; stroke: Stroke | null }): boolean => fillShows(fill) || strokeShows(stroke);
  if (node.derivePath) {
    const path = scene.derivedPathOf(node.id);
    return path != null && (derivedPartsOf(path) ?? [{ path, fill: d.fill, stroke: d.stroke }])
      .some((part) => !isEmptyPath(part.path) && shows(resolvePartPaint(part, d, inherited)));
  }
  if (findNodeShape(node, scene.shapes)?.id.startsWith('kit:') !== true) return true;
  if (d.path) return !isEmptyPath(d.path) && shows({ fill: resolveFill(d.fill, inherited?.fill), stroke: resolveStroke(d.stroke, inherited?.stroke) });
  if (typeof d.text === 'string') return textShows(d, inherited);
  return !d.image || (d.image.opacity ?? 1) > 0;
}
