import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ColorField, type ColorFieldProps } from './ColorField';

const close = (input: HTMLElement) => fireEvent(input, new Event('change', { bubbles: true }));

describe('ColorField pick scope', () => {
  it('keeps a pick that began on a mixed field RGB-only after a preview makes the field determinate', () => {
    const onChange = vi.fn();
    const at = (props: Partial<ColorFieldProps>) => <ColorField alpha onInput={() => {}} onChange={onChange} aria-label="Fill" {...props} />;
    const { rerender } = render(at({ mixed: true }));
    const input = screen.getByLabelText('Fill');
    fireEvent.input(input, { target: { value: '#0000ff' } });
    rerender(at({ value: '#0000ff80' }));
    close(input);
    expect(onChange).toHaveBeenCalledWith('#0000ff');
  });

  it('commits black to a mixed field whose preview of black made it determinate', () => {
    const onChange = vi.fn();
    const onCancel = vi.fn();
    const at = (props: Partial<ColorFieldProps>) => (
      <ColorField onInput={() => {}} onChange={onChange} onCancel={onCancel} aria-label="Fill" {...props} />
    );
    const { rerender } = render(at({ mixed: true }));
    const input = screen.getByLabelText('Fill');
    fireEvent.input(input, { target: { value: '#ff0000' } });
    rerender(at({ value: '#ff0000' }));
    fireEvent.input(input, { target: { value: '#000000' } });
    rerender(at({ value: '#000000' }));
    close(input);
    expect(onChange).toHaveBeenCalledWith('#000000');
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe('ColorField pick interrupted', () => {
  it('cancels a pick when the field unmounts mid-pick, giving onInput its starting color back first', () => {
    const calls: string[] = [];
    const { unmount } = render(
      <ColorField value="#112233" onInput={(hex) => calls.push(hex)} onChange={() => { calls.push('change'); }} onCancel={() => calls.push('cancel')} aria-label="Fill" />,
    );
    fireEvent.input(screen.getByLabelText('Fill'), { target: { value: '#445566' } });
    unmount();
    expect(calls).toEqual(['#445566', '#112233', 'cancel']);
  });

  it('cancels a mixed pick on unmount without a color to go back to', () => {
    const calls: string[] = [];
    const { unmount } = render(
      <ColorField mixed onInput={(hex) => calls.push(hex)} onChange={() => { calls.push('change'); }} onCancel={() => calls.push('cancel')} aria-label="Fill" />,
    );
    fireEvent.input(screen.getByLabelText('Fill'), { target: { value: '#445566' } });
    unmount();
    expect(calls).toEqual(['#445566', 'cancel']);
  });

  it('drops a pending pick when the field turns read-only mid-pick', () => {
    const calls: string[] = [];
    const at = (readOnly: boolean) => (
      <ColorField value="#ff0000" readOnly={readOnly} onInput={(hex) => calls.push(hex)} onChange={() => { calls.push('change'); }} onCancel={() => calls.push('cancel')} aria-label="Fill" />
    );
    const { rerender } = render(at(false));
    const input = screen.getByLabelText('Fill');
    fireEvent.input(input, { target: { value: '#00ff00' } });
    rerender(at(true));
    close(input);
    fireEvent.blur(input);
    expect(calls).toEqual(['#00ff00', '#ff0000', 'cancel']);
  });
});
