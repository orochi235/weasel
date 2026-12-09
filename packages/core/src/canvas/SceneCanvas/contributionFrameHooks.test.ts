import { describe, it, expect, vi, afterEach } from 'vitest';
import { runContributionFrameHooks } from './contributionFrameHooks';
import type { ContributionFrameCtx, SurfaceContribution } from '../surfaceContribution';

afterEach(() => { vi.restoreAllMocks(); });

describe('runContributionFrameHooks', () => {
  it('reports a hook shared by two contributions once for each', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const hook = () => { throw new Error('broken'); };
    const entries = [{ id: 'a', beforePaint: hook }, { id: 'b', beforePaint: hook }] as unknown as SurfaceContribution[];
    const reported = new Set<string>();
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
    const reported = new Set<string>();
    runContributionFrameHooks(entry(), 'beforePaint', {} as ContributionFrameCtx, reported);
    runContributionFrameHooks(entry(), 'beforePaint', {} as ContributionFrameCtx, reported);
    expect(error).toHaveBeenCalledTimes(1);
  });
});
