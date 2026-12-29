import { setOwn } from '@weasel-js/registry';
import { ownMatches } from '@weasel-js/gestures';
import { gapByMidpoint } from '@weasel-js/ui-input';
import { canEnter, dockRows, isAtEnd, isVerticalEdge, moveBar, startCount, type BarTarget, type DockBar, type DockEdge, type DockSpec, type ToolbarLayout } from './layout';

/** Marks the element a dock draws round each bar, holding the bar's id. */
export const DOCK_BAR = 'data-dock-bar';

/** Marks the element a bar is drawn into, which the dock moves between its slots. */
export const DOCK_HOST = 'data-dock-host';

/** Marks a dock's slot whose bar sits at the far end of its row. */
export const DOCK_END = 'data-dock-end';

/** Marks the element a dock row draws its end bars in, packed against the row's far end. */
export const DOCK_ENDS = 'data-dock-ends';

/** Marks a ToolbarDock's own element, so one nested in another's workspace keeps its marks to itself. */
export const DOCK_ROOT = 'data-toolbar-dock';

/** The elements under `root` matching `selector` that belong to its own dock, not to one nested in its workspace. */
export const ownElements = (root: HTMLElement, selector: string): HTMLElement[] => ownMatches(root, selector, `[${DOCK_ROOT}]`);

/** The element the dock under `root` draws round bar `id`, docked or floating. */
export const barElement = (root: HTMLElement, id: string): HTMLElement | undefined =>
  ownElements(root, `[${DOCK_BAR}]`).find((el) => el.getAttribute(DOCK_BAR) === id);

/**
 * Where a drag would drop a bar: beside a bar in a row, as a new row at `row` of `dock`, or against the start or the
 * far end of a row with no bars at that end. `rtl` marks a row measured right to left, whatever set its direction, so
 * the mark is drawn on the side the drop goes.
 */
export type DockDropMark =
  | { bar: string; side: 'before' | 'after'; rtl?: true }
  | { dock: string; row: number }
  | { dock: string; row: number; at: 'start' | 'end'; rtl?: true };

/**
 * A dock row as measured at a drag's start: its extent across the dock, the points along the dock where it starts
 * and ends in reading order, and the middle of each bar along it, with whether the bar sits at the row's far end. A
 * row a `wrap` dock carries onto further lines gives each line's extent across the dock, and each bar its line.
 */
interface RowBox {
  start: number;
  end: number;
  from: number;
  to: number;
  bars: { id: string; at: number; half: number; end: boolean; line?: number }[];
  lines?: { start: number; end: number }[];
}

/** A dock as measured at a drag's start. */
export interface DockBox {
  id: string;
  edge: DockEdge;
  vertical: boolean;
  /** Whether its rows' `start` and `end` are measured from the right, negated: a left or right dock right to left. */
  mirrored: boolean;
  along: readonly [number, number];
  rows: RowBox[];
}

/** A point in the floating layer’s own pixels. */
export interface DockPoint {
  x: number;
  y: number;
}

/** Whether the element a dock draws round a bar holds anything: a bar drawn as nothing keeps its place but no room. */
export const isDrawn = (slot: Element): boolean => {
  const inner = slot.firstChild;
  return inner !== null && !(inner instanceof Element && inner.hasAttribute(DOCK_HOST) && inner.firstChild === null);
};

/**
 * Whether bar `id` sits in a line drawn right to left, read as a drag reads it: from its row, or from a side dock's
 * own element. Null for a bar in no dock row.
 */
export function isRtlAt(root: HTMLElement, id: string): boolean | null {
  const slot = barElement(root, id);
  const edge = slot?.closest('[data-dock-edge]')?.getAttribute('data-dock-edge') as DockEdge | null | undefined;
  const line = slot?.closest(isVerticalEdge(edge ?? undefined) ? '[data-dock]' : '[data-dock-row]');
  return line ? getComputedStyle(line).direction === 'rtl' : null;
}

/** The ids of the bars under `root` that draw something. */
export function drawnBars(root: HTMLElement): Set<string> {
  return new Set(ownElements(root, `[${DOCK_BAR}]`).filter(isDrawn).map((el) => el.getAttribute(DOCK_BAR)!));
}

/** `layout` with only the bars in `drawn`, and `barId`, left in its rows; rows left empty stay, so row indices hold. */
export function drawnLayout(layout: ToolbarLayout, drawn: ReadonlySet<string>, barId: string): ToolbarLayout {
  const docks: ToolbarLayout['docks'] = {};
  for (const [dock, rows] of Object.entries(layout.docks)) setOwn(docks, dock, rows.map((r) => r.filter((id) => id === barId || drawn.has(id))));
  return { docks, floating: layout.floating, ...(layout.atEnd ? { atEnd: layout.atEnd } : {}) };
}

/**
 * `to`, a slot counted among the drawn bars of its row, as a slot among all of them: before the drawn bar it names,
 * or after the last drawn bar, so bars drawn as nothing keep their places. A bar sent to the gap between drawn bars
 * it already sits in keeps its place there.
 */
export function spreadTarget(layout: ToolbarLayout, barId: string, to: BarTarget, drawn: ReadonlySet<string>): BarTarget {
  if ('float' in to || to.newRow) return to;
  const full = dockRows(layout, to.dock)?.[to.row] ?? [];
  const row = full.filter((id) => id !== barId);
  const shown = row.filter((id) => drawn.has(id));
  if (!shown.length) return to;
  const beside = shown[to.index];
  const after = to.index > 0 ? row.indexOf(shown[to.index - 1]!) + 1 : 0;
  const before = beside === undefined ? row.length : row.indexOf(beside);
  const own = full.indexOf(barId);
  if (own >= after && own <= before) return { ...to, index: own };
  return { ...to, index: beside === undefined ? row.indexOf(shown.at(-1)!) + 1 : before };
}

/** Marks the slot a lifted bar leaves in its row, holding the bar's id, which keeps the bar's room while it floats. */
export const DOCK_HELD = 'data-dock-held';

/** The slots of a dock row in order, its end bars' group included: each bar's, the slot a lifted bar holds too. */
export const rowSlots = (row: Element): HTMLElement[] =>
  Array.from(row.querySelectorAll<HTMLElement>([`[${DOCK_BAR}]`, `[${DOCK_HELD}]`].flatMap((slot) => [`:scope > ${slot}`, `:scope > [${DOCK_ENDS}] > ${slot}`]).join(', ')));

/** The id of the bar a row's slot is for. */
const slotBar = (slot: Element): string => slot.getAttribute(DOCK_BAR) ?? slot.getAttribute(DOCK_HELD)!;

/** The boxes of every dock drawn under `root`, and of its rows and bars, a lifted bar's held slot standing for it. */
export function measureDocks(root: HTMLElement, docks: readonly DockSpec[], boxOf: (el: Element) => DOMRectReadOnly): DockBox[] {
  return ownElements(root, '[data-dock]').map((el) => {
    const id = el.getAttribute('data-dock')!;
    const edge = docks.find((d) => d.id === id)?.edge ?? 'top';
    const vertical = isVerticalEdge(edge);
    const box = boxOf(el);
    // Right to left, a left or right dock sets its columns from the right, so they are measured from there.
    const mirrored = vertical && getComputedStyle(el).direction === 'rtl';
    const rows = Array.from(el.querySelectorAll<HTMLElement>(':scope > [data-dock-row]'), (row) => {
      const r = boxOf(row);
      const drawn = rowSlots(row).filter(isDrawn);
      const lines: { start: number; end: number }[] = [];
      const bars = drawn.map((bar) => {
        const b = boxOf(bar);
        const across = vertical ? (mirrored ? { start: -b.right, end: -b.left } : { start: b.left, end: b.right }) : { start: b.top, end: b.bottom };
        // A bar clear of the line before it, across the dock, starts the next line of a wrapped row.
        const last = lines.at(-1);
        if (!last || across.start >= last.end || across.end <= last.start) lines.push(across);
        else lines[lines.length - 1] = { start: Math.min(last.start, across.start), end: Math.max(last.end, across.end) };
        return { id: slotBar(bar), at: vertical ? b.top + b.height / 2 : b.left + b.width / 2, half: (vertical ? b.height : b.width) / 2, end: bar.hasAttribute(DOCK_END), line: lines.length - 1 };
      });
      if (vertical) return { start: mirrored ? -r.right : r.left, end: mirrored ? -r.left : r.right, from: r.top, to: r.bottom, bars, lines };
      const rtl = getComputedStyle(row).direction === 'rtl';
      return { start: r.top, end: r.bottom, from: rtl ? r.right : r.left, to: rtl ? r.left : r.right, bars, lines };
    });
    return { id, edge, vertical, mirrored, along: vertical ? [box.top, box.bottom] : [box.left, box.right], rows } as DockBox;
  });
}

/**
 * Where `bar` drops with the pointer at `p`: the row under the pointer, at the slot its bars' middles put it in, or a
 * new row where the pointer is within `reach`, or half a row by default, beyond a dock's first or last. A row
 * under the pointer wins over another dock's new-row zone. In the gap between a row's start bars and its end bars,
 * or past the last of either where the other end has none, the bar joins whichever end the pointer is nearer.
 * Null over no dock, or over a row of one the bar may not enter; a new-row zone of such a dock gives way to another's.
 */
export function dropAt(boxes: readonly DockBox[], bar: DockBar, p: DockPoint, reach?: number): { target: BarTarget; mark: DockDropMark | null } | null {
  for (const dock of boxes) {
    const { along, cross } = axes(dock, p);
    if (!overRows(dock, along) || cross < dock.rows[0]!.start || cross >= dock.rows.at(-1)!.end) continue;
    if (!canEnter(bar, dock)) return null;
    let row = 0;
    while (row + 1 < dock.rows.length && dock.rows[row + 1]!.start <= cross) row++;
    const box = dock.rows[row]!;
    const from = box.bars.findIndex((b) => b.id === bar.id);
    // A right-to-left row reads from its right; one bar's middle alone can't say so, so the row's own ends do.
    const back = box.from > box.to;
    // In a wrapped row, the slot is among the bars of the line under the pointer.
    const line = lineAt(box, cross);
    const onLine = (b: { line?: number }) => (b.line ?? 0) === line;
    const first = box.bars.findIndex(onLine);
    const gap = Math.max(first, 0) + gapByMidpoint(box.bars.filter(onLine).map((b) => (back ? -b.at : b.at)), back ? -along : along);
    const index = from >= 0 && gap > from ? gap - 1 : gap;
    const others = box.bars.filter((b) => b.id !== bar.id);
    const starts = others.filter((b) => !b.end).length;
    const nearBar = others[starts - 1];
    const farBar = others[starts];
    const direction = back ? -1 : 1;
    const near = nearBar && onLine(nearBar) ? nearBar.at + direction * nearBar.half : box.from;
    const far = farBar && onLine(farBar) ? farBar.at - direction * farBar.half : box.to;
    const end = index > starts || (index === starts && direction * along > direction * (near + far) / 2);
    const target = { dock: dock.id, row, index, ...(end ? { end: true } : {}) };
    const mark = rowMark(others, starts, index, end, dock.id, row, onLine);
    return { target, mark: back ? { ...mark, rtl: true } : mark };
  }
  for (const dock of boxes) {
    const { along, cross } = axes(dock, p);
    if (!overRows(dock, along)) continue;
    const first = dock.rows[0]!;
    const last = dock.rows.at(-1)!;
    if (cross < first.start - (reach ?? (first.end - first.start) / 2) || cross > last.end + (reach ?? (last.end - last.start) / 2)) continue;
    if (!canEnter(bar, dock)) continue;
    const row = cross < first.start ? 0 : dock.rows.length;
    return { target: { dock: dock.id, row, index: 0, newRow: true }, mark: { dock: dock.id, row } };
  }
  return null;
}

/** The line of `row` that `cross` falls on, or the nearest to it: 0 for a row drawn on one line. */
function lineAt(row: RowBox, cross: number): number {
  const lines = row.lines ?? [];
  let best = 0;
  let bestDistance = Infinity;
  for (const [i, l] of lines.entries()) {
    const distance = cross < l.start ? l.start - cross : cross > l.end ? cross - l.end : 0;
    if (distance < bestDistance) [best, bestDistance] = [i, distance];
  }
  return best;
}

/** The mark for a drop at `index` of a row whose bars, but for the dragged one, are `others`, `starts` of them at its
 *  start: beside the bar it lands next to in the end it joins, or against that end where it has no bars. Of the two
 *  bars a gap lies between, the mark goes on the one drawn on the line under the pointer, `onLine`. */
function rowMark<B extends { id: string; line?: number }>(others: readonly B[], starts: number, index: number, end: boolean, dock: string, row: number, onLine: (b: B) => boolean): DockDropMark {
  if (index < others.length && (end || index < starts)) {
    const prev = index > (end ? starts : 0) ? others[index - 1] : undefined;
    return prev && onLine(prev) && !onLine(others[index]!) ? { bar: prev.id, side: 'after' } : { bar: others[index]!.id, side: 'before' };
  }
  const last = end ? others.length : starts;
  const lastBar = last > (end ? starts : 0) ? others[last - 1] : undefined;
  return lastBar ? { bar: lastBar.id, side: 'after' } : { dock, row, at: end ? 'end' : 'start' };
}

/** `p` along `dock`'s rows and across them. */
const axes = (dock: DockBox, p: DockPoint) => (dock.vertical ? { along: p.y, cross: dock.mirrored ? -p.x : p.x } : { along: p.x, cross: p.y });

/** Whether `dock` draws a bar and `along` falls within its length: one whose bars all draw nothing takes drops on its strip. */
const overRows = (dock: DockBox, along: number): boolean => dock.rows.some((r) => r.bars.length > 0) && along >= dock.along[0] && along <= dock.along[1];

/** `layout` with `barId` moved to `to`, or null where that changes nothing. */
export function movedLayout(layout: ToolbarLayout, barId: string, to: BarTarget): ToolbarLayout | null {
  const next = moveBar(layout, barId, to);
  // eslint-disable-next-line no-restricted-syntax -- key order counts: it breaks ties in how `floating`'s bars stack.
  return JSON.stringify(next) === JSON.stringify(layout) ? null : next;
}

/** Where a bar sits among the docks, and whether at its row's far end, or null for one that floats. */
export function locateBar(layout: ToolbarLayout, barId: string): { dock: string; row: number; index: number; end: boolean } | null {
  for (const [dock, rows] of Object.entries(layout.docks)) {
    for (const [row, ids] of rows.entries()) {
      const index = ids.indexOf(barId);
      if (index >= 0) return { dock, row, index, end: isAtEnd(layout, barId) };
    }
  }
  return null;
}

/**
 * The keys that move a bar along its row, back then on, and across rows, back then on, in a dock on `edge`: right to
 * left, a row's start and a side dock's first column are on the right.
 */
const keysFor = (edge: DockEdge | undefined, rtl: boolean) => {
  const [back, on] = rtl ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
  return isVerticalEdge(edge) ? ['ArrowUp', 'ArrowDown', back, on] : [back, on, 'ArrowUp', 'ArrowDown'];
};

/**
 * Where Alt+`key` sends `bar`. In a top or bottom dock: one slot along its row for Left and Right, and from the last
 * of the row's start bars on, or the first of its end bars back, across the gap to the other end; for Up and Down the
 * previous or next row of its dock at the same place in the same end, and past its dock's first or last row the
 * previous or next dock it may enter: after the start bars of that dock's last row going back, of its first row going
 * on. `layout` holds only drawn bars, so a row left empty is passed over, as it takes no room. A left or right dock
 * turns this a quarter: Up and Down move along the column, Left and Right across columns and docks. With `rtl`, Left
 * and Right swap, following the rows and columns as they are drawn. Null where it has nowhere to go.
 */
export function keyTarget(layout: ToolbarLayout, docks: readonly DockSpec[], bar: DockBar, key: string, rtl = false): BarTarget | null {
  const at = locateBar(layout, bar.id);
  if (!at) return null;
  const rows = dockRows(layout, at.dock)!;
  const [alongBack, alongOn, acrossBack] = keysFor(docks.find((d) => d.id === at.dock)?.edge, rtl);
  if (key === alongBack || key === alongOn) return alongTarget(layout, at, key === alongOn);
  const step = key === acrossBack ? -1 : 1;
  let to = at.row + step;
  while (rows[to]?.length === 0) to += step;
  const row = rows[to];
  if (row) {
    const starts = startCount(layout, row);
    const index = at.end
      ? starts + Math.min(at.index - startCount(layout, rows[at.row]!), row.length - starts)
      : Math.min(at.index, starts);
    return { dock: at.dock, row: to, index, ...(at.end ? { end: true } : {}) };
  }
  const allowed = docks.filter((d) => canEnter(bar, d)).map((d) => d.id);
  const dock = allowed[allowed.indexOf(at.dock) + step];
  if (dock === undefined) return null;
  const into = dockRows(layout, dock) ?? [];
  const drawnRows = into.flatMap((r, i) => (r.length ? [i] : []));
  const entry = (step < 0 ? drawnRows.at(-1) : drawnRows[0]) ?? (step < 0 ? Math.max(0, into.length - 1) : 0);
  return { dock, row: entry, index: into[entry] ? startCount(layout, into[entry]) : 0 };
}

/** One slot along its row for the bar at `at`, on or back, crossing to the row's other end at the edge of its own. */
function alongTarget(layout: ToolbarLayout, at: { dock: string; row: number; index: number; end: boolean }, on: boolean): BarTarget | null {
  const row = dockRows(layout, at.dock)![at.row]!;
  const starts = startCount(layout, row);
  const place = { dock: at.dock, row: at.row };
  if (!at.end) {
    if (on && at.index === starts - 1) return { ...place, index: at.index, end: true };
    const index = at.index + (on ? 1 : -1);
    return index < 0 ? null : { ...place, index };
  }
  if (!on && at.index === starts) return { ...place, index: at.index };
  const index = at.index + (on ? 1 : -1);
  return index >= row.length ? null : { ...place, index, end: true };
}

/** What the dock announces after a keyboard move: where the bar landed in `layout`, its drawn bars, after `state` where it is given. */
export function placeWords(layout: ToolbarLayout, docks: readonly DockSpec[], bar: DockBar, state?: string): string {
  const at = locateBar(layout, bar.id);
  if (!at) return '';
  const name = state ? `${bar.label} toolbar ${state}` : `${bar.label} toolbar`;
  const spec = docks.find((d) => d.id === at.dock);
  const line = isVerticalEdge(spec?.edge) ? 'column' : 'row';
  const rows = dockRows(layout, at.dock)!;
  // `layout` holds only drawn bars, so a row left empty draws nothing and is not counted.
  const shown = rows.slice(0, at.row).filter((r) => r.length > 0).length;
  const where = `${name}, ${spec ? dockName(docks, spec) : at.dock}, ${line} ${shown + 1}, position ${at.index + 1} of ${rows[at.row]!.length}`;
  return at.end ? `${where}, at the end` : where;
}

/** `dock`'s name as announced: its label, or its edge and, where it shares that edge, its place among those docks. */
function dockName(docks: readonly DockSpec[], dock: DockSpec): string {
  if (dock.label) return dock.label;
  const peers = docks.filter((d) => d.edge === dock.edge);
  return peers.length > 1 ? `${dock.edge} dock ${peers.indexOf(dock) + 1}` : `${dock.edge} dock`;
}
