/**
 * Runs contributions' `beforePaint` / `afterPaint` on the surface's own frame
 * loop. One subscription per phase serves every entry, and only while some
 * entry declares that phase — a surface with no hooks subscribes to nothing.
 */
import { useEffect, useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import type {
  ContributionDepReader, ContributionFrameCtx, SurfaceContribution,
} from '../extension/surfaceContribution';

type Phase = 'beforePaint' | 'afterPaint';
type FrameRecord = { hook: NonNullable<SurfaceContribution[Phase]>; reported: boolean };
type FrameRecords = Map<string, FrameRecord>;

/**
 * Call every entry's `phase` hook in list order. A hook that throws is
 * reported through `console.error` the first time it throws for each
 * contribution and phase, and skipped, so one broken contribution costs its
 * own work rather than the frame.
 */
export function runContributionFrameHooks(
  entries: readonly SurfaceContribution[],
  phase: Phase,
  ctx: ContributionFrameCtx,
  records: FrameRecords,
): void {
  for (const entry of entries) {
    const hook = entry[phase];
    if (!hook) continue;
    const previous = records.get(entry.id);
    const record = previous?.hook === hook ? previous : { hook, reported: previous?.reported ?? false };
    records.set(entry.id, record);
    try {
      hook(ctx);
    } catch (err) {
      if (record.reported) continue;
      record.reported = true;
      console.error(`[weasel] contribution "${entry.id}" threw from ${phase}; the frame went on without it.`, err);
    }
  }
}

export function useContributionFrameHooks(
  entries: readonly SurfaceContribution[],
  api: CanvasExtensionApi | null,
  deps: ContributionDepReader,
): void {
  const hasBefore = entries.some((e) => e.beforePaint);
  const hasAfter = entries.some((e) => e.afterPaint);
  const entriesRef = useLatest(entries);
  const depsRef = useLatest(deps);
  const records = useMemo(() => ({
    api,
    beforePaint: new Map<string, FrameRecord>(),
    afterPaint: new Map<string, FrameRecord>(),
  }), [api]);

  useEffect(() => {
    if (!api || !(hasBefore || hasAfter)) return;
    const ctxAt = (time: number): ContributionFrameCtx => ({
      time,
      view: api.getView(),
      requestFrame: api.requestRedraw,
      deps: depsRef.current,
    });
    const run = (phase: Phase) => (time: number) => {
      runContributionFrameHooks(entriesRef.current, phase, ctxAt(time), phase === 'beforePaint' ? records.beforePaint : records.afterPaint);
    };
    const offBefore = hasBefore ? api.subscribeBeforePaint(run('beforePaint')) : undefined;
    const offAfter = hasAfter ? api.subscribeFrame(run('afterPaint')) : undefined;
    return () => { offBefore?.(); offAfter?.(); };
  }, [api, hasBefore, hasAfter, entriesRef, depsRef, records]);

  useEffect(() => {
    if (!records.api) return;
    const live = new Set(entries.map((entry) => entry.id));
    for (const phase of [records.beforePaint, records.afterPaint]) {
      for (const id of phase.keys()) if (!live.has(id)) phase.delete(id);
    }
    const fresh = entries.some(({ id, beforePaint, afterPaint }) =>
      (beforePaint && records.beforePaint.get(id)?.hook !== beforePaint)
      || (afterPaint && records.afterPaint.get(id)?.hook !== afterPaint));
    if (fresh) records.api.requestRedraw();
  }, [records, entries]);
}
