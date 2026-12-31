import { expect, it } from 'vitest';
import { resolveTextStyle } from '@weasel-js/text';
import { applyOverlayStyle } from './overlayStyle';

it("folds a solid fill's opacity into the overlay's color, as the canvas paints it", () => {
  const el = document.createElement('div');
  applyOverlayStyle(el, resolveTextStyle({}, { fill: { paint: { color: '#000000', opacity: 0.5 } } }));
  expect(el.style.color).toBe('rgba(0, 0, 0, 0.5)');
});
