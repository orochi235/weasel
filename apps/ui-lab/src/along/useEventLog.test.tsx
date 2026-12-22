import { afterEach, expect, test, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { tabOrder, useEventLog } from './useEventLog';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

test('a move claimed after the first of a run marks the run’s line claimed', () => {
  vi.useFakeTimers();
  const root = document.createElement('div');
  const target = document.createElement('span');
  root.append(target);
  document.body.append(root);
  const ref = { current: root };
  const hook = renderHook(() => useEventLog(ref, ['moves']));
  const move = (claim: boolean) => act(() => {
    const e = new PointerEvent('pointermove', { bubbles: true, cancelable: true });
    if (claim) target.addEventListener('pointermove', (ev) => ev.preventDefault(), { once: true });
    target.dispatchEvent(e);
    vi.runAllTimers();
  });
  move(false);
  move(true);
  expect(hook.result.current.log).toHaveLength(1);
  expect(hook.result.current.log[0]).toMatchObject({ count: 2, claimed: true });
});

test('a root replaced under the same ref, or first set after mount, is the one logged', () => {
  const ref: { current: HTMLElement | null } = { current: null };
  const hook = renderHook(() => useEventLog(ref, ['keys']));
  const press = (el: HTMLElement) => act(() => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
  });
  const first = document.createElement('div');
  const second = document.createElement('div');
  document.body.append(first, second);
  ref.current = first;
  hook.rerender();
  press(first);
  ref.current = second;
  hook.rerender();
  press(first);
  press(second);
  expect(hook.result.current.log).toHaveLength(2);
});

test('a claim check still waiting when the log is torn down is dropped with it', () => {
  vi.useFakeTimers();
  const root = document.createElement('div');
  document.body.append(root);
  const hook = renderHook(() => useEventLog({ current: root }, ['keys']));
  act(() => {
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
  });
  expect(vi.getTimerCount()).toBe(1);
  hook.unmount();
  expect(vi.getTimerCount()).toBe(0);
});

test('moves from another element or another pointer start a line of their own, though they read the same', () => {
  vi.useFakeTimers();
  const root = document.createElement('div');
  const a = document.createElement('span');
  const b = document.createElement('span');
  root.append(a, b);
  document.body.append(root);
  const hook = renderHook(() => useEventLog({ current: root }, ['moves']));
  const move = (on: HTMLElement, pointerId: number) => act(() => {
    on.dispatchEvent(new PointerEvent('pointermove', { pointerId, bubbles: true }));
    vi.runAllTimers();
  });
  move(a, 1);
  move(b, 1);
  move(b, 2);
  move(b, 2);
  expect(hook.result.current.log.map((l) => l.count)).toEqual([2, 1, 1]);
});

test('the tab order skips what a disabled fieldset or inert disables, and takes one radio per group', () => {
  const root = document.createElement('div');
  root.innerHTML = `<button id="a">a</button><fieldset disabled><button id="x">x</button></fieldset>
    <div inert><button id="y">y</button></div>
    <input type="radio" name="g" id="g1"><input type="radio" name="g" id="g2">`;
  document.body.append(root);
  expect(tabOrder(root).map((el) => el.id)).toEqual(['a', 'g1']);
});

test('the keys trace includes a release', () => {
  const root = document.createElement('div');
  document.body.append(root);
  const hook = renderHook(() => useEventLog({ current: root }, ['keys']));
  act(() => {
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    root.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight' }));
  });
  expect(hook.result.current.log.map(({ type }) => type)).toEqual(['keyup', 'keydown']);
});

test('focus departures name the destination and arrivals name the source', () => {
  const root = document.createElement('div');
  const before = document.createElement('button');
  const after = document.createElement('button');
  before.textContent = 'Before';
  after.textContent = 'After';
  root.append(before, after);
  document.body.append(root);
  const hook = renderHook(() => useEventLog({ current: root }, ['focus']));
  act(() => {
    before.focus();
    after.focus();
  });
  expect(hook.result.current.log.slice(0, 2).map(({ detail }) => detail)).toEqual([
    'from button "Before"',
    'to button "After"',
  ]);
});
