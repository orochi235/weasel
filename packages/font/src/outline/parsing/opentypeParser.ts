/**
 * The default `OutlineParser`: opentype.js, loaded on demand.
 *
 * The import is dynamic because opentype.js is ~49 kB gzipped and most
 * consumers render text through a baked atlas and never touch an outline.
 * The other candidate was Typr — smaller, but unmaintained and untyped.
 *
 * `glyph.getPath(0, 0, 1)` already emits exactly what `OutlineFace` promises:
 * font units divided by the em, y flipped to grow downward, and the origin on
 * the baseline at the pen position, so no transform is applied here.
 */

import { finiteOr } from '@weasel-js/registry';
import { OUTLINE_PRECISION, type OutlineFace, type OutlineParser } from './OutlineFace';
import { embeddingOf, hasTrueTypeOutlines, instanceEmbeddingOf, isCuttable } from './faceEmbedding';
import {
  checkTableRecords, isDataForkFont, isFontCollection, tableOf, withTablesHidden,
} from '../container/sfnt';
import { faceNamed } from './namedFace';
import { checkCff } from '../container/cffCheck';
import { checkCmap } from '../container/cmapCheck';
import { isWoff, sfntFromWoff } from '../container/woff';
import { gposPairKerning, legacyPairKerning, type PairKerning } from '../kerning/gposKerning';
import { faceMetricsFromTables, type FaceMetricTables } from '../../faceMetrics';
import { type FontInstance, isDefaultInstance, openInstance } from '../variation/fontInstance';
import { drawOutline, outlineOf, type PathSink } from '../variation/glyphOutline';
import type { GlyfInstance } from '../variation/glyfInstance';
import { type Cff2Outlines, cff2Outlines, cff2TableOf } from '../variation/cff2Outline';
import type { CubicSink } from '../variation/cff2Charstring';
import { withMetricDeltas } from '../variation/metricDeltas';
import { longMetrics } from '../variation/advances';
import { requiredSubstitution } from '../variation/requiredSubstitution';

type OpenType = typeof import('opentype.js');
type OpenTypeFont = import('opentype.js').Font;

let modulePromise: Promise<OpenType> | null = null;

/** Load (once) and cache the parser module. An import that fails is
 *  dropped, so the next face to load imports it again. */
function loadOpenType(): Promise<OpenType> {
  if (modulePromise) return modulePromise;
  const load = import('opentype.js');
  load.catch(() => { if (modulePromise === load) modulePromise = null; });
  modulePromise = load;
  return load;
}

/**
 * The opentype.js module whatever loaded it: `import * as opentype from 'opentype.js'` passes straight through
 * here, and `openTypeModuleOf(opentype).parse` is then callable in a bundler and in Node alike.
 *
 * opentype.js 2.0 publishes ESM under `module` and a UMD bundle under `main`. Only a bundler reads `module`; Node
 * takes the UMD one, whose named exports it cannot detect, so `ns.parse` is `undefined` there and everything sits
 * under the interop `default`.
 */
export function openTypeModuleOf<T extends object>(ns: T): T {
  return (ns as T & { default?: T }).default ?? ns;
}

/**
 * Throws unless `Path` is opentype.js 2's, whose `toPathData` reads the options object `glyphD` passes.
 * 1.x takes a bare precision and formats every coordinate to a whole em, so each glyph would come
 * out a box with nothing to say so; a broken install that resolved a hoisted 1.x copy did that.
 */
function assertOpenType2(PathClass: unknown): void {
  const Path = PathClass as new () => PathData & { moveTo(x: number, y: number): void };
  const probe = new Path();
  probe.moveTo(0.25, 0.5);
  const d = probe.toPathData({ decimalPlaces: 2, optimize: false, flipY: false });
  if (d !== 'M0.25 0.50') {
    throw new Error(`the opentype.js this resolved is older than 2 (its toPathData wrote "${d}" for "M0.25 0.50"); `
      + '@weasel-js/font needs opentype.js 2, so check which copy the install resolves');
  }
}

/** The `Path` of the opentype.js that parsed `font`, reached through a blank glyph: a glyph of the font's own may be
 *  damaged, and throw when drawn. */
function pathClassOf(font: OpenTypeFont): unknown {
  const Glyph = font.glyphs.get(0).constructor as new (options: object) => OpenTypeGlyph;
  return new Glyph({}).getPath(0, 0, 1).constructor;
}

/** Throws unless `parsed` states the units per em and glyph count the `head` and `maxp` tables of `sfnt` do. */
function assertSameFont(parsed: OpenTypeFont, sfnt: ArrayBuffer): void {
  const head = tableOf(sfnt, 'head');
  const maxp = tableOf(sfnt, 'maxp');
  const upem = head && head.byteLength >= 20 ? head.getUint16(18) : null;
  const glyphs = maxp && maxp.byteLength >= 6 ? maxp.getUint16(4) : null;
  if (upem !== parsed.unitsPerEm || glyphs !== parsed.numGlyphs) {
    throw new Error(`the parsed font (${parsed.unitsPerEm} units per em, ${parsed.numGlyphs} glyphs) was not parsed `
      + `from these bytes (${upem ?? 'no'} units per em, ${glyphs ?? 'no'} glyphs)`);
  }
}

type OpenTypeGlyph = ReturnType<OpenTypeFont['glyphs']['get']>;

/**
 * Wrap a parsed opentype.js font, drawn at `instance`'s coordinates when it is one of a variable font's named
 * instances; the one at the font's defaults, whatever name asked for it, is `null`, the font as stored. An instance's
 * outlines, advances, GPOS kerning, and font-wide metrics follow its coordinates, and its embedding is the font cut to
 * them. One whose outlines are `CFF2` offers no embedding: the program a document would embed draws the default instance.
 *
 * A code point's glyph is its `cmap` glyph after `GSUB`'s required variation feature, `rvrn`, at the instance's
 * coordinates, as a shaper would draw it; no other feature applies.
 *
 * `charToGlyphIndex` reports 0 — `.notdef` — for a codepoint the font does
 * not cover. That is a real glyph (the tofu box) and it renders, so report
 * the miss instead and let the caller's fallback ladder run.
 */
function createOutlineFace(
  font: OpenTypeFont, kern: PairKerning, sfnt: ArrayBuffer, instance: FontInstance | null, Path: PathClass,
  cff2: Cff2Outlines | null,
): OutlineFace {
  const upem = font.unitsPerEm;
  if (!(Number.isFinite(upem) && upem > 0)) {
    throw new Error(`the font states no usable units per em (${String(upem)}); its head table is missing or damaged`);
  }
  // Typed `any` by the 1.x typings; read through the narrow shape instead.
  const { hhea, post, os2 } = font.tables as Pick<FaceMetricTables, 'hhea' | 'post' | 'os2'>;
  const deltas = instance?.metrics ?? [];
  const faceMetrics = faceMetricsFromTables({
    unitsPerEm: upem, hhea, post: withMetricDeltas(post, 'post', deltas), os2: withMetricDeltas(os2, 'OS/2', deltas),
  });
  const ascender = faceMetrics?.ascent ?? font.ascender / upem;
  if (!Number.isFinite(ascender)) throw new Error('the font states no ascent; its hhea and OS/2 tables are missing or damaged');
  const descender = faceMetrics?.descent ?? finiteOr(-font.descender / upem, 0);
  // Every reader of a glyph takes it through here, so the outline, the advance, kerning and the embedding agree.
  const required = requiredSubstitution(sfnt, instance?.normalized);
  const glyphIndexOf = (cp: number): number | null => {
    const gid = font.charToGlyphIndex(String.fromCodePoint(cp));
    return (gid && required ? required(gid) : gid) || null;
  };
  const stored = longMetrics(sfnt, 'hmtx', 'hhea');
  const advanceOf = (index: number): number | null => (instance ? instance.advanceOf(index)
    : stored ? stored(index)?.advance ?? null : advanceWidthOf(font, index));
  const glyphPath = (index: number): PathData => {
    const path = instance?.glyf ? glyfPath(instance.glyf, index, upem, Path)
      : cff2 ? cff2Path(cff2, index, upem, Path) : emPath(font.glyphs.get(index));
    // A damaged CFF charstring can leave coordinates missing from its operand stack.
    if (!path.commands.every(finiteCommand)) throw new Error('its outline holds a coordinate that is not a finite number');
    return path;
  };
  const embedded = {
    unitsPerEm: upem, tables: font.tables as unknown, ascent: ascender, descent: descender, glyphIndexOf,
    advanceOfGlyph: (gid: number) => advanceOf(gid) ?? 0,
    glyphHeight: (gid: number) => glyphHeight(glyphPath, gid, upem),
  };
  const embedding = !isSfnt(sfnt) ? null
    : !instance ? () => embeddingOf(embedded, sfnt)
      : isCuttable(sfnt, instance) ? () => instanceEmbeddingOf(embedded, sfnt, instance) : null;
  return {
    unitsPerEm: upem,
    ascender,
    ...(faceMetrics ? { faceMetrics } : {}),
    advanceOf(cp: number): number | null {
      const index = glyphIndexOf(cp);
      if (!index) return null;
      const advance = advanceOf(index);
      return advance === null ? null : advance / upem;
    },
    ...(embedding ? { embedding } : {}),
    kernOf(left: number, right: number): number {
      const l = glyphIndexOf(left);
      const r = glyphIndexOf(right);
      return l && r ? kern(l, r, left, right) / upem : 0;
    },
    glyphD(cp: number): string | null {
      const index = glyphIndexOf(cp);
      if (!index) return null;
      // Unoptimized: opentype.js's optimizer drops a contour's last line when it ends within one *unit* of the
      // start, and at one unit per em that is every last line; a CFF contour, which closes implicitly, loses a vertex.
      const d = glyphPath(index).toPathData({ decimalPlaces: OUTLINE_PRECISION, optimize: false, flipY: false });
      // A glyph with no contours (a space) serializes to the empty string.
      return d.length > 0 ? d : null;
    },
  };
}

function glyphHeight(pathOf: (gid: number) => PathData, gid: number, upem: number): number | null {
  try {
    const path = pathOf(gid);
    if (!path.commands.some(({ type }) => type === 'L' || type === 'Q' || type === 'C')) return null;
    return -path.getBoundingBox().y1 * upem;
  } catch {
    return null;
  }
}

/** A glyph's advance in font units as opentype.js states it, for a font with no `hmtx` to read it from; `null` when
 *  reading it throws: opentype.js takes a CFF glyph's advance from its charstring, and a damaged one costs that glyph
 *  alone, as it does for `glyphD`. */
function advanceWidthOf(font: OpenTypeFont, index: number): number | null {
  try {
    return font.glyphs.get(index).advanceWidth ?? 0;
  } catch {
    return null;
  }
}

/** opentype.js 2's `toPathData`, which the 1.x typings declare as taking only a precision. */
interface PathData {
  commands: readonly Record<string, unknown>[];
  getBoundingBox(): { y1: number };
  toPathData(options: { decimalPlaces: number; optimize: boolean; flipY: boolean }): string;
}

/** opentype.js 2's `Path`. */
type PathClass = new () => PathData & PathSink & CubicSink;

const emPath = (glyph: OpenTypeGlyph): PathData => glyph.getPath(0, 0, 1) as unknown as PathData;

/**
 * A glyph's em-space path at a `glyf` instance, varied here: opentype.js drops every region's change to a composite's
 * offsets but the last, and rounds each point once a region.
 */
function glyfPath(glyf: GlyfInstance, index: number, upem: number, Path: PathClass): PathData {
  const points = outlineOf(glyf, index);
  if (!points) throw new Error('its outline, or that of a glyph it is built from, cannot be read');
  const path = new Path();
  drawOutline(points, 1 / upem, path);
  return path;
}

/** A `CFF2` glyph's em-space path, at the default instance or a named one alike: opentype.js would blend it from user
 *  coordinates it normalizes itself, with state the parsed font and its glyphs share between faces. */
function cff2Path(cff2: Cff2Outlines, index: number, upem: number, Path: PathClass): PathData {
  const path = new Path();
  cff2.draw(index, 1 / upem, path);
  return path;
}

const COORDINATES = ['x', 'y', 'x1', 'y1', 'x2', 'y2'] as const;

/** Every coordinate a path command carries is a finite number. */
function finiteCommand(cmd: Record<string, unknown>): boolean {
  return COORDINATES.every((k) => cmd[k] === undefined || Number.isFinite(cmd[k]));
}

/** TrueType (`00 01 00 00`, `true`) or CFF (`OTTO`). */
function isSfnt(bytes: ArrayBuffer): boolean {
  if (bytes.byteLength < 4) return false;
  const tag = new DataView(bytes).getUint32(0);
  return tag === 0x00010000 || tag === 0x74727565 || tag === 0x4f54544f;
}

const isWoff2 = (bytes: ArrayBuffer): boolean => bytes.byteLength >= 4 && new DataView(bytes).getUint32(0) === 0x774f4632;

/**
 * Parse font file bytes into a face. Accepts single fonts and collections
 * (`.ttc`, `.dfont`); `postScriptName` picks the member of a collection, or a
 * named instance of a variable font, whether that is the file or a member of
 * it, and is ignored for a single static font. A file with no face of that
 * name rejects: its first is usually Regular, and bold text drawn from it is
 * lighter above the outline threshold than below it.
 *
 * With `parsed`, the bytes are the ones that font was parsed from, and nothing parses them again: the face is built
 * from `parsed`, with the GPOS kerning and the checks a parse of those bytes gets. The bytes must be one font, not a
 * collection, and must agree with `parsed` on its units per em and glyph count.
 */
export function createOpenTypeParser(postScriptName?: string, parsed?: OpenTypeFont): OutlineParser {
  return async (bytes: ArrayBuffer): Promise<OutlineFace> => {
    if (isWoff2(bytes)) {
      throw new Error('the file is WOFF2, whose compression the outline parser cannot read; '
        + 'register the face\'s TTF, OTF or WOFF file instead');
    }
    if (parsed && (isFontCollection(bytes) || isDataForkFont(bytes))) {
      throw new Error('a font registered already parsed needs the bytes of that one font, not of the collection '
        + 'holding it; pass sfntFromCollection(bytes, name).bytes');
    }
    let parse: (single: ArrayBuffer) => OpenTypeFont;
    let Path: unknown;
    if (parsed) {
      Path = pathClassOf(parsed);
      parse = (single) => { assertSameFont(parsed, single); return parsed; };
    } else {
      const ns = openTypeModuleOf(await loadOpenType());
      Path = ns.Path;
      parse = (single) => ns.parse(withTablesHidden(single, UNREAD_VARIATION_TABLES));
    }
    assertOpenType2(Path);
    const { bytes: single, coordinates, subfamilyNameID } = faceNamed(isWoff(bytes) ? await sfntFromWoff(bytes) : bytes, postScriptName);
    // The tables the checks below read, and the ones that decide which outlines opentype.js reads.
    checkTableRecords(single, ['cmap', 'CFF ', 'CFF2', 'glyf', 'loca']);
    // opentype.js reads a `CFF ` or `CFF2` table by the version its header names.
    const cff = hasTrueTypeOutlines(single) ? null : tableOf(single, 'CFF ') ?? tableOf(single, 'CFF2');
    if (cff) checkCff(cff);
    const cmap = tableOf(single, 'cmap');
    if (cmap) checkCmap(cmap);
    const font = parse(single);
    const named = coordinates && openInstance(single, coordinates, postScriptName!, subfamilyNameID);
    const instance = named && isDefaultInstance(named) ? null : named;
    const kern = gposPairKerning(single, instance?.valueDelta, instance?.normalized) ?? legacyPairKerning(font);
    const cff2Table = cff && cff2TableOf(single);
    const cff2 = cff2Table ? cff2Outlines(cff2Table, instance?.normalized) : null;
    return createOutlineFace(font, kern, single, instance, Path as PathClass, cff2);
  };
}

/**
 * The variation tables opentype.js is not shown. It parses each whole, refusing the font when one is damaged, and the
 * face reads what it needs of them itself, a `CFF2` font's outlines included.
 */
const UNREAD_VARIATION_TABLES = ['gvar', 'cvar', 'HVAR', 'STAT', 'avar'];

/** The parser used when a registration supplies none of its own. */
export const openTypeParser: OutlineParser = createOpenTypeParser();

/** @internal Test seam — drop the memoized module so a test can re-import. */
export function _resetOpenTypeModuleForTests(): void {
  modulePromise = null;
}
