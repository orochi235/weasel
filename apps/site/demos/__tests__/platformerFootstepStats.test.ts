import { describe, it, expect } from 'vitest';
import { createFootstepStats, type StepBooking } from '../platformer/footstepStats';

function clocked(): { at: (t: number) => void; booking: (due: number) => StepBooking } {
  let t = 0;
  const now = (): number => t;
  return { at: (v) => { t = v; }, booking: (due) => ({ due, now, scale: 1, audible: false }) };
}

describe('createFootstepStats retraction', () => {
  it('keeps a step that has fallen when it is retracted before any read', () => {
    const clock = clocked();
    const stats = createFootstepStats();
    clock.at(1000);
    const stop = stats.book(clock.booking(1080));
    clock.at(1090);
    stop();
    expect(stats.read().count).toBe(1);
  });

  it('keeps a step that has fallen when it is retracted after a read', () => {
    const clock = clocked();
    const stats = createFootstepStats();
    clock.at(1000);
    const stop = stats.book(clock.booking(1080));
    clock.at(1090);
    expect(stats.read().count).toBe(1);
    stop();
    expect(stats.read().count).toBe(1);
  });

  it('removes a step retracted before it falls', () => {
    const clock = clocked();
    const stats = createFootstepStats();
    clock.at(1000);
    const stop = stats.book(clock.booking(1080));
    clock.at(1050);
    stop();
    clock.at(1200);
    expect(stats.read().count).toBe(0);
  });
});
