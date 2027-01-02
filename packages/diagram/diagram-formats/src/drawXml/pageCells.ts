/**
 * A graph model's cells sorted into what a diagram holds — shapes, containers,
 * pools, lanes, groups, edges, and edge labels — with their boxes on the page.
 */
import type { Vec2 } from '@weasel-js/core/math';
import { ROLE_KEY, cellsOf, geometryOf, offsetOf, type RawCell } from './cells';
import { drawsShape, styleFlag, styleNumber } from './style';
import type { Rect } from '@weasel-js/geom';

/** What a cell is to a diagram. `layer` covers the root and the layers, which hold the rest. */
export type CellKind = 'layer' | 'shape' | 'container' | 'pool' | 'lane' | 'group' | 'edge' | 'label';

/** A page's cells, sorted, and how to place them. */
export interface PageCells {
  cells: readonly RawCell[];
  kindOf(cell: RawCell): CellKind;
  /** Vertex children of a cell, in document order. */
  childrenOf(id: string): readonly RawCell[];
  /** The page point a cell's children measure from: the corner of every vertex above it. */
  originOf(id: string | null): Vec2;
  /** A vertex's box on the page. */
  boxOf(cell: RawCell): Rect;
  /** The container, pool, or lane a cell sits in, through any groups and shapes between, or `null`. */
  regionOf(cell: RawCell): RawCell | null;
  /** How many layers the page has. */
  layers: number;
  /** How many cells were left out as hidden. */
  hidden: number;
  /** How many cells were left out as folded away inside a collapsed cell. */
  folded: number;
}

/** Lanes span a pool's body across its stack; a swimlane holding swimlanes that do not is a container of containers. */
const SPAN = 0.9;

/** A swimlane is told by the shape it draws, so `swimlane;shape=ellipse` is an ellipse. */
const isSwimlane = (cell: RawCell): boolean => drawsShape(cell.style, 'swimlane');

/** A group is told by the shape it draws, or by its bare name under a `shape` that draws nothing: the group style sets
 *  fill and stroke to none, so `group;shape=ellipse` stays a group unless it paints a fill or stroke of its own. */
function isGroup(cell: RawCell): boolean {
  if (drawsShape(cell.style, 'group')) return true;
  if (!cell.style.names.includes('group')) return false;
  const paints = (key: string): boolean => {
    const value = cell.parsed.values.get(key);
    return value !== undefined && value !== 'none';
  };
  return !paints('fillColor') && !paints('strokeColor');
}

/** The header depth a draw app gives a swimlane whose style names no `startSize` (mxGraph's `DEFAULT_STARTSIZE`). */
const DEFAULT_START_SIZE = 40;

/** Whether a swimlane's swimlane children are its lanes. */
function holdsLanes(cell: RawCell, children: readonly RawCell[]): boolean {
  const lanes = children.filter(isSwimlane);
  if (lanes.length === 0) return false;
  const box = geometryOf(cell);
  const head = styleNumber(cell.style, 'startSize') ?? DEFAULT_START_SIZE;
  const rows = cell.style.values.get('horizontal') === '0';
  const across = rows ? box.width - head : box.height - head;
  return lanes.every((lane) => (rows ? geometryOf(lane).width : geometryOf(lane).height) >= across * SPAN);
}

/** `cells` with the parent of any cell whose chain of parents comes back round to it cleared, so every walk up ends. */
function acyclic(cells: readonly RawCell[]): RawCell[] {
  const byId = new Map(cells.map((c) => [c.id, c]));
  return cells.map((cell) => {
    const seen = new Set<string>();
    for (let up = cell.parent; up !== null && !seen.has(up); up = byId.get(up)?.parent ?? null) {
      if (up === cell.id) return { ...cell, parent: null };
      seen.add(up);
    }
    return cell;
  });
}

/** What a page shows of its cells, and how many it left out as hidden and as folded away. */
interface Shown { cells: RawCell[]; hidden: number; folded: number }

/**
 * `cells` less every hidden one: one whose own `visible` or an ancestor's hides it, and a connector with a hidden end.
 * A collapsed cell is kept at its stored geometry, which is its folded size, and everything it holds is left out, as a
 * draw app shows it; it is not opened out to its `alternateBounds`, which would show what the file folded away. A
 * connector ending on a cell folded away meets the outermost collapsed cell holding it, as a draw app draws it, and is
 * left out where that puts both its ends on one cell it did not start and end on.
 */
function shown(cells: readonly RawCell[]): Shown {
  const byId = new Map(cells.map((c) => [c.id, c]));
  const foldedIn = new Map<RawCell, RawCell | undefined>();
  /** The outermost collapsed cell above `cell`, if any. */
  const foldOf = (cell: RawCell): RawCell | undefined => {
    if (foldedIn.has(cell)) return foldedIn.get(cell);
    const up = cell.parent === null ? undefined : byId.get(cell.parent);
    const fold = up === undefined ? undefined : foldOf(up) ?? (up.collapsed ? up : undefined);
    foldedIn.set(cell, fold);
    return fold;
  };
  const endOf = (id: string | null): RawCell | undefined => {
    const end = id === null ? undefined : byId.get(id);
    return end === undefined ? undefined : foldOf(end) ?? end;
  };
  const hidden = new Map<RawCell, boolean>();
  const isHidden = (cell: RawCell): boolean => {
    let is = hidden.get(cell);
    if (is === undefined) {
      hidden.set(cell, false);
      const around = [cell.parent === null ? undefined : byId.get(cell.parent), ...(cell.edge ? [endOf(cell.source), endOf(cell.target)] : [])];
      is = !cell.visible || around.some((c) => c !== undefined && isHidden(c));
      hidden.set(cell, is);
    }
    return is;
  };
  const out: RawCell[] = [];
  let hiddenCount = 0;
  let folded = 0;
  for (const cell of cells) {
    if (isHidden(cell)) hiddenCount++;
    else if (foldOf(cell) !== undefined) folded++;
    else if (!cell.edge) out.push(cell);
    else {
      const source = endOf(cell.source);
      const target = endOf(cell.target);
      const moved = (source !== undefined && source.id !== cell.source) || (target !== undefined && target.id !== cell.target);
      if (!moved) out.push(cell);
      else if (source === target) folded++;
      else out.push({ ...cell, source: source?.id ?? cell.source, target: target?.id ?? cell.target });
    }
  }
  return { cells: out, hidden: hiddenCount, folded };
}

/** Sorts a graph model's cells, leaving out the hidden ones. */
export function pageCells(model: Element): PageCells {
  const all = acyclic(cellsOf(model));
  const { cells, hidden, folded } = shown(all);
  const byId = new Map(cells.map((c) => [c.id, c]));
  const children = new Map<string, RawCell[]>();
  for (const cell of cells) {
    if (!cell.vertex || cell.parent === null) continue;
    const list = children.get(cell.parent);
    if (list === undefined) children.set(cell.parent, [cell]);
    else list.push(cell);
  }
  const childrenOf = (id: string): readonly RawCell[] => children.get(id) ?? [];
  const kinds = new Map<RawCell, CellKind>();
  const kindOf = (cell: RawCell): CellKind => {
    let kind = kinds.get(cell);
    if (kind === undefined) {
      kind = classify(cell);
      kinds.set(cell, kind);
    }
    return kind;
  };
  const classify = (cell: RawCell): CellKind => {
    if (cell.edge) return 'edge';
    if (!cell.vertex) return 'layer';
    const parent = cell.parent === null ? undefined : byId.get(cell.parent);
    if (parent?.edge === true) return 'label';
    if (isGroup(cell)) return 'group';
    if (isSwimlane(cell)) {
      const role = cell.style.values.get(ROLE_KEY);
      if (role === 'pool' || role === 'container') return role;
      if (parent !== undefined && kindOf(parent) === 'pool') return 'lane';
      return holdsLanes(cell, childrenOf(cell.id)) ? 'pool' : 'container';
    }
    return styleFlag(cell.style, 'container') ? 'container' : 'shape';
  };

  const origins = new Map<string, Vec2>();
  const originOf = (id: string | null): Vec2 => {
    const cell = id === null ? undefined : byId.get(id);
    if (cell === undefined || !cell.vertex || kindOf(cell) === 'label') return { x: 0, y: 0 };
    let origin = origins.get(cell.id);
    if (origin === undefined) {
      const up = originOf(cell.parent);
      const g = geometryOf(cell);
      const parent = cell.parent === null ? undefined : byId.get(cell.parent);
      if (g.relative && parent?.vertex === true) {
        // As a draw app places a relative vertex, a boundary event or a port on a shape: fractions of its parent's box.
        const of = geometryOf(parent);
        const off = offsetOf(cell);
        origin = { x: up.x + g.x * of.width + off.x, y: up.y + g.y * of.height + off.y };
      } else origin = { x: up.x + g.x, y: up.y + g.y };
      origins.set(cell.id, origin);
    }
    return origin;
  };
  const boxOf = (cell: RawCell): Rect => {
    const { x, y } = originOf(cell.id);
    const g = geometryOf(cell);
    return { x, y, width: g.width, height: g.height };
  };
  const regionOf = (cell: RawCell): RawCell | null => {
    for (let up = byId.get(cell.parent ?? ''); up !== undefined; up = byId.get(up.parent ?? '')) {
      const kind = kindOf(up);
      if (kind === 'container' || kind === 'pool' || kind === 'lane') return up;
      if (kind !== 'group' && kind !== 'shape') return null;
    }
    return null;
  };
  const layers = cells.filter((c) => !c.vertex && !c.edge && c.parent !== null && byId.get(c.parent)?.parent === null).length;
  return { cells, kindOf, childrenOf, originOf, boxOf, regionOf, layers, hidden, folded };
}
