import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { describeEditProtocol } from '../../testing/describeEditProtocol.fixtures';
import { ColorChip } from './ColorChip';
import { ColorField, type ColorFieldProps } from './ColorField';

const close = (input: HTMLElement) => fireEvent(input, new Event('change', { bubbles: true }));

const chip = () => screen.getByLabelText<HTMLInputElement>('Fill');

describeEditProtocol<string>('ColorChip', {
  value: '#112233',
  render: (value, { onInput, onChange, onCancel }, hold) => (
    <ColorChip
      aria-label="Fill" value={value} refuses={hold.disabled || hold.readOnly}
      onInput={onInput} onChange={(rgb) => { onChange!(rgb); }} onCancel={onCancel}
    />
  ),
  drawn: () => chip().value,
  entry: {
    enter: (rgb) => fireEvent.input(chip(), { target: { value: rgb } }),
    from: '#112233', to: '#445566', past: '#778899',
    leave: () => close(chip()), unmount: 'cancels',
  },
});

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

describe('ColorField pick after a hold', () => {
  it.each([['onInput', true], ['onChange only', false]] as const)(
    'begins a new pick, %s, when the field is made editable again before the held one closed', (_, live) => {
      const calls: string[] = [];
      const at = (readOnly: boolean) => (
        <ColorField
          value="#ff0000" readOnly={readOnly} aria-label="Fill"
          onInput={live ? (hex) => calls.push(hex) : undefined}
          onChange={(hex) => { calls.push(`change ${hex}`); }} onCancel={() => calls.push('cancel')}
        />
      );
      const { rerender } = render(at(false));
      fireEvent.input(chip(), { target: { value: '#00ff00' } });
      rerender(at(true));
      rerender(at(false));
      fireEvent.input(chip(), { target: { value: '#0000ff' } });
      close(chip());
      expect(calls).toEqual(live
        ? ['#00ff00', '#ff0000', 'cancel', '#0000ff', 'change #0000ff']
        : ['cancel', 'change #0000ff']);
    },
  );
});

describe("ColorField pick under an owner's write", () => {
  it.each([['previewing', true], ['commit-only', false]] as const)(
    'a %s caller that writes another color mid-pick keeps it through a close with no further tick', (_, live) => {
      const onChange = vi.fn();
      const at = (value: string) => (
        <ColorField value={value} aria-label="Fill" onInput={live ? () => {} : undefined} onChange={onChange} />
      );
      const { rerender } = render(at('#ff0000'));
      fireEvent.input(chip(), { target: { value: '#00ff00' } });
      if (live) rerender(at('#00ff00'));
      expect(chip().value).toBe('#00ff00');
      rerender(at('#0000ff'));
      expect(chip().value).toBe('#0000ff');
      close(chip());
      expect(onChange.mock.calls).toEqual([['#0000ff']]);
    },
  );

  it('does not revive a draft the owner wrote over when the value it was made over returns', () => {
    const at = (value: string) => <ColorField value={value} aria-label="Fill" onChange={() => {}} />;
    const { rerender } = render(at('#ff0000'));
    fireEvent.input(chip(), { target: { value: '#00ff00' } });
    rerender(at('#0000ff'));
    rerender(at('#ff0000'));
    expect(chip().value).toBe('#ff0000');
  });

  it("draws an owner's opacity write during an opacity drag over the drag's draft", () => {
    const at = (value: string) => <ColorField value={value} alpha aria-label="Fill" onChange={() => {}} />;
    const { rerender } = render(at('#11223380'));
    const slider = screen.getByLabelText<HTMLInputElement>('Fill opacity');
    fireEvent.pointerDown(slider);
    fireEvent.input(slider, { target: { value: '100' } });
    expect(slider.value).toBe('100');
    rerender(at('#11223340'));
    expect(slider.value).toBe('25');
    expect(slider.nextElementSibling!.textContent).toBe('25%');
  });
});

describe('ColorField clear action given mid-pick', () => {
  it('keeps the input, its focus, and the pick under way when onClear comes or goes', () => {
    const onChange = vi.fn();
    const at = (clears: boolean) => (
      <ColorField value="#ff0000" aria-label="Fill" onInput={() => {}} onChange={onChange} onClear={clears ? () => {} : undefined} />
    );
    const { rerender } = render(at(false));
    const input = chip();
    input.focus();
    fireEvent.input(input, { target: { value: '#00ff00' } });
    rerender(at(true));
    expect(chip()).toBe(input);
    expect(document.activeElement).toBe(input);
    rerender(at(false));
    expect(chip()).toBe(input);
    fireEvent.input(input, { target: { value: '#0000ff' } });
    close(input);
    expect(onChange.mock.calls).toEqual([['#0000ff']]);
  });
});
