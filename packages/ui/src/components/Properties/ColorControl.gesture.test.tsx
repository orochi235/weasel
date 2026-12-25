import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PropertyField } from './PropertyField';

const opacity = () => screen.getByRole('slider', { name: 'Tint opacity' });

describe('PropertyField color with an alpha of its own, judged from where the gesture began', () => {
  it('puts the exact starting alpha back when an opacity drag is canceled', () => {
    const writes: number[] = [];
    const onCancel = vi.fn();
    function Live() {
      const [alpha, setAlpha] = useState(0.375);
      return (
        <PropertyField
          kind="color" label="Tint" value="#336699" alpha={alpha}
          onChange={() => {}} onCancel={onCancel}
          onAlphaInput={(a) => { writes.push(a); setAlpha(a); }} onAlphaChange={setAlpha}
        />
      );
    }
    render(<Live />);
    fireEvent.pointerDown(opacity());
    fireEvent.input(opacity(), { target: { value: '60' } });
    fireEvent.keyDown(opacity(), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(writes.at(-1)).toBe(0.375);
  });

  it('sends no RGB for an opacity-only drag without a live alpha callback', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onAlphaChange = vi.fn();
    render(
      <PropertyField kind="color" label="Tint" value="#ff0000" alpha={0.5} onInput={onInput} onChange={onChange} onAlphaChange={onAlphaChange} />,
    );
    fireEvent.pointerDown(opacity());
    fireEvent.input(opacity(), { target: { value: '60' } });
    fireEvent.pointerUp(opacity());
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(onAlphaChange.mock.calls).toEqual([[0.6]]);
  });
});
