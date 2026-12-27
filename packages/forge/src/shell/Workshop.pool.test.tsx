import { createMemoryAdapter } from '@weasel-js/labkit';
import { act, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import type { IndexEntry } from '../story/types';
import { flush, installResizeObserver, sayHello } from './labHarness';
import { Workshop } from './Workshop';

installResizeObserver();

const a: IndexEntry = { id: 'x--a', title: 'X', name: 'A', exportName: 'A', file: '/x.stories.tsx' };
const added: IndexEntry = { id: 'y--b', title: 'Y', name: 'B', exportName: 'B', file: '/y.stories.tsx' };
const proto = Element.prototype as Element & { moveBefore?: unknown };

afterEach(() => {
  Reflect.deleteProperty(proto, 'moveBefore');
  vi.unstubAllGlobals();
  history.replaceState(null, '', '/');
});

const warmFrames = () => [...document.querySelectorAll<HTMLIFrameElement>('.fg-frame-pool > iframe')];

/** The workshop on story `a`, with both of its pool's frames loaded. */
async function warmed() {
  proto.moveBefore = function (this: Element, node: Node, child: Node | null) {
    this.insertBefore(node, child);
  };
  vi.stubGlobal('requestIdleCallback', (fn: () => void) => setTimeout(fn, 0));
  vi.stubGlobal('cancelIdleCallback', clearTimeout);
  location.hash = '#/x--a';
  const storage = createMemoryAdapter();
  const workshop = (index: readonly IndexEntry[]) => <Workshop index={index} frameUrl="/frame.html" storage={storage} />;
  const view = renderWithIcons(workshop([a]));
  await waitFor(() => expect(warmFrames()).toHaveLength(2));
  const old = warmFrames();
  for (const frame of old) sayHello(frame);
  const shown = () => view.container.querySelector<HTMLIFrameElement>('iframe.fg-frame-view');
  return { old, shown, setIndex: (index: readonly IndexEntry[]) => view.rerender(workshop(index)) };
}

it('loads a frame of its own for a story opened in the commit that adds it, not one warmed before it was indexed', async () => {
  const { old, shown, setIndex } = await warmed();
  act(() => {
    location.hash = '#/y--b';
  });
  setIndex([a, added]);
  await waitFor(() => expect(shown()?.getAttribute('src')).toBe('/frame.html#y--b'));
  expect(old).not.toContain(shown());
});

it('warms new frames after a story is added, and gives a story opened later one of those', async () => {
  const { old, shown, setIndex } = await warmed();
  setIndex([{ ...a }]);
  expect(warmFrames()).toEqual(old);
  setIndex([a, added]);
  await waitFor(() => expect(warmFrames()).toHaveLength(2));
  const fresh = warmFrames();
  expect(old.some((frame) => frame.isConnected)).toBe(false);
  for (const frame of fresh) sayHello(frame);
  act(() => {
    location.hash = '#/y--b';
  });
  await waitFor(() => expect(fresh).toContain(shown()));
  await flush();
});
