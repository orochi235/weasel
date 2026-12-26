import type { DragSample } from '@weasel-js/routing';
import { insertPreviewExtent, type InsertExtras } from '@weasel-js/core/engine';
import { SHAPE_DEFAULTS, type InsertParams, type MinSize } from '@weasel-js/core';

/** Build a typed `InsertExtras` from the static params + gesture context.
 *  Kit-built-in kinds (line / polygon / star / pencil) read kind-specific
 *  fields; unknown kinds pass the raw params through as `{ kind, ... }`. */
export function buildExtras(
  params: Readonly<Partial<InsertParams>> | undefined,
  startX: number,
  startY: number,
  currentX: number,
  currentY: number,
  points: ReadonlyArray<DragSample> | null,
): InsertExtras {
  const kind = params?.kind ?? 'rect';
  switch (kind) {
    case 'rect':
    case 'ellipse':
      return { kind } as InsertExtras;
    case 'line':
      // Use the live drag endpoints (not AABB) so the line preserves the
      // user's drag direction — drag from bottom-left to top-right makes a
      // line that slopes up, not the bounds diagonal.
      return { kind: 'line', a: { x: startX, y: startY }, b: { x: currentX, y: currentY } };
    case 'polygon': {
      const sides = Number(params?.['sides'] ?? SHAPE_DEFAULTS.sides);
      // When the tool omits rotation, point the first vertex along the
      // drag vector so dragging in a direction orients the shape that
      // way. Sub-pixel drags (no direction yet) fall back to 0.
      const dragAngle = (currentX === startX && currentY === startY)
        ? 0
        : Math.atan2(currentY - startY, currentX - startX);
      const rotation = params?.['rotation'] !== undefined
        ? Number(params['rotation'])
        : dragAngle;
      const extras: InsertExtras = { kind: 'polygon', sides, rotation };
      // Drag-from-center: tool's Alt binding passes `originMode:'center'`.
      // Compute polygon center + radius from the drag vector so the shape
      // anchors on the click point. Without this, the dep falls back to
      // inscribing in the AABB (drag-from-corner default).
      if (params?.['originMode'] === 'center') {
        const dx = currentX - startX;
        const dy = currentY - startY;
        (extras as { center?: unknown }).center = { x: startX, y: startY };
        (extras as { radius?: unknown }).radius = Math.hypot(dx, dy);
      } else {
        if (params?.['center'] !== undefined) (extras as { center?: unknown }).center = params['center'];
        if (params?.['radius'] !== undefined) (extras as { radius?: unknown }).radius = params['radius'];
      }
      return extras;
    }
    case 'star': {
      const pts = Number(params?.['points'] ?? SHAPE_DEFAULTS.points);
      const ir = Number(params?.['innerRadiusRatio'] ?? SHAPE_DEFAULTS.innerRadiusRatio);
      const dragAngle = (currentX === startX && currentY === startY)
        ? 0
        : Math.atan2(currentY - startY, currentX - startX);
      const rotation = params?.['rotation'] !== undefined
        ? Number(params['rotation'])
        : dragAngle;
      const extras: InsertExtras = { kind: 'star', points: pts, innerRadiusRatio: ir, rotation };
      if (params?.['originMode'] === 'center') {
        const dx = currentX - startX;
        const dy = currentY - startY;
        (extras as { center?: unknown }).center = { x: startX, y: startY };
        (extras as { outerRadius?: unknown }).outerRadius = Math.hypot(dx, dy);
      } else {
        if (params?.['center'] !== undefined) (extras as { center?: unknown }).center = params['center'];
        if (params?.['outerRadius'] !== undefined) (extras as { outerRadius?: unknown }).outerRadius = params['outerRadius'];
      }
      return extras;
    }
    case 'pencil':
      // Prefer tool-supplied samples (param) when present — pencil tools may
      // capture richer per-sample data (pressure/tilt). Fall back to the
      // dispatcher's accumulated pointer trail.
      return {
        kind: 'pencil',
        samples: params?.samples
          ?? points
          ?? [],
      };
    default:
      // Consumer-defined kind: pass everything through so a custom insert
      // dep can read its own fields.
      return { ...(params ?? {}), kind } as InsertExtras;
  }
}

/** Add a user-driven rotation offset onto kinds that carry rotation. Rect
 *  / ellipse / line / pencil don't expose a rotation field on their
 *  extras today, so they ignore the offset. */
export function applyUserRotation(extras: InsertExtras, userRotation: number): void {
  if (userRotation === 0) return;
  if (extras.kind === 'star' || extras.kind === 'polygon') {
    (extras as { rotation: number }).rotation += userRotation;
  }
}

/** The field a radial kind's extras hold its radius in, or null for any other kind. */
function radiusField(extras: InsertExtras): 'radius' | 'outerRadius' | null {
  return extras.kind === 'polygon' ? 'radius' : extras.kind === 'star' ? 'outerRadius' : null;
}

/** Size a polygon's or star's extras to sit inside a `size` box: a click places a size, not a drag whose length a
 *  radial kind would read. */
export function fitRadialExtras(extras: InsertExtras, size: { width: number; height: number }): void {
  const field = radiusField(extras);
  if (field) (extras as Partial<Record<typeof field, number>>)[field] = Math.min(size.width, size.height) / 2;
}

/** The least radius at which a polygon or star, turned as `extras` has it, measures at least `min` on both axes;
 *  null for any other kind. Its extent is linear in its radius. */
export function leastRadius(extras: InsertExtras, min: MinSize): number | null {
  const field = radiusField(extras);
  if (!field) return null;
  const { width, height } = insertPreviewExtent({
    shape: extras.kind, bounds: { x: 0, y: 0, width: 0, height: 0 }, extras: { ...extras, center: { x: 0, y: 0 }, [field]: 1 },
  }).bounds;
  return Math.max(min.width / width, min.height / height);
}

/** The radius a polygon's or star's extras hold, or undefined where they hold none (the box sets it) or are of
 *  another kind. */
export function heldRadius(extras: InsertExtras): number | undefined {
  const field = radiusField(extras);
  const r = field ? (extras as { radius?: unknown; outerRadius?: unknown })[field] : undefined;
  return typeof r === 'number' ? r : undefined;
}

/** Raise the radius a polygon's or star's extras hold to at least `least`. */
export function raiseRadius(extras: InsertExtras, least: number): void {
  const field = radiusField(extras);
  const e = extras as { radius?: number; outerRadius?: number };
  if (field && e[field] !== undefined) e[field] = Math.max(e[field], least);
}
