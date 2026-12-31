import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { pref, type PrefLeaf } from '@weasel-js/prefs';
import { afterEach, expect, it } from 'vitest';
import { PrefsForm } from './PrefsForm';
import { Input } from '../../Input';

afterEach(cleanup);

const SCHEMA = pref.group('', {
  account: pref.group('Account', { name: pref.string('Name', ''), seats: pref.number('Seats', 1) }),
});

it("shows a leaf's message from `errors` under its row, and marks only that row invalid", () => {
  const { container } = render(
    <PrefsForm schema={SCHEMA} values={{}} onChange={() => {}} errors={new Map([['account.name', 'Name is required']])} />,
  );
  expect(screen.getByRole('alert').textContent).toBe('Name is required');
  const invalid = [...container.querySelectorAll('[data-property-row][data-invalid]')];
  expect(invalid).toHaveLength(1);
  expect(invalid[0]!.textContent).toContain('Name');
  expect(invalid[0]!.textContent).not.toContain('Seats');
  expect(screen.getByRole('textbox', { name: 'Name' }).getAttribute('aria-invalid')).toBe('true');
  expect(container.querySelectorAll('input[aria-invalid]')).toHaveLength(1);
});

it("shows a block leaf's message and an action row's, an alias's from the leaf it shows, and describes their controls by it", () => {
  const note = { ...pref.string('Note', ''), block: true } as PrefLeaf;
  const schema = pref.group('', {
    note,
    quick: { kind: 'alias', name: '', description: '', default: undefined, of: 'note' } as PrefLeaf,
    go: { kind: 'action', name: 'Go', description: '', default: undefined, run: () => {} } as PrefLeaf,
  });
  const form = (errors?: ReadonlyMap<string, string>) => (
    <PrefsForm schema={schema} values={{}} onChange={() => {}} errors={errors}
      renderers={{ note: () => <Input aria-label="Note" defaultValue="" /> }} />
  );
  const { container, rerender } = render(form());
  const [box] = screen.getAllByRole('textbox', { name: 'Note' });
  fireEvent.change(box!, { target: { value: 'half typed' } });
  rerender(form(new Map([['note', 'Too short'], ['go', 'Cannot run yet']])));
  expect(screen.getAllByRole('alert').map((el) => el.textContent)).toEqual(['Too short', 'Too short', 'Cannot run yet']);
  expect([...container.querySelectorAll('[data-pref-leaf][data-invalid]')].map((el) => el.getAttribute('data-pref-path'))).toEqual(['note', 'quick', 'go']);
  expect(screen.getAllByRole('textbox', { name: 'Note' })[0]).toBe(box);
  expect(box).toHaveValue('half typed');
  expect(box).toHaveAccessibleDescription('Too short');
  expect(box).toHaveAttribute('aria-invalid', 'true');
});
