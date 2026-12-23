/** A `Rig` kept from before a rebind or a change of joints, and a bake under a running animation. */
import { describe, expect, it } from 'vitest';
import { act } from '@testing-library/react';
import type { SkeletonPose } from '@weasel-js/animator';
import { linear, mat3 } from '@weasel-js/geom';
import { mounted } from './mountedRig.fixture';

const TURNED: SkeletonPose = { lower: { rotation: 1 } };

describe.each([['a rebind', 'reweigh'], ['a change of joints', 'rejoint']] as const)('a rig kept across %s', (_what, change) => {
  it('poses, answers, bakes, and releases the rig as it is now', () => {
    const t = mounted();
    const kept = t.rig();
    t[change]();
    act(() => { kept.pose(TURNED); });
    expect(t.turn()).toBeCloseTo(1, 6);
    expect(kept.world().get('lower')).toEqual(t.rig().world().get('lower'));
    act(() => { kept.release(); });
    expect(t.scene.overrides.has(t.sleeve)).toBe(false);

    act(() => { kept.pose(TURNED); });
    const before = t.scene.get(t.sleeve)!.data.path;
    act(() => { kept.bake(); });
    expect(t.scene.get(t.sleeve)!.data.path).not.toEqual(before);
    expect(t.scene.overrides.has(t.sleeve)).toBe(false);
    expect(t.rig().target.read()).toEqual({});
  });
});

it('gives the rig it is now only the joints that rig has', () => {
  const t = mounted();
  t.rejoint();
  const kept = t.rig();
  t.rejoint([]);
  act(() => { kept.pose({ base: { x: 3 }, ...TURNED }); });
  expect(t.rig().target.committed()).toEqual(TURNED);
});

it('releases what a rig that took over mid-animation shows', () => {
  const t = mounted();
  const kept = t.rig();
  act(() => { t.animator.tween({ target: kept.target, to: TURNED, ms: 100, easing: linear }); });
  t.step(0);
  t.step(50);
  t.rejoint();
  act(() => { kept.release(); });
  expect(t.scene.overrides.has(t.sleeve)).toBe(false);
});

it('shows the end of an animation it carries, though its target was read first', () => {
  const t = mounted();
  const read = () => { t.rig().target.read(); };
  act(() => { t.animator.tween({ target: t.rig().target, to: TURNED, ms: 100, easing: linear, onDone: read }); });
  t.step(0);
  t.rejoint();
  t.step(100);
  t.step(16);
  expect(t.turn()).toBeCloseTo(1, 6);
});

describe('a bake under a running animation', () => {
  const settle = (t: ReturnType<typeof mounted>) => { t.step(16); t.step(16); t.step(200); };
  const bakedAndStill = (t: ReturnType<typeof mounted>) => {
    expect(t.scene.overrides.has(t.sleeve)).toBe(false);
    expect(t.rig().target.active).toBe(false);
    expect(t.turn()).toBeCloseTo(0, 6);
  };

  it.each([
    ['a tween', (t: ReturnType<typeof mounted>) => t.animator.tween({ target: t.rig().target, to: TURNED, ms: 100, easing: linear })],
    ['a hold', (t: ReturnType<typeof mounted>) => t.animator.hold({ target: t.rig().target, value: TURNED })],
  ])('stops %s, so nothing moves the baked frame', (_what, start) => {
    const t = mounted();
    act(() => { start(t); });
    t.step(0);
    t.step(50);
    expect(t.scene.overrides.has(t.sleeve)).toBe(true);
    act(() => { t.rig().bake(); });
    settle(t);
    bakedAndStill(t);
    act(() => { t.animator.tween({ target: t.rig().target, to: TURNED, ms: 100, easing: linear }); });
    t.step(0);
    t.step(100);
    t.step(16);
    expect(t.turn()).toBeCloseTo(1, 6);
  });

  it('stops a hold carried from before the joints changed, which shows nothing if touched', () => {
    const t = mounted();
    let hold!: ReturnType<typeof t.animator.hold>;
    act(() => { hold = t.animator.hold({ target: t.rig().target, value: TURNED }); });
    t.step(16);
    t.rejoint();
    expect(t.turn()).toBeCloseTo(1, 6);
    act(() => { t.rig().bake(); });
    act(() => { hold.touch(); });
    settle(t);
    bakedAndStill(t);
  });

  it('is placed and posed at once by whoever does so after it', () => {
    const t = mounted();
    act(() => { t.animator.tween({ target: t.rig().target, to: TURNED, ms: 100, easing: linear }); });
    t.step(0);
    t.step(50);
    act(() => { t.rig().bake(); });
    act(() => { t.rig().place(mat3.translated(mat3.identity(), 20, 0)); });
    expect(t.scene.overrides.has(t.sleeve)).toBe(true);
  });
});
