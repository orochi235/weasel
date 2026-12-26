import type { DragSample } from '@weasel-js/routing';
import type { InsertPoint, InsertEnds, InsertExtras } from '@weasel-js/core/engine';
import { applyUserRotation, buildExtras, heldRadius, leastRadius, raiseRadius } from './extras';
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
  // An axis that already meets the minimum keeps its exact coordinate: rebuilt as start plus the difference it can
  // come out a rounding off, and a snap's landing is looked up by the exact point.
  const reach = (from: number, to: number, m: number) => {
    const d = to - from;
    return Math.abs(d) >= m * k ? to : from + (d < 0 ? -1 : 1) * m * k;
  };
  return {
    ...current,
    x: reach(start.x, current.x, min.width),
    y: reach(start.y, current.y, min.height),
  };
}

/** The box a minimum holds an insert's drag to: `min` itself, but for a radial shape, which is held to the minimum
 *  by its radius. That is the radius its extras hold, else half the drag box's shorter side, which the shape is
 *  inscribed in. One that already meets the minimum changes nothing, box or center, so the box is the plain drag
 *  box, which `InsertEnds.bounds` is: the shape's own extent is read from its extras. One that falls short is
 *  raised to the least radius that meets it, and the box grows to twice that. */
function radialReach(
  extras: InsertExtras,
  min: MinSize,
  start: InsertPoint,
  aim: InsertPoint,
  mode: 'corner' | 'center',
): MinSize | null {
  const least = leastRadius(extras, min);
  if (least === null) return min;
  const box = insertRectFor(start.x, start.y, aim.x, aim.y, mode);
  if ((heldRadius(extras) ?? Math.min(box.width, box.height) / 2) >= least) return null;
  raiseRadius(extras, least);
  return { width: least * 2, height: least * 2 };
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
  /** `carried`: how far carries moved the shape, which an explicit `center` param moves by too. `landings`: the
   *  snap's landings for the shaped ends. */
  frame: Pick<InsertFrame, 'shaped' | 'altHeld'> & Partial<Pick<InsertFrame, 'carried' | 'landings'>>,
  points: ReadonlyArray<DragSample> | null,
  userRotation: number,
  /** The point that picked the container (`InsertEnds.site`). */
  site?: InsertPoint,
): InsertShape {
  const mode = effectiveOriginMode(resolved?.['originMode'], frame.altHeld);
  const kind = insertKind(resolved);
  const { start, current: aim } = resolveEndpoints(frame.shaped, kind, mode);
  const center = resolved?.['center'] as InsertPoint | undefined;
  const by = frame.carried;
  const moved = center && by && (by.x !== 0 || by.y !== 0) ? { center: { x: center.x + by.x, y: center.y + by.y } } : {};
  // A minimum grows the extent only: a radial shape still turns the way the pointer went.
  const extras = buildExtras(
    { ...(resolved ?? {}), ...moved, originMode: mode },
    start.x, start.y, aim.x, aim.y,
    points,
  );
  applyUserRotation(extras, userRotation);
  const min = takesMinimum(kind) ? minSizeOf(resolved) : null;
  const reach = min && radialReach(extras, min, start, aim, mode);
  const current = reach ? reachMinimum(start, aim, reach, mode) : aim;
  // A line's resolved ends are already its box's corners, from center or not.
  const bounds = insertRectFor(start.x, start.y, current.x, current.y, kind === 'line' ? 'corner' : mode);
  // The node keeps the minimum it was drawn to, whatever its kind's extras hold.
  if (min) (extras as { minSize?: MinSize }).minSize = min;
  const style = insertStyleOf(resolved);
  if (style) {
    // A consumer kind's own `style`, passed through, keeps its fields; a top-level option wins for the key it names.
    const passed = (extras as { style?: unknown }).style;
    const own = typeof passed === 'object' && passed !== null && !Array.isArray(passed) ? passed : undefined;
    (extras as { style?: InsertStyle }).style = own ? { ...own, ...style } : style;
  }
  // A from-center line's drag starts at its center, not at the end mirrored from the pointer.
  const from = frame.shaped.start;
  const got = frame.landings;
  const sameAs = (p: InsertPoint, q: InsertPoint) => p.x === q.x && p.y === q.y;
  const landings = got && endLandings(got.start, sameAs(current, frame.shaped.current) ? got.end : undefined);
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
