import { cleanup, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { afterEach, expect, it } from 'vitest';
import { PrefsForm } from './PrefsForm';
import { renderWithIcons } from '../../../testing/withIcons';

afterEach(cleanup);

const gain = { kind: 'number', name: 'Gain', description: '', default: 0, enableIf: { path: 'on' } } as PrefLeaf;
const schema: PrefGroup = {
  name: '',
  children: {
    on: { kind: 'boolean', name: 'On', description: '', default: false } as PrefLeaf,
    byName: { kind: 'map', name: 'By name', description: '', default: {}, item: gain } as PrefLeaf,
  },
};

it('locks a map whose item a condition disables: no key is typed, and no entry is added or removed', () => {
  renderWithIcons(<PrefsForm schema={schema} values={{ on: false, byName: { a: 1 } }} onChange={() => {}} />);
  expect(screen.getByRole('button', { name: /^Add/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: /^Remove/ })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: /key/ })).toBeDisabled();
});
