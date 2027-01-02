import { useState, type FormEvent } from 'react';
import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { NumberField } from './NumberField';
import { UnitField, type UnitFieldProps } from './UnitField';

/** A form holding one named UnitField's value in state, reporting what each submit sends. */
function Form({ round, submitOnBlur, noValidate, onSent, ...props }: Partial<UnitFieldProps> & {
  round?: boolean;
  submitOnBlur?: boolean;
  noValidate?: boolean;
  onSent: (sent: FormDataEntryValue | null) => void;
}) {
  const [value, setValue] = useState(20);
  return (
    <form
      noValidate={noValidate}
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

  it('settles before an existing document capture listener reads a rounded commit', () => {
    const observed = vi.fn((e: Event) => new FormData(e.target as HTMLFormElement).get('w'));
    document.addEventListener('submit', observed, true);
    try {
      render(<Form onSent={() => {}} round />);
      input().focus();
      fireEvent.change(input(), { target: { value: '12.4' } });
      act(() => formOf().requestSubmit());
      expect(observed).toHaveReturnedWith('12');
    } finally {
      document.removeEventListener('submit', observed, true);
    }
  });

  it('settles after its container moves out of a detached root', () => {
    const onSent = vi.fn();
    const container = document.createElement('div');
    document.createElement('section').appendChild(container);
    const { unmount } = render(<Form onSent={onSent} round />, { container });
    document.body.appendChild(container);
    try {
      input().focus();
      fireEvent.change(input(), { target: { value: '12.4' } });
      act(() => formOf().requestSubmit());
      expect(onSent).toHaveBeenCalledWith('12');
    } finally {
      unmount();
      container.remove();
    }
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

  it('does not submit a required field with only provisional composition text', () => {
    const onSent = vi.fn();
    render(<Form onSent={onSent} required value={NaN} />);
    input().focus();
    fireEvent.compositionStart(input());
    fireEvent.change(input(), { target: { value: '12' } });
    formOf().requestSubmit();
    expect(onSent).not.toHaveBeenCalled();
  });

  it.each(['x', ''])('submits the restored value after typing %j', (text) => {
    const onSent = vi.fn();
    render(<Form onSent={onSent} required />);
    input().focus();
    fireEvent.change(input(), { target: { value: text } });
    expect(input()).toHaveAttribute('aria-required', 'true');
    expect(new FormData(formOf()).get('w')).toBe('20');
    act(() => formOf().requestSubmit());
    expect(onSent).toHaveBeenCalledWith('20');
  });

  it('blocks a required submit when the host declines the only value', () => {
    const onSent = vi.fn();
    render(<Form onSent={onSent} required value={NaN} onChange={() => {}} />);
    input().focus();
    fireEvent.change(input(), { target: { value: '12' } });
    act(() => formOf().requestSubmit());
    expect(onSent).not.toHaveBeenCalled();
    expect(input().validity.valueMissing).toBe(true);
  });

  it('honors a form that bypasses validation when the host declines a draft', () => {
    const onSent = vi.fn();
    render(<Form onSent={onSent} required noValidate value={NaN} onChange={() => {}} />);
    input().focus();
    fireEvent.change(input(), { target: { value: '12' } });
    act(() => formOf().requestSubmit());
    expect(onSent).toHaveBeenCalledWith('');
  });

  it('serializes a typed offset from the value before the live preview', () => {
    function Host() {
      const [value, set] = useState(10);
      return <Form onSent={() => {}} value={value} onInput={set} onChange={set} />;
    }
    render(<Host />);
    input().focus();
    fireEvent.change(input(), { target: { value: '15' } });
    fireEvent.change(input(), { target: { value: '+=2' } });
    expect(new FormData(formOf()).get('w')).toBe('12');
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
  it('blocks a required submit when the host declines the only value', () => {
    const onSubmit = vi.fn((event: FormEvent<HTMLFormElement>) => event.preventDefault());
    render(<form onSubmit={onSubmit}>
      <NumberField aria-label="Width" name="w" required value={NaN} onChange={() => {}} />
    </form>);
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Width' });
    field.focus();
    fireEvent.change(field, { target: { value: '12' } });
    act(() => field.form!.requestSubmit());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(field.validity.valueMissing).toBe(true);
  });

  it.each([false, true])('settles before document capture (inserted after mounting: %o)', (detached) => {
    const onSent = vi.fn();
    const onCapture = vi.fn((event: Event) => new FormData(event.target as HTMLFormElement).get('w'));
    const host = detached ? document.createElement('div') : undefined;
    if (host) document.createElement('section').appendChild(host);
    const { container, unmount } = render(
      <form
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          onSent(new FormData(e.currentTarget).get('w'));
        }}
      >
        <NumberField aria-label="Width" name="w" defaultValue={20} />
      </form>,
      { container: host },
    );
    if (host) document.body.appendChild(host);
    document.addEventListener('submit', onCapture, true);
    const field = container.querySelector('input[aria-label="Width"]') as HTMLInputElement;
    field.focus();
    fireEvent.change(field, { target: { value: '30' } });
    try {
      act(() => field.form!.requestSubmit());
      expect(onSent).toHaveBeenCalledWith('30');
      expect(onCapture).toHaveReturnedWith('30');
    } finally {
      document.removeEventListener('submit', onCapture, true);
      if (host) {
        unmount();
        host.remove();
      }
    }
  });
});

it('announces a readable draft as the spinbutton value', () => {
  render(<Form onSent={() => {}} />);
  fireEvent.change(input(), { target: { value: '30' } });
  expect(input()).toHaveAttribute('aria-valuenow', '30');
});

it.each([false, true])('discards a draft on reset (composing: %s)', async (composing) => {
  render(<Form onSent={() => {}} />);
  act(() => input().focus());
  if (composing) fireEvent.compositionStart(input());
  fireEvent.change(input(), { target: { value: '30' } });
  await act(async () => {
    formOf().reset();
    await new Promise((done) => setTimeout(done, 0));
  });
  expect(input()).toHaveValue('20');
  fireEvent.blur(input());
  expect(new FormData(formOf()).get('w')).toBe('20');
});

it('keeps an active draft when a reset is canceled', async () => {
  render(<Form onSent={() => {}} />);
  formOf().addEventListener('reset', (event) => event.preventDefault(), { once: true });
  fireEvent.change(input(), { target: { value: '30' } });
  await act(async () => {
    formOf().reset();
    await new Promise((done) => setTimeout(done, 0));
  });
  expect(input()).toHaveValue('30');
  expect(new FormData(formOf()).get('w')).toBe('30');
});

it('serializes the same value before and after an accepting caller settles a draft', async () => {
  await fc.assert(fc.property(
    fc.integer({ min: 1, max: 100 }),
    fc.constantFrom('', 'unreadable', '+=5', '30'),
    fc.boolean(),
    (initial, draft, composing) => {
      const onSent = vi.fn();
      function Host() {
        const [value, set] = useState(initial);
        return <Form onSent={onSent} value={value} onInput={set} onChange={set} />;
      }
      const { unmount } = render(<Host />);
      try {
        act(() => input().focus());
        fireEvent.change(input(), { target: { value: String(initial + 1) } });
        fireEvent.change(input(), { target: { value: draft } });
        if (composing) {
          fireEvent.compositionStart(input());
          fireEvent.change(input(), { target: { value: '200' } });
        }
        const snapshot = new FormData(formOf()).get('w');
        act(() => formOf().requestSubmit());
        expect(onSent).toHaveBeenCalledExactlyOnceWith(snapshot);
      } finally {
        unmount();
      }
    },
  ), { numRuns: 20 });
});
