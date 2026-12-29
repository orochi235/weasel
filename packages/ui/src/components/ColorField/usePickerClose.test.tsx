import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { finishColorPicksWithin, usePickerClose } from './usePickerClose';

function Swatch({ id, onClose }: { id: string; onClose: () => void }) {
  const ref = usePickerClose(onClose);
  return <input key={id} ref={ref} type="color" data-testid={id} />;
}

describe('usePickerClose', () => {
  it('removes both registrations when React detaches a ref without calling a returned cleanup', () => {
    const onClose = vi.fn();
    const { result } = renderHook(() => usePickerClose(onClose));
    const root = document.createElement('div');
    const input = document.createElement('input');
    input.type = 'color';
    root.append(input);
    result.current(input);
    fireEvent.change(input);
    finishColorPicksWithin(root);
    expect(onClose).toHaveBeenCalledTimes(2);

    result.current(null);
    fireEvent.change(input);
    finishColorPicksWithin(root);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('follows its ref to a replacement input', () => {
    const onClose = vi.fn();
    const { rerender } = render(<Swatch id="a" onClose={onClose} />);
    const first = screen.getByTestId('a');
    rerender(<Swatch id="b" onClose={onClose} />);
    fireEvent.change(first);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.change(screen.getByTestId('b'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
