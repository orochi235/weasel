import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { Input } from './Input';
import { isApplePlatform } from '@weasel-js/gestures';
import { TextArea } from '../TextArea/TextArea';
import { Field } from '../Field/Field';
import { Select } from '../Select/Select';
import { renderWithIcons } from '../../testing/withIcons';

describe('Input', () => {
  it('renders label associated with the input', () => {
    render(<Input label="Width" placeholder="e.g. 120" />);
    const input = screen.getByLabelText('Width') as HTMLInputElement;
    expect(input).toBeInstanceOf(HTMLInputElement);
    expect(input.placeholder).toBe('e.g. 120');
  });

  it('reads Mixed over its placeholder when mixed', () => {
    render(<Input label="Name" placeholder="Untitled" mixed />);
    expect(screen.getByLabelText('Name')).toHaveAttribute('placeholder', 'Mixed');
  });

  it('forwards the native text-entry hints to the input', () => {
    render(
      <Input label="Hex" spellCheck={false} autoComplete="off" autoCorrect="off" autoCapitalize="none"
        enterKeyHint="done" inputMode="text" />,
    );
    const input = screen.getByLabelText('Hex');
    expect(input).toHaveAttribute('spellcheck', 'false');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(input).toHaveAttribute('autocorrect', 'off');
    expect(input).toHaveAttribute('autocapitalize', 'none');
    expect(input).toHaveAttribute('enterkeyhint', 'done');
    expect(input).toHaveAttribute('inputmode', 'text');
  });

  it('fires onChange with the new value as user types', () => {
    const onChange = vi.fn();
    render(<Input label="Name" onChange={onChange} />);
    const input = screen.getByLabelText('Name');
    fireEvent.change(input, { target: { value: 'Pico' } });
    expect(onChange).toHaveBeenCalledWith('Pico');
  });

  it('supports controlled value', () => {
    function Wrap() {
      const [v, setV] = useState('a');
      return <Input label="X" value={v} onChange={setV} />;
    }
    render(<Wrap />);
    const input = screen.getByLabelText('X') as HTMLInputElement;
    expect(input.value).toBe('a');
    fireEvent.change(input, { target: { value: 'ab' } });
    expect(input.value).toBe('ab');
  });

  it('renders description and error messages', () => {
    render(
      <Input
        label="Z"
        description="A hint."
        invalid
        errorMessage="Required"
      />,
    );
    expect(screen.getByText('A hint.')).toBeTruthy();
    expect(screen.getByText('Required')).toBeTruthy();
  });

  it('renders leading and trailing adornments', () => {
    render(
      <Input
        label="Size"
        leadingAdornment={<span data-testid="lead">$</span>}
        trailingAdornment={<span data-testid="trail">px</span>}
      />,
    );
    expect(screen.getByTestId('lead').textContent).toBe('$');
    expect(screen.getByTestId('trail').textContent).toBe('px');
  });

  it('keeps its field label on its text box when an adornment holds a labeled control', () => {
    renderWithIcons(
      <Field label="Width">
        <Input trailingAdornment={<Select label="Unit" options={[{ value: 'px', label: 'px' }]} />} />
      </Field>,
    );
    expect(screen.getByText('Width')).toHaveAttribute('for', screen.getByRole('textbox').id);
  });

  it('focuses its text box on a press in the frame around it', () => {
    render(<Input label="Name" trailingAdornment={<span>px</span>} />);
    const input = screen.getByLabelText('Name');
    fireEvent.pointerDown(input.parentElement!);
    expect(input).toHaveFocus();
  });

  it('leaves focus where it was on a press in the frame that opens the context menu', () => {
    render(<><Input label="First" /><Input label="Second" /></>);
    const first = screen.getByLabelText('First');
    first.focus();
    const frame = screen.getByLabelText('Second').parentElement!;
    fireEvent.pointerDown(frame, { button: 2 });
    fireEvent.pointerDown(frame, { button: 1 });
    expect(first).toHaveFocus();
  });

  it('draws no adornment slot for an adornment that renders nothing', () => {
    const show = false;
    const { container } = render(
      <Input label="Size" leadingAdornment={show ? <span>$</span> : null} trailingAdornment={show && <span>px</span>} />,
    );
    expect(container.querySelectorAll('[data-wzl-subordinate]')).toHaveLength(0);
  });

  it.each([['Input', Input], ['TextArea', TextArea]] as const)('%s lets undo and redo on to what holds it, and keeps its other keys', (_name, Text) => {
    const own = vi.fn();
    const outer = vi.fn();
    render(<div onKeyDown={(e) => outer(e.key)}><Text label="Name" onKeyDown={(e) => own(e.key)} /></div>);
    const mod = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };
    const box = screen.getByLabelText('Name');
    fireEvent.keyDown(box, { key: 'z', ...mod });
    fireEvent.keyDown(box, { key: 'z', shiftKey: true, ...mod });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(own.mock.calls.flat()).toEqual(['z', 'z', 'Enter']);
    expect(outer.mock.calls.flat()).toEqual(['z', 'z']);
  });
});
