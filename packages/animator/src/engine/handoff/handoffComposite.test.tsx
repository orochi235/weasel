import { describe, expect, it } from 'vitest';
import { act } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import type { AnimationHandle } from '../../types';
import { element, setup } from './testing/fakeAnimate';

/** A 1000 ms run to x = 100 on the compositor, under a stagger. */
function under() {
  const r = setup();
  const e = element(r.timeline);
  let run!: AnimationHandle;
  let st!: AnimationHandle;
  act(() => {
    st = r.animator.stagger([0], 0, () =>
      (run = r.animator.tween({ target: e.target, to: { x: 100 }, ms: 1000, easing: linear, cancelKey: 'k', compositor: 'require' })));
  });
  r.step(0);
  return { ...r, e, run, st };
}

describe('a run on the compositor under a stagger', () => {
  it('plays at its own time scale times the stagger\'s, and is held by the pause of either', () => {
    const { e, run, st, step } = under();
    act(() => { run.setTimeScale(2); st.setTimeScale(0.25); });
    step(100);
    expect(e.last().playbackRate).toBe(0.5);
    expect(e.last().shownX()).toBeCloseTo(5, 6);
    act(() => { run.pause(); st.pause(); st.resume(); });
    expect(e.last().paused).toBe(true);
    act(() => { run.resume(); });
    expect(e.last().paused).toBe(false);
  });

  it('carries that pace on where it is taken back to the main thread', () => {
    const { animator, e, run, st, step } = under();
    act(() => { run.setTimeScale(2); st.setTimeScale(0.25); });
    step(100);
    act(() => { animator.hold({ target: e.target, value: () => ({ x: 0 }), weight: () => 0 }); });
    expect(e.last().canceled).toBe(true);
    step(100);
    expect(e.target.read().x).toBeCloseTo(10, 6);
    act(() => { st.setTimeScale(1); });
    step(100);
    expect(e.target.read().x).toBeCloseTo(30, 6);
  });
});
