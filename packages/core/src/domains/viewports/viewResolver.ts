import type { View } from 'core/viewport/view';
import { type Rect, viewScreenToWorld, rectContainsPointHalfOpen } from '@weasel-js/geom';

/** A rect on the surface, in CSS pixels from the canvas top-left. */
export type ViewRect = Rect;

/** A view's outline: all of its rect, or the ellipse inscribed in it. */
export type ViewShape = 'rect' | 'round';

/**
 * A view the resolver can route input to: a camera and the rect it paints
 * into, in canvas CSS-pixel space. A viewport node supplies one of these per
 * frame; so could any other per-view surface.
 */
export interface ResolvableView {
  id: string;
  view: View;
  rect: ViewRect;
  /** The part of `rect` the view is seen through, in the same space — a view
   *  nested in another is cut to it. Omitted, the whole rect. */
  clip?: ViewRect;
  /** The view's outline in `rect`. Omitted, all of it. */
  shape?: ViewShape;
  /** The rects of the round views this one is nested in: it is seen only inside the ellipse inscribed in each. */
  within?: readonly ViewRect[];
}

/** Whether the ellipse inscribed in `r` holds (`x`, `y`). */
function ellipseContains(r: ViewRect, x: number, y: number): boolean {
  return Math.hypot((x - r.x) / r.width - 0.5, (y - r.y) / r.height - 0.5) < 0.5;
}

/** Whether `v` takes a canvas-local point: inside its rect, its outline, and what it is seen through. Right and bottom
 *  edges are exclusive, so neighboring views never both claim a pixel. */
export function viewContains(v: Pick<ResolvableView, 'rect' | 'clip' | 'shape' | 'within'>, x: number, y: number): boolean {
  return rectContainsPointHalfOpen(v.rect, x, y)
    && (v.clip === undefined || rectContainsPointHalfOpen(v.clip, x, y))
    && (v.shape !== 'round' || ellipseContains(v.rect, x, y))
    && (v.within === undefined || v.within.every((r) => ellipseContains(r, x, y)));
}

/**
 * The view an input event belongs to. `id` is `null` for the root view —
 * the whole canvas, when no viewport contains the point.
 */
export interface ViewTarget {
  id: string | null;
  view: View;
  /** The point asked about, in that view's world, or null where the canvas maps no point, as while a transform
   *  flattens it. */
  world: { x: number; y: number } | null;
}

/**
 * Routes client points to views, and holds a captured pointer on the view its
 * gesture started in.
 *
 * Stickiness is the point. A drag that leaves its view's rect — over a
 * neighboring view, or off the canvas — must keep reporting coordinates in
 * the space it began in, or a marquee crossing a panel edge silently starts
 * measuring against the wrong camera.
 */
export interface ViewResolver {
  /** Resolve and pin `pointerId`. Call on pointerdown. */
  begin(pointerId: number, clientX: number, clientY: number): ViewTarget;
  /**
   * The view for a point. A pinned `pointerId` gets its pinned view, looked
   * up fresh so a rect that moved mid-gesture is honored, or the root once
   * that view is gone. A point the canvas does not map is in the root view,
   * unless its pointer is pinned. Pass `null` for
   * input with no pointer to capture — wheel, hover, keys.
   */
  at(pointerId: number | null, clientX: number, clientY: number): ViewTarget;
  /** Release `pointerId`. Call on pointerup and pointercancel. */
  end(pointerId: number): void;
  /** Release every pin. */
  clear(): void;
}

/**
 * Options for `createViewResolver`. Each field is a function called afresh on
 * every query, so views and the canvas may move between events.
 */
export interface CreateViewResolverOptions {
  /** Candidate views in paint order — the last one containing a point wins,
   *  so a nested view listed after the one around it is the one a point
   *  inside both reaches. */
  views: () => readonly ResolvableView[];
  /** The camera for points no view claims. */
  root: () => View;
  /** A client point in the canvas's own CSS pixels, from its top-left, or null where it maps none. */
  toLocal: (clientX: number, clientY: number) => { x: number; y: number } | null;
  /**
   * Whether something painted over the view there claims a canvas-local point —
   * chrome on the surface's own frame. Such a point resolves to the root even
   * inside a view's rect. Asked only where a view would otherwise win, and
   * handed that `view`.
   */
  occluded?: (x: number, y: number, view: ResolvableView) => boolean;
}

/** Build a `ViewResolver` over `opts.views`, falling back to `opts.root`. */
export function createViewResolver(opts: CreateViewResolverOptions): ViewResolver {
  const { views, root, toLocal, occluded } = opts;
  const pinned = new Map<number, string | null>();

  type Local = { x: number; y: number };
  /** `at`, a canvas point `from` its surface's top-left, through `view`. */
  const worldOf = (at: Local | null, from: Local, view: View): Local | null =>
    at && viewScreenToWorld(view, { x: at.x - from.x, y: at.y - from.y });

  function rootTarget(at: Local | null): ViewTarget {
    const view = root();
    return { id: null, view, world: worldOf(at, { x: 0, y: 0 }, view) };
  }

  function target(v: ResolvableView, at: Local | null): ViewTarget {
    return { id: v.id, view: v.view, world: worldOf(at, v.rect, v.view) };
  }

  function hit({ x, y }: Local): ResolvableView | undefined {
    const list = views();
    for (let i = list.length - 1; i >= 0; i--) {
      const v = list[i]!;
      if (viewContains(v, x, y)) return occluded?.(x, y, v) ? undefined : v;
    }
    return undefined;
  }

  function fresh(at: Local | null): ViewTarget {
    const v = at && hit(at);
    return v ? target(v, at) : rootTarget(at);
  }

  return {
    begin(pointerId, clientX, clientY) {
      const t = fresh(toLocal(clientX, clientY));
      pinned.set(pointerId, t.id);
      return t;
    },
    at(pointerId, clientX, clientY) {
      const at = toLocal(clientX, clientY);
      if (pointerId !== null && pinned.has(pointerId)) {
        const id = pinned.get(pointerId)!;
        if (id === null) return rootTarget(at);
        const v = views().find((c) => c.id === id);
        if (v) return target(v, at);
        // Its view is gone: the rest of the gesture goes to the root, never to a view it did not begin in.
        pinned.set(pointerId, null);
        return rootTarget(at);
      }
      return fresh(at);
    },
    end(pointerId) {
      pinned.delete(pointerId);
    },
    clear() {
      pinned.clear();
    },
  };
}
