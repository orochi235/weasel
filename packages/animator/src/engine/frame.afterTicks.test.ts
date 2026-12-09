import { describe, expect, it } from 'vitest';
import { AnimatorEventHub } from '../observe';
import { createFrame, type FrameHost } from './frame';

describe('a frame', () => {
  it('asks for another when its refold queues a callback for after the next ticks, though nothing is awake', () => {
    let asked = 0;
    const afterTicks: (() => void)[] = [];
    let queued = false;
    const host = {
      clock: { frameT: 0, readT: null, elapsed: 0, timeScale: 1, paused: false, drive: 1 },
      table: { animations: new Map(), waiting: 0, ticks: () => [], awake: false },
      codec: { frame: () => {} },
      targets: { settle: () => {}, show: () => {} },
      hub: new AnimatorEventHub(),
      afterTicks,
      faults: [],
      subscribers: { emit: () => {} },
      refold: () => { if (!queued) { queued = true; afterTicks.push(() => {}); } },
      requestFrame: () => { asked += 1; },
      tripwire: () => false,
    } as unknown as FrameHost;
    const frame = createFrame(host);
    frame.tick(16);
    expect(asked).toBe(1);
    frame.tick(32);
    expect(afterTicks).toEqual([]);
    expect(asked).toBe(1);
  });
});
