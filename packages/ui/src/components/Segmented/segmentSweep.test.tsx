import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useSweepGuard } from './segmentSweep';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The pointer and key listeners still on `document`. */
function trackDocumentListeners() {
  const live = new Set<string>();
  const ids = new Map<EventListenerOrEventListenerObject, number>();
  const key = (type: string, fn: EventListenerOrEventListenerObject) => `${type}:${ids.get(fn) ?? ids.set(fn, ids.size).get(fn)}`;
  const guarded = new Set(['pointerup', 'pointercancel', 'pointerdown', 'keydown']);
  const add = document.addEventListener.bind(document);
  const remove = document.removeEventListener.bind(document);
  vi.spyOn(document, 'addEventListener').mockImplementation((type, fn, opts) => { if (guarded.has(type)) live.add(key(type, fn!)); add(type, fn, opts); });
  vi.spyOn(document, 'removeEventListener').mockImplementation((type, fn, opts) => { live.delete(key(type, fn!)); remove(type, fn, opts); });
  return live;
}

test('a canceled sweep stops listening on the document when its bar unmounts before the release', () => {
  const live = trackDocumentListeners();
  const { result, unmount } = renderHook(() => useSweepGuard());
  result.current.swept('cancel');
  expect(live.size).toBe(4);
  unmount();
  expect(live.size).toBe(0);
});

test('a second canceled sweep replaces the first one\'s listeners rather than stacking them', () => {
  const live = trackDocumentListeners();
  const { result } = renderHook(() => useSweepGuard());
  result.current.swept('cancel');
  result.current.swept('cancel');
  expect(live.size).toBe(4);
  document.dispatchEvent(new PointerEvent('pointerdown'));
  expect(live.size).toBe(0);
  expect(result.current.sweeping()).toBe(false);
});

test('a guard whose bar has unmounted ignores a sweep ending in its teardown', () => {
  const live = trackDocumentListeners();
  const { result, unmount } = renderHook(() => useSweepGuard());
  const { swept } = result.current;
  unmount();
  swept('cancel');
  expect(live.size).toBe(0);
});

test('a canceled sweep\'s guard holds through another pointer\'s press until its own pointer releases', async () => {
  const { result } = renderHook(() => useSweepGuard());
  result.current.swept('cancel', 1);
  document.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2 }));
  document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2 }));
  await new Promise((r) => setTimeout(r, 0));
  expect(result.current.sweeping()).toBe(true);
  document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
  await new Promise((r) => setTimeout(r, 0));
  expect(result.current.sweeping()).toBe(false);
});

test('a sweep whose pointer was lost lets the next click through', async () => {
  const live = trackDocumentListeners();
  const { result } = renderHook(() => useSweepGuard());
  result.current.swept('lost', 1);
  expect(result.current.sweeping()).toBe(true);
  expect(live.size).toBe(0);
  await new Promise((r) => setTimeout(r, 0));
  expect(result.current.sweeping()).toBe(false);
});
