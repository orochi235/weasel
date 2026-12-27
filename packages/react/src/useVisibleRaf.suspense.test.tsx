/** A loop whose component a Suspense boundary hides: its layout effects are torn down, but it is still mounted. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Hideable } from './testing/hideable';
import { useVisibleRaf, type VisibleRaf } from './useVisibleRaf';

let documentHidden = false;

beforeEach(() => {
  documentHidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => documentHidden });
});
afterEach(cleanup);

const setDocumentHidden = (next: boolean) => {
  documentHidden = next;
  act(() => { document.dispatchEvent(new Event('visibilitychange')); });
};

function mount() {
  const queued = new Map<number, FrameRequestCallback>();
  let next = 1;
  const calls: string[] = [];
  const loopRef = { current: null as VisibleRaf | null };
  const options = {
    requestFrame: (cb: FrameRequestCallback) => { queued.set(next, cb); return next++; },
    cancelFrame: vi.fn((id: number) => { queued.delete(id); }),
    onSuspend: () => { calls.push('suspend'); },
    onResume: () => { calls.push('resume'); },
  };
  function Host() {
    loopRef.current = useVisibleRaf(() => { calls.push('frame'); }, options);
    return null;
  }
  const tree = (hidden: boolean) => <Hideable hidden={hidden}><Host /></Hideable>;
  const view = render(tree(false));
  return {
    calls,
    loop: loopRef.current!,
    pending: () => queued.size,
    hide: () => view.rerender(tree(true)),
    show: () => view.rerender(tree(false)),
    unmount: () => view.unmount(),
    flush: () => act(() => {
      const due = [...queued.values()];
      queued.clear();
      for (const cb of due) cb(0);
    }),
  };
}

it('holds a request through a hide and resumes before its frame', () => {
  const h = mount();
  h.loop.request();
  h.hide();
  expect(h.pending()).toBe(0);
  h.show();
  h.flush();
  expect(h.calls).toEqual(['resume', 'frame']);
});

it('holds a request made while hidden', () => {
  const h = mount();
  h.hide();
  h.loop.request();
  expect(h.pending()).toBe(0);
  h.show();
  h.flush();
  expect(h.calls).toEqual(['resume', 'frame']);
});

it('drops a request canceled while hidden', () => {
  const h = mount();
  h.loop.request();
  h.hide();
  h.loop.cancel();
  h.show();
  expect(h.pending()).toBe(0);
});

it('pairs onSuspend with one onResume when the document hides and shows around a hide', () => {
  const h = mount();
  h.loop.request();
  setDocumentHidden(true);
  h.hide();
  setDocumentHidden(false);
  expect(h.calls).toEqual(['suspend']);
  h.show();
  h.flush();
  expect(h.calls).toEqual(['suspend', 'resume', 'frame']);
});

it('suspends on being shown in a document that hid meanwhile', () => {
  const h = mount();
  h.loop.request();
  h.hide();
  setDocumentHidden(true);
  h.show();
  expect(h.calls).toEqual(['suspend']);
  setDocumentHidden(false);
  h.flush();
  expect(h.calls).toEqual(['suspend', 'resume', 'frame']);
});

it('runs nothing after an unmount while hidden', () => {
  const h = mount();
  h.loop.request();
  h.hide();
  h.unmount();
  h.loop.request();
  setDocumentHidden(true);
  setDocumentHidden(false);
  expect(h.pending()).toBe(0);
  expect(h.calls).toEqual([]);
});

it('resumes on reveal a one-shot loop that ran a frame before the hide and asked for none since', () => {
  const h = mount();
  h.loop.request();
  h.flush();
  h.hide();
  h.show();
  expect(h.calls).toEqual(['frame', 'resume']);
  h.loop.request();
  h.flush();
  expect(h.calls).toEqual(['frame', 'resume', 'frame']);
});

it('is not visible while hidden, nor after an unmount', () => {
  const h = mount();
  expect(h.loop.isVisible()).toBe(true);
  h.hide();
  expect(h.loop.isVisible()).toBe(false);
  h.show();
  expect(h.loop.isVisible()).toBe(true);
  h.unmount();
  expect(h.loop.isVisible()).toBe(false);
});
