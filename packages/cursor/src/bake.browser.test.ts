import { expect, it } from 'vitest';

it.each([
  'image-set(linear-gradient(white, black) 1x), auto',
  'image-set(linear-gradient(rgb(255, 255, 255), black) 1x), auto',
])('rejects gradient cursor images in %s', (value) => {
  expect(CSS.supports('cursor', value)).toBe(false);
});
