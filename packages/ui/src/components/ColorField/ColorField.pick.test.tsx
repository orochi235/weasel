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
