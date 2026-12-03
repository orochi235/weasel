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

describe('d3Bind transition — which of two transitions on a node runs', () => {
  it('of two chained off one transition, the later interrupts the earlier and runs', async () => {
    const s = createTransitionRig();
    act(() => void s.bind([{ id: 'a', x: 0 }]));
    const events: string[] = [];
    let ends!: Promise<void>[];
    act(() => {
      const t = s.bind([{ id: 'a', x: 0 }]).transition().duration(100).ease(linear);
      const a = t.transition().pose(() => ({ x: 300, y: 0, width: 10, height: 10 }))
        .on('interrupt', () => events.push('a interrupt')).on('end', () => events.push('a end'));
      const b = t.transition().pose(() => ({ x: 400, y: 0, width: 10, height: 10 }))
        .on('interrupt', () => events.push('b interrupt')).on('end', () => events.push('b end'));
      ends = [a.end(), b.end()];
    });
    s.play(500);
    await Promise.all(ends);
    expect(s.x('a')).toBe(400);
    expect(events).toEqual(['a interrupt', 'b end']);
  });

  it('one created earlier, starting first, leaves a later one still waiting out its delay', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const s = createTransitionRig();
    act(() => void s.bind([{ id: 'a', x: 0 }]));
    const events: string[] = [];
    act(() => {
      const sel = s.bind([{ id: 'a', x: 0 }]);
      sel.transition().delay(100).duration(100).ease(linear)
        .pose(() => ({ x: 300, y: 0, width: 10, height: 10 })).on('end', () => events.push('first end')).end();
      sel.transition().delay(1000).duration(100).ease(linear)
        .pose(() => ({ x: 400, y: 0, width: 10, height: 10 }))
        .on('interrupt', () => events.push('second interrupt')).on('end', () => events.push('second end')).end();
    });
    s.tick(0);
    for (let k = 0; k < 30; k++) s.tick(50);
    expect(s.x('a')).toBe(400);
    expect(events).toEqual(['first end', 'second end']);
  });
});

describe('d3Bind selection.interrupt — a stale selection', () => {
  it('leaves a transition on a later node under the same id running', async () => {
    const s = createTransitionRig();
    const stale = s.bind([{ id: 'a', x: 0 }]);
    act(() => void s.bind([]));
    let end!: Promise<void>;
    act(() => {
      end = s.bind([{ id: 'a', x: 0 }]).transition().duration(100).ease(linear)
        .pose(() => ({ x: 300, y: 0, width: 10, height: 10 })).end();
    });
    act(() => void stale.interrupt());
    s.play(200);
    await end;
    expect(s.x('a')).toBe(300);
  });
});
