import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, renderHook } from '@testing-library/react';
import { useHeldKeys } from './useHeldKeys';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('lets go of every key when focus leaves an element target', () => {
  const el = document.createElement('div');
  el.tabIndex = 0;
  const other = document.createElement('button');
  document.body.append(el, other);
  const { result } = renderHook(() => useHeldKeys(el));
  act(() => { fireEvent.keyDown(el, { code: 'Tab' }); });
  expect([...result.current]).toEqual(['Tab']);
  act(() => {
    fireEvent.focusOut(el, { relatedTarget: other });
    fireEvent.keyUp(other, { code: 'Tab' });
  });
  expect([...result.current]).toEqual([]);
  el.remove();
  other.remove();
});

const holdWThenTapMeta = () => {
  const { result } = renderHook(() => useHeldKeys());
  act(() => {
    fireEvent.keyDown(window, { code: 'KeyW' });
    fireEvent.keyDown(window, { code: 'MetaLeft' });
    fireEvent.keyUp(window, { code: 'MetaLeft' });
  });
  return [...result.current];
};

it('lets go of the other keys with Command on macOS, which sends no key-up for them', () => {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
  expect(holdWThenTapMeta()).toEqual([]);
});

it('keeps a key held through a tap of Win or Super elsewhere', () => {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Win32');
  expect(holdWThenTapMeta()).toEqual(['KeyW']);
});

it('lets go of the other keys with Command on macOS even when Command went down unseen', () => {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
  const { result } = renderHook(() => useHeldKeys());
  act(() => {
    fireEvent.keyDown(window, { code: 'KeyK' });
    fireEvent.keyUp(window, { code: 'MetaLeft' });
  });
  expect([...result.current]).toEqual([]);
});

it('lights a key already held when tracking began from its first repeat', () => {
  const { result } = renderHook(() => useHeldKeys());
  act(() => { fireEvent.keyDown(window, { code: 'ArrowUp', repeat: true }); });
  expect([...result.current]).toEqual(['ArrowUp']);
});

it('keeps the other keys held on macOS while the other Command key is still down', () => {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
  const { result } = renderHook(() => useHeldKeys());
  act(() => {
    fireEvent.keyDown(window, { code: 'MetaLeft' });
    fireEvent.keyDown(window, { code: 'MetaRight' });
    fireEvent.keyDown(window, { code: 'KeyK' });
    fireEvent.keyUp(window, { code: 'MetaLeft' });
  });
  expect([...result.current].sort()).toEqual(['KeyK', 'MetaRight']);
});

it('hears a key-up that a handler under the target stops from propagating', () => {
  const field = document.body.appendChild(document.createElement('input'));
  field.addEventListener('keyup', (e) => e.stopPropagation());
  const { result } = renderHook(() => useHeldKeys());
  act(() => {
    fireEvent.keyDown(field, { code: 'KeyA' });
    fireEvent.keyUp(field, { code: 'KeyA' });
  });
  expect([...result.current]).toEqual([]);
  field.remove();
});

it('follows focus in the window its target lives in, not this one', () => {
  const frame = document.body.appendChild(document.createElement('iframe'));
  const doc = frame.contentDocument!;
  const el = doc.body.appendChild(doc.createElement('div'));
  const inner = el.appendChild(doc.createElement('button'));
  const { result } = renderHook(() => useHeldKeys(el));
  act(() => {
    fireEvent.keyDown(el, { code: 'KeyA' });
    fireEvent.focusOut(el, { relatedTarget: inner });
  });
  expect([...result.current]).toEqual(['KeyA']);
  act(() => { frame.contentWindow!.dispatchEvent(new Event('blur')); });
  expect([...result.current]).toEqual([]);
  frame.remove();
});

it('lets go when focus leaves its target though the field left stops focusout from propagating', () => {
  const editor = document.body.appendChild(document.createElement('div'));
  const field = editor.appendChild(document.createElement('input'));
  const outside = document.body.appendChild(document.createElement('button'));
  field.addEventListener('focusout', (e) => e.stopPropagation());
  const { result } = renderHook(() => useHeldKeys(editor));
  act(() => {
    fireEvent.keyDown(field, { code: 'ShiftLeft' });
    fireEvent.focusOut(field, { relatedTarget: outside });
  });
  expect([...result.current]).toEqual([]);
  editor.remove();
  outside.remove();
});

it('keeps keys held as focus moves between controls slotted into the target', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'open' });
  const target = root.appendChild(document.createElement('div'));
  target.appendChild(document.createElement('slot'));
  const first = host.appendChild(document.createElement('button'));
  const second = host.appendChild(document.createElement('button'));
  const { result } = renderHook(() => useHeldKeys(target));
  act(() => {
    first.focus();
    fireEvent.keyDown(first, { code: 'ShiftLeft' });
    second.focus();
  });
  expect([...result.current]).toEqual(['ShiftLeft']);
  act(() => second.blur());
  expect([...result.current]).toEqual([]);
  host.remove();
});

it('hears a release on the body after a focused control is removed without focusout', () => {
  const editor = document.body.appendChild(document.createElement('div'));
  const field = editor.appendChild(document.createElement('input'));
  const { result } = renderHook(() => useHeldKeys(editor));
  field.focus();
  act(() => fireEvent.keyDown(field, { code: 'Escape' }));
  expect([...result.current]).toEqual(['Escape']);
  field.remove();
  act(() => fireEvent.keyUp(document.body, { code: 'Escape' }));
  expect([...result.current]).toEqual([]);
  editor.remove();
});
