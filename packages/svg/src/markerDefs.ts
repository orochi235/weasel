/**
 * Writing a stroke marker as a `<marker>` def.
 *
 * SVG draws a marker on the path's end, pointing along the path there. A kit
 * head the line stops short of sits on the line's cut end instead, so where
 * the export cuts the shaft back by the inset ({@link ./seatedHeads}) it
 * references the head's seated def: the same drawing with its reference point
 * moved back by the inset, so the head's back lands on the cut end. Where it
 * cannot cut, and for a mid marker, it references the unseated def.
 */

import { markerKeyOf, markerOf, resolveMarkerSize, transformPath } from '@weasel-js/core';
import type { MarkerEntry, MarkerPaint, MarkerRef, Path, ScreenLength, Stroke } from '@weasel-js/core';
import { RAD_TO_DEG, pathToD } from '@weasel-js/geom';
import { trimNumber } from './transform';
import { escapeAttr } from '@weasel-js/registry';

/** The private namespace prefix; `gradients.ts` owns the namespace itself. */
const WZL = 'wzl';

/** One def: the marker it draws and the key it is written under, at what size, and whether it is seated. A seated head of a fixed
 *  angle is seated along `shaft`, the direction in radians the cut shaft leaves along. */
export interface MarkerDef {
  key: string;
  entry: MarkerEntry;
  size?: ScreenLength;
  seated: boolean;
  shaft?: number;
  /** The stroke the marker belongs to, its width resolved, which the entry's `path` is given. */
  stroke?: Stroke;
}

/** The stroke a def with none of its own draws for: black, one unit wide. */
const NO_STROKE: Stroke = { paint: { kind: 'solid', color: '#000' }, width: 1 };

/** Whether `entry`'s drawing can differ from one stroke to another: it writes its def through {@link markerDefXml},
 *  and does not declare that its geometry reads no stroke field (`reads: []`). */
export const drawsPerStroke = (entry: MarkerEntry): boolean => !entry.toSvg && !(entry.reads !== undefined && entry.reads.length === 0);

/** What `def` draws, in its marker's units: the entry's path for its stroke, at the marker unit a sized reference
 *  resolves to, or for an unsized one at the stroke's width, then taken back to one stroke width per unit as
 *  `markerUnits="strokeWidth"` scales it, so a length the drawing takes from the stroke lands right. */
export function markerDrawing(def: MarkerDef): Path {
  const { key, entry, size } = def;
  const stroke = def.stroke ?? NO_STROKE;
  if (size !== undefined) return entry.path({ size: resolveMarkerSize({ key, size }, 1), stroke });
  const w = typeof stroke.width === 'number' ? stroke.width : stroke.width?.px ?? 1;
  const at = w > 0 && Number.isFinite(w) ? w : 1;
  const drawn = entry.path({ size: at, stroke });
  return at === 1 ? drawn : transformPath(drawn, [1 / at, 0, 0, 1 / at, 0, 0]);
}

/** Whether `entry`'s def carries `wzl:inset`: SVG has no way to say how far
 *  a line stops short of its marker, so the parser needs it spelled out. */
export function writesInset(entry: MarkerEntry | undefined): boolean {
  return entry !== undefined && !entry.toSvg && (entry.inset ?? 0) !== 0;
}

/** Whether a start or end reference to `ref` can be written seated: an entry
 *  with an inset that writes its def through {@link markerDefXml}. */
export function seats(ref: MarkerRef): boolean {
  return writesInset(markerOf(ref));
}

/**
 * The def `ref`, which draws `entry`, is written as under `key`, and its id. An unsized reference's seated id
 * is the marker key itself: `parseSvg` reads `url(#key)` back as the key when
 * the registry knows it. A sized one is suffixed with `--s` and its size, and an
 * unseated def of a seating entry with `--tip`, and a seated def of a fixed-angle head with `--a` and the
 * shaft's direction in degrees.
 */
export function markerDefOf(
  ref: MarkerRef, entry: MarkerEntry, seated: boolean, shaft?: number, key: string = markerKeyOf(ref),
): { id: string; def: MarkerDef } {
  const size = typeof ref === 'string' ? undefined : ref.size;
  const asSeated = seated && seats(ref);
  const base = idOfKey(key);
  const sized = size === undefined ? base : `${base}--s${typeof size === 'number' ? trimNumber(size) : `${trimNumber(size.px)}px`}`;
  // A fixed-angle head is seated off its own axis, along the shaft, so each shaft direction is a def of its own.
  const angle = asSeated && shaft !== undefined && typeof entry.orient === 'number'
    ? trimNumber(shaft * RAD_TO_DEG) : undefined;
  const id = !asSeated && seats(ref) ? `${sized}--tip` : angle !== undefined ? `${sized}--a${angle}` : sized;
  return {
    id,
    def: { key, entry, ...(size === undefined ? {} : { size }), seated: asSeated, ...(angle !== undefined ? { shaft: Number(angle) / RAD_TO_DEG } : {}) },
  };
}

/** FNV-1a, for a key that tells apart two documents' same-named markers. */
export function shortHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** What an attribute and an unquoted `url(#…)` both hold as written: no space, quote, markup, or bracket. */
const SAFE_ID = /^[^\s"'&<>()#%\\]+$/;

/** The ids `PaintServerRegistry` and the aligned text stroke mint for their own defs. */
const MINTED_ID = /^(?:grad|pat|clip|textcut)\d+$/;

/** `key` as an id an attribute and a `url(#…)` can both hold: itself when it
 *  is one and no other def's, else its safe characters and a hash of the whole,
 *  so two keys that differ only in what is replaced stay apart. Only a derived
 *  id holds `--`, so none can equal another key's own. */
function idOfKey(key: string): string {
  if (SAFE_ID.test(key) && !key.includes('--') && !MINTED_ID.test(key)) return key;
  return `m--${key.replace(/[^\w.]/g, '_')}--${shortHash(key)}`;
}

/** The `<marker>` def for a def whose entry has no `toSvg` of its own. Unsized, one
 *  marker unit is one stroke width, as the kit draws it. A sized reference is
 *  drawn in user space at `resolveMarkerSize`'s reading of its size, and
 *  records its key and size in the private namespace for the parser, as an
 *  unseated def of a seating entry records its key. The inset goes there too,
 *  in marker units either way, and a seated def says it is seated, so the
 *  parser can move its reference point back to the tip. */
export function markerDefXml(id: string, def: MarkerDef, onWarn?: (m: string) => void): string {
  const { key, entry, size, seated } = def;
  const unit = size === undefined ? 1 : resolveMarkerSize({ key, size }, 1);
  const path = markerDrawing(def);
  const d = pathToD(path);
  const rule = path.kind === 'polygon' && path.fillRule === 'evenodd' ? ' fill-rule="evenodd"' : '';
  const fill = markerPaintAttrs('fill', entry.fill, id, onWarn) + rule;
  const outline = entry.outline
    ? ` ${markerPaintAttrs('stroke', entry.outline.paint, id, onWarn)} stroke-width="${trimNumber(entry.outline.width * unit)}"`
      + ' stroke-linecap="round" stroke-linejoin="round"'
    : '';
  // The kit turns every start marker around, which is what SVG 2 spells
  // `auto-start-reverse`; plain `auto` would point a start head into the line.
  const orient = typeof entry.orient === 'number' ? trimNumber(entry.orient * RAD_TO_DEG) : 'auto-start-reverse';
  const units = size === undefined
    ? 'markerUnits="strokeWidth" markerWidth="8" markerHeight="8"'
    : `markerUnits="userSpaceOnUse" markerWidth="${trimNumber(8 * unit)}" markerHeight="${trimNumber(8 * unit)}"`;
  const keyed = size !== undefined
    ? ` ${WZL}:key="${escapeAttr(key)}" ${WZL}:size="${typeof size === 'number' ? trimNumber(size) : `${trimNumber(size.px)}px`}"`
    : id !== key ? ` ${WZL}:key="${escapeAttr(key)}"` : '';
  const inset = writesInset(entry) ? ` ${WZL}:inset="${trimNumber(entry.inset!)}"` : '';
  const seat = seated ? ` ${WZL}:seated="true"` : '';
  // The head's tip sits `inset` along the shaft from the cut end, which a fixed `orient` turns off the marker's +x.
  const off = seated && def.shaft !== undefined && typeof entry.orient === 'number' ? def.shaft - entry.orient : 0;
  const refX = seated ? trimNumber(-entry.inset! * unit * Math.cos(off)) : '0';
  const refY = seated ? trimNumber(-entry.inset! * unit * Math.sin(off)) : '0';
  // `overflow="visible"` overrides the UA default of `hidden`, which would
  // otherwise clip the arrowhead to the marker's viewport.
  return (
    `<marker id="${id}" ${units}${keyed}${inset}${seat}` +
    ` refX="${refX}" refY="${refY}" orient="${orient}" overflow="visible">` +
    `<path d="${d}" ${fill}${outline}/></marker>`
  );
}

/** A marker paint as `fill` / `stroke` attributes. `'line'` is SVG 2's
 *  `context-stroke`; a paint server has no `<defs>` slot from here, so it
 *  falls back to the line's paint and says so. */
function markerPaintAttrs(
  attr: 'fill' | 'stroke',
  paint: MarkerPaint | undefined,
  id: string,
  onWarn?: (m: string) => void,
): string {
  if (paint === 'none') return `${attr}="none"`;
  if (paint === undefined || paint === 'line') return `${attr}="context-stroke"`;
  if ('color' in paint && (paint.kind === undefined || paint.kind === 'solid')) {
    return paint.opacity != null && paint.opacity !== 1
      ? `${attr}="${escapeAttr(paint.color)}" ${attr}-opacity="${trimNumber(paint.opacity)}"`
      : `${attr}="${escapeAttr(paint.color)}"`;
  }
  onWarn?.(`marker "${id}" ${attr} is a paint server, which a <marker> def cannot reference here; written as the line's paint`);
  return `${attr}="context-stroke"`;
}
