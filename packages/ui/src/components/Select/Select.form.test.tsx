import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Select } from './Select';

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

const resetForm = () => act(() => document.querySelector('form')!.reset());

describe("a form's reset", () => {
  it('restores the default key of an uncontrolled select that mounted mixed', () => {
    const onChange = vi.fn();
    const at = (mixed: boolean) => inForm(<Select aria-label="Color" name="color" options={OPTIONS} mixed={mixed} defaultSelectedKey="r" onSelectionChange={onChange} />);
    const { rerender } = render(at(true));
    rerender(at(false));
    const trigger = screen.getByRole('button', { name: /Color/ });
    step(trigger);
    expect(trigger).toHaveTextContent('Green');
    resetForm();
    expect(trigger).toHaveTextContent('Red');
    expect(onChange).toHaveBeenLastCalledWith('r');
  });

  it('clears an uncontrolled select that started blank without calling back with null', () => {
    const onChange = vi.fn();
    render(inForm(<Select aria-label="Color" name="color" placeholder="Pick one" options={OPTIONS} onSelectionChange={onChange} />));
    const trigger = screen.getByRole('button', { name: /Color/ });
    step(trigger);
    expect(onChange).toHaveBeenCalledWith('r');
    resetForm();
    expect(trigger).toHaveTextContent('Pick one');
    expect(onChange).not.toHaveBeenCalledWith(null);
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
