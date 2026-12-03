import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { linear } from '@weasel-js/core';
import { createTransitionRig } from './transitionRig.fixture';

afterEach(() => {
  vi.useRealTimers();
});

describe('d3Bind transition — interrupted as it starts', () => {
  it('a start listener that interrupts its own transition stops every tween before it runs', () => {
    const s = createTransitionRig();
    act(() => void s.bind([{ id: 'a', x: 0 }]));
    act(() => {
      const t = s.bind([{ id: 'a', x: 100 }]).transition().duration(100).ease(linear);
      t.on('start', () => t.interrupt()).end();
    });
    s.play(200);
    expect(s.x('a')).toBe(0);
  });
});
