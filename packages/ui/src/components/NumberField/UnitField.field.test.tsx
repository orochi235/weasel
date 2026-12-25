import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NumberField } from './NumberField';
import { UnitField, type UnitFieldProps } from './UnitField';
import { Disabled } from '../Disabled';
import { Field } from '../Field';

const none = (): void => {};

// UnitField takes NumberField's label, description and error slots and its form integration; these hold both
// to the same reading.
describe('UnitField, as NumberField', () => {
  it('is named by its label, which a click on focuses it through', () => {
    render(<UnitField label="Width" value={2} onChange={none} />);
    const input = screen.getByRole('spinbutton', { name: 'Width' });
    expect(screen.getByText('Width').tagName).toBe('LABEL');
    expect(screen.getByLabelText('Width')).toBe(input);
  });

  it.each([
    ['UnitField', <UnitField key="u" label="Width" description="In centimeters." value={2} onChange={none} />, 'spinbutton'],
    ['NumberField', <NumberField key="n" label="Width" description="In centimeters." value={2} />, 'textbox'],
  ] as const)('%s is described by its description', (_, el, role) => {
    render(el);
    expect(screen.getByRole(role)).toHaveAccessibleDescription('In centimeters.');
  });

  it.each([
    ['UnitField', <UnitField key="u" label="Width" errorMessage="Too wide." invalid value={2} onChange={none} />, 'spinbutton'],
    ['NumberField', <NumberField key="n" label="Width" errorMessage="Too wide." invalid value={2} />, 'textbox'],
  ] as const)('%s shows its error while invalid, which describes it', (_, el, role) => {
    render(el);
    const input = screen.getByRole(role);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Too wide.');
  });

  it.each([
    ['UnitField', <UnitField key="u" aria-label="Width" errorMessage="Too wide." value={2} onChange={none} />, 'spinbutton'],
    ['NumberField', <NumberField key="n" aria-label="Width" errorMessage="Too wide." value={2} />, 'textbox'],
  ] as const)('%s shows its own error inside an invalid Field', (_, el, role) => {
    render(<Field label="Size" error="Out of range.">{el}</Field>);
    expect(screen.getByText('Too wide.')).toBeTruthy();
    expect(screen.getByRole(role).getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole(role)).toHaveAccessibleDescription(expect.stringContaining('Too wide.'));
  });

  it('leaves an enclosing Field’s label pointing elsewhere when it draws its own, and still takes the Field’s description and error', () => {
    render(
      <Field label="Dimensions" description="Page size." error="Too big.">
        <UnitField label="Width" value={20} onChange={none} />
      </Field>,
    );
    const input = screen.getByRole('spinbutton', { name: 'Width' });
    expect((screen.getByText('Dimensions') as HTMLLabelElement).htmlFor).not.toBe(input.id);
    expect(input).toHaveAccessibleDescription('Page size. Too big.');
  });

  it('keeps an aria-label as its name beside a visible label, for the input and its steppers', () => {
    render(<UnitField label="Width" aria-label="Page width in centimeters" steppers value={20} onChange={none} />);
    const input = screen.getByRole('spinbutton', { name: 'Page width in centimeters' });
    expect(screen.getByRole('button', { name: 'Increase Page width in centimeters' })).toBeTruthy();
    expect(screen.getByLabelText('Width')).toBe(input);
  });

  it('shows no error while valid', () => {
    render(<UnitField label="Width" errorMessage="Too wide." value={2} onChange={none} />);
    expect(screen.queryByText('Too wide.')).toBeNull();
    expect(screen.getByRole('spinbutton')).not.toHaveAttribute('aria-invalid');
  });

  it('keeps a description of the caller’s own beside its own', () => {
    render(
      <>
        <span id="note">Mind the bleed.</span>
        <UnitField label="Width" description="In centimeters." aria-describedby="note" value={2} onChange={none} />
      </>,
    );
    expect(screen.getByRole('spinbutton')).toHaveAccessibleDescription('In centimeters. Mind the bleed.');
  });

  it('submits its value as a number under its name', () => {
    const { container } = render(
      <form>
        <UnitField label="Width" name="width" value={2.5} accepts={{ cm: 1, mm: 0.1 }} onChange={none} />
      </form>,
    );
    expect(new FormData(container.querySelector('form')!).get('width')).toBe('2.5');
  });

  it('submits nothing for a mixed value', () => {
    const { container } = render(
      <form>
        <UnitField name="width" aria-label="Width" value={2} mixed onChange={none} />
      </form>,
    );
    expect(new FormData(container.querySelector('form')!).get('width')).toBe('');
  });

  it.each([
    ['disabled', <UnitField key="d" name="width" aria-label="Width" value={2} disabled onChange={none} />],
    ['disabled for a reason', <UnitField key="r" name="width" aria-label="Width" value={2} disabled disabledReason="Locked." onChange={none} />],
    ['inside a disabled scope', <Disabled key="s"><UnitField name="width" aria-label="Width" value={2} onChange={none} /></Disabled>],
  ] as const)('submits nothing while %s', (_, el) => {
    const { container } = render(<form>{el}</form>);
    expect(new FormData(container.querySelector('form')!).has('width')).toBe(false);
  });

  it.each([
    ['disabled', <NumberField key="d" name="width" aria-label="Width" defaultValue={3} disabled />],
    ['disabled for a reason', <NumberField key="r" name="width" aria-label="Width" defaultValue={3} disabled disabledReason="Locked." />],
    ['inside a disabled scope with a reason', <Disabled key="s" reason="Locked."><NumberField name="width" aria-label="Width" defaultValue={3} /></Disabled>],
  ] as const)('NumberField submits nothing while %s', (_, el) => {
    const { container } = render(<form>{el}</form>);
    expect(new FormData(container.querySelector('form')!).has('width')).toBe(false);
  });

  it('NumberField still submits its value while read-only', () => {
    const { container } = render(<form><NumberField name="width" aria-label="Width" defaultValue={3} readOnly /></form>);
    expect(new FormData(container.querySelector('form')!).get('width')).toBe('3');
  });

  it('still submits its value while read-only', () => {
    const { container } = render(
      <form>
        <UnitField name="width" aria-label="Width" value={2} readOnly onChange={none} />
      </form>,
    );
    expect(new FormData(container.querySelector('form')!).get('width')).toBe('2');
  });

  it('calls onBlur after committing what was typed', () => {
    const order: string[] = [];
    const onChange = vi.fn(() => order.push('change'));
    const onBlur = vi.fn(() => order.push('blur'));
    render(<UnitField label="Width" value={2} onChange={onChange} onBlur={onBlur} />);
    const input = screen.getByRole('spinbutton');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '3' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledWith(3);
    expect(order).toEqual(['change', 'blur']);
  });

  // A touch decimal keypad has no minus sign, letters, or `=`, and every field reads `+=5`.
  it('asks a touch keyboard for text, which can type everything the field reads', () => {
    const mode = (props: Partial<UnitFieldProps>) => {
      const { unmount } = render(<UnitField label="Width" value={2} onChange={none} {...props} />);
      const got = screen.getByRole('spinbutton').getAttribute('inputmode');
      unmount();
      return got;
    };
    expect(mode({ minValue: 0 })).toBe('text');
    expect(mode({})).toBe('text');
    expect(mode({ minValue: -100 })).toBe('text');
    expect(mode({ minValue: 0, accepts: { mm: 0.1, cm: 1 } })).toBe('text');
    expect(mode({ minValue: 0, onOffset: none })).toBe('text');
  });

  // As React Aria's `isRequired` does for `NumberField`: the browser refuses to submit the form.
  it('keeps a form from submitting while required and empty', () => {
    const { container, rerender } = render(<form><UnitField label="Width" required name="w" value={Number.NaN} onChange={none} /></form>);
    const form = container.querySelector('form')!;
    expect(form.checkValidity()).toBe(false);
    rerender(<form><UnitField label="Width" required name="w" value={2} onChange={none} /></form>);
    expect(form.checkValidity()).toBe(true);
    rerender(<form><UnitField label="Width" required name="w" mixed value={Number.NaN} onChange={none} /></form>);
    expect(form.checkValidity()).toBe(true);
  });

  // A form reads typed text as blur would settle it: a number it reads submits, text it cannot read is missing.
  it.each([
    ['12', true, '12'],
    ['x', false, ''],
  ])('reads typed text %o, uncommitted, as the value a required field submits', (text, valid, sent) => {
    function Form() {
      const [value, setValue] = useState(Number.NaN);
      return <form><UnitField label="Width" required name="w" settleWhenIdle={false} value={value} onChange={setValue} /></form>;
    }
    const { container } = render(<Form />);
    const form = container.querySelector('form')!;
    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: text } });
    expect(form.checkValidity()).toBe(valid);
    expect(new FormData(form).get('w')).toBe(sent);
    // Reading the form ends no typing.
    expect(input).toHaveValue(text);
    fireEvent.change(input, { target: { value: '12' } });
    fireEvent.blur(input);
    expect(form.checkValidity()).toBe(true);
    expect(new FormData(form).get('w')).toBe('12');
  });

  it('marks itself required', () => {
    render(<UnitField label="Width" required value={2} onChange={none} />);
    expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-required', 'true');
  });
});

describe('UnitField, keys with a modifier', () => {
  it.each([
    ['Shift+Home', { key: 'Home', shiftKey: true }],
    ['Shift+End', { key: 'End', shiftKey: true }],
    ['Ctrl+ArrowUp', { key: 'ArrowUp', ctrlKey: true }],
    ['Meta+ArrowDown', { key: 'ArrowDown', metaKey: true }],
    ['Alt+PageUp', { key: 'PageUp', altKey: true }],
  ])('leaves %s to the text, as NumberField does', (_, init) => {
    const onChange = vi.fn();
    render(<UnitField label="Width" minValue={0} maxValue={100} value={25} onChange={onChange} />);
    const field = screen.getByRole('spinbutton');
    field.focus();
    expect(fireEvent.keyDown(field, init)).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });
});
