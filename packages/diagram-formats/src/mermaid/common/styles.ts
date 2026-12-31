/**
 * Mermaid's `classDef`, `class`, and `style`, which several diagram kinds
 * share: CSS-like `key:value` lists read into a node's own colors, and its
 * colors written back as one.
 */
import type { MarkerRef } from '@weasel-js/paint';
import type { NodeStyle } from '@weasel-js/diagram';
import { bagOf, vocabulary, type KeyedBag, type Warnings } from '@weasel-js/registry';
import { checkedColor } from '../../colorCheck';
import { hexColor } from '../../graphWrite';
import { mermaidNumber } from './number';

/** A style's `key:value` pairs, in order. */
export type StyleProps = [string, string][];

/** Splits on commas outside parentheses. `\,` is Mermaid's comma inside a value, as in `stroke-dasharray:5\,3`, and reads as
 *  a plain `,` that splits nothing. */
function splitTop(text: string): string[] {
  const out = [''];
  let depth = 0;
  for (let k = 0; k < text.length; k++) {
    const c = text[k]!;
    if (c === '\\' && text[k + 1] === ',') {
      out[out.length - 1] += ',';
      k++;
      continue;
    }
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && depth === 0) out.push('');
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim()).filter((s) => s !== '');
}

/** A list of names at the start of `text`, joined by commas with optional whitespace around each, and the text after
 *  it; `undefined` where `text` starts with none. Mermaid's `idList`, which `class`, `classDef`, `style`, and `:::` take. */
export function nameListOf(text: string): { names: string[]; rest: string } | undefined {
  const m = /^([^\s,]+(?:\s*,\s*[^\s,]+)*)\s*(.*)$/s.exec(text.trimStart());
  return m === null ? undefined : { names: m[1]!.split(/\s*,\s*/), rest: m[2]! };
}

/** `fill:#f96,stroke:#333` as its pairs. */
export const propsOf = (text: string): StyleProps => splitTop(text).map((p) => {
  const at = p.indexOf(':');
  return at < 0 ? [p, ''] : [p.slice(0, at).trim(), p.slice(at + 1).trim()];
});

/** The properties a diagram's colors are read from. */
export const STYLE_KEYS = vocabulary({ fill: 'read', stroke: 'read', color: 'read', 'stroke-width': 'read', 'stroke-dasharray': 'read' });
/** A style readable by the properties `K` alone. */
export type StyleBag<K extends string = StyleKey> = KeyedBag<K, string>;
export type StyleKey = 'fill' | 'stroke' | 'color' | 'stroke-width' | 'stroke-dasharray';

/** `lists` as one style, a later property over an earlier one, with a warning for each a diagram does not hold. */
export const styleBag = (lists: readonly (StyleProps | undefined)[], warnings: Warnings): StyleBag =>
  bagOf(STYLE_KEYS, lists.flatMap((l) => l ?? []), (v) => v, warnings, 'Mermaid style properties a diagram does not hold were dropped');

const NOT_LENGTHS = 'Mermaid style lengths that are not numbers were dropped';

/** A CSS length in px as a number, `undefined` for one that is not a number. */
const px = (v: string): number | undefined => mermaidNumber(v.trim().replace(/px$/, ''));

/** A `stroke-width` as a number; `undefined`, with a warning, for one that is not a number. */
export function strokeWidthOf(v: string | undefined, warnings: Warnings): number | undefined {
  if (v === undefined) return undefined;
  const n = px(v);
  if (n === undefined) warnings.list(NOT_LENGTHS, `stroke-width:${v}`);
  return n;
}

/** A `stroke-dasharray` as numbers, `none` as the empty (solid) dash; `undefined`, with a warning, for one with a
 *  length that is not a number. */
export function dashOf(v: string | undefined, warnings: Warnings): number[] | undefined {
  if (v === undefined) return undefined;
  if (v.trim().toLowerCase() === 'none') return [];
  const dash = v.split(/[\s,]+/).filter((s) => s !== '').map(px);
  if (dash.every((n) => n !== undefined)) return dash;
  warnings.list(NOT_LENGTHS, `stroke-dasharray:${v}`);
  return undefined;
}

/** A color a Mermaid file names, or `undefined`, with a warning, when a diagram cannot draw it. */
export const mermaidColor = (css: string | undefined, warnings: Warnings): string | undefined =>
  checkedColor(css, 'Mermaid', (lead, item) => warnings.list(lead, item));

/** A node's colors from the properties that apply to it, `undefined` for none. */
export function nodeColors(props: StyleBag, warnings: Warnings): Partial<NodeStyle> | undefined {
  const fill = mermaidColor(props.get('fill'), warnings);
  const stroke = mermaidColor(props.get('stroke'), warnings);
  const text = mermaidColor(props.get('color'), warnings);
  const strokeWidth = strokeWidthOf(props.get('stroke-width'), warnings);
  const dash = dashOf(props.get('stroke-dasharray'), warnings);
  const colors: Partial<NodeStyle> = {
    ...(fill !== undefined ? { fill } : {}),
    ...(stroke !== undefined ? { stroke } : {}),
    ...(text !== undefined ? { text } : {}),
    ...(strokeWidth !== undefined ? { strokeWidth } : {}),
    ...(dash !== undefined ? { dash } : {}),
  };
  return Object.keys(colors).length > 0 ? colors : undefined;
}

/** The dash a Mermaid dotted or dashed line reads back as. */
export const MERMAID_DASH: readonly number[] = [4, 4];

/** Whether `dash` draws a dashed line: an empty one is solid. */
export const dashed = (dash: readonly number[] | undefined): dash is readonly number[] => dash !== undefined && dash.length > 0;

/** Warns, naming `kind`, where `dash` is dashed but not the one its dashed line reads back as. */
export function warnDash(dash: readonly number[] | undefined, kind: string, warn: (message: string) => void): void {
  if (dashed(dash) && (dash.length !== MERMAID_DASH.length || dash.some((d, i) => d !== MERMAID_DASH[i]))) {
    warn(`Mermaid ${kind} lines draw one dash; other dashes were written as it.`);
  }
}

/** A marker's key, `undefined` for none. `warn` hears of a size of its own, which no Mermaid end has. */
export function markerKey(marker: MarkerRef | null | undefined, warn: (message: string) => void): string | undefined {
  if (marker === null || marker === undefined) return undefined;
  if (typeof marker === 'string') return marker;
  if (marker.size !== undefined) warn('Mermaid draws arrowheads to its own scale; markers\' own sizes were dropped.');
  return marker.key;
}

/** Whether `marker` draws a head, for a kind that draws every head as an arrow. `warn` hears, naming `kind`, of a head
 *  that is not one. */
export function arrowHead(marker: MarkerRef | null | undefined, kind: string, warn: (message: string) => void): boolean {
  const key = markerKey(marker, warn);
  if (key === undefined) return false;
  if (key !== 'arrow') warn(`Mermaid ${kind} links end in arrows; other ends were written as arrows.`);
  return true;
}

/** A node's colors as a style's properties, `fill:#ff0000,color:#000000`. */
export function styleProps(style: Partial<NodeStyle>): string {
  return [
    style.fill !== undefined ? `fill:${hexColor(style.fill)}` : null,
    style.stroke !== undefined ? `stroke:${hexColor(style.stroke)}` : null,
    style.text !== undefined ? `color:${hexColor(style.text)}` : null,
    style.strokeWidth !== undefined ? `stroke-width:${style.strokeWidth}px` : null,
    style.dash !== undefined ? `stroke-dasharray:${style.dash.join(' ')}` : null,
  ].filter((p) => p !== null).join(',');
}

/** The `classDef`s, `class` assignments, and `style`s of one diagram, and the colors they give each node. */
export class StyleSheet {
  private readonly defs = new Map<string, StyleProps>();
  private readonly classes = new Map<string, string[]>();
  private readonly styles = new Map<string, StyleProps>();
  /** What each list of classes gives, until another is defined. */
  private readonly read = new Map<string, { colors: Partial<NodeStyle> | undefined }>();

  constructor(private readonly warnings: Warnings) {}

  classDef(names: readonly string[], props: StyleProps): void {
    styleBag([props], this.warnings);
    this.read.clear();
    for (const name of names) this.defs.set(name, [...(this.defs.get(name) ?? []), ...props]);
  }

  assign(id: string, name: string): void {
    this.classes.set(id, [...(this.classes.get(id) ?? []), name]);
  }

  style(id: string, props: StyleProps): void {
    styleBag([props], this.warnings);
    this.styles.set(id, [...(this.styles.get(id) ?? []), ...props]);
  }

  /** The properties of the classes assigned to `id`, in order, the `default` class's left out. */
  classPropsOf(id: string): StyleProps {
    return (this.classes.get(id) ?? []).flatMap((c) => this.defs.get(c) ?? []);
  }

  /** `id`'s colors: the `default` class's, unless `id` is a container, then its classes' in order, then its own style's. */
  colorsOf(id: string, isNode = true): Partial<NodeStyle> | undefined {
    const classes = this.classes.get(id) ?? [];
    const own = this.styles.get(id);
    // Most shapes share a few class lists, each read once. A name may hold a space, but not the end of its line.
    const key = own === undefined ? `${isNode}\n${classes.join('\n')}` : undefined;
    const known = key === undefined ? undefined : this.read.get(key);
    if (known !== undefined) return known.colors;
    const lists = [isNode ? this.defs.get('default') : undefined, ...classes.map((c) => this.defs.get(c)), own];
    const colors = nodeColors(styleBag(lists, this.warnings), this.warnings);
    if (key !== undefined) this.read.set(key, { colors });
    return colors;
  }

  /** Reads `classDef a, b props`, `style a, b props`, and, unless `withClass` is false, `class a, b c, d` statements, each
   *  id given each class in order; whether `text` was one. */
  statement(text: string, withClass = true): boolean {
    const m = /^(classDef|class|style)\s+(.*)$/s.exec(text);
    if (m === null || (!withClass && m[1] === 'class')) return false;
    const list = nameListOf(m[2]!);
    if (list === undefined) return false;
    const { names, rest } = list;
    if (m[1] === 'classDef') this.classDef(names, propsOf(rest));
    else if (m[1] === 'style') for (const id of names) this.style(id, propsOf(rest));
    else {
      const classes = nameListOf(rest)?.names ?? [];
      for (const id of names) for (const name of classes) this.assign(id, name);
    }
    return true;
  }
}
