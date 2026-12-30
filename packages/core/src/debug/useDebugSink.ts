import { useCallback, useInsertionEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import { paintedLayers, type LayerDrawSpan, type RenderLayer } from 'core/layers/render';
import type { CanvasDebugSink, DebugFlags } from './types';
import { resolveDebugFlags } from './parseDebugFlags';
import { createManagedDebugSink } from './createDebugSink';
import { createDebugOverlayLayer, DEBUG_OVERLAY_ID } from './createDebugOverlayLayer';
import { frameStatsOf, type TimedRun } from './frameStats';
import { holdDebugFont } from './overlayPanels';

/** A surface's debug state for one resolved config. */
export interface SurfaceDebug {
  /** Null when debugging is off. */
  sink: CanvasDebugSink | null;
  /** The layer that paints the sink, for the top of the surface's stack. */
  overlay: RenderLayer<unknown> | null;
  /** Whether a paint should time itself for the frame panel. */
  frameStats: boolean;
  /** The sink of the last committed render. Stable. */
  getDebug: () => CanvasDebugSink | null;
}

const OFF = { sink: null, overlay: null, frameStats: false };

function debugState() {
  const live: DebugFlags = {};
  const sink = createManagedDebugSink(live);
  return { live, sink, overlay: createDebugOverlayLayer({ sink, config: live }) };
}

/** Write `config` into `live` whole: every key it has, and none it lacks. */
function publish(live: DebugFlags, config: DebugFlags): void {
  for (const k of Object.keys(live) as (keyof DebugFlags)[]) delete live[k];
  Object.assign(live, config);
}

/**
 * Resolve a surface's `debug` prop and hold what it turns on. `undefined`
 * reads `?debug=…` from the URL, `false` forces it off, and a config forces it
 * on. The first enabled render creates a sink that lasts for the surface's
 * lifetime, so a gesture holding it can resume recording when debug returns. The
 * resolved config is written into the live one at commit, ahead of every
 * layout effect, any of which may ask for a sync paint; the overlay object is
 * replaced on every change of it, so the stack recomposes and repaints.
 */
export function useDebugSink(debug: DebugFlags | false | undefined): SurfaceDebug {
  const resolved = resolveDebugFlags(debug);
  const on = resolved !== null;
  const key = resolved ? JSON.stringify(resolved) : null;
  const baseRef = useRef<ReturnType<typeof debugState> | null>(null);
  const base = useMemo(() => baseRef.current ?? (on ? debugState() : null), [on]);
  // The overlay's face, held while debugging is on rather than by each overlay object, which a hover replaces.
  useLayoutEffect(() => (on ? holdDebugFont() : undefined), [on]);
  // In commit, not render: `live` is shared, and a render React throws away must not leave its config there.
  useInsertionEffect(() => {
    if (!base) return;
    baseRef.current = base;
    publish(base.live, key === null ? {} : JSON.parse(key) as DebugFlags);
    base.sink.forgetDisabled();
  }, [base, key]);
  const state = useMemo(() => {
    if (!base || key === null) return OFF;
    return { sink: base.sink, overlay: { ...base.overlay }, frameStats: (JSON.parse(key) as DebugFlags).fps === true };
  }, [base, key]);
  const committed = useLatest(state.sink);
  const getDebug = useCallback(() => committed.current, [committed]);
  return { ...state, getDebug };
}

/** One paint's recording, from {@link beginDebugFrame}. */
export interface DebugFrame {
  /** Start the paint clock. Returns the list `drawLayers` fills, or
   *  `undefined` when the frame panel is off and nothing is timed. */
  time(): LayerDrawSpan[] | undefined;
  /** Record what the timed paint cost, one run per renderer it went
   *  through, bottom first. A no-op unless `time` was called. */
  end(runs: readonly TimedRun[]): void;
  /** Close the paint, whether or not it drew: what is recorded from here
   *  until the next paint opens is held for that paint to show. */
  close(): void;
}

/**
 * Open a paint's recording: drop the per-frame records the previous paint
 * showed and note the stack about to be drawn, bottom first: the layers `visibility` and `order`
 * leave painted, as `drawLayers` reads them. Returns `null` with no sink.
 * `size` is the canvas's in CSS pixels, which a viewport record made from
 * here is stamped with. Every frame opened is closed with `close`, on every
 * return.
 */
export function beginDebugFrame(
  sink: CanvasDebugSink | null,
  frameStats: boolean,
  layers: readonly RenderLayer<unknown>[],
  visibility: Record<string, boolean>,
  order: readonly string[] | undefined,
  size?: { width: number; height: number },
): DebugFrame | null {
  if (!sink) return null;
  sink.beginFrame(size);
  const painted = paintedLayers(layers, visibility, order);
  for (let i = 0; i < painted.length; i++) {
    const layer = painted[i]!;
    if (layer.id === DEBUG_OVERLAY_ID) continue;
    sink.recordLayer(layer.id, layer.label, layer.space ?? 'world', i);
  }
  let spans: LayerDrawSpan[] | undefined;
  let startedAt = 0;
  return {
    time: () => {
      if (!frameStats) return undefined;
      spans = [];
      startedAt = performance.now();
      return spans;
    },
    end: (runs) => {
      if (!spans) return;
      const paintMs = performance.now() - startedAt;
      let recorded = frameStatsOf(runs, paintMs);
      sink.recordFrame(recorded);
      const update = () => {
        if (sink.snapshot().frame !== recorded) return;
        recorded = frameStatsOf(runs, paintMs);
        sink.recordFrame(recorded);
      };
      for (const run of runs) {
        if ('worker' in run && run.timing === undefined) run.onTiming = update;
      }
    },
    close: () => { sink.endFrame?.(); },
  };
}
