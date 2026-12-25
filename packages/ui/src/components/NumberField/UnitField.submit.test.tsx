import { useState, type FormEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NumberField } from './NumberField';
import { UnitField, type UnitFieldProps } from './UnitField';

/** A form holding one named UnitField's value in state, reporting what each submit sends. */
function Form({ round, submitOnBlur, onSent, ...props }: Partial<UnitFieldProps> & {
  round?: boolean;
  submitOnBlur?: boolean;
  onSent: (sent: FormDataEntryValue | null) => void;
}) {
  const [value, setValue] = useState(20);
  return (
    <form
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        onSent(new FormData(e.currentTarget).get('w'));
      }}
    >
      <UnitField
        aria-label="Width"
        name="w"
        settleWhenIdle={false}
        value={value}
        onChange={(n) => setValue(round ? Math.round(n) : n)}
        onBlur={(e) => { if (submitOnBlur) e.currentTarget.form!.requestSubmit(); }}
        {...props}
      />
    </form>
  );
}

const input = () => screen.getByRole('spinbutton', { name: 'Width' }) as HTMLInputElement;
const formOf = () => input().form!;

describe('UnitField, submitted mid-edit', () => {
  it('sends what it shows when a shortcut submits while it has focus', () => {
    const onSent = vi.fn();
    render(<Form onSent={onSent} />);
    input().focus();
    fireEvent.change(input(), { target: { value: '30' } });
    formOf().requestSubmit();
    expect(onSent).toHaveBeenCalledWith('30');
  });

  it('sends what blur committed when its own onBlur submits', () => {
    const onSent = vi.fn();
    render(<Form onSent={onSent} submitOnBlur />);
    input().focus();
    fireEvent.change(input(), { target: { value: '25' } });
    fireEvent.blur(input());
    expect(onSent).toHaveBeenCalledWith('25');
  });

  it('sends the value a caller rounded the commit to', () => {
    const onSent = vi.fn();
    render(<Form onSent={onSent} round />);
    input().focus();
    fireEvent.change(input(), { target: { value: '12.4' } });
    formOf().requestSubmit();
    expect(onSent).toHaveBeenCalledWith('12');
    expect(input()).toHaveValue('12');
  });

  it('sends an offset applied to its value', () => {
    const onSent = vi.fn();
    render(<Form onSent={onSent} />);
    input().focus();
    fireEvent.change(input(), { target: { value: '+=5' } });
    expect(new FormData(formOf()).get('w')).toBe('25');
    formOf().requestSubmit();
    expect(onSent).toHaveBeenCalledWith('25');
  });

  it('sends the value it began with after Escape', () => {
    const onSent = vi.fn();
    render(<Form onSent={onSent} />);
    input().focus();
    fireEvent.change(input(), { target: { value: '30' } });
    fireEvent.keyDown(input(), { key: 'Escape' });
    formOf().requestSubmit();
    expect(onSent).toHaveBeenCalledWith('20');
  });
});

describe('NumberField, submitted mid-edit', () => {
  it('sends what it shows when a shortcut submits while it has focus', () => {
    const onSent = vi.fn();
    const { container } = render(
      <form
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          onSent(new FormData(e.currentTarget).get('w'));
        }}
      >
        <NumberField aria-label="Width" name="w" defaultValue={20} />
      </form>,
    );
    const field = container.querySelector('input[aria-label="Width"]') as HTMLInputElement;
    field.focus();
    fireEvent.change(field, { target: { value: '30' } });
    field.form!.requestSubmit();
    expect(onSent).toHaveBeenCalledWith('30');
  });
});
