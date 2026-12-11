/** A loop whose target lives in another window's document, as one portaled into a popout does. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useVisibleRaf, type VisibleRaf } from './useVisibleRaf';

const hiddenOf = (doc: Document, read: () => boolean) =>
  Object.defineProperty(doc, 'hidden', { configurable: true, get: read });

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (document as { hidden?: boolean }).hidden;
  document.body.replaceChildren();
});

it('gates on its target\'s document and runs on that window\'s clock', () => {
  const iframe = document.body.appendChild(document.createElement('iframe'));
  const popout = iframe.contentDocument!;
  const view = iframe.contentWindow as Window & typeof globalThis;
  const el = popout.body.appendChild(popout.createElement('div'));
  let popoutHidden = false;
  hiddenOf(document, () => true);
  hiddenOf(popout, () => popoutHidden);
  const queued: FrameRequestCallback[] = [];
  view.requestAnimationFrame = (cb) => queued.push(cb);
  view.cancelAnimationFrame = () => {};
  const frame = vi.fn();
  let loop!: VisibleRaf;
  function Host() {
    loop = useVisibleRaf(frame, { target: () => el });
    return null;
  }
  render(<Host />);

  act(() => { loop.request(); });
  expect(queued).toHaveLength(1);
  act(() => { for (const cb of queued.splice(0)) cb(16); });
  expect(frame).toHaveBeenCalledTimes(1);

  popoutHidden = true;
  act(() => { popout.dispatchEvent(new view.Event('visibilitychange')); });
  act(() => { loop.request(); });
  expect(queued).toHaveLength(0);
  popoutHidden = false;
  act(() => { popout.dispatchEvent(new view.Event('visibilitychange')); });
  act(() => { for (const cb of queued.splice(0)) cb(32); });
  expect(frame).toHaveBeenCalledTimes(2);
});
