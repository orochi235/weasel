import { describe, expect, it } from 'vitest';
import { createFrameTimer, MAX_STEP } from '../platformer/frameTimer';

describe('createFrameTimer', () => {
  it('reports a 180 ms stall as 180 ms while the simulation steps no more than its cap', () => {
    const timer = createFrameTimer(1000);
    expect(timer.frame(1016)).toEqual({ step: 0.016, reading: 16 });
    const stall = timer.frame(1196);
    expect(stall.reading).toBe(180);
    expect(stall.step).toBe(MAX_STEP);
  });

  it('steps and reports nothing for the stretch the page was hidden, and times the frame after it again', () => {
    const timer = createFrameTimer(0);
    timer.frame(16);
    timer.resumed();
    const back = timer.frame(16 + 3_600_000);
    expect(back.reading).toBeNull();
    expect(back.step).toBe(0);
    expect(timer.frame(3_600_032).reading).toBe(16);
  });
});
