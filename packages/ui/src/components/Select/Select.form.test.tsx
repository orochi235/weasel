import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { Select, SelectItem } from './Select';

afterEach(cleanup);

const OPTIONS = [
  { value: 'r', label: 'Red' },
  { value: 'g', label: 'Green' },
];

const inForm = (select: ReactNode) => <form>{select}</form>;

function step(trigger: HTMLElement, key = 'ArrowRight') {
  act(() => trigger.focus());
  fireEvent.keyDown(trigger, { key });
  fireEvent.keyUp(trigger, { key });
}

/** Resets the form and lets the select take it, which it does once the event has ended. */
const resetForm = () => act(async () => {
  document.querySelector('form')!.reset();
  await new Promise((done) => setTimeout(done, 0));
});
const submitted = (name = 'color') => new FormData(document.querySelector('form')!).get(name);
const colorTrigger = () => screen.getByRole('button', { name: /Color/ });

describe("a form's reset", () => {
  it('restores the default key of an uncontrolled select that mounted mixed', async () => {
    const onChange = vi.fn();
    const at = (mixed: boolean) => inForm(<Select aria-label="Color" name="color" options={OPTIONS} mixed={mixed} defaultSelectedKey="r" onSelectionChange={onChange} />);
    const { rerender } = render(at(true));
    rerender(at(false));
    step(colorTrigger());
    expect(colorTrigger()).toHaveTextContent('Green');
    await resetForm();
    expect(colorTrigger()).toHaveTextContent('Red');
    expect(onChange).toHaveBeenLastCalledWith('r');
  });

  it('clears an uncontrolled select that started blank, and reports null', async () => {
    const onChange = vi.fn();
    render(inForm(<Select aria-label="Color" name="color" placeholder="Pick one" options={OPTIONS} onSelectionChange={onChange} />));
    step(colorTrigger());
    expect(onChange).toHaveBeenCalledWith('r');
    await resetForm();
    expect(colorTrigger()).toHaveTextContent('Pick one');
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('tells a controlled owner of the selection it mounted with, blank included', async () => {
    function Owner() {
      const [key, setKey] = useState<string | null>(null);
      return inForm(<Select aria-label="Color" name="color" placeholder="Pick one" options={OPTIONS} selectedKey={key} onSelectionChange={setKey} />);
    }
    render(<Owner />);
    step(colorTrigger());
    expect(colorTrigger()).toHaveTextContent('Red');
    await resetForm();
    expect(colorTrigger()).toHaveTextContent('Pick one');
  });

  it('forgets, while mixed, a choice made before', async () => {
    const at = (mixed: boolean) => inForm(<Select aria-label="Color" name="color" placeholder="Pick one" options={OPTIONS} mixed={mixed} />);
    const { rerender } = render(at(false));
    step(colorTrigger());
    rerender(at(true));
    await resetForm();
    expect(submitted()).toBe('');
    rerender(at(false));
    expect(colorTrigger()).toHaveTextContent('Pick one');
  });

  it('returns to a default whose row is disabled', async () => {
    const options = [{ value: 'old', label: 'Old', disabled: true }, ...OPTIONS];
    render(inForm(<Select aria-label="Color" name="color" options={options} defaultSelectedKey="old" />));
    step(colorTrigger());
    expect(colorTrigger()).toHaveTextContent('Red');
    await resetForm();
    expect(colorTrigger()).toHaveTextContent('Old');
    expect(submitted()).toBe('old');
  });

  it('has the restored key in form data as soon as reset() returns', () => {
    render(inForm(<Select aria-label="Color" name="color" options={OPTIONS} defaultSelectedKey="r" />));
    step(colorTrigger());
    let read: unknown;
    act(() => {
      document.querySelector('form')!.reset();
      read = submitted();
    });
    expect(read).toBe('r');
  });

  it.each([false, true])('keeps a change in the same task as reset, controlled: %s', async (controlled) => {
    const onChange = vi.fn();
    function Owner() {
      const [key, setKey] = useState<string | null>('r');
      return inForm(<Select aria-label="Color" name="color" options={OPTIONS}
        defaultSelectedKey="r" selectedKey={controlled ? key : undefined} onSelectionChange={(next) => {
          onChange(next);
          setKey(next);
        }} />);
    }
    render(<Owner />);
    act(() => {
      document.querySelector('form')!.reset();
      step(colorTrigger());
    });
    await act(() => new Promise((done) => setTimeout(done, 0)));
    expect(colorTrigger()).toHaveTextContent('Green');
    expect(submitted()).toBe('g');
    expect(onChange.mock.calls).toEqual([['g']]);
  });

  it('is left alone when a listener cancels it', async () => {
    const onChange = vi.fn();
    render(
      <form onReset={(e) => e.preventDefault()}>
        <Select aria-label="Color" name="color" options={OPTIONS} defaultSelectedKey="r" onSelectionChange={onChange} />
      </form>,
    );
    step(colorTrigger());
    onChange.mockClear();
    await resetForm();
    expect(colorTrigger()).toHaveTextContent('Green');
    expect(submitted()).toBe('g');
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([
    ['read-only refuses it', { readOnly: true }, 0],
    ['controlled declines it', {}, 1],
  ])('leaves the drawn key submitted where a select that is %s', async (_, hold, reports) => {
    const onChange = vi.fn();
    const at = (key: string, props: object) => inForm(<Select aria-label="Color" name="color" options={OPTIONS} selectedKey={key} onSelectionChange={onChange} {...props} />);
    const { rerender } = render(at('r', hold));
    rerender(at('g', hold));
    await resetForm();
    expect(colorTrigger()).toHaveTextContent('Green');
    expect(submitted()).toBe('g');
    expect(onChange).toHaveBeenCalledTimes(reports);
  });
});

describe("a change made through a select's native form control", () => {
  it('reports the option\'s own key, a number where the option\'s value is one', () => {
    const onChange = vi.fn();
    const { container } = render(inForm(
      <Select<number> aria-label="Size" name="size" options={[{ value: 1, label: 'One' }, { value: 2, label: 'Two' }]} defaultSelectedKey={1} onSelectionChange={onChange} />,
    ));
    // As autofill does: the native control's value is the option's key as text.
    fireEvent.change(container.querySelector('select')!, { target: { value: '2' } });
    expect(onChange).toHaveBeenCalledWith(2);
    expect(screen.getByRole('button', { name: /Size/ })).toHaveTextContent('Two');
  });
});

describe('a required select in a form', () => {
  const FREQUENCY = [{ value: '', label: 'None' }, { value: 'daily', label: 'Daily' }];

  it("lets the form submit once its chosen option's key is the empty string", () => {
    render(inForm(<Select aria-label="Frequency" name="frequency" required options={FREQUENCY} defaultSelectedKey="" />));
    expect(document.querySelector('form')!.checkValidity()).toBe(true);
  });

  it('still blocks the form with nothing chosen', () => {
    render(inForm(<Select aria-label="Frequency" name="frequency" required options={FREQUENCY} />));
    expect(document.querySelector('form')!.checkValidity()).toBe(false);
  });

  const submits = () => document.querySelector('form')!.checkValidity();
  const isMarkedRequired = () => screen.getByRole('button').closest('[data-required]') !== null;

  it("stays required with the empty string chosen", () => {
    render(inForm(<Select aria-label="Frequency" name="frequency" required options={FREQUENCY} defaultSelectedKey="" />));
    expect(isMarkedRequired()).toBe(true);
  });

  it.each([
    ['options', (rows: typeof FREQUENCY) => ({ options: rows })],
    ['children', (rows: typeof FREQUENCY) => ({ children: rows.map((r) => <SelectItem key={r.value} id={r.value}>{r.label}</SelectItem>) })],
  ])("blocks the form again once the row keyed by the empty string is gone from its %s", (_, from) => {
    const at = (rows: typeof FREQUENCY) => inForm(<Select aria-label="Frequency" name="frequency" required defaultSelectedKey="" {...from(rows)} />);
    const { rerender } = render(at(FREQUENCY));
    expect(submits()).toBe(true);
    rerender(at(FREQUENCY.slice(1)));
    expect(submits()).toBe(false);
    rerender(at(FREQUENCY));
    expect(submits()).toBe(true);
  });

  it.each([
    ['disabled', { disabled: true }],
    ['disabled for a reason', { disabled: true, disabledReason: 'Locked' }],
    ['read-only', { readOnly: true }],
  ])('does not block the form while %s, blank or invalid, and does again after', (_, hold) => {
    const at = (props: object) => inForm(<Select aria-label="Frequency" name="frequency" required options={FREQUENCY} {...props} />);
    const { rerender } = render(at(hold));
    expect(submits()).toBe(true);
    expect(isMarkedRequired()).toBe(true);
    rerender(at({ ...hold, invalid: true }));
    expect(submits()).toBe(true);
    rerender(at({ invalid: true, defaultSelectedKey: 'daily' }));
    expect(submits()).toBe(false);
    rerender(at({}));
    expect(submits()).toBe(false);
  });

  it("leaves a blank select of more rows than React Aria's native select takes to the same rules", () => {
    const many = Array.from({ length: 301 }, (_, i) => ({ value: i === 0 ? '' : `k${i}`, label: `Row ${i}` }));
    const at = (props: object) => inForm(<Select aria-label="Frequency" name="frequency" required options={many} {...props} />);
    const { rerender } = render(at({ selectedKey: null }));
    expect(submits()).toBe(false);
    rerender(at({ selectedKey: '' }));
    expect(submits()).toBe(true);
  });
});

describe('a disabled select in a form', () => {
  it.each([
    ['disabled', { disabled: true }],
    ['disabled for a reason', { disabled: true, disabledReason: 'Locked' }],
  ])('submits nothing when %s, and submits when read-only', (_, hold) => {
    const { rerender } = render(inForm(<Select aria-label="Color" name="color" options={OPTIONS} defaultSelectedKey="r" {...hold} />));
    const form = () => new FormData(document.querySelector('form')!);
    expect(form().has('color')).toBe(false);
    rerender(inForm(<Select aria-label="Color" name="color" options={OPTIONS} defaultSelectedKey="r" readOnly />));
    expect(form().get('color')).toBe('r');
  });
});
