import { useLayoutEffect, useState, type RefObject } from 'react';
import { maxOf, minOf } from '@weasel-js/geom';
import type { PrefDrop, PrefDropMark } from './drop';
import { slidesIn } from './dropMotion';
import { drawnBy, FORM_ATTR, PATH_ATTR, RAIL_ATTR } from '../schemaReads/selection';

const DROPPING_ATTR = 'data-dropping';
/** Set while a drag is over the form, whether or not it has somewhere to land: `fragment.module.css` opens an empty
 *  fragment to it. */
const DRAG_ATTR = 'data-pref-drag';
const SCROLL_ATTR = 'data-pref-scroll';
const FRAGMENT_ATTR = 'data-pref-fragment';

/** How far outside a row a point still counts as beside it: the gaps between rows belong to the nearest one. */
const ROW_SNAP = 16;
const RAIL_SNAP = 6;
/** The share of a rail entry, from each end, that drops beside it; the middle drops into it. */
const RAIL_EDGE = 0.3;
/** How far into a fragment's first or last row, from its outer edge, a point drops beside the fragment and not beside the row. */
const FRAGMENT_EDGE = 6;

interface Rect { left: number; top: number; right: number; bottom: number }

/** A scroller as measured: its rect, its scroll offsets, and how many client pixels a CSS pixel of its scroll moves
 *  what it holds, under any scale an ancestor draws it at. `parent` is the index of the scroller it lies in, or -1. */
interface Scroller { el: Element; parent: number; rect: Rect; left: number; top: number; sx: number; sy: number }

interface Box {
  kind: 'rail' | 'row' | 'group';
  path: string;
  rect: Rect;
  /** Index of the scroller the box moves with, or -1. */
  scroller: number;
  /** Index of the group box whose rows this row is among, or -1. */
  owner: number;
  /** Split across: the row shares its line with another, or is a cell of a bar that runs across. */
  across: boolean;
  /** Set across right to left, so its leading side is its right. */
  rtl: boolean;
  /** Index of the cover whose title can sit over the box, the innermost section holding it, or -1. */
  cover: number;
  /** Indices of the fragments the box lies in, the outermost first. */
  fragments: number[];
}

/** A section whose title sticks to the top of its scroller, over the section's own rows: its rect, and the title's height. */
interface Cover { rect: Rect; height: number }

/** A form's layout as measured while it drew no drop. */
interface Frame { left: number; top: number; scrollers: Scroller[]; covers: Cover[]; boxes: Box[] }

const frames = new WeakMap<Element, Frame>();

/** The attributes of a form's root element, which `prefDropTargetAt` finds the form by: `drop` is what it draws, and
 *  `dragging` whether a drag is over it at all. */
export function formAttrs(drop: PrefDrop | null, dragging: boolean): Record<string, string | undefined> {
  // A drop with nowhere to land still draws the rows dragged as placeholders, which answer for no path, so the form is
  // read as it lay before it drew one, as for any other drop.
  return { [FORM_ATTR]: '', [DROPPING_ATTR]: drop ? '' : undefined, [DRAG_ATTR]: dragging ? '' : undefined };
}

const GROUP = `[${PATH_ATTR}]:not([data-pref-leaf]), [data-pref-into]`;

/** The group a row's neighbors are measured in: the nearest with a box, a fragment's rows lying among its parent's. */
function ownerOf(row: Element): Element | null {
  let at = row.parentElement?.closest(GROUP) ?? null;
  while (at && getComputedStyle(at).display === 'contents') at = at.parentElement?.closest(GROUP) ?? null;
  return at;
}

/** How many client pixels a CSS pixel of an element `layout` CSS pixels across and `drawn` client pixels across takes.
 *  `offsetWidth` is rounded to a whole pixel, so a ratio within that rounding of 1 is 1. */
function scaleOf(drawn: number, layout: number): number {
  const r = layout > 0 ? drawn / layout : 1;
  return Math.abs(drawn - layout) <= 1 ? 1 : r;
}

/** The index of the innermost of `sections` holding `el`, whose title is the one stuck over it, or -1. */
function innermostCover(sections: ReadonlyArray<{ el: Element }>, el: Element): number {
  for (let i = sections.length - 1; i >= 0; i--) {
    const s = sections[i]!;
    if (s.el !== el && s.el.contains(el)) return i;
  }
  return -1;
}

function measure(form: Element): Frame {
  const slide = slidesIn(form);
  const origin = form.getBoundingClientRect();
  // A slide is in the form's own CSS pixels, and a rect in client pixels, under any scale an ancestor draws the form at.
  const { offsetWidth: fw = 0, offsetHeight: fh = 0 } = form as Partial<HTMLElement>;
  const [fx, fy] = [scaleOf(origin.width, fw), scaleOf(origin.height, fh)];
  /** Where `el` lies, whatever slide it is drawn part-way through. */
  const rectOf = (el: Element): Rect => {
    const r = el.getBoundingClientRect();
    const { x, y } = slide(el);
    const [dx, dy] = [x * fx, y * fy];
    return { left: r.left - dx, top: r.top - dy, right: r.right - dx, bottom: r.bottom - dy };
  };
  const scrollers: Scroller[] = [];
  const scrollerOf = (el: Element): number => {
    const s = el.parentElement?.closest(`[${SCROLL_ATTR}]`);
    if (!s || !form.contains(s)) return -1;
    const at = scrollers.findIndex((x) => x.el === s);
    if (at >= 0) return at;
    const parent = scrollerOf(s);
    const rect = rectOf(s);
    const { offsetWidth: w = 0, offsetHeight: h = 0 } = s as Partial<HTMLElement>;
    const [sx, sy] = [scaleOf(rect.right - rect.left, w), scaleOf(rect.bottom - rect.top, h)];
    scrollers.push({ el: s, parent, rect, left: s.scrollLeft, top: s.scrollTop, sx, sy });
    return scrollers.length - 1;
  };
  const twoAcross = form.getAttribute('data-across') === '2';
  // Two across falls back to one column in a narrow form, so whether a row shares its line is the grid's to say.
  const sharesLine = (el: Element): boolean => {
    let grid = el.parentElement;
    while (grid && grid !== form && getComputedStyle(grid).display === 'contents') grid = grid.parentElement;
    return !!grid && getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length > 1;
  };
  const sections = drawnBy(form, '[data-pref-sticky]').map((title) => ({ title, el: title.parentElement! }));
  // A root bar's own element is the group its rows drop into, and that of one nested in a row takes none of this form's.
  const into = form.hasAttribute('data-pref-into') ? [form] : [];
  const els = [...into, ...drawnBy(form, `[${RAIL_ATTR}], [${PATH_ATTR}], [data-pref-into]:not([${FORM_ATTR}])`)];
  const index = new Map(els.map((el, i) => [el, i]));
  const boxes = els.map((el): Box => {
    const rail = el.getAttribute(RAIL_ATTR);
    const leaf = el.hasAttribute('data-pref-leaf');
    const owner = leaf ? ownerOf(el) : null;
    const bar = leaf ? el.closest('[data-pref-bar]') : null;
    const across = bar ? bar.getAttribute('data-orientation') !== 'vertical' : twoAcross && !el.hasAttribute('data-wide') && sharesLine(el);
    return {
      kind: rail !== null ? 'rail' : leaf ? 'row' : 'group',
      path: rail ?? el.getAttribute(PATH_ATTR) ?? el.getAttribute('data-pref-into')!,
      rect: rectOf(el),
      scroller: scrollerOf(el),
      owner: owner ? index.get(owner) ?? -1 : -1,
      across,
      rtl: across && getComputedStyle(el).direction === 'rtl',
      cover: innermostCover(sections, el),
      fragments: [],
    };
  });
  // A fragment draws no box of its own, so it is measured as the rows inside it; an empty one has none to give it.
  els.forEach((el, i) => {
    if (!el.hasAttribute(FRAGMENT_ATTR)) return;
    const held = boxes.filter((box, j) => j > i && el.contains(els[j]!) && box.rect.bottom > box.rect.top);
    for (const box of held) box.fragments.push(i);
    if (held.length > 0) boxes[i]!.rect = unionOf(held.map((box) => box.rect));
  });
  const covers = sections.map((s) => ({ rect: rectOf(s.el), height: s.title.getBoundingClientRect().height }));
  return { left: origin.left, top: origin.top, scrollers, covers, boxes };
}

const unionOf = (rects: readonly Rect[]): Rect => ({
  left: minOf(rects, (r) => r.left),
  top: minOf(rects, (r) => r.top),
  right: maxOf(rects, (r) => r.right),
  bottom: maxOf(rects, (r) => r.bottom),
});

const inside = (r: Rect, x: number, y: number): boolean => x >= r.left && x < r.right && y >= r.top && y < r.bottom;

const distance = (r: Rect, x: number, y: number): number =>
  Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));

/** How far `p` lies from `box`'s leading and trailing edges, along the way its rows run. */
function edgesFrom(box: Box, p: { x: number; y: number }): { lead: number; trail: number } {
  const { rect, across, rtl } = box;
  if (!across) return { lead: p.y - rect.top, trail: rect.bottom - p.y };
  return rtl ? { lead: rect.right - p.x, trail: p.x - rect.left } : { lead: p.x - rect.left, trail: rect.right - p.x };
}

/**
 * Beside the outermost fragment the row at `row` starts or ends, where `p` is within {@link FRAGMENT_EDGE} of the
 * row's leading or trailing edge, or past it: its top and bottom, or its sides for a row set across, the right one
 * leading in a right-to-left row.
 */
function besideFragment(frame: Frame, row: number, p: { x: number; y: number }): PrefDropMark | null {
  const box = frame.boxes[row]!;
  const { lead, trail } = edgesFrom(box, p);
  for (const f of box.fragments) {
    const rows = frame.boxes.flatMap((b, i) => (b.kind === 'row' && b.fragments.includes(f) ? [i] : []));
    const { path } = frame.boxes[f]!;
    if (rows[0] === row && lead < FRAGMENT_EDGE) return { path, where: 'before' };
    if (rows.at(-1) === row && trail <= FRAGMENT_EDGE) return { path, where: 'after' };
  }
  return null;
}

function hit(frame: Frame, form: Element, clientX: number, clientY: number): PrefDropMark | null {
  const now = form.getBoundingClientRect();
  const x = clientX - (now.left - frame.left);
  const y = clientY - (now.top - frame.top);
  /** The point in the coordinates `box` was measured in, or null where a scroller it lies in, or a title stuck over it,
   *  does not show it. */
  const pointIn = (box: Box): { x: number; y: number } | null => {
    const chain: Scroller[] = [];
    for (let i = box.scroller; i >= 0; i = frame.scrollers[i]!.parent) chain.unshift(frame.scrollers[i]!);
    let p = { x, y };
    // From the outermost in, each scroller's rect in the coordinates the point has reached, measured there.
    for (const at of chain) {
      if (!inside(at.rect, p.x, p.y)) return null;
      p = { x: p.x + (at.el.scrollLeft - at.left) * at.sx, y: p.y + (at.el.scrollTop - at.top) * at.sy };
    }
    const s = chain.at(-1);
    if (!s) return p;
    const c = frame.covers[box.cover];
    if (c) {
      // The title holds to the scroller's top edge from when its section reaches it until the section's end.
      const top = Math.min(s.rect.top + (s.el.scrollTop - s.top) * s.sy, c.rect.bottom - c.height);
      if (top > c.rect.top && p.y >= top && p.y < top + c.height) return null;
    }
    return p;
  };
  const nearest = (among: (box: Box) => boolean, within: number): number => {
    let best = -1;
    let bestD = within;
    frame.boxes.forEach((box, i) => {
      const p = among(box) ? pointIn(box) : null;
      const d = p ? distance(box.rect, p.x, p.y) : Infinity;
      if (d < bestD) { best = i; bestD = d; }
    });
    return best;
  };

  // The last box in document order holding the point is the deepest one.
  let found = -1;
  frame.boxes.forEach((box, i) => {
    const p = pointIn(box);
    if (p && inside(box.rect, p.x, p.y)) found = i;
  });
  if (found < 0) found = nearest((b) => b.kind === 'rail', RAIL_SNAP);
  if (found < 0) found = nearest((b) => b.kind === 'row' && b.owner === -1, ROW_SNAP);
  if (found < 0) return null;
  let box = frame.boxes[found]!;
  if (box.kind === 'group') {
    const among = found;
    const row = nearest((b) => b.kind === 'row' && (b.owner === among || b.fragments.includes(among)), ROW_SNAP);
    if (row < 0) return { path: box.path, where: 'into' };
    found = row;
    box = frame.boxes[row]!;
  }
  const p = pointIn(box)!;
  const { rect } = box;
  const beside = box.kind === 'row' ? besideFragment(frame, found, p) : null;
  if (beside) return beside;
  if (box.kind === 'rail') {
    const t = (p.y - rect.top) / (rect.bottom - rect.top);
    // The root's entry has nothing beside it: what it holds is the root's own.
    const where = box.path === '' || (t >= RAIL_EDGE && t <= 1 - RAIL_EDGE) ? 'into' : t < RAIL_EDGE ? 'before' : 'after';
    return { path: box.path, where, rail: true };
  }
  const { lead, trail } = edgesFrom(box, p);
  const before = lead < trail;
  return { path: box.path, where: before ? 'before' : 'after' };
}

/**
 * Where a drop at a client point inside `root` would land in the form there, which `root` is or holds: before or after
 * the leaf under it, by the half of its row the point is in, across for rows set side by side and for a bar's cells;
 * into the group under it; or, on a rail entry, beside it from either end and into it from the middle. Null over none
 * of those.
 *
 * A form drawing a `drop` is read as it lay before it drew one, so the answer never depends on the reflow the
 * last answer caused, and a pointer held still gets the same answer every time.
 */
export function prefDropTargetAt(root: Element, x: number, y: number): PrefDropMark | null {
  const el = root.ownerDocument.elementFromPoint?.(x, y);
  if (!el || !root.contains(el)) return null;
  const form = el.closest(`[${FORM_ATTR}]`);
  if (!form || !root.contains(form)) return null;
  let frame = frames.get(form);
  if (!frame || !form.hasAttribute(DROPPING_ATTR)) {
    frame = measure(form);
    frames.set(form, frame);
  }
  return hit(frame, form, x, y);
}

/**
 * The drop a form draws this render: `drop`, or none for the one render after a drag began, or `root` or `page`
 * changed under one, in which the form is measured afresh for `prefDropTargetAt` before it draws the drop again. A drag
 * that has begun draws what it opens, an empty fragment's slot, in that render, so the measure holds it.
 */
export function useDropFrame(
  form: RefObject<Element | null>, drop: PrefDrop | null | undefined, root: unknown, page: string,
): PrefDrop | null {
  const [settled, setSettled] = useState({ root, page, dragging: false });
  const same = settled.root === root && settled.page === page && settled.dragging;
  useLayoutEffect(() => {
    if (!drop) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- a drag that ended is measured afresh when the next begins
      if (settled.dragging) setSettled({ root, page, dragging: false });
      return;
    }
    if (same) return;
    if (form.current) frames.set(form.current, measure(form.current));
    setSettled({ root, page, dragging: true });
  }, [same, drop, form, root, page, settled.dragging]);
  return drop && same ? drop : null;
}
