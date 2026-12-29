import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useSurfaceInput } from './useSurfaceInput';

it('ends hover when an attached input is replaced or removed', () => {
  const first = document.createElement('div');
  const second = document.createElement('div');
  const onLeave = vi.fn();
  const onHover = vi.fn();
  const initialProps: { element: HTMLElement | null } = { element: first };
  const { rerender } = renderHook(({ element }) => {
    useSurfaceInput({ current: element }, { focusOnPress: false, onHover, onLeave });
  }, { initialProps });
  first.dispatchEvent(new MouseEvent('pointermove'));
  rerender({ element: second });
  expect(onLeave).toHaveBeenCalledTimes(1);
  first.dispatchEvent(new MouseEvent('pointerleave'));
  expect(onLeave).toHaveBeenCalledTimes(1);
  second.dispatchEvent(new MouseEvent('pointermove'));
  rerender({ element: null });
  expect(onHover).toHaveBeenCalledTimes(2);
  expect(onLeave).toHaveBeenCalledTimes(2);
});
