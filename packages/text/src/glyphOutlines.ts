/**
 * The per-glyph half of text-as-geometry, shared by `textToPath` and
 * `textClusters`: checking a run's face can give outlines, finding a placed
 * glyph's outline, and setting it where the renderer's outline tier puts it.
 */
import { fillHasInk, paintKey, strokeKey, type Stroke, type Fill } from '@weasel-js/paint';
import { loadFontOutlines, outlineStatus, cachedFontVariant, isFontPending, type FontStyle } from '@weasel-js/font';
import { pathFromD, pathSignedArea, reversePath, transformPath, type Affine, type PolygonPath } from '@weasel-js/geom';
import type { PlacedGlyph } from './layout/layoutRuns';
import { isHardLineBreak } from './layout/lineBreak/lineBreaks';
import { hasGlyphQuad } from './layout/glyphQuads';
import { faceOutlineD } from './layout/paintRuns';
import type { ResolvedRun } from './runs/resolveRuns';
import { glyphTurn } from './glyphTurn';
import { SYNTHETIC_ITALIC_RADIANS } from './syntheticItalic';
import { emboldenGlyph } from './syntheticBold';

/**
 * Why a text node has no outline geometry to give:
 *
 * - `'no-outlines'` — the face that serves it has no outlines registered
 *   (`registerFontOutlines`), so there is no geometry to read.
 * - `'outlines-loading'` — registered but not parsed yet. `loadTextOutlines`
 *   waits for it; the call has already started the load.
 * - `'outlines-failed'` — registered, and the bytes did not load or parse.
 * - `'color-glyph'` — the text holds an emoji, which is a picture in its own
 *   colors with no outline. Nothing a caller registers changes that.
 */
export type TextOutlinesFailure =
  | 'no-outlines'
  | 'color-glyph'
  | 'outlines-loading'
  | 'outlines-failed';

/** Thrown by `textToPath`, `textToPathsByPaint` and `textClusters` when some
 *  run of the text has no outline geometry. Names the run's requested face and
 *  the function that was asked. */
export class TextOutlinesError extends Error {
  readonly reason: TextOutlinesFailure;
  readonly family: string;
  readonly weight: number;
  readonly style: FontStyle;

  constructor(
    reason: TextOutlinesFailure, family: string, weight: number, style: FontStyle, detail: string,
    caller = 'textToPath',
  ) {
    super(`${caller}: "${family}" ${weight}/${style} — ${detail}`);
    this.name = 'TextOutlinesError';
    this.reason = reason;
    this.family = family;
    this.weight = weight;
    this.style = style;
  }
}

type RunFace = ReturnType<typeof cachedFontVariant>;

function hasMetrics(face: RunFace): boolean {
  return !!(face.entry || face.dynamicFace || face.outlineFace);
}

export function runFaceIsPending(run: ResolvedRun, face: RunFace): boolean {
  return !hasMetrics(face) && (face.awaiting !== undefined
    || isFontPending(run.fontFamily, run.fontWeight, run.fontStyle));
}

function assertAtlasReady(run: ResolvedRun, face: RunFace, caller: string): void {
  if (!runFaceIsPending(run, face)) return;
  const { family, weight, style } = face.awaiting ?? face.resolved;
  const status = outlineStatus(family, weight, style);
  if (status === 'idle' || status === 'loading') {
    void loadFontOutlines(family, { weight, style });
    throw new TextOutlinesError('outlines-loading', run.fontFamily, run.fontWeight, run.fontStyle,
      'its outlines have not loaded yet; await loadTextOutlines first.', caller);
  }
  throw new TextOutlinesError('outlines-loading', run.fontFamily, run.fontWeight, run.fontStyle,
    'its atlas is still loading; await loadTextOutlines first.', caller);
}

function hasFilledDecoration(run: ResolvedRun): boolean {
  return (run.underline || run.strikethrough || run.overline) && fillHasInk(run.fill);
}

function canInk(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const cp = text.charCodeAt(i);
    if (cp !== 0x20 && cp !== 0x09 && !isHardLineBreak(cp)) return true;
  }
  return false;
}

/** Whether `run` might put down ink, before layout says: a filled decoration rule, or a character other than
 *  a space, a tab or a hard break. Only layout settles it: a soft hyphen draws only where a line wraps at it,
 *  and a face may draw nothing for a no-break space. */
export function runMayInk(run: ResolvedRun): boolean {
  return run.text.length > 0 && (hasFilledDecoration(run) || canInk(run.text));
}

/** Whether a face can measure `run` now: layout drops a run it cannot measure, line breaks and all. */
export function runHasMetrics(run: ResolvedRun): boolean {
  return hasMetrics(cachedFontVariant(run.fontFamily, run.fontWeight, run.fontStyle));
}

/** Checks a run's outlines, or only its metrics when establishing the first line. */
export function assertOutlinable(run: ResolvedRun, caller: string, metricsOnly = false): void {
  const { fontFamily, fontWeight, fontStyle } = run;
  const fail = (reason: TextOutlinesFailure, detail: string): never => {
    throw new TextOutlinesError(reason, fontFamily, fontWeight, fontStyle, detail, caller);
  };
  const r = cachedFontVariant(fontFamily, fontWeight, fontStyle);
  if (metricsOnly && hasMetrics(r)) return;
  assertAtlasReady(run, r, caller);
  const requested = outlineStatus(fontFamily, fontWeight, fontStyle);
  if (requested === 'idle' || requested === 'loading') {
    void loadFontOutlines(fontFamily, { weight: fontWeight, style: fontStyle });
    fail('outlines-loading', 'its outlines have not loaded yet; await loadTextOutlines first.');
  }
  if (r.source === 'outline') return;
  // A substitute still loading serves the run once it lands.
  const { family, weight, style } = r.awaiting ?? r.resolved;
  const status = outlineStatus(family, weight, style);
  if (status === null && requested === 'failed') {
    fail('outlines-failed', 'the outlines registered for it failed to load; the console has the reason. '
      + 'Register a source that loads.');
  }
  if (status === null) {
    fail('no-outlines', `served by ${family} ${weight}/${style}, which has no outlines ` +
      'registered. Call registerFontOutlines for it.');
  }
  if (status === 'idle' || status === 'loading') {
    void loadFontOutlines(family, { weight, style });
    fail('outlines-loading', `the outlines of ${family} ${weight}/${style} have not loaded yet; ` +
      'await loadTextOutlines first.');
  }
  if (status === 'failed') {
    fail('outlines-failed', `the outlines registered for ${family} ${weight}/${style} failed to load; ` +
      'the console has the reason. Register a source that loads.');
  }
  if (!hasMetrics(r)) fail('no-outlines', 'no font face can measure this run.');
}

/** Before layout: checks every run of `runs` with text has metrics, since layout drops a run it cannot
 *  measure whole, line breaks included. */
export function assertRunsMeasurable(runs: readonly ResolvedRun[], caller: string): void {
  for (const run of runs) if (run.text.length > 0) assertOutlinable(run, caller, true);
}

/** Whether `g`, in a cell that draws ink, is a glyph that really draws: its face has its outline, an atlas
 *  quad, or a bake still to land. A blank glyph, such as a face's no-break space, does not. */
function glyphDraws(g: PlacedGlyph): boolean {
  return faceOutlineD(g) !== null || hasGlyphQuad(g) || bakePending(g);
}

/** After layout: checks the outlines of every run with a glyph on `lines` that really draws, color glyphs
 *  aside, which no outline stands for. */
export function assertDrawnRunsOutlinable(
  runs: readonly ResolvedRun[],
  lines: readonly { glyphs: readonly PlacedGlyph[]; cells: readonly { drawsInk: boolean }[] }[],
  caller: string,
): void {
  const checked = new Set<number>();
  for (const line of lines) {
    for (const g of line.glyphs) {
      if (checked.has(g.run) || g.glyph?.color || !line.cells[g.cell]!.drawsInk || !glyphDraws(g)) continue;
      checked.add(g.run);
      assertOutlinable(runs[g.run]!, caller);
    }
  }
}

/** The distinct paints `runs` wear, keyed on fill and stroke together, in the
 *  order they first appear; which of them each run's glyphs wear; and which its
 *  decoration rules wear, the run's fill alone as the renderer draws a rule, or
 *  -1 for an undecorated or unfilled run, whose rules draw nothing. */
export function paintsOf(runs: readonly ResolvedRun[]): {
  paints: { fill: Fill | null; stroke?: Stroke }[];
  paintOf: number[];
  ruleOf: number[];
} {
  const paints: { fill: Fill | null; stroke?: Stroke }[] = [];
  const indexOf = new Map<string, number>();
  const paintFor = (fill: Fill | null, stroke: Stroke | undefined): number => {
    const key = `${paintKey(fill?.paint)}|${strokeKey(stroke)}`;
    let i = indexOf.get(key);
    if (i === undefined) {
      i = paints.length;
      indexOf.set(key, i);
      paints.push(stroke !== undefined ? { fill, stroke } : { fill });
    }
    return i;
  };
  const ruleOf: number[] = [];
  const paintOf = runs.map((run): number => {
    const i = paintFor(run.fill, run.stroke);
    ruleOf.push(hasFilledDecoration(run) ? paintFor(run.fill, undefined) : -1);
    return i;
  });
  return { paints, paintOf, ruleOf };
}

// Em-space glyph geometry, wound one way, keyed by the outline data itself so a
// re-registered face cannot serve stale geometry. The cap bounds a document
// that cycles through many faces.
const EM_CACHE_LIMIT = 4096;
const emCache = new Map<string, PolygonPath>();

/** A glyph's em-space path, wound positive so glyphs from faces that disagree
 *  on winding — TrueType against CFF — still fill their overlaps under
 *  `'nonzero'`, and so do the decoration rules drawn across them. */
function emGlyph(d: string): PolygonPath {
  let p = emCache.get(d);
  if (p) return p;
  p = pathFromD(d);
  if (pathSignedArea(p) < 0) p = reversePath(p);
  if (emCache.size >= EM_CACHE_LIMIT) emCache.clear();
  emCache.set(d, p);
  return p;
}

/**
 * The outline of `g`, a glyph that is not a color glyph, with its pen at
 * `(g.x + dx, g.baselineY + dy)`; `null` for a slot with nothing to draw.
 * When a fallback face with no outlines drew it, which the per-run check
 * never saw, throws for `caller` — or, with `blankFallback`, returns `null`.
 */
export function placedGlyphOutline(
  g: PlacedGlyph, dx: number, dy: number, caller: string, blankFallback = false,
): PolygonPath | null {
  const d = faceOutlineD(g);
  if (d === null) {
    if (!blankFallback && (hasGlyphQuad(g) || bakePending(g))) throw fallbackOutlineError(g, caller);
    return null;
  }
  return glyphOutlineAt(d, g, dx, dy);
}

/** Why the fallback face that drew `g` gives no outline for it, read from that face's registered outlines. */
function fallbackOutlineError(g: PlacedGlyph, caller: string): TextOutlinesError {
  const { family, weight, style } = g.resolved.resolved;
  const error = (reason: TextOutlinesFailure, detail: string): TextOutlinesError => new TextOutlinesError(
    reason, family, weight, style,
    `some of the text's characters are drawn by the fallback face ${family} ${weight}/${style}, ${detail}`, caller,
  );
  const status = outlineStatus(family, weight, style);
  if (status === 'idle' || status === 'loading') {
    void loadFontOutlines(family, { weight, style });
    return error('outlines-loading', 'whose outlines have not loaded yet; await loadFontOutlines for it first.');
  }
  if (status === 'failed') {
    return error('outlines-failed', 'whose registered outlines failed to load; the console has the reason. '
      + 'Register a source that loads.');
  }
  if (status === 'ready') return error('no-outlines', 'whose registered outlines have none for them.');
  return error('no-outlines', 'which has no outlines registered. Call registerFontOutlines for it.');
}

/** Whether `g` is a glyph the canvas tier has measured and not yet baked, so has no quad yet but will. */
function bakePending(g: PlacedGlyph): boolean {
  return g.font !== null && g.glyph !== null && g.glyph.page < 0;
}

/**
 * `d`, the em-space outline data of `g`'s glyph, set where the renderer's
 * outline tier draws it: wound positive, grown for synthetic bold, sheared
 * for synthetic italic, turned by `g.rotate`, at the pen `(g.x + dx, g.baselineY + dy)`. For a
 * caller reading `d` from a source of its own rather than the registered face.
 */
export function glyphOutlineAt(d: string, g: PlacedGlyph, dx: number, dy: number): PolygonPath {
  const s = g.fontSize;
  const shear = g.resolved.synthetic.italic ? Math.tan(SYNTHETIC_ITALIC_RADIANS) : 0;
  // The renderer's placement (`mergeGlyphMeshes`): x = pen + (ex - ey·shear)·s,
  // then the glyph's turn about the pen.
  const [cos, sin] = glyphTurn(g.rotate);
  const m: Affine = [
    cos * s, sin * s, -(cos * shear + sin) * s, (cos - sin * shear) * s, g.x + dx, g.baselineY + dy,
  ];
  return transformPath(emboldenGlyph(emGlyph(d), d, g.resolved), m) as PolygonPath;
}

/** The `'color-glyph'` {@link TextOutlinesError} for a glyph of `run`, thrown by `caller`. */
export function colorGlyphError(run: ResolvedRun, caller: string): TextOutlinesError {
  return new TextOutlinesError('color-glyph', run.fontFamily, run.fontWeight, run.fontStyle,
    'the text holds an emoji, which is drawn in its own colors and has no outline.', caller);
}
