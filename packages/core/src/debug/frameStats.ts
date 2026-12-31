import type { LayerDrawSpan } from 'core/layers/render';
import type { RenderStats } from '@weasel-js/renderer';
import type { WorkerFrameTiming } from '../canvas/renderWorker/wire/protocol';
import type { FrameStats } from './types';

/** What one renderer drew of a paint: the spans `drawLayers` filled for its commands, and its stats. */
export type TimedRun = {
  spans: readonly LayerDrawSpan[];
  render: RenderStats;
} | TimedWorkerRun;

export interface TimedWorkerRun {
  worker: string;
  timing?: WorkerFrameTiming;
  onTiming?: () => void;
}

export function storeWorkerTiming(run: TimedWorkerRun, timing: WorkerFrameTiming): void {
  run.timing = timing;
  run.onTiming?.();
  run.onTiming = undefined;
}

/** One paint's {@link FrameStats}: each layer's build time from `drawLayers`
 *  joined with its dispatch cost from the renderer, span for span, across
 *  every renderer the paint went through, bottom first. */
export function frameStatsOf(runs: readonly TimedRun[], paintMs: number): FrameStats {
  let drawCalls = 0;
  const layers: FrameStats['layers'] = [];
  let partial = false;
  const workers: NonNullable<FrameStats['workers']>[number][] = [];
  for (const run of runs) {
    if ('worker' in run) {
      const { worker, timing } = run;
      if (timing) drawCalls += timing.drawCalls;
      else partial = true;
      workers.push({
        id: worker, beforeLayer: layers.length, drawCalls: timing?.drawCalls ?? null,
        ms: timing ? timing.buildMs + timing.dispatchMs : null,
      });
      continue;
    }
    const { spans, render } = run;
    drawCalls += render.drawCalls;
    spans.forEach((l, i) => {
      layers.push({ id: l.id, drawCalls: render.spans[i]?.drawCalls ?? 0, ms: l.buildMs + (render.spans[i]?.ms ?? 0), ...(l.members ? { members: l.members } : {}) });
    });
  }
  return { paintMs, drawCalls, layers, ...(workers.length ? { workers } : {}), ...(partial ? { partial: true } : {}) };
}

/** How many paint stamps the frame panel's rate is taken over, at most. */
export const FPS_WINDOW = 60;
/** Paints older than this leave the frame-rate window, so a pause the canvas sat idle through is not averaged in.
 *  The latest two are kept whatever their age, so a canvas repainting slower than once a second still shows a rate. */
export const FPS_MAX_AGE_MS = 1000;

/** Add a paint at `now` to `history`, `performance.now()` stamps oldest first, and drop those past the window. */
export function stampPaint(history: number[], now: number): void {
  history.push(now);
  while (history.length > FPS_WINDOW || (history.length > 2 && now - history[0]! > FPS_MAX_AGE_MS)) history.shift();
}
