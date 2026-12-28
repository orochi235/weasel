import { expect, it, vi } from 'vitest';
import { createGlobalsTarget } from './globalsTarget';

it('runs globals undos even when reporting stylesheet removal throws', () => {
  const report = vi.fn();
  const root = document.createElement('div');
  const target = createGlobalsTarget(root, '[data-test-globals]', report);
  target.style('[data-test-globals] {}');
  root.setAttribute('data-mode', 'dark');
  const undo = vi.fn(() => root.removeAttribute('data-mode'));
  target.onDispose(undo);
  const failure = new Error('stylesheet report failed');
  report.mockImplementationOnce(() => { throw failure; });

  expect(() => target.dispose()).toThrow(failure);
  expect(document.head.querySelector('style[data-fg-globals="[data-test-globals]"]')).toBeNull();
  expect(root.hasAttribute('data-mode')).toBe(false);
  target.dispose();
  expect(undo).toHaveBeenCalledTimes(1);
});
