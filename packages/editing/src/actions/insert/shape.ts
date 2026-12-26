import type { DragSample } from '@weasel-js/routing';
import { insertPreviewExtent, type InsertPoint, type InsertEnds, type InsertExtras } from '@weasel-js/core/engine';
import { applyUserRotation, buildExtras, leastRadius, raiseRadius } from './extras';
import { insertRectFor, effectiveOriginMode } from './geometry';
import type { InsertFrame } from './session';
import { minSizeOf, type MinSize } from '@weasel-js/core';
import { insertStyleOf, type InsertStyle } from './style';
import type { InsertParams } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';

/** The node kind a binding's resolved params ask for. */
export function insertKind(resolved: Readonly<Partial<InsertParams>> | undefined): string {
  return resolved?.kind ?? 'rect';
}

/** The effective endpoints: `shaped`, plus — for the `line` kind only — the
 *  alt/center reading as "mirror the pointer through the start" rather than
 *  "grow a symmetric AABB". */
function resolveEndpoints(
  shaped: InsertFrame['shaped'],
  kind: string,
  mode: 'corner' | 'center',
): { start: InsertPoint; current: InsertPoint } {
  let { start } = shaped;
  const { current } = shaped;

  // A line has no area, so "from center" means the drag is a half-line:
  // the line's start is the pointer mirrored through the press point.
  if (kind === 'line' && mode === 'center') {
    start = { x: start.x - (current.x - start.x), y: start.y - (current.y - start.y) };
  }
  return { start, current };
}

/** `current` moved out from `start` until the box they make is no smaller
 *  than `min`, along the way the drag went (rightward and down when it has
 *  not gone either way). */
function reachMinimum(
  start: InsertPoint,
  current: InsertPoint,
  min: MinSize,
  mode: 'corner' | 'center',
): InsertPoint {
  // A center drag makes a box twice its reach.
  const k = mode === 'center' ? 0.5 : 1;
  const reach = (d: number, m: number) => (Math.abs(d) >= m * k ? d : (d < 0 ? -1 : 1) * m * k);
  return {
    ...current,
    x: start.x + reach(current.x - start.x, min.width),
    y: start.y + reach(current.y - start.y, min.height),
  };
}

/** Kinds a minimum size does not apply to: a line has no area, and a pencil
 *  trail is drawn where the pointer went. */
const NO_MINIMUM = new Set(['line', 'pencil']);

/** Whether a minimum size (`minSize`) applies to an insert of `kind`, floors its extent and stays on the node. */
export function takesMinimum(kind: string): boolean {
  return !NO_MINIMUM.has(kind);
}

/** Whether `size` is one an insert of `kind` can be placed at: finite on both sides, and positive on both, but for
 *  a line, which has no area and may be 0 on one side (an axis-aligned line), never on both, and never negative. */
export function placeableSize(kind: string, size: { width: number; height: number }): boolean {
  const { width, height } = size;
  if (!Number.isFinite(width) || !Number.isFinite(height)) return false;
  if (kind === 'line') return width >= 0 && height >= 0 && (width > 0 || height > 0);
  return width > 0 && height > 0;
}

export interface InsertShape {
  bounds: Rect;
  extras: InsertExtras;
  /** The drag `bounds` came from. */
  ends: InsertEnds;
}

/** The shape an insert has at `frame`. The live overlay and the commit both
 *  read it from here, so they can't disagree. Extras are derived with the
 *  effective origin mode, so polygon/star center+radius follow the live Alt
 *  toggle and not the binding's nominal `originMode`. */
export function insertShape(
  resolved: Readonly<Partial<InsertParams>> | undefined,
  frame: Pick<InsertFrame, 'shaped' | 'altHeld'>,
  points: ReadonlyArray<DragSample> | null,
  userRotation: number,
  /** The snap's landing for an end at `p` (`SpanSnap.landingAt`). */
  landingAt?: (p: InsertPoint) => unknown,
  /** The point that picked the container (`InsertEnds.site`). */
  site?: InsertPoint,
): InsertShape {
  const mode = effectiveOriginMode(resolved?.['originMode'], frame.altHeld);
  const kind = insertKind(resolved);
  const { start, current: aim } = resolveEndpoints(frame.shaped, kind, mode);
  // A minimum grows the extent only: a radial shape still turns the way the pointer went.
  const extras = buildExtras(
    { ...(resolved ?? {}), originMode: mode },
    start.x, start.y, aim.x, aim.y,
    points,
  );
  applyUserRotation(extras, userRotation);
  const min = takesMinimum(kind) ? minSizeOf(resolved) : null;
  // A radial shape is held to its minimum as drawn, so its box grows to hold the radius that takes.
  const least = min && leastRadius(extras, min);
  if (least !== null) raiseRadius(extras, least);
  const reach = least === null ? min : { width: least * 2, height: least * 2 };
  const current = reach ? reachMinimum(start, aim, reach, mode) : aim;
  // A line's resolved ends are already its box's corners, from center or not.
  const bounds = insertRectFor(start.x, start.y, current.x, current.y, kind === 'line' ? 'corner' : mode);
  // The node keeps the minimum it was drawn to, whatever its kind's extras hold.
  if (min) (extras as { minSize?: MinSize }).minSize = min;
  const style = insertStyleOf(resolved);
  if (style) (extras as { style?: InsertStyle }).style = style;
  // A from-center line's drag starts at its center, not at the end mirrored from the pointer.
  const from = frame.shaped.start;
  const landings = landingAt && endLandings(landingAt(from), landingAt(current));
  const drag: InsertEnds = {
    start: { x: from.x, y: from.y },
    end: { x: current.x, y: current.y },
    ...(mode === 'center' ? { fromCenter: true } : {}),
    ...(landings ? { landings } : {}),
    ...(site ? { site: { x: site.x, y: site.y } } : {}),
  };
  return { bounds, extras, ends: drag };
}

function endLandings(start: unknown, end: unknown): InsertEnds['landings'] | undefined {
  if (start === undefined && end === undefined) return undefined;
  return { ...(start !== undefined ? { start } : {}), ...(end !== undefined ? { end } : {}) };
}

/** Whether a drag produced enough extent to be worth committing. The test
 *  is kind-aware because "zero size" isn't one shape:
 *   - pencil: a sample trail can be meaningful even when start ≈ end
 *     (a closed loop), so only a trail with no samples is degenerate.
 *   - line: has no area by construction. An axis-aligned line has a
 *     zero-height (or zero-width) AABB and is perfectly valid — only
 *     a zero-LENGTH drag is degenerate. (Shift-constrain makes
 *     axis-aligned the common case, which is how this surfaced.)
 *   - everything else: a zero extent in either axis is degenerate, the
 *     extent being the shape the preview draws and the dep mints
 *     (`insertPreviewExtent`): a from-center polygon's is its radius, not the box. */
export function isCommittableExtent(bounds: Rect, extras: InsertExtras): boolean {
  const kind = extras.kind;
  if (kind === 'pencil') return ((extras as { samples?: readonly unknown[] }).samples?.length ?? 0) > 0;
  if (kind === 'line') return bounds.width !== 0 || bounds.height !== 0;
  const { width, height } = insertPreviewExtent({ shape: kind, bounds, extras }).bounds;
  return width !== 0 && height !== 0;
}
