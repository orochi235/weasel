import { afterEach, expect, it, vi } from 'vitest';
import { watchOpenTree } from './watchOpenTree';

afterEach(() => document.body.replaceChildren());

it('passes over a link added and removed before it looks, and goes on to what stayed', async () => {
  const root = document.body.appendChild(document.createElement('div'));
  const attach = vi.fn(() => undefined);
  const off = watchOpenTree(root, attach);
  attach.mockClear();
  const link = root.appendChild(document.createElement('a'));
  link.href = 'https://example.com/';
  link.remove();
  const stayed = root.appendChild(document.createElement('p'));
  await Promise.resolve();
  expect(attach.mock.calls).toEqual([[stayed]]);
  off();
});

it('lets go of a link once it is removed', async () => {
  const root = document.body.appendChild(document.createElement('div'));
  const link = root.appendChild(document.createElement('a'));
  const detach = vi.fn();
  const off = watchOpenTree(root, (el) => (el === link ? detach : undefined));
  link.remove();
  await Promise.resolve();
  expect(detach).toHaveBeenCalledTimes(1);
  off();
});
