/**
 * The outline tier's registry: which faces have real font bytes behind them,
 * and what a given glyph looks like.
 *
 * ### What this tier is for
 *
 * A distance field is a *sampled* representation: the dynamic canvas-SDF tier
 * (`../dynamic/`) reconstructs its field from a 48px raster, so magnifying it
 * past a few times the bake size exposes the raster as contour wobble. Above a
 * size threshold the glyph's outline goes to the path renderer instead, which
 * is exact at every zoom and takes strokes and non-solid fills.
 *
 * Below the threshold the atlas still wins: outlines carry no hinting and no
 * stem darkening, so body text at 12–16px rendered from them looks *worse*
 * than a platform rasterizer that puts stems on the pixel grid.
 *
 * ### Metric neutrality (the load-bearing invariant)
 *
 * This tier replaces how a glyph is *painted*, never where it sits. Advances,
 * kerning, line breaking, and baselines all keep coming from whichever tier
 * resolved the run, so zooming past the threshold cannot reflow text. The cost
 * is that a face whose real advances disagree with the atlas's inherits the
 * atlas's.
 *
 * ### Availability
 *
 * Bytes arrive asynchronously, and in the local case behind a permission the
 * user can refuse, so `glyphOutline` answers `null` until a face is loaded and
 * forever if it failed, and the caller falls back to SDF. A family must never
 * render *nothing* because the outline tier could not get bytes.
 */

import { createReflectable, type Reflection } from '@weasel-js/registry';
import { notifyGlyphReady } from '../glyphReady';
import type { OutlineFace, OutlineParser } from './OutlineFace';
import { normalizeVariant, type FontStyle, type FontVariant } from '../fontStyle';
import { cssString } from '../cssFamily';
import { createOpenTypeParser, openTypeParser } from './opentypeParser';
import { closeContours } from './closeContours';
import { isArrayBuffer, readSource, type OutlineSource } from './readOutlineSource';

export type { OutlineSource } from './readOutlineSource';


/** Options for registering an outline font. */
export interface RegisterFontOutlinesOptions {
  /** Override the default opentype.js parser. Mostly a test seam; also the
   *  hook for a consumer who already has a font parser in their bundle. */
  parser?: OutlineParser;
  /**
   * The font opentype.js already parsed from this registration's bytes, which then are not parsed again: the face,
   * GPOS kerning included, is the one the default parser would build from them. The source must be that one font,
   * not the collection holding it. Not with `parser`.
   */
  parsed?: import('opentype.js').Font;
  /**
   * The `@font-face` `src` that gives DOM text this face — what the text edit
   * overlay sets its glyphs in, so they match the canvas's. Defaults to
   * `url(…)` of a URL source and to the bytes themselves otherwise; a face
   * whose bytes the browser cannot load directly, such as one member of a
   * `.ttc`, names it here instead (`local("Helvetica-Bold")`).
   */
  cssSrc?: string;
}

/** Load state of one registered face. */
export type OutlineStatus = 'idle' | 'loading' | 'ready' | 'failed';

/** One registered outline face and its load state. */
export interface OutlineFaceInfo {
  readonly family: string;
  readonly weight: number;
  readonly style: FontStyle;
  readonly status: OutlineStatus;
}

interface FaceSlot extends OutlineFaceInfo {
  source: OutlineSource;
  cssSrc: string | undefined;
  parser: OutlineParser;
  status: OutlineStatus;
  face: OutlineFace | null;
  /** Memoized `glyphD` answers, including the `null` misses — a codepoint the
   *  face lacks is asked for on every frame that draws it. */
  glyphs: Map<number, string | null>;
  /** The in-flight or settled load, so every caller waiting on it shares one parse. */
  load: Promise<void> | null;
  /** The source's bytes once read, so DOM text asking first and the canvas share one read. Dropped when the load
   *  takes them, which hands DOM text its bytes itself, and when the read fails; held until then, however long. */
  read: Promise<ArrayBuffer> | null;
  /** The load has taken its bytes, so a later read is DOM text's alone and is not kept. */
  readTaken: boolean;
  /** Whether a glyph this face failed to produce has been reported: glyph lookup runs every frame. */
  glyphWarned: boolean;
  /** Settles once a registration replaces or drops this one, so a wait on its load moves on. */
  retired: Promise<void>;
  retire: () => void;
}

/** How many glyphs a face remembers before it forgets its oldest: a CJK face's paths run to kilobytes each. */
const GLYPH_MEMO_LIMIT = 8192;

const slots = createReflectable<FaceSlot>({ name: 'font outlines' });

/** Every registered outline face, keyed `family|weight|style`. */
export const fontOutlineRegistry: Reflection<OutlineFaceInfo> = slots.reflection;

function parserFor({ parser, parsed }: RegisterFontOutlinesOptions): OutlineParser {
  if (parser && parsed) throw new Error('registerFontOutlines takes a parser or a parsed font, not both');
  return parser ?? (parsed ? createOpenTypeParser(undefined, parsed) : openTypeParser);
}

function slotKey(family: string, weight: number, style: FontStyle): string {
  return `${family}|${weight}|${style}`;
}


/**
 * Register font file bytes for one face, so text set in it can render from
 * outlines.
 *
 * When the face also has an SDF tier (a baked atlas or a canvas font), fill
 * takes outlines above `OUTLINE_MIN_SCREEN_PX` on screen and the SDF below it.
 * A face with no other tier (outline-only) draws from outlines at every size,
 * advances and line breaking included. A stroked run takes outlines at any
 * size, because no other tier strokes glyphs: without an outline face for its
 * variant the stroke is not drawn, though the fill still is.
 *
 * Registration is cheap and synchronous: nothing is fetched, and the parser
 * is not even imported, until a frame actually asks for a glyph from this
 * face.
 *
 * The variant must match exactly what the layout tier resolved — this is
 * deliberately *not* a fallback chain. Painting 400-weight outlines at
 * 700-weight advances looks worse than the SDF it replaced; a miss draws from
 * whatever SDF tier the variant has instead.
 *
 * Returns a function that drops this registration again, as
 * {@link unregisterFontOutlines} does, unless a later one replaced it.
 */
export function registerFontOutlines(
  family: string,
  variant: FontVariant,
  source: OutlineSource,
  opts: RegisterFontOutlinesOptions = {},
): () => void {
  return registerOutlineFace(family, variant, source, opts).release;
}

/**
 * {@link registerFontOutlines}, naming the registration it made. A glyph-ready subscriber runs before this returns
 * and may have dropped or replaced it already, so a lookup afterwards can answer with another. In-package only.
 */
export function registerOutlineFace(
  family: string,
  variant: FontVariant,
  source: OutlineSource,
  opts: RegisterFontOutlinesOptions,
): { registration: OutlineFaceInfo; release: () => void } {
  const { weight, style } = normalizeVariant(variant);
  const key = slotKey(family, weight, style);
  const slot: FaceSlot = {
    family, weight, style, source,
    cssSrc: opts.cssSrc,
    parser: parserFor(opts),
    status: 'idle',
    face: null,
    glyphs: new Map(),
    load: null,
    read: null,
    readTaken: false,
    glyphWarned: false,
    retired: Promise.resolve(),
    retire: () => {},
  };
  slot.retired = new Promise<void>((r) => { slot.retire = r; });
  const replaced = slots.get(key);
  replaced?.retire();
  slots.set(key, slot);
  if (replaced) announceRemoved(replaced);
  // Layouts cache which tier each run resolved to and poll `glyphGeneration()`
  // to know when to drop it; a registration that leaves it still is invisible.
  notifyGlyphReady();
  if (isArrayBuffer(source)) announceBytes(slot, source);
  return {
    registration: slot,
    release: () => { if (slots.get(key) === slot && dropSlot(key)) notifyGlyphReady(); },
  };
}

/** Drop a registration. Glyphs already handed out stay valid — they are
 *  plain path data — but nothing further resolves from this face. */
export function unregisterFontOutlines(family: string, variant: FontVariant = {}): void {
  const { weight, style } = normalizeVariant(variant);
  // Only when something was actually dropped: a miss must not invalidate any layout.
  if (dropSlot(slotKey(family, weight, style))) notifyGlyphReady();
}

function dropSlot(key: string): boolean {
  const slot = slots.get(key);
  if (!slot || !slots.delete(key)) return false;
  slot.retire();
  announceRemoved(slot);
  return true;
}

/**
 * Is an outline face registered for this exact variant? Answers `true` while
 * the bytes are still loading; use `outlineStatus` for "can it right now".
 */
export function hasFontOutlines(
  family: string, weight = 400, style: FontStyle = 'normal',
): boolean {
  return slots.has(slotKey(family, weight, style));
}

/** Load state of a registered face; `null` when nothing is registered. */
export function outlineStatus(
  family: string, weight = 400, style: FontStyle = 'normal',
): OutlineStatus | null {
  return slots.get(slotKey(family, weight, style))?.status ?? null;
}

/** Every registered outline face and its load state — the enumeration a
 *  debug overlay or font picker needs, mirroring `listAtlasFonts`. */
export function listFontOutlines(): readonly OutlineFaceInfo[] {
  return slots.entries()
    .map(({ value: { family, weight, style, status } }) => ({ family, weight, style, status }))
    .sort((a, b) => a.family.localeCompare(b.family) || a.weight - b.weight
      || a.style.localeCompare(b.style));
}

/**
 * Em-space SVG path data for one glyph of a registered outline face, or `null`
 * when this tier cannot serve it — no registration, bytes still loading, load
 * failed, no such glyph, or a glyph with no contours.
 *
 * Synchronous and non-throwing: a face that has not been parsed yet starts
 * loading and answers `null` for now, so a renderer can call this every frame
 * and fall through to another text tier until the outline arrives.
 */
export function glyphOutline(
  family: string,
  weight: number,
  style: FontStyle,
  cp: number,
): string | null {
  const slot = slots.get(slotKey(family, weight, style));
  if (!slot) return null;
  if (slot.status === 'idle') {
    void beginLoad(slot);
    return null;
  }
  if (slot.status !== 'ready') return null;

  const cached = slot.glyphs.get(cp);
  if (cached !== undefined) return cached;
  let d: string | null = null;
  try {
    const raw = slot.face!.glyphD(cp);
    d = raw === null ? null : closeContours(raw);
  } catch (err) {
    // A parser that throws on one glyph should cost that glyph, not the face.
    if (!slot.glyphWarned) console.warn(
      `weasel: outline face "${family}" (${weight}/${style}) could not produce a glyph ` +
      `for U+${cp.toString(16).toUpperCase().padStart(4, '0')} — ` +
      `${err instanceof Error ? err.message : String(err)}. Falling back to the SDF tier.`);
    slot.glyphWarned = true;
  }
  if (slot.glyphs.size >= GLYPH_MEMO_LIMIT) slot.glyphs.delete(slot.glyphs.keys().next().value!);
  slot.glyphs.set(cp, d);
  return d;
}

/**
 * Metrics for a registered outline face, or `null` when this tier cannot
 * supply them yet — nothing registered, bytes still loading, or a failed load.
 *
 * The face is the *only* metrics source for a family that has no atlas. A
 * family that has an atlas resolves to the atlas before anything asks here,
 * so registering outlines cannot move text that was already rendering.
 *
 * Starts the load on a first call and answers `null` for now, like
 * `glyphOutline`.
 */
export function outlineFace(
  family: string,
  weight: number,
  style: FontStyle,
): OutlineFace | null {
  const slot = slots.get(slotKey(family, weight, style));
  if (!slot) return null;
  if (slot.status === 'idle') {
    void beginLoad(slot);
    return null;
  }
  return slot.status === 'ready' ? slot.face! : null;
}

/**
 * Load a registered face's bytes now and resolve with its settled status:
 * `'ready'`, `'failed'`, or `null` when nothing is registered for the
 * variant once it settles. Never rejects — a failed load is a status. For a caller that needs
 * the geometry in one go, such as converting text to paths.
 */
export async function loadFontOutlines(
  family: string, variant: FontVariant = {},
): Promise<OutlineStatus | null> {
  const { weight, style } = normalizeVariant(variant);
  const key = slotKey(family, weight, style);
  // A registration replaced while it loaded answers for nothing: wait on whatever holds the variant now.
  for (let slot = slots.get(key); slot; slot = slots.get(key)) {
    if (slot.status === 'ready' || slot.status === 'failed') return slot.status;
    await beginLoad(slot);
    if (slots.get(key) === slot) return slot.status;
  }
  return null;
}

function beginLoad(slot: FaceSlot): Promise<void> {
  if (slot.load) return slot.load;
  slot.status = 'loading';
  // Held before the source runs or anyone hears of it, so one that asks for the face joins this load.
  let follow!: (run: Promise<void>) => void;
  slot.load = Promise.race([new Promise<void>((r) => { follow = r; }), slot.retired]);
  follow(runLoad(slot));
  slots.bump();
  return slot.load;
}

async function runLoad(slot: FaceSlot): Promise<void> {
  const isCurrent = () => slots.get(slotKey(slot.family, slot.weight, slot.style)) === slot;
  try {
    const bytes = await readSlot(slot);
    if (!isCurrent()) return;
    announceBytes(slot, bytes);
    slot.read = null;
    slot.readTaken = true;
    if (!isCurrent()) return;
    const face = await slot.parser(bytes);
    if (!isCurrent()) return;
    slot.face = face;
    slot.status = 'ready';
    slots.bump();
    // The frame that asked for these glyphs has long since drawn, and on a
    // static document nothing else invalidates the canvas.
    notifyGlyphReady();
  } catch (err) {
    if (!isCurrent()) return;
    slot.status = 'failed';
    slots.bump();
    announceRemoved(slot);
    // A layout that found this face still loading deferred its judgment on
    // the family; wake it so it can make one.
    notifyGlyphReady();
    // A slot loads once, so this warns once per registration.
    console.warn(
      `weasel registerFontOutlines("${slot.family}" ${slot.weight}/${slot.style}): ` +
      `${err instanceof Error ? err.message : String(err)}. Text in this face draws from its ` +
      `atlas or canvas face if it has one, and is otherwise set as an unregistered family is.`);
  }
}

/**
 * Where DOM text gets one face, from {@link outlineCssSource}. `registration`
 * is the same object until the face is registered again.
 */
export type OutlineCssSource =
  /** The registration's `cssSrc`, which names what the bytes cannot. */
  | { registration: OutlineFaceInfo; src: string }
  /** A URL source, as `url(…)`: interchangeable with its bytes. */
  | { registration: OutlineFaceInfo; url: string }
  | { registration: OutlineFaceInfo; bytes: () => Promise<ArrayBuffer> };

/**
 * Where DOM text gets this face. `null` when nothing is registered.
 * In-package only.
 */
export function outlineCssSource(
  family: string, weight: number, style: FontStyle,
): OutlineCssSource | null {
  const slot = slots.get(slotKey(family, weight, style));
  if (!slot) return null;
  if (slot.cssSrc !== undefined) return { registration: slot, src: slot.cssSrc };
  if (typeof slot.source === 'string') {
    return { registration: slot, url: `url(${cssString(slot.source)})` };
  }
  return { registration: slot, bytes: () => readSlot(slot) };
}

/** `registration` is the one {@link outlineCssSource} names. */
type BytesListener = (registration: OutlineFaceInfo, bytes: ArrayBuffer) => void;
let bytesListener: BytesListener | null = null;

/**
 * Hear about a face's bytes the moment they are in hand — handed to
 * `registerFontOutlines` directly, or read because the canvas asked for the
 * face. Never earlier: a URL or thunk registration fetches nothing until then.
 * One listener; in-package only.
 */
export function onOutlineBytes(listener: BytesListener): void {
  bytesListener = listener;
}

type RemovedListener = (registration: OutlineFaceInfo) => void;
let removedListener: RemovedListener | null = null;

/**
 * Hear about a registration that can no longer serve its face: unregistered, released, replaced by another for the
 * same variant, or failed to load. One listener; in-package only.
 */
export function onOutlineRemoved(listener: RemovedListener): void {
  removedListener = listener;
}

function announceRemoved(slot: FaceSlot): void {
  try {
    removedListener?.(slot);
  } catch {
    // DOM text falling behind must not cost the canvas its outlines.
  }
}

function announceBytes(slot: FaceSlot, bytes: ArrayBuffer): void {
  // A registration replaced or dropped while its bytes loaded must not hand them to the face that replaced it.
  if (slots.get(slotKey(slot.family, slot.weight, slot.style)) !== slot) return;
  try {
    bytesListener?.(slot, bytes);
  } catch {
    // DOM text falling behind must not cost the canvas its outlines.
  }
}

function readSlot(slot: FaceSlot): Promise<ArrayBuffer> {
  if (slot.readTaken) return readSource(slot.source);
  if (slot.read) return slot.read;
  // Held before the source runs, so one that asks for its own face joins this read.
  let follow!: (bytes: Promise<ArrayBuffer>) => void;
  const read = new Promise<ArrayBuffer>((r) => { follow = r; });
  read.catch(() => { if (slot.read === read) slot.read = null; });
  slot.read = read;
  follow(readSource(slot.source));
  return read;
}

/** @internal Test seam — the registry is module state. */
export function _resetFontOutlinesForTests(): void {
  slots.clear();
}
