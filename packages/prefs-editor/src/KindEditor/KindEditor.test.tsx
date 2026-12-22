import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import type { CustomKinds } from '@weasel-js/prefs/edit';
import type { LeafRenderer } from '@weasel-js/ui';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { isApplePlatform } from '@weasel-js/gestures';
import { KindEditor } from './KindEditor';
import { SAMPLE_ERROR } from './Surfaces';

const MOD = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };

afterEach(cleanup);

const card = (title: string) => within(screen.getByRole('region', { name: title }));
const kinds = (run: string) => within(screen.getByRole('listbox', { name: run }));
const settle = (el: HTMLElement, value: string): void => {
  fireEvent.change(el, { target: { value } });
  fireEvent.blur(el);
};

describe('KindEditor', () => {
  it('draws the sample on every surface, sharing one value', () => {
    renderWithIcons(<KindEditor startOn="string" />);
    settle(card('Preferences form').getByRole('textbox', { name: 'Sample string' }), 'hello');
    expect(card('Bar').getByRole('textbox', { name: 'Sample string' })).toHaveValue('hello');
    expect(card('Node properties').getByRole('textbox', { name: 'Sample string' })).toHaveValue('hello');
  });

  it('keeps redo after synchronizing the inspector with undo', () => {
    renderWithIcons(<KindEditor startOn="string" />);
    const input = card('Preferences form').getByRole('textbox', { name: 'Sample string' });
    settle(input, 'hello');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(input).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(input).toHaveValue('hello');
  });

  it('starts a picked kind over at its default, and undoes back to the last one', () => {
    renderWithIcons(<KindEditor startOn="string" />);
    settle(card('Preferences form').getByRole('textbox', { name: 'Sample string' }), 'hello');
    fireEvent.click(kinds('Built in').getByText('boolean'));
    expect(card('Preferences form').getByRole('checkbox', { name: 'Sample boolean' })).not.toBeChecked();
    fireEvent.keyDown(screen.getByRole('group', { name: 'Kind tools' }), { key: 'z', ...MOD });
    expect(card('Preferences form').getByRole('textbox', { name: 'Sample string' })).toHaveValue('hello');
  });

  it('holds every surface in the states picked', () => {
    renderWithIcons(<KindEditor startOn="string" />);
    const states = within(screen.getByRole('group', { name: 'Kind tools' }));
    fireEvent.click(states.getByText('Disabled'));
    expect(card('Bar').getByRole('textbox', { name: 'Sample string' })).toBeDisabled();
    fireEvent.click(states.getByText('Error'));
    expect(card('Preferences form').getByText(SAMPLE_ERROR)).toBeInTheDocument();
  });

  it('draws a host kind with the host renderer and edits its attributes', () => {
    const custom: CustomKinds = { stars: { default: { kind: 'number', name: 'Default', description: '', default: 3 } } };
    const stars: LeafRenderer = ({ value }) => <output aria-label="Stars">{'★'.repeat(Number(value))}</output>;
    renderWithIcons(<KindEditor kinds={custom} renderers={{ stars }} startOn="stars" />);
    expect(card('Preferences form').getByRole('status', { name: 'Stars' })).toHaveTextContent('★★★');
    settle(within(screen.getByRole('region', { name: 'Attributes' })).getByRole('spinbutton', { name: 'Default' }), '5');
    expect(card('Bar').getByRole('status', { name: 'Stars' })).toHaveTextContent('★★★★★');
  });
});
