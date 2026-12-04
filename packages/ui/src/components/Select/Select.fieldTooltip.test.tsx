import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Field } from '../Field';
import { Select } from './Select';

afterEach(cleanup);

const OPTIONS = [{ value: 'n', label: 'Normal' }, { value: 'm', label: 'Multiply' }];

function keyboardFocus(el: HTMLElement) {
  fireEvent.keyDown(document.body, { key: 'Tab' });
  act(() => el.focus());
}

describe('a shortcut tooltip on a Select in a Field', () => {
  it("names the shortcut after the field's label when the select has no name of its own", () => {
    render(<Field label="Blend"><Select shortcut="⌘B" options={OPTIONS} defaultSelectedKey="n" /></Field>);
    keyboardFocus(screen.getByRole('button'));
    expect(screen.getByRole('tooltip').textContent).toContain('Blend (⌘B)');
  });

  it('keeps its own aria-label over the field label', () => {
    render(<Field label="Blend"><Select aria-label="Mode" shortcut="⌘B" options={OPTIONS} defaultSelectedKey="n" /></Field>);
    keyboardFocus(screen.getByRole('button'));
    expect(screen.getByRole('tooltip').textContent).toContain('Mode (⌘B)');
  });
});
