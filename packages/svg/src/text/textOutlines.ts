/** A text node as the glyph outlines it draws: one path per paint, placed as the canvas places them. */
import { isSolidPaint, type Paint } from '@weasel-js/paint';
import { poseFrameOf } from '@weasel-js/geom';
import { textToPathsByPaint } from '@weasel-js/text';
import { svgPaintFromKit, svgStrokeFromKit } from '../export/kitPaint';
import { heldIn, heldStrokeIn, holdsStill, paintThroughMatrix, strokeThroughMatrix } from '../geometry/paintThroughMatrix';
import { needsFrame } from '../geometry/framedPath';
import { INITIAL_TEXT_FILL } from '../paint/readPaint';
import type { SvgGroupNode, SvgPaint, SvgPathNode, SvgTextNode } from '../types';

/**
 * `node`'s glyphs and decoration rules as a `<g>` of filled paths, one per
 * distinct fill and stroke, in world space with the node's rotation and
 * `transform` baked in, as `textToPathsByPaint` lays them out. A box-relative
 * paint is resolved into the node's box and carried through its frame; a stroke
 * or a radial gradient under a skew or uneven scale keeps that frame as the path's `frame`.
 *
 * Where every path takes the node's own fill and that is solid, the group holds
 * it and the paths inherit it, so a fill given to the group's `id` paints them.
 * A framed path holds its own, as a fill does not pass a frame.
 *
 * The group keeps the node's `id`, which animations and `decorate` name it
 * by, and its `opacity`, `hidden` and `meta`. Every face the
 * text is set in must have its outlines loaded (`loadTextOutlines`); throws
 * `TextOutlinesError` when one cannot supply them.
 */
export function svgTextOutlines(node: SvgTextNode): SvgGroupNode {
  const box = { x: node.x, y: node.y, width: node.width, height: node.height };
  const pose = { ...box, rotation: node.rotation, transform: node.transform };
  const frame = poseFrameOf(pose);
  // Absent is black here and no fill to the text package; `null` is no fill to both.
  const source = node.fill === undefined ? { ...node, fill: INITIAL_TEXT_FILL } : node;
  const held = (p: SvgPaint): SvgPaint => (node.held && p.kind === 'gradient' && holdsStill(p.paint) ? { ...p, held: node.held } : p);
  const parts = textToPathsByPaint(source, pose);
  const children: SvgPathNode[] = parts.map((part) => {
    const fill = held(svgPaintFromKit(part.fill?.paint ?? null, box));
    const raw = svgStrokeFromKit(part.stroke, box);
    const stroke = raw && { ...raw, paint: held(raw.paint) };
    // A skewed or unevenly scaled text strokes and paints its glyphs in its frame, as live text is written.
    const framed = frame !== null && needsFrame({ path: part.path, fill, stroke }, frame);
    return {
      kind: 'path', path: part.path, fill: heldIn(frame ? paintThroughMatrix(fill, frame) : fill, framed),
      ...(stroke ? { stroke: heldStrokeIn(frame ? strokeThroughMatrix(stroke, frame) : stroke, framed) } : {}),
      ...(framed ? { frame } : {}),
    };
  });
  const shared = sharedFill(source, parts, children);
  const out: SvgGroupNode = {
    kind: 'group', children: shared ? children.map((c) => ({ ...c, inherits: { fill: true } })) : children,
    ...(shared ? { fill: shared } : {}),
    ...(shared && node.inherits?.fill ? { inherits: { fill: true } } : {}),
  };
  if (node.id !== undefined) out.id = node.id;
  if (node.opacity != null && node.opacity !== 1) out.opacity = node.opacity;
  if (node.hidden) out.hidden = true;
  if (node.meta) out.meta = node.meta;
  return out;
}

const sameSolid = (a: Paint | undefined, b: Paint | undefined): boolean =>
  isSolidPaint(a) && isSolidPaint(b) && a.color === b.color && (a.opacity ?? 1) === (b.opacity ?? 1);

/** The solid fill `node` gives all of `children`, the paths of its `parts`; `null` where one has another or is framed. */
function sharedFill(
  node: SvgTextNode, parts: ReturnType<typeof textToPathsByPaint>, children: readonly SvgPathNode[],
): SvgPaint | null {
  const own = node.fill?.paint;
  if (children.length === 0 || node.runs?.some((r) => r.fill !== undefined) || children.some((c) => c.frame)) return null;
  return parts.every((p) => sameSolid(p.fill?.paint, own)) ? children[0]!.fill : null;
}
