/**
 * The poise lines path edit can draw over the open path: one per curved
 * segment, from its first handle's tip to its second's, with the grip
 * `poiseHandles` drags at the middle, pressed as `poise:N`. A grip lying wholly
 * under the path's anchors and handles, which a press reaches first, is
 * neither drawn nor pressed.
 */

import { laidOver, PATH_TOOL_COLORS } from '../chromeColors';
import type { DrawCommand } from '@weasel-js/renderer';
import { circlePath, poiseLines, linePath, type AnchorSet, type Point } from '@weasel-js/geom';
import { CHROME_COLORS, type PathEditExtension, type PathEditTarget } from '@weasel-js/core';
import { anchorSquares, coveredBy } from '../shared/hitSquares';

/** Chrome-caps id the poise lines and their grips are drawn and hit-tested
 *  under. Off by default. */
export const PATH_POISE_CHROME_ID = 'path-edit.poise';

/** How the poise lines are drawn. */
export interface PathEditPoiseStyle {
  /** Color of the line between a segment's handle tips and of its grip's rim. */
  color?: string;
  /** Fill of the grip. */
  gripFill?: string;
  /** Radius of the grip, in screen px. Default 4. */
  gripRadiusPx?: number;
}

const POISE_DEFAULTS: Required<PathEditPoiseStyle> = {
  color: PATH_TOOL_COLORS.poise.fallback,
  gripFill: CHROME_COLORS.anchorFill.fallback,
  gripRadiusPx: 4,
};

/** Draw commands for `set`'s poise lines and their grips, in screen space. */
export function poiseCommands(set: AnchorSet, toScreen: (p: Point) => Point, style: PathEditPoiseStyle = {}): DrawCommand[] {
  return linesAndGrips(set, toScreen, style, () => true);
}

function linesAndGrips(
  set: AnchorSet, toScreen: (p: Point) => Point, style: PathEditPoiseStyle, gripShows: (grip: Point) => boolean,
): DrawCommand[] {
  const { color, gripFill, gripRadiusPx } = laidOver(POISE_DEFAULTS, style);
  const paint = { kind: 'solid' as const, color };
  const out: DrawCommand[] = [];
  for (const line of poiseLines(set)) {
    out.push({
      kind: 'path',
      path: linePath(toScreen(line.from), toScreen(line.to)),
      stroke: { paint, width: 1 },
    });
    if (!gripShows(line.grip)) continue;
    const grip = toScreen(line.grip);
    out.push({
      kind: 'path',
      path: circlePath(grip.x, grip.y, gripRadiusPx),
      fill: { paint: { kind: 'solid', color: gripFill } },
      stroke: { paint, width: 1.5 },
    });
  }
  return out;
}

/** How far from its center a grip takes a press: its drawn radius, and never less than the anchors' reach, so a grip
 *  is pressed alike whether its radius is the default or given as it. Left to the host without the anchors' reach. */
function gripHitPx(target: Pick<PathEditTarget, 'anchorHitPx'>, style: PathEditPoiseStyle): number | undefined {
  const drawn = style.gripRadiusPx ?? POISE_DEFAULTS.gripRadiusPx;
  return target.anchorHitPx !== undefined ? Math.max(drawn, target.anchorHitPx) : style.gripRadiusPx;
}

/** Whether a grip pressed out to `gripPx`, the anchors' own reach when left out, takes a press anywhere past the
 *  anchors and handles of `target`. */
function gripReached(target: PathEditTarget, gripPx: number | undefined): (grip: Point) => boolean {
  const { scale } = target;
  const above = anchorSquares(target);
  if (!scale || !above) return () => true;
  const covered = coveredBy(above, gripPx ?? above.half);
  return (grip) => !covered({ x: grip.x * scale.x, y: grip.y * scale.y });
}

/** The poise lines as a path-edit extension: drawn, and their grips
 *  pressed, while chrome-caps shows {@link PATH_POISE_CHROME_ID}. */
export function createPoiseExtension(style: PathEditPoiseStyle = {}): PathEditExtension {
  return {
    id: 'poise',
    marks: (ctx) => (ctx.isVisible(PATH_POISE_CHROME_ID)
      ? linesAndGrips(ctx.anchors, ctx.toScreen, laidOver<PathEditPoiseStyle>({
        color: ctx.color(PATH_TOOL_COLORS.poise), gripFill: ctx.color(CHROME_COLORS.anchorFill),
      }, style), gripReached(ctx, gripHitPx(ctx, style)))
      : []),
    parts: (target) => {
      const hitRadiusPx = gripHitPx(target, style);
      const reached = gripReached(target, hitRadiusPx);
      return poiseLines(target.anchors).filter((line) => reached(line.grip)).map((line) => ({
        x: line.grip.x,
        y: line.grip.y,
        hitRadiusPx,
        hitKind: `poise:${line.flat}`,
        chromeId: PATH_POISE_CHROME_ID,
      }));
    },
  };
}
