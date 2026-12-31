import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { runContributionFrameHooks, useContributionFrameHooks } from './contributionFrameHooks';
import type { ContributionFrameCtx, SurfaceContribution } from '../extension/surfaceContribution';

afterEach(() => { vi.restoreAllMocks(); });

describe('runContributionFrameHooks', () => {
  it('reports a hook shared by two contributions once for each', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const hook = () => { throw new Error('broken'); };
    const entries = [{ id: 'a', beforePaint: hook }, { id: 'b', beforePaint: hook }] as unknown as SurfaceContribution[];
    const reported = new Map();
    runContributionFrameHooks(entries, 'beforePaint', {} as ContributionFrameCtx, reported);
    runContributionFrameHooks(entries, 'beforePaint', {} as ContributionFrameCtx, reported);
    expect(error.mock.calls.map((c) => String(c[0]))).toEqual([
      expect.stringContaining('"a"'),
      expect.stringContaining('"b"'),
    ]);
  });

  it('reports a contribution once though its hook is rebuilt between frames', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const entry = () => [{ id: 'a', beforePaint: () => { throw new Error('broken'); } }] as unknown as SurfaceContribution[];
    const reported = new Map();
    runContributionFrameHooks(entry(), 'beforePaint', {} as ContributionFrameCtx, reported);
    runContributionFrameHooks(entry(), 'beforePaint', {} as ContributionFrameCtx, reported);
    expect(error).toHaveBeenCalledTimes(1);
  });
});


it('requests an initial paint for each registration and phase, unless it already ran during layout', () => {
  const frames = new Set<(time: number) => void>();
  const subscribeFrame = (fn: (time: number) => void) => {
    frames.add(fn);
    return () => frames.delete(fn);
  };
  const paint = () => { for (const frame of frames) frame(0); };
  const requestRedraw = vi.fn(paint);
  const api = { requestRedraw, subscribeFrame, subscribeBeforePaint: subscribeFrame, getView: () => ({}) } as unknown as CanvasExtensionApi;
  const hook = vi.fn();
  const a: SurfaceContribution = { id: 'a', eligibility: {}, afterPaint: hook };
  const b: SurfaceContribution = { id: 'b', eligibility: {}, afterPaint: hook };
  const before = { id: 'b', eligibility: {}, beforePaint: hook };
  const { rerender } = renderHook(({ entries, sync }: { entries: SurfaceContribution[]; sync?: boolean }) => {
    useContributionFrameHooks(entries, api, { get: () => undefined });
    useLayoutEffect(() => { if (sync) paint(); });
  }, { initialProps: { entries: [a], sync: false } });
  expect(requestRedraw).toHaveBeenCalledTimes(1);
  rerender({ entries: [a, b], sync: false });
  expect(requestRedraw).toHaveBeenCalledTimes(2);
  rerender({ entries: [a, before], sync: false });
  expect(requestRedraw).toHaveBeenCalledTimes(3);
  const changed = vi.fn();
  rerender({ entries: [{ ...a, afterPaint: changed }, before], sync: true });
  expect(changed).toHaveBeenCalledTimes(1);
  expect(requestRedraw).toHaveBeenCalledTimes(3);
});

it('reports again when a removed contribution ID is registered again', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  let frame: ((time: number) => void) | undefined;
  const api = {
    getView: () => ({}),
    subscribeFrame: (fn: (time: number) => void) => {
      frame = fn;
      return () => { frame = undefined; };
    },
    requestRedraw: () => frame?.(0),
  } as unknown as CanvasExtensionApi;
  const entry: SurfaceContribution = { id: 'throws', eligibility: {}, afterPaint: () => { throw new Error('broken'); } };
  const { rerender } = renderHook((entries: SurfaceContribution[]) => {
    useContributionFrameHooks(entries, api, { get: () => undefined });
  }, { initialProps: [entry] });
  rerender([]);
  rerender([entry]);
  expect(error).toHaveBeenCalledTimes(2);
});
