/**
 * A minimap over a `<SceneCanvas>`, written as one `SurfaceContribution`: a
 * view through a fit camera, the pan that moves the main camera from inside
 * it, the visible-rect indicator, and a linked crosshair.
 */
import type { Dims, RenderLayer } from '@weasel-js/core';
import type { View } from '@weasel-js/core';
import type { Scene } from '@weasel-js/core';
import type { PoseDescriptor } from '@weasel-js/core';
import { AUTO_POSE_DESCRIPTOR } from '@weasel-js/core';
import type { PointerWorldPos } from '@weasel-js/routing/react';
import type { CanvasExtensionApi } from '@weasel-js/core';
import type { ViewRect, ZoomClampOptions } from '@weasel-js/core';
import type { ContributionDepReader, SurfaceContribution } from '@weasel-js/core';
import {
  computeFitView, FALLBACK_FIT_VIEW, fitReadsShown, type IndicatorStyle, type MinimapFit,
} from './minimapMath';
import {
  minimapBindings, createMinimapCenterAction, createMinimapPanAction, createMinimapTouchZoomAction, createMinimapZoomAction,
} from './actions';
import type { MinimapMarker } from './markers';
import { createIndicatorLayer, createLinkedCursorLayer } from './layers';
import { accentColorOf, FALLBACK_ACCENT, watchThemeOf } from '@weasel-js/core';


/** Hands `set` the theme's accent on `api`'s element now and whenever its theme changes, repainting on each change. */
function followAccent(api: CanvasExtensionApi, set: (color: string) => void): () => void {
  const read = () => set(accentColorOf(api.element));
  read();
  return watchThemeOf(() => api.element, () => {
    read();
    api.requestRedraw();
  });
}

/**
 * The linked crosshair's live half: follows the pointer store, and asks the
 * surface to repaint whenever the crosshair shows, moves, or has just hidden.
 * `ownViews` are the view ids this surface paints; the crosshair shows in any
 * of them the pointer is not over.
 */
function linkedCursor(id: string, ownViews: readonly (string | null)[]) {
  let pointer: PointerWorldPos = null;
  let color = FALLBACK_ACCENT;
  const visible = (p: PointerWorldPos): boolean =>
    p !== null && ownViews.some((v) => v !== p.viewId);
  const layer = createLinkedCursorLayer({ id, pointer: () => pointer, color: () => color, views: ownViews });
  const attach = (api: CanvasExtensionApi, deps: ContributionDepReader): (() => void) => {
    const store = deps.get('pointer');
    if (!store) return () => {};
    const stopAccent = followAccent(api, (c) => { color = c; });
    pointer = store.get();
    const off = store.subscribe(() => {
      const prev = pointer;
      pointer = store.get();
      if (visible(prev) || visible(pointer)) api.requestRedraw();
    });
    return () => {
      off();
      stopAccent();
      pointer = null;
      api.requestRedraw();
    };
  };
  return { layer, attach };
}

/** Options for {@link createLinkedCursorContribution}. */
export interface LinkedCursorOptions {
  /** Entry id. Default `'linked-cursor'`. */
  id?: string;
  /** Views on this surface the crosshair may paint in. Default `[null]`, the
   *  surface's own camera — the main canvas beside a detached minimap. */
  views?: readonly (string | null)[];
}

/**
 * The linked crosshair alone: this surface paints the pointer's position
 * whenever the pointer is over some other view — another surface under the
 * same `<PointerContextProvider>`, such as a detached `<MinimapCanvas>`.
 *
 * A surface carrying `createMinimapContribution` already has one, in both its
 * views; this is for a surface without.
 */
export function createLinkedCursorContribution(opts: LinkedCursorOptions = {}): SurfaceContribution {
  const id = opts.id ?? 'linked-cursor';
  const cursor = linkedCursor(id, opts.views ?? [null]);
  return { id, eligibility: { always: true }, overlay: cursor.layer, attach: cursor.attach };
}

/** Options for {@link createMinimapContribution}. */
export interface MinimapContributionOptions<TData = unknown, TLayer extends string = string, TPose = unknown> {
  /** View and entry id. Default `'minimap'`. */
  id?: string;
  /** Where the minimap paints, in CSS pixels from the canvas top-left. A
   *  function is re-read every frame, so it can follow the canvas's size. */
  rect: ViewRect | ((outer: View, dims: Dims) => ViewRect);
  /** What the minimap frames. Default `'scene'`, the union of leaf poses. A function is called on every read of the
   *  camera, each frame and each event, since what it reads is its own. */
  fit?: MinimapFit<TData, TLayer, TPose>;
  /** The surface layers the minimap paints. Default: all of them. */
  layers?: (surface: readonly RenderLayer<unknown>[]) => readonly RenderLayer<unknown>[];
  /** Ground painted before the minimap's layers, so the main canvas does not
   *  show through. */
  background?: string;
  /** The visible-rect indicator's stroke. */
  indicatorStyle?: IndicatorStyle;
  /** Other views to outline, each dragged by its own outline: a view id on this surface, or an `AimSource` for one
   *  on another canvas. Each is declared as marker `<id>.<marker id>`. The indicator already shows the main camera. */
  markers?: readonly MinimapMarker[];
  /** The wheel, a trackpad pinch and a two-finger touch pinch over the minimap zoom the main camera about the
   *  world point under the cursor or between the fingers, as `<MinimapCanvas zoom>` does. Pass the main view's
   *  zoom limits to clamp to them, or `false` to bind none of them. Default `true`. */
  zoom?: boolean | ZoomClampOptions;
}

const DEFAULT_BACKGROUND = '#18181c';

const sameView = (a: View, b: View): boolean =>
  a.x === b.x && a.y === b.y && a.scale.x === b.scale.x && a.scale.y === b.scale.y;

/**
 * A minimap inside a `<SceneCanvas>`, installed with one entry:
 *
 * ```tsx
 * const minimap = useMemo(() => createMinimapContribution({ rect: { x: 8, y: 8, width: 160, height: 110 } }), []);
 * <SceneCanvas ambient={[minimap]} … />
 * ```
 *
 * Press in it to center the main camera on that point, drag to keep it there,
 * and wheel or pinch to zoom the main camera about the point under the cursor or between the fingers. It shows the main camera's visible rect, and a crosshair where the pointer is
 * over the other view. Build it once — each instance keeps the live state its
 * layers read.
 */
export function createMinimapContribution<TData = unknown, TLayer extends string = string, TPose = unknown>(
  opts: MinimapContributionOptions<TData, TLayer, TPose>,
): SurfaceContribution {
  const id = opts.id ?? 'minimap';
  const zoomOpt = opts.zoom ?? true;
  const zoom = zoomOpt === false ? null : { clamp: typeof zoomOpt === 'object' ? zoomOpt : undefined };
  const fit = (opts.fit ?? 'scene') as MinimapFit<unknown, string, unknown>;
  let deps: ContributionDepReader | null = null;

  // The fit follows the scene, so it is recomputed only when what it reads
  // changes — the scene's version, the pose descriptor, the minimap's size, and
  // under a fit that reads them the overrides and scroll offsets — as it is read on every
  // frame and every event.
  let cached: {
    scene: unknown; descriptor: unknown; version: number; shown: number; scrolled: number; width: number; height: number;
    unpainted: string; view: View;
  } | null = null;
  const fitCamera = (outer: View, dims: Dims): View => {
    const scene = deps?.get('scene') as Scene<unknown, string, unknown> | undefined;
    if (!scene) return FALLBACK_FIT_VIEW;
    const r = typeof opts.rect === 'function' ? opts.rect(outer, dims) : opts.rect;
    if (typeof fit === 'function') {
      // A callback may read anything (a selection in a ref, a host's state), none of which this can watch, so it is
      // asked on every read. Its answer keeps the last one's identity while it frames the same view.
      const view = fit(scene, { width: r.width, height: r.height });
      if (cached?.view && sameView(cached.view, view)) return cached.view;
      cached = { scene, descriptor: null, version: -1, shown: -1, scrolled: -1, width: r.width, height: r.height, unpainted: '', view };
      return view;
    }
    const version = scene.getVersion();
    // Only a fit that reads overrides and scroll offsets refits when they change.
    const live = fitReadsShown(fit);
    const shown = live ? scene.overrides.getGeneration() : 0;
    const scrolled = live ? scene.scroll.getGeneration() : 0;
    const descriptor = (deps?.get('poseDescriptor') ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<unknown>;
    // The fit frames what this view paints: its own gate says which scene layers `opts.layers` leaves it. Before
    // the view mounts there is no gate, and every layer counts.
    const painted = deps?.get('rootView')?.viewFor?.(id)?.layerIsPainted;
    const hidden = painted ? scene.layers.filter((l) => !painted(l.id)).map((l) => l.id) : [];
    const unpainted = hidden.join('\u0000');
    if (cached && cached.scene === scene && cached.descriptor === descriptor && cached.version === version
        && cached.shown === shown && cached.scrolled === scrolled && cached.width === r.width && cached.height === r.height
        && cached.unpainted === unpainted) {
      return cached.view;
    }
    const layerVisibility = Object.fromEntries(hidden.map((l) => [`scene:${l}`, false]));
    const view = computeFitView(scene, r, fit, descriptor, hidden.length > 0 ? { layers: { layerVisibility } } : {});
    cached = { scene, descriptor, version, shown, scrolled, width: r.width, height: r.height, unpainted, view };
    return view;
  };

  const cursor = linkedCursor(`${id}.cursor`, [null, id]);
  let accent = FALLBACK_ACCENT;
  const indicator = createIndicatorLayer({
    viewId: id,
    root: () => deps?.get('rootView'),
    color: () => accent,
    ...(opts.indicatorStyle ? { style: opts.indicatorStyle } : {}),
  });

  return {
    id,
    eligibility: { always: true },
    views: [{
      id,
      bounds: opts.rect,
      view: fitCamera,
      interactive: true,
      background: opts.background ?? DEFAULT_BACKGROUND,
      ...(opts.layers ? { layers: opts.layers } : {}),
    }],
    actions: [
      createMinimapCenterAction(), createMinimapPanAction(),
      // Shared by every minimap on the surface: each one's limits ride on its own bindings.
      ...(zoom ? [createMinimapZoomAction(), createMinimapTouchZoomAction()] : []),
    ],
    ...(opts.markers ? { markers: opts.markers.map((m) => ({ ...m, id: `${id}.${m.id}`, target: id })) } : {}),
    bindings: minimapBindings(id, zoom !== null, [id], zoom?.clamp),
    overlay: [indicator, cursor.layer],
    attach: (api, reader) => {
      deps = reader;
      const stopAccent = followAccent(api, (c) => { accent = c; });
      const detachCursor = cursor.attach(api, reader);
      // The fit camera had no scene until now.
      api.requestRedraw();
      return () => {
        detachCursor();
        stopAccent();
        deps = null;
        cached = null;
      };
    },
  };
}
