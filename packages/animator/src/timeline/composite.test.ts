import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import { bindClip, type Clip } from './clip';

/** A clip on a hosted animator over one number target committed at `base`; `at(ms)` seeks and runs a frame. */
function play(clip: Clip, base = 0) {
  let clock = 0;
  let committed = base;
  const target = createTarget<number>({ get: () => committed, set: (v) => { committed = v; } });
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const timeline = hosted.animator.timeline({ ...bindClip(clip, { target: () => target }), autoplay: false });
  return {
    at(ms: number) {
      timeline.seek(ms);
      hosted.tick(clock += 16);
      return target.read();
    },
    committed: () => committed,
  };
}

const ramp = (t0: number, t1: number, v0: number, v1: number) => [{ t: t0, value: v0 }, { t: t1, value: v1 }];

describe('timeline tracks that composite onto those under them', () => {
  it('shows a later replacing track over an earlier one where they overlap', () => {
    const p = play({
      version: 1, duration: 400,
      tracks: [
        { kind: 'sampled', target: 'x', keys: ramp(0, 400, 0, 100), composite: 'replace' },
        { kind: 'sampled', target: 'x', keys: ramp(100, 200, 500, 600), composite: 'replace' },
      ],
    });
    expect(p.at(50)).toBeCloseTo(12.5, 6);
    expect(p.at(150)).toBeCloseTo(550, 6);
    expect(p.at(300)).toBeCloseTo(75, 6);
  });

  it('adds an adding track onto the one under it', () => {
    const p = play({
      version: 1, duration: 400,
      tracks: [
        { kind: 'sampled', target: 'x', keys: ramp(0, 400, 0, 100) },
        { kind: 'sampled', target: 'x', keys: ramp(0, 400, 0, 10), composite: 'add' },
      ],
    }, 3);
    expect(p.at(100)).toBeCloseTo(25 + 2.5, 6);
    expect(p.at(300)).toBeCloseTo(75 + 7.5, 6);
  });

  it('commits what an adding track added as it ends', () => {
    const p = play({ version: 1, duration: 400, tracks: [{ kind: 'sampled', target: 'x', keys: ramp(0, 200, 0, 10), composite: 'add' }] }, 3);
    expect(p.at(100)).toBeCloseTo(8, 6);
    expect(p.at(300)).toBeCloseTo(13, 6);
    expect(p.committed()).toBeCloseTo(13, 6);
  });
});
