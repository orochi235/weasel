/** Graphviz DOT's attribute values as a diagram reads and writes them: labels, colors, shapes, and arrowheads. */
import type { MarkerRef } from '@weasel-js/core';
import type { Outline } from '@weasel-js/diagram';
import { rgbaToHex } from '@weasel-js/paint';
import { ENTITY_NAME, decodeEntities, markupLines } from '../graphRead';
import { x11NotCss } from './x11';
import type { DotValue } from './parse';
import { getOwn, sameList } from '@weasel-js/registry';

/** What an edge label's `\E`, `\T` and `\H` name: the edge, its tail, and its head. */
export interface EdgeNames {
  edge: string;
  tail: string;
  head: string;
}

/** An HTML label's lines as Graphviz draws them: a run of the source's own whitespace, line breaks included, as one
 *  space; a `<br>` and the end of a table row as a break; cells of one row a space apart. Empty lines at either end are
 *  dropped, and those between two `<br>`s kept. */
function htmlLines(markup: string): string[] {
  const folded = markup.replace(/\s+/g, ' ').replace(/<\/tr\s*>/gi, '<br/>').replace(/<\/t[dh]\s*>/gi, ' ');
  const lines = markupLines(folded).map((l) => l.replace(/ {2,}/g, ' '));
  let from = 0;
  let to = lines.length;
  while (from < to && lines[from] === '') from++;
  while (to > from && lines[to - 1] === '') to--;
  return lines.slice(from, to);
}

/** A label's lines: an HTML label's text, else the string with its entities and escapes read, as Graphviz reads
 *  them. `\N` names the node `self` (and stays as written on anything else), `\G` the graph or cluster, and on an
 *  edge `\E`, `\T` and `\H` the edge, its tail, and its head; a raw line break breaks the line, as `\n` does. */
export function labelLines(label: DotValue, self: string | undefined, graph: string, edge?: EdgeNames): string[] {
  if (label.html) return htmlLines(label.value);
  // Graphviz names objects first, then reads entities, then the line escapes; a name's own backslashes stay as written.
  const literal = (name: string) => name.replace(/\\/g, '\\\\');
  const named = label.value.replace(/\\([\s\S])/g, (whole, c: string) => {
    if (c === 'N') return self !== undefined ? literal(self) : '\\\\N';
    if (c === 'G') return literal(graph);
    if (edge !== undefined && (c === 'E' || c === 'T' || c === 'H')) return literal(c === 'E' ? edge.edge : c === 'T' ? edge.tail : edge.head);
    return whole;
  });
  const text = decodeEntities(named).replace(/\r\n/g, '\n');
  const lines = [''];
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === '\n') { lines.push(''); continue; }
    if (c !== '\\' || i === text.length - 1) { lines[lines.length - 1] += c; continue; }
    const next = text[++i]!;
    if (next === 'n' || next === 'l' || next === 'r') lines.push('');
    else lines[lines.length - 1] += next;
  }
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  return lines.length === 1 && lines[0] === '' ? [] : lines;
}

/** A record label's fields, in order: split at each `|`, `{` and `}`, its `<port>` tags dropped, and each field trimmed,
 *  its escapes left for {@link labelLines} to read. An empty field is left out. */
export function recordFields(text: string): string[] {
  // Each field with where its last escape ends, so trimming keeps an escaped space.
  const fields = [{ text: '', escaped: 0 }];
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    const field = fields[fields.length - 1]!;
    if (c === '\\' && i < text.length - 1) {
      field.text += c + text[++i]!;
      field.escaped = field.text.length;
    } else if (c === '|' || c === '{' || c === '}') fields.push({ text: '', escaped: 0 });
    else if (c === '<') while (i < text.length - 1 && text[i] !== '>') i += text[i] === '\\' ? 2 : 1;
    else field.text += c;
  }
  return fields.map((f) => (f.text.slice(0, f.escaped) + f.text.slice(f.escaped).trimEnd()).trimStart()).filter((f) => f !== '');
}

/** An `&` that opens a reference the reader decodes. */
const OPENS_ENTITY = new RegExp(`&(?=(?:${ENTITY_NAME});)`, 'gi');

/** `text` as a quoted DOT string: backslashes and quotes escaped, an `&` that would start an entity as `&amp;`, line
 *  breaks, a line's own included, as `\n`, and a last line left empty closed by one more, since {@link labelLines} reads a final `\n` as
 *  ending the line before it. */
export function quoteLabel(text: readonly string[]): string {
  const lines = text.flatMap((l) => l.split(/\r?\n/));
  const close = lines.length > 1 && lines.at(-1) === '' ? '\\n' : '';
  const escaped = (l: string) => l.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(OPENS_ENTITY, '&amp;');
  return `"${lines.map(escaped).join('\\n')}${close}"`;
}

function hsvHex(h: number, s: number, v: number): string {
  const f = (n: number) => {
    const k = (n + h * 6) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return rgbaToHex([f(5), f(3), f(1)]);
}

/** An X11 name as CSS reads it: one CSS lacks or draws differently as its hex, `grayN` and `greyN` (N of 100) as a
 *  gray, and any other as itself. */
function x11Color(name: string): string {
  const lower = name.toLowerCase();
  const differs = x11NotCss(lower);
  if (differs !== undefined) return differs;
  const level = /^gr[ae]y(\d{1,3})$/.exec(lower);
  if (level !== null && Number(level[1]) <= 100) {
    const v = Math.round(Number(level[1]) * 2.55) / 255;
    return rgbaToHex([v, v, v]);
  }
  return name;
}

/** A color as CSS reads it, a bare name in `colorscheme`'s scheme: the first of a list, an HSV triple as hex, `none` and `invis` as transparent, a bare or X11 name as
 *  Graphviz's X11 scheme draws it, and an SVG scheme's name as CSS's. `undefined`
 *  for a color in another scheme, such as Brewer's `/blues9/3`, which names an entry of a palette CSS does not have. */
export function dotColor(value: string, colorscheme = ''): string | undefined {
  const first = value.split(':')[0]!.split(';')[0]!.trim();
  const hsv = /^([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)$/.exec(first);
  if (hsv !== null) return hsvHex(Number(hsv[1]), Number(hsv[2]), Number(hsv[3]));
  if (/^(?:none|invis)$/i.test(first)) return 'transparent';
  if (first.startsWith('#')) return first;
  const [, named = '', name = first] = /^\/([^/]*)\/(.*)$/.exec(first) ?? [];
  const scheme = (named || colorscheme).trim();
  if (/^svg$/i.test(scheme)) return name;
  return /^(?:|x11)$/i.test(scheme) ? x11Color(name) : undefined;
}

const OUTLINES: Readonly<Record<string, Outline>> = {
  box: 'rect', rect: 'rect', rectangle: 'rect', square: 'rect',
  ellipse: 'ellipse', oval: 'ellipse', circle: 'ellipse', doublecircle: 'doubleEllipse', point: 'ellipse',
  diamond: 'diamond', hexagon: 'hexagon', parallelogram: 'parallelogram', trapezium: 'trapezoid', invtrapezium: 'manualOperation',
  cylinder: 'cylinder', note: 'note', folder: 'folder', tab: 'folder', octagon: 'octagon', triangle: 'triangle', box3d: 'cube',
  record: 'rect', mrecord: 'roundRect',
};

/** The attribute naming the outline a node really has, where its DOT shape is only an approximation.
 *  Graphviz ignores attributes it doesn't know, so it draws the shape and a diagram reads the name. */
export const OUTLINE_ATTR = 'weasel_outline';

/** A DOT shape, with the style word and the ring count it draws an outline with. */
export interface ShapeName { shape: string; rounded?: boolean; peripheries?: number; missing?: true; marked?: true }

/** Outlines DOT names differently, or draws as a rounded box. A stadium shares the rounded box with
 *  `roundRect`, so it is `marked` to come back as itself. */
const SHAPE_NAMES: Readonly<Record<string, ShapeName>> = {
  stadium: { shape: 'box', rounded: true, marked: true }, roundRect: { shape: 'box', rounded: true }, trapezoid: { shape: 'trapezium' }, manualOperation: { shape: 'invtrapezium' },
  cube: { shape: 'box3d' }, doubleEllipse: { shape: 'ellipse', peripheries: 2 },
};

/** The outlines DOT has a shape of the same name for. */
const SAME_NAMES: ReadonlySet<string> = new Set([
  'diamond', 'ellipse', 'hexagon', 'parallelogram', 'cylinder', 'note', 'folder', 'octagon', 'triangle',
]);

/** The rings Graphviz draws a shape with when `peripheries` is not set. */
export const ringsOf = (shape: string): number => (shape.toLowerCase() === 'doublecircle' ? 2 : 1);

/** The outline a shape, its style, and its count of rings draw as, or `null` for a shape the diagram has none for. */
export function outlineOf(shape: string, styles: readonly string[], peripheries = ringsOf(shape)): Outline | null {
  const outline = getOwn(OUTLINES, shape.toLowerCase());
  if (outline === undefined) return null;
  if (outline === 'doubleEllipse' && peripheries < 2) return 'ellipse';
  if (outline === 'ellipse' && peripheries >= 2 && shape.toLowerCase() !== 'point') return 'doubleEllipse';
  return outline === 'rect' && styles.includes('rounded') ? 'roundRect' : outline;
}

/** The shape and the style word an outline writes as; a drawn path as a box, and a name DOT has no
 *  shape for as a box marked `missing`. `marked` asks for {@link OUTLINE_ATTR}. */
export function shapeOf(outline: Outline | undefined): ShapeName {
  if (outline === undefined || typeof outline !== 'string' || outline === 'rect') return { shape: 'box' };
  return getOwn(SHAPE_NAMES, outline) ?? (SAME_NAMES.has(outline) ? { shape: outline } : { shape: 'box', missing: true, marked: true });
}

const ARROWS: Readonly<Record<string, MarkerRef | null>> = {
  normal: 'arrow', inv: 'arrow', none: null, dot: 'circle', odot: 'circle', diamond: 'diamond', odiamond: 'diamond-hollow',
  box: 'square', obox: 'square', tee: 'bar', onormal: 'triangle-hollow', empty: 'triangle-hollow', oinv: 'triangle-hollow',
  invempty: 'triangle-hollow', vee: 'arrow-concave', open: 'arrow-concave', ediamond: 'diamond-hollow',
  crow: 'crow-many', teetee: 'crow-one', teeodot: 'crow-zero-one', crowtee: 'crow-one-many', crowodot: 'crow-zero-many',
};

const ARROW_NAMES: Readonly<Record<string, string>> = {
  arrow: 'normal', 'arrow-concave': 'vee', diamond: 'diamond', 'diamond-hollow': 'odiamond',
  circle: 'dot', square: 'box', bar: 'tee', 'triangle-hollow': 'onormal',
  'crow-many': 'crow', 'crow-one': 'teetee', 'crow-zero-one': 'teeodot', 'crow-one-many': 'crowtee', 'crow-zero-many': 'crowodot',
};

/** The marker an arrowhead name draws: `undefined` for a name the diagram has none for. */
export const markerOf = (name: string): MarkerRef | null | undefined => getOwn(ARROWS, name.toLowerCase());

/** Whether an arrowhead name points back at the edge's tail, which the marker {@link markerOf} gives it does not. */
export const pointsBack = (name: string): boolean => /^(?:inv|oinv|invempty)$/i.test(name);

/** The arrowhead name a marker writes as: `undefined` for a marker DOT has none for. */
export function arrowName(marker: MarkerRef): string | undefined {
  return getOwn(ARROW_NAMES, typeof marker === 'string' ? marker : marker.key);
}

/** A DOT style list's words. */
export const stylesOf = (style: string | undefined): string[] =>
  style === undefined ? [] : style.split(',').map((s) => s.trim().replace(/\(.*$/, '').toLowerCase()).filter((s) => s !== '');

const DOTTED = [2, 3];

/** The dash a `dashed` or `dotted` style draws. */
export function dashOf(styles: readonly string[]): number[] | undefined {
  if (styles.includes('dashed')) return [6, 4];
  if (styles.includes('dotted')) return [...DOTTED];
  return undefined;
}

/** The style word a dash writes as: `dotted` for the dash {@link dashOf} reads it as, else `dashed`. */
export const dashStyle = (dash: readonly number[]): string =>
  sameList(dash, DOTTED) ? 'dotted' : 'dashed';

/** `n` as a DOT numeral, which has no exponent: to `places` places (four unset), in plain digits however large. */
export function dotNumber(n: number, places = 4): string {
  const scale = 10 ** places;
  const r = Math.abs(n) < 2 ** 53 / scale ? Math.round(n * scale) / scale : Math.round(n);
  return Number.isFinite(r) && Math.abs(r) >= 1e21 ? BigInt(r).toString() : String(r);
}
