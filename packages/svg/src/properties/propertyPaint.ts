/** The paint, reference, and stroke-keyword readers {@link PROPERTIES} reads presentation properties through. */

import { acceptsColor, parsePaintAttr, parseUrlRef, type ParsedColor } from './color';
import { hasSubstitution } from '../stylesheets/cssTokens';
import { keyword } from './propertyText';
import type { Warn } from './propertyLengths';

export const isCurrentColor = (v: string): boolean => v.toLowerCase() === 'currentcolor';

/** A paint as written: `currentColor` has been resolved by the caller, `context-*` has not. */
export type PaintValue = ParsedColor | { kind: 'context'; of: 'fill' | 'stroke' };

export function readPaint(v: string, warn: Warn, prop: string): PaintValue | undefined {
  const k = v.toLowerCase();
  if (k === 'context-fill') return { kind: 'context', of: 'fill' };
  if (k === 'context-stroke') return { kind: 'context', of: 'stroke' };
  const parsed = parsePaintAttr(v);
  if (parsed?.kind === 'ref' && !parsed.fallback && parseUrlRef(v)?.rest) {
    warn(`${prop} "${v}": its fallback is not read; the reference is taken without one`);
  }
  if (parsed?.kind === 'ref' && parsed.id === null) {
    warn(`${prop} "${v}": a paint outside this document is not read; painted as ${parsed.fallback ? 'its fallback' : 'none'}`);
  }
  return parsed ?? undefined;
}

/** Whether CSS rejects the paint, even if the importer cannot convert a valid color. */
export function badPaint(v: string): boolean {
  const url = parseUrlRef(v);
  const tail = url?.rest ?? v;
  if (tail === '' && url) return false;
  const word = tail.toLowerCase();
  return word !== 'none' && (url !== null || (word !== 'context-fill' && word !== 'context-stroke')) && !acceptsColor(tail);
}

export function badMarkerRef(v: string): boolean {
  return v.toLowerCase() !== 'none' && parseUrlRef(v)?.rest !== '' && !hasSubstitution(v);
}

export function readSolidColor(v: string, warn: Warn, prop: string): { color: string; alpha: number } | undefined {
  const parsed = parsePaintAttr(v);
  if (parsed?.kind !== 'solid') return undefined;
  if (isCurrentColor(v)) warn(`${prop}="${v}" is read as black; it is not resolved against color`);
  return parsed;
}

/** `null` is `none`. */
export function readMarkerRef(v: string, warn: Warn, prop: string): string | null | undefined {
  if (v.toLowerCase() === 'none') return null;
  const url = parseUrlRef(v);
  if (url?.rest !== '') return undefined;
  if (url.id === null) warn(`${prop} "${v}": a marker outside this document is not read`);
  return url.id ?? undefined;
}

export function readLinecap(v: string, warn: Warn): 'butt' | 'round' | 'square' | undefined {
  const cap = keyword('butt', 'round', 'square')(v);
  if (!cap) warn(`unsupported stroke-linecap: ${v}`);
  return cap;
}

export function readLinejoin(v: string, warn: Warn): 'miter' | 'round' | 'bevel' | undefined {
  const join = keyword('miter', 'round', 'bevel')(v);
  if (join) return join;
  if (keyword('arcs', 'miter-clip')(v)) {
    warn(`stroke-linejoin "${v}" not supported; falling back to miter`);
    return 'miter';
  }
  warn(`unsupported stroke-linejoin: ${v}`);
  return undefined;
}

/** The raw value, once it is known to be a color or `currentColor`. */
export function readColor(v: string): string | undefined {
  return isCurrentColor(v) || parsePaintAttr(v)?.kind === 'solid' ? v : undefined;
}

/** `none`, or the id a `url(#id)` names. Any other clip (a basic shape, a
 *  reference into another file) is not one this parser can resolve. */
export function readClipRef(v: string): { id: string } | 'none' | undefined {
  if (v.toLowerCase() === 'none') return 'none';
  const url = parseUrlRef(v);
  return url?.rest === '' && url.id !== null ? { id: url.id } : undefined;
}
