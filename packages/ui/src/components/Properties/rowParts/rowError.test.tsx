import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Field } from '../../Field/Field';
import { Input } from '../../Input';
import { BareRow } from './rowError';

const view = (error?: string) => (
  <Field label="Title" description="Shown in the tab.">
    <BareRow error={error}><Input /></BareRow>
  </Field>
);

describe('BareRow adds its error to the field around it', () => {
  it('keeps the field\'s name and description as the error appears and clears', () => {
    const { rerender } = render(view());
    const input = screen.getByRole('textbox', { name: 'Title' });
    expect(input).toHaveAccessibleDescription('Shown in the tab.');
    expect(input).not.toHaveAttribute('aria-invalid');

    rerender(view('needs a title'));
    expect(screen.getByRole('textbox', { name: 'Title' })).toBe(input);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Shown in the tab. needs a title');

    rerender(view());
    expect(screen.getByRole('textbox', { name: 'Title' })).toBe(input);
    expect(input).toHaveAccessibleDescription('Shown in the tab.');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('works with no field around it', () => {
    render(<BareRow error="needs a title"><Input aria-label="Title" /></BareRow>);
    const input = screen.getByRole('textbox', { name: 'Title' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('needs a title');
  });
});
