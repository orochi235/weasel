import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ColorField, type ColorFieldProps } from './ColorField';

const close = (input: HTMLElement) => fireEvent(input, new Event('change', { bubbles: true }));
const chip = () => screen.getByLabelText<HTMLInputElement>('Fill');

// Every way a field holds no color it can show: black in the chip stands in for something else.
const PLACEHOLDERS: Array<[string, Partial<ColorFieldProps>]> = [
  ['an omitted value', {}],
  ['a value it cannot read', { value: 'var(--accent)' }],
  ['a mixed field', { mixed: true }],
  ['an unset field', { unset: true }],
];

describe.each(PLACEHOLDERS)('a ColorField holding %s', (_, held) => {
  const at = (props: Partial<ColorFieldProps> = {}) => (
    <ColorField alpha onChange={() => {}} aria-label="Fill" {...held} {...props} />
  );

  it('locks its opacity until a color is picked', () => {
    render(at());
    expect(screen.getByLabelText('Fill opacity')).toBeDisabled();
    fireEvent.input(chip(), { target: { value: '#ff0000' } });
    expect(screen.getByLabelText('Fill opacity')).not.toBeDisabled();
  });

  it('commits a pick that ends on black', () => {
    const onChange = vi.fn();
    const onCancel = vi.fn();
    render(at({ onChange, onCancel }));
    fireEvent.input(chip(), { target: { value: '#ff0000' } });
    fireEvent.input(chip(), { target: { value: '#000000' } });
    close(chip());
    // A value it cannot read is one held color, so the pick carries an opacity; elsewhere the opacity is the targets'.
    expect(onChange).toHaveBeenCalledWith(held.value === undefined ? '#000000' : '#000000ff');
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('drops its pick when the owner writes a real black mid-pick', () => {
    const onChange = vi.fn();
    const { rerender } = render(at({ onChange }));
    fireEvent.input(chip(), { target: { value: '#ff0000' } });
    rerender(<ColorField alpha onChange={onChange} aria-label="Fill" value="#000000" />);
    close(chip());
    expect(onChange).not.toHaveBeenCalledWith('#ff0000');
  });

  it('cancels a pick on unmount, giving back only a start it was given', () => {
    const calls: string[] = [];
    const { unmount } = render(at({ onInput: (hex) => calls.push(hex), onCancel: () => calls.push('cancel') }));
    fireEvent.input(chip(), { target: { value: '#445566' } });
    unmount();
    expect(calls).toEqual(held.value === undefined ? ['#445566', 'cancel'] : ['#445566ff', held.value, 'cancel']);
  });
});

describe('a ColorField whose value is omitted', () => {
  it('draws as unset, its clear button inert', () => {
    const { container } = render(<ColorField alpha onChange={() => {}} onClear={() => {}} aria-label="Fill" />);
    expect(container.firstElementChild).toHaveAttribute('data-unset');
    expect(screen.getByRole('button', { name: 'Clear Fill' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('draws a value it cannot read as held, not unset, its clear button live', () => {
    const { container } = render(<ColorField value="rgb(from red r g b)" alpha onChange={() => {}} onClear={() => {}} aria-label="Fill" />);
    expect(container.firstElementChild).not.toHaveAttribute('data-unset');
    expect(screen.getByRole('button', { name: 'Clear Fill' })).not.toHaveAttribute('aria-disabled');
  });
});

it('ends a pick when the owner replaces the unreadable color it began over', () => {
  const onInput = vi.fn();
  const onChange = vi.fn();
  const onCancel = vi.fn();
  const at = (value: string) => (
    <ColorField alpha value={value} onInput={onInput} onChange={onChange} onCancel={onCancel} aria-label="Fill" />
  );
  const { rerender } = render(at('var(--first)'));
  fireEvent.input(chip(), { target: { value: '#ff0000' } });
  expect(chip()).toHaveValue('#ff0000');
  rerender(at('var(--second)'));
  expect(chip()).toHaveValue('#000000');
  expect(screen.getByLabelText('Fill opacity')).toBeDisabled();
  close(chip());
  expect(onInput).toHaveBeenCalledTimes(1);
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

it('ends an opacity drag when the owner switches to mixed colors', () => {
  const onInput = vi.fn();
  const onChange = vi.fn();
  const onCancel = vi.fn();
  const at = (mixed: boolean) => (
    <ColorField alpha mixed={mixed} value={mixed ? undefined : '#ff000080'}
      onInput={onInput} onChange={onChange} onCancel={onCancel} aria-label="Fill" />
  );
  const { rerender } = render(at(false));
  const slider = screen.getByLabelText('Fill opacity');
  fireEvent.pointerDown(slider);
  fireEvent.input(slider, { target: { value: '100' } });
  expect(onInput).toHaveBeenCalledWith('#ff0000ff');
  rerender(at(true));
  fireEvent.pointerUp(slider);
  expect(onInput).toHaveBeenCalledTimes(1);
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});
