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

it('attaches to a new open shadow root synchronously and restores the hook after the last watcher stops', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const original = Element.prototype.attachShadow;
  const detach = vi.fn();
  const first = watchOpenTree(document.body);
  const attach = vi.fn(() => detach);
  const second = watchOpenTree(document.body, undefined, attach);
  first();
  try {
    const root = host.attachShadow({ mode: 'open' });
    expect(attach).toHaveBeenCalledExactlyOnceWith(root);
  } finally {
    second();
  }
  expect(detach).toHaveBeenCalledOnce();
  expect(Element.prototype.attachShadow).toBe(original);
});
