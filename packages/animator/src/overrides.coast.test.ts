/** Override registries' targets moved by animations that commit nothing as they start: a decay,
 *  a physics coast, a hold. Each paints from its first frame, not once it ends. */
import { describe, expect, it, vi } from 'vitest';
import { createHostedAnimator } from './createHostedAnimator';

function setup() {
  let now = 0;
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: hosted.animator, step: (t: number) => { now = t; hosted.tick(t); } };
}

const BASE = [0.5, 0.5, 0.5, 1];
const coast = { velocity: [-2, -2, -2, 0], threshold: 0.01 };

describe('trim override targets', () => {
  it('paint a decay as it coasts', () => {
    const { animator, step } = setup();
    const registry = animator.trimOverrides;
    const target = registry.target('a', 'end');
    animator.decay({ target, velocity: -2, threshold: 0.01 });
    step(0);
    step(100);
    expect(target.active).toBe(true);
    expect(registry.has('a')).toBe(true);
    expect(registry.resolve('a')?.end).toBeCloseTo(target.read(), 9);
    expect(registry.resolve('a')?.end).toBeLessThan(1);
  });

  it('paint a physics coast and a hold', () => {
    const { animator, step } = setup();
    const registry = animator.trimOverrides;
    const end = registry.target('a', 'end');
    animator.physics({ target: end, to: null, velocity: -0.5 });
    animator.hold({ target: registry.target('a', 'start'), value: 0.3 });
    step(0);
    step(100);
    expect(registry.resolve('a')?.end).toBeCloseTo(end.read(), 9);
    expect(registry.resolve('a')?.start).toBeCloseTo(0.3, 9);
  });

  it('add a coast\'s travel over a set override', () => {
    const { animator, step } = setup();
    const registry = animator.trimOverrides;
    registry.set('a', { end: 0.5 });
    const target = registry.target('a', 'end');
    animator.decay({ target, velocity: -2, threshold: 0.01 });
    step(0);
    step(100);
    expect(registry.resolve('a')?.end).toBeCloseTo(0.5 + target.read() - 1, 9);
  });
});

describe('color override targets', () => {
  it('paint a decay as it coasts, in place of the base colors', () => {
    const { animator, step } = setup();
    const registry = animator.colorOverrides;
    const target = registry.target('a', 'fill', 4);
    animator.decay({ target, from: BASE, ...coast });
    step(0);
    step(100);
    expect(target.active).toBe(true);
    expect(registry.has('a')).toBe(true);
    const shown = registry.resolve('a', 'fill', BASE, 100)!;
    expect(shown[0]).toBeLessThan(0.5);
    expect(shown).toEqual(target.read());
    expect(registry.get('a', 'fill')).toEqual(target.read());
  });

  it('paint a hold while it holds, and the base again once it lets go', () => {
    const { animator, step } = setup();
    const registry = animator.colorOverrides;
    const target = registry.target('a', 'fill', 4);
    const held = animator.hold({ target, value: [0.3, 0.3, 0.3, 1] });
    step(0);
    step(16);
    expect(registry.resolve('a', 'fill', BASE, 16)!.map((x) => Number(x.toFixed(9)))).toEqual([0.3, 0.3, 0.3, 1]);
    held.release({ commit: false });
    step(32);
    expect(registry.has('a')).toBe(false);
    expect(registry.resolve('a', 'fill', BASE, 32)).toBe(BASE);
  });

  it('add a coast\'s travel over a set override', () => {
    const { animator, step } = setup();
    const registry = animator.colorOverrides;
    registry.set('a', 'fill', BASE);
    const target = registry.target('a', 'fill', 4);
    animator.decay({ target, from: [0, 0, 0, 0], ...coast });
    step(0);
    step(100);
    const moved = target.read();
    expect(moved[0]).toBeLessThan(0);
    const shown = registry.resolve('a', 'fill', BASE, 100)!;
    expect(shown[0]).toBeCloseTo(0.5 + moved[0]!, 9);
  });
});

describe('a hold on an override target, before any frame', () => {
  it('paints a color target at once, and changes the version', () => {
    const { animator } = setup();
    const registry = animator.colorOverrides;
    const target = registry.target('a', 'fill', 4);
    const before = registry.version();
    animator.hold({ target, value: [1, 0, 0, 1] });
    expect(registry.version()).not.toBe(before);
    expect(registry.has('a')).toBe(true);
    expect(registry.get('a', 'fill')).toEqual([1, 0, 0, 1]);
    expect(registry.resolve('a', 'fill', BASE, 0)).toEqual([1, 0, 0, 1]);
  });

  it('paints a trim target at once, and changes the version', () => {
    const { animator } = setup();
    const registry = animator.trimOverrides;
    const target = registry.target('a', 'start');
    const before = registry.version();
    animator.hold({ target, value: 0.3 });
    expect(registry.version()).not.toBe(before);
    expect(registry.has('a')).toBe(true);
    expect(registry.resolve('a')?.start).toBeCloseTo(0.3, 9);
  });
});

it('versions changes to a moving trim or color when holds change between frames', () => {
  const { animator } = setup();
  const trim = animator.trimOverrides;
  const color = animator.colorOverrides;
  const end = trim.target('changed', 'end');
  const fill = color.target('changed', 'fill', 4);
  let value = 0.2;
  const firstTrim = animator.hold({ target: end, value: () => value });
  const firstColor = animator.hold({ target: fill, value: () => [value, 0, 0, 1] });
  const beforeTrim = trim.version();
  const beforeColor = color.version();
  const extraTrim = animator.hold({ target: end, value: 0.8 });
  const extraColor = animator.hold({ target: fill, value: [0.8, 0, 0, 1] });
  expect(trim.version()).toBeGreaterThan(beforeTrim);
  expect(color.version()).toBeGreaterThan(beforeColor);

  for (const change of [
    () => { value = 0.4; firstTrim.touch(); firstColor.touch(); },
    () => { extraTrim.release({ commit: false }); extraColor.release({ commit: false }); },
  ]) {
    const beforeTrim = trim.version();
    const beforeColor = color.version();
    change();
    expect(trim.version()).toBeGreaterThan(beforeTrim);
    expect(color.version()).toBeGreaterThan(beforeColor);
  }
});

it('skips the queued trim repaint when a cancellation listener releases the target', () => {
  const { animator, step } = setup();
  const registry = animator.trimOverrides;
  const target = registry.target('released', 'end');
  const spring = animator.spring({ target, to: 0.5 });
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    animator.watch((event) => { if (event.type === 'cancel') registry.release('released', 'end'); });
    spring.cancel();
    step(16);
    expect(errors).not.toHaveBeenCalled();
    expect(registry.resolve('released')).toBeUndefined();
  } finally {
    errors.mockRestore();
  }
});
