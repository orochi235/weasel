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

it('uses the target window observer and follows its visibility events on request', () => {
  const iframe = document.body.appendChild(document.createElement('iframe'));
  const doc = iframe.contentDocument!;
  const view = iframe.contentWindow as Window & typeof globalThis;
  const local = document.body.appendChild(document.createElement('div'));
  const remote = doc.body.appendChild(doc.createElement('div'));
  const observed = vi.fn();
  Object.defineProperty(view, 'IntersectionObserver', { value: class {
    observe = observed;
    disconnect() {}
  } });
  let hidden = false;
  hiddenOf(document, () => false);
  hiddenOf(doc, () => hidden);
  let target = local;
  let loop!: VisibleRaf;
  const onSuspend = vi.fn();
  function Host() {
    loop = useVisibleRaf(() => {}, { target: () => target, onSuspend, requestFrame: () => 1 });
    return null;
  }
  render(<Host />);
  target = remote;
  act(() => loop.request());
  expect(observed).toHaveBeenCalledWith(remote);
  hidden = true;
  act(() => { doc.dispatchEvent(new view.Event('visibilitychange')); });
  expect(onSuspend).toHaveBeenCalledOnce();
});

it('moves a frame to the window its target went to before the frame arrived', () => {
  const iframe = document.body.appendChild(document.createElement('iframe'));
  const view = iframe.contentWindow as Window & typeof globalThis;
  const here: FrameRequestCallback[] = [];
  const there: FrameRequestCallback[] = [];
  const step = (queued: FrameRequestCallback[], time: number) => act(() => { for (const cb of queued.splice(0)) cb(time); });
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => here.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  view.requestAnimationFrame = (cb) => there.push(cb);
  view.cancelAnimationFrame = () => {};
  const target = { current: document.body.appendChild(document.createElement('div')) };
  const frame = vi.fn();
  let loop!: VisibleRaf;
  function Host() {
    loop = useVisibleRaf((time) => frame(time), { target });
    return null;
  }
  render(<Host />);
  act(() => loop.request());
  target.current = iframe.contentDocument!.body.appendChild(iframe.contentDocument!.createElement('div'));
  step(here, 16);
  expect(frame).not.toHaveBeenCalled();
  step(there, 5000);
  expect(frame.mock.calls).toEqual([[5000]]);
});
