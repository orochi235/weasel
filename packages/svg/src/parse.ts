/**
 * Parse an SVG document string into a `SvgNode[]` tree. Walks the SVG
 * DOM (via the platform's `DOMParser` — jsdom in tests, the browser at
 * runtime) and lowers each supported element to weasel-native shapes.
 *
 * Transforms are pushed onto a matrix stack and collapsed into leaf
 * geometry at the moment a leaf is created, so the output tree never
 * carries `transform` data — even on `<g>` nodes.
 */

import {
  type Matrix, type ParseOptions, type ParseResult,
  type SvgNode, type SvgPathNode,
} from './types';
import {
  multiply, parseTransform, decomposeRotation, rebaseTransform, rotatesOnly, rotationComponent, isIdentity,
} from './transform';
import { boundsOfPath, transformPath } from '@weasel-js/core';
import { readLength } from './lengths';
import { fontSizeOf } from './fontSize';
import { isNonUniform, paintThroughMatrix, strokeThroughMatrix } from './paintThroughMatrix';
import { collectGradients, gradientsWithin, type GradientTable } from './readGradients';
import { collectPatterns } from './patterns';
import {
  bindStylesheets, deriveStyle, EMPTY_STYLE, ownProp, ownValue, styleValue, type StyleContext,
} from './cascade';
import { mediaEnvironmentFor } from './media';
import { readProperty } from './properties';
import { SUPPORTED_LEAF_TAGS, IGNORED_TAGS, lowerLeaf, shapeGeometry, storable, writtenBoxOf } from './lowerLeaf';
import { type ClipTable, collectClipPaths, clipFor, clipWrapperOf, shapeOf } from './readClips';
import { readPaint, readStroke, isNonScalingStroke } from './readPaint';
import { hasPrivateMarkers, isStrokeOutline, unwrapStrokeGroup, withOutlinedStroke } from './strokeOutlineSvg';
import { parseImageElement, parseCroppedImage } from './readImage';
import { parseTextElement } from './readText';
import { ingestMarkers } from './readMarkers';
import { isHiddenElement, SUPPORTED_GROUP_TAGS } from './hiddenElement';
import { groupPaint, inheritsFrom, leafBakeOf, NO_GROUP_PAINT, viewportPaintFrom, type GroupPaintFrom } from './groupPaint';
import { booleanAttrOf } from './booleanGroup';
import { textFrameAttrOf } from './framedText';
import { groupBoxAttrOf } from './groupBox';
import { conditionsHold, drawnChildren } from './conditional';
import { insideUse, parseUse, spaceOfUse } from './use';
import { readAnimations } from './animations';
import { animatedFromOf, isTransformAnimated, noteShape, noteTransform, takeShapes, watchShapes, type TransformStack } from './smilShapes';
import { collectDocumentMeta, collectElementMeta } from './readMeta';
import { SCENE_META_NAMESPACES } from './sceneMeta';
import { rootFactsOf, wrapRoot } from './rootElement';
import { appendAll } from './appendAll';
import { NESTING_LIMIT } from './nestingLimit';
import { SVG_NS, tagOf } from './svgTag';

const quiet = (): void => {};

export { NESTING_LIMIT } from './nestingLimit';

/** How deep the walk is now. */
let nesting = 0;

/**
 * Public entry point: parse an SVG document string. Errors during DOM
 * parsing produce a `ParseResult` with an empty `nodes` array and an
 * `error` (also its one warning) describing the issue, rather than throwing.
 */
export function parseSvg(svg: string, opts: ParseOptions = {}): ParseResult {
  const warnings: string[] = [];
  const unreadable = (error: string): ParseResult => ({ nodes: [], warnings: [error], error });
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  } catch (e) {
    return unreadable(`failed to parse SVG: ${(e as Error).message}`);
  }
  try {
    return readDocument(doc, opts, warnings, unreadable);
  } finally {
    // jsdom keeps a parsed Document alive, though not a tree taken out of it (docs/traps/testing.md).
    doc.documentElement?.remove();
  }
}

/** Where a `DOMParser` puts the `<parsererror>` it reports with: Gecko and jsdom in their own
 *  namespace, Blink and WebKit in XHTML's. One in any other namespace is the document's own. */
const PARSE_ERROR_NAMESPACES = ['http://www.mozilla.org/newlayout/xml/parsererror.xml', 'http://www.w3.org/1999/xhtml'];

function readDocument(
  doc: Document, opts: ParseOptions, warnings: string[], unreadable: (error: string) => ParseResult,
): ParseResult {
  const onWarn = (m: string): void => { warnings.push(m); };
  const keepHidden = opts.keepHidden === true;
  const errEl = PARSE_ERROR_NAMESPACES.map((ns) => doc.getElementsByTagNameNS(ns, 'parsererror')[0]).find(Boolean);
  if (errEl) return unreadable(`SVG parse error: ${errEl.textContent ?? 'unknown'}`);
  const root = doc.documentElement;
  if (!root || tagOf(root) !== 'svg') return unreadable('root element is not <svg>');

  bindStylesheets(doc, mediaEnvironmentFor(root, opts.media), onWarn);

  // The scene's own vocabulary is always read, so a document weasel wrote reopens as it was.
  const namespaces = { ...SCENE_META_NAMESPACES, ...opts.namespaces };
  // Build a URI → prefix index for fast lookup during traversal.
  const uriToPrefix = new Map(Object.entries(namespaces).map(([prefix, uri]) => [uri, prefix]));

  const documentMeta = collectDocumentMeta(root, uriToPrefix, onWarn);

  // Both paint-server kinds resolve through one `url(#id)` table, so a
  // patterned fill needs no separate lookup path at every use site.
  const gradients = collectGradients(root, onWarn);
  for (const [id, paint] of collectPatterns(root, onWarn)) gradients.set(id, paint);
  const rootStyle = deriveStyle(EMPTY_STYLE, root);
  const clips = collectClipPaths(root, onWarn);
  const animated = new Map<Element, Set<string>>();
  const stacks = new Map<Element, TransformStack>();
  const clip = readAnimations(root, onWarn, animated, stacks);
  watchShapes(doc, animated, stacks);
  let nodes: SvgNode[];
  let markers: ReturnType<typeof ingestMarkers>;
  // The root is no child of anything, so readChild's display check is made here.
  const hidden = isHiddenElement(root, EMPTY_STYLE);
  const rootCtm = parseTransform(root.getAttribute('transform'), onWarn);
  try {
    nodes = hidden && !keepHidden ? [] : parseChildren(root.children, rootCtm, rootStyle, NO_GROUP_PAINT, gradients, clips, onWarn, uriToPrefix, keepHidden);
    markers = ingestMarkers(root, nodes, gradients, onWarn);
  } catch (e) {
    // Past the nesting limit nothing recurses, so this is a stack some other walk ran out of.
    if (e instanceof RangeError) return unreadable(`SVG nests too deeply to read: ${e.message}`);
    throw e;
  }

  const result: ParseResult = { nodes: wrapRoot(root, nodes, hidden, rootCtm, clips, onWarn), warnings };
  if (markers.length > 0) result.markers = markers;
  if (clip) result.clip = clip;
  const { shapes, transforms } = takeShapes(doc);
  if (shapes) result.animatedShapes = shapes;
  if (transforms) result.animatedTransforms = transforms;
  if (documentMeta) result.documentMeta = documentMeta;
  return Object.assign(result, rootFactsOf(root, onWarn));
}

function parseChildren(
  children: ArrayLike<Element>,
  ctm: Matrix,
  style: StyleContext,
  from: GroupPaintFrom,
  gradients: GradientTable,
  clips: ClipTable,
  onWarn: (m: string) => void,
  uriToPrefix: Map<string, string>,
  keepHidden: boolean,
): SvgNode[] {
  const out: SvgNode[] = [];
  if (children.length === 0) return out;
  nested(onWarn, () => readChildren(children, ctm, style, from, gradients, clips, onWarn, uriToPrefix, keepHidden, out));
  return out;
}

/** `read` one level deeper, or `undefined` when that passes {@link NESTING_LIMIT}. */
function nested<T>(onWarn: (m: string) => void, read: () => T): T | undefined {
  if (nesting >= NESTING_LIMIT) {
    onWarn(`elements nest more than ${NESTING_LIMIT} deep; what is deeper is not drawn`);
    return undefined;
  }
  nesting++;
  try {
    return read();
  } finally {
    nesting--;
  }
}

function readChildren(
  children: ArrayLike<Element>,
  ctm: Matrix,
  style: StyleContext,
  from: GroupPaintFrom,
  gradients: GradientTable,
  clips: ClipTable,
  onWarn: (m: string) => void,
  uriToPrefix: Map<string, string>,
  keepHidden: boolean,
  out: SvgNode[],
): void {
  for (let i = 0; i < children.length; i++) {
    appendAll(out, readChild(children[i], ctm, style, from, gradients, clips, onWarn, uriToPrefix, keepHidden));
  }
}

/** What one child draws, once the checks every drawn element passes hold: a
 *  container's child and a `<use>`'s target or `<symbol>` child alike. */
function readChild(
  el: Element,
  ctm: Matrix,
  style: StyleContext,
  from: GroupPaintFrom,
  gradients: GradientTable,
  clips: ClipTable,
  onWarn: (m: string) => void,
  uriToPrefix: Map<string, string>,
  keepHidden: boolean,
): SvgNode[] {
  // Skip namespaced children — they belong to `meta.elements`, not nodes.
  // (DOM gives SVG-native elements `http://www.w3.org/2000/svg`.)
  const ns = el.namespaceURI;
  if ((ns && ns !== SVG_NS) || isStrokeOutline(el) || !conditionsHold(el)) return [];
  const hidden = isHiddenElement(el, style);
  if (hidden && !keepHidden && booleanAttrOf(el).boolean === undefined) return [];
  const node = unwrapStrokeGroup(el, parseElement(el, ctm, style, from, gradients, clips, onWarn, uriToPrefix, keepHidden));
  if (!node) return [];
  const parsed = Array.isArray(node) ? node : [node];
  if (hidden) for (const n of parsed) n.hidden = true;
  // What animates the element (its geometry, its paint) reaches the shape, not the group its clip makes.
  const own = parsed.length === 1 ? shapeOf(parsed[0]) : undefined;
  if (el.id && own && !insideUse()) own.id = el.id;
  // A `<use>`'s copy took its paint's provenance as it was read, through the `<use>` as its parent.
  if (tagOf(el) === 'use') return parsed;
  const animatedFrom = animatedFromOf(el);
  if (animatedFrom) for (const n of own ? [own] : parsed) n.animatedFrom = animatedFrom;
  return parsed;
}


function parseElement(
  el: Element,
  ctm: Matrix,
  style: StyleContext,
  from: GroupPaintFrom,
  gradients: GradientTable,
  clips: ClipTable,
  onWarn: (m: string) => void,
  uriToPrefix: Map<string, string>,
  keepHidden: boolean,
): SvgNode | SvgNode[] | null {
  const tag = tagOf(el);
  if (IGNORED_TAGS.has(tag)) return null;
  if (tag === 'g' && el.hasAttribute('data-weasel-image')) {
    const image = parseCroppedImage(el, ctm, onWarn);
    if (image) {
      const meta = collectElementMeta(el, uriToPrefix, onWarn);
      if (meta) image.meta = meta;
      const clip = clipFor(el, multiply(ctm, parseTransform(el.getAttribute('transform'))), clips, onWarn);
      return clip ? { kind: 'group', children: [image], clip } : image;
    }
  }
  if (tag === 'use') {
    // A paint the `<use>` sets belongs to no group, as a nested `<svg>`'s does.
    const inner = viewportPaintFrom(el, from, deriveStyle(style, el));
    const drawn = nested(onWarn, () => parseUse(el, ctm, style, (t, m, s) => readChild(t, m, s, inner, gradients, clips, onWarn, uriToPrefix, keepHidden), onWarn, keepHidden));
    if (!drawn) return null;
    const opacity = ownValue(el, 'opacity');
    const clip = ownProp(el, 'clip-path') == null ? undefined : clipFor(el, spaceOfUse(el, ctm, style, onWarn), clips, onWarn);
    const meta = collectElementMeta(el, uriToPrefix, onWarn);
    if (opacity == null && !clip && !meta) return drawn;
    return { kind: 'group', children: Array.isArray(drawn) ? drawn : [drawn], ...(clip ? { clip } : {}), ...(opacity != null ? { opacity } : {}), ...(meta ? { meta } : {}) };
  }
  if (tag === 'g' || tag === 'a' || tag === 'switch') return parseGroup(el, ctm, style, from, gradients, clips, onWarn, uriToPrefix, keepHidden);
  const clipRaw = ownProp(el, 'clip-path');
  if (clipRaw != null && readProperty('clip-path', clipRaw) !== 'none') {
    if (SUPPORTED_GROUP_TAGS.has(tag)) {
      onWarn(`clip-path on <${tag}> is not modeled; only a <g> clips, so it is drawn unclipped`);
    } else {
      // A leaf clips in its own user space, so the clip goes through its transform too.
      const clip = clipFor(el, multiply(ctm, parseTransform(el.getAttribute('transform'))), clips, onWarn);
      const leaf = parseLeaf(el, tag, ctm, style, from, gradients, onWarn, uriToPrefix);
      if (!clip || !leaf) return leaf;
      return clipWrapperOf(clip, leaf);
    }
  }
  if (SUPPORTED_GROUP_TAGS.has(tag)) {
    // Nested <svg> — a transparent group that establishes a viewport at
    // (x, y). Inheritance flows through it; clipping does not exist here.
    const childStyle = deriveStyle(style, el);
    const em = fontSizeOf(childStyle);
    const offset: Matrix = [1, 0, 0, 1, readLength(el, 'x', 'x', 0, onWarn, em), readLength(el, 'y', 'y', 0, onWarn, em)];
    if (el.hasAttribute('viewBox')) {
      onWarn('nested <svg> viewBox is not modeled; its children are not rescaled');
    }
    const transform = parseTransform(el.getAttribute('transform'), onWarn);
    noteTransform(el, ctm, transform);
    const own = multiply(ctm, transform);
    const children = parseChildren(el.children, multiply(own, offset), childStyle, viewportPaintFrom(el, from, childStyle), gradientsWithin(gradients, el), clips, onWarn, uriToPrefix, keepHidden);
    const opacity = ownValue(el, 'opacity');
    const meta = collectElementMeta(el, uriToPrefix, onWarn);
    // An id is the viewport's own, so it takes a group rather than naming its content.
    if (opacity == null && !meta && (!el.id || insideUse())) return children;
    return { kind: 'group', children, ...(opacity != null ? { opacity } : {}), ...(meta ? { meta } : {}) };
  }
  return parseLeaf(el, tag, ctm, style, from, gradients, onWarn, uriToPrefix);
}

function parseLeaf(
  el: Element, tag: string, ctm: Matrix, style: StyleContext, from: GroupPaintFrom, gradients: GradientTable,
  onWarn: (m: string) => void, uriToPrefix: Map<string, string>,
): SvgNode | SvgNode[] | null {
  if (tag === 'text') {
    const textNode = parseTextElement(el, ctm, style, gradients, onWarn);
    if (textNode && !Array.isArray(textNode) && textNode.kind === 'text') {
      const meta = collectElementMeta(el, uriToPrefix, onWarn);
      if (meta) textNode.meta = meta;
      // A text's own transform scales its stroke; its paints stay in its own box.
      Object.assign(textNode, inheritsFrom(el, from, deriveStyle(style, el), { own: parseTransform(el.getAttribute('transform')) }));
    }
    return textNode;
  }
  if (tag === 'image') {
    const imageNode = parseImageElement(el, ctm, onWarn, fontSizeOf(deriveStyle(style, el)));
    if (imageNode) {
      const meta = collectElementMeta(el, uriToPrefix, onWarn);
      if (meta) imageNode.meta = meta;
    }
    return imageNode;
  }
  if (!SUPPORTED_LEAF_TAGS.has(tag)) {
    onWarn(`unsupported element: <${el.tagName}>`);
    return null;
  }
  const localTransform = parseTransform(el.getAttribute('transform'), onWarn);
  // First, lower the leaf into its UNROTATED form (using just the inherited
  // CTM). Then try to extract the LEAF's local transform as a pure rotation
  // about the leaf's AABB center. When that succeeds, store the angle on
  // node.rotation. When it fails AND the leaf transform is non-identity,
  // fall back to baking the full composed matrix into geometry (legacy
  // behavior) and warn if a rotation is present that we are about to lose.
  const leafStyle = deriveStyle(style, el);
  let path = lowerLeaf(el, tag, ctm, onWarn, fontSizeOf(leafStyle));
  if (!path) return null;
  let rotation: number | undefined;
  let baked = ctm;
  // `fill-rule` defaults to `nonzero`; only stamp when explicitly `evenodd`
  // and the lowered geometry is a PolygonPath (RectPath has no fillRule slot).
  const evenodd = styleValue(leafStyle, 'fill-rule') === 'evenodd';
  noteTransform(el, ctm, localTransform, evenodd && path.kind === 'polygon' ? { ...path, fillRule: 'evenodd' } : path);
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
    } else if (angle != null && !isTransformAnimated(el)) {
      rotation = angle;
    } else {
      // Bake the matrix in — match legacy behavior.
      const moved = storable(transformPath(path, worldLocal), tag, onWarn);
      if (!moved) return null;
      path = moved;
      baked = multiply(ctm, localTransform);
      const rotComp = rotationComponent(worldLocal);
      if (Math.abs(rotComp) > 1e-4 && !isTransformAnimated(el)) {
        onWarn(`leaf transform has a rotational component that can't be cleanly stored as rotation; baked into geometry (may not round-trip identically)`);
      }
    }
  }
  const box = () => writtenBoxOf(el, tag, fontSizeOf(leafStyle));
  const fill = paintThroughMatrix(readPaint(leafStyle, 'fill', gradients, onWarn), baked, onWarn, box);
  const ownStroke = withOutlinedStroke(el, readStroke(leafStyle, gradients, onWarn, isNonScalingStroke(el), hasPrivateMarkers(el)));
  const stroke = ownStroke && strokeThroughMatrix(ownStroke, baked, onWarn, box);
  if (stroke && typeof stroke.width === 'number' && isNonUniform(baked)) {
    onWarn(`<${tag}> stroke sits under a skew or non-uniform scale; its width takes the uniform part only`);
  }
  const opacity = ownValue(el, 'opacity');
  if (evenodd && path.kind === 'polygon') path = { ...path, fillRule: 'evenodd' };
  noteShape(el, tag, () => shapeGeometry(el, tag, quiet, fontSizeOf(leafStyle)), baked, evenodd);
  const node: SvgPathNode = { kind: 'path', path, fill };
  if (stroke) node.stroke = stroke;
  if (opacity != null) node.opacity = opacity;
  if (rotation != null) node.rotation = rotation;
  Object.assign(node, inheritsFrom(el, from, leafStyle, baked === ctm ? undefined : leafBakeOf(localTransform, fill, stroke)));
  // Lines are stroke-only by SVG convention; force fill=none if neither the
  // line nor an ancestor group specifies a fill.
  if (tag === 'line' && (leafStyle['fill'] ?? null) == null) {
    node.fill = { kind: 'none' };
  }
  const meta = collectElementMeta(el, uriToPrefix, onWarn);
  if (meta) node.meta = meta;
  return node;
}

function parseGroup(
  el: Element, ctm: Matrix, style: StyleContext, from: GroupPaintFrom, gradients: GradientTable,
  clips: ClipTable, onWarn: (m: string) => void, uriToPrefix: Map<string, string>, keepHidden: boolean,
): SvgNode {
  const own = parseTransform(el.getAttribute('transform'), onWarn);
  noteTransform(el, ctm, own);
  const childCtm = multiply(ctm, own);
  const childStyle = deriveStyle(style, el);
  const paint = groupPaint(el, from, childStyle, childCtm, gradients, onWarn);
  const children = parseChildren(drawnChildren(el, onWarn), childCtm, childStyle, paint.children, gradients, clips, onWarn, uriToPrefix, keepHidden);
  const opacity = ownValue(el, 'opacity');
  const group: SvgNode = { kind: 'group', children, ...paint.paint, ...booleanAttrOf(el), ...textFrameAttrOf(el), ...groupBoxAttrOf(el) };
  const clip = clipFor(el, childCtm, clips, onWarn);
  if (clip) group.clip = clip;
  if (opacity != null) group.opacity = opacity;
  const meta = collectElementMeta(el, uriToPrefix, onWarn);
  if (meta) group.meta = meta;
  return group;
}

