import { createClock } from '@weasel-js/clock';
import { describe, expect, it } from 'vitest';
import { ownMoves } from './moves';

describe('ownMoves', () => {
  it('gives way to a speed declared after one set by hand', () => {
    const { clock, declare } = createClock({ duration: 1000, speed: 1 });
    const moves = ownMoves(clock);
    moves.setSpeed(2);
    expect(moves.speed()).toBe(2);
    declare({ duration: 1000, speed: 3 });
    expect(moves.speed()).toBe(3);
    moves.play();
    expect(clock.rate).toBe(3);
  });
});
