import { describe, it, expect, vi } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { ColorField } from './ColorField';

describe('ColorField', () => {
  it('renders the rgb value in the color input', () => {
    render(<ColorField value="#ff000080" alpha onChange={() => {}} aria-label="Fill" />);
    expect(screen.getByLabelText('Fill')).toHaveValue('#ff0000');
  });

  it('shows a color written as rgba() or by name as its hex, and one it cannot read as black', () => {
    const shown = (value: string) => {
      const { unmount } = render(<ColorField value={value} alpha onChange={() => {}} />);
      const out = [(screen.getByLabelText('Color') as HTMLInputElement).value, (screen.getByRole('slider') as HTMLInputElement).value];
      unmount();
      return out;
    };
    expect(shown('rgba(20, 40, 60, 0.5)')).toEqual(['#14283c', '50']);
    expect(shown('rebeccapurple')).toEqual(['#663399', '100']);
    expect(shown('rgb(from red r g b / 50%)')).toEqual(['#000000', '100']);
  });

  it('emits live onInput and a single commit onChange on blur', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<ColorField value="#112233ff" alpha onInput={onInput} onChange={onChange} aria-label="Fill" />);
    const input = screen.getByLabelText('Fill');
    fireEvent.input(input, { target: { value: '#445566' } });
    expect(onInput).toHaveBeenCalledWith('#445566ff');
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('#445566ff');
  });

  it('commits when the picker closes, and not again on the blur that follows', () => {
    const onChange = vi.fn();
    render(<ColorField value="#112233ff" alpha onChange={onChange} aria-label="Fill" />);
    const input = screen.getByLabelText('Fill');
    fireEvent.input(input, { target: { value: '#445566' } });
    fireEvent(input, new Event('change', { bubbles: true }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('#445566ff');
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('keeps the exact alpha byte through a color edit, where the slider reads only whole percents', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<ColorField value="#11223302" alpha onInput={onInput} onChange={onChange} aria-label="Fill" />);
    const input = screen.getByLabelText('Fill');
    fireEvent.input(input, { target: { value: '#445566' } });
    expect(onInput).toHaveBeenCalledWith('#44556602');
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith('#44556602');
  });

  it('commits nothing for a pick that ends on the color it began from, whatever a previewing caller shows meanwhile', () => {
    const onChange = vi.fn();
    const { rerender } = render(<ColorField value="#112233ff" alpha onChange={onChange} aria-label="Fill" />);
    const input = screen.getByLabelText('Fill');
    fireEvent.input(input, { target: { value: '#445566' } });
    rerender(<ColorField value="#445566ff" alpha onChange={onChange} aria-label="Fill" />);
    fireEvent.input(input, { target: { value: '#112233' } });
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('commits a pick whose last input and the picker closing arrive in one task', () => {
    const onChange = vi.fn();
    render(<ColorField value="#112233ff" alpha onChange={onChange} aria-label="Fill" />);
    const input = screen.getByLabelText('Fill') as HTMLInputElement;
    act(() => {
      input.value = '#445566';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('#445566ff');
  });

  it('cancels a pick that closes on the color it began from, and composes opacity against value after it', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onCancel = vi.fn();
    const at = (value: string) => (
      <ColorField value={value} alpha onInput={onInput} onChange={onChange} onCancel={onCancel} aria-label="Fill" />
    );
    const { rerender } = render(at('#112233ff'));
    const input = screen.getByLabelText('Fill');
    fireEvent.input(input, { target: { value: '#445566' } });
    fireEvent.input(input, { target: { value: '#112233' } });
    fireEvent(input, new Event('change', { bubbles: true }));
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
    rerender(at('#aabbccff'));
    fireEvent.input(screen.getByRole('slider'), { target: { value: '50' } });
    expect(onInput).toHaveBeenLastCalledWith('#aabbcc80');
  });

  it('does not commit on blur with no preceding input (no-op-blur guard)', () => {
    const onChange = vi.fn();
    render(<ColorField value="#112233ff" alpha onChange={onChange} aria-label="Fill" />);
    const input = screen.getByLabelText('Fill');
    fireEvent.blur(input);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('commits alpha on pointer-up of the opacity slider', () => {
    const onChange = vi.fn();
    render(<ColorField value="#11223380" alpha onChange={onChange} aria-label="Fill" />);
    const slider = screen.getByLabelText('Fill opacity');
    fireEvent.input(slider, { target: { value: '100' } });
    fireEvent.pointerUp(slider);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('#112233ff');
  });

  it('commits an opacity change whose input and change arrive with no render between', () => {
    const onChange = vi.fn();
    render(<ColorField value="#11223380" alpha onChange={onChange} aria-label="Fill" />);
    fireEvent.change(screen.getByLabelText('Fill opacity'), { target: { value: '100' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('#112233ff');
  });

  it('commits nothing for an opacity press released where it began', () => {
    const onChange = vi.fn();
    render(<ColorField value="#11223380" alpha onChange={onChange} aria-label="Fill" />);
    const slider = screen.getByLabelText('Fill opacity');
    fireEvent.pointerDown(slider);
    fireEvent.pointerUp(slider);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reports a canceled opacity drag: the starting color to onInput, then onCancel, and no commit', () => {
    const calls: string[] = [];
    render(<ColorField value="#11223380" alpha onInput={(hex) => calls.push(hex)} onChange={() => { calls.push('change'); }} onCancel={() => calls.push('cancel')} aria-label="Fill" />);
    const slider = screen.getByLabelText('Fill opacity');
    fireEvent.pointerDown(slider);
    fireEvent.input(slider, { target: { value: '100' } });
    fireEvent.keyDown(slider, { key: 'Escape' });
    expect(calls).toEqual(['#112233ff', '#11223380', 'cancel']);
  });

  it('gives onInput back the exact starting color on a canceled opacity drag, not one rounded to a percent', () => {
    const calls: string[] = [];
    render(<ColorField value="#ff000001" alpha onInput={(hex) => calls.push(hex)} onChange={() => { calls.push('change'); }} onCancel={() => calls.push('cancel')} aria-label="Fill" />);
    const slider = screen.getByLabelText('Fill opacity');
    fireEvent.pointerDown(slider);
    fireEvent.input(slider, { target: { value: '100' } });
    fireEvent.keyDown(slider, { key: 'Escape' });
    expect(calls).toEqual(['#ff0000ff', '#ff000001', 'cancel']);
  });

  it('does not double-commit when blur follows pointer-up', () => {
    const onChange = vi.fn();
    render(<ColorField value="#11223380" alpha onChange={onChange} aria-label="Fill" />);
    const slider = screen.getByLabelText('Fill opacity');
    fireEvent.input(slider, { target: { value: '100' } });
    fireEvent.pointerUp(slider);
    fireEvent.blur(slider);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('mixed renders the indeterminate chip and no value', () => {
    const { container } = render(<ColorField mixed alpha onChange={() => {}} aria-label="Fill" />);
    expect(container.querySelector('[data-mixed]')).not.toBeNull();
  });

  it('commits a mixed pick that ends on black, the placeholder it draws', () => {
    const onChange = vi.fn();
    const { container } = render(<ColorField mixed alpha onInput={() => {}} onChange={onChange} aria-label="Fill" />);
    const input = screen.getByLabelText('Fill');
    fireEvent.input(input, { target: { value: '#ff0000' } });
    fireEvent.input(input, { target: { value: '#000000' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('#000000');
    expect(container.querySelector('[data-mixed]')).not.toBeNull();
  });

  it.each(['mixed', 'unset'] as const)('leaves the opacity out of a color pick on a %s field', (state) => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<ColorField {...{ [state]: true }} alpha onInput={onInput} onChange={onChange} aria-label="Fill" />);
    const input = screen.getByLabelText('Fill');
    fireEvent.input(input, { target: { value: '#336699' } });
    fireEvent.blur(input);
    expect(onInput).toHaveBeenLastCalledWith('#336699');
    expect(onChange).toHaveBeenCalledWith('#336699');
  });

  it('mixed disables the opacity slider until the first color edit', () => {
    render(<ColorField mixed alpha onChange={() => {}} aria-label="Fill" />);
    expect(screen.getByLabelText('Fill opacity')).toBeDisabled();
  });

  it('keeps a held alpha through a color pick without the opacity slider, and adds none to an opaque one', () => {
    const picked = (value: string) => {
      const onChange = vi.fn();
      const { unmount } = render(<ColorField value={value} onChange={onChange} aria-label="Fill" />);
      const input = screen.getByLabelText('Fill');
      fireEvent.input(input, { target: { value: '#00ff00' } });
      fireEvent.blur(input);
      unmount();
      return onChange.mock.calls[0]?.[0];
    };
    expect(picked('#ff000080')).toBe('#00ff0080');
    expect(picked('#ff0000')).toBe('#00ff00');
  });

  it('marks a read-only swatch as unavailable, since a color input takes no aria-readonly', () => {
    render(<ColorField value="#112233" readOnly onChange={() => {}} aria-label="Fill" />);
    expect(screen.getByLabelText('Fill')).toHaveAttribute('aria-disabled', 'true');
  });

  it('hides the opacity slider without alpha', () => {
    render(<ColorField value="#112233" onChange={() => {}} aria-label="Fill" />);
    expect(screen.queryByLabelText('Fill opacity')).toBeNull();
  });
});
