import { cleanup, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { afterEach, expect, it } from 'vitest';
import { PrefsForm } from './PrefsForm';
import { renderWithIcons } from '../../../testing/withIcons';

afterEach(cleanup);

const flag = (name: string): PrefLeaf => ({ kind: 'boolean', name, description: '', default: false }) as PrefLeaf;
const schema: PrefGroup = {
  name: '',
  children: {
    page: {
      name: 'Page',
      children: {
        a: flag('Alpha'),
        g: { name: 'Gee', as: 'section', showIf: { path: 'page.a' }, children: { x: flag('Gee inner') } },
        b: flag('Beta'),
        c: flag('Gamma'),
      },
    },
  },
};

const form = (a: boolean) => (
  <PrefsForm schema={schema} layout="rail" values={{ page: { a, b: false, c: false } }} onChange={() => {}} />
);

it('keeps the rows after a group mounted while a condition hides and shows it', () => {
  const { rerender } = renderWithIcons(form(true));
  const beta = screen.getByRole('checkbox', { name: 'Beta' });
  const alpha = screen.getByRole('checkbox', { name: 'Alpha' });
  rerender(form(false));
  expect(screen.queryByRole('checkbox', { name: 'Gee inner' })).toBeNull();
  expect(screen.getByRole('checkbox', { name: 'Beta' })).toBe(beta);
  expect(screen.getByRole('checkbox', { name: 'Alpha' })).toBe(alpha);
  rerender(form(true));
  expect(screen.getByRole('checkbox', { name: 'Gee inner' })).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Beta' })).toBe(beta);
});
