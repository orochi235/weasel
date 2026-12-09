import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { usePickerClose } from './usePickerClose';

function Swatch({ id, onClose }: { id: string; onClose: () => void }) {
  const ref = usePickerClose(onClose);
  return <input key={id} ref={ref} type="color" data-testid={id} />;
}

describe('usePickerClose', () => {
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
