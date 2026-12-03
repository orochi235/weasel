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

import { OUTLINE_PRECISION, type FaceEmbedding, type OutlineFace, type OutlineParser } from './OutlineFace';
import { checkTableRecords, isDataForkFont, isFontCollection, postScriptNameOf, sfntFromCollection, tableOf } from './sfnt';
import { checkCff } from './cffCheck';
import { checkCmap } from './cmapCheck';
import { isWoff, sfntFromWoff } from './woff';
import { gposPairKerning, type PairKerning } from './gposKerning';
import { faceMetricsFromTables, type FaceMetricTables } from '../faceMetrics';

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

/** A variable font's axis coordinates, by axis tag. */
type Coordinates = Record<string, number>;

/** opentype.js 2's variation support, which its 1.x typings lack. */
interface Variation {
  getTransform(glyph: OpenTypeGlyph, coords: Coordinates): OpenTypeGlyph;
}

type OpenTypeGlyph = ReturnType<OpenTypeFont['glyphs']['get']>;

/**
 * Wrap a parsed opentype.js font, drawn at `instance`'s coordinates when it names one of a variable font's named
 * instances. An instance's outlines and advances (from `HVAR`) follow its coordinates; its kerning and vertical
 * metrics are the default instance's, and it offers no embedding, since the font program a document would embed
 * draws the default.
 *
 * `charToGlyphIndex` reports 0 — `.notdef` — for a codepoint the font does
 * not cover. That is a real glyph (the tofu box) and it renders, so report
 * the miss instead and let the caller's fallback ladder run.
 */
function createOutlineFace(
  font: OpenTypeFont, gpos: PairKerning | null, sfnt: ArrayBuffer, instance: Coordinates | null,
): OutlineFace {
  const variation = (font as OpenTypeFont & { variation?: Variation }).variation;
  // Copied per call: opentype.js pads the tags of the coordinates it is handed in place.
  const glyphAt = (index: number): OpenTypeGlyph => (instance && variation
    ? variation.getTransform(font.glyphs.get(index), { ...instance })
    : font.glyphs.get(index));
  const upem = font.unitsPerEm;
  if (!(Number.isFinite(upem) && upem > 0)) {
    throw new Error(`the font states no usable units per em (${String(upem)}); its head table is missing or damaged`);
  }
  // Typed `any` by the 1.x typings; read through the narrow shape instead.
  const { hhea, post, os2 } = font.tables as Pick<FaceMetricTables, 'hhea' | 'post' | 'os2'>;
  const faceMetrics = faceMetricsFromTables({ unitsPerEm: upem, hhea, post, os2 });
  const ascender = faceMetrics?.ascent ?? font.ascender / upem;
  if (!Number.isFinite(ascender)) throw new Error('the font states no ascent; its hhea and OS/2 tables are missing or damaged');
  const descender = faceMetrics?.descent ?? finiteOr(-font.descender / upem, 0);
  return {
    unitsPerEm: upem,
    ascender,
    ...(faceMetrics ? { faceMetrics } : {}),
    advanceOf(cp: number): number | null {
      const index = font.charToGlyphIndex(String.fromCodePoint(cp));
      if (!index) return null;
      const advance = advanceWidthOf(glyphAt, index);
      return advance === null ? null : advance / upem;
    },
    ...(isSfnt(sfnt) && !instance ? { embedding: () => embeddingOf(font, sfnt, ascender, descender) } : {}),
    kernOf(left: number, right: number): number {
      const l = font.charToGlyphIndex(String.fromCodePoint(left));
      const r = font.charToGlyphIndex(String.fromCodePoint(right));
      if (!l || !r) return 0;
      if (gpos) return gpos(l, r) / upem;
      return font.getKerningValue(font.glyphs.get(l), font.glyphs.get(r)) / upem;
    },
    glyphD(cp: number): string | null {
      const index = font.charToGlyphIndex(String.fromCodePoint(cp));
      if (!index) return null;
      // Unoptimized: opentype.js's optimizer drops a contour's last line when it ends within one *unit* of the
      // start, and at one unit per em that is every last line; a CFF contour, which closes implicitly, loses a vertex.
      const path = glyphAt(index).getPath(0, 0, 1) as unknown as PathData;
      // A damaged CFF charstring reads past its operand stack, and opentype.js writes the coordinates it lacks as NaN.
      if (!path.commands.every(finiteCommand)) throw new Error('its outline holds a coordinate that is not a finite number');
      const d = path.toPathData({ decimalPlaces: OUTLINE_PRECISION, optimize: false, flipY: false });
      // A glyph with no contours (a space) serializes to the empty string.
      return d.length > 0 ? d : null;
    },
  };
}

/** A glyph's advance in font units, or `null` when reading it throws: a CFF glyph's advance comes from parsing its
 *  charstring, and a damaged one costs that glyph alone, as it does for `glyphD`. */
function advanceWidthOf(glyphAt: (index: number) => OpenTypeGlyph, index: number): number | null {
  try {
    return glyphAt(index).advanceWidth ?? 0;
  } catch {
    return null;
  }
}

/** opentype.js 2's `toPathData`, which the 1.x typings declare as taking only a precision. */
interface PathData {
  commands: readonly Record<string, unknown>[];
  toPathData(options: { decimalPlaces: number; optimize: boolean; flipY: boolean }): string;
}

const COORDINATES = ['x', 'y', 'x1', 'y1', 'x2', 'y2'] as const;

/** Every coordinate a path command carries is a finite number. */
function finiteCommand(cmd: Record<string, unknown>): boolean {
  return COORDINATES.every((k) => cmd[k] === undefined || Number.isFinite(cmd[k]));
}

interface EmbedTables {
  os2?: { version?: number; fsType?: number; sCapHeight?: number };
  head?: { xMin: number; yMin: number; xMax: number; yMax: number };
  post?: { italicAngle?: number };
}

/** opentype.js draws a font's `glyf` outlines when it has a `glyf` and `loca` pair, and its `CFF `, else its `CFF2`,
 *  otherwise, whatever its signature says. */
const hasTrueTypeOutlines = (sfnt: ArrayBuffer): boolean => tableOf(sfnt, 'glyf') !== null && tableOf(sfnt, 'loca') !== null;

/** TrueType (`00 01 00 00`, `true`) or CFF (`OTTO`). */
function isSfnt(bytes: ArrayBuffer): boolean {
  if (bytes.byteLength < 4) return false;
  const tag = new DataView(bytes).getUint32(0);
  return tag === 0x00010000 || tag === 0x74727565 || tag === 0x4f54544f;
}

const isWoff2 = (bytes: ArrayBuffer): boolean => bytes.byteLength >= 4 && new DataView(bytes).getUint32(0) === 0x774f4632;

const finiteOr = (n: number | undefined, fallback: number): number => (Number.isFinite(n) ? n! : fallback);

const RESTRICTED = 0x0002;
const NO_SUBSETTING = 0x0100;
const BITMAP_ONLY = 0x0200;
/** Preview & Print, and Editable. */
const LOOSER_THAN_RESTRICTED = 0x0004 | 0x0008;

/**
 * Does `fsType` let the outlines be embedded? An OS/2 version 0–2 font may set several permission bits, and the least
 * restrictive applies; from version 3 they are exclusive, and a font setting Restricted with another reads as Restricted.
 */
function outlinesEmbeddable(os2: EmbedTables['os2']): boolean {
  const fsType = os2?.fsType ?? 0;
  if (fsType & BITMAP_ONLY) return false;
  if (!(fsType & RESTRICTED)) return true;
  return (os2?.version ?? 0) < 3 && (fsType & LOOSER_THAN_RESTRICTED) !== 0;
}

/** `ascent` and `descent` are the face's in ems, `descent` positive below the baseline: the embedding states the
 *  vertical metrics the face sets text by. */
function embeddingOf(font: import('opentype.js').Font, sfnt: ArrayBuffer, ascent: number, descent: number): FaceEmbedding {
  // Typed `any` by the 1.x typings; read through the narrow shape instead.
  const t = font.tables as EmbedTables;
  return {
    sfnt,
    postScriptName: postScriptNameOf(sfnt) ?? '',
    unitsPerEm: font.unitsPerEm,
    outlines: hasTrueTypeOutlines(sfnt) ? 'truetype' : 'cff',
    embeddable: outlinesEmbeddable(t.os2),
    subsettable: ((t.os2?.fsType ?? 0) & NO_SUBSETTING) === 0,
    glyphIndexOf(cp) {
      return font.charToGlyphIndex(String.fromCodePoint(cp)) || null;
    },
    advanceOfGlyph: (gid) => advanceWidthOf((i) => font.glyphs.get(i), gid) ?? 0,
    ascent: ascent * font.unitsPerEm,
    descent: -descent * font.unitsPerEm,
    capHeight: t.os2?.sCapHeight || ascent * font.unitsPerEm,
    italicAngle: t.post?.italicAngle ?? 0,
    bbox: [t.head?.xMin ?? 0, t.head?.yMin ?? 0, t.head?.xMax ?? 0, t.head?.yMax ?? 0],
  };
}

/**
 * Parse font file bytes into a face. Accepts single fonts and collections
 * (`.ttc`, `.dfont`); `postScriptName` picks the member of a collection, and
 * is ignored for a single static font. A collection with no member of that
 * name rejects: its first member is usually Regular, and bold text drawn from
 * it is lighter above the outline threshold than below it. In a variable font
 * it picks a named instance, and one it names none of rejects for the same reason.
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
    if (parsed) {
      assertOpenType2(parsed.glyphs.get(0).getPath(0, 0, 1).constructor);
      parse = (single) => { assertSameFont(parsed, single); return parsed; };
    } else {
      const ns = openTypeModuleOf(await loadOpenType());
      assertOpenType2(ns.Path);
      parse = ns.parse;
    }
    const member = sfntFromCollection(isWoff(bytes) ? await sfntFromWoff(bytes) : bytes, postScriptName);
    if (!member.matched) {
      throw new Error(
        `no member of the font file is named "${postScriptName}" (it holds ${member.names.join(', ')})`);
    }
    const single = member.bytes;
    // The tables the checks below read, and the ones that decide which outlines opentype.js reads.
    checkTableRecords(single, ['cmap', 'CFF ', 'CFF2', 'glyf', 'loca']);
    // opentype.js reads a `CFF ` or `CFF2` table by the version its header names.
    const cff = hasTrueTypeOutlines(single) ? null : tableOf(single, 'CFF ') ?? tableOf(single, 'CFF2');
    if (cff) checkCff(cff);
    const cmap = tableOf(single, 'cmap');
    if (cmap) checkCmap(cmap);
    const font = parse(single);
    const instance = postScriptName !== undefined && tableOf(single, 'fvar')
      ? requireInstanceCoordinates(font, single, postScriptName)
      : null;
    return createOutlineFace(font, gposPairKerning(single), single, instance);
  };
}

/** A name in the language opentype.js keys `en`, else the first it holds. */
const englishOf = (t: Record<string, string> | undefined): string | undefined => t?.en ?? Object.values(t ?? {})[0];

/** Letters and digits only, as a PostScript name derived from other names keeps them. */
const postScriptLetters = (s: string): string => s.replace(/[^A-Za-z0-9]/g, '');

interface FvarInstance {
  name?: Record<string, string>;
  postScriptName?: Record<string, string>;
  coordinates: Coordinates;
}

/**
 * The coordinates of the named instance of a variable font that `postScriptName` names, or `null` when it names the
 * default instance (nameID 6) or the font's outlines do not vary. Throws when it names no instance.
 *
 * An instance is named by its own `postScriptNameID`, by the name Adobe Technical Note 5902 derives (the family
 * prefix, nameID 25 or else the family name, a hyphen and the subfamily, `SFPro-Bold`), or by macOS's form for a font
 * without either (the default's name, an underscore and the subfamily, `Skia-Regular_Bold`).
 */
function requireInstanceCoordinates(font: OpenTypeFont, sfnt: ArrayBuffer, postScriptName: string): Coordinates | null {
  const defaultName = postScriptNameOf(sfnt);
  if (postScriptName === defaultName) return null;
  const tables = font.tables as { fvar?: { instances?: FvarInstance[] } };
  const instances = tables.fvar?.instances ?? [];
  const names = font.names as unknown as Record<string, Record<string, Record<string, string>> | undefined>;
  const prefixName = Object.values(names).map((platform) => englishOf(platform?.[25])).find(Boolean)
    ?? font.getEnglishName('preferredFamily') ?? font.getEnglishName('fontFamily') ?? '';
  const prefix = postScriptLetters(prefixName);
  const namesOf = (i: FvarInstance): string[] => {
    const sub = englishOf(i.name) ?? '';
    return [
      englishOf(i.postScriptName) ?? '',
      `${prefix}-${postScriptLetters(sub)}`,
      defaultName ? `${defaultName}_${sub.trim().split(/\s+/).join('-')}` : '',
    ];
  };
  const found = instances.find((i) => namesOf(i).includes(postScriptName));
  if (!found) {
    const held = instances.map((i) => namesOf(i)[0] || namesOf(i)[1]);
    throw new Error(`"${postScriptName}" names no instance of its variable font (default "${defaultName ?? 'unnamed'}"`
      + `${held.length > 0 ? `; it holds ${held.slice(0, 8).join(', ')}${held.length > 8 ? ', …' : ''}` : ''})`);
  }
  return (font as OpenTypeFont & { variation?: Variation }).variation ? { ...found.coordinates } : null;
}

/** The parser used when a registration supplies none of its own. */
export const openTypeParser: OutlineParser = createOpenTypeParser();

/** @internal Test seam — drop the memoized module so a test can re-import. */
export function _resetOpenTypeModuleForTests(): void {
  modulePromise = null;
}
