import { describe, expect, it, vi } from 'vitest';
import { makeTimeline } from './createTimeline.test-harness';
import type { NestedTimeline } from './types';

describe('an edit that shortens a timeline past its playhead', () => {
  it('fires an event the first frame after the restoring edit crosses, with no frame between the edits', () => {
    const fired = vi.fn();
    const nested: NestedTimeline = { duration: 1000, tracks: [{ kind: 'event', events: [{ t: 505, fire: fired }] }] };
    const tl = makeTimeline({ tracks: [{ kind: 'timeline', at: 0, timeline: nested }] });
    tl.advance(0);
    tl.advance(900);
    expect(fired).toHaveBeenCalledTimes(1);
    tl.handle.edit(() => { nested.duration = 500; });
    tl.handle.edit(() => { nested.duration = 1000; });
    tl.advance(910);
    expect(tl.handle.time()).toBe(510);
    expect(fired).toHaveBeenCalledTimes(2);
  });
});
