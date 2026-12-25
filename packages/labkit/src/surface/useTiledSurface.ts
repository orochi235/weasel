import { watchDevicePixelRatio } from '@weasel-js/core/engine';
import { useLatest, useVisibleRaf } from '@weasel-js/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SurfaceScope } from './measureTiles';
import type { Box } from './rect';
import { ShadowScrolls } from './shadowScrolls';
import {
  type SurfaceClear,
  type SurfaceFrame,
  TiledSurface,
  type TilePainter,
} from './tiledSurface';
import { useElementWatch } from './useElementWatch';

export type { SurfaceClear, SurfaceFrame, TilePainter } from './tiledSurface';

/** The invalidators and the two ref callbacks that publish geometry. */
export interface SurfaceHandle {
  /** Mark one tile for redraw. */
  invalidate: (id: string) => void;
  /** Mark every tile — what a resize or a tile-set change means. */
  invalidateAll: () => void;
  /** Mark every tile overlapping `box`, in viewport px as `getBoundingClientRect`
   *  gives them: what something drawn over the tiles leaves behind when it moves. */
  invalidateBox: (box: Box) => void;
  /** Re-measure before the next frame. The escape hatch for a host that knows it
   *  moved something a ResizeObserver cannot see. */
  invalidateRects: () => void;
  /** Publish `el`'s rect under `id`, or with `null` drop whatever holds it. Throws when another
   *  element still in the document holds `id`; `registerClear` and
   *  `registerPainter` throw likewise on an id not yet released. Returns the release, which drops `el`
   *  only while it still holds `id`: a release running after another element took the id leaves that one be. */
  registerTile: (id: string, el: HTMLElement | null) => () => void;
  /** Register a tenant's whole-buffer clear. Every one registered runs, before
   *  any painter, on a frame where the tile geometry changed — the pixels a
   *  tile vacated are in no scissor now, and only the context that drew them
   *  can erase them. Backend-agnostic by necessity: labkit owns the canvas,
   *  never the context. */
  registerClear: (id: string, clear: SurfaceClear) => () => void;
  /** Subscribe a tile to the frames it is dirty on. A tile paints on its own
   *  loop, so this is how the surface wakes one: a resize of the shared buffer
   *  clears every tile, not only the one that moved. A tile already placed
   *  paints on the next frame, which this asks for. */
  registerPainter: (id: string, paint: TilePainter) => () => void;
  containerRef: (el: HTMLElement | null) => void;
  /** The element tile rects are measured against, and so the one a tile's own
   *  chrome positions itself inside. Null before the owner attaches it. */
  getContainer: () => HTMLElement | null;
  /** Called whenever the container changes: attached, replaced or detached. Returns the unsubscribe. Read the
   *  container through `useSurfaceContainer`, which follows it. */
  subscribeContainer: (listener: () => void) => () => void;
  /** Narrow the surface to the tiles inside `el` (or inside any of a list),
   *  or widen it back with `null`. A tile outside drops out of the frame's
   *  `rects` and is not painted, and the frame is retiled so the buffer is
   *  cleared of it — what an expanded tile needs, with the buffers lifted over
   *  the rest. */
  scope: (el: SurfaceScope) => void;
  /** Whether the tile is inside the current scope. Everything is, unscoped. */
  inScope: (id: string) => boolean;
  /** Called whenever the scope changes. Returns the unsubscribe. */
  subscribeScope: (listener: () => void) => () => void;
}

/** Inputs to `useTiledSurface`. `onFrame` runs once per frame that has dirty
 *  tiles, before any tile paints — the place to size the shared buffer. */
export interface UseTiledSurfaceOptions {
  onFrame: (frame: SurfaceFrame) => void;
}

/**
 * Calls `onScroll` on a scroll anywhere in `doc`. A scroll moves tiles against the container, and the observers
 * behind `watch` report that only after the frame has drawn: a press in between lands on the box of whatever tile
 * was there. The scroll event comes ahead of the frame's callbacks, so measuring on it moves the boxes in the frame
 * the scroll draws in. The whole document, since the scroller holding a tile need not be inside the container: a
 * lab's is a layer beside its trials. A scroll inside a shadow tree stops at its root: `ShadowScrolls` hears those.
 */
function onAnyScroll(doc: Document, onScroll: () => void): () => void {
  doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
  return () => doc.removeEventListener('scroll', onScroll, true);
}

/** Re-measure on what moves tiles in `el`'s window with no observer firing: a scroll anywhere in its document, and
 *  the window moving to a display of another density, which keeps every CSS box. Returns the unsubscribe. */
function watchWindow(el: HTMLElement, remeasure: () => void): () => void {
  const offScroll = onAnyScroll(el.ownerDocument, remeasure);
  const offDensity = watchDevicePixelRatio(remeasure, el.ownerDocument.defaultView);
  return () => {
    offScroll();
    offDensity();
  };
}

/** The handle's methods: each records its work on `surface`, then asks for a frame. */
function createSurfaceHandle(
  surface: TiledSurface,
  schedule: () => void,
  invalidateRects: () => void,
  watch: ReturnType<typeof useElementWatch>['watch'],
  unlistenWindow: { current: (() => void) | null },
  shadowScrolls: ShadowScrolls,
): SurfaceHandle {
  return {
    invalidate: (id) => {
      surface.invalidate(id);
      schedule();
    },
    invalidateAll: () => {
      surface.invalidateAll();
      schedule();
    },
    invalidateBox: (box) => {
      if (surface.invalidateBox(box)) schedule();
    },
    invalidateRects,
    registerTile: (id, el) => {
      if (surface.placeTile(id, el)) {
        watch(`tile:${id}`, el, { moves: true });
        shadowScrolls.place(id, el);
        schedule();
      }
      return () => {
        if (!el || !surface.releaseTile(id, el)) return;
        watch(`tile:${id}`, null);
        shadowScrolls.place(id, null);
        schedule();
      };
    },
    registerClear: (id, clear) => surface.holdClear(id, clear),
    registerPainter: (id, paint) => {
      const release = surface.holdPainter(id, paint);
      schedule();
      return release;
    },
    containerRef: (el) => {
      if (!surface.setContainer(el)) return;
      watch('container', el);
      unlistenWindow.current?.();
      unlistenWindow.current = el ? watchWindow(el, invalidateRects) : null;
      schedule();
    },
    getContainer: () => surface.getContainer(),
    subscribeContainer: (listener) => surface.subscribeContainer(listener),
    scope: (el) => {
      if (surface.setScope(el)) schedule();
    },
    inScope: (id) => surface.inScope(id),
    subscribeScope: (listener) => surface.subscribeScope(listener),
  };
}

/**
 * Share one drawing buffer among tiles laid out by the DOM. Tiles register
 * their elements; the hook measures them against the container, re-measures on
 * resize, and batches invalidations into one visible-only frame that calls
 * `onFrame`, then (on a retiled frame) the registered clears, then each dirty
 * tile's painter.
 */
export function useTiledSurface({ onFrame }: UseTiledSurfaceOptions): SurfaceHandle {
  const [surface] = useState(() => new TiledSurface());

  // Held in a ref so a caller passing an inline closure does not re-create the
  // handle on each render.
  const onFrameRef = useLatest(onFrame);

  const frameLoop = useVisibleRaf(
    (_time, frameLoop) => {
      if (surface.step(onFrameRef.current)) frameLoop.request();
    },
    // The host attaches its container through `containerRef`, which may land
    // well after this hook's first effect; the gate re-resolves it per request.
    { target: () => surface.getContainer() },
  );
  const schedule = frameLoop.request;

  const invalidateRects = useCallback(() => {
    surface.invalidateRects();
    schedule();
  }, [surface, schedule]);

  const { watch } = useElementWatch(invalidateRects);
  const unlistenWindow = useRef<(() => void) | null>(null);
  const invalidateRef = useLatest(invalidateRects);
  const [shadowScrolls] = useState(() => new ShadowScrolls(() => invalidateRef.current()));

  useEffect(() => () => frameLoop.cancel(), [frameLoop]);

  useEffect(() => {
    shadowScrolls.setAttached(true);
    return () => shadowScrolls.setAttached(false);
  }, [shadowScrolls]);

  // A host need never call `containerRef(null)`, so the window listeners go with the hook. The body puts them back
  // after StrictMode's unmount and remount, which calls no ref with the same element again.
  useEffect(() => {
    const el = surface.getContainer();
    if (el && !unlistenWindow.current) unlistenWindow.current = watchWindow(el, invalidateRects);
    return () => {
      unlistenWindow.current?.();
      unlistenWindow.current = null;
    };
  }, [surface, invalidateRects]);

  return useMemo(
    () =>
      createSurfaceHandle(surface, schedule, invalidateRects, watch, unlistenWindow, shadowScrolls),
    [surface, schedule, invalidateRects, watch, shadowScrolls],
  );
}
