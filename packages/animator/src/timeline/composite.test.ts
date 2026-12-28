import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import { bindClip, type Clip, type ClipKey } from './clip';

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

  it('runs from what is under a replacing track to its own value as its keyed weight goes from 0 to 1', () => {
    const p = play({
      version: 1, duration: 400,
      tracks: [
        { kind: 'sampled', target: 'x', keys: ramp(0, 400, 0, 100), composite: 'replace' },
        { kind: 'sampled', target: 'x', keys: ramp(100, 300, 500, 500), composite: 'replace', weight: ramp(100, 300, 0, 1) },
      ],
    });
    const under = (t: number) => t / 4;
    for (const t of [50, 100, 150, 200, 299, 200, 100, 50]) {
      const w = Math.max(0, (t - 100) / 200);
      expect(p.at(t), `at ${t}`).toBeCloseTo(under(t) + (500 - under(t)) * w, 6);
    }
    expect(p.at(350)).toBeCloseTo(87.5, 6);
  });

  it('eases a keyed weight, and holds an easing that overshoots at either end', () => {
    const weight: ClipKey[] = [{ t: 0, value: 0 }, { t: 100, value: 1, easing: { steps: 1 } }, { t: 200, value: 0, easing: { bezier: [0.3, -1, 0.7, 2] } }];
    const p = play({ version: 1, duration: 200, tracks: [{ kind: 'sampled', target: 'x', keys: ramp(0, 200, 10, 10), composite: 'replace', weight }] });
    expect(p.at(99)).toBeCloseTo(0, 6);
    expect(p.at(110)).toBeCloseTo(10, 6);
    expect(p.at(150)).toBeCloseTo(5, 6);
    expect(p.at(190)).toBeCloseTo(0, 6);
  });

  it('commits the share a track shows as its keyed weight ends short of the whole', () => {
    const p = play({ version: 1, duration: 400, tracks: [{ kind: 'sampled', target: 'x', keys: ramp(0, 200, 10, 10), weight: ramp(0, 200, 0, 0.5) }] }, 2);
    expect(p.at(100)).toBeCloseTo(4, 6);
    expect(p.at(300)).toBeCloseTo(6, 6);
    expect(p.committed()).toBeCloseTo(6, 6);
  });

  it('weighs a looping nested track by its place in the pass', () => {
    const nested = { duration: 100, tracks: [{ kind: 'sampled' as const, target: 'x', keys: ramp(0, 100, 10, 10), composite: 'replace' as const, weight: ramp(0, 100, 0, 1) }] };
    const p = play({ version: 1, duration: 400, tracks: [{ kind: 'timeline', at: 0, loop: true, timeline: nested }] });
    for (const t of [25, 125, 350, 225]) expect(p.at(t), `at ${t}`).toBeCloseTo((t % 100) / 10, 6);
  });

  it('commits what an adding track added as it ends', () => {
    const p = play({ version: 1, duration: 400, tracks: [{ kind: 'sampled', target: 'x', keys: ramp(0, 200, 0, 10), composite: 'add' }] }, 3);
    expect(p.at(100)).toBeCloseTo(8, 6);
    expect(p.at(300)).toBeCloseTo(13, 6);
    expect(p.committed()).toBeCloseTo(13, 6);
  });
});
