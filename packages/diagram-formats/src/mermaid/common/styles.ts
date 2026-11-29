/**
 * Mermaid's `classDef`, `class`, and `style`, which several diagram kinds
 * share: CSS-like `key:value` lists read into a node's own colors, and its
 * colors written back as one.
 */
import type { MarkerRef } from '@weasel-js/core';
import type { DataEdge, NodeStyle } from '@weasel-js/diagram';
import type { Warnings } from '../../graphRead';
import { checkedColor } from '../../colorCheck';
import { hexColor } from '../../graphWrite';
import { mermaidNumber } from './number';

/** A style's `key:value` pairs, in order. */
export type StyleProps = [string, string][];

/** Splits on commas outside parentheses. */
function splitTop(text: string): string[] {
  const out = [''];
  let depth = 0;
  for (const c of text) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && depth === 0) out.push('');
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim()).filter((s) => s !== '');
}

/** `fill:#f96,stroke:#333` as its pairs. */
export const propsOf = (text: string): StyleProps => splitTop(text).map((p) => {
  const at = p.indexOf(':');
  return at < 0 ? [p, ''] : [p.slice(0, at).trim(), p.slice(at + 1).trim()];
});

const KEPT = ['fill', 'stroke', 'color', 'stroke-width', 'stroke-dasharray'];

/** Warns of each property a diagram does not hold. */
export function checkProps(props: StyleProps, warnings: Warnings): void {
  for (const [key] of props) if (!KEPT.includes(key)) warnings.list('Mermaid style properties a diagram does not hold were dropped', key);
}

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

/** A `stroke-dasharray` as numbers; `undefined`, with a warning, for one with a length that is not a number. */
export function dashOf(v: string | undefined, warnings: Warnings): number[] | undefined {
  if (v === undefined) return undefined;
  const dash = v.split(/[\s,]+/).filter((s) => s !== '').map(px);
  if (dash.every((n) => n !== undefined)) return dash;
  warnings.list(NOT_LENGTHS, `stroke-dasharray:${v}`);
  return undefined;
}

/** A color a Mermaid file names, or `undefined`, with a warning, when a diagram cannot draw it. */
export const mermaidColor = (css: string | undefined, warnings: Warnings): string | undefined =>
  checkedColor(css, 'Mermaid', (lead, item) => warnings.list(lead, item));

/** A node's colors from the properties that apply to it, `undefined` for none. */
export function nodeColors(props: ReadonlyMap<string, string>, warnings: Warnings): Partial<NodeStyle> | undefined {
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

/** Warns, for a kind whose connectors meet no port, that `e`'s ports were dropped. */
export function dropPorts(e: DataEdge, warn: (message: string) => void): void {
  if (e.fromPort !== undefined || e.toPort !== undefined) warn('Mermaid has no ports; connectors\' ports were dropped.');
}

/** Warns, for a kind (`'ER diagrams'`) whose connectors hold no labels at their ends, that those on `edges` were
 *  dropped. */
export function dropEndLabels(edges: readonly DataEdge[], kind: string, warn: (message: string) => void): void {
  if (edges.some((e) => e.endLabels !== undefined)) warn(`Mermaid ${kind} have no labels at a connector's ends; they were dropped.`);
}

const EDGE_COLORS = { stroke: 'line colors', label: 'label colors', width: 'widths', dash: 'dashes' } as const;

/** Warns, for a kind (`'ER diagram'`) whose connectors hold no colors, widths, or dashes but those `kept` names, that the
 *  others on `edges` were dropped. */
export function dropEdgeColors(
  edges: readonly DataEdge[], kind: string, warn: (message: string) => void, kept: readonly (keyof typeof EDGE_COLORS)[] = [],
): void {
  const keys = (Object.keys(EDGE_COLORS) as (keyof typeof EDGE_COLORS)[]).filter((k) => !kept.includes(k) && edges.some((e) => e.colors?.[k] !== undefined));
  if (keys.length === 0) return;
  const words = keys.map((k) => EDGE_COLORS[k]);
  const list = words.length < 3 ? words.join(' or ') : `${words.slice(0, -1).join(', ')}, or ${words.at(-1)!}`;
  warn(`Mermaid ${kind} connectors hold no ${list}; they were dropped.`);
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

/** Whether `marker` draws a head, for a kind that draws every head as an arrow. `warn` hears, naming `kind`, of a head
 *  that is not one. */

export function arrowHead(marker: MarkerRef | null | undefined, kind: string, warn: (message: string) => void): boolean {
  if (marker === null || marker === undefined) return false;
  if ((typeof marker === 'string' ? marker : marker.key) !== 'arrow') warn(`Mermaid ${kind} links end in arrows; other ends were written as arrows.`);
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

  constructor(private readonly warnings: Warnings) {}

  classDef(names: readonly string[], props: StyleProps): void {
    checkProps(props, this.warnings);
    for (const name of names) this.defs.set(name, [...(this.defs.get(name) ?? []), ...props]);
  }

  assign(id: string, name: string): void {
    this.classes.set(id, [...(this.classes.get(id) ?? []), name]);
  }

  style(id: string, props: StyleProps): void {
    checkProps(props, this.warnings);
    this.styles.set(id, [...(this.styles.get(id) ?? []), ...props]);
  }

  /** `id`'s colors: the `default` class's, unless `id` is a container, then its classes' in order, then its own style's. */
  colorsOf(id: string, isNode = true): Partial<NodeStyle> | undefined {
    const props = new Map<string, string>();
    const lists = [isNode ? this.defs.get('default') : undefined, ...(this.classes.get(id) ?? []).map((c) => this.defs.get(c)), this.styles.get(id)];
    for (const list of lists) for (const [k, v] of list ?? []) props.set(k, v);
    return nodeColors(props, this.warnings);
  }

  /** Reads `classDef`, `style id …`, and, unless `withClass` is false, `class a,b name` statements; whether `text` was one. */
  statement(text: string, withClass = true): boolean {
    const m = /^(classDef|class|style)\s+(\S+)\s*(.*)$/s.exec(text);
    if (m === null || (!withClass && m[1] === 'class')) return false;
    const [, keyword, first, rest] = m as unknown as [string, string, string, string];
    if (keyword === 'classDef') this.classDef(first.split(','), propsOf(rest));
    else if (keyword === 'style') this.style(first, propsOf(rest));
    else for (const id of first.split(',')) this.assign(id.trim(), rest.trim());
    return true;
  }
}
