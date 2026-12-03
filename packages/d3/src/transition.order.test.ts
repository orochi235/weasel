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

describe('d3Bind transition — the first after a join, over a node still moving', () => {
  it('starts from where the older transition has moved the node, not where it stood at the join', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const s = createTransitionRig();
    act(() => void s.bind([{ id: 'a', x: 0 }]));
    act(() => void s.bind([{ id: 'a', x: 100 }]).transition().duration(1000).ease(linear).end());
    s.tick(0);
    for (let k = 0; k < 10; k++) s.tick(50);
    expect(s.x('a')).toBeCloseTo(50, 6);
    act(() => void s.bind([{ id: 'a', x: 200 }]).transition().delay(200).duration(1000).ease(linear).end());
    for (let k = 0; k < 3; k++) s.tick(50);
    expect(s.x('a')).toBeCloseTo(65, 6);
    // Its delay ends, and its first frame moves on from 65 toward 200.
    s.tick(50);
    expect(s.x('a')).toBeGreaterThan(65);
  });
});
