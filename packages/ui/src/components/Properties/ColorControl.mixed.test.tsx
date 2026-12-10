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
