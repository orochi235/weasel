/**
 * One scene leaf back to an `SvgNode`, the inverse of a leaf of
 * `svgNodesToKitDrafts`: written as the built-in painter that draws it would
 * draw it — the pose baked into the geometry, box-relative paints resolved
 * into that box — so `serializeSvg` over the result shows what the canvas shows.
 */
import {
  asPolygonPath, paintToLocalUnits, pathInPoseBox, pathThroughPoseFrame, poseFrameOf, poseLinearOf, resolveFill, resolveStroke, shapePathOf, type ImageNodeData, type MinSize, type Path, type ShapeGenerator, type Stroke, type Fill, type Inherit, type Paint,
} from '@weasel-js/core';
import { solidFill } from '@weasel-js/paint';
import { type StyledRun, type TextStyle, type TextVerticalAlign, type TextFit } from '@weasel-js/text';
import { textBoxOf, textFrameOf, type TextEdge, type TextShadow } from '@weasel-js/text-tools';
import { mapFillPaint } from '../paint/fillPaint';
import { svgPaintFromKit, svgStrokeFromKit, type SvgKitPose } from './kitPaint';
import { strokeTrimOnPath } from '../stroke/trimmedStroke';
import type {
  Matrix, SvgGroupNode, SvgImageNode, SvgNode, SvgPaint, SvgPathNode, SvgTextNode,
} from '../types';
import { documentPaintThrough, inDocumentSpace, paintThroughMatrix, strokeThroughMatrix } from '../geometry/paintThroughMatrix';
import { carryUserScale } from '../geometry/userScale';
import { needsFrame, withFrame } from '../geometry/framedPath';
import { invert, poseFrameInverseOf } from '@weasel-js/geom';

/** The leaf data the kit's path, text and image painters read — what
 *  `svgNodesToKitDrafts` writes. */
export interface SvgKitLeafData {
  path?: Path;
  /** A built-in shape kind (`rect`, `ellipse`, `polygon`, `star`), drawn in the pose's box. */
  shape?: string;
  /** A `polygon`'s side count. */
  sides?: number;
  /** A `star`'s point count. */
  points?: number;
  /** `'inherit'` takes the enclosing container's. */
  fill?: Fill | Inherit | null;
  stroke?: Stroke | Inherit | null;
  text?: string;
  style?: TextStyle;
  runs?: readonly StyledRun[];
  verticalAlign?: TextVerticalAlign;
  /** `'shrink'` sets a text node's text at the size that fits its box. */
  fit?: TextFit;
  /** A text node's paint over its whole box, under the glyphs; a group's, under its children. */
  background?: Fill | null;
  /** A group's stroke along its box. */
  border?: Stroke | null;
  /** A text node's inset from its box to its text, on every side. */
  padding?: number;
  /** `'clip'` cuts a text node's text at its box. */
  overflow?: 'visible' | 'clip';
  /** A text node's rule round its box, in a shade of its background. */
  edge?: TextEdge;
  /** The shadow a text node's background casts. */
  shadow?: TextShadow;
  /** The smallest size a resize leaves the node (core's `minSizeOf`). */
  minSize?: MinSize;
  image?: ImageNodeData['image'];
  /** The parameters a polygon or star is drawn with, which its `path` is made again from (core's `shapeGeneratorOf`). */
  generator?: ShapeGenerator;
  /** The node's name, as a layers list shows it. */
  label?: string;
}


/** Write a `kit:image` leaf as an `SvgImageNode` — the inverse of the image
 *  arm of `svgNodesToKitDrafts`. The pose is the image's box. */
export function svgImageFromKit(image: ImageNodeData['image'], pose: SvgKitPose): SvgImageNode {
  const node: SvgImageNode = {
    kind: 'image', href: image.src,
    x: pose.x, y: pose.y, width: pose.width, height: pose.height,
  };
  if (image.source) node.source = { ...image.source };
  if (image.flipX) node.flipX = true;
  if (image.flipY) node.flipY = true;
  if (image.opacity != null) node.opacity = image.opacity;
  if (pose.rotation) node.rotation = pose.rotation;
  if (pose.transform) node.transform = pose.transform;
  return node;
}

/** A kit `Stroke` kept as one, with its paint resolved into `box` — text
 *  carries the kit's own stroke shape rather than an `SvgStroke`. */
function strokeInPoseFrame(stroke: Stroke, toFrame: (p: Paint) => Paint): Stroke {
  return stroke.paint ? { ...stroke, paint: toFrame(stroke.paint) } : stroke;
}

function runInPoseFrame(run: StyledRun, toFrame: (p: Paint) => Paint): StyledRun {
  if (!run.fill && !run.stroke) return run;
  return {
    ...run,
    ...(run.fill ? { fill: mapFillPaint(run.fill, toFrame) } : {}),
    ...(run.stroke ? { stroke: strokeInPoseFrame(run.stroke, toFrame) } : {}),
  };
}

/**
 * Write one leaf as the `SvgNode` its built-in painter draws — text, path,
 * shape or image, in the order the painters claim a node. `null` for data none
 * of them draws. A text node with a `background`, one that clips, or one with a `padding` is a group marked
 * `textFrame`: the box, unpainted where it has no background, then the text, so the box the text is inset from
 * comes back with it. One that clips is clipped to its box as it is drawn, turned with it.
 *
 * An `'inherit'` fill or stroke is none here, with no container to read;
 * {@link svgNodesFromKit} resolves it first.
 *
 * A fill or stroke that paints nothing is written `none`. A path with a stroke
 * or a radial gradient under a pose `transform` that skews or scales unevenly
 * keeps the pose's frame as its `frame`, so both stretch with it as the canvas draws them.
 */
export function svgLeafFromKit(
  data: SvgKitLeafData,
  pose: SvgKitPose,
): SvgPathNode | SvgTextNode | SvgImageNode | SvgGroupNode | null {
  if (data.text != null) {
    const text = svgTextFromKit({ ...data, text: data.text }, pose);
    const boxPath: Path = { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height };
    const clip = data.overflow === 'clip' ? { clip: pathThroughPoseFrame(boxPath, pose) } : {};
    const painted = resolveFill(data.background);
    if (!painted && !clip.clip && !((data.padding ?? 0) > 0)) return text;
    const box = svgLeafFromKit({ path: boxPath, fill: painted ? data.background : null }, pose) as SvgPathNode;
    const frame = textFrameOf(data, pose);
    const shadow = frame.shadow;
    const under: SvgNode[] = shadow ? [{
      kind: 'group',
      children: shadow.paths.map((path, i): SvgNode => ({
        kind: 'group',
        opacity: shadow.alphas[i],
        children: [framePartFromKit(path, { fill: solidFill(shadow.color) }, pose)],
      })),
    }] : [];
    const over: SvgNode[] = frame.edge
      ? [framePartFromKit(frame.edge.path, { fill: null, stroke: { paint: { kind: 'solid', color: frame.edge.color }, width: frame.edge.width } }, pose)]
      : [];
    const framed: SvgGroupNode = { kind: 'group', children: [box, ...over, text], ...clip };
    return under.length > 0 ? { kind: 'group', children: [...under, framed], textFrame: true } : { ...framed, textFrame: true };
  }
  const outline = data.path ? pathInPoseBox(data.path, pose) : shapePathOf(data, pose);
  if (!outline) return data.image ? svgImageFromKit(data.image, pose) : null;
  return leafOnOutline(outline, data, pose);
}

/** A text frame's shadow layer or edge: a path already where it sits round
 *  the node's box, so it is turned about that box's center, not its own. */
function framePartFromKit(path: Path, data: Pick<SvgKitLeafData, 'fill' | 'stroke'>, pose: SvgKitPose): SvgPathNode {
  if (!pose.rotation || poseLinearOf(pose)) return leafOnOutline(path, data, pose);
  return leafOnOutline(pathThroughPoseFrame(path, pose), data, { ...pose, rotation: 0 });
}

function leafOnOutline(outline: Path, data: Pick<SvgKitLeafData, 'fill' | 'stroke'>, pose: SvgKitPose): SvgPathNode {
  const stroke = svgStrokeFromKit(resolveStroke(data.stroke), pose);
  const node: SvgPathNode = {
    kind: 'path',
    path: outline,
    fill: svgPaintFromKit(resolveFill(data.fill)?.paint ?? null, pose),
  };
  if (stroke) node.stroke = stroke;
  // A rotation written on the element would turn a document-space paint with it, so that pose is baked too.
  const held = heldStill(node.fill) || (stroke !== undefined && heldStill(stroke.paint));
  const frame = (poseLinearOf(pose) || (pose.rotation && held)) && poseFrameOf(pose);
  const moved = (p: SvgPaint): SvgPaint => (heldStill(p) ? { kind: 'none' } : p);
  if (frame && needsFrame({ fill: moved(node.fill), stroke: stroke && { ...stroke, paint: moved(stroke.paint) } }, frame)) {
    // SVG strokes and paints the path before the frame, so both stretch with it as the canvas draws them. A paint
    // placed in the document's space is held there, its coordinates kept, so the frame stretches it no more than
    // the canvas does.
    const back = invert(frame)!;
    const inFrame = (p: SvgPaint): SvgPaint => (!heldStill(p) ? p
      : p.kind === 'gradient' && HOLDABLE.has(p.paint.kind ?? '') ? { ...p, held: back } : paintThroughMatrix(p, back));
    return withFrame({
      ...node, path: stroke?.trim ? asPolygonPath(node.path) : node.path, fill: inFrame(node.fill),
      ...(stroke ? { stroke: { ...stroke, paint: inFrame(stroke.paint) } } : {}),
    }, frame);
  }
  if (frame) {
    const local = node.path;
    // A rect goes through as a polygon, so a mirror cannot restart where a trim measures from.
    node.path = pathThroughPoseFrame(stroke?.trim ? asPolygonPath(local) : local, pose);
    node.fill = localPaintThrough(node.fill, frame);
    if (stroke) {
      const framed = strokeThroughMatrix(stroke, frame);
      const kept = heldStill(stroke.paint) ? carryUserScale(framed, { ...framed, paint: stroke.paint }) : framed;
      // The trim is measured on `local`, before the frame, so it goes in as written, not as the frame scaled it.
      node.stroke = strokeTrimOnPath(stroke.trim === undefined ? kept : { ...kept, trim: stroke.trim }, local, node.path);
    }
  } else if (pose.rotation) node.rotation = pose.rotation;
  return node;
}

/** The paint kinds a def can hold in the document's space under a frame, by its `gradientTransform`. */
const HOLDABLE = new Set(['linear-gradient', 'radial-gradient', 'conic-gradient']);

const heldStill = (paint: SvgPaint): boolean => paint.kind === 'gradient' && inDocumentSpace(paint.paint);

/** `paint` through the pose frame `m` its geometry was baked with, unless it is placed in the document's space. */
const localPaintThrough = (paint: SvgPaint, m: Matrix): SvgPaint => (heldStill(paint) ? paint : paintThroughMatrix(paint, m));

/** Whether a group with `data` paints a box, as {@link groupBoxLeaf} draws one. */
export const paintsGroupBox = (data: SvgKitLeafData | null | undefined): boolean =>
  Boolean(resolveFill(data?.background) || resolveStroke(data?.border));

/** The box a group paints from its `background` and `border`, as a path, or `null` when it paints none. */
export function groupBoxLeaf(data: SvgKitLeafData | null, pose: SvgKitPose): SvgPathNode | null {
  const fill = resolveFill(data?.background);
  const stroke = resolveStroke(data?.border);
  if (!fill && !stroke) return null;
  const path: Path = { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height };
  return svgLeafFromKit({ path, fill, stroke }, pose) as SvgPathNode;
}

/** A text leaf's text, in the box the canvas lays it out in (`textBoxOf`): its box inset by `padding` on each
 *  axis, never past its center, about the same center, which a rotation turns about. */
function svgTextFromKit(data: SvgKitLeafData & { text: string }, pose: SvgKitPose): SvgTextNode {
  const box = textBoxOf(data, pose);
  const node: SvgTextNode = { kind: 'text', x: box.x, y: box.y, width: box.width, height: box.height, text: data.text };
  if (data.style) node.style = data.style;
  if (data.verticalAlign) node.verticalAlign = data.verticalAlign;
  if (data.fit === 'shrink') node.fit = 'shrink';
  // The element is written under the pose's frame, which a document-space paint is taken back through.
  const back = poseFrameInverseOf(pose);
  const toFrame = (p: Paint): Paint => {
    const local = paintToLocalUnits(p, pose) as Paint;
    return back ? documentPaintThrough(local, back) : local;
  };
  if (data.runs) node.runs = data.runs.map((r) => runInPoseFrame(r, toFrame));
  const fill = resolveFill(data.fill);
  node.fill = fill && mapFillPaint(fill, toFrame);
  const stroke = resolveStroke(data.stroke);
  if (stroke) node.stroke = strokeInPoseFrame(stroke, toFrame);
  if (pose.rotation) node.rotation = pose.rotation;
  if (pose.transform) node.transform = pose.transform;
  return node;
}

