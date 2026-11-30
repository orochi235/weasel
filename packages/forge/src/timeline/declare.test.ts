import { describe, expect, it } from 'vitest';
import { timelineOf } from './declare';

describe('timelineOf', () => {
  it('declares no clock for a config whose function returns no spec', () => {
    const timeline = timelineOf((config: { animated: boolean }) => (config.animated ? { duration: 2000 } : undefined));
    expect(timeline?.({ animated: true })).toEqual({ duration: 2000 });
    expect(timeline?.({ animated: false })).toBeNull();
  });
});
