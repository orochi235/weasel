import type { DragSample } from '@weasel-js/routing';
import { insertPreviewExtent, type InsertPoint, type InsertEnds, type InsertExtras } from '@weasel-js/core/engine';
import { applyUserRotation, buildExtras, floorRadius } from './extras';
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
 *  alt/center reading as "mirror the start around the pointer" rather than
 *  "grow a symmetric AABB". */
function resolveEndpoints(
  shaped: InsertFrame['shaped'],
  kind: string,
  mode: 'corner' | 'center',
): { start: InsertPoint; current: InsertPoint } {
  let { start } = shaped;
  const { current } = shaped;

  // A line has no area, so "from center" means the drag is a half-line:
  // mirror the start to the far side of the pointer.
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

/** The box a drag between `shaped`'s endpoints draws in `mode`, and the
 *  endpoints it resolves them to: a line's start mirrored from center, and
 *  the end moved out to the binding's minimum size. `aim` is the end before
 *  that move, where the pointer went. */
export function insertBox(
  resolved: Readonly<Partial<InsertParams>> | undefined,
  shaped: InsertFrame['shaped'],
  mode: 'corner' | 'center',
): { start: InsertPoint; current: InsertPoint; aim: InsertPoint; bounds: Rect; min: MinSize | null } {
  const kind = insertKind(resolved);
  const ends = resolveEndpoints(shaped, kind, mode);
  const { start } = ends;
  const min = NO_MINIMUM.has(kind) ? null : minSizeOf(resolved);
  const current = min ? reachMinimum(start, ends.current, min, mode) : ends.current;
  // A line's resolved ends are already its box's corners, from center or not.
  const bounds = insertRectFor(start.x, start.y, current.x, current.y, kind === 'line' ? 'corner' : mode);
  return { start, current, aim: ends.current, bounds, min };
}

export interface InsertShape {
  bounds: Rect;
  extras: InsertExtras;
  /** Where the drag started, after the endpoints were resolved. */
  start: InsertPoint;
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
  const { start, current, aim, bounds, min } = insertBox(resolved, frame.shaped, mode);
  // A minimum grows the extent only: a radial shape still turns the way the pointer went.
  const extras = buildExtras(
    { ...(resolved ?? {}), originMode: mode },
    start.x, start.y, aim.x, aim.y,
    points,
  );
  if (min && mode === 'center') floorRadius(extras, Math.hypot(min.width / 2, min.height / 2));
  applyUserRotation(extras, userRotation);
  // The node keeps the minimum it was drawn to, whatever its kind's extras hold.
  if (min) (extras as { minSize?: MinSize }).minSize = min;
  const style = insertStyleOf(resolved);
  if (style) (extras as { style?: InsertStyle }).style = style;
  // A from-center drag's start is its center, a line's too, not the end mirrored from the pointer.
  const from = mode === 'center' ? frame.shaped.start : start;
  const landings = landingAt && endLandings(landingAt(from), landingAt(current));
  const drag: InsertEnds = {
    start: { x: from.x, y: from.y },
    end: { x: current.x, y: current.y },
    ...(mode === 'center' ? { fromCenter: true } : {}),
    ...(landings ? { landings } : {}),
    ...(site ? { site: { x: site.x, y: site.y } } : {}),
  };
  return { bounds, extras, start, ends: drag };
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
