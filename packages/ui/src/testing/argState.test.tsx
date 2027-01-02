import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useArgState } from './argState';

it('stores callback args on mount, on a local edit, and when the arg changes', () => {
  const original = vi.fn();
  const local = vi.fn();
  const replacement = vi.fn();
  const { result, rerender } = renderHook(({ arg }) => useArgState(arg), { initialProps: { arg: original } });
  expect(result.current[0]).toBe(original);
  act(() => result.current[1](local));
  expect(result.current[0]).toBe(local);
  rerender({ arg: replacement });
  expect(result.current[0]).toBe(replacement);
  expect(original).not.toHaveBeenCalled();
  expect(local).not.toHaveBeenCalled();
  expect(replacement).not.toHaveBeenCalled();
});
