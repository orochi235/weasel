/**
 * The curvature comb path edit can draw over the open path.
 */

import { laidOver, PATH_TOOL_COLORS } from '../chromeColors';
import type { DrawCommand } from '@weasel-js/renderer';
import { curvatureComb, linePath, pathToAnchors, polylineFromPoints, type AnchorSet, type Point } from '@weasel-js/geom';
import type { PathEditExtension } from '@weasel-js/core';
import { isFiniteNumber } from '@weasel-js/registry';

/** Chrome-caps id the curvature comb is drawn under. Off by default. */
export const PATH_COMB_CHROME_ID = 'path-edit.comb';

/** How the curvature comb is drawn. */
export interface PathEditCombOptions {
  /** Tooth length per unit of curvature, in world units: a tooth over a
   *  stretch of radius r is `scale / r` long. Default 2000, which a value that
   *  is not a finite number also takes. */
  scale?: number;
  /** Teeth per segment, ends included. Default 24, which a value that is not a finite number also
   *  takes; at most 256. */
  samplesPerSegment?: number;
  /** Color of the teeth and of the line through their tips. */
  color?: string;
}

const COMB_DEFAULTS = { scale: 2000, samplesPerSegment: 24, color: PATH_TOOL_COLORS.comb.fallback };
/** The most teeth a segment stands, so a huge count cannot stall a frame. */
const MAX_SAMPLES = 256;

/** `opts` with each setting left out, or not a usable value, at its default, and the tooth count bounded. */
function combSettingsOf(opts: PathEditCombOptions) {
  const samples = isFiniteNumber(opts.samplesPerSegment) ? opts.samplesPerSegment : COMB_DEFAULTS.samplesPerSegment;
  return {
    scale: isFiniteNumber(opts.scale) ? opts.scale : COMB_DEFAULTS.scale,
    samplesPerSegment: Math.min(MAX_SAMPLES, samples),
    color: opts.color ?? COMB_DEFAULTS.color,
  };
}

/** Draw commands for `set`'s curvature comb, in screen space. */
export function combCommands(set: AnchorSet, toScreen: (p: Point) => Point, opts: PathEditCombOptions = {}): DrawCommand[] {
  const { scale, samplesPerSegment, color } = combSettingsOf(opts);
  const paint = { kind: 'solid' as const, color };
  const out: DrawCommand[] = [];
  for (const { teeth } of curvatureComb(set, { scale, samplesPerSegment })) {
    const tips = teeth.map((t) => toScreen({ x: t.tipX, y: t.tipY }));
    teeth.forEach((t, i) => {
      out.push({ kind: 'path', path: linePath(toScreen(t), tips[i]), stroke: { paint, width: 1 } });
    });
    out.push({ kind: 'path', path: polylineFromPoints(tips), stroke: { paint, width: 1.5 } });
  }
  return out;
}

/** The comb as a path-edit extension, drawn while chrome-caps shows
 *  {@link PATH_COMB_CHROME_ID}. `options` is read every frame. */
export function createCombExtension(options: () => PathEditCombOptions | undefined = () => undefined): PathEditExtension {
  return {
    id: 'curvatureComb',
    marks: (ctx) => (ctx.isVisible(PATH_COMB_CHROME_ID)
      // The drawn curve's: a spiro's edit path is its straight-sided control polygon.
      ? combCommands(pathToAnchors(ctx.drawnPath) as AnchorSet, ctx.toScreen, laidOver<PathEditCombOptions>({ color: ctx.color(PATH_TOOL_COLORS.comb) }, options()))
      : []),
  };
}
