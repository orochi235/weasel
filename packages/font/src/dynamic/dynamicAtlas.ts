/**
 * DynamicGlyphAtlas — runtime single-channel SDF glyphs for canvas-sourced
 * (installed machine) fonts. TinySDF technique: canvas fillText at 48 px →
 * Euclidean distance transform → shelf-packed R8 pages (1024², max 4). When
 * the pages fill they are emptied whole and the text on screen bakes again.
 *
 * Baked MSDF atlases always win: this tier serves families with no baked entry
 * that are registered via `registerCanvasFont` or enrolled by the `'canvas'`
 * fallback policy, single code points other tiers lack, and emoji clusters
 * (see resolveFontVariant).
 *
 * Faces expose a BmFont-shaped `font` whose charMap grows as glyphs are
 * requested, so `layoutRuns` consumes them through the same code path as
 * baked atlases. A char's advance is valid immediately (measureText); its
 * atlas rect fills in when the bake lands (width 0 / page -1 until then, so
 * layout advances the pen but emits no quad).
 *
 * An emoji is the one glyph kept as the canvas drew it: `requestCluster`
 * rasterizes a whole grapheme cluster in its own colors onto a second set of
 * pages, RGBA, that fill and empty with the field pages, and bakes it again
 * larger for drawing past its size (`sharpColor.ts`).
 */

import type { FontStyle } from '../fontStyle';
import type { BmFont, BmFontChar } from '../FontAtlas';
// `fallback.ts` imports only `glyphReady`, so this edge cannot close a cycle;
// keep it that way. (resolveFontVariant.ts imports both this module and fallback.ts.)
import { getFontFallbackPolicy } from '../fallback';
import { notifyGlyphReady, notifyGlyphReadySoon, _clearGlyphReadySubscribers } from '../glyphReady';
import { PAGE_SIZE, MAX_PAGES, _resetPagesForTests } from './dynamicPages';
import { dropBakes, noteRequest, onPagesEmptied, requestBake, retryStarved, _resetBakeQueueForTests } from './bakeQueue';
import { familyKeys, watchFontLoads } from './fontLoads';
import { canvasWeight, createCanvasRasterizer, BAKE_SIZE, type GlyphRasterizer } from './glyphRasterizer';
import { addSharpSource, sharpBakesOf } from './sharpColor';

export { PAGE_SIZE, MAX_PAGES };
export {
  syncDynamicPageTexture, dynamicPageTextureId, syncColorPageTexture, colorPageTextureId,
  syncSharpColorPageTexture, sharpColorPageTextureId, _getPagesForTests,
} from './dynamicPages';
export { sharperColorGlyph, MAX_SHARP_LEVEL, type SharperColorGlyph } from './sharpColor';
export { SDF_RADIUS, SDF_CUTOFF, DEFAULT_BAKE_BUDGET, resetBakeBudget } from './bakeQueue';

/** A face whose glyphs are rasterized on demand into a shared atlas page, rather than shipped as a prebuilt one. */
export interface DynamicFace {
  family: string;
  weight: number;
  style: FontStyle;
  /** BmFont-shaped view consumed by layoutRuns; charMap grows lazily. */
  font: BmFont;
  /** Char record for `cp`, measured on first request (advance always valid
   *  immediately; atlas rect fills in when the bake lands). */
  requestGlyph(cp: number): BmFontChar;
  /**
   * The color glyph the platform draws for the grapheme cluster `text`,
   * measured on first request as `requestGlyph`'s is, or null when it draws
   * none. Its record is marked `color` and its rect is on a color page. It is
   * not in `font.charMap`, which holds one code point each.
   */
  requestCluster(text: string): BmFontChar | null;
  /**
   * The record for glyphs a shaper chose, which `fillText` cannot draw: `d`, em-space path data
   * with y down and its origin at the pen on the baseline, filled and baked as `requestGlyph`'s
   * are. `key` names `d` among this face's shaped glyphs, and `d` is read only on its first
   * request. Null where the platform has no `Path2D` to fill with. Not in `font.charMap`.
   */
  requestShaped(key: string, d: string): BmFontChar | null;
}

interface Face extends DynamicFace {
  clusters: Map<string, BmFontChar>;
  /** Clusters the platform draws no color glyph for, oldest asked first; at most {@link MAX_MISSED_CLUSTERS}. */
  missedClusters: Set<string>;
  shaped: Map<string, BmFontChar | null>;
  /**
   * Set once the face has left `faces` (`'evicted'` by the cap, `'unregistered'` with its family) while layout may
   * still hold it. Its glyphs were forgotten as it left, and its next request puts it back before measuring, so it
   * never holds a record a later emptying of the pages skips.
   */
  retired: false | 'evicted' | 'unregistered';
  /** Its family was auto-enrolled and lost that enrollment when this, its last face, was retired. */
  lapsedEnrollment: boolean;
}

/** How many clusters with no color glyph a face remembers. A miss takes no atlas room, so emptying the pages never
 *  clears these; past the cap the one asked for longest ago is forgotten, and measured again if asked for. */
export const MAX_MISSED_CLUSTERS = 256;

/** One family served by the dynamic canvas-SDF tier. See `listCanvasFonts`. */
export interface CanvasFontEntry {
  family: string;
  /** `'explicit'` — a `registerCanvasFont` call; `'auto'` — the `'canvas'`
   *  fallback policy enrolled it on a miss, and the enrollment lapses if
   *  that policy changes. */
  enrollment: 'explicit' | 'auto';
}

const canvasFamilies = new Set<string>();
// Enrollment provenance; see `isCanvasFont`. Tracked here rather than in
// fallback.ts so the two sets can only ever be mutated together.
const autoEnrolledFamilies = new Set<string>();
/** The calls holding each explicitly registered family, one token per call. */
const canvasHolds = new Map<string, Set<object>>();
let faces = new Map<string, Face>();
/** Faces retired from `faces`, by key, while something may still hold them, so asking for that face again revives
 *  the one held rather than making a second. Weak, or retiring would not bound memory. */
let retiredFaces = new Map<string, WeakRef<Face>>();
/** How many faces of each family `faces` holds, for a family's last face to know it is the last. */
let familyFaces = new Map<string, number>();

function addFace(key: string, face: Face): void {
  faces.set(key, face);
  familyFaces.set(face.family, (familyFaces.get(face.family) ?? 0) + 1);
}

/** Take `face` out of `faces`. An auto-enrolled family whose last face this was is enrolled no longer: the `'canvas'`
 *  policy enrolls it again, at no cost, on its next miss. */
function removeFace(key: string, face: Face): void {
  faces.delete(key);
  const left = (familyFaces.get(face.family) ?? 1) - 1;
  if (left > 0) {
    familyFaces.set(face.family, left);
    return;
  }
  familyFaces.delete(face.family);
  if (!autoEnrolledFamilies.has(face.family)) return;
  canvasFamilies.delete(face.family);
  autoEnrolledFamilies.delete(face.family);
  face.lapsedEnrollment = true;
  // `listCanvasFonts` names it no longer.
  notifyGlyphReadySoon();
}
/** How many faces the tier keeps measured. Past it the oldest is dropped, as
 *  `unregisterCanvasFont` drops one, so a weight tween or a font field typed
 *  into cannot grow the map, and the remeasure on every font load, without end. */
export const MAX_DYNAMIC_FACES = 256;
let rasterizer: GlyphRasterizer | null = null;
/** Set once building the default rasterizer has failed: there is no canvas here. */
let noCanvas = false;
let stopWatchingLoads: (() => void) | null = null;

function forgetGlyphs(face: Face): void {
  face.font.charMap.clear();
  face.font.chars.length = 0;
  face.clusters.clear();
  face.missedClusters.clear();
  face.shaped.clear();
}

onPagesEmptied(() => {
  for (const face of faces.values()) forgetGlyphs(face);
});

function getRasterizer(): GlyphRasterizer {
  if (!rasterizer) rasterizer = createCanvasRasterizer();
  return rasterizer;
}

/** Mark `family` as canvas-sourced. Decided per requested variant: an exact
 *  or near baked atlas face for that weight and style wins, and otherwise
 *  resolveFontVariant serves it from this dynamic atlas, even when the family
 *  has atlas faces for other variants. Returns a function
 *  that releases this call's hold; the family is taken out, as
 *  {@link unregisterCanvasFont} does, when the last holder releases. */
export function registerCanvasFont(family: string): () => void {
  const hold = {};
  const holders = canvasHolds.get(family) ?? new Set<object>();
  canvasHolds.set(family, holders.add(hold));
  if (!isExplicitCanvasFont(family)) {
    canvasFamilies.add(family);
    // An explicit call promotes a previously auto-enrolled family for good.
    autoEnrolledFamilies.delete(family);
    notifyGlyphReady();
  }
  return () => {
    const now = canvasHolds.get(family);
    if (!now?.delete(hold) || now.size > 0) return;
    unregisterCanvasFont(family);
  };
}

/**
 * Will `family` be served by the dynamic canvas-SDF tier *right now*?
 *
 * Service, not membership — the answer depends on the fallback policy in
 * force and can change without any enrollment call:
 *   - explicitly enrolled via `registerCanvasFont` → `true` under every
 *     policy; a consumer naming a family outranks the policy.
 *   - auto-enrolled by the `'canvas'` policy → `true` only while that policy
 *     is still in force. The enrollment lapses rather than being discarded,
 *     so returning to `'canvas'` makes it `true` again.
 *   - never enrolled → `false`, including under `'canvas'` (that policy
 *     enrolls lazily, on the first miss).
 */
export function isCanvasFont(family: string): boolean {
  if (!canvasFamilies.has(family)) return false;
  return !autoEnrolledFamilies.has(family) || getFontFallbackPolicy() === 'canvas';
}

/**
 * Every family the dynamic canvas-SDF tier will serve *right now* — the
 * enumeration companion to `isCanvasFont`, which answers one family at a
 * time. Same "service, not membership" rule: an auto-enrolled family appears
 * only while the `'canvas'` policy is in force. `listAtlasFonts` reports the baked
 * registry alone.
 *
 * `enrollment` distinguishes a consumer's explicit `registerCanvasFont` from
 * a lazy enrollment the policy made on a miss; both render identically, but
 * only the explicit one survives a policy change.
 */
export function listCanvasFonts(): readonly CanvasFontEntry[] {
  const out: CanvasFontEntry[] = [];
  for (const family of canvasFamilies) {
    if (!isCanvasFont(family)) continue;
    out.push({ family, enrollment: autoEnrolledFamilies.has(family) ? 'auto' : 'explicit' });
  }
  return out.sort((a, b) => a.family.localeCompare(b.family));
}

/**
 * @internal Enroll `family` on behalf of the `'canvas'` fallback policy.
 * Distinct from `registerCanvasFont` only in provenance: the enrollment
 * lapses (see `isExplicitCanvasFont`) if the policy later changes.
 */
export function autoEnrollCanvasFont(family: string): void {
  if (canvasFamilies.has(family)) return;
  canvasFamilies.add(family);
  autoEnrolledFamilies.add(family);
  // `listCanvasFonts` names it now, so a font menu built from that list is stale.
  notifyGlyphReadySoon();
}

/**
 * @internal Enrolled by a consumer's own `registerCanvasFont` call rather than
 * by the `'canvas'` policy. Only these are served by the dynamic tier
 * regardless of the policy in force; an auto-enrolled family falls back to
 * whatever the current policy says once that policy is no longer `'canvas'`.
 */
export function isExplicitCanvasFont(family: string): boolean {
  return canvasFamilies.has(family) && !autoEnrolledFamilies.has(family);
}

/** Remove a canvas family, whoever holds it. Its faces are dropped; the room its glyphs took
 *  comes back when the pages next fill and are emptied. */
export function unregisterCanvasFont(family: string): void {
  canvasHolds.delete(family);
  if (!canvasFamilies.has(family)) return;
  canvasFamilies.delete(family);
  autoEnrolledFamilies.delete(family);
  for (const [key, face] of [...faces]) if (face.family === family) retireFace(key, face, 'unregistered');
  notifyGlyphReady();
}

const faceKey = (family: string, weight: number, style: FontStyle): string => `${family}|${weight}|${style}`;

/** Take `face` out of `faces`, its bakes abandoned and its glyphs forgotten, for a holder to bring back. */
function retireFace(key: string, face: Face, why: 'evicted' | 'unregistered'): void {
  removeFace(key, face);
  const dropped = new Set<BmFontChar>();
  collectGlyphs(face, dropped);
  dropBakes(dropped);
  forgetGlyphs(face);
  face.retired = why;
  if (typeof WeakRef === 'undefined') return;
  retiredFaces.set(key, new WeakRef(face));
  if (retiredFaces.size > 2 * MAX_DYNAMIC_FACES) {
    for (const [k, ref] of retiredFaces) if (!ref.deref()) retiredFaces.delete(k);
  }
}

/**
 * Put a retired face back in `faces`, measured afresh, before it measures a glyph: under the cap, as a new face
 * enters, and for one retired with its family only while that family is a canvas font again. False where it cannot
 * come back.
 */
function reenterFace(face: Face): boolean {
  if (face.retired === 'unregistered' && !canvasFamilies.has(face.family)) return false;
  const key = faceKey(face.family, face.weight, face.style);
  const holder = faces.get(key);
  if (holder) retireFace(key, holder, 'evicted');
  else if (faces.size >= MAX_DYNAMIC_FACES) dropOldestFace();
  retiredFaces.delete(key);
  face.retired = false;
  if (face.lapsedEnrollment) {
    face.lapsedEnrollment = false;
    autoEnrollCanvasFont(face.family);
  }
  measureFace(face);
  addFace(key, face);
  return true;
}

/** Every record `face` has handed out, its sharper color bakes included, into `into`. */
function collectGlyphs(face: Face, into: Set<BmFontChar>): void {
  for (const char of face.font.chars) into.add(char);
  for (const char of face.shaped.values()) if (char) into.add(char);
  for (const char of face.clusters.values()) {
    into.add(char);
    for (const sharp of sharpBakesOf(char)) into.add(sharp);
  }
}

/**
 * {@link getDynamicFace}, or `undefined` when there is no canvas to rasterize
 * into (SSR, a worker without `OffscreenCanvas`, a jsdom test without one) or
 * it cannot measure the face, which the resolver treats as the tier being unavailable.
 */
export function tryDynamicFace(family: string, weight: number, style: FontStyle): DynamicFace | undefined {
  if (noCanvas && !rasterizer) return undefined;
  try {
    return getDynamicFace(family, weight, style);
  } catch {
    // A rasterizer that was built and then failed to measure may serve the next face.
    if (!rasterizer) noCanvas = true;
    return undefined;
  }
}

/**
 * Internal resolver helper — not part of the public barrel; consumers go
 * through registerCanvasFont + resolveFontVariant.
 */
export function getDynamicFace(
  family: string, requested: number, style: FontStyle,
): DynamicFace {
  const weight = canvasWeight(family, requested);
  const key = faceKey(family, weight, style);
  const existing = faces.get(key);
  if (existing) {
    // Kept in order of use, so the cap drops the face used longest ago.
    faces.delete(key);
    faces.set(key, existing);
    return existing;
  }
  const retired = retiredFaces.get(key)?.deref();
  if (retired && reenterFace(retired)) return retired;

  const r = getRasterizer();
  const font: BmFont = {
    info: { face: family, size: BAKE_SIZE },
    common: { lineHeight: 0, base: 0, scaleW: PAGE_SIZE, scaleH: PAGE_SIZE },
    chars: [],
    kernings: [], // no kerning in v1 (measured-pair kerning is future work)
    charMap: new Map(),
    kerningMap: new Map(),
  };

  /** An unbaked record for a glyph the rasterizer placed at `left`, `top`. */
  const record = (id: number, raster: { left: number; top: number; advance: number }): BmFontChar => ({
    id, x: 0, y: 0, width: 0, height: 0,
    xoffset: raster.left,
    yoffset: font.common.base - raster.top,
    xadvance: raster.advance,
    page: -1,
  });
  const clusters = new Map<string, BmFontChar>();
  const missedClusters = new Set<string>();
  const shaped = new Map<string, BmFontChar | null>();

  /** Whether the face is in `faces`, brought back if it was retired: a retired face that cannot come back measures
   *  what it is asked for and keeps nothing. */
  const live = (): boolean => !face.retired || reenterFace(face);

  const face: Face = {
    family, weight, style, font, clusters, missedClusters, shaped, retired: false, lapsedEnrollment: false,
    requestGlyph(cp: number): BmFontChar {
      if (!live()) return record(cp, r.rasterize(family, weight, style, cp));
      const cached = font.charMap.get(cp);
      if (cached) {
        noteRequest('field');
        if (cached.page === -1) retryStarved(cached);
        return cached;
      }
      const raster = r.rasterize(family, weight, style, cp);
      const char = record(cp, raster);
      font.charMap.set(cp, char);
      font.chars.push(char);
      requestBake(char, raster);
      return char;
    },
    requestCluster(text: string): BmFontChar | null {
      if (!live()) return null;
      const cached = clusters.get(text);
      if (cached) {
        noteRequest('color');
        if (cached.page === -1) retryStarved(cached);
        return cached;
      }
      if (missedClusters.delete(text)) {
        missedClusters.add(text);
        return null;
      }
      const raster = r.rasterizeColor?.(family, weight, style, text) ?? null;
      if (!raster) {
        if (missedClusters.size >= MAX_MISSED_CLUSTERS) missedClusters.delete(missedClusters.values().next().value!);
        missedClusters.add(text);
        return null;
      }
      const char: BmFontChar = { ...record(text.codePointAt(0)!, raster), color: true };
      clusters.set(text, char);
      requestBake(char, raster);
      addSharpSource(char, font.common.base, (size) => r.rasterizeColor?.(family, weight, style, text, size) ?? null);
      return char;
    },
    requestShaped(key: string, d: string): BmFontChar | null {
      if (!live()) return null;
      const cached = shaped.get(key);
      if (cached !== undefined) {
        if (cached) noteRequest('field');
        if (cached?.page === -1) retryStarved(cached);
        return cached;
      }
      const raster = typeof Path2D === 'undefined' ? null : r.rasterizePath?.(d) ?? null;
      const char = raster && record(0, raster);
      shaped.set(key, char);
      if (char && raster) requestBake(char, raster);
      return char;
    },
  };
  measureFace(face);
  if (faces.size >= MAX_DYNAMIC_FACES) dropOldestFace();
  addFace(key, face);
  stopWatchingLoads ??= watchFontLoads(refreshFamilies);
  return face;
}

/** Retire the face used longest ago. Text still holding it keeps a face that works, so nothing lays out again. */
function dropOldestFace(): void {
  const [key, oldest] = faces.entries().next().value!;
  retireFace(key, oldest, 'evicted');
}

/** Read `face`'s metrics off the canvas, and forget the glyphs measured before. */
function measureFace(face: Face): void {
  const { font } = face;
  const metrics = getRasterizer().faceMetrics(face.family, face.weight, face.style);
  font.common.lineHeight = Math.round(metrics.ascent + metrics.descent);
  font.common.base = Math.round(metrics.ascent);
  // Unrounded, unlike `common`: layout places the baseline from these.
  font.faceMetrics = { ascent: metrics.ascent / BAKE_SIZE, descent: metrics.descent / BAKE_SIZE };
  forgetGlyphs(face);
}

/**
 * Measure `family`'s canvas faces again, or every family's when none is named.
 *
 * The tier keeps each face's metrics and each glyph's shape and advance from
 * the first time it is asked. A web font that finishes loading after that is
 * picked up from `document.fonts` without this call; a face the document
 * never announces, one loaded before it was added, needs it.
 */
export function refreshCanvasFont(family?: string): void {
  // Both sides read by the rule the rasterizer writes a family by, so a face is refreshed by the string it was
  // rasterized from and by each name that string denotes.
  refreshFamilies(family === undefined ? null : new Set(familyKeys(family)));
}

function refreshFamilies(keys: ReadonlySet<string> | null): void {
  const dropped = new Set<BmFontChar>();
  let measured = 0;
  for (const face of faces.values()) {
    if (keys && !familyKeys(face.family).some((key) => keys.has(key))) continue;
    collectGlyphs(face, dropped);
    measureFace(face);
    measured++;
  }
  if (measured === 0) return;
  // Their rects stay taken until the pages next fill and are emptied.
  dropBakes(dropped);
  notifyGlyphReady();
}

/** @internal test seam — inject a fake rasterizer (jsdom has no canvas
 *  metrics). Pass null to restore the lazy default. */
export function __setGlyphRasterizerForTests(r: GlyphRasterizer | null): void {
  rasterizer = r;
  noCanvas = false;
}

/** @internal test seam — clear all dynamic-font state. */
export function _resetDynamicFontsForTests(): void {
  canvasFamilies.clear();
  canvasHolds.clear();
  autoEnrolledFamilies.clear();
  faces = new Map();
  retiredFaces = new Map();
  familyFaces = new Map();
  _resetPagesForTests();
  _resetBakeQueueForTests();
  stopWatchingLoads?.();
  stopWatchingLoads = null;
  _clearGlyphReadySubscribers();
  rasterizer = null;
  noCanvas = false;
}
