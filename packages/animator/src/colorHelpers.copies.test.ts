import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from './createHostedAnimator';
import { staggerVertexColors, tweenVertexColors } from './colorHelpers';

function setup() {
  let now = 0;
  const hosted = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  const at = (t: number): void => { now = t; hosted.tick(t); };
  return { animator: hosted.animator, at };
}

describe('color helpers keep the colors they were given', () => {
  it('tweenVertexColors paints the path to the `to` it was given, though the caller edits it after', () => {
    const { animator, at } = setup();
    const to = [1, 1, 1, 1];
    tweenVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1], to, ms: 100, easing: (t) => t });
    at(0);
    to[0] = 0;
    at(50);
    expect((animator.colorOverrides.get('n', 'fill') as number[])[0]).toBeCloseTo(0.5);
  });

  it('staggerVertexColors paints the path to the `to` it was given, though the caller edits it after', () => {
    const { animator, at } = setup();
    const to = [1, 1, 1, 1];
    staggerVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1], to, anchorMs: 100, perAnchorDelay: 0, easing: (t) => t });
    at(0);
    to[0] = 0;
    at(50);
    expect((animator.colorOverrides.get('n', 'fill') as number[])[0]).toBeCloseTo(0.5);
  });
});
