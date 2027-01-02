/**
 * A draw-style XML cell's style string: `key=value` pairs and bare style
 * names, each ending in a semicolon, as in `ellipse;fillColor=#fff;`.
 */
import type { KeyedBag } from '@weasel-js/registry';

/** A cell's style: its bare names in order, and its pairs, readable by the keys `K` alone. */
export interface CellStyle<K extends string = string> {
  names: readonly string[];
  values: KeyedBag<K, string>;
}

/** A parsed style string: every pair, a later one winning. */
export interface ParsedStyle extends CellStyle {
  values: ReadonlyMap<string, string>;
  /** The vocabulary its pairs were last held to, whose losses need not be reported again for another cell styled the same. */
  checkedBy: object | undefined;
}

/** Reads a style string. A missing one is empty. */
export function parseStyle(text: string | null | undefined): ParsedStyle {
  const names: string[] = [];
  const values = new Map<string, string>();
  const from = text ?? '';
  // Cut where its parts end, rather than split into parts that are then cut again.
  let eq = -1;
  for (let start = 0, end = 0; start < from.length; start = end + 1) {
    end = from.indexOf(';', start);
    if (end < 0) end = from.length;
    if (eq < start) {
      eq = from.indexOf('=', start);
      if (eq < 0) eq = from.length;
    }
    if (eq < end) values.set(from.slice(start, eq).trimStart(), from.slice(eq + 1, end).trimEnd());
    else {
      const name = from.slice(start, end).trim();
      if (name !== '') names.push(name);
    }
  }
  return { names, values, checkedBy: undefined };
}

/** A pair's value as a number, or `undefined` when it is missing or not one. */
export function styleNumber<K extends string>(style: CellStyle<K>, key: NoInfer<K>): number | undefined {
  const raw = style.values.get(key);
  if (raw === undefined || raw.trim() === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

/** Whether a pair is set to `1`. */
export const styleFlag = <K extends string>(style: CellStyle<K>, key: NoInfer<K>): boolean => style.values.get(key) === '1';

/** Whether the style has `name` as a bare name, or as its `shape`. */
export const hasStyleName = (style: CellStyle<'shape'>, name: string): boolean =>
  style.names.includes(name) || style.values.get('shape') === name;

/** Whether the style draws `name`'s shape: its `shape` pair names it, or, with no `shape` pair, a bare name does. A pair
 *  overrides a bare name's shape, as in a draw app, though the bare name's other keys still hold. */
export const drawsShape = (style: CellStyle<'shape'>, name: string): boolean =>
  (style.values.get('shape') ?? (style.names.includes(name) ? name : undefined)) === name;

/** The shape a style draws: its `shape` pair, else its first bare name. */
export function shapeOf(style: CellStyle<'shape'>): string | undefined {
  return style.values.get('shape') ?? style.names[0];
}

/** One part of a style to write: a bare name, or a pair, left out when its value is `undefined`. */
export type StylePart = string | readonly [string, string | number | undefined];

/** Writes a style string, every part ending in a semicolon. A value loses any semicolon, which would end it early. */
export function writeStyle(parts: readonly StylePart[]): string {
  let out = '';
  for (const part of parts) {
    if (typeof part === 'string') out += `${part.replace(/[;=]/g, '')};`;
    else if (part[1] !== undefined) out += `${part[0]}=${String(part[1]).replace(/;/g, '')};`;
  }
  return out;
}
