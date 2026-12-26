import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useSweepGuard } from './segmentSweep';

/** The set the guard watches, in this document. */
const ROOT = { current: document.body };

/** A click a pointer made, as the guard reads it. */
const POINTER_CLICK = { detail: 1 };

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
  const { result, unmount } = renderHook(() => useSweepGuard(ROOT));
  result.current.swept('cancel');
  expect(live.size).toBe(3);
  unmount();
  expect(live.size).toBe(0);
});

test('a second canceled sweep replaces the first one\'s listeners rather than stacking them', () => {
  const live = trackDocumentListeners();
  const { result } = renderHook(() => useSweepGuard(ROOT));
  result.current.swept('cancel');
  result.current.swept('cancel');
  expect(live.size).toBe(3);
  document.dispatchEvent(new PointerEvent('pointerdown'));
  expect(live.size).toBe(0);
  expect(result.current.sweeping(POINTER_CLICK)).toBe(false);
});

test('a guard whose bar has unmounted ignores a sweep ending in its teardown', () => {
  const live = trackDocumentListeners();
  const { result, unmount } = renderHook(() => useSweepGuard(ROOT));
  const { swept } = result.current;
  unmount();
  swept('cancel');
  expect(live.size).toBe(0);
});

test('a canceled sweep\'s guard holds through another pointer\'s press until its own pointer releases', async () => {
  const { result } = renderHook(() => useSweepGuard(ROOT));
  result.current.swept('cancel', 1);
  document.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2 }));
  document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2 }));
  await new Promise((r) => setTimeout(r, 0));
  expect(result.current.sweeping(POINTER_CLICK)).toBe(true);
  document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
  await new Promise((r) => setTimeout(r, 0));
  expect(result.current.sweeping(POINTER_CLICK)).toBe(false);
});

test('a sweep whose pointer was lost lets the next click through', async () => {
  const live = trackDocumentListeners();
  const { result } = renderHook(() => useSweepGuard(ROOT));
  result.current.swept('lost', 1);
  expect(result.current.sweeping(POINTER_CLICK)).toBe(true);
  expect(live.size).toBe(0);
  await new Promise((r) => setTimeout(r, 0));
  expect(result.current.sweeping(POINTER_CLICK)).toBe(false);
});

test('a key press leaves a canceled sweep\'s guard on the pointer\'s click held until that pointer releases', async () => {
  const { result } = renderHook(() => useSweepGuard(ROOT));
  result.current.swept('cancel', 1);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
  await new Promise((r) => setTimeout(r, 0));
  expect(result.current.sweeping(POINTER_CLICK)).toBe(true);
  document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
  await new Promise((r) => setTimeout(r, 0));
  expect(result.current.sweeping(POINTER_CLICK)).toBe(false);
});

test('a click no pointer made passes a held guard', () => {
  const { result } = renderHook(() => useSweepGuard(ROOT));
  result.current.swept('cancel', 1);
  expect(result.current.sweeping({ detail: 0 })).toBe(false);
  expect(result.current.sweeping(POINTER_CLICK)).toBe(true);
  result.current.swept('commit', 1);
  expect(result.current.sweeping({ detail: 0 })).toBe(false);
});

test("a canceled sweep listens in its set's own document, a frame's included", async () => {
  const frameDoc = document.implementation.createHTMLDocument('frame');
  const root = { current: frameDoc.body };
  const { result } = renderHook(() => useSweepGuard(root));
  result.current.swept('cancel', 1);
  document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
  await new Promise((r) => setTimeout(r, 0));
  expect(result.current.sweeping(POINTER_CLICK)).toBe(true);
  frameDoc.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
  await new Promise((r) => setTimeout(r, 0));
  expect(result.current.sweeping(POINTER_CLICK)).toBe(false);
});
