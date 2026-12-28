/**
 * A variable TrueType font cut to one instance: a static font whose outlines, metrics, kerning and control values are
 * the instance's, with nothing left that varies.
 */

import { tableOf } from '../sfnt';
import { copyTables, writeSfnt } from '../writeSfnt';
import { longMetrics, variationMetrics } from './advances';
import { withFeaturesAt } from './featureVariations';
import type { FontInstance } from './fontInstance';
import { type Bounds, type Glyph, writeGlyph } from './glyf';
import { glyfInstance } from './glyfInstance';
import { boundsOf, outlineOf } from './glyphOutline';
import { settleColor } from './staticColor';
import { settleGdef, settleGpos } from './staticLayout';
import { cvarDeltas } from './tupleVariations';

/** The variation tables, the ones that describe the axes or cache the default instance's hinted widths, and the
 *  signature, which no longer holds. */
const DROPPED = ['fvar', 'avar', 'gvar', 'cvar', 'HVAR', 'VVAR', 'MVAR', 'STAT', 'hdmx', 'VDMX', 'LTSH', 'DSIG'];

/** Deltas and points past this many, over the whole font, are damage: glyphs laid over each other to be read again and
 *  again. The glyphs left then are empty. */
const MAX_WORK = 1 << 29;

/** The tables a cut font cannot do without, and how long each is at least. */
const REQUIRED = [['head', 54], ['hhea', 36], ['maxp', 6], ['hmtx', 4]] as const;

/** `usWidthClass` 1 to 9, by the percentage of normal width each stands for. */
const WIDTHS = [50, 62.5, 75, 87.5, 100, 112.5, 125, 150, 200];

const NO_BOUNDS: Bounds = { xMin: 0, yMin: 0, xMax: 0, yMax: 0 };

const viewOf = (b: Uint8Array): DataView => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** Can `sfnt` be cut: are its outlines in `glyf`, and the tables that size and space them whole? */
export const isCuttable = (sfnt: ArrayBuffer, instance: FontInstance): boolean =>
  instance.glyf !== null && REQUIRED.every(([tag, length]) => (tableOf(sfnt, tag)?.byteLength ?? 0) >= length);

/**
 * `sfnt`, which {@link isCuttable}, at `instance`, under its PostScript name. A glyph that cannot be read is empty, and a
 * damaged variation table leaves what it varies at the default instance.
 */
export function staticFont(sfnt: ArrayBuffer, instance: FontInstance): ArrayBuffer {
  let work = 0;
  const spend = (steps: number) => { work += steps; };
  const glyf = glyfInstance(sfnt, instance.normalized, spend)!;
  const tables = copyTables(sfnt, [...REQUIRED.map(([tag]) => tag), 'glyf', 'loca']);
  for (const tag of DROPPED) tables.delete(tag);

  const glyphs: CutGlyph[] = [];
  for (let gid = 0; gid < glyf.count; gid++) {
    const glyph = work > MAX_WORK ? null : glyf.glyph(gid);
    const outline = glyph && outlineOf(glyf, gid, spend);
    if (outline) spend(outline.xs.length);
    glyphs.push(glyph && outline
      ? { glyph, bounds: boundsOf(outline), drawn: outline.ends.length > 0 }
      : { glyph: { kind: 'empty' }, bounds: NO_BOUNDS, drawn: false });
  }
  setGlyphs(tables, glyphs);

  const sides = { horizontal: [] as Side[], vertical: [] as Side[] };
  const horizontal = longMetrics(sfnt, 'hmtx', 'hhea');
  const vertical = longMetrics(sfnt, 'vmtx', 'vhea');
  const vVariation = vertical && variationMetrics(sfnt, 'VVAR', instance.normalized);
  const hBearing = variationMetrics(sfnt, 'HVAR', instance.normalized)?.bearing;
  glyphs.forEach(({ drawn, bounds }, gid) => {
    const was = glyf.defaultBounds(gid);
    const { left, top, bottom } = glyf.phantoms(gid);
    const h = horizontal?.(gid) ?? { advance: 0, bearing: 0 };
    sides.horizontal.push({
      advance: instance.advanceOf(gid) ?? 0,
      bearing: hBearing ? h.bearing + Math.round(hBearing(gid)) : Math.round(bounds.xMin - (was.xMin - h.bearing + left)),
      extent: drawn ? bounds.xMax - bounds.xMin : null,
    });
    const v = vertical?.(gid) ?? { advance: 0, bearing: 0 };
    sides.vertical.push({
      advance: Math.max(0, Math.round(v.advance + (vVariation?.advance?.(gid) ?? top - bottom))),
      bearing: vVariation?.bearing
        ? v.bearing + Math.round(vVariation.bearing(gid))
        : Math.round(was.yMax + v.bearing + top - bounds.yMax),
      extent: drawn ? bounds.yMax - bounds.yMin : null,
    });
  });
  setMetrics(tables, 'hmtx', 'hhea', sides.horizontal);
  if (vertical) setMetrics(tables, 'vmtx', 'vhea', sides.vertical);

  setFields(tables, instance);
  const controls = tables.get('cvt ');
  const controlDeltas = controls && cvarDeltas(sfnt, instance.normalized, controls.byteLength >> 1);
  controlDeltas?.forEach((delta, i) => addTo(viewOf(controls!), i * 2, Math.round(delta)));
  const gpos = tables.get('GPOS');
  if (gpos && instance.valueDelta) tables.set('GPOS', settleGpos(gpos, instance.valueDelta));
  for (const tag of ['GSUB', 'GPOS']) {
    const layout = tables.get(tag);
    if (layout) tables.set(tag, withFeaturesAt(layout, instance.normalized));
  }
  const gdef = tables.get('GDEF');
  if (gdef) settleGdef(gdef, instance.valueDelta);
  const colr = tables.get('COLR');
  if (colr) {
    const settled = settleColor(colr, instance.normalized);
    if (settled) tables.set('COLR', settled);
    else tables.delete('COLR');
  }
  const name = tables.get('name');
  if (name) tables.set('name', renamed(name, instance.postScriptName));
  return writeSfnt(tables);
}

/** Adds `delta` to the signed 16-bit field at `at`, held to its range. */
const addTo = (v: DataView, at: number, delta: number): void =>
  v.setInt16(at, Math.max(-32768, Math.min(32767, v.getInt16(at) + delta)));

type Tables = Map<string, Uint8Array>;

interface CutGlyph { glyph: Glyph; bounds: Bounds; drawn: boolean }

/** Writes `glyf` and a long `loca`, and the font's bounds and offset size in `head`. */
function setGlyphs(tables: Tables, glyphs: readonly CutGlyph[]): void {
  const records = glyphs.map(({ glyph, bounds }) => writeGlyph(glyph, bounds));
  const padded = (n: number) => (n + 3) & ~3;
  const glyf = new Uint8Array(records.reduce((n, r) => n + padded(r.byteLength), 0));
  const loca = new Uint8Array((records.length + 1) * 4);
  let at = 0;
  records.forEach((record, gid) => {
    viewOf(loca).setUint32(gid * 4, at);
    glyf.set(record, at);
    at += padded(record.byteLength);
  });
  viewOf(loca).setUint32(records.length * 4, at);
  tables.set('glyf', glyf);
  tables.set('loca', loca);
  const head = viewOf(tables.get('head')!);
  const drawn = glyphs.filter(({ drawn }) => drawn).map(({ bounds }) => bounds);
  const over = (of: (b: Bounds) => number, pick: (a: number, b: number) => number) =>
    (drawn.length > 0 ? drawn.map(of).reduce((a, b) => pick(a, b)) : 0);
  head.setInt16(36, over((b) => b.xMin, Math.min));
  head.setInt16(38, over((b) => b.yMin, Math.min));
  head.setInt16(40, over((b) => b.xMax, Math.max));
  head.setInt16(42, over((b) => b.yMax, Math.max));
  head.setInt16(50, 1);
}

/** A glyph's metric along one direction; `extent` is how far its outline reaches, `null` when it has none. */
interface Side { advance: number; bearing: number; extent: number | null }

/** Writes a full metric for every glyph, and the greatest and least of them in the header, whose fields `hhea` and
 *  `vhea` keep at the same offsets. */
function setMetrics(tables: Tables, tag: 'hmtx' | 'vmtx', headerTag: 'hhea' | 'vhea', sides: readonly Side[]): void {
  const table = new Uint8Array(sides.length * 4);
  const v = viewOf(table);
  let [widest, leastBefore, leastAfter, furthest] = [0, Infinity, Infinity, -Infinity];
  sides.forEach(({ advance, bearing, extent }, gid) => {
    v.setUint16(gid * 4, advance);
    v.setInt16(gid * 4 + 2, bearing);
    widest = Math.max(widest, advance);
    if (extent === null) return;
    leastBefore = Math.min(leastBefore, bearing);
    leastAfter = Math.min(leastAfter, advance - bearing - extent);
    furthest = Math.max(furthest, bearing + extent);
  });
  tables.set(tag, table);
  const header = viewOf(tables.get(headerTag)!);
  header.setUint16(10, widest);
  [leastBefore, leastAfter, furthest].forEach((n, i) => header.setInt16(12 + i * 2, Number.isFinite(n) ? n : 0));
  header.setUint16(34, sides.length);
}

/** Writes the font-wide metrics `MVAR` varies, and the weight, width and slant its axes give it. */
function setFields(tables: Tables, { metrics, coordinates }: FontInstance): void {
  for (const { table, at, delta } of metrics) {
    const data = tables.get(table);
    if (!data || at + 2 > data.byteLength) continue;
    const v = viewOf(data);
    if (table === 'gasp' && ((at - 4) / 4 >= v.getUint16(2) || v.getUint16(at) === 0xffff)) continue;
    if (table === 'gasp' || table === 'OS/2' && (at === 74 || at === 76)) {
      v.setUint16(at, Math.max(0, Math.min(65535, v.getUint16(at) + delta)));
    } else addTo(v, at, delta);
  }
  const os2 = tables.get('OS/2');
  if (os2 && os2.byteLength >= 8) {
    const { wght, wdth } = coordinates;
    if (wght !== undefined) viewOf(os2).setUint16(4, Math.max(1, Math.min(1000, Math.round(wght))));
    if (wdth !== undefined) {
      const nearest = WIDTHS.reduce((best, w) => (Math.abs(w - wdth) < Math.abs(best - wdth) ? w : best));
      viewOf(os2).setUint16(6, WIDTHS.indexOf(nearest) + 1);
    }
  }
  if (coordinates.ital !== undefined) {
    const italic = coordinates.ital >= 0.5;
    const head = tables.get('head');
    if (head && head.byteLength >= 46) {
      const v = viewOf(head);
      v.setUint16(44, (v.getUint16(44) & ~2) | (italic ? 2 : 0));
    }
    if (os2 && os2.byteLength >= 64) {
      const v = viewOf(os2);
      const selection = v.getUint16(62);
      v.setUint16(62, italic ? (selection & ~0x40) | 1 : selection & ~1);
    }
  }
  const post = tables.get('post');
  if (post && post.byteLength >= 8 && coordinates.slnt !== undefined) {
    viewOf(post).setInt32(4, Math.round(Math.max(-90, Math.min(90, coordinates.slnt)) * 65536));
  }
}

const POSTSCRIPT_NAME = 6;

/** A `name` table whose PostScript name records read `postScriptName`; as it was when that name cannot be written. */
function renamed(table: Uint8Array, postScriptName: string): Uint8Array {
  const v = viewOf(table);
  if (table.byteLength < 6) return table;
  const strings = v.getUint16(4);
  const narrow = Uint8Array.from(postScriptName, (c) => c.charCodeAt(0));
  const wide = Uint8Array.from([...narrow].flatMap((b) => [0, b]));
  const narrowAt = table.byteLength - strings;
  const wideAt = narrowAt + narrow.length;
  if (/[^\x21-\x7e]/.test(postScriptName) || narrowAt < 0 || wideAt > 0xffff) return table;
  const out = new Uint8Array(table.byteLength + narrow.length + wide.length);
  out.set(table);
  out.set(narrow, table.byteLength);
  out.set(wide, table.byteLength + narrow.length);
  const records = viewOf(out);
  for (let i = 0; i < v.getUint16(2) && 6 + (i + 1) * 12 <= table.byteLength; i++) {
    const at = 6 + i * 12;
    if (v.getUint16(at + 6) !== POSTSCRIPT_NAME) continue;
    const utf16 = v.getUint16(at) === 0 || v.getUint16(at) === 3;
    records.setUint16(at + 8, utf16 ? wide.length : narrow.length);
    records.setUint16(at + 10, utf16 ? wideAt : narrowAt);
  }
  return out;
}
