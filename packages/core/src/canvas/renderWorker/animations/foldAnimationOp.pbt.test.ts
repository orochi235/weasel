/**
 * Folding a queue of animator calls changes nothing a program or a cancel callback can see. Runs already playing get
 * a random queue of steering, cancels and new plays, applied once as queued and once folded, on real worker
 * animators whose programs and `onCancel` callbacks record the state they read: the animator's pause and scale, and
 * every run's through the handles the programs kept. Both records must match. New plays come after the queue's last
 * `cancelAll` and are never canceled by id, since a play canceled before it is sent never runs, by contract.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { AnimationHandle, Animator } from '@weasel-js/animator';
import { createScene } from '../../../core/scene/scene';
import type { Scene } from '../../../core/scene/types';
import { runs, timeoutFor } from '../../testing/pbt.fixture';
import type { AnimationOp, FrameTime } from '../wire/protocol';
import { foldAnimationOp } from './foldAnimationOp';
import { createWorkerAnimations, type WorkerAnimation } from './workerAnimations';

const RUNS = 300;
const KEYS = ['a', 'b'] as const;
const SENT = [1, 2, 3];
const scene = createScene({ systemLayers: [{ id: 'main' }] }) as unknown as Scene<unknown, string, unknown>;

/** Apply `queue` after playing `SENT`, and answer what every program and callback saw, then the state left. */
type TimedCall = { at: FrameTime; op: AnimationOp };

function record(queue: readonly TimedCall[]): string[] {
  const log: string[] = [];
  const handles = new Map<number, AnimationHandle>();
  const read = (animator: Animator) => `${animator.isPaused()} ${animator.timeScale()} `
    + [...handles].map(([n, h]) => `${n}:${h.isPaused()}/${h.timeScale()}`).join(',');
  const program = (key: string): WorkerAnimation => ({ animator, params }) => {
    const n = (params as { n: number }).n;
    log.push(`play ${n} sees ${read(animator)}`);
    const h = animator.tween({
      from: 0, to: 1, ms: 1000, cancelKey: key, onTick: (value) => log.push(`tick ${n} ${value}`),
      onCancel: () => {
        log.push(`cancel ${n} sees ${read(animator)}`);
        animator.tween({
          from: 0, to: 1, ms: 1000, cancelKey: key, onTick: () => {},
          onCancel: () => log.push(`cancel replacement for ${n}`),
        });
      },
    });
    handles.set(n, h);
    return h;
  };
  const anims = createWorkerAnimations({ a: program('a'), b: program('b') }, () => {});
  anims.at({ time: 0 });
  anims.run(SENT.map((id, i) => ({ op: 'play', id, key: KEYS[i % 2]!, params: { n: id } })), scene);
  anims.advance();
  anims.at({ time: 100 });
  anims.run(queue, scene);
  anims.advance();
  log.push(`end ${read(anims.animator)}`);
  anims.dispose();
  return log;
}

const id = fc.integer({ min: 1, max: 6 });
const key = fc.constantFrom(...KEYS);
const scale = fc.constantFrom(0.5, 2);
const call: fc.Arbitrary<AnimationOp> = fc.oneof(
  id.map((n) => ({ op: 'pause', id: n }) as const),
  id.map((n) => ({ op: 'resume', id: n }) as const),
  fc.tuple(id, scale).map(([n, s]) => ({ op: 'scale', id: n, scale: s }) as const),
  key.map((k) => ({ op: 'pauseKey', key: k }) as const),
  key.map((k) => ({ op: 'resumeKey', key: k }) as const),
  fc.constantFrom({ op: 'pauseAll' } as const, { op: 'resumeAll' } as const, { op: 'cancelAll' } as const),
  scale.map((s) => ({ op: 'scaleAll', scale: s }) as const),
  fc.constantFrom(...SENT).map((n) => ({ op: 'cancel', id: n }) as const),
  key.map((k) => ({ op: 'cancelKey', key: k }) as const),
  fc.tuple(fc.integer({ min: 4, max: 6 }), key).map(([n, k]) => ({ op: 'play', id: n, key: k, params: { n } }) as const),
);

/** `calls` as a page could queue them under the contract above. */
function queueOf(calls: readonly AnimationOp[]): AnimationOp[] {
  let lastCancelAll = -1;
  calls.forEach((op, i) => { if (op.op === 'cancelAll') lastCancelAll = i; });
  const played = new Set<number>();
  return calls.filter((op, i) => {
    if (op.op !== 'play') return true;
    if (i < lastCancelAll || played.has(op.id)) return false;
    played.add(op.id);
    return true;
  });
}

describe('foldAnimationOp', () => {
  it('folds a queue into one whose programs and cancel callbacks see what the queue as sent shows them', async () => {
    await fc.assert(fc.property(fc.array(call, { maxLength: 24 }), fc.integer({ min: 1, max: 4 }), (calls, perStamp) => {
      const queue = queueOf(calls).map((op, i) => ({ op, at: { time: 1 + Math.floor(i / perStamp) } }));
      const folded: TimedCall[] = [];
      for (const op of queue) foldAnimationOp(folded, op);
      expect(record(folded)).toEqual(record(queue));
    }), runs(RUNS));
  }, timeoutFor(RUNS, 20));
});
