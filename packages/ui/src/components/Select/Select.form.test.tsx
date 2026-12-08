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
