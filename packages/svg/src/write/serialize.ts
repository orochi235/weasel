/**
 * Serialize a `SvgNode[]` tree to an SVG document string. Every path leaf is
 * emitted as a `<path>`, even shapes that started as `<rect>` etc.
 */

import { cutStamp } from '../stroke/cutStamp';
import { escapeAttr, escapeText, holdsNonXmlChar, Warnings } from '@weasel-js/registry';
import type { Path } from '@weasel-js/core';
import { isSolidPaint } from '@weasel-js/core';
import { idsInMeta, metaAttrList, metaAttrsXml, metaElementsXml } from '../meta/metaXml';
import type { SerializeOptions } from './serializeOptions';
import type {
  SvgGroupNode, SvgInherits,
  SvgNode, SvgPaint, SvgImageNode, SvgPathNode, SvgStroke, SvgTextNode,
} from '../types';
import { midSitesPath, midsNeedOwnPath } from '../stroke/midMarks';
import { paintOnWhole, withoutEndMarkers } from '../stroke/openSubpathFill';
import { formatMatrix, trimNumber } from '../geometry/transform';
import { WEASEL_NS, WEASEL_NS_PREFIX } from '../paint/gradients';
import { PaintServerRegistry } from '../paint/paintServers';
import { attrNames, fitLeafXml, groupPaintAttrs, namedStrokeGroupXml } from '../paint/groupPaintXml';

const NOTHING_PAINTED: ReadonlySet<string> = new Set();
import { boxTransformAttr } from '../geometry/placeBox';
import { holdsStill } from '../geometry/paintThroughMatrix';
import { svgBoundsOf, pathBounds } from './serializeBounds';
import { paintAttrs, strokeAttrsFor, strokePaintAsFillAttrs, type Warn } from './strokeAttrs';
import { drawsMidApart, drawsOutline, drawsStrokeApart, pathDrawn, strokesAsWritten } from './pathForm';
import { frameGroupXml, isFrameGroup, type FramedLeaf } from '../geometry/framedWrite';
import { alignedPathCopyXml, drawsAlignedCopy } from '../stroke/alignedPathStroke';
import { withoutInherited } from '../stroke/resolvedDashes';
import { writesOutlines } from '../stroke/outlinedStroke';
import type { SeatedPathNode } from '../stroke/seatedHeads';
import {
  strokeGroupXml, strokeOutlineXml, outlinedStrokeAttrs, privateMidMarker, strokeMarksXml,
} from '../stroke/strokeOutlineSvg';
import { textXml } from '../text/serializeText';
import { fontFacesXml, withTextMode } from '../text/textModes';
import { alignedTextXml, hasAlignedTextStroke } from '../text/alignedTextStroke';
import { prettyXml } from './prettyXml';
import { withDecoration, writesSiblings } from './decorateXml';
import { BOOLEAN_ATTR } from '../meta/booleanGroup';
import { TEXT_FRAME_ATTR } from '../text/framedText';
import { GROUP_BOX_ATTR } from '../geometry/groupBox';
import { idPrefixOf } from './idPrefix';
import { RAD_TO_DEG, pathToD } from '@weasel-js/geom';

/**
 * Produce an SVG document string. The root `viewBox` is `opts.viewBox` if
 * supplied, otherwise a tight box around everything the tree draws, strokes
 * and marker heads included.
 */
export function serializeSvg(given: SvgNode[], opts: SerializeOptions = {}): string {
  const scope = idPrefixOf(opts.idPrefix);
  const registry = new PaintServerRegistry(idsIn(given, scope, idsInMeta(opts.documentMeta)), scope);
  // Once per message: a hundred inner-aligned strokes are one fact.
  const warnings = new Warnings();
  const warn: Warn = (m) => warnings.add(m);
  const moded = withTextMode(given, opts.text ?? 'live', warn);
  const nodes = strokesAsWritten(moded.nodes);
  const text: TextWriting = { layoutOf: opts.textLayout, families: moded.families };
  registerPaintServers(nodes, registry);

  // Measured on what is written: a trim cuts a stroke short, and outlined text is its glyphs.
  const bounds = opts.viewBox ?? svgBoundsOf(nodes, opts.textLayout);
  const vb = `${trimNumber(bounds.x)} ${trimNumber(bounds.y)} ${trimNumber(bounds.width)} ${trimNumber(bounds.height)}`;
  const namespaces = opts.namespaces ?? {};
  if (holdsNonXmlChar(stringsIn([given, opts.title, opts.documentMeta, opts.decorate?.style]))) {
    warn('text holds characters XML cannot hold (a control character, U+FFFE, U+FFFF, or half a surrogate pair); each is written as U+FFFD');
  }
  // Written first: a marker's def is registered as an element references it,
  // which decides whether its head is seated.
  const marks: Marks = { scope, decorate: opts.decorate };
  const bodyXml = nodes.map((n) => nodeXml(n, registry, namespaces, warn, text, NOTHING_PAINTED, marks)).join('');

  const rootAttrs: string[] = [`xmlns="http://www.w3.org/2000/svg"`];
  // Only when something needs it, so a document of ordinary paints carries no
  // trace of it. The body is written, so every def and attribute is known.
  if ((registry.usesPrivateNamespace() || writesOutlines(nodes)) && namespaces[WEASEL_NS_PREFIX] == null) {
    rootAttrs.push(`xmlns:${WEASEL_NS_PREFIX}="${WEASEL_NS}"`);
  }
  for (const [prefix, uri] of Object.entries(namespaces)) {
    rootAttrs.push(`xmlns:${prefix}="${escapeAttr(uri)}"`);
  }
  rootAttrs.push(`viewBox="${vb}"`);
  if (opts.width != null) rootAttrs.push(`width="${trimNumber(opts.width)}"`);
  if (opts.height != null) rootAttrs.push(`height="${trimNumber(opts.height)}"`);
  // documentMeta attrs onto the root, in declared-namespace order.
  rootAttrs.push(...metaAttrList(opts.documentMeta, namespaces));

  // After <defs>, before the geometry.
  const docMetaXml = metaElementsXml(opts.documentMeta, namespaces);

  const defsXml = registry.toDefsXml(warn);

  const titleXml = opts.title && opts.title.length > 0
    ? `<title>${escapeText(opts.title)}</title>`
    : '';

  const styleXml = opts.decorate?.style ? `<style>${escapeText(opts.decorate.style)}</style>` : '';

  const xml = `<svg ${rootAttrs.join(' ')}>${titleXml}${styleXml}${fontFacesXml(moded.faces)}${defsXml}${docMetaXml}${bodyXml}</svg>`;
  if (opts.onWarn) warnings.all().forEach((m) => opts.onWarn!(m));
  return opts.pretty ? prettyXml(xml) : xml;
}

/** The id of every node in `nodes`, at any depth, under `scope`, and of every element their metadata holds,
 *  which is written unscoped. */
function idsIn(nodes: readonly SvgNode[], scope: string, out: string[]): string[] {
  for (const n of nodes) {
    if (n.id !== undefined) out.push(scope + n.id);
    idsInMeta(n.meta, out);
    if (n.kind === 'group') idsIn(n.children, scope, out);
  }
  return out;
}

/** Every string in `value`, joined: what the document's text and attribute values are written from. */
function stringsIn(value: unknown): string {
  const out: string[] = [];
  const seen = new Set<object>();
  const walk = (v: unknown): void => {
    if (typeof v === 'string') out.push(v);
    else if (v !== null && typeof v === 'object' && !ArrayBuffer.isView(v) && !seen.has(v)) {
      seen.add(v);
      Object.values(v).forEach(walk);
    }
  };
  walk(value);
  return out.join('\n');
}

export function registerPaintServers(nodes: readonly SvgNode[], registry: PaintServerRegistry): void {
  for (const n of nodes) {
    if (n.kind === 'group') {
      if (n.clip) registry.clipId(n.clip);
      if (n.fill?.kind === 'gradient' && !n.inherits?.fill) registry.register(n.fill.paint, n.fill.held);
      if (n.stroke?.paint.kind === 'gradient' && !n.inherits?.stroke) registry.register(n.stroke.paint.paint, n.stroke.paint.held);
      registerPaintServers(n.children, registry);
    } else if (n.kind === 'path') {
      if (n.fill.kind === 'gradient') registry.register(n.fill.paint, n.fill.held);
      if (n.stroke && n.stroke.paint.kind === 'gradient') registry.register(n.stroke.paint.paint, n.stroke.paint.held);
    } else if (n.kind === 'image') {
      registry.countImage(n.href);
    } else if (n.kind === 'text') {
      // This pre-pass is load-bearing: `<defs>` is emitted before the body, so
      // a paint first seen while writing an element would be referenced by an
      // id that no definition backs.
      registerTextPaint(n.fill?.paint, registry, n.held);
      registerTextPaint(n.stroke?.paint, registry, n.held);
      for (const run of n.runs ?? []) {
        registerTextPaint(run.fill?.paint, registry, n.held);
        registerTextPaint(run.stroke?.paint, registry, n.held);
      }
    }
  }
}

/** Register one text paint if it is a paint server rather than a color. */
function registerTextPaint(
  paint: import('@weasel-js/core').Paint | null | undefined,
  registry: PaintServerRegistry, held: SvgTextNode['held'],
): void {
  if (paint && !isSolidPaint(paint)) registry.register(paint, held && holdsStill(paint) ? held : undefined);
}

/** How text is written: the lines a node lays out into, and the family list each family its text is set in is
 *  written as. */
interface TextWriting {
  layoutOf: SerializeOptions['textLayout'];
  families: ReadonlyMap<string, string>;
}

/** What names and decorates a node as it is written: the scope its id is written under, and the caller's decoration. */
interface Marks { scope: string; decorate?: SerializeOptions['decorate'] }
const UNMARKED: Marks = { scope: '' };

function nodeXml(
  node: SvgNode, registry: PaintServerRegistry, namespaces: Record<string, string>, warn: Warn, text: TextWriting,
  painted: ReadonlySet<string> = NOTHING_PAINTED, marks: Marks = UNMARKED,
): string {
  const drawn = node.kind === 'path' ? pathDrawn(node) : null;
  const kind = drawn ? drawnXml(drawn, registry, namespaces, warn, text, painted, marks) : kindXml(node, registry, namespaces, warn, text, painted, marks);
  const leaf = drawn?.kind !== 'group' && (node.kind === 'path' || node.kind === 'text')
    ? fitLeafXml(kind, leafInherits(node, drawn), painted, (node as FramedLeaf).ownStrokeAttrs)
    : kind;
  const { id } = node;
  const { scope, decorate } = marks;
  const whole = id !== undefined && drawn?.kind === 'path' && drawsStrokeApart(drawn) ? namedStrokeGroupXml(leaf) : leaf;
  const named = id === undefined ? leaf : whole.replace(/^<[\w:]+/, (open) => `${open} id="${escapeAttr(scope + id)}"`);
  // Hidden before it is decorated, so a decoration's `display` replaces the hidden one rather than doubling it.
  const shown = node.hidden ? hiddenXml(named) : named;
  if (id === undefined || !decorate) return shown;
  // A copy takes its source's decoration where none names it.
  const of = node.copyOf;
  const { id: renamed, ...attrs } = decorate.attrsOf?.(id) ?? (of !== undefined ? decorate.attrsOf?.(of) : undefined) ?? {};
  if (renamed !== undefined && renamed !== id && renamed !== scope + id) {
    warn(`the decoration of node "${id}" sets its id to "${renamed}"; the id stays, as what refers to the node names it`);
  }
  const children = decorate.childrenOf?.(id) ?? (of !== undefined ? decorate.childrenOf?.(of) : undefined);
  return withDecoration(shown, attrs, children);
}

/** `xml` hidden: its first element, and, where they follow it as siblings, an outlined stroke's outline and heads or a cut shaft's mid markers. */
function hiddenXml(xml: string): string {
  const hidden = xml.replace(/^<[\w:]+/, (open) => `${open} display="none"`);
  return !writesSiblings(xml) ? hidden : hidden.replace(/<path (?=[^>]*:role="stroke-(?:outline|marks)")/g, '<path display="none" ');
}

/** What a leaf takes from its group. A stroke drawn otherwise than the group's
 *  never is: an outlined one states a zero width, and a path drawn in pieces or
 *  without its end markers would pick up what it left out. */
function leafInherits(node: SvgPathNode | SvgTextNode, drawn: SvgPathNode | SvgGroupNode | null): SvgInherits | undefined {
  const redrawn = node.kind === 'path'
    ? drawsOutline(node) || (drawn?.kind === 'path' && drawn.stroke !== node.stroke)
    : hasAlignedTextStroke(node);
  // A drawn path that restates a paint inherits it no longer (`pathAsSvgDraws`).
  const inherits = drawn?.kind === 'path' ? drawn.inherits : node.inherits;
  return redrawn ? withoutInherited(inherits, 'stroke') : inherits;
}

function kindXml(
  node: SvgNode, registry: PaintServerRegistry, namespaces: Record<string, string>, warn: Warn, text: TextWriting,
  painted: ReadonlySet<string>, marks: Marks = UNMARKED,
): string {
  if (node.kind === 'group') return groupXml(node, registry, namespaces, warn, text, painted, marks);
  if (node.kind === 'text') {
    const layout = text.layoutOf?.(node);
    const stroked = painted.has('stroke');
    return alignedTextXml(node, registry, namespaces, warn, layout, text.families, stroked)
      ?? textXml(node, registry, namespaces, warn, layout, text.families, stroked);
  }
  if (node.kind === 'image') return imageXml(node, registry, namespaces, warn);
  return drawnXml(pathDrawn(node), registry, namespaces, warn, text, painted, marks);
}

function drawnXml(
  drawn: SvgPathNode | SvgGroupNode, registry: PaintServerRegistry, namespaces: Record<string, string>, warn: Warn,
  text: TextWriting, painted: ReadonlySet<string>, marks: Marks = UNMARKED,
): string {
  return drawn.kind === 'group'
    ? groupXml(drawn, registry, namespaces, warn, text, painted, marks)
    : pathXml(drawn, registry, namespaces, warn);
}


/**
 * Emit an `<image>`. `preserveAspectRatio="none"` is unconditional: the node
 * carries a literal box, and a viewer letterboxing it would place the pixels
 * somewhere the model never said.
 *
 * A source rect, a flip, or data another image embeds too takes the cropped form described on `SvgImageNode`.
 * SVG 1.1 gives the nested `<svg>` no `transform`, so the rotation, opacity,
 * sampling, and meta go on the wrapping `<g>`.
 */
function imageXml(node: SvgImageNode, registry: PaintServerRegistry, namespaces: Record<string, string>, warn: Warn): string {
  const box = `x="${trimNumber(node.x)}" y="${trimNumber(node.y)}"`
    + ` width="${trimNumber(node.width)}" height="${trimNumber(node.height)}"`;
  const outer: string[] = [];
  if (node.opacity != null && node.opacity !== 1) {
    outer.push(`opacity="${trimNumber(node.opacity)}"`);
  }
  const frame = boxTransformAttr(node);
  if (frame) outer.push(frame);
  if (node.sampling === 'nearest') outer.push('image-rendering="pixelated"');
  const metaAttrs = metaAttrsXml(node.meta, namespaces);
  const metaEls = metaElementsXml(node.meta, namespaces);
  const { href: loadable, id: shared } = registry.imageRef(node.href, warn);
  const href = `href="${escapeAttr(loadable)}"`;

  if (shared === undefined && !node.source && !node.flipX && !node.flipY) {
    const attrs = [href, box, 'preserveAspectRatio="none"', ...outer].join(' ');
    if (metaEls) return `<image ${attrs}${metaAttrs}>${metaEls}</image>`;
    return `<image ${attrs}${metaAttrs}/>`;
  }

  const src = node.source ?? { x: 0, y: 0, width: 1, height: 1 };
  const viewBox = [src.x, src.y, src.width, src.height].map((n) => trimNumber(n)).join(' ');
  // A mirror about the source window's center, so the flipped image still
  // fills exactly the window the viewport shows.
  const flip = node.flipX || node.flipY
    ? ` transform="matrix(${node.flipX ? -1 : 1} 0 0 ${node.flipY ? -1 : 1}`
      + ` ${trimNumber(node.flipX ? 2 * src.x + src.width : 0)}`
      + ` ${trimNumber(node.flipY ? 2 * src.y + src.height : 0)})"`
    : '';
  const head = ['<g data-weasel-image="true"', ...outer].join(' ');
  return `${head}${metaAttrs}>`
    + `<svg ${box} viewBox="${viewBox}" preserveAspectRatio="none">`
    + (shared === undefined ? `<image ${href} x="0" y="0" width="1" height="1" preserveAspectRatio="none"${flip}/>` : `<use href="#${escapeAttr(shared)}"${flip}/>`)
    + `</svg>${metaEls}</g>`;
}

function groupXml(
  node: SvgGroupNode, registry: PaintServerRegistry, namespaces: Record<string, string>, warn: Warn, text: TextWriting,
  painted: ReadonlySet<string> = NOTHING_PAINTED, marks: Marks = UNMARKED,
): string {
  if (isFrameGroup(node)) return frameGroupXml(node, node.children.map((c) => nodeXml(c, registry, namespaces, warn, text, painted, marks)).join(''));
  const attrs: string[] = [];
  const paint = groupPaintAttrs(node, registry, warn, painted);
  for (const a of paint) attrs.push(a);
  // What an animation sets on this `<g>` cascades as what it states does.
  const animated = node.id === undefined ? undefined : marks.decorate?.paintedOf?.(node.id);
  const below = paint.length === 0 && !animated?.length ? painted : new Set([...painted, ...attrNames(paint), ...(animated ?? [])]);
  if (node.transform) {
    const m = formatMatrix(node.transform);
    if (m) attrs.push(`transform="${m}"`);
  }
  if (node.clip) {
    attrs.push(`clip-path="url(#${registry.clipId(node.clip)})"`);
  }
  if (node.opacity != null && node.opacity !== 1) {
    attrs.push(`opacity="${trimNumber(node.opacity)}"`);
  }
  if (node.boolean) attrs.push(`${BOOLEAN_ATTR}="${node.boolean}"`);
  if (node.textFrame) attrs.push(`${TEXT_FRAME_ATTR}="true"`);
  if (node.groupBox) attrs.push(`${GROUP_BOX_ATTR}="true"`);
  const metaAttrs = metaAttrsXml(node.meta, namespaces);
  const head = attrs.length > 0
    ? `<g ${attrs.join(' ')}${metaAttrs}>`
    : `<g${metaAttrs}>`;
  const body = node.children.map((c) => nodeXml(c, registry, namespaces, warn, text, below, marks)).join('');
  return `${head}${body}${metaElementsXml(node.meta, namespaces)}</g>`;
}

function pathXml(
  node: SeatedPathNode, registry: PaintServerRegistry, namespaces: Record<string, string>, warn: Warn,
): string {
  const d = pathToD(node.path);
  const attrs: string[] = [`d="${d}"`];
  if (node.seat) {
    attrs.push(`${WEASEL_NS_PREFIX}:d="${pathToD(node.seat.authored)}"`, `${WEASEL_NS_PREFIX}:cut="${cutStamp(d)}"`);
    registry.usePrivateNamespace();
  }
  const fillAttrs = paintAttrs(node.fill, 'fill', registry);
  for (const a of fillAttrs) attrs.push(a);
  // Only when it diverges from SVG's default ('nonzero').
  if (node.path.kind === 'polygon' && node.path.fillRule === 'evenodd') {
    attrs.push(`fill-rule="evenodd"`);
  }
  const outlined = drawsOutline(node);
  const midApart = drawsMidApart(node);
  if (outlined || midApart) registry.usePrivateNamespace();
  const stroke = strokeOnPath(node, outlined || midApart);
  if (stroke) {
    // An outline is exact on either side of the edge, so SVG's
    // missing alignment loses nothing.
    const strokeAttrs = strokeAttrsFor(stroke, registry, outlined ? () => {} : warn, node.seat);
    const written = outlined ? outlinedStrokeAttrs(stroke, strokeAttrs) : midApart ? privateMidMarker(strokeAttrs) : strokeAttrs;
    for (const a of written) attrs.push(a);
  } else {
    attrs.push('stroke="none"');
  }
  const opacity = node.opacity != null && node.opacity !== 1 ? `opacity="${trimNumber(node.opacity)}"` : null;
  if (opacity && !outlined && !midApart) attrs.push(opacity);
  const transform = rotationAttr(node.rotation, node.seat?.authored ?? node.path);
  if (transform) attrs.push(transform);
  const metaAttrs = metaAttrsXml(node.meta, namespaces);
  const metaEls = metaElementsXml(node.meta, namespaces);
  const xml = metaEls
    ? `<path ${attrs.join(' ')}${metaAttrs}>${metaEls}</path>`
    : `<path ${attrs.join(' ')}${metaAttrs}/>`;
  const headPaint = (p: SvgPaint, name: 'fill' | 'stroke'): string[] => paintAttrs(p, name, registry);
  const copied = outlined && drawsAlignedCopy(node.stroke);
  if (copied && node.stroke?.dash?.length) {
    warn('a dashed aligned pixel-width stroke is clipped to the path edge, and its dash phase is approximate');
  }
  if (outlined && !copied && node.stroke && typeof node.stroke.width === 'object') {
    warn(`a ${node.stroke.width.px}px stroke with per-vertex widths, a nib, a trim, or a marker, or a see-through one SVG would draw in parts, is written as its outline, whose width scales with the SVG`);
  }
  const evenOdd = node.path.kind === 'polygon' && node.path.fillRule === 'evenodd';
  const copy = () => alignedPathCopyXml(
    node.path, stroke!, strokeAttrsFor(stroke!, registry, () => {}), transform, evenOdd, registry.mintId('strokecut'),
  );
  const after = copied ? copy()
    : outlined ? strokeOutlineXml(node.path, stroke!, strokePaintAsFillAttrs(stroke!, registry), transform, headPaint)
    : midApart ? midMarksXml(node.seat?.authored ?? node.path, stroke!, strokeAttrsFor(withoutEndMarkers(stroke!), registry, () => {}), transform)
    : '';
  if (!after) return xml;
  return opacity ? strokeGroupXml(opacity, xml + after) : xml + after;
}

function strokeOnPath(node: SeatedPathNode, drawnApart: boolean): SvgStroke | undefined {
  const stroke = node.stroke;
  if (stroke?.paint.kind !== 'gradient') return stroke;
  const bounds = pathBounds(node.path);
  if (!drawnApart && bounds.minX !== bounds.maxX && bounds.minY !== bounds.maxY) return stroke;
  const paint = paintOnWhole(stroke.paint, node.path);
  return paint === stroke.paint ? stroke : { ...stroke, paint };
}

/** The path drawing `stroke`'s mid markers alone on `path`, where the kit puts them: the line itself, or where
 *  its corners are cut, a path through the kit's sites (`midSitesPath`); none with no site. */
function midMarksXml(path: Path, stroke: SvgStroke, strokeAttrs: readonly string[], transform: string | null): string {
  const sites = midsNeedOwnPath(path, stroke) ? midSitesPath(path, stroke) : path;
  return sites ? strokeMarksXml(sites, strokeAttrs, transform) : '';
}

/** `transform="rotate(...)"` about the center of `path`, or null. */
function rotationAttr(rotation: number | undefined, path: Path): string | null {
  if (rotation == null || rotation === 0) return null;
  const b = pathBounds(path);
  const cx = b.minX + (b.maxX - b.minX) / 2;
  const cy = b.minY + (b.maxY - b.minY) / 2;
  const deg = rotation * RAD_TO_DEG;
  return `transform="rotate(${trimNumber(deg)} ${trimNumber(cx)} ${trimNumber(cy)})"`;
}
