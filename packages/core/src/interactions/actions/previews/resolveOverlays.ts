/**
 * What an in-flight gesture is proposing to paint *beside* the scene, resolved
 * to geometry.
 *
 * The sibling of `resolvePreviews`: that one answers for the ghosts of scene
 * nodes a gesture is displacing, this one for the chrome a gesture draws that
 * is no node at all — a marquee rect, a lasso trail, the outline of a shape
 * being dragged out.
 *
 * What stays out, as in `resolvePreviews`: no view, no screen projection, no
 * `DrawCommand`, no style, no React, no dispatcher. World coordinates, but for
 * a brush's `radiusPx`, which is a size on screen.
 */

import type { InsertPreviewGeometry } from '../../../canvas/previews/insertPreviewExtent';
import { insertPreviewExtent, isInsertPreviewDrawn } from '../../../canvas/previews/insertPreviewExtent';
import type { Bounds } from '../../../core/viewport/fitViewToBounds';
import type { OngoingOverlay, OverlayRole } from '@weasel-js/routing';
import { rectBetween, type Point } from '@weasel-js/geom';

/**
 * The chrome-caps id a surface consults before painting each variant. The
 * gating itself is the painter's — two views of one surface may disagree about
 * whether to show an in-flight marquee — but the id is not something a caller
 * should have to guess.
 */
export type OverlayVisibilityId =
  | 'action.marquee'
  | 'action.lasso'
  | 'action.insert-preview'
  | 'action.polyline'
  | 'action.brush'
  | 'action.reason';

/**
 * One in-flight overlay, in world coordinates.
 *
 * Every degenerate overlay is already gone: a marquee of zero size, a lasso
 * under two vertices, a zero-area insert of anything but a pencil, a pencil
 * under two samples, a run of fewer than two points. Whatever is in this list
 * is worth painting.
 */
export type ResolvedOverlay =
  | {
      kind: 'marquee';
      visibilityId: 'action.marquee';
      /** The drag normalized: `start`/`current` in either order, one AABB. */
      bounds: Bounds;
      /** Additive intent. Core's 2D layer paints the same rect either way. */
      shiftHeld: boolean;
    }
  | {
      kind: 'lasso';
      visibilityId: 'action.lasso';
      /** The trail so far, at least two long. The region it encloses is the
       *  trail closed back to its first vertex. */
      vertices: ReadonlyArray<Point>;
      /** Live pointer position — the trail's last vertex until it advances. */
      current: Point;
      shiftHeld: boolean;
    }
  | {
      kind: 'insertPreview';
      visibilityId: 'action.insert-preview';
      /** The insert's kind: a `KitInsertShape`, or a consumer's own kind, which
       *  arrives with box geometry (`insertPreviewExtent`). */
      shape: string;
      /** Extent of `geometry`, which for a radial or freehand shape is not the
       *  drag rect. See `insertPreviewExtent`. */
      bounds: Bounds;
      geometry: InsertPreviewGeometry;
      /** The drag's anchor — a growth axis to mark. Absent for a pencil, which
       *  has none. */
      anchorPoint?: Point;
      /** Copy placements per enclosing container, outermost first. */
      copyLevels?: readonly (readonly (readonly [number, number, number, number, number, number])[])[];
      /** The action's per-shape payload, verbatim. Carries what geometry
       *  cannot: an image insert's `src`, say. */
      extras: unknown;
    }
  | {
      kind: 'polyline';
      visibilityId: 'action.polyline';
      /** The run, at least two long, open — the last point does not join the
       *  first. A closed sweep is a `lasso`. */
      points: ReadonlyArray<Point>;
      /** What the run is, for a painter choosing a style. Never defaulted
       *  away: `'chrome'` when the action named none. A role the painter has
       *  no style for is drawn as plain chrome, not dropped. */
      role: OverlayRole;
    }
  | {
      kind: 'brush';
      visibilityId: 'action.brush';
      /** The brush's path, at least one point; the last is where it is now. */
      points: Extract<OngoingOverlay, { kind: 'brush' }>['points'];
      /** Live radius in screen pixels. Sampled spans carry their own footprint. */
      radiusPx: number;
    }
  | {
      kind: 'reason';
      visibilityId: 'action.reason';
      /** The pointer, which a painter shows `text` beside. */
      at: Point;
      text: string;
    };

/** The overlays worth painting, in the order the handles published them. */
export function resolveOverlays(overlays: Iterable<OngoingOverlay>): ResolvedOverlay[] {
  const out: ResolvedOverlay[] = [];
  for (const ov of overlays) {
    switch (ov.kind) {
      case 'marquee': {
        const bounds = rectBetween(ov.start.x, ov.start.y, ov.current.x, ov.current.y);
        if (bounds.width === 0 && bounds.height === 0) break;
        out.push({
          kind: 'marquee',
          visibilityId: 'action.marquee',
          bounds,
          shiftHeld: ov.shiftHeld,
        });
        break;
      }
      case 'lasso': {
        if (ov.vertices.length < 2) break;
        out.push({
          kind: 'lasso',
          visibilityId: 'action.lasso',
          vertices: ov.vertices,
          current: ov.current,
          shiftHeld: ov.shiftHeld,
        });
        break;
      }
      case 'insertPreview': {
        const extent = insertPreviewExtent(ov);
        if (!isInsertPreviewDrawn(extent)) break;
        const { bounds, geometry } = extent;
        out.push({
          kind: 'insertPreview',
          visibilityId: 'action.insert-preview',
          shape: ov.shape,
          bounds,
          geometry,
          extras: ov.extras,
          ...(ov.anchorPoint && ov.shape !== 'pencil' ? { anchorPoint: ov.anchorPoint } : {}),
          ...(ov.copyLevels ? { copyLevels: ov.copyLevels } : {}),
        });
        break;
      }
      case 'polyline': {
        if (ov.points.length < 2) break;
        out.push({
          kind: 'polyline',
          visibilityId: 'action.polyline',
          points: ov.points,
          role: ov.role ?? 'chrome',
        });
        break;
      }
      case 'brush': {
        if (ov.points.length === 0 || !(ov.radiusPx > 0)) break;
        out.push({ kind: 'brush', visibilityId: 'action.brush', points: ov.points, radiusPx: ov.radiusPx });
        break;
      }
      case 'reason': {
        if (ov.text === '') break;
        out.push({ kind: 'reason', visibilityId: 'action.reason', at: ov.at, text: ov.text });
        break;
      }
    }
  }
  return out;
}
