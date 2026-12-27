/**
 * The click a completed drag would otherwise deliver to its source is
 * swallowed by a one-shot capture listener. These tests are about that
 * listener's lifetime. jsdom synthesizes no click from pointer events, so
 * each click here is dispatched by hand: "no click followed the drag" is
 * simply not dispatching one.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDragHandle } from './pointerDrag';

beforeAll(() => {
  if (!('elementFromPoint' in document)) {
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, writable: true, value: () => null });
  }
});

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

function firePointer(type: string, init: Partial<PointerEvent> = {}) {
  const ev = new Event(type) as PointerEvent;
  Object.assign(ev, { clientX: 0, clientY: 0, pointerId: 1, pointerType: 'mouse', button: 0, ...init });
  document.dispatchEvent(ev);
}

/** Press on a fresh row and drag it past the threshold. */
function startDrag(pointerType = 'mouse') {
  const { result, unmount } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['a'] })));
  const row = document.createElement('div');
  document.body.appendChild(row);
  const onClick = vi.fn();
  row.addEventListener('click', onClick);
  result.current.onPointerDown({
    pointerType, buttons: 1, button: 0, pointerId: 1, clientX: 0, clientY: 0, currentTarget: row, target: row,
  } as unknown as React.PointerEvent<HTMLElement>);
  firePointer('pointermove', { clientX: 50, clientY: 0, pointerType, buttons: 1 });
  return { row, onClick, unmount };
}

describe('useDragHandle click guard', () => {
  it('swallows the click that arrives with the release', () => {
    const { row, onClick } = startDrag();
    firePointer('pointerup', { clientX: 50, clientY: 0 });
    row.click();
    expect(onClick).not.toHaveBeenCalled();
    row.remove();
  });

  it('lets the next click through when the release brought none', () => {
    const { row, onClick } = startDrag();
    // Released over something else: the browser sends the row no click.
    firePointer('pointerup', { clientX: 50, clientY: 300 });
    vi.runAllTimers();
    row.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    row.remove();
  });

  it('lets the next click through after the drag is canceled', () => {
    const { row, onClick } = startDrag();
    firePointer('pointercancel');
    row.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    row.remove();
  });

  // Unmounting the hook aborts the session with the button still down. The row
  // here outlives it, as an element owned by a parent does.
  it('swallows the click of a release that follows an aborted drag', () => {
    const { row, onClick, unmount } = startDrag();
    unmount();
    firePointer('pointerup', { clientX: 50, clientY: 0 });
    row.click();
    expect(onClick).not.toHaveBeenCalled();
    row.remove();
  });

  it('lets the next click through when an aborted drag is released elsewhere', () => {
    const { row, onClick, unmount } = startDrag();
    unmount();
    firePointer('pointerup', { clientX: 50, clientY: 300 });
    vi.runAllTimers();
    row.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    row.remove();
  });

  it('lets a click through when an aborted drag is followed by a new press', () => {
    const { row, onClick, unmount } = startDrag();
    unmount();
    firePointer('pointerdown');
    row.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    row.remove();
  });
});

it('lifts a blurred touch drag guard when a new primary touch starts', () => {
  const { row, onClick } = startDrag('touch');
  window.dispatchEvent(new Event('blur'));
  firePointer('pointerdown', { pointerType: 'touch', pointerId: 2, isPrimary: false });
  firePointer('pointerdown', { pointerType: 'touch', pointerId: 3, isPrimary: true });
  row.click();
  expect(onClick).toHaveBeenCalledOnce();
  row.remove();
});

it('lifts a blurred mouse drag guard on a move with no buttons', () => {
  const { row, onClick } = startDrag();
  window.dispatchEvent(new Event('blur'));
  firePointer('pointermove', { buttons: 0 });
  firePointer('pointerdown', { buttons: 1 });
  row.click();
  expect(onClick).toHaveBeenCalledOnce();
  row.remove();
});

it('leaves the second handle clickable when another pointer owns the ghost', () => {
  const first = startDrag('touch');
  const second = document.body.appendChild(document.createElement('div'));
  const onClick = vi.fn();
  second.addEventListener('click', onClick);
  const { result } = renderHook(() => useDragHandle(() => ({ kind: 'item', ids: ['b'] })));
  result.current.onPointerDown({
    pointerType: 'touch', buttons: 1, button: 0, pointerId: 2,
    clientX: 0, clientY: 0, currentTarget: second, target: second,
  } as unknown as React.PointerEvent<HTMLElement>);
  firePointer('pointermove', { pointerId: 2, clientX: 50, buttons: 1, pointerType: 'touch' });
  firePointer('pointerup', { pointerId: 2, clientX: 50, pointerType: 'touch' });
  second.click();
  expect(onClick).toHaveBeenCalledOnce();
  firePointer('pointercancel', { pointerType: 'touch' });
  second.remove();
  first.row.remove();
});

const clickOf = (pointerId: number) => new PointerEvent('click', { bubbles: true, cancelable: true, pointerId });

it('swallows the click a release sends to an ancestor of the source and the drop zone', () => {
  const { row } = startDrag();
  const onClick = vi.fn();
  document.body.addEventListener('click', onClick);
  firePointer('pointerup', { clientX: 50 });
  document.body.dispatchEvent(clickOf(1));
  document.body.removeEventListener('click', onClick);
  expect(onClick).not.toHaveBeenCalled();
  row.remove();
});

it("lets a second finger's tap on the row through, during the drag and after its release", () => {
  const { row, onClick } = startDrag('touch');
  row.dispatchEvent(clickOf(2));
  expect(onClick).toHaveBeenCalledTimes(1);
  firePointer('pointerup', { clientX: 50, pointerType: 'touch' });
  row.dispatchEvent(clickOf(2));
  expect(onClick).toHaveBeenCalledTimes(2);
  row.dispatchEvent(clickOf(1));
  expect(onClick).toHaveBeenCalledTimes(2);
  row.remove();
});

it('ends its wait at the release of the dragging button, whatever others are held', () => {
  const { row, onClick } = startDrag();
  window.dispatchEvent(new Event('blur'));
  firePointer('pointermove', { buttons: 2 });
  row.click();
  expect(onClick).not.toHaveBeenCalled();
  row.click();
  expect(onClick).toHaveBeenCalledOnce();
  row.remove();
});

it.each(['the drag is live', 'a blur canceled the drag'])('waits for no release once the row is gone: %s', (when) => {
  const { row, unmount } = startDrag();
  const added = vi.spyOn(document, 'addEventListener');
  const removed = vi.spyOn(document, 'removeEventListener');
  if (when !== 'the drag is live') window.dispatchEvent(new Event('blur'));
  row.remove();
  unmount();
  const left = added.mock.calls.filter(([type, on]) => !removed.mock.calls.some(([t, off]) => t === type && off === on));
  expect(left).toEqual([]);
  added.mockRestore();
  removed.mockRestore();
});
