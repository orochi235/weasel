import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PropertyField } from './PropertyField';

describe('PropertyField color on a mixed selection', () => {
  it.each([
    [true, '#00ff00'],
    [0.5, '#00ff00'],
    [0.5, '#000000'],
  ])('reports a color pick without an opacity when alpha is %s, picking %s', (alpha, picked) => {
    const onChange = vi.fn();
    const onAlphaChange = vi.fn();
    render(
      <PropertyField kind="color" label="Tint" value={undefined} mixed alpha={alpha} onChange={onChange} onAlphaChange={onAlphaChange} />,
    );
    const swatch = screen.getByLabelText('Tint', { selector: 'input[type="color"]' });
    fireEvent.input(swatch, { target: { value: picked } });
    fireEvent.blur(swatch);
    expect(onChange.mock.calls).toEqual([[picked]]);
    expect(onAlphaChange).not.toHaveBeenCalled();
  });
});

describe('PropertyField color holding a color it cannot read', () => {
  it('passes it through uncomposed, locks the opacity, and takes a pick of black as a change', () => {
    const onChange = vi.fn();
    const onAlphaChange = vi.fn();
    render(
      <PropertyField kind="color" label="Tint" value="var(--accent)" alpha={0.5} onChange={onChange} onAlphaChange={onAlphaChange} />,
    );
    expect(screen.getByRole('slider')).toBeDisabled();
    const swatch = screen.getByLabelText('Tint', { selector: 'input[type="color"]' });
    fireEvent.input(swatch, { target: { value: '#000000' } });
    fireEvent.blur(swatch);
    expect(onChange.mock.calls).toEqual([['#000000']]);
    expect(onAlphaChange).not.toHaveBeenCalled();
  });

  it('leaves its own opacity alone on a pick, until the slider moves', () => {
    const onChange = vi.fn();
    const onAlphaChange = vi.fn();
    render(
      <PropertyField kind="color" label="Tint" value="var(--accent)" alpha={0.5} onChange={onChange} onAlphaChange={onAlphaChange} />,
    );
    const swatch = screen.getByLabelText('Tint', { selector: 'input[type="color"]' });
    fireEvent.input(swatch, { target: { value: '#00ff00' } });
    fireEvent.blur(swatch);
    expect(onChange.mock.calls).toEqual([['#00ff00']]);
    expect(onAlphaChange).not.toHaveBeenCalled();
  });

  it('gives the color back as written when a pick on it is canceled', () => {
    const onInput = vi.fn();
    const { unmount } = render(<PropertyField kind="color" label="Tint" value="var(--accent)" alpha={0.5} onInput={onInput} onChange={() => {}} />);
    fireEvent.input(screen.getByLabelText('Tint', { selector: 'input[type="color"]' }), { target: { value: '#445566' } });
    unmount();
    expect(onInput.mock.calls).toEqual([['#445566'], ['var(--accent)']]);
  });
});
