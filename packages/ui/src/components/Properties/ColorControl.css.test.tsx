import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PropertyField } from './PropertyField';

const swatch = () => screen.getByLabelText('Tint', { selector: 'input[type="color"]' }) as HTMLInputElement;
const opacity = () => screen.getByRole('slider', { name: 'Tint opacity' }) as HTMLInputElement;

describe('PropertyField color reads any CSS color, with the opacity control shown', () => {
  it('an alpha kept in the value', () => {
    render(<PropertyField kind="color" label="Tint" value="rgba(255, 0, 0, 0.5)" alpha onChange={() => {}} />);
    expect(swatch().value).toBe('#ff0000');
    expect(opacity().value).toBe('50');
  });

  it('an alpha of its own', () => {
    render(<PropertyField kind="color" label="Tint" value="rgb(0, 128, 0)" alpha={0.25} onChange={() => {}} />);
    expect(swatch().value).toBe('#008000');
    expect(opacity().value).toBe('25');
  });

  it('gives an alpha-in-value caller its own text back on a canceled opacity drag', () => {
    const onInput = vi.fn();
    const onCancel = vi.fn();
    render(<PropertyField kind="color" label="Tint" value="rgba(255, 0, 0, 0.5)" alpha onInput={onInput} onChange={() => {}} onCancel={onCancel} />);
    fireEvent.pointerDown(opacity());
    fireEvent.input(opacity(), { target: { value: '25' } });
    fireEvent.keyDown(opacity(), { key: 'Escape' });
    expect(onInput.mock.calls.at(-1)).toEqual(['rgba(255, 0, 0, 0.5)']);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
