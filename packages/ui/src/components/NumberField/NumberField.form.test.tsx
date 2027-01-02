import { useState } from 'react';
import { Form } from 'react-aria-components';
import { describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { NumberField } from './NumberField';
import { UnitField } from './UnitField';

const inputOf = (c: HTMLElement, name = 'Width') => c.querySelector(`input[aria-label="${name}"]`) as HTMLInputElement;
const type = (input: HTMLInputElement, text: string) => {
  fireEvent.change(input, { target: { value: text } });
  fireEvent.blur(input);
};

// A field naming a form by `form` belongs to it whole: the value it submits, the check that keeps an empty required one
// from submitting, and the reset.
describe('NumberField in a form it names', () => {
  it('keeps that form from submitting while required and empty', () => {
    const { container } = render(
      <>
        <form id="settings" />
        <NumberField aria-label="Width" name="width" form="settings" required />
      </>,
    );
    const form = container.querySelector('form')!;
    expect(form.checkValidity()).toBe(false);
    type(inputOf(container), '4');
    expect(form.checkValidity()).toBe(true);
    expect(new FormData(form).get('width')).toBe('4');
  });

  it('goes back to its default when that form resets', async () => {
    const { container } = render(
      <>
        <form id="settings" />
        <NumberField aria-label="Width" name="width" form="settings" defaultValue={5} />
      </>,
    );
    const form = container.querySelector('form')!;
    type(inputOf(container), '7');
    expect(inputOf(container).value).toBe('7');
    fireEvent.reset(form);
    await Promise.resolve();
    expect(inputOf(container).value).toBe('5');
  });

  it('belongs to the form it names, not the one it sits in', () => {
    const { container } = render(
      <>
        <form id="outer"><NumberField aria-label="Width" name="width" form="other" required /></form>
        <form id="other" />
      </>,
    );
    const [outer, other] = container.querySelectorAll('form');
    expect(outer!.checkValidity()).toBe(true);
    expect(new FormData(outer!).has('width')).toBe(false);
    expect(other!.checkValidity()).toBe(false);
    expect(new FormData(other!).get('width')).toBe('');
  });
});

describe('a required field standing for mixed values', () => {
  it.each([
    ['NumberField', (mixed: boolean) => <NumberField aria-label="Width" name="w" required mixed={mixed} value={Number.NaN} onChange={() => {}} />],
    ['UnitField', (mixed: boolean) => <UnitField aria-label="Width" name="w" required mixed={mixed} value={Number.NaN} onChange={() => {}} />],
  ] as const)('%s passes validation and is not announced as required until mixed clears', (_, field) => {
    const { container, rerender } = render(<form>{field(true)}</form>);
    const form = container.querySelector('form')!;
    expect(form.checkValidity()).toBe(true);
    expect(inputOf(container)).not.toHaveAttribute('aria-required');
    expect(inputOf(container).required).toBe(false);
    rerender(<form>{field(false)}</form>);
    expect(form.checkValidity()).toBe(false);
    expect(inputOf(container).required || inputOf(container).getAttribute('aria-required') === 'true').toBe(true);
  });
});

describe('a form reset after mixed clears', () => {
  it('puts an uncontrolled field back to its default', async () => {
    const field = (mixed: boolean) => <form><NumberField aria-label="Width" name="w" defaultValue={5} mixed={mixed} /></form>;
    const { container, rerender } = render(field(true));
    rerender(field(false));
    type(inputOf(container), '7');
    fireEvent.reset(container.querySelector('form')!);
    await Promise.resolve();
    expect(inputOf(container).value).toBe('5');
  });

  it('puts a controlled field back to its value at mount', async () => {
    function Form({ mixed }: { mixed: boolean }) {
      const [value, setValue] = useState(5);
      return <form><NumberField aria-label="Width" name="w" value={value} onChange={setValue} mixed={mixed} /></form>;
    }
    const { container, rerender } = render(<Form mixed />);
    rerender(<Form mixed={false} />);
    type(inputOf(container), '7');
    expect(inputOf(container).value).toBe('7');
    fireEvent.reset(container.querySelector('form')!);
    await Promise.resolve();
    expect(inputOf(container).value).toBe('5');
  });
});

it('prefers the explicit reset default of a controlled NumberField', async () => {
  function Host() {
    const [value, setValue] = useState(7);
    return <form><NumberField aria-label="Width" value={value} defaultValue={5} onChange={setValue} /></form>;
  }
  const { container } = render(<Host />);
  type(inputOf(container), '9');
  fireEvent.reset(container.querySelector('form')!);
  await Promise.resolve();
  expect(inputOf(container).value).toBe('5');
});

it('shows named form validation errors until the number is edited', () => {
  const { container } = render(
    <Form validationErrors={{ width: 'Width is unavailable' }}>
      <NumberField aria-label="Width" name="width" defaultValue={5} />
    </Form>,
  );
  const input = inputOf(container);
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input.validationMessage).toBe('Width is unavailable');
  expect(new FormData(input.form!).getAll('width')).toEqual(['5']);
  type(input, '7');
  expect(input).not.toHaveAttribute('aria-invalid', 'true');
});
