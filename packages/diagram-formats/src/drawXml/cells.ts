/** The cells of a draw-style graph model, read off its XML as they are, before they mean anything to a diagram. */
import type { Point as Vec2 } from '@weasel-js/geom';
import { freshId } from '@weasel-js/registry';
import { cellLines } from './cellText';
import { parseStyle, styleFlag, type CellStyle, type ParsedStyle } from './style';
import type { StructureKey } from './vocabulary';

/** One cell element, with a wrapper's id and label read in. */
export interface RawCell {
  id: string;
  parent: string | null;
  value: string;
  /** Its value as the lines of text it shows, read once: HTML laid out as a browser lays it out, where its style says so. */
  lines: readonly string[];
  /** Its style, readable by what tells its kind alone: `styleAs` gives the rest. */
  style: CellStyle<StructureKey>;
  /** The same style with every pair it sets, which every cell styled the same shares. */
  parsed: ParsedStyle;
  /** The names of the properties its wrapper gives it that are neither its id nor its label, nor shown in it. */
  extras: readonly string[];
  vertex: boolean;
  edge: boolean;
  source: string | null;
  target: string | null;
  /** `false` for a cell its `visible="0"` hides. */
  visible: boolean;
  /** `true` for a cell its `collapsed="1"` folds, which hides what it holds. */
  collapsed: boolean;
  geometry: Element | null;
}

/** A cell's geometry: its box, relative to its parent's origin, and whether it is a fraction along an edge instead. */
export interface CellGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
  relative: boolean;
}

/** The elements that wrap a cell to give it properties of its own, holding its id and its label. */
const WRAPPERS = new Set(['UserObject', 'object']);

const numberAttr = (el: Element | null, name: string): number => {
  const n = Number(el?.getAttribute(name) ?? '0');
  return Number.isFinite(n) ? n : 0;
};

const childElements = (el: Element): Element[] => Array.from(el.childNodes).filter((n): n is Element => n.nodeType === 1);

const idAttr = (outer: Element, cell: Element): string | null => outer.getAttribute('id') ?? cell.getAttribute('id');

const escapeHtml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** A wrapper's label with each `%name%` its `placeholders="1"` asks for filled from the wrapper's own attribute of that
 *  name, as a draw app shows it; a name it has no attribute for, `label`, and `tooltip` stay as written. In an `html`
 *  label a value is text, so it is escaped. `shown` is the names it filled. */
function filled(outer: Element, label: string, html: boolean): { text: string; shown: ReadonlySet<string> } {
  const shown = new Set<string>();
  if (outer.getAttribute('placeholders') !== '1') return { text: label, shown };
  const text = label.replace(/%([^%]+)%/g, (whole, name: string) => {
    const value = name === 'label' || name === 'tooltip' ? null : outer.getAttribute(name);
    if (value === null) return whole;
    shown.add(name);
    return html ? escapeHtml(value) : value;
  });
  return { text, shown };
}

/** The attributes of a wrapper that its cell neither is named by nor shows. */
function extrasOf(outer: Element, shown: ReadonlySet<string>): string[] {
  return Array.from(outer.attributes, (a) => a.name)
    .filter((name) => name !== 'id' && name !== 'label' && name !== 'placeholders' && !name.startsWith('xmlns') && !shown.has(name));
}

function rawCell(outer: Element, cell: Element, id: string, styleOf: (text: string) => ParsedStyle): RawCell {
  const wrapped = outer !== cell;
  const style = styleOf(cell.getAttribute('style') ?? '');
  const html = styleFlag(style, 'html');
  const label = wrapped ? filled(outer, outer.getAttribute('label') ?? '', html) : undefined;
  const value = label?.text ?? cell.getAttribute('value') ?? '';
  return {
    id,
    parent: cell.getAttribute('parent'),
    value, lines: cellLines(value, html),
    style, parsed: style, extras: label === undefined ? [] : extrasOf(outer, label.shown),
    vertex: cell.getAttribute('vertex') === '1',
    edge: cell.getAttribute('edge') === '1',
    source: cell.getAttribute('source'),
    target: cell.getAttribute('target'),
    visible: cell.getAttribute('visible') !== '0',
    collapsed: cell.getAttribute('collapsed') === '1',
    geometry: childElements(cell).find((c) => c.tagName === 'mxGeometry') ?? null,
  };
}

/** The cell attributes that name another cell. */
const REFERENCES = ['parent', 'source', 'target'] as const;

/** Each found cell's id: its own, else `cell-<n>`, numbered on past any id the model holds or names, so a reference
 *  to no cell still reaches none; a repeat of an earlier cell's id is given the next free `<id>-<n>`, so no two cells
 *  share one. */
function uniqueIds(found: readonly [Element, Element][]): string[] {
  const taken = new Set(found.flatMap(([outer, cell]) => [idAttr(outer, cell), ...REFERENCES.map((name) => cell.getAttribute(name))])
    .filter((id): id is string => id !== null));
  const used = new Set<string>();
  return found.map(([outer, cell], i) => {
    const own = idAttr(outer, cell);
    const id = own === null ? freshId(`cell-${i + 1}`, taken, { from: 2, bare: true }) : used.has(own) ? freshId(own, taken, { from: 2 }) : own;
    taken.add(id);
    used.add(id);
    return id;
  });
}

/** Resolves a reference to an id several cells hold as a draw app does: to the last of them before the referring cell,
 *  else the first. */
function referrer(found: readonly [Element, Element][], ids: readonly string[]): (ref: string | null, at: number) => string | null {
  const holders = new Map<string, number[]>();
  found.forEach(([outer, cell], i) => {
    const own = idAttr(outer, cell);
    if (own === null) return;
    const list = holders.get(own);
    if (list === undefined) holders.set(own, [i]);
    else list.push(i);
  });
  return (ref, at) => {
    const list = ref === null ? undefined : holders.get(ref);
    if (list === undefined || list.length < 2) return ref;
    return ids[list.filter((i) => i < at).at(-1) ?? list[0]!]!;
  };
}

/** The cells under a graph model's `root`, in document order. A cell with no id is given `cell-<n>`, numbered on past
 *  any id the model holds, so it is never taken for another cell, and a repeated id is renamed, so each cell keeps
 *  its own place. */
export function cellsOf(model: Element): RawCell[] {
  const root = childElements(model).find((c) => c.tagName === 'root');
  if (root === undefined) return [];
  const found: [Element, Element][] = [];
  for (const el of childElements(root)) {
    if (el.tagName === 'mxCell') found.push([el, el]);
    else if (WRAPPERS.has(el.tagName)) {
      const inner = childElements(el).find((c) => c.tagName === 'mxCell');
      if (inner !== undefined) found.push([el, inner]);
    }
  }
  const ids = uniqueIds(found);
  const resolve = referrer(found, ids);
  // A file repeats a few styles over most of its cells, so each is parsed once.
  const styles = new Map<string, ParsedStyle>();
  const styleOf = (text: string): ParsedStyle => {
    let style = styles.get(text);
    if (style === undefined) styles.set(text, style = parseStyle(text));
    return style;
  };
  return found.map(([outer, cell], i) => {
    const raw = rawCell(outer, cell, ids[i]!, styleOf);
    return { ...raw, parent: resolve(raw.parent, i), source: resolve(raw.source, i), target: resolve(raw.target, i) };
  });
}

/** Whether a cell shows any text for its style to set: whether its value lays out as a line or more, not whether it holds
 *  markup. */
export const hasText = (cell: Pick<RawCell, 'lines'>): boolean => cell.lines.length > 0;

/** A cell's geometry. A missing one is an empty box at the origin. A negative width or height
 *  reaches back from `x` or `y`, as a draw app renders it, so it reads as that box; a relative
 *  geometry's `x` and `y` are fractions, along an edge or of a parent vertex's box, and stay as written. */
export function geometryOf(cell: RawCell): CellGeometry {
  const g = cell.geometry;
  const width = numberAttr(g, 'width');
  const height = numberAttr(g, 'height');
  const relative = g?.getAttribute('relative') === '1';
  return {
    x: numberAttr(g, 'x') + (relative ? 0 : Math.min(0, width)),
    y: numberAttr(g, 'y') + (relative ? 0 : Math.min(0, height)),
    width: Math.abs(width), height: Math.abs(height),
    relative,
  };
}

/** A geometry's `offset` point: how far a relative cell sits from where its fractions put it, or a label from its anchor. */
export function offsetOf(cell: RawCell): Vec2 {
  const p = cell.geometry === null ? undefined
    : childElements(cell.geometry).find((c) => c.tagName === 'mxPoint' && c.getAttribute('as') === 'offset');
  return { x: numberAttr(p ?? null, 'x'), y: numberAttr(p ?? null, 'y') };
}

/** An edge geometry's bend points, relative to its parent's origin. */
export function pointsOf(cell: RawCell): Vec2[] {
  const array = cell.geometry === null ? undefined
    : childElements(cell.geometry).find((c) => c.tagName === 'Array' && c.getAttribute('as') === 'points');
  if (array === undefined) return [];
  return childElements(array).filter((p) => p.tagName === 'mxPoint').map((p) => ({ x: numberAttr(p, 'x'), y: numberAttr(p, 'y') }));
}

/** The graph model attribute holding the way the page runs. A draw app does not know it, so it ignores it. */
export const DIRECTION_ATTR = 'weaselDirection';

/** The `<diagram>` attribute holding the name a page with none was written under, so a reader takes that name, and only
 *  that one, as no name. A draw app does not know it, so it ignores it. */
export const UNNAMED_ATTR = 'weaselUnnamed';

/** The style key holding whether a swimlane is a pool or a container, which its shape alone cannot say. A draw app does
 *  not know it, so it ignores it. */
export const ROLE_KEY = 'weaselRole';

/** The edge style key holding `0` where somebody put the edge's label where it is, so that nothing moves it off what
 *  covers it. A draw app does not know it, so it ignores it. */
export const DODGE_KEY = 'weaselDodge';
