import { expect, it } from 'vitest';
import { hostCornerRadius } from './cornerRadius';

it('uses the border box to resolve both axes of a mixed radius', () => {
  const bubble = document.body.appendChild(document.createElement('div'));
  bubble.style.cssText = 'width: 200px; height: 120px; border-radius: calc(25% + 10px)';
  try {
    expect(
      hostCornerRadius(
        bubble,
        { scale: { x: 1, y: 1 }, mirrored: { x: false, y: false } },
        {
          x: -1,
          y: -1,
        },
      ),
    ).toEqual({ x: 60, y: 40 });
  } finally {
    bubble.remove();
  }
});
