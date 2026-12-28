/**
 * Parse an SVG document string into a `SvgNode[]` tree. Walks the SVG
 * DOM (via the platform's `DOMParser` — jsdom in tests, the browser at
 * runtime) and lowers each supported element to weasel-native shapes.
 *
 * Transforms are pushed onto a matrix stack and collapsed into leaf
 * geometry at the moment a leaf is created, so the output tree never
 * carries `transform` data — even on `<g>` nodes.
 */

import { appendAll, Warnings, xmlParseError } from '@weasel-js/registry';
import { IDENTITY_MATRIX, type Matrix, type ParseOptions, type ParseResult, type SvgNode } from '../types';
import { isIdentity, multiply } from '../geometry/transform';
import { sceneMetaOf } from '../meta/sceneMeta';
import { transformOf } from '../cssAnimation/cssGeometry';
import { enterViewport } from '../references/viewport';
import { collectGradients, type GradientTable } from '../paint/readGradients';
import { collectPatterns } from '../references/patterns';
import { bindStylesheets, deriveStyle, EMPTY_STYLE, type StyleContext } from '../cascade/cascade';
import { noteDropped, reportDropped } from '../cascade/dropped';
import { ownOf, ownRaw } from '../cascade/own';
import { IGNORED_TAGS } from './lowerLeaf';
import { type ClipTable, collectClipPaths, clipFor, clipWrapperOf, shapeOf } from '../references/readClips';
import { unwrapStrokeGroup } from '../stroke/strokeOutlineSvg';
import { parseCroppedImage } from './readImage';
import { parseLeaf } from './parseLeaf';
import { ingestMarkers } from '../references/readMarkers';
import { isHiddenElement, isPassedOver, leavesOutHidden, shownByDisplay, SUPPORTED_GROUP_TAGS } from './hiddenElement';
import { contentPaintFrom, groupPaint, NO_GROUP_PAINT, type GroupPaintFrom } from '../paint/groupPaint';
import { booleanAttrOf } from '../meta/booleanGroup';
import { textFrameAttrOf } from '../text/framedText';
import { groupBoxAttrOf } from '../geometry/groupBox';
import { drawnChildren } from '../cascade/conditional';
import { parseUse, spaceOfUse } from '../references/use';
import { insideUse } from '../cascade/useInstances';
import { readAnimations } from '../smil/animations';
import { animatedFromOf, isAnimatedElement, takeShapes, underTransform, watchShapes, type TransformStack } from '../smil/smilShapes';
import { collectDocumentMeta, collectElementMeta, prefixesByUri } from '../meta/readMeta';
import { rootFactsOf, wrapRoot } from './rootElement';
import { nested } from './nestingLimit';
import { tagOf } from './svgTag';
import { idOf } from './elementId';

export { NESTING_LIMIT } from './nestingLimit';

/**
 * Public entry point: parse an SVG document string. Errors during DOM
 * parsing produce a `ParseResult` with an empty `nodes` array and an
 * `error` (also its one warning) describing the issue, rather than throwing.
 */
export function parseSvg(svg: string, opts: ParseOptions = {}): ParseResult {
  const unreadable = (error: string): ParseResult => ({ nodes: [], warnings: [error], error });
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  } catch (e) {
    return unreadable(`failed to parse SVG: ${(e as Error).message}`);
  }
  try {
    return readDocument(doc, opts, unreadable);
  } finally {
    // jsdom keeps a parsed Document alive, though not a tree taken out of it (docs/traps/testing.md).
    doc.documentElement?.remove();
  }
}

function readDocument(
  doc: Document, opts: ParseOptions, unreadable: (error: string) => ParseResult,
): ParseResult {
  const warnings = new Warnings();
  const onWarn = (m: string): void => warnings.add(m);
  const keepHidden = opts.keepHidden === true;
  const errEl = xmlParseError(doc);
  if (errEl) return unreadable(`SVG parse error: ${errEl.textContent ?? 'unknown'}`);
  const root = doc.documentElement;
  if (!root || tagOf(root) !== 'svg') return unreadable('root element is not <svg>');

  bindStylesheets(doc, opts.media, onWarn);
  reportDropped(doc, warnings);

  // The scene's own vocabulary is always read, so a document weasel wrote reopens as it was.
  const uriToPrefix = prefixesByUri(opts.namespaces, onWarn);

  const documentMeta = collectDocumentMeta(root, uriToPrefix, onWarn);

  // Both paint-server kinds resolve through one `url(#id)` table, so a
  // patterned fill needs no separate lookup path at every use site.
  const gradients = collectGradients(root, onWarn);
  collectPatterns(root, gradients, onWarn);
  const rootStyle = deriveStyle(EMPTY_STYLE, root);
  noteDropped(root, 'root', rootStyle);
  const clips = collectClipPaths(root, onWarn);
  const animated = new Map<Element, Set<string>>();
  const stacks = new Map<Element, TransformStack>();
  const cssMoved = new Set<Element>();
  const clip = readAnimations(root, onWarn, animated, stacks, cssMoved);
  watchShapes(doc, animated, stacks, cssMoved, gradients);
  let nodes: SvgNode[];
  let markers: ReturnType<typeof ingestMarkers>;
  // The root is no child of anything, so readChild's display check is made here.
  const hidden = isHiddenElement(root, EMPTY_STYLE);
  const rootCtm = transformOf(root, onWarn);
  try {
    nodes = hidden && leavesOutHidden(root, keepHidden) ? [] : underTransform(root, IDENTITY_MATRIX, () => parseChildren(root.children, rootCtm, rootStyle, NO_GROUP_PAINT, gradients, clips, onWarn, uriToPrefix, keepHidden));
    markers = ingestMarkers(root, nodes, gradients, onWarn);
  } catch (e) {
    // Past the nesting limit nothing recurses, so this is a stack some other walk ran out of.
    if (e instanceof RangeError) return unreadable(`SVG nests too deeply to read: ${e.message}`);
    throw e;
  }

  const result: ParseResult = { nodes: wrapRoot(root, nodes, hidden, rootCtm, clips, onWarn), warnings: [] };
  if (markers.length > 0) result.markers = markers;
  if (clip) result.clip = clip;
  const { shapes, transforms } = takeShapes(doc);
  if (shapes) result.animatedShapes = shapes;
  if (transforms) result.animatedTransforms = transforms;
  if (documentMeta) result.documentMeta = documentMeta;
  return Object.assign(result, rootFactsOf(root, onWarn), { warnings: warnings.all() });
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
  if (isPassedOver(el)) return [];
  const hidden = isHiddenElement(el, style);
  if (hidden && leavesOutHidden(el, keepHidden)) return [];
  const node = underTransform(el, ctm, () => unwrapStrokeGroup(el, parseElement(el, ctm, style, from, gradients, clips, onWarn, uriToPrefix, keepHidden)));
  if (!node) return [];
  const drawn = Array.isArray(node) ? node : [node];
  // What a clip animates needs one node to move.
  const parsed: SvgNode[] = drawn.length > 1 && isAnimatedElement(el) ? [{ kind: 'group', children: drawn }] : drawn;
  // Hidden by a flag of its own, unless its animated `display` takes a group for that below.
  const placed = shownByDisplay(el, style, parsed);
  if (hidden && placed === parsed) for (const n of parsed) n.hidden = true;
  // What animates the element (its geometry, its paint) reaches the shape, not the group its clip makes.
  const own = parsed.length === 1 ? shapeOf(parsed[0]) : undefined;
  const id = idOf(el);
  if (id && own && !insideUse()) own.id = id;
  const outer = parsed[0];
  if (own !== outer && outer?.kind === 'group' && isAnimatedElement(el)) outer.standsFor = id;
  // A `<use>`'s copy took its paint's provenance as it was read, through the `<use>` as its parent.
  if (tagOf(el) === 'use') return placed;
  const animatedFrom = animatedFromOf(el);
  if (animatedFrom) for (const n of own ? [own] : parsed) n.animatedFrom = animatedFrom;
  return placed;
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
    const image = parseCroppedImage(el, ctm, style, onWarn);
    if (image?.hidden && !keepHidden) return null;
    if (image) {
      noteDropped(el, 'group');
      const meta = collectElementMeta(el, uriToPrefix, onWarn);
      if (meta) image.meta = meta;
      const clip = clipFor(el, 'group', multiply(ctm, transformOf(el)), clips, onWarn);
      return clip ? { kind: 'group', children: [image], clip } : image;
    }
  }
  if (tag === 'use') {
    const at = { from, gradients, clips, keepHidden };
    const drawn = nested(onWarn, () => parseUse(el, ctm, style, at, (t, m, s, f, paints) => readChild(t, m, s, f, paints, clips, onWarn, uriToPrefix, keepHidden), onWarn));
    if (!drawn) return null;
    noteDropped(el, 'use');
    const opacity = ownOf(el, 'use', 'opacity');
    const clip = ownRaw(el, 'use', 'clip-path') == null ? undefined : clipFor(el, 'use', spaceOfUse(el, ctm, style, onWarn), clips, onWarn);
    const meta = collectElementMeta(el, uriToPrefix, onWarn);
    if (opacity == null && !clip && !meta) return drawn;
    return { kind: 'group', children: Array.isArray(drawn) ? drawn : [drawn], ...(clip ? { clip } : {}), ...(opacity != null ? { opacity } : {}), ...(meta ? { meta } : {}) };
  }
  if (tag === 'g' || tag === 'a' || tag === 'switch') return parseGroup(el, ctm, style, from, gradients, clips, onWarn, uriToPrefix, keepHidden);
  if (SUPPORTED_GROUP_TAGS.has(tag)) {
    // Nested <svg> — a transparent group that establishes a viewport at
    // (x, y). Inheritance flows through it, and its own edges clip nothing.
    const childStyle = deriveStyle(style, el);
    const viewport = enterViewport(el, childStyle, gradients, onWarn);
    if (!viewport) return null;
    const { offset, paints } = viewport;
    if (el.hasAttribute('viewBox')) {
      onWarn('nested <svg> viewBox is not modeled; its children are not rescaled');
    }
    noteDropped(el, 'svg', childStyle);
    const transform = transformOf(el, onWarn);
    const own = multiply(ctm, transform);
    const inner = contentPaintFrom(el, from, childStyle, multiply(transform, offset), gradients, paints);
    const children = parseChildren(el.children, multiply(own, offset), childStyle, inner, paints, clips, onWarn, uriToPrefix, keepHidden);
    const opacity = ownOf(el, 'svg', 'opacity');
    // As a browser clips it: in the space its content is drawn in.
    const clip = clipFor(el, 'svg', multiply(own, offset), clips, onWarn);
    const meta = collectElementMeta(el, uriToPrefix, onWarn);
    // An id is the viewport's own, so it takes a group rather than naming its content.
    if (opacity == null && !clip && !meta && (!idOf(el) || insideUse())) return children;
    return { kind: 'group', children, ...(clip ? { clip } : {}), ...(opacity != null ? { opacity } : {}), ...(meta ? { meta } : {}) };
  }
  // A leaf clips in its own user space, so the clip goes through its transform too.
  const kind = tag === 'text' ? 'text' : tag === 'image' ? 'image' : 'shape';
  const clip = ownRaw(el, kind, 'clip-path') == null ? undefined : clipFor(el, kind, multiply(ctm, transformOf(el)), clips, onWarn);
  const leaf = parseLeaf(el, tag, ctm, style, from, gradients, onWarn, uriToPrefix);
  // One a singular transform leaves undrawn (`placeRead`).
  if (leaf && !Array.isArray(leaf) && leaf.hidden && !keepHidden) return null;
  return clip && leaf ? clipWrapperOf(clip, leaf) : leaf;
}

function parseGroup(
  el: Element, ctm: Matrix, style: StyleContext, from: GroupPaintFrom, gradients: GradientTable,
  clips: ClipTable, onWarn: (m: string) => void, uriToPrefix: Map<string, string>, keepHidden: boolean,
): SvgNode {
  const own = transformOf(el, onWarn);
  const childCtm = multiply(ctm, own);
  const childStyle = deriveStyle(style, el);
  noteDropped(el, 'group', childStyle);
  const paint = groupPaint(el, from, childStyle, childCtm, own, gradients, onWarn);
  const children = parseChildren(drawnChildren(el, onWarn), childCtm, childStyle, paint.children, gradients, clips, onWarn, uriToPrefix, keepHidden);
  const opacity = ownOf(el, 'group', 'opacity');
  const group: SvgNode = { kind: 'group', children, ...paint.paint, ...booleanAttrOf(el), ...textFrameAttrOf(el), ...groupBoxAttrOf(el) };
  const clip = clipFor(el, 'group', childCtm, clips, onWarn);
  if (clip) group.clip = clip;
  if (opacity != null) group.opacity = opacity;
  const meta = collectElementMeta(el, uriToPrefix, onWarn);
  if (meta) group.meta = meta;
  if (sceneMetaOf(group)?.box !== undefined && !isIdentity(childCtm)) group.boxFrame = childCtm;
  return group;
}

