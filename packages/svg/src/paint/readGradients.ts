/**
 * Reads SVG `<linearGradient>` / `<radialGradient>` elements, and weasel's own
 * conic and mesh gradients, into `Paint` gradient variants. Definitions are
 * indexed by id wherever in the document they appear, and looked up when a
 * `fill` / `stroke` attribute references one as `url(#id)`.
 */

import { placedPaintThrough } from '@weasel-js/renderer';
import { invert, isNonUniform, multiply } from '@weasel-js/geom';
import { isColorSpace, type ColorSpace, tryParseColor, type GradStop, type Paint } from '@weasel-js/paint';
import { createPart } from '@weasel-js/registry';
import { isValidPatch, type MeshPatch } from '@weasel-js/renderer/mesh';
import { resolveLengthIn, viewportFrom, type LengthAxis } from '../properties/lengths';
import { collectElementsByTag, type ElementTable } from '../references/elements';
import { atFragment } from '../references/fragment';
import { inheritedAttr, inheritedStops, inheritedValue } from './gradientChain';
import { IGNORED_TAGS, SUPPORTED_LEAF_TAGS } from '../read/lowerLeaf';
import { SVG_NS, tagOf, taggedIn, WEASEL_NS, WEASEL_NS_PREFIX, weaselAttr } from '../read/svgTag';
import { noteDropped } from '../cascade/dropped';
import { setsOwn } from '../cascade/cascade';
import { styleAt } from '../cascade/styleAt';
import { isIdentity, parseTransform } from '../geometry/transform';
import { HELD_ATTR, OWN_TRANSFORM_ATTR } from './gradients';
import { kitStops, stopsOfStraight } from './straightStops';
import type { Matrix } from '../types';

/** Collected gradient and pattern definitions, keyed by element id. */
export type GradientTable = Map<string, Paint>;

/** The space `el`'s own `wzl:interpolate` names; `null` where it states none, or one there is none of. */
function ownSpace(el: Element): ColorSpace | null {
  const raw = weaselAttr(el, 'interpolate');
  return isColorSpace(raw) ? raw : null;
}

/** The space a `color-interpolation` names, `'rgb'` for the default; `undefined` for a value SVG does not have. */
function nativeSpace(value: string | undefined): ColorSpace | undefined {
  const v = value?.trim().toLowerCase();
  if (v === 'linearrgb') return 'srgb-linear';
  return v === undefined || v === 'srgb' || v === 'auto' ? 'rgb' : undefined;
}

/** The space a gradient element blends in, and whether `wzl:interpolate` says so. What is stated nearest wins: on one element
 *  that over SVG's own `color-interpolation`, which the writer puts beside it. A template hands down
 *  only the first, since `href` carries a gradient's attributes and no CSS property. */
function readSpace(el: Element, elements: ElementTable): { space: ColorSpace; own: boolean } {
  const native = nativeSpace(styleAt(el)['color-interpolation']);
  const stated = ownSpace(el);
  if (stated) return { space: stated, own: true };
  if (native && setsOwn(el, 'color-interpolation')) return { space: native, own: false };
  const inherited = inheritedValue(el, elements, ownSpace);
  return { space: inherited ?? native ?? 'rgb', own: inherited != null };
}

/** `hue` off a gradient element, where it goes the longer way around. */
function readHue(el: Element, elements: ElementTable): 'longer' | undefined {
  const raw = inheritedValue(el, elements, (e) => weaselAttr(e, 'hue'));
  return raw === 'longer' ? raw : undefined;
}

/** The stops and blend of a gradient element, `kit` where only weasel draws its tag. Any other whose blend `wzl:interpolate`
 *  does not state blends as SVG does, color and opacity apart, and its stops are the kit's equal of that. */
function readRamp(
  el: Element, elements: ElementTable, onWarn?: (m: string) => void, kit = false,
): { stops: GradStop[]; interpolate: ColorSpace | undefined; hue: 'longer' | undefined } {
  const { space, own } = readSpace(el, elements);
  const stops = inheritedStops(el, elements, onWarn);
  return {
    stops: kit || own ? kitStops(stops) : stopsOfStraight(stops, space),
    interpolate: space === 'rgb' ? undefined : space,
    hue: readHue(el, elements),
  };
}

/** The local name of a tag, prefix stripped. */
function localName(tag: string): string {
  const i = tag.indexOf(':');
  return (i < 0 ? tag : tag.slice(i + 1)).toLowerCase();
}

const GRADIENT_TAGS = new Set([
  'lineargradient', 'radialgradient', 'conicgradient', `${WEASEL_NS_PREFIX}:conicgradient`,
  'meshgradient', `${WEASEL_NS_PREFIX}:meshgradient`,
]);

/** The names a mesh's patch is written under: weasel's namespace, or none in a document without `xmlns`. */
const PATCH_TAGS = new Set(['patch', `${WEASEL_NS_PREFIX}:patch`]);

type ViewportReader = (viewport: Element) => Paint | null;

/** How each gradient or pattern whose coordinates are percentages of a viewport reads again for another viewport. */
const viewportReadersOf = createPart((_table: GradientTable) => new Map<string, ViewportReader>());

/** Have `table`'s paint `id` read by `read` for each viewport {@link gradientsWithin} is asked for. */
export function rereadPerViewport(table: GradientTable, id: string, read: ViewportReader): void {
  viewportReadersOf(table).set(id, read);
}

/** For each table, the map each held gradient (`wzl:held`, `SvgPaint.held`) reads into its element's coordinates
 *  through: its `gradientTransform`, less the gradient's own share. Its coordinates are the document's. */
const heldMapsOf = createPart((_table: GradientTable) => new Map<string, Matrix>());

/** The gradient a reference to `id`, as written, names in `table`, and the map it is held under where it is held. */
export function gradientAt(table: GradientTable, id: string): { paint: Paint; held?: Matrix } | undefined {
  return atFragment(id, (as) => {
    const paint = table.get(as);
    const held = heldMapsOf(table).get(as);
    return paint && { paint, ...(held ? { held } : {}) };
  });
}

/** Whether any gradient of `table` is held. */
export const gradientsHeld = (table: GradientTable): boolean => heldMapsOf(table).size > 0;

/** Whether `el` is a gradient this package wrote held in the document's space under its element's frame. */
const isHeld = (el: Element): boolean => weaselAttr(el, HELD_ATTR) === 'true';

/** The map a held gradient's element states it is held under: its `gradientTransform` less what is the gradient's own. */
function heldMapOf(el: Element, elements: ElementTable, onWarn?: (m: string) => void): Matrix {
  const whole = parseTransform(inheritedAttr(el, elements, 'gradientTransform'), onWarn);
  const back = weaselAttr(el, OWN_TRANSFORM_ATTR) == null ? null : invert(ownTransform(el, elements));
  return back ? multiply(whole, back) : whole;
}

/** For each table, the table content in a viewport of each size sees. By size, since each `<use>` may size one element anew. */
const withinOf = createPart((_table: GradientTable) => new Map<string, GradientTable>());

function readWithin(table: GradientTable, viewport: Element): GradientTable {
  const out: GradientTable = new Map(table);
  for (const [id, held] of heldMapsOf(table)) heldMapsOf(out).set(id, held);
  // A viewport nested in this one reads the gradients again in turn.
  const readers = viewportReadersOf(out);
  for (const [id, read] of viewportReadersOf(table)) {
    readers.set(id, read);
    const paint = read(viewport);
    if (paint) out.set(id, paint);
    else out.delete(id);
  }
  return out;
}

/** Read every gradient definition in the document, keyed by element id: a `userSpaceOnUse` percentage taken of the
 *  root's viewport, where content outside any nested viewport uses it. */
export function collectGradients(svg: Element, onWarn?: (m: string) => void): GradientTable {
  const out: GradientTable = new Map();
  const readers = viewportReadersOf(out);
  const elements = collectElementsByTag(svg, GRADIENT_TAGS, tagOf);
  for (const [id, el] of elements) {
    const tag = localName(tagOf(el));
    const read = (viewport: Element, warn?: (m: string) => void): Paint | null => (tag === 'lineargradient'
      ? readLinearGradient(el, elements, viewport, warn)
      : tag === 'conicgradient'
        ? readConicGradient(el, elements, viewport, warn)
        : tag === 'meshgradient'
          ? readMeshGradient(el, warn)
          : readRadialGradient(el, elements, viewport, warn));
    const paint = read(svg, onWarn);
    noteDropped(el, 'gradient', styleAt(el));
    if (paint) out.set(id, paint);
    if (paint && isHeld(el)) heldMapsOf(out).set(id, heldMapOf(el, elements, onWarn));
    if (paint && 'units' in paint && paint.units === 'world' && tag !== 'meshgradient') readers.set(id, (v) => read(v));
  }
  warnUnsupportedDefsChildren(svg, onWarn);
  return out;
}

/** `table` as content inside the viewport `viewport` establishes sees it: each `userSpaceOnUse` paint server's
 *  percentages taken of that viewport, as SVG resolves them in the user space of the element they paint. */
export function gradientsWithin(table: GradientTable, viewport: Element): GradientTable {
  if (viewportReadersOf(table).size === 0) return table;
  const size = viewportFrom(viewport);
  const key = `${size?.width} ${size?.height}`;
  const known = withinOf(table).get(key);
  if (known) return known;
  const within = readWithin(table, viewport);
  withinOf(table).set(key, within);
  return within;
}

/** A `<defs>` child something reads: a paint server, marker, clip, style, or what a `<use>` draws. */
const DEFS_READ = new Set(['pattern', 'marker', 'clippath', 'style', 'g', 'symbol', 'text', 'image', 'use', 'a', 'switch', 'svg']);

/** Say once here which `<defs>` child this package does not model (a `<solidColor>`). Another namespace's draws nothing. */
function warnUnsupportedDefsChildren(svg: Element, onWarn?: (m: string) => void): void {
  for (const defs of taggedIn(svg, 'defs')) {
    for (const child of Array.from(defs.children)) {
      const tag = tagOf(child);
      if ((child.namespaceURI !== null && child.namespaceURI !== SVG_NS) || GRADIENT_TAGS.has(tagOf(child)) || DEFS_READ.has(tag) || IGNORED_TAGS.has(tag) || SUPPORTED_LEAF_TAGS.has(tag)) continue;
      onWarn?.(`unsupported <defs> child: <${child.tagName}>`);
    }
  }
}

/** SVG `gradientUnits` → the kit's `PaintUnits`. SVG's default is
 *  `objectBoundingBox`, which is what the attribute defaults above assume
 *  (`x2="1"`, `r="0.5"`), so the two have to be read together. */
function readGradientUnits(el: Element, elements: ElementTable): 'bounds' | 'world' {
  return inheritedAttr(el, elements, 'gradientUnits') === 'userSpaceOnUse' ? 'world' : 'bounds';
}

/** The map `el` itself puts its gradient through: its `gradientTransform`, or the share of it that a held gradient says is
 *  its own, the rest being read by its element (`gradientAt`). */
function ownTransform(el: Element, elements: ElementTable, onWarn?: (m: string) => void): Matrix {
  return parseTransform(isHeld(el) ? weaselAttr(el, OWN_TRANSFORM_ATTR) : inheritedAttr(el, elements, 'gradientTransform'), onWarn);
}

/** `paint`, as `el`'s coordinates state it, through the map `el` puts it through; `null` for a map with no inverse, under
 *  which SVG paints nothing. */
function throughOwnTransform(
  paint: Paint & { units: 'bounds' | 'world' }, el: Element, elements: ElementTable, onWarn?: (m: string) => void,
): Paint | null {
  const m = ownTransform(el, elements, onWarn);
  if (isIdentity(m)) return paint;
  if (!invert(m)) {
    onWarn?.('a gradientTransform has no inverse, so its gradient paints nothing');
    return null;
  }
  // An uneven map goes whole into the paint's own `transform`, which leaves the radius as written.
  const placed = placedPaintThrough({ ...paint, units: 'local' } as Paint, m, isNonUniform(m) ? { scale: 1 } : {});
  return { ...placed, units: paint.units } as Paint;
}

const RATIO = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?%?$/i;

/** A number or a percentage of one, or `fallback` for a value that is neither whole. */
function num(raw: string | null, fallback: number): number {
  const v = raw?.trim();
  if (v == null || !RATIO.test(v)) return fallback;
  const n = parseFloat(v);
  return v.endsWith('%') ? n / 100 : n;
}

/** What SVG paints with and this model does not hold: a radial gradient's
 *  focal point, and any spread but the default `pad`. */
function warnUnmodeled(el: Element, elements: ElementTable, onWarn?: (m: string) => void): void {
  for (const name of ['fx', 'fy', 'fr']) {
    if (inheritedAttr(el, elements, name) != null) {
      onWarn?.(`gradient ${name} is not modeled; the gradient is centered on its cx, cy`);
      break;
    }
  }
  const spread = inheritedAttr(el, elements, 'spreadMethod');
  if (spread === 'reflect' || spread === 'repeat') {
    onWarn?.(`spreadMethod="${spread}" is not modeled; the gradient pads`);
  }
}

/**
 * One gradient coordinate. In `objectBoundingBox` units a percentage is a
 * fraction of the box and `fraction` is the default; in `userSpaceOnUse` it
 * is a length like any other, of the viewport, and SVG's default is the
 * percentage `fraction` spells.
 */
function coord(
  el: Element, elements: ElementTable, viewport: Element, name: string, axis: LengthAxis, fraction: number,
  units: 'bounds' | 'world', onWarn?: (m: string) => void,
): number {
  const raw = inheritedAttr(el, elements, name);
  if (raw == null) return defaultCoord(el, viewport, name, axis, fraction, units);
  return units === 'bounds' ? num(raw, fraction) : resolveLengthIn(raw, el, viewport, name, axis, fraction, onWarn ?? (() => {}));
}

/** {@link coord} for a gradient that does not state it. */
function defaultCoord(el: Element, viewport: Element, name: string, axis: LengthAxis, fraction: number, units: 'bounds' | 'world'): number {
  if (units === 'bounds') return fraction;
  // A default with no viewport to be a percentage of stays the bare fraction,
  // unreported: the author wrote nothing wrong.
  let unresolved = false;
  const v = resolveLengthIn(`${fraction * 100}%`, el, viewport, name, axis, fraction, () => { unresolved = true; });
  return unresolved ? fraction : v;
}

/** `stops` as a ramp of the last one's color: what SVG paints a linear gradient of zero length or a radial one of
 *  zero radius in. */
function lastStopThroughout(stops: GradStop[]): GradStop[] {
  const last = stops.at(-1);
  return last ? [{ offset: 0, color: last.color }, { offset: 1, color: last.color }] : stops;
}

function readLinearGradient(
  el: Element, elements: ElementTable, viewport: Element, onWarn?: (m: string) => void,
): Paint | null {
  warnUnmodeled(el, elements, onWarn);
  const units = readGradientUnits(el, elements);
  const at = (name: string, axis: LengthAxis, fraction: number): number =>
    coord(el, elements, viewport, name, axis, fraction, units, onWarn);
  const from = { x: at('x1', 'x', 0), y: at('y1', 'y', 0) };
  const to = { x: at('x2', 'x', 1), y: at('y2', 'y', 0) };
  const ramp = readRamp(el, elements, onWarn);
  return throughOwnTransform({
    kind: 'linear-gradient',
    from,
    to,
    ...ramp,
    stops: from.x === to.x && from.y === to.y ? lastStopThroughout(ramp.stops) : ramp.stops,
    units,
  }, el, elements, onWarn);
}

function readRadialGradient(
  el: Element, elements: ElementTable, viewport: Element, onWarn?: (m: string) => void,
): Paint | null {
  warnUnmodeled(el, elements, onWarn);
  const units = readGradientUnits(el, elements);
  const at = (name: string, axis: LengthAxis, fraction: number): number =>
    coord(el, elements, viewport, name, axis, fraction, units, onWarn);
  const given = at('r', 'other', 0.5);
  if (given < 0) onWarn?.('a radial gradient has a negative r, which SVG does not take; read as the default 50%');
  const radius = given < 0 ? defaultCoord(el, viewport, 'r', 'other', 0.5, units) : given;
  const ramp = readRamp(el, elements, onWarn);
  return throughOwnTransform({
    kind: 'radial-gradient',
    center: { x: at('cx', 'x', 0.5), y: at('cy', 'y', 0.5) },
    radius,
    ...ramp,
    stops: radius === 0 ? lastStopThroughout(ramp.stops) : ramp.stops,
    units,
  }, el, elements, onWarn);
}

function readConicGradient(
  el: Element, elements: ElementTable, viewport: Element, onWarn?: (m: string) => void,
): Paint | null {
  const units = readGradientUnits(el, elements);
  return throughOwnTransform({
    kind: 'conic-gradient',
    center: {
      x: coord(el, elements, viewport, 'cx', 'x', 0.5, units, onWarn),
      y: coord(el, elements, viewport, 'cy', 'y', 0.5, units, onWarn),
    },
    angle: num(inheritedAttr(el, elements, 'angle'), 0),
    ...readRamp(el, elements, onWarn, true),
    units,
  }, el, elements, onWarn);
}

/** A mesh's `units`: `gradientUnits`, refined by the `units` attribute weasel writes for a screen or node space. */
function meshUnitsOf(el: Element): 'bounds' | 'world' | 'screen' | 'local' {
  if (el.getAttribute('gradientUnits') === 'objectBoundingBox') return 'bounds';
  const space = el.getAttribute('units') ?? el.getAttributeNS(WEASEL_NS, 'units');
  return space === 'screen' || space === 'local' ? space : 'world';
}

/**
 * A `<wzl:meshGradient>` back into the `mesh-gradient` paint core registers.
 *
 * Every patch carries all twelve (or sixteen) of its points, so nothing here
 * infers a shared edge — the trap that makes SVG's own abandoned
 * `<meshgradient>` hard to read correctly. A patch whose attributes do not
 * parse is dropped with a warning rather than guessed at: a mesh missing a
 * patch is visibly wrong, where a mesh holding an invented one is not.
 */
function readMeshGradient(el: Element, onWarn?: (m: string) => void): Paint | null {
  const patches: MeshPatch[] = [];
  for (let i = 0; i < el.children.length; i++) {
    const child = el.children[i];
    if (!PATCH_TAGS.has(tagOf(child))) continue;
    const points = (child.getAttribute('points') ?? '').trim().split(/\s+/)
      .filter(Boolean)
      .map((pair) => {
        // `Number('')` is 0, so an empty half (`10,`) would read as a coordinate.
        const parts = pair.split(',').map((t) => (t === '' ? NaN : Number(t)));
        return parts.length === 2 ? { x: parts[0], y: parts[1] } : { x: NaN, y: NaN };
      });
    const colorList = (child.getAttribute('colors') ?? '').trim();
    // Written `;`-separated; a file from before that is space-separated hex.
    const colors = colorList.split(colorList.includes(';') ? ';' : /\s+/).map((c) => c.trim()).filter(Boolean);
    const read = { points, colors };
    if (!isValidPatch(read)) {
      onWarn?.(`<${WEASEL_NS_PREFIX}:patch> with ${points.length} points and ${colors.length} colors — dropped`);
      continue;
    }
    const unread = colors.find((c) => tryParseColor(c) === null);
    if (unread !== undefined) {
      onWarn?.(`<${WEASEL_NS_PREFIX}:patch> with the unreadable color '${unread}' — dropped`);
      continue;
    }
    patches.push({ points: read.points, colors: [colors[0], colors[1], colors[2], colors[3]] });
  }
  if (patches.length === 0) return null;
  const space = el.getAttribute('interpolate') ?? el.getAttributeNS(WEASEL_NS, 'interpolate');
  return {
    kind: 'mesh-gradient',
    patches,
    units: meshUnitsOf(el),
    ...(isColorSpace(space) ? { interpolate: space } : {}),
  } as unknown as Paint;
}
