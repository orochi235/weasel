import { describe, expect, it } from 'vitest';
import { createScene } from '../../../core/scene/scene';
import type { Scene } from '../../../core/scene/types';
import { createWorkerAnimations, type WorkerAnimationContext } from './workerAnimations';

const scene = createScene({ systemLayers: [{ id: 'main' }] }) as unknown as Scene<unknown, string, unknown>;

describe('the worker animator', () => {
  it('plays a program by key at the frame time, and follows a clock back', () => {
    const seen: number[] = [];
    let asked = 0;
    const anims = createWorkerAnimations({
      fade: ({ animator, params }) => animator.tween({
        from: 0, to: (params as { to: number }).to, ms: 100, easing: 'linear', onTick: (v) => seen.push(v),
      }),
    }, () => { asked++; });
    anims.at({ elapsed: 0, rate: 0 });
    anims.run([{ op: 'play', id: 1, key: 'fade', params: { to: 10 } }], scene);
    anims.advance();
    anims.at({ elapsed: 50, rate: 0 });
    anims.advance();
    expect(seen.at(-1)).toBeCloseTo(5);
    anims.at({ elapsed: 20, rate: 0 });
    anims.advance();
    expect(seen.at(-1)).toBeCloseTo(2);
    // A frame asked for inside a follow comes with the clock's next move instead.
    expect(asked).toBe(1);
  });

  it('steers what a program started by its id, and refuses a key nothing registered', () => {
    const anims = createWorkerAnimations({
      fade: ({ animator }) => animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} }),
    }, () => {});
    anims.at({ time: 0 });
    anims.run([{ op: 'play', id: 7, key: 'fade' }, { op: 'pause', id: 7 }], scene);
    expect(anims.animator.isActive()).toBe(true);
    anims.run([{ op: 'cancel', id: 7 }], scene);
    expect(anims.animator.isActive()).toBe(false);
    expect(anims.run([{ op: 'play', id: 8, key: 'nope' }, { op: 'play', id: 9, key: 'constructor' }], scene)).toEqual([
      expect.objectContaining({ message: expect.stringMatching(/nope/) }),
      expect.objectContaining({ message: expect.stringMatching(/constructor/) }),
    ]);
  });

  it('lets go of a run that ends on its own', () => {
    const anims = createWorkerAnimations({
      fade: ({ animator }) => animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} }),
    }, () => {});
    let t = 0;
    for (let id = 1; id <= 50; id++) {
      anims.at({ time: t });
      anims.run([{ op: 'play', id, key: 'fade' }], scene);
      anims.advance();
      t += 150;
      anims.at({ time: t });
      anims.advance();
    }
    anims.at({ time: 0 });
    anims.run([{ op: 'play', id: 51, key: 'fade' }, { op: 'pause', id: 51 }], scene);
    anims.at({ time: t + 1000 });
    anims.advance();
    expect(anims.animator.isActive()).toBe(true);
    // The paused run is still the page's to steer; the fifty that ended are not.
    expect(anims.live()).toBe(1);
    anims.run([{ op: 'cancel', id: 51 }], scene);
    expect(anims.live()).toBe(0);
  });

  it('lets go of a run another took the key of, or a key cancel stopped', () => {
    const anims = createWorkerAnimations({
      glow: ({ animator }) => animator.tween({ from: 0, to: 1, ms: 100, cancelKey: 'glow', onTick: () => {} }),
    }, () => {});
    anims.at({ time: 0 });
    anims.run([{ op: 'play', id: 1, key: 'glow' }, { op: 'play', id: 2, key: 'glow' }], scene);
    expect(anims.live()).toBe(1);
    anims.run([{ op: 'cancelKey', key: 'glow' }], scene);
    expect(anims.live()).toBe(0);
  });

  it('applies a call at the time it was made: a pause charges the time before it at the rate it had', () => {
    for (const [first, call, frame] of [
      [{ time: 100 }, { time: 300 }, { time: 500 }],
      [{ elapsed: 100, rate: 1 }, { elapsed: 300, rate: 1 }, { elapsed: 500, rate: 1 }],
    ] as const) {
      const seen: number[] = [];
      const anims = createWorkerAnimations({
        run: ({ animator }) => animator.tween({ from: 0, to: 1000, ms: 1000, easing: 'linear', onTick: (v) => seen.push(v) }),
      }, () => {});
      anims.at(first);
      anims.run([{ at: first, op: { op: 'play', id: 1, key: 'run' } }], scene);
      anims.advance();
      anims.at(frame);
      anims.run([{ at: call, op: { op: 'pauseAll' } }], scene);
      anims.advance();
      expect(seen.at(-1)).toBeCloseTo(200);
    }
  });

  it('starts a run a clock was sought for at the position sought, not consuming the seek', () => {
    const seen: number[] = [];
    const anims = createWorkerAnimations({
      run: ({ animator }) => animator.tween({ from: 0, to: 100, ms: 100, easing: 'linear', onTick: (v) => seen.push(v) }),
    }, () => {});
    anims.at({ elapsed: 0, rate: 1 });
    anims.run([{ at: { elapsed: 0, rate: 1 }, op: { op: 'play', id: 1, key: 'run' } }], scene);
    anims.advance();
    anims.at({ elapsed: 200, rate: 1 });
    anims.advance();
    expect(anims.live()).toBe(0);
    seen.length = 0;
    anims.at({ elapsed: 1000, rate: 1 });
    anims.run([{ at: { elapsed: 1000, rate: 1 }, op: { op: 'play', id: 2, key: 'run' } }], scene);
    anims.advance();
    expect(seen.at(-1) ?? 0).toBeCloseTo(0);
    expect(anims.live()).toBe(1);
  });

  it('never moves back on the page timeline for a call made before where it stands, and charges no hidden time', () => {
    const seen: number[] = [];
    const anims = createWorkerAnimations({
      run: ({ animator }) => animator.tween({ from: 0, to: 1000, ms: 1000, easing: 'linear', onTick: (v) => seen.push(v) }),
    }, () => {});
    anims.at({ time: 100 });
    anims.run([{ at: { time: 100 }, op: { op: 'play', id: 1, key: 'run' } }], scene);
    anims.advance();
    anims.at({ time: 300 });
    anims.advance();
    // A call held since before 300 applies at 300.
    anims.at({ time: 400 });
    anims.run([{ at: { time: 50 }, op: { op: 'pauseAll' } }], scene);
    anims.advance();
    expect(seen.at(-1)).toBeCloseTo(200);
    // Back at 5000 after hidden time: the resume charges nothing before it.
    anims.at({ time: 5100 });
    anims.run([{ at: { time: 5000 }, resumed: true }, { at: { time: 5000 }, op: { op: 'resumeAll' } }], scene);
    anims.advance();
    expect(seen.at(-1)).toBeCloseTo(300);
  });

  it('lets go of every page id a program handed one run to', () => {
    let current: ReturnType<WorkerAnimationContext['animator']['tween']> | null = null;
    const anims = createWorkerAnimations({
      // Plays while a run goes join it.
      once: ({ animator }) => (current && animator.isActive() ? current : current = animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} })),
    }, () => {});
    let t = 0;
    for (let round = 0; round < 20; round++) {
      anims.at({ time: t });
      anims.run([{ op: 'play', id: 2 * round + 1, key: 'once' }, { op: 'play', id: 2 * round + 2, key: 'once' }], scene);
      anims.advance();
      expect(anims.live()).toBe(2);
      t += 150;
      anims.at({ time: t });
      anims.advance();
      expect(anims.live()).toBe(0);
    }
  });
});
