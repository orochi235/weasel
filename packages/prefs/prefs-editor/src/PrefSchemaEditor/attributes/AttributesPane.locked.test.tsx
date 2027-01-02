import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { PrefGroup, PrefLeaf, PrefValueBase } from '@weasel-js/prefs';
import type { LeafRenderer } from '@weasel-js/ui';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { AttributesPane } from './AttributesPane';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { dial: PrefValueBase<'dial', number> }
}

afterEach(cleanup);

const dial = { kind: 'dial', name: 'Turn', description: '', default: 0 } as PrefLeaf;
const schema: PrefGroup = { name: 'Prefs', children: { turn: dial, gap: { kind: 'number', name: 'Gap', description: '', default: 1 } } };
const Dial: LeafRenderer = ({ pref, disabled, setValue }) => (
  <span role="button" aria-label={pref.name} tabIndex={disabled ? -1 : 0}
    onKeyDown={(e) => { if (e.key === 'Enter' && !disabled) setValue(1); }} />
);

const pane = (onChange: () => void, readOnly: boolean, path = 'turn') => (
  <AttributesPane schema={schema} onChange={onChange} paths={[path]} kinds={['dial', 'number']} types={[]} renderers={{ dial: Dial, number: Dial }}
    custom={{ dial: { default: { ...dial, name: 'Default' } } }} readOnly={readOnly} onNotice={() => {}} />
);

it('tells a custom default’s control that the pane is locked, from the moment it locks', () => {
  const onChange = vi.fn();
  const { rerender } = renderWithIcons(pane(onChange, false));
  const control = screen.getByRole('button', { name: 'Default' });
  expect(control).toHaveAttribute('tabindex', '0');
  rerender(pane(onChange, true));
  // The same element: locking the pane does not draw its form over.
  expect(screen.getByRole('button', { name: 'Default' })).toBe(control);
  expect(control).toHaveAttribute('tabindex', '-1');
  fireEvent.keyDown(control, { key: 'Enter' });
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox', { name: 'Name' })).toBeDisabled();
});

it('tells a host’s own control for an auto value that it takes no input until the value is set', () => {
  renderWithIcons(pane(() => {}, false, 'gap'));
  expect(screen.getByRole('button', { name: 'Default' })).toHaveAttribute('tabindex', '0');
  expect(screen.getByRole('button', { name: 'Auto value' })).toHaveAttribute('tabindex', '-1');
});
