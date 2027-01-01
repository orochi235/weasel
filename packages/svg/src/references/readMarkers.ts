/** Ingesting `<marker>` defs the kit has no entry for. */

import {
  getMarker,
  resolveMarkerSize,
  type MarkerDrawing,
  type MarkerEntry,
  type MarkerRef,
} from '@weasel-js/core';
import { asPolygonPath, boundsOfPath, joinPaths, pathFromD, pathToD, transformPath, worldCoords } from '@weasel-js/geom';
import { markerFromDrawing } from '@weasel-js/stroke';
import { createPart, deepEqual } from '@weasel-js/registry';
import { atFragment } from './fragment';
import type { Matrix, SvgNode, SvgStroke, ScreenLength } from '../types';
import { withoutInherited } from '../stroke/resolvedDashes';
import { multiply } from '../geometry/transform';
import { transformOf } from '../cssAnimation/cssGeometry';
import { noteDropped } from '../cascade/dropped';
import { ownOf } from '../cascade/own';
import { styleAt } from '../cascade/styleAt';
import { WEASEL_NS, weaselAttr } from '../read/svgTag';
import type { GradientTable } from '../paint/readGradients';
import { deriveStyle, styleValue, type StyleContext } from '../cascade/cascade';
import { markerSide } from '../properties/lengths';
import { readRatio } from '../properties/propertyLengths';
import { markerOrient, markerPaint, markerRef } from './markerAttrs';
import { clippedAxes, fitMarker, partOutline, partsWithin, type MarkerPart } from './markerViewport';
import { paintOfPart } from './markerPaints';
import { SUPPORTED_LEAF_TAGS, IGNORED_TAGS, lowerLeaf, writtenBoxOf } from '../read/lowerLeaf';
import { parseViewBoxAttr } from '../read/viewBox';
import { shortHash } from './markerDefs';
import { isHiddenElement, isPassedOver } from '../read/hiddenElement';
import { userLinearOf, userScaleOf } from '../geometry/userScale';
import { drawingThrough, headTurn, type HeadTurn } from './markerThrough';
import { tagOf } from '../read/svgTag';
import { collectElementsByTag, type ElementTable } from './elements';

/** A document's marker as a reference carries it. */
interface DrawnMarker {
  key: string;
  drawing: MarkerDrawing;
  /** What tells its drawing from another marker's. */
  hash: string;
}

type MarkerRole = 'start' | 'mid' | 'end';

/** How a stroke uses a marker: where, how long one marker unit is drawn, how many user units a
 *  `userSpaceOnUse` marker's own content gives that unit, and what the transforms baked into the stroke do to it. */
interface MarkerUse { role: MarkerRole; unit: number; userUnits: number; turn: HeadTurn | null }

const inUserSpace = (el: Element): boolean => el.getAttribute('markerUnits') === 'userSpaceOnUse';
const MARKER_TAGS: ReadonlySet<string> = new Set(['marker']);

const MARKER_FIELDS = [
  ['markerStart', 'start', 'marker-start'],
  ['markerMid', 'mid', 'marker-mid'],
  ['markerEnd', 'end', 'marker-end'],
] as const;

/**
 * Resolve every marker reference the tree holds that no registered entry
 * answers to, by reading the document's own `<marker>` into the reference as
 * its `drawing`, and answer an entry for each, a further drawing of one key
 * under the key and a hash. One the document does not define, or defines with
 * nothing drawable, warns and is dropped.
 *
 * A `userSpaceOnUse` marker is read as a sized reference, one user unit to a
 * marker unit. A drawing is minted per reference rather than per `<marker>`,
 * because the kit always reverses a start, where SVG leaves an `orient="auto"`
 * marker as it is, and places a paint in coordinates by the size drawn.
 */
export function ingestMarkers(
  root: Element,
  nodes: SvgNode[],
  gradients: GradientTable,
  onWarn: (m: string) => void,
): MarkerEntry[] {
  const defs = collectElementsByTag(root, MARKER_TAGS);
  const minted = new Map<string, DrawnMarker | null>();
  const byDrawing = new Map<string, DrawnMarker>();
  const names = new Set<string>();
  /** What `el` draws for a reference, under `key` or one of its own, and a further drawing of one key under the key and a
   *  hash; a key's drawings the same but for rounding are one. */
  const mint = (el: Element, id: string, use: MarkerUse, key?: string): DrawnMarker | null => {
    const cacheKey = JSON.stringify([id, use]);
    const known = minted.get(cacheKey);
    if (known !== undefined) return known;
    const own = drawnMarkerFrom(el, id, use, gradients, onWarn);
    const drawn = own && named(own, key ?? own.key);
    minted.set(cacheKey, drawn);
    return drawn;
  };
  const named = (own: DrawnMarker, key: string): DrawnMarker => {
    const at = JSON.stringify([key, own.hash]);
    const known = byDrawing.get(at);
    if (known) return known;
    const drawn = { ...own, key: names.has(key) ? `${key}-${own.hash}` : key };
    names.add(drawn.key);
    byDrawing.set(at, drawn);
    return drawn;
  };
  // A document this package wrote names a kit marker by its key; any other document's def of that id is its own.
  const ours = declaresWeaselNamespace(root.ownerDocument?.documentElement ?? root);

  const resolve = (
    stroke: { markerStart?: unknown; markerMid?: unknown; markerEnd?: unknown },
    width: ScreenLength | undefined,
  ): void => {
    const w = width === undefined ? 1 : typeof width === 'number' ? width : width.px;
    // A head sized in user space scales with the transforms baked into the stroke, as a browser draws it.
    const s = userScaleOf(stroke);
    for (const [field, role, attr] of MARKER_FIELDS) {
      const ref = stroke[field];
      if (typeof ref !== 'string') continue;
      const el = atFragment(ref, (k) => defs.get(k));
      const id = el?.getAttribute('id') ?? ref;
      if (namesKitMarker(id, el, ours)) {
        stroke[field] = id;
        continue;
      }
      if (!el) {
        onWarn(`${attr} references #${id}, which is neither a kit marker nor defined in the document`);
        delete stroke[field];
        continue;
      }
      const keyed = keyedMarkerRef(el);
      const turn = headTurn(markerOrient(el.getAttribute('orient')).orient, userLinearOf(stroke));
      if (keyed) {
        const ref = keyedRefTo(keyed, () => {
          // An unregistered key comes along as the def's geometry in marker
          // units: a sized def is drawn in user space at one unit per resolved size.
          const unit = keyed.size === undefined ? w : resolveMarkerSize({ key: keyed.key, size: keyed.size }, 1);
          return mint(el, id, { role, unit, userUnits: unit, turn }, keyed.key);
        }, s);
        if (ref) stroke[field] = ref;
        else delete stroke[field];
        continue;
      }
      const size = inUserSpace(el) ? s : undefined;
      const drawn = mint(el, id, { role, unit: size ?? w, userUnits: 1, turn });
      if (drawn) stroke[field] = { key: drawn.key, ...(size !== undefined ? { size } : {}), drawing: drawn.drawing } satisfies MarkerRef;
      else delete stroke[field];
    }
  };

  const visit = (n: SvgNode, around?: Heads): void => {
    if (n.kind === 'image') return;
    if (n.stroke) resolve(n.stroke, n.stroke.width);
    if (n.inherits?.stroke && around && n.stroke && !sameHeads(n.stroke, around)) {
      const inherits = withoutInherited(n.inherits, 'stroke');
      if (inherits) n.inherits = inherits;
      else delete n.inherits;
    }
    if (n.kind === 'group') n.children.forEach((child) => visit(child, n.stroke ?? around));
    else if (n.kind === 'text') {
      for (const run of n.runs ?? []) {
        if (run.stroke) resolve(run.stroke, run.stroke.width ?? n.stroke?.width);
      }
    }
  };
  nodes.forEach((n) => visit(n));

  const out = new Map<string, MarkerEntry>();
  for (const drawn of byDrawing.values()) out.set(drawn.key, markerFromDrawing(drawn.key, drawn.drawing));
  return [...out.values()];
}

type Heads = Pick<SvgStroke, 'markerStart' | 'markerMid' | 'markerEnd'>;

/** Whether two strokes draw the same heads, at the size each stroke's own scale gives them: a transform of its own can
 *  turn a leaf's head from its group's. */
function sameHeads(a: Heads, b: Heads): boolean {
  return MARKER_FIELDS.every(([field]) => {
    const [x, y] = [a[field], b[field]];
    if (typeof x !== 'object' || typeof y !== 'object') return x === y;
    return x.key === y.key && x.drawing === y.drawing;
  });
}

/** The reference `keyed` stands for: to the marker registered under its key, or carrying the one `drawn` reads, `null` where that
 *  draws nothing. */
function keyedRefTo({ key, size: given, opacity }: KeyedRef, drawn: () => DrawnMarker | null, userScale: number): MarkerRef | null {
  const size = typeof given === 'number' ? given * userScale : given;
  const sized = size !== undefined ? { size } : {};
  if (getMarker(key) !== undefined) return size === undefined && opacity === undefined ? key : { key, ...sized, ...(opacity !== undefined ? { opacity } : {}) };
  // The def draws its paints faded already, so the drawing read from it is.
  const marker = drawn();
  return marker && { key: marker.key, ...sized, drawing: marker.drawing };
}

interface KeyedRef { key: string; size?: ScreenLength; opacity?: number }

/** Whether a reference to `id`, which the document defines as `el` or not at all, is to the kit's own marker. */
const namesKitMarker = (id: string, el: Element | undefined, ours: boolean): boolean =>
  getMarker(id) !== undefined && (!el || (ours && !keyedMarkerRef(el)));

/** Each document's `<marker>`s, as {@link namesWorldSizedMarker} found them: keyed by the root, which a parse lets go of. */
const markerDefsOf = createPart((root: Element): ElementTable => collectElementsByTag(root, MARKER_TAGS));

/** Whether a marker `stroke`, read off `at` and not yet through {@link ingestMarkers}, names has a size in user units,
 *  which a transform stretches whatever holds the stroke's width. */
export function namesWorldSizedMarker(at: Element, stroke: { markerStart?: unknown; markerMid?: unknown; markerEnd?: unknown }): boolean {
  const refs = MARKER_FIELDS.map(([field]) => stroke[field]).filter((ref) => typeof ref === 'string');
  const root = at.ownerDocument?.documentElement;
  if (refs.length === 0 || !root) return false;
  const defs = markerDefsOf(root);
  return refs.some((ref) => {
    const el = atFragment(ref, (k) => defs.get(k));
    if (!el || namesKitMarker(el.getAttribute('id') ?? ref, el, declaresWeaselNamespace(root))) return false;
    const keyed = keyedMarkerRef(el);
    return keyed ? typeof keyed.size === 'number' : inUserSpace(el);
  });
}

function declaresWeaselNamespace(el: Element): boolean {
  return Array.from(el.attributes).some((a) => a.name.startsWith('xmlns:') && a.value === WEASEL_NS);
}

/** The reference a def this package wrote under an id other than its key
 *  stands for, read off the private namespace: its key, and its size and opacity
 *  when it has them. */
function keyedMarkerRef(el: Element): KeyedRef | undefined {
  const key = weaselAttr(el, 'key');
  if (!key) return undefined;
  const raw = weaselAttr(el, 'size')?.trim();
  const opacity = readRatio(weaselAttr(el, 'opacity')?.trim() ?? '');
  const faded = opacity === undefined ? {} : { opacity };
  if (!raw) return { key, ...faded };
  const px = raw.endsWith('px');
  const n = parseFloat(px ? raw.slice(0, -2) : raw);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return { key, size: px ? { px: n } : n, ...faded };
}

/** How far a line stops short of the marker, in marker units — written by
 *  this package's serializer, and 0 for any other document's marker. */
function markerInsetAttr(el: Element): number {
  const n = parseFloat(weaselAttr(el, 'inset') ?? '');
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * One `<marker>` as a drawing, and the key naming it, for one `use` of it.
 *
 * The content is mapped into marker units — the viewBox scaled onto
 * `markerWidth` × `markerHeight` under `preserveAspectRatio`, with
 * `refX` / `refY` moved to the origin, which is where the kit anchors every
 * entry. The key is the id plus a hash of what the marker draws, so the same
 * id in two documents names two markers, and one this package exported reads
 * back under the key it went out with.
 *
 * All parts merge into one path painted with the first part's fill and
 * outline, since a drawing has one of each. A part reaching past the viewport
 * is cut there unless `overflow` lets it show.
 */
function drawnMarkerFrom(
  el: Element,
  id: string,
  { role, unit, userUnits, turn: bakedTurn }: MarkerUse,
  gradients: GradientTable,
  onWarn: (m: string) => void,
): DrawnMarker | null {
  const width = markerSide(el, 'markerWidth');
  const height = markerSide(el, 'markerHeight');
  // A zero-sized viewport draws nothing.
  if (width === 0 || height === 0) return null;
  const vb = parseViewBoxAttr(el.getAttribute('viewBox'));
  // Nor does a view box with no area.
  if (vb && (vb.width === 0 || vb.height === 0)) return null;
  const { sx, sy, viewport } = fitMarker(el, width, height, vb);

  // With no viewBox the marker's viewport is its own coordinate system, so the keywords resolve against it.
  const givenY = markerRef(el, 'refY', vb?.y ?? 0, vb?.height ?? height);
  const k = inUserSpace(el) && userUnits > 0 ? 1 / userUnits : 1;
  // A seated def's reference point sits on the head's back, `inset` behind the tip the kit anchors at, along the
  // marker's +x; one written before 2026-12-25 for a fixed-angle head put it along the shaft instead.
  const seatedBy = weaselAttr(el, 'seated') === 'true' ? markerInsetAttr(el) / (sx * k) : 0;
  const givenX = markerRef(el, 'refX', vb?.x ?? 0, vb?.width ?? width);
  const back = Math.hypot(givenX, givenY);
  const [refX, refY] = seatedBy === 0 ? [givenX, givenY]
    : back > 0 ? [givenX - (givenX / back) * seatedBy, givenY - (givenY / back) * seatedBy] : [seatedBy, givenY];
  const { orient, reverseAtStart } = markerOrient(el.getAttribute('orient'));
  const turn = role === 'start' && reverseAtStart ? -1 : 1;
  const base: Matrix = [turn * sx * k, 0, 0, turn * sy * k, -turn * sx * k * refX, -turn * sy * k * refY];

  const drawn: MarkerPart[] = [];
  const collect = (parent: Element, m: Matrix, style: StyleContext, alpha: number): void => {
    for (let i = 0; i < parent.children.length; i++) {
      const child = parent.children[i];
      const tag = tagOf(child);
      if (isPassedOver(child) || isHiddenElement(child, style)) continue;
      const cm = multiply(m, transformOf(child, onWarn));
      const cs = deriveStyle(style, child);
      const ca = alpha * (ownOf(child, 'markerPart', 'opacity') ?? 1);
      if (tag === 'g' || SUPPORTED_LEAF_TAGS.has(tag)) noteDropped(child, 'markerPart', cs);
      if (tag === 'g') collect(child, cm, cs, ca);
      else if (SUPPORTED_LEAF_TAGS.has(tag)) {
        const path = lowerLeaf(child, tag, cm, onWarn);
        if (path) drawn.push({ element: child, path: asPolygonPath(path), style: cs, m: cm, alpha: ca, box: () => writtenBoxOf(child, tag) });
      } else if (!IGNORED_TAGS.has(tag)) {
        onWarn(`<marker id="${id}"> child <${child.tagName}> is not supported; skipped`);
      }
    }
  };
  // The content inherits from the marker's own ancestors, never from the
  // element that references it.
  collect(el, base, styleAt(el), 1);
  noteDropped(el, 'marker');
  if (drawn.length === 0) {
    onWarn(`<marker id="${id}"> draws nothing this kit can read; dropped`);
    return null;
  }
  const clips = clippedAxes(el);
  const parts = clips.x || clips.y
    ? partsWithin(drawn, boundsOfPath(transformPath({ kind: 'rect', ...viewport }, base)), clips, gradients,
      () => onWarn(`<marker id="${id}"> clips an outlined shape to its viewport, which is not modeled; the shape is drawn whole`))
    : drawn;
  if (parts.length === 0) return null;

  const { style: first, alpha } = parts[0];
  // An outline's cut path is not kept, so a part `drawn` holds is one the viewport left whole.
  const place = { ...parts[0], whole: parts.length === 1 && drawn.includes(parts[0]), unit: unit > 0 ? unit : 1 };
  const fill = paintOfPart(markerPaint(first, 'fill', gradients, onWarn, alpha), place, onWarn);
  const ring = partOutline(parts[0], gradients, onWarn);
  const outline = ring && { ...ring, paint: paintOfPart(ring.paint, place, onWarn) };
  if (parts.some((p) => !deepEqual(p.style, first) || p.alpha !== alpha)) {
    onWarn(`<marker id="${id}"> paints its parts differently; all take the first part's paint`);
  }

  const joined = joinPaths(parts.map((p) => p.path));
  const fillRule = styleValue(first, 'fill-rule') ?? parts[0].path.fillRule ?? 'nonzero';
  const inset = markerInsetAttr(el);
  return keyedByDrawing(id, drawingThrough({
    d: pathToD(joined),
    ...(fillRule !== 'nonzero' ? { fillRule } : {}),
    fill,
    ...(outline ? { outline } : {}),
    orient,
    ...(inset !== 0 ? { inset } : {}),
  }, bakedTurn, place.unit));
}

/** `drawing` under the key `id` and a hash of what it draws. */
function keyedByDrawing(id: string, drawing: MarkerDrawing): DrawnMarker {
  const { d, fillRule = 'nonzero', fill, outline = false, orient, inset } = drawing;
  const path = pathFromD(d);
  const round = (v: number): number => Math.round(v * 1e4) / 1e4 + 0;
  const hash = shortHash(JSON.stringify([
    Array.from(path.commands), Array.from(worldCoords(path)), fillRule, fill, outline, orient, ...(inset ? [inset] : []),
  ], (_, v: unknown) => (typeof v === 'number' ? round(v) : v)));
  return { key: id.endsWith(`-${hash}`) ? id : `${id}-${hash}`, hash, drawing };
}
