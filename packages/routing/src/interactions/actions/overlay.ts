/** The chrome an in-flight gesture paints beside the scene. */
import type { OngoingHandle } from './invoker';
import type { Rect } from '@weasel-js/geom';

/**
 * What a `polyline` overlay is, in a word — the narrowest thing an action can
 * say about how its run should look without naming a paint.
 *
 * The named roles are the kit's; a painter maps each to a style and falls back
 * to plain chrome for one it does not know, so a package outside core can coin
 * its own and still be drawn.
 */
export type OverlayRole =
  /** Generic in-flight chrome — the marquee/lasso paint. */
  | 'chrome'
  /** A cut the gesture would make. */
  | 'cut'
  /** An edge the gesture would author between two points. */
  | 'connector'
  /** The stretch of a path a Drape drag reaches. */
  | 'falloff'
  /** What a lock holds a dragged point to — a line, a circle. */
  | 'lock'
  /** What a dragged item would be dropped on: the box it would go into. */
  | 'target'
  /** Where a dragged item would land: a reorder's insertion bar. */
  | 'insert'
  /** Where a dragged item is over and cannot land. */
  | 'refused'
  | (string & {});

/**
 * What an in-flight gesture proposes to paint *beside* the scene, returned by
 * `OngoingHandle.overlay()` — a marquee rect, a lasso trail, the outline of a
 * shape being dragged out, the line a slice would cut along.
 *
 * Every variant is world geometry and nothing else — no `DrawCommand`, no
 * color, no coordinate space to choose — so a surface rendering the same
 * gesture some other way can still read it. The painter owns every style
 * decision.
 */
export type OngoingOverlay =
  | {
      kind: 'marquee';
      start: { x: number; y: number };
      current: { x: number; y: number };
      shiftHeld: boolean;
    }
  | {
      kind: 'lasso';
      vertices: ReadonlyArray<{ x: number; y: number }>;
      current: { x: number; y: number };
      shiftHeld: boolean;
    }
  | {
      /**
       * An open run of world points the gesture is proposing — a cut line, a
       * routed connector. `role` is the whole of what an action says about
       * appearance.
       */
      kind: 'polyline';
      /** At least two points. Anything shorter is dropped in resolution. */
      points: ReadonlyArray<{ x: number; y: number }>;
      /** What the run means. Omitted reads as {@link OverlayRole} `'chrome'`. */
      role?: OverlayRole;
    }
  | {
      /**
       * A round brush dragged through world points: the area it has swept so
       * far, and its footprint at the last point. The radius is in screen
       * pixels, so the footprint keeps its size at every zoom.
       */
      kind: 'brush';
      /** Each sampled footprint sizes the span ending at its point, in the camera at sampling time. */
      points: ReadonlyArray<{
        x: number;
        y: number;
        footprint?: { radiusPx: number; scale: { x: number; y: number } };
      }>;
      /** Live, screen-space radius of the rim. Also sizes spans without a sampled footprint. */
      radiusPx: number;
    }
  | {
      /**
       * Live insert-drag preview: the outline of the shape being drawn, as
       * chrome. It says where the drag is and not what the node will look
       * like, so it needs no node, and a kind whose node only the commit can
       * make still has one. A gesture showing the nodes it would add as they
       * will be drawn answers `previewAdds` instead.
       *
       * `bounds` is the AABB of the current drag (start/current normalized).
       * `extras` is the per-kind extras the action already collected; the
       * overlay renderer narrows on `shape` and casts the field shape it
       * expects.
       */
      kind: 'insertPreview';
      /** Which preview the dispatcher's overlay draws. The kit's own shape
       *  kinds are the ones it knows how to render; a consumer-defined kind
       *  is legal and previews as the outline of its box. */
      shape: string;
      bounds: Rect;
      extras: unknown;
      /** Where the shape will be stored once it lands, when that is not the box
       *  `bounds` and `extras` make: a scene's quantize rule moving it onto an
       *  output grid. The preview is drawn fitted to it. */
      lands?: Rect;
      /** World-space point to paint a small "anchor" dot at, marking the
       *  click point — for radial shapes (polygon/star), where no vertex
       *  sits on it, and for any shape in center mode. */
      anchorPoint?: { x: number; y: number };
      /** World affines grouped by the container that draws them, outermost container first. Each level
       *  gives additional placements for the content drawn at the inner levels. */
      copyLevels?: readonly (readonly (readonly [number, number, number, number, number, number])[])[];
    }
  | {
      /**
       * Why the gesture cannot land where it is, in words for the user: a
       * refusal's reason. A surface shows `text` beside the pointer, which
       * `at` is, in world coordinates.
       */
      kind: 'reason';
      at: { x: number; y: number };
      text: string;
    };

/** A handle's overlays as a list: empty when it has none. */
export function overlaysOf(handle: OngoingHandle): readonly OngoingOverlay[] {
  const ov = handle.overlay?.();
  if (!ov) return [];
  return isOverlayList(ov) ? ov : [ov];
}

function isOverlayList(ov: OngoingOverlay | readonly OngoingOverlay[]): ov is readonly OngoingOverlay[] {
  return Array.isArray(ov);
}
