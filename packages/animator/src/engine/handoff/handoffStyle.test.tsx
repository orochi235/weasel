import { describe, expect, it } from 'vitest';
import { act } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { createElementTarget, type ElementStyle } from '../../elementTarget';
import { FakeAnimation, setup } from './testing/fakeAnimate';

/** An element target over a number, shown as `style`, whose `animate` makes fakes. */
function styled(timeline: { now: number }, style: (v: number) => ElementStyle) {
  const el = document.createElement('div');
  const made: FakeAnimation[] = [];
  (el as unknown as { animate: unknown }).animate = (frames: Record<string, string | number>[], o: { duration: number }) => {
    const a = new FakeAnimation(frames, o.duration, timeline);
    made.push(a);
    return a;
  };
  return { target: createElementTarget({ element: el, value: 0, style }), made };
}

describe('a run handed to the compositor', () => {
  it('keyframes a property the style inherits', () => {
    const { timeline, animator } = setup();
    const e = styled(timeline, (v) => Object.create({ opacity: v }) as ElementStyle);
    act(() => { animator.tween({ target: e.target, to: 1, ms: 1000, easing: linear, compositor: 'require' }); });
    expect(e.made).toHaveLength(1);
    const ks = e.made[0]!.keyframes;
    expect(ks[0]).toMatchObject({ opacity: 0, offset: 0 });
    expect(ks[ks.length - 1]).toMatchObject({ opacity: 1, offset: 1 });
  });
});
