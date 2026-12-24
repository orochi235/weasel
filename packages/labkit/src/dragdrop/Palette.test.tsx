import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Palette } from './Palette';

const ITEM = { id: 'a', label: 'Item A' };

describe('Palette', () => {
  const onDragStart = vi.fn();
  beforeEach(() => {
    onDragStart.mockClear();
    render(
      <>
        <input aria-label="name" />
        <Palette items={[ITEM]} onDragStart={onDragStart} />
      </>,
    );
    screen.getByRole('textbox').focus();
  });

  it.each([
    ['middle', 1],
    ['secondary', 2],
  ])('leaves focus alone and starts no drag on a %s-button press', (_, button) => {
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Item A' }), { button });
    expect(screen.getByRole('textbox')).toHaveFocus();
    expect(onDragStart).not.toHaveBeenCalled();
  });

  it('focuses the item and starts its drag on a primary press', () => {
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Item A' }), { button: 0 });
    expect(screen.getByRole('button', { name: 'Item A' })).toHaveFocus();
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(onDragStart.mock.calls[0]?.[0]).toBe(ITEM);
  });
});
