import { describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { linear } from '@weasel-js/core';
import { createTransitionRig } from './transitionRig.fixture';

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

it('samples the pose after the start listener writes it', async () => {
  const s = createTransitionRig();
  const selection = s.bind([{ id: 'a', x: 0 }]);
  const id = selection.ids[0];
  const end = selection.transition().duration(100).ease(linear)
    .pose(() => ({ ...s.pose('a')!, x: 100 }))
    .on('start', () => s.scene.current.setPose(id, { ...s.pose('a')!, x: 30 }))
    .end();
  s.play(50);
  expect(s.x('a')).toBe(65);
  s.play(50);
  await end;
});

it('lets a transition created earlier take over from a start listener', async () => {
  const s = createTransitionRig();
  const selection = s.bind([{ id: 'a', x: 0 }]);
  const older = selection.transition().duration(100).pose(() => ({ ...s.pose('a')!, x: 50 }));
  const newer = selection.transition().duration(100).pose(() => ({ ...s.pose('a')!, x: 100 }));
  const interrupted = vi.fn();
  const end = newer.on('interrupt', interrupted).on('start', () => void older.end()).end();
  s.play(100);
  await end;
  expect(interrupted).toHaveBeenCalledOnce();
  expect(s.x('a')).toBe(50);
});

it('stops starting an item when an older transition interrupts it from its listener', async () => {
  const s = createTransitionRig();
  const selection = s.bind([{ id: 'a', x: 0 }]);
  const next = selection.transition().duration(100).pose(() => ({ ...s.pose('a')!, x: 100 }));
  const start = vi.fn();
  const older = selection.transition().on('interrupt', () => next.interrupt());
  void older.end();
  const end = next.on('start', start).end();
  s.play(100);
  await end;
  expect(start).not.toHaveBeenCalled();
  expect(s.x('a')).toBe(0);
});

it('leaves a replacement transition alone when a tween value callback replaces the node', async () => {
  const s = createTransitionRig();
  const selection = s.bind([{ id: 'a', x: 0 }]);
  const to = vi.fn(() => 1);
  const replacementEnd = vi.fn();
  const apply = vi.fn();
  const end = selection.transition().tween({
    name: 'custom',
    from: () => {
      s.scene.current.remove(selection.ids[0]);
      const replacement = s.bind([{ id: 'a', x: 50 }]);
      void replacement.transition().duration(100).on('end', replacementEnd).end();
      return 0;
    },
    to,
    apply,
  }).end();
  s.play(100);
  await end;
  expect(to).not.toHaveBeenCalled();
  expect(apply).not.toHaveBeenCalled();
  expect(replacementEnd).toHaveBeenCalledOnce();
});

it('leaves a replacement tween alone when an interpolator factory replaces the mark', async () => {
  const s = createTransitionRig();
  const selection = s.bind([{ id: 'a', x: 0 }]);
  const replacementEnd = vi.fn();
  const end = selection.transition().duration(100).tween({
    name: 'custom',
    from: () => 0,
    to: () => 1,
    interpolate: () => {
      s.scene.current.remove(selection.ids[0]);
      const replacement = s.bind([{ id: 'a', x: 50 }]);
      void replacement.transition().duration(100)
        .tween({ name: 'custom', from: () => 0, to: () => 1, apply: () => {} })
        .on('end', replacementEnd).end();
      return (t) => t;
    },
    apply: () => {},
  }).end();
  s.play(100);
  await end;
  expect(replacementEnd).toHaveBeenCalledOnce();
});

it.each(['interrupt', 'join'] as const)('keeps a mark when a chained start releases its removal via %s', async (release) => {
  const s = createTransitionRig();
  const data = [{ id: 'a', x: 0 }, { id: 'b', x: 0 }];
  const parent = s.bind(data).transition().duration(50).delay((_, i) => i * 100);
  const child = parent.transition().delay(0).duration(50).on('start', () => {
    if (release === 'interrupt') parent.interrupt();
    else s.bind(data);
  });
  const end = child.end();
  parent.remove();
  s.play(200);
  await end;
  expect(s.pose('a')).toBeDefined();
});
