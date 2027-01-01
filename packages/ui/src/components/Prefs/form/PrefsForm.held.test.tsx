import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf, PrefValueBase } from '@weasel-js/prefs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrefsForm } from './PrefsForm';
import { Disabled } from '../../Disabled';
import type { LeafRenderer } from './renderContext';
import { renderWithIcons } from '../../../testing/withIcons';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { dial: PrefValueBase<'dial', number> }
}

afterEach(cleanup);

const dial = (name: string): PrefLeaf => ({ kind: 'dial', name, description: '', default: 0 }) as PrefLeaf;
const schema: PrefGroup = {
  name: '',
  children: {
    turn: dial('Turn'),
    font: { kind: 'object', name: 'Font', description: '', default: {}, children: { tilt: dial('Tilt') } } as PrefLeaf,
    stops: { kind: 'list', name: 'Stops', description: '', default: [1], item: dial('Stop') } as PrefLeaf,
    size: { kind: 'number', name: 'Size', description: '', default: 1, enableIf: { path: 'turn', is: 0 }, disabledReason: 'Turned' } as PrefLeaf,
  },
};

/** A control that is no form control, so only its context can tell it that it takes no input. */
const Dial: LeafRenderer = ({ pref, disabled, setValue }) => (
  <span role="button" aria-label={pref.name} tabIndex={disabled ? -1 : 0} aria-disabled={disabled}
    onKeyDown={(e) => { if (e.key === 'Enter' && !disabled) setValue(1); }} />
);

const dials = () => ['Turn', 'Tilt', 'Stop'].map((name) => screen.getByRole('button', { name: new RegExp(`^${name}`) }));

describe('a disabled PrefsForm', () => {
  it('tells a renderer its leaf is disabled, a field’s and an entry’s included, as the hold turns on and off', () => {
    const onChange = vi.fn();
    const form = (disabled: boolean) => <PrefsForm schema={schema} onChange={onChange} renderers={{ dial: Dial }} disabled={disabled} />;
    const { rerender } = renderWithIcons(form(false));
    for (const d of dials()) expect(d).toHaveAttribute('tabindex', '0');
    const turn = dials()[0]!;
    rerender(form(true));
    expect(dials()[0]).toBe(turn);
    for (const d of dials()) {
      expect(d).toHaveAttribute('tabindex', '-1');
      fireEvent.keyDown(d, { key: 'Enter' });
    }
    expect(onChange).not.toHaveBeenCalled();
    rerender(form(false));
    fireEvent.keyDown(turn, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('turn', 1);
  });

  it('tells a renderer of a scope around the form, and gives no leaf the reason of a condition that holds', () => {
    renderWithIcons(<Disabled><PrefsForm schema={schema} onChange={() => {}} renderers={{ dial: Dial }} /></Disabled>);
    for (const d of dials()) expect(d).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('spinbutton', { name: 'Size' })).toBeDisabled();
    expect(screen.queryByText('Turned')).toBeNull();
  });
});
