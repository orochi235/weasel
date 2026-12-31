/**
 * Guides overlay — a screen-space render layer that draws each guide as a
 * thin line, projecting the guide's world offset through the active view.
 * A guide with a `span` draws as a segment over that span with a tick at each
 * end; one without spans the full canvas. It also draws equal-spacing gaps
 * (`SpacingGap`) as ticked segments labeled with their size.
 *
 * Guides are not scene objects; they live outside the scene and are managed
 * via `useGuides`. Pair with `guideSnapSource` (snap source) to keep
 * the visual guide and the snap target in lockstep.
 */

import { CHROME_COLORS, chromeColorFrom } from '@weasel-js/core';
import { measuredSegmentCommands, tickedSegment, type RenderLayer } from '@weasel-js/core';
import { dashPattern, type CommandStroke } from '@weasel-js/paint';
import { viewWorldToScreen } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { Guide, SpacingGap } from './types';

/** Options for `createGuidesLayer`. */
export interface GuidesLayerOptions {
  /** Stable getter for the live guide list — typically `useGuides().getGuides`. */
  getGuides: () => readonly Guide[];
  /** Where the layer hears that `getGuides` changed, so the canvas repaints:
   *  `useGuides().subscribe`. */
  subscribe?: (listener: () => void) => () => void;
  /** Stable getter for the equal-spacing gaps to draw, such as
   *  `matchSpacing`'s. */
  getGaps?: () => readonly SpacingGap[];
  /** Where the layer hears that `getGaps` changed, so gaps cleared with no
   *  other change (a drag canceled before it moved) stop drawing. */
  subscribeGaps?: (listener: () => void) => () => void;
  /** `'span'` (default) draws a guide that carries a `span` as a segment over
   *  it; `'full'` draws every guide across the whole canvas. */
  extent?: 'span' | 'full';
  /** Length in CSS px of the tick across each end of a segment. 0 for none.
   *  Default 6. */
  ticks?: number;
  /** Label each gap with its size: `true` (default) prints it rounded to a
   *  whole world unit, a function formats it, `false` omits the label. */
  gapLabels?: boolean | ((size: number) => string);
  /** Stroke width in CSS pixels. Default 1. */
  lineWidth?: number;
  /** The guide lines' color, and the gaps' without a `gapColor`. Default the
   *  theme's `canvas-guide`, a subtle blue. */
  color?: string;
  /** The gap markers' color, their labels' fill included. Default `color`. */
  gapColor?: string;
  /** Dash pattern for the guide lines, in CSS px. Default solid. Gap
   *  markers stay solid. */
  dash?: number[];
  /** Override the layer id. Useful if a consumer needs more than one
   *  guides-layer (e.g. user-guides vs. system-guides). */
  id?: string;
  /** Override the layer label. */
  label?: string;
}

/** The layer's `subscribe`: one hearing both the guides and the gaps, or none when `opts` names neither. */
function subscriptionOf(opts: GuidesLayerOptions): Pick<RenderLayer<unknown>, 'subscribe'> {
  if (!opts.subscribe && !opts.subscribeGaps) return {};
  return {
    subscribe: (listener) => {
      const offGuides = opts.subscribe?.(listener);
      let offGaps: (() => void) | undefined;
      try {
        offGaps = opts.subscribeGaps?.(listener);
      } catch (error) {
        offGuides?.();
        throw error;
      }
      return () => { offGuides?.(); offGaps?.(); };
    },
  };
}

/**
 * The part of a segment from `a` to `b` along one screen axis that can show on a canvas `size` long, with `margin` to
 * spare past each edge, or null when none of it can. An end past the margin, an infinite one included, is moved to
 * just outside it, so the tick drawn there is off the canvas. A clipped finite start moves by whole dash periods from
 * the true one, so the dashes stand where the whole segment would put them however the view pans; an infinite start
 * counts them from the finite end.
 */
export function visibleRun(a: number, b: number, size: number, margin: number, dash: readonly number[] | undefined): [number, number] | null {
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  const [lo, hi] = [-margin, size + margin];
  if (Math.max(a, b) < lo || Math.min(a, b) > hi) return null;
  if (a === b) return [a, b];
  const dir = b > a ? 1 : -1;
  // Where the run enters and leaves the canvas, in its own direction.
  const [enter, leave] = dir > 0 ? [lo, hi] : [hi, lo];
  const end = (b - leave) * dir > 0 ? leave : b;
  if ((enter - a) * dir <= 0) return [a, end];
  const pattern = dashPattern(dash);
  const cycle = Array.isArray(pattern) ? pattern.reduce((p, q) => p + q, 0) * (pattern.length % 2 + 1) : 0;
  if (!(cycle > 0) || (!Number.isFinite(a) && !Number.isFinite(b))) return [enter, end];
  const start = Number.isFinite(a)
    ? a + dir * Math.floor(((enter - a) * dir) / cycle) * cycle
    : b - dir * Math.ceil(((b - enter) * dir) / cycle) * cycle;
  return [start, end];
}

/** Build a `RenderLayer` that draws guide lines and spacing gaps in screen
 *  space, projected from world coordinates via the active view. */
export function createGuidesLayer(opts: GuidesLayerOptions): RenderLayer<unknown> {
  const lineWidth = opts.lineWidth ?? 1;
  const ticks = opts.ticks ?? 6;
  const spanned = (opts.extent ?? 'span') === 'span';
  const format = opts.gapLabels === false ? null
    : typeof opts.gapLabels === 'function' ? opts.gapLabels
    : (n: number) => String(Math.round(n)).replace('-', '\u2212');

  return {
    id: opts.id ?? 'guides',
    label: opts.label ?? 'Guides',
    space: 'screen',
    ...subscriptionOf(opts),
    draw: (data, view, dims) => {
      const guides = opts.getGuides();
      const gaps = opts.getGaps?.() ?? [];
      if (guides.length === 0 && gaps.length === 0) return [];
      const color = opts.color ?? chromeColorFrom(data, CHROME_COLORS.guide);
      const gapColor = opts.gapColor ?? color;
      const stroke: CommandStroke = {
        paint: { kind: 'solid', color }, width: lineWidth, ...(opts.dash?.length ? { dash: opts.dash } : {}),
      };
      const gapStroke: CommandStroke = { paint: { kind: 'solid', color: gapColor }, width: lineWidth };
      const out: DrawCommand[] = [];
      for (const g of guides) {
        const span = spanned ? g.span : undefined;
        // How far to each side of the line its drawing goes, with some to spare.
        const reach = lineWidth + (span ? Math.max(0, ticks) / 2 : 0);
        const across = g.axis === 'x' ? dims.width : dims.height;
        const along = g.axis === 'x' ? dims.height : dims.width;
        const at = viewWorldToScreen(view, { x: g.offset, y: g.offset });
        const c = g.axis === 'x' ? at.x : at.y;
        if (!(c >= -reach && c <= across + reach)) continue;
        let run: [number, number] | null = [0, along];
        if (span) {
          const ends = [span.min, span.max].map((v) => viewWorldToScreen(view, { x: v, y: v })[g.axis === 'x' ? 'y' : 'x']);
          run = visibleRun(ends[0]!, ends[1]!, along, reach, opts.dash);
        }
        if (run === null) continue;
        const path = g.axis === 'x'
          ? tickedSegment(c, run[0], c, run[1], span ? ticks : 0, 'y')
          : tickedSegment(run[0], c, run[1], c, span ? ticks : 0, 'x');
        out.push({ kind: 'path', path, stroke });
      }

      for (const g of gaps) {
        const a = viewWorldToScreen(view, g.axis === 'x' ? { x: g.min, y: g.at } : { x: g.at, y: g.min });
        const b = viewWorldToScreen(view, g.axis === 'x' ? { x: g.max, y: g.at } : { x: g.at, y: g.max });
        out.push(...measuredSegmentCommands(a.x, a.y, b.x, b.y, ticks, gapStroke, format?.(g.max - g.min) ?? null, gapColor, g.axis));
      }
      return out;
    },
  };
}
