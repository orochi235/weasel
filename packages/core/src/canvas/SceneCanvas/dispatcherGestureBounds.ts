/**
 * The dispatcher side of `<Canvas>`'s {@link GestureSource} seam: `<Canvas>`
 * knows nothing about the gesture dispatcher, so `<SceneCanvas>` wires its
 * contribution in from here.
 *
 * `useDispatcherOverlayLayer` paints the same `insertPreview` overlays this
 * reads, and both size them through `insertPreviewExtent`, so the reported
 * bounds and the drawn preview can't disagree.
 */
import { overlaysOf, type Dispatcher } from '@weasel-js/routing';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { GestureSource } from '../gestureBounds';
import type { OngoingOverlay } from '@weasel-js/routing';
import { transformPoint, type Affine } from '@weasel-js/geom';
import { insertPreviewExtent } from '../insertPreviewExtent';

/**
 * Ids every in-flight handle is previewing.
 *
 * Deliberately *not* `previewIdsExtra`: that one honors
 * `previewHidesSource: false` because its job is deciding whose committed
 * paint to suppress. A clone ghost hides nothing yet still proposes content
 * at the drag target, so gesture bounds must count it.
 */
export function dispatcherGestureIds(dispatcher: Dispatcher | null | undefined): string[] {
  const out: string[] = [];
  if (!dispatcher) return out;
  for (const handle of dispatcher.inFlight().values()) {
    const ids = handle.previewIds?.();
    if (!ids) continue;
    for (const id of ids) out.push(id);
  }
  return out;
}

/**
 * World-space AABBs of in-flight gestures with no scene node yet — the
 * `insertPreview` overlay variant, sized by {@link insertPreviewExtent}, and
 * one more for each copy it will also be drawn under.
 *
 * Only `insertPreview`. `marquee`, `lasso`, and `polyline` are in-flight
 * gestures with geometry too, but they do not *propose content*: a consumer
 * sizing itself to the gesture must not grow because the user swept a
 * selection rectangle.
 */
export function dispatcherInsertBounds(dispatcher: Dispatcher | null | undefined): Bounds[] {
  const out: Bounds[] = [];
  if (!dispatcher) return out;
  for (const handle of dispatcher.inFlight().values()) {
    for (const ov of overlaysOf(handle)) {
      if (ov.kind !== 'insertPreview') continue;
      const b = insertPreviewExtent(ov).bounds;
      // A zero-area extent is the pointerdown frame before the first move. A
      // pencil gesture can be meaningful at near-zero AABB, so it reports its
      // point rather than nothing.
      if (b.width === 0 && b.height === 0 && ov.shape !== 'pencil') continue;
      out.push({ x: b.x, y: b.y, width: b.width, height: b.height });
      for (const m of ov.copies ?? []) out.push(boundsUnder(m, b));
    }
  }
  return out;
}

/** The world box `b` covers once drawn under the affine `m`. */
function boundsUnder(m: Affine, b: Bounds): Bounds {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]] as const) {
    const [tx, ty] = transformPoint(m, x, y);
    x0 = Math.min(x0, tx); y0 = Math.min(y0, ty); x1 = Math.max(x1, tx); y1 = Math.max(y1, ty);
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

const NO_OP_UNSUBSCRIBE = (): void => {};

/**
 * Bundle a dispatcher into the {@link GestureSource} `<Canvas>` consumes.
 * The getter lets the source be built once and keep pointing at the live
 * dispatcher across re-renders. A `null` dispatcher yields the empty answers.
 */
export function createGestureSource(
  getDispatcher: () => Dispatcher | null | undefined,
): GestureSource {
  return {
    ids: () => dispatcherGestureIds(getDispatcher()),
    bounds: () => dispatcherInsertBounds(getDispatcher()),
    subscribe: (fn) => getDispatcher()?.subscribe(fn) ?? NO_OP_UNSUBSCRIBE,
    getVersion: () => getDispatcher()?.getVersion() ?? 0,
    previewSources: () => [...(getDispatcher()?.inFlight().values() ?? [])],
    overlays: () => {
      const out: OngoingOverlay[] = [];
      for (const handle of getDispatcher()?.inFlight().values() ?? []) out.push(...overlaysOf(handle));
      return out;
    },
  };
}

/**
 * The dispatcher's contribution to a view's overlay-aware lookups: which ids
 * an in-flight handle hides behind a ghost, and the pose it proposes for one.
 */
export function createDispatcherPreviewSources(
  getDispatcher: () => Dispatcher | null | undefined,
): {
  previewIdsExtra: () => string[];
  previewPoseExtra: (id: string) => unknown;
} {
  return {
    // Handles that set `previewHidesSource: false` (clone, etc.) opt out —
    // their ghost still paints, but the source stays at its committed home.
    previewIdsExtra: () => {
      const out: string[] = [];
      for (const handle of getDispatcher()?.inFlight().values() ?? []) {
        if (handle.previewHidesSource === false) continue;
        const ids = handle.previewIds?.();
        if (!ids) continue;
        for (const id of ids) out.push(id);
      }
      return out;
    },
    previewPoseExtra: (id: string) => {
      for (const handle of getDispatcher()?.inFlight().values() ?? []) {
        const p = handle.previewPose?.(id);
        if (p != null) return p;
      }
      return null;
    },
  };
}
