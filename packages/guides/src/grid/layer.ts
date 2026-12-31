/**
 * Grid overlay — a reusable render layer that draws a world-space grid with
 * optional finer subdivisions and accent lines every N cells.
 *
 * The layer renders in world space — the caller is expected to have applied
 * any view transform to the canvas context already. To draw a highlighted
 * cell (snap-target preview), stack `createCellHighlightLayer` alongside
 * this one.
 */

import { type RenderLayer, type ChromeColorRole, chromeColorFrom, viewportWorldRect, type Dims } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import type { CommandStroke } from '@weasel-js/paint';
import type { PlaneUnits } from '@weasel-js/quantity';
import { transformPoint, invert, mat3, type Point, type Rect, type View } from '@weasel-js/geom';
import { mapLines, type GridLines, type GridSpacing } from './axes';
import { clipOf, rectOutline, withHoles } from './clip';
import { GRID_COLORS } from './gridColors';
import { hasArea, intersect, lattice, outlineBox, type LatticeStyles } from './lattice';
import { holesOver, paintOrder, type GridRegion } from './regions';
import { containerLines, gridLines, type GridScopes } from './reading';

/** Options for `createGridLayer`. */
export interface GridLayerOptions {
  /**
   * The grid's lines: a pitch for both axes, or a rule per axis (`{ x, y }`,
   * see `GridAxis`), an axis left out drawing none. Lengths are a bare
   * number in world (base) units or a tagged `{ value, unit }`, which needs
   * `unitSystem`.
   */
  spacing: GridSpacing;
  /** Optional unit system for resolving tagged `spacing` values. */
  unitSystem?: PlaneUnits;
  /** Read `spacing` in these scopes, in place of `unitSystem`: the root's
   *  system outside every region, and each region's own scope inside it. */
  scopes?: GridScopes;
  /** The containers drawing a lattice of their own, read every paint, each
   *  drawn in its own `frame` and cut out of every lattice it paints over
   *  (`regionAt`): `sceneGridRegions` builds them from a scene. */
  regions?: () => readonly GridRegion[];
  /**
   * The area to cover, in world units, read every paint with that paint's
   * view and canvas size; the part of it the canvas shows is drawn, and
   * nothing outside it, so a line on its edge shows its inner half. Lines
   * start at its own `x`/`y` unless `origin` is given. Omitted, the grid
   * covers whatever the canvas shows, with its lines measured from world
   * zero so they stay put as the view pans.
   */
  bounds?: (view: View, dims: Dims) => Rect;
  /** A point the root's lattice, and that of every region with no frame,
   *  passes through: give it the `origin` its snap source snaps from.
   *  Default the bounds' corner, else world `(0, 0)`. */
  origin?: Point;
  /** Lines every N cells get the accent style. A count, so a fraction rounds
   *  down; under 1, not finite, or left out, no accents. */
  accentEvery?: number;
  /** How many parts finer lines divide each cell into. A count, so a
   *  fraction rounds down; under 2, not finite, or left out, no finer lines. */
  subdivisions?: number;
  /** Per-band stroke styles, each in the theme's grid color where left out. Each is a Paint+width (etc.) — see `Stroke`. */
  style?: {
    line?: CommandStroke;
    accent?: CommandStroke;
    sub?: CommandStroke;
  };
}

const strokeIn = (data: unknown, role: ChromeColorRole): CommandStroke => ({
  paint: { kind: 'solid', color: chromeColorFrom(data, role) }, width: 1,
});

/** Build a `RenderLayer` that draws a world-space grid with optional accent lines and subdivisions. */
export function createGridLayer(opts: GridLayerOptions): RenderLayer<unknown> {
  return {
    id: 'grid',
    label: 'Grid',
    draw: (data, view, dims) => {
      const styles: LatticeStyles = {
        line: opts.style?.line ?? strokeIn(data, GRID_COLORS.line),
        accent: opts.style?.accent ?? strokeIn(data, GRID_COLORS.accent),
        sub: opts.style?.sub ?? strokeIn(data, GRID_COLORS.sub),
      };
      const bounds = opts.bounds?.(view, dims);
      // Only what the canvas shows of the bounds draws, so a page far larger than the view costs what is on screen.
      const seen = padded(viewportWorldRect(view, dims), view);
      const b = bounds ? intersect(bounds, seen) : seen;
      if (!hasArea(b)) return [];
      const anchor = opts.origin ?? (bounds ? { x: bounds.x, y: bounds.y } : { x: 0, y: 0 });
      // A stroke on the bounds' edge, and a turned region's lattice, reach past the bounds.
      const within = (children: DrawCommand[]): DrawCommand[] =>
        (bounds && children.length ? [{ kind: 'group', clip: clipOf([rectOutline(b)]), children }] : children);
      const root = lattice(b, placed(gridLines(opts.spacing, opts.unitSystem, opts.scopes), anchor), opts, view, styles);
      const order = paintOrder(opts.regions?.(), b);
      const holes = holesOver(order, -1, b);
      const children = holes.length ? [withHoles(rectOutline(b), holes, root)] : root;
      order.forEach(({ region: r, box }, i) => {
        const own = containerLines(r.spacing, opts.spacing, opts.unitSystem, opts.scopes, r.chain);
        const lines = own
          ? regionLattice(r, b, (at, frame) => lattice(at, placed(own, frame ? { x: 0, y: 0 } : anchor), opts, view, styles, frame))
          : [];
        if (lines.length) children.push(withHoles(r.outline, holesOver(order, i, intersect(box, b)), lines));
      });
      // World-space commands; drawLayers wraps in viewToMat3 automatically.
      return within(children);
    },
  };
}

/** `r` grown by a screen pixel each way, so a line just off the canvas
 *  still draws the half of it that is on. */
function padded(r: Rect, view: View): Rect {
  const px = 1 / Math.abs(view.scale.x);
  const py = 1 / Math.abs(view.scale.y);
  return { x: r.x - px, y: r.y - py, width: r.width + 2 * px, height: r.height + 2 * py };
}

/** `lines` moved to run from `anchor`. */
function placed(lines: GridLines, anchor: Point): GridLines {
  return { x: lines.x && mapLines(lines.x, 1, anchor.x), y: lines.y && mapLines(lines.y, 1, anchor.y) };
}

/**
 * What `draw` gives for the part of `area` inside `r`, as `r` draws it: in
 * its `frame`, through it, or in world where it has none. A frame with no
 * inverse draws nothing.
 */
function regionLattice(
  r: GridRegion, area: Rect, draw: (box: Rect, frame?: GridRegion['frame']) => DrawCommand[],
): DrawCommand[] {
  if (!r.frame) {
    const box = intersect(outlineBox(r.outline), area);
    return hasArea(box) ? draw(box) : [];
  }
  const back = invert(r.frame);
  if (!back) return [];
  const local = (ps: readonly Point[]) => outlineBox(ps.map((p) => {
    const [x, y] = transformPoint(back, p.x, p.y);
    return { x, y };
  }));
  const box = intersect(local(r.outline), local(rectOutline(area)));
  if (!hasArea(box)) return [];
  const lines = draw(box, r.frame);
  return lines.length ? [{ kind: 'group', transform: mat3.fromAffine(r.frame), children: lines }] : [];
}
