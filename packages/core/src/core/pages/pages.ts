import { axisAlignedBounds } from '../geometry/unionBounds';
import { unionRects, maxOf, wrapPositive } from '@weasel-js/geom';
import { isFiniteNumber, isPlainObject } from '@weasel-js/registry';
import type { Bounds } from '@weasel-js/routing';

/** One page of a document: a sheet of a fixed size, in world units. */
export interface Page {
  readonly id: string;
  readonly name?: string;
  readonly width: number;
  readonly height: number;
  /** What other packages keep on the page, each under its owner's key (`'diagram:graph'`). Every page edit
   *  carries it, and the page's placement copies it. */
  readonly meta?: Readonly<Record<string, unknown>>;
}

/** A page and where it sits in world space. */
export interface PlacedPage extends Page {
  readonly x: number;
  readonly y: number;
  /** Its place in the document's page order. */
  readonly index: number;
}

/** Options for {@link layoutPages}. */
export interface PageLayoutOptions {
  /** Which way the pages run. Default `'row'`. */
  direction?: 'row' | 'column';
  /** World units between neighbors. Default 40. */
  gap?: number;
  /** Where a page sits across the run, against the largest page. Default `'start'`. */
  align?: 'start' | 'center' | 'end';
  /** Where the first page's run starts. Default the world origin. */
  origin?: { readonly x: number; readonly y: number };
}

export function pageMetadataFault({ name, meta }: { name?: unknown; meta?: unknown }): string | null {
  if (name !== undefined && typeof name !== 'string') return 'a name that is not a string';
  if (meta !== undefined && !isPlainObject(meta)) return 'a meta that is not an object';
  return null;
}

const ALIGN = { start: 0, center: 0.5, end: 1 } as const;
const DIRECTIONS: readonly unknown[] = ['row', 'column'];

/** What is wrong with `value` as {@link PageLayoutOptions}, as a phrase after its name ("has a `gap` that is not
 *  a finite number"), or `null` when `layoutPages` can read it. Keys it does not know are left alone. */
export function pageLayoutFault(value: unknown): string | null {
  if (!isPlainObject(value)) return 'is not an object';
  const { direction, gap, align, origin } = value;
  if (direction !== undefined && !DIRECTIONS.includes(direction)) return "has a `direction` that is neither 'row' nor 'column'";
  if (gap !== undefined && !isFiniteNumber(gap)) return 'has a `gap` that is not a finite number';
  if (align !== undefined && !(typeof align === 'string' && Object.hasOwn(ALIGN, align))) {
    return "has an `align` that is not 'start', 'center' or 'end'";
  }
  if (origin !== undefined && !(isPlainObject(origin) && isFiniteNumber(origin.x) && isFiniteNumber(origin.y))) {
    return 'has an `origin` that is not a finite point';
  }
  return null;
}

export function isPageDimension(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

export function pageSizeFault(pose: unknown): string | null {
  const box = pose as Partial<Pick<Page, 'width' | 'height'>> | null | undefined;
  return isPageDimension(box?.width) && isPageDimension(box?.height)
    ? null : 'requires finite, nonnegative width and height';
}

/**
 * Place a document's pages in one world space, in order, so a single scene,
 * view, and history serve all of them. With the defaults the first page's
 * top-left corner is the world origin, where a one-page document's page is.
 * Throws on two pages with one id, and on options it cannot read ({@link pageLayoutFault}).
 */
export function layoutPages(pages: readonly Page[], options: PageLayoutOptions = {}): PlacedPage[] {
  const fault = pageLayoutFault(options);
  if (fault !== null) throw new Error(`layoutPages: the layout ${fault}`);
  const { direction = 'row', gap = 40, align = 'start', origin = { x: 0, y: 0 } } = options;
  const row = direction === 'row';
  const across = Math.max(0, maxOf(pages, (p) => (row ? p.height : p.width)));
  const seen = new Set<string>();
  let along = 0;
  return pages.map((page, index) => {
    const size = pageSizeFault(page);
    if (size !== null) throw new Error(`layoutPages: page "${page.id}" ${size}`);
    if (seen.has(page.id)) throw new Error(`layoutPages: two pages have the id "${page.id}"`);
    seen.add(page.id);
    const offset = (across - (row ? page.height : page.width)) * ALIGN[align];
    const placed = {
      ...page,
      x: origin.x + (row ? along : offset),
      y: origin.y + (row ? offset : along),
      index,
    };
    along += (row ? page.width : page.height) + gap;
    return placed;
  });
}

/** Laid out from zero, with the run's bounds relative to that layout origin. */
export function pageRunGeometry(pages: readonly Page[], layout: Omit<PageLayoutOptions, 'origin'>) {
  const placed = layoutPages(pages, { ...layout, origin: { x: 0, y: 0 } });
  const bounds = unionRects(placed) ?? { x: 0, y: 0, width: 0, height: 0 };
  return { placed, bounds };
}

/** The name page `index` of the page order shows: its own, else "Page" and its place. */
export function pageName(page: { readonly name?: string | undefined }, index: number): string {
  return page.name ?? `Page ${index + 1}`;
}

/** The page under a world point, or `null` between and outside them. A point on an edge is on the page. */
export function pageAt(
  pages: readonly PlacedPage[],
  point: { readonly x: number; readonly y: number },
): PlacedPage | null {
  return pageOfBounds(pages, { x: point.x, y: point.y, width: 0, height: 0 });
}

/** How much of `b` lies on `page`: the overlap's area, then, for an overlap of no area, its width plus height,
 *  which ranks a box of no area (a straight line) by the length of it on the page. `null` when they do not
 *  overlap: a box only touching
 *  the page counts only along an axis where the box itself has no extent, as a point or a line on an edge does. */
function pageOverlap(page: Bounds, b: Bounds): readonly [area: number, span: number] | null {
  const w = axisOverlap(page.x, page.width, b.x, b.width);
  const h = axisOverlap(page.y, page.height, b.y, b.height);
  if (w < 0 || h < 0) return null;
  const area = w * h;
  return [area, area > 0 ? 0 : w + h];
}

function axisOverlap(start: number, size: number, lo: number, extent: number): number {
  const span = Math.min(start + size, lo + extent) - Math.max(start, lo);
  return span === 0 && extent > 0 ? -1 : span;
}

export function pageOverlaps(page: Bounds, box: Bounds): boolean {
  return axisOverlap(page.x, page.width, box.x, box.width) >= 0
    && axisOverlap(page.y, page.height, box.y, box.height) >= 0;
}

/**
 * The page a world-space box’s axis-aligned drawn bounds belong to: the one it overlaps most, the earlier
 * of two it overlaps equally, and `null` when it overlaps none. A box of no
 * area, such as a straight line's, overlaps most the page holding most of its
 * length. This is the rule that says which page an object is on.
 */
export function pageOfBounds(pages: readonly PlacedPage[], bounds: Bounds): PlacedPage | null {
  return pageOfRect(pages, pageBoundsRect(bounds));
}

/** The axis-aligned drawn rectangle used for page overlap, distance, and placement. */
export function pageBoundsRect(bounds: Bounds): Bounds {
  return bounds.rotation || bounds.transform !== undefined || bounds.width < 0 || bounds.height < 0
    ? axisAlignedBounds(bounds)
    : bounds;
}

function pageOfRect(pages: readonly PlacedPage[], bounds: Bounds): PlacedPage | null {
  let best: PlacedPage | null = null;
  let most: readonly [number, number] = [-1, -1];
  for (const page of pages) {
    const o = pageOverlap(page, bounds);
    if (o !== null && (o[0] > most[0] || (o[0] === most[0] && o[1] > most[1]))) {
      best = page;
      most = o;
    }
  }
  return best;
}

function gap(page: PlacedPage, b: Bounds): number {
  const dx = Math.max(page.x - (b.x + b.width), b.x - (page.x + page.width), 0);
  const dy = Math.max(page.y - (b.y + b.height), b.y - (page.y + page.height), 0);
  return Math.hypot(dx, dy);
}

/**
 * The page a world-space box’s axis-aligned drawn bounds are held by: the one it is on (`pageOfBounds`),
 * else the one nearest it by the box-to-box gap, the earlier of two equally
 * near. `null` only with no pages. Used where every object must land on some
 * page, such as an export; `pageOfBounds` stays the rule for what is on one.
 */
export function pageHolding(pages: readonly PlacedPage[], bounds: Bounds): PlacedPage | null {
  const rect = pageBoundsRect(bounds);
  const on = pageOfRect(pages, rect);
  if (on !== null) return on;
  let best: PlacedPage | null = null;
  let least = Infinity;
  for (const page of pages) {
    const d = gap(page, rect);
    if (d < least) {
      best = page;
      least = d;
    }
  }
  return best;
}

/**
 * The page `step` places along the page order from the one with id `current`:
 * the next slide is `1`, the one before is `-1`. `null` past either end, unless
 * `wrap`. With no current page in the list, a step forward starts at the first
 * page and a step back at the last.
 */
export function adjacentPage(
  pages: readonly PlacedPage[],
  current: string | null,
  step: number,
  options: { wrap?: boolean } = {},
): PlacedPage | null {
  const n = pages.length;
  if (n === 0) return null;
  const at = pages.findIndex((p) => p.id === current);
  if (at < 0) return pages[step < 0 ? n - 1 : 0] ?? null;
  const to = at + step;
  return pages[options.wrap ? wrapPositive(to, n) : to] ?? null;
}

/** The box around every page, or `null` for a document with none. */
export function pagesBounds(pages: readonly PlacedPage[]): Bounds | null {
  return unionRects(pages);
}
