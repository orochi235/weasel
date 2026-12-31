import { describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { createTransitionRig, settled, type Datum } from './transitionRig.fixture';

const at = (id: string, x: number): Datum => ({ id, x });

/** A rig whose node `a` is a third of the way through a 300 ms exit. */
function exiting() {
  const s = createTransitionRig();
  act(() => void s.bind([at('a', 0)]));
  const onInterrupt = vi.fn();
  act(() => void s.binding([]).exit((e) => {
    void e.transition().duration(300).pose(() => ({ x: 90, y: 0, width: 10, height: 10 })).on('interrupt', onInterrupt).remove().end();
  }).join());
  s.play(100);
  /** Run `fn` in a batch that then throws. */
  const inFailedBatch = (fn: () => void) => act(() => {
    expect(() => s.scene.current.batch('outer', () => { fn(); throw new Error('no'); })).toThrow('no');
  });
  return { ...s, onInterrupt, inFailedBatch };
}

describe('a join inside a scene.batch', () => {
  it('leaves a pending exit running, and removing its node, when the batch throws', () => {
    const s = exiting();
    s.inFailedBatch(() => void s.bind([at('a', 5)]));
    const before = s.x('a')!;
    s.play(50);
    expect(s.x('a')!).toBeGreaterThan(before);
    s.play(300);
    expect(s.pose('a')).toBeUndefined();
    expect(s.onInterrupt).not.toHaveBeenCalled();
  });

  it('leaves the exit running when a transition started in the batch would have taken its node', async () => {
    const s = exiting();
    let end!: Promise<void>;
    s.inFailedBatch(() => { end = s.bind([at('a', 5), at('b', 1)]).transition().duration(100).end(); });
    expect(await settled(end)).toBe(true);
    s.play(300);
    expect([s.pose('a'), s.pose('b')]).toEqual([undefined, undefined]);
    expect(s.onInterrupt).not.toHaveBeenCalled();
  });

  it('leaves the exit running when a second exit was started in the batch', () => {
    const s = exiting();
    s.inFailedBatch(() => void s.binding([]).exit((e) => void e.transition().duration(1000).remove().end()).join());
    s.play(300);
    expect(s.pose('a')).toBeUndefined();
    expect(s.onInterrupt).not.toHaveBeenCalled();
  });

  it('cancels the exit once the batch lands', () => {
    const s = exiting();
    act(() => s.scene.current.batch('outer', () => void s.bind([at('a', 5)])));
    s.play(400);
    expect(s.x('a')).toBe(5);
  });

  it('cancels an exit the same batch began, when a later join brings the key back', () => {
    const s = createTransitionRig();
    act(() => void s.bind([at('a', 0)]));
    act(() => s.scene.current.batch('outer', () => {
      s.binding([]).exit((e) => void e.transition().duration(100).remove().end()).join();
      s.bind([at('a', 5)]);
    }));
    s.play(300);
    expect(s.x('a')).toBe(5);
  });

  it('starts a transition when the batch lands, its node held at its prior pose, in one undo entry', () => {
    const s = createTransitionRig();
    act(() => void s.bind([at('a', 0)]));
    const depth = s.scene.current.history.undoDepth();
    act(() => s.scene.current.batch('outer', () => void s.bind([at('a', 100)]).transition().duration(100).ease((t) => t).end()));
    expect(s.x('a')).toBe(0);
    expect(s.scene.current.history.undoDepth()).toBe(depth + 1);
    s.play(50);
    expect(s.x('a')).toBeCloseTo(50);
    s.play(100);
    expect(s.x('a')).toBe(100);
  });

  it('gives an earlier join back its prior poses when the batch throws, whether or not a transition used one', () => {
    for (const start of [false, true]) {
      const s = createTransitionRig();
      act(() => void s.bind([at('a', 0)]));
      let first!: ReturnType<typeof s.bind>;
      act(() => { first = s.bind([at('a', 100)]); });
      act(() => {
        expect(() => s.scene.current.batch('outer', () => {
          if (start) void first.transition().end();
          const later = s.bind([at('a', 40)]);
          if (start) void later.transition().end();
          throw new Error('no');
        })).toThrow('no');
      });
      expect(s.x('a')).toBe(100);
      act(() => void first.transition().duration(100).ease((t) => t).end());
      expect(s.x('a')).toBe(0);
    }
  });
});
