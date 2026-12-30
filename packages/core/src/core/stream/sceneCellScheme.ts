import { createPlaneScheme, type PlaneTileKey, type PlaneTileView, type TileScheme, type WantedTile } from '@weasel-js/tiles';

export interface SceneCellView extends PlaneTileView {
  capped: boolean;
}

type Span = readonly [left: number, top: number, right: number, bottom: number];
const count = ([left, top, right, bottom]: Span): number => (right - left + 1) * (bottom - top + 1);

function axisSpan(lo: number, hi: number, size: number, margin: number): number {
  const whole = Math.floor(margin);
  const fraction = (margin - whole) * size;
  return Math.ceil((hi + fraction) / size) - Math.floor((lo - fraction) / size) + whole * 2;
}

function clip([left, top, right, bottom]: Span, x: number, y: number, radius: number): Span {
  return [
    Math.max(left, Math.ceil(x - radius)), Math.max(top, Math.ceil(y - radius)),
    Math.min(right, Math.floor(x + radius)), Math.min(bottom, Math.floor(y + radius)),
  ];
}

function closest(bounds: Span, x: number, y: number, limit: number): WantedTile<PlaneTileKey>[] {
  let candidates = bounds;
  if (count(bounds) > limit) {
    let radius = 0.5;
    while (count(clip(bounds, x, y, radius)) < limit) radius *= 2;
    // A square containing enough cells gives a distance bound for the last nearest cell.
    candidates = clip(bounds, x, y, radius * Math.SQRT2);
  }
  const [left, top, right, bottom] = candidates;
  const wanted: WantedTile<PlaneTileKey>[] = [];
  for (let row = top; row <= bottom; row++) {
    for (let column = left; column <= right; column++) {
      wanted.push({ key: { z: 0, x: column, y: row }, priority: Math.hypot(column - x, row - y) });
    }
  }
  if (wanted.length <= limit) return wanted;
  wanted.sort((a, b) => a.priority - b.priority);
  wanted.length = limit;
  return wanted;
}

export function createSceneCellScheme(size: number, cap: number): TileScheme<PlaneTileKey, SceneCellView> {
  const plane = createPlaneScheme(size);
  const fixed = (level: number): void => {
    if (level !== 0) throw new RangeError(`streamScene: no cell level ${level}`);
  };
  return {
    ...plane,
    levelFor: () => 0,
    shownCount(view, level) {
      fixed(level);
      return Math.min(cap, plane.shownCount!(view, level));
    },
    wanted(view, level, ring = true) {
      fixed(level);
      const x0 = view.box[0]!, y0 = view.box[1]!, x1 = view.box[2]!, y1 = view.box[3]!;
      if (!(x1 > x0) || !(y1 > y0)) return [];
      const margin = ring ? Math.max(0, view.ring ?? 1) : 0;
      if (axisSpan(x0, x1, size, margin) * axisSpan(y0, y1, size, margin) <= cap) {
        return plane.wanted(view, level, ring);
      }
      plane.shownCount!(view, level);
      view.capped = true;

      const screen: Span = [Math.floor(x0 / size), Math.floor(y0 / size), Math.ceil(x1 / size) - 1, Math.ceil(y1 / size) - 1];
      const x = (x0 / size + x1 / size) / 2 - 0.5;
      const y = (y0 / size + y1 / size) / 2 - 0.5;
      const on = closest(screen, x, y, cap);
      if (on.length === cap) return on;
      const [left, top, right, bottom] = screen;
      const whole = Math.floor(margin);
      const fraction = (margin - whole) * size;
      const grown: Span = [
        Math.floor((x0 - fraction) / size) - whole, Math.floor((y0 - fraction) / size) - whole,
        Math.ceil((x1 + fraction) / size) - 1 + whole, Math.ceil((y1 + fraction) / size) - 1 + whole,
      ];
      const near = closest(grown, x, y, cap)
        .filter(({ key }) => key.x < left || key.x > right || key.y < top || key.y > bottom);
      for (const cell of near.slice(0, cap - on.length)) on.push({ ...cell, ring: true });
      return on;
    },
  };
}
