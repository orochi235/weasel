import { expect, it } from 'vitest';
import { hostBox } from './hostBox';

it('has no box for an element a transform collapses to nothing', () => {
  const el = document.createElement('div');
  Object.defineProperty(el, 'offsetWidth', { value: 100 });
  Object.defineProperty(el, 'offsetHeight', { value: 50 });
  el.getBoundingClientRect = () => new DOMRect(10, 10, 0, 0);
  expect(hostBox(el)).toBeNull();
});
