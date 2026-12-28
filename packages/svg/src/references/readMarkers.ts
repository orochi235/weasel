/** Ingesting `<marker>` defs the kit has no entry for. */

import {
  type PolygonPath,
  getMarker,
  resolveMarkerSize,
  type MarkerDrawing,
  type MarkerEntry,
  type MarkerRef,
} from '@weasel-js/core';
import { asPolygonPath, boundsOfPath, joinPaths, pathToD, transformPath, worldCoords } from '@weasel-js/geom';
import { markerFromDrawing } from '@weasel-js/stroke';
import { deepEqual } from '@weasel-js/registry';
import { atFragment } from './fragment';
import type { Matrix, SvgNode, ScreenLength } from '../types';
import { multiply } from '../geometry/transform';
import { transformOf } from '../cssAnimation/cssGeometry';
import { noteDropped } from '../cascade/dropped';
import { ownOf } from '../cascade/own';
import { styleAt } from '../cascade/styleAt';
import { WEASEL_NS, weaselAttr } from '../read/svgTag';
import type { GradientTable } from '../paint/readGradients';
import { deriveStyle, styleValue, type StyleContext } from '../cascade/cascade';
import { markerSide } from '../properties/lengths';
import { markerOrient, markerPaint, markerRef } from './markerAttrs';
import { clipsOverflow, fitMarker, partOutline, partsWithin, type MarkerPart } from './markerViewport';
import { SUPPORTED_LEAF_TAGS, IGNORED_TAGS, lowerLeaf } from '../read/lowerLeaf';
import { parseViewBoxAttr } from '../read/viewBox';
import { shortHash } from './markerDefs';
import { isHiddenElement, isPassedOver } from '../read/hiddenElement';
import { userScaleOf } from '../geometry/userScale';
import { tagOf } from '../read/svgTag';
import { collectElementsByTag, type ElementTable } from './elements';

/** A document's marker as a reference carries it. */
interface DrawnMarker {
  key: string;
  drawing: MarkerDrawing;
}

type MarkerRole = 'start' | 'mid' | 'end';
const MARKER_TAGS: ReadonlySet<string> = new Set(['marker']);

const MARKER_FIELDS = [
  ['markerStart', 'start', 'marker-start'],
  ['markerMid', 'mid', 'marker-mid'],
  ['markerEnd', 'end', 'marker-end'],
] as const;

/**
 * Resolve every marker reference the tree holds that no registered entry
 * answers to, by reading the document's own `<marker>` into the reference as
 * its `drawing`, and answer an entry for each. One the document does not
 * define, or defines with nothing drawable, warns and is dropped.
 *
 * A drawing is minted per reference rather than per `<marker>`, because two
 * things SVG decides at the use site are fixed in the kit's entry: a
 * `userSpaceOnUse` marker's size relative to the stroke referencing it, and
 * an `orient="auto"` marker at a start, which the kit always reverses.
 */
export function ingestMarkers(
  root: Element,
  nodes: SvgNode[],
  gradients: GradientTable,
  onWarn: (m: string) => void,
): MarkerEntry[] {
  const defs = collectElementsByTag(root, MARKER_TAGS);
  const minted = new Map<string, DrawnMarker | null>();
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
      if (keyed) {
        // An unregistered key comes along as the def's geometry in marker
        // units: a sized def is drawn in user space at one unit per resolved size.
        if (getMarker(keyed.key) === undefined && !minted.has(keyed.key)) {
          const unit = keyed.size === undefined ? w : resolveMarkerSize({ key: keyed.key, size: keyed.size }, 1);
          const drawn = drawnMarkerFrom(el, id, role, unit, gradients, onWarn);
          minted.set(keyed.key, drawn && { ...drawn, key: keyed.key });
        }
        const drawn = minted.get(keyed.key);
        const size = typeof keyed.size === 'number' ? keyed.size * s : keyed.size;
        if (drawn === null) delete stroke[field];
        else if (drawn === undefined && size === undefined) stroke[field] = keyed.key;
        else stroke[field] = { key: keyed.key, ...(size !== undefined ? { size } : {}), ...(drawn ? { drawing: drawn.drawing } : {}) } satisfies MarkerRef;
        continue;
      }
      // A width pinned to the screen is no measure of a head that is not, so that one is drawn in user units and sized in them.
      const pinned = typeof width === 'object' && inUserSpace(el);
      const [unit, scale] = pinned ? [1, 1] : [w, s];
      const cacheKey = `${id}\u0000${role}\u0000${unit}\u0000${scale}`;
      if (!minted.has(cacheKey)) minted.set(cacheKey, drawnMarkerFrom(el, id, role, unit, gradients, onWarn, scale));
      const drawn = minted.get(cacheKey)!;
      if (drawn) stroke[field] = { key: drawn.key, ...(pinned ? { size: s } : {}), drawing: drawn.drawing } satisfies MarkerRef;
      else delete stroke[field];
    }
  };

  const visit = (n: SvgNode): void => {
    if (n.kind === 'group') {
      if (n.stroke) resolve(n.stroke, n.stroke.width);
      n.children.forEach(visit);
    }
    else if (n.kind === 'path' && n.stroke) resolve(n.stroke, n.stroke.width);
    else if (n.kind === 'text') {
      if (n.stroke) resolve(n.stroke, n.stroke.width);
      for (const run of n.runs ?? []) {
        if (run.stroke) resolve(run.stroke, run.stroke.width ?? n.stroke?.width);
      }
    }
  };
  nodes.forEach(visit);

  const out = new Map<string, MarkerEntry>();
  for (const drawn of minted.values()) if (drawn) out.set(drawn.key, markerFromDrawing(drawn.key, drawn.drawing));
  return [...out.values()];
}

const inUserSpace = (el: Element): boolean => el.getAttribute('markerUnits') === 'userSpaceOnUse';

/** Whether a reference to `id`, which the document defines as `el` or not at all, is to the kit's own marker. */
const namesKitMarker = (id: string, el: Element | undefined, ours: boolean): boolean =>
  getMarker(id) !== undefined && (!el || (ours && !keyedMarkerRef(el)));

/** Each document's `<marker>`s, as {@link namesWorldSizedMarker} found them: keyed by the root, which a parse lets go of. */
const markerDefsOf = new WeakMap<Element, ElementTable>();

/** Whether a marker `stroke`, read off `at` and not yet through {@link ingestMarkers}, names has a size in user units,
 *  which a transform stretches whatever holds the stroke's width. */
export function namesWorldSizedMarker(at: Element, stroke: { markerStart?: unknown; markerMid?: unknown; markerEnd?: unknown }): boolean {
  const refs = MARKER_FIELDS.map(([field]) => stroke[field]).filter((ref) => typeof ref === 'string');
  const root = at.ownerDocument?.documentElement;
  if (refs.length === 0 || !root) return false;
  const defs = markerDefsOf.get(root) ?? collectElementsByTag(root, MARKER_TAGS);
  markerDefsOf.set(root, defs);
  return refs.some((ref) => {
    const el = atFragment(ref, (k) => defs.get(k));
    if (!el || namesKitMarker(el.getAttribute('id') ?? ref, el, declaresWeaselNamespace(root))) return false;
    const keyed = keyedMarkerRef(el);
    return keyed ? typeof keyed.size === 'number' : inUserSpace(el);
  });
}

/** The reference a def this package wrote under an id other than its key
 *  stands for, read off the private namespace: its key, and its size when it
 *  has one. */
function declaresWeaselNamespace(el: Element): boolean {
  return Array.from(el.attributes).some((a) => a.name.startsWith('xmlns:') && a.value === WEASEL_NS);
}

function keyedMarkerRef(el: Element): { key: string; size?: ScreenLength } | undefined {
  const key = weaselAttr(el, 'key');
  if (!key) return undefined;
  const raw = weaselAttr(el, 'size')?.trim();
  if (!raw) return { key };
  const px = raw.endsWith('px');
  const n = parseFloat(px ? raw.slice(0, -2) : raw);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return { key, size: px ? { px: n } : n };
}

/** How far a line stops short of the marker, in marker units — written by
 *  this package's serializer, and 0 for any other document's marker. */
function markerInsetAttr(el: Element): number {
  const n = parseFloat(weaselAttr(el, 'inset') ?? '');
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * One `<marker>` as a drawing, and the key naming it, for a reference in `role` from a stroke
 * `strokeWidth` wide.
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
  role: MarkerRole,
  strokeWidth: number,
  gradients: GradientTable,
  onWarn: (m: string) => void,
  userScale = 1,
): DrawnMarker | null {
  const width = markerSide(el, 'markerWidth');
  const height = markerSide(el, 'markerHeight');
  // A zero-sized viewport draws nothing.
  if (width === 0 || height === 0) return null;
  const vb = parseViewBoxAttr(el.getAttribute('viewBox'));
  const { sx, sy, viewport } = fitMarker(el, width, height, vb);

  // With no viewBox the marker's viewport is its own coordinate system, so the keywords resolve against it.
  const givenY = markerRef(el, 'refY', vb?.y ?? 0, vb?.height ?? height);
  // Marker units are stroke widths already, unless the marker is sized in
  // user space; then this reference's width converts it, its user unit `userScale` long.
  const k = inUserSpace(el) && strokeWidth > 0
    ? userScale / strokeWidth
    : 1;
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
        if (path) drawn.push({ path: asPolygonPath(path), style: cs, m: cm, alpha: ca });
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
  const parts = clipsOverflow(el)
    ? partsWithin(drawn, boundsOfPath(transformPath({ kind: 'rect', ...viewport }, base)), gradients,
      () => onWarn(`<marker id="${id}"> clips an outlined shape to its viewport, which is not modeled; the shape is drawn whole`))
    : drawn;
  if (parts.length === 0) return null;

  const { style: first, alpha } = parts[0];
  const fill = markerPaint(first, 'fill', gradients, onWarn, alpha);
  const outline = partOutline(parts[0], gradients, onWarn);
  if (parts.some((p) => !deepEqual(p.style, first) || p.alpha !== alpha)) {
    onWarn(`<marker id="${id}"> paints its parts differently; all take the first part's paint`);
  }

  const joined: PolygonPath = joinPaths(parts.map((p) => p.path));
  const commands = joined.commands;
  const coords = worldCoords(joined);
  const fillRule = styleValue(first, 'fill-rule') ?? parts[0].path.fillRule ?? 'nonzero';

  const inset = markerInsetAttr(el);
  const round = (v: number): number => Math.round(v * 1e4) / 1e4 + 0;
  const hash = shortHash(JSON.stringify([
    Array.from(commands), Array.from(coords, round), fillRule, fill, outline,
    typeof orient === 'number' ? round(orient) : orient,
    ...(inset !== 0 ? [round(inset)] : []),
  ]));
  const key = id.endsWith(`-${hash}`) ? id : `${id}-${hash}`;

  return {
    key,
    drawing: {
      d: pathToD(joined),
      ...(fillRule !== 'nonzero' ? { fillRule } : {}),
      fill,
      ...(outline ? { outline } : {}),
      orient,
      ...(inset !== 0 ? { inset } : {}),
    },
  };
}
