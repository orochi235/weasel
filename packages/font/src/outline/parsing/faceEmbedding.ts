/** What the default parser's faces give a document that embeds them. */

import type { FaceEmbedding } from './OutlineFace';
import { postScriptNameOf, tableOf } from '../container/sfnt';
import type { FontInstance } from '../variation/fontInstance';
import { withMetricDeltas } from '../variation/metricDeltas';
import { isCuttable, staticFont } from '../variation/staticFont';

export { isCuttable };

/** The fields of opentype.js's parsed tables an embedding states. */
interface EmbedTables {
  os2?: { version?: number; fsType?: number; sCapHeight?: number };
  head?: { xMin: number; yMin: number; xMax: number; yMax: number };
  post?: { italicAngle?: number };
}

/** The face an embedding is of. Vertical metrics are its own, in ems, `descent` positive below the baseline: the
 *  embedding states the ones the face sets text by. */
interface EmbeddedFace {
  unitsPerEm: number;
  tables: unknown;
  ascent: number;
  descent: number;
  glyphIndexOf(cp: number): number | null;
  /** In font units. */
  advanceOfGlyph(gid: number): number;
  glyphHeight(gid: number): number | null;
}

const RESTRICTED = 0x0002;
const NO_SUBSETTING = 0x0100;
const BITMAP_ONLY = 0x0200;
/** Preview & Print, and Editable. */
const LOOSER_THAN_RESTRICTED = 0x0004 | 0x0008;

/** opentype.js draws a font's `glyf` outlines when it has a `glyf` and `loca` pair, and its `CFF `, else its `CFF2`,
 *  otherwise, whatever its signature says. */
export const hasTrueTypeOutlines = (sfnt: ArrayBuffer): boolean => tableOf(sfnt, 'glyf') !== null && tableOf(sfnt, 'loca') !== null;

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

/** The embedding of `face`, drawn from the single font `sfnt`. */
export function embeddingOf(face: EmbeddedFace, sfnt: ArrayBuffer): FaceEmbedding {
  const t = face.tables as EmbedTables;
  const upem = face.unitsPerEm;
  return {
    sfnt,
    postScriptName: postScriptNameOf(sfnt) ?? '',
    unitsPerEm: upem,
    outlines: hasTrueTypeOutlines(sfnt) ? 'truetype' : 'cff',
    embeddable: outlinesEmbeddable(t.os2),
    subsettable: ((t.os2?.fsType ?? 0) & NO_SUBSETTING) === 0,
    glyphIndexOf: face.glyphIndexOf,
    advanceOfGlyph: face.advanceOfGlyph,
    ascent: face.ascent * upem,
    descent: -face.descent * upem,
    capHeight: t.os2?.sCapHeight || (measuredCapHeight(face) ?? face.ascent * upem),
    italicAngle: t.post?.italicAngle ?? 0,
    bbox: [t.head?.xMin ?? 0, t.head?.yMin ?? 0, t.head?.xMax ?? 0, t.head?.yMax ?? 0],
  };
}

function measuredCapHeight(face: EmbeddedFace): number | null {
  const capitalH = face.glyphIndexOf(0x48);
  return capitalH === null ? null : face.glyphHeight(capitalH);
}

/** The embedding of `face`, which is `instance` of the variable font `sfnt`: the font cut to it, which it must be
 *  possible to do ({@link isCuttable}). */
export function instanceEmbeddingOf(face: EmbeddedFace, sfnt: ArrayBuffer, instance: FontInstance): FaceEmbedding {
  const cut = staticFont(sfnt, instance);
  const head = tableOf(cut, 'head')!;
  const slant = instance.coordinates.slnt;
  const { os2, post } = face.tables as EmbedTables;
  const tables: EmbedTables = {
    os2: withMetricDeltas(os2, 'OS/2', instance.metrics),
    post: slant === undefined ? post : { italicAngle: slant },
    head: { xMin: head.getInt16(36), yMin: head.getInt16(38), xMax: head.getInt16(40), yMax: head.getInt16(42) },
  };
  return { ...embeddingOf({ ...face, tables }, cut), postScriptName: instance.postScriptName };
}
