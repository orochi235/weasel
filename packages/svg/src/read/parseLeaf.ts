/**
 * One leaf element read: text, an image, or a shape lowered to a path. A shape's transforms are
 * collapsed into its geometry, except for a turn of its own, kept as its `rotation`, and a skew or
 * uneven scale its stroke, a rounded corner, or a radial gradient is drawn under, kept as its `frame`.
 */
import { boundsOfPath, transformPath, type Path } from '@weasel-js/core';
import { IDENTITY_MATRIX, type Matrix, type SvgNode, type SvgPaint, type SvgPathNode, type SvgStroke } from '../types';
import { multiply, decomposeRotation, rebaseTransform, rotatesOnly, rotationComponent, isIdentity } from '../geometry/transform';
import { fontSizeOf } from '../properties/fontSize';
import { transformOf } from '../cssAnimation/cssGeometry';
import { noteDropped } from '../cascade/dropped';
import { SMIL_TAGS } from '../smil/smilElement';
import { ownOf } from '../cascade/own';
import { statedDashScale, withDashScale } from '../properties/statedLength';
import { heldIn, heldStrokeIn, isNonUniform, paintThroughMatrix, strokeThroughMatrix } from '../geometry/paintThroughMatrix';
import type { GradientTable } from '../paint/readGradients';
import { invert } from '@weasel-js/geom';
import { namesWorldSizedMarker } from '../references/readMarkers';
import { deriveStyle, styleValue, type StyleContext } from '../cascade/cascade';
import { weaselAttr } from './svgTag';
import { SUPPORTED_LEAF_TAGS, lowerLeaf, matchesCutStamp, shapeGeometry, storable, writtenBoxOf } from './lowerLeaf';
import { readPaint, readStroke, isNonScalingStroke } from '../paint/readPaint';
import { hasPrivateMarkers, withOutlinedStroke } from '../stroke/strokeOutlineSvg';
import { parseImageElement } from './readImage';
import { parseTextElement } from '../textRead/readText';
import { inheritsFrom, leafBakeOf, type GroupPaintFrom } from '../paint/groupPaint';
import { animatedFromOf, isAnimated, isTransformAnimated, noteDashScale, noteShape, noteUnbaked, unbakedOf } from '../smil/smilShapes';
import { collectElementMeta } from '../meta/readMeta';
import { needsFrame, runKept, stretchesPaint } from '../geometry/framedPath';

const quiet = (): void => {};

export function parseLeaf(
  el: Element, tag: string, ctm: Matrix, style: StyleContext, from: GroupPaintFrom, gradients: GradientTable,
  onWarn: (m: string) => void, uriToPrefix: Map<string, string>,
): SvgNode | SvgNode[] | null {
  if (tag === 'text') {
    noteDropped(el, 'text', deriveStyle(style, el));
    const textNode = parseTextElement(el, ctm, style, gradients, onWarn);
    if (textNode && !Array.isArray(textNode) && textNode.kind === 'text') {
      const meta = collectElementMeta(el, uriToPrefix, onWarn);
      if (meta) textNode.meta = meta;
      // A text's own transform scales its stroke; its paints stay in its own box.
      Object.assign(textNode, inheritsFrom(el, from, deriveStyle(style, el), { own: transformOf(el), nonScaling: isNonScalingStroke(el, 'text') }));
    }
    return textNode;
  }
  if (tag === 'image') {
    const imageStyle = deriveStyle(style, el);
    noteDropped(el, 'image', imageStyle);
    const imageNode = parseImageElement(el, ctm, onWarn, imageStyle);
    if (imageNode) {
      const meta = collectElementMeta(el, uriToPrefix, onWarn);
      if (meta) imageNode.meta = meta;
    }
    return imageNode;
  }
  if (!SUPPORTED_LEAF_TAGS.has(tag)) {
    // An animation element is read into the clip, which reports what it cannot take.
    if (!SMIL_TAGS.includes(tag)) onWarn(`unsupported element: <${el.tagName}>`);
    return null;
  }
  return parseShape(el, tag, ctm, style, from, gradients, onWarn, uriToPrefix);
}

function parseShape(
  el: Element, tag: string, ctm: Matrix, style: StyleContext, from: GroupPaintFrom, gradients: GradientTable,
  onWarn: (m: string) => void, uriToPrefix: Map<string, string>,
): SvgPathNode | null {
  const localTransform = transformOf(el, onWarn);
  // First, lower the leaf into its UNROTATED form (using just the inherited
  // CTM). Then try to extract the LEAF's local transform as a pure rotation
  // about the leaf's AABB center. When that succeeds, store the angle on
  // node.rotation. When it fails AND the leaf transform is non-identity,
  // fall back to baking the full composed matrix into geometry (legacy
  // behavior) and warn if a rotation is present that we are about to lose.
  const leafStyle = deriveStyle(style, el);
  const lowered = lowerLeaf(el, tag, ctm, onWarn, fontSizeOf(leafStyle));
  if (!lowered) return null;
  noteDropped(el, 'shape', leafStyle);
  let rotation: number | undefined;
  let baked = ctm;
  // `fill-rule` defaults to `nonzero`; only stamp when explicitly `evenodd`
  // and the lowered geometry is a PolygonPath (RectPath has no fillRule slot).
  const evenodd = styleValue(leafStyle, 'fill-rule') === 'evenodd';
  const nonScaling = isNonScalingStroke(el, 'shape');
  const restoreTrim = weaselAttr(el, 'cut') === null || matchesCutStamp(el);
  const readOne = withOutlinedStroke(
    el, readStroke(leafStyle, gradients, onWarn, nonScaling, hasPrivateMarkers(el), true), restoreTrim,
  );
  const dashScale = dashScaleOf(el, tag, fontSizeOf(leafStyle), readOne, onWarn);
  const ownStroke = readOne && withDashScale(readOne, dashScale);
  const ownFill = readPaint(leafStyle, 'fill', gradients, onWarn, true);
  const through = (m: Matrix): Path | null => rectRunning(el, tag, m, ownStroke, fontSizeOf(leafStyle)) ?? lowerLeaf(el, tag, m, quiet, fontSizeOf(leafStyle));
  let path = rectRunning(el, tag, ctm, ownStroke, fontSizeOf(leafStyle)) ?? lowered;
  noteUnbaked(el, evenodd && path.kind === 'polygon' ? { ...path, fillRule: 'evenodd' } : path);
  const unbaked = unbakedOf(el, through, evenodd);
  // SVG strokes and paints the shape before the transforms, which stretch both with it: the frame keeps them.
  const whole = multiply(ctm, localTransform);
  // A marker is still the id of its def here, so what size that has is asked of the document.
  const framed = !unbaked && (needsFrame({ path, fill: ownFill, stroke: ownStroke }, whole)
    || (ownStroke !== undefined && isNonUniform(whole) && invert(whole) !== null && namesWorldSizedMarker(el, ownStroke)));
  if (!isIdentity(localTransform)) {
    // `path` is already through `ctm`, so the element's own transform has to
    // be too before it is compared against these bounds.
    const worldLocal = rebaseTransform(ctm, localTransform);
    const bounds = boundsOfPath(path);
    const cx = bounds.x + bounds.width / 2;
    const cy = bounds.y + bounds.height / 2;
    const turn = worldLocal && decomposeRotation(worldLocal, cx, cy, undefined, Math.hypot(bounds.width, bounds.height) / 2);
    const angle = turn != null && rotatesOnly(worldLocal!, turn, bounds) ? turn : null;
    if (!worldLocal) {
      onWarn('leaf transform sits under a singular parent transform; dropped');
    } else if (angle != null && !isTransformAnimated(el) && !framed) {
      rotation = angle;
    } else {
      // Bake the matrix in — match legacy behavior.
      const moved = storable(transformPath(runKept(path, ownStroke, worldLocal), worldLocal), tag, onWarn);
      if (!moved) return null;
      path = moved;
      baked = multiply(ctm, localTransform);
      const rotComp = rotationComponent(worldLocal);
      if (!framed && Math.abs(rotComp) > 1e-4 && !isTransformAnimated(el)) {
        onWarn(`leaf transform has a rotational component that can't be cleanly stored as rotation; baked into geometry (may not round-trip identically)`);
      }
    }
  }
  const box = () => writtenBoxOf(el, tag, fontSizeOf(leafStyle));
  const frame = framed ? baked : undefined;
  const warnOf = (paint: SvgPaint) => (frame && stretchesPaint(paint, frame) ? quiet : onWarn);
  const fill = heldIn(paintThroughMatrix(ownFill, baked, warnOf(ownFill), box), !!frame);
  const carried = ownStroke && strokeThroughMatrix(ownStroke, baked, warnOf(ownStroke.paint), box);
  const stroke = carried && heldStrokeIn(carried, !!frame);
  if (!frame && stroke && typeof stroke.width === 'number' && isNonUniform(baked)) {
    onWarn(`<${tag}> stroke sits under a skew or non-uniform scale; its width takes the uniform part only`);
  }
  const opacity = ownOf(el, 'shape', 'opacity');
  if (evenodd && path.kind === 'polygon') path = { ...path, fillRule: 'evenodd' };
  noteShape(el, tag, () => shapeGeometry(el, tag, quiet, fontSizeOf(leafStyle)), baked, evenodd, frame !== undefined);
  const node: SvgPathNode = { kind: 'path', path, fill, ...(stroke ? { stroke } : {}), ...(unbaked ? { unbaked } : {}), ...(frame ? { frame } : rotation != null ? { rotation } : {}) };
  if (opacity != null) node.opacity = opacity;
  Object.assign(node, inheritsFrom(el, from, leafStyle, { ...leafBakeOf(baked === ctm ? IDENTITY_MATRIX : localTransform, fill, stroke), nonScaling, ownDashes: ownStroke !== readOne }));
  // Lines are stroke-only by SVG convention; force fill=none if neither the
  // line nor an ancestor group specifies a fill.
  if (tag === 'line' && (leafStyle['fill'] ?? null) == null) {
    node.fill = { kind: 'none' };
  }
  const meta = collectElementMeta(el, uriToPrefix, onWarn);
  if (meta) node.meta = meta;
  return node;
}

/** `el`, a `<rect>` whose `stroke` shows how its path runs, through an `m` that mirrors it: running as it is drawn before
 *  `m`. Null where it reads as `lowerLeaf` lowers it. */
function rectRunning(el: Element, tag: string, m: Matrix, stroke: SvgStroke | undefined, fontSize: number): Path | null {
  const own = tag === 'rect' ? lowerLeaf(el, tag, IDENTITY_MATRIX, quiet, fontSize) : null;
  const run = own && runKept(own, stroke, m);
  return run === own ? null : run && transformPath(run, m);
}

/** What `el`'s `pathLength` scales its dashes by, recorded for what animates them; warned of where the shape's own
 *  animation changes the length it is measured against. */
function dashScaleOf(el: Element, tag: string, fontSize: number, stroke: SvgStroke | undefined, onWarn: (m: string) => void): number {
  const scale = statedDashScale(el, () => lowerLeaf(el, tag, IDENTITY_MATRIX, quiet, fontSize));
  noteDashScale(el, scale);
  if (scale !== 0 && el.hasAttribute('pathLength') && Object.keys(shapeGeometry(el, tag, quiet, fontSize)).some((name) => isAnimated(el, name))
    && (stroke?.dash?.length || animatedFromOf(el)?.['stroke-dasharray'])) {
    onWarn('pathLength is read at the length a shape has before its geometry animates; its dashes keep the size they have there');
  }
  return scale;
}
