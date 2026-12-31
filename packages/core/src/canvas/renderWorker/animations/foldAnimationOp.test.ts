import { describe, expect, it } from 'vitest';
import type { AnimationOp } from '../wire/protocol';
import { foldAnimationOp } from './foldAnimationOp';

const fold = (...calls: AnimationOp[]): AnimationOp[] => {
  const ops: AnimationOp[] = [];
  for (const op of calls) foldAnimationOp(ops, op);
  return ops;
};

describe('foldAnimationOp', () => {
  it('drops a run cancelled before its play was sent, and every call on it', () => {
    expect(fold(
      { op: 'play', id: 1, key: 'a' }, { op: 'pause', id: 1 }, { op: 'scale', id: 1, scale: 2 }, { op: 'cancel', id: 1 },
    )).toEqual([]);
  });

  it('keeps only the last of the calls that set one state', () => {
    const ops: AnimationOp[] = [];
    for (let i = 0; i < 1000; i++) {
      foldAnimationOp(ops, { op: 'scaleAll', scale: i });
      foldAnimationOp(ops, { op: i % 2 ? 'pauseAll' : 'resumeAll' });
      foldAnimationOp(ops, { op: i % 2 ? 'pauseKey' : 'resumeKey', key: 'k' });
      foldAnimationOp(ops, { op: 'scale', id: 7, scale: i });
      foldAnimationOp(ops, { op: i % 2 ? 'pause' : 'resume', id: 7 });
    }
    expect(ops).toEqual([
      { op: 'scaleAll', scale: 999 }, { op: 'pauseAll' }, { op: 'pauseKey', key: 'k' },
      { op: 'scale', id: 7, scale: 999 }, { op: 'pause', id: 7 },
    ]);
  });

  it('lets cancelAll drop the plays not yet sent and the calls on their runs, and keep every other call', () => {
    expect(fold(
      { op: 'pauseAll' }, { op: 'play', id: 1, key: 'a' }, { op: 'pause', id: 1 }, { op: 'cancel', id: 4 }, { op: 'cancelKey', key: 'k' },
      { op: 'scaleAll', scale: 2 }, { op: 'cancelAll' }, { op: 'play', id: 2, key: 'a' },
    )).toEqual([
      { op: 'pauseAll' }, { op: 'cancel', id: 4 }, { op: 'cancelKey', key: 'k' }, { op: 'scaleAll', scale: 2 },
      { op: 'cancelAll' }, { op: 'play', id: 2, key: 'a' },
    ]);
  });

  it('keeps the states a cancel callback can read, and the order cancels run in', () => {
    expect(fold({ op: 'pauseAll' }, { op: 'cancelKey', key: 'k' }, { op: 'resumeAll' }))
      .toEqual([{ op: 'pauseAll' }, { op: 'cancelKey', key: 'k' }, { op: 'resumeAll' }]);
    expect(fold({ op: 'cancel', id: 2 }, { op: 'cancelAll' })).toEqual([{ op: 'cancel', id: 2 }, { op: 'cancelAll' }]);
  });

  it("keeps a run's state set before a play, which that play's program can read through a handle it kept", () => {
    expect(fold({ op: 'pause', id: 1 }, { op: 'play', id: 2, key: 'b' }, { op: 'resume', id: 1 }))
      .toEqual([{ op: 'pause', id: 1 }, { op: 'play', id: 2, key: 'b' }, { op: 'resume', id: 1 }]);
  });

  it.each([{ op: 'cancelKey', key: 'k' }, { op: 'cancelAll' }] as const)(
    'keeps repeated group cancels for runs started by callbacks: %j', (op) => {
      expect(fold(op, op)).toEqual([op, op]);
    },
  );

  it('keeps transitions across different stamps, including a seek back to an earlier stamp', () => {
    const calls = [
      { op: { op: 'pauseAll' }, at: { elapsed: 10, rate: 1 } },
      { op: { op: 'scaleAll', scale: 2 }, at: { elapsed: 20, rate: 1 } },
      { op: { op: 'resumeAll' }, at: { elapsed: 10, rate: 1 } },
    ] satisfies { op: AnimationOp; at: { elapsed: number; rate: number } }[];
    const ops: typeof calls = [];
    for (const call of calls) foldAnimationOp(ops, call);
    expect(ops).toEqual(calls);
  });

  it('keeps a cancel for a run already sent, the calls before it, and the plays nothing canceled', () => {
    expect(fold({ op: 'pause', id: 3 }, { op: 'play', id: 4, key: 'a' }, { op: 'cancel', id: 3 }))
      .toEqual([{ op: 'pause', id: 3 }, { op: 'play', id: 4, key: 'a' }, { op: 'cancel', id: 3 }]);
  });

  it('keeps an animator-wide or by-key state set before a queued play, which its program can read', () => {
    expect(fold({ op: 'pauseAll' }, { op: 'play', id: 1, key: 'a' }, { op: 'resumeAll' }))
      .toEqual([{ op: 'pauseAll' }, { op: 'play', id: 1, key: 'a' }, { op: 'resumeAll' }]);
    expect(fold({ op: 'scaleAll', scale: 2 }, { op: 'play', id: 1, key: 'a' }, { op: 'scaleAll', scale: 3 }, { op: 'scaleAll', scale: 4 }))
      .toEqual([{ op: 'scaleAll', scale: 2 }, { op: 'play', id: 1, key: 'a' }, { op: 'scaleAll', scale: 4 }]);
    expect(fold({ op: 'pauseKey', key: 'k' }, { op: 'play', id: 1, key: 'a' }, { op: 'resumeKey', key: 'k' }))
      .toEqual([{ op: 'pauseKey', key: 'k' }, { op: 'play', id: 1, key: 'a' }, { op: 'resumeKey', key: 'k' }]);
    expect(fold({ op: 'pauseKey', key: 'k' }, { op: 'play', id: 1, key: 'a' }, { op: 'cancelKey', key: 'k' }))
      .toEqual([{ op: 'pauseKey', key: 'k' }, { op: 'play', id: 1, key: 'a' }, { op: 'cancelKey', key: 'k' }]);
  });
});
