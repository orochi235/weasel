import { afterEach, expect, it } from 'vitest';
import { isRendered } from './isRendered';

const root = document.createElement('div');
afterEach(() => root.remove());

it('finds the future tab stop under a hidden root with explicit and inherited visibility', () => {
  root.innerHTML = '<style>.stays-hidden { visibility:hidden }</style><button style="visibility:hidden">Inline</button><button class="stays-hidden">Rule</button><button style="transition:visibility 1s">Inherits</button>';
  root.style.visibility = 'hidden';
  document.body.append(root);
  const [inline, rule, inherits] = root.querySelectorAll('button');
  expect(isRendered(inline!, root)).toBe(false);
  expect(getComputedStyle(rule!).visibility).toBe('hidden');
  expect(isRendered(rule!, root)).toBe(false);
  expect(isRendered(inherits!, root)).toBe(true);
});
