import { fireEvent, screen } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderWithIcons } from '../../../testing/withIcons';
import { PrefsForm } from './PrefsForm';

const num = (name: string) => ({ kind: 'number', name, description: '', default: 1 }) as const;
const SCHEMA = {
  name: 'Settings',
  children: {
    box: { kind: 'object', name: 'Box', description: '', default: {}, children: {
      gap: num('Gap'),
      size: { name: 'Size', resettable: true, members: { w: num('Width'), more: { name: 'More', members: { d: num('Depth') } } } },
    } },
  },
} as unknown as PrefGroup;

function Form({ start }: { start: Record<string, unknown> }) {
  const [values, setValues] = useState<Record<string, unknown>>({ box: start });
  return (
    <>
      <PrefsForm schema={SCHEMA} layout="list" values={values} onChange={(path, value) => setValues((v) => (path === 'box'
        ? { box: value }
        : { box: { ...(v.box as object), [path.slice('box.'.length)]: value } }))} />
      <output data-testid="box">{JSON.stringify(values.box)}</output>
    </>
  );
}

describe('a resettable section inside an object leaf, in a form', () => {
  it('offers a reset that puts the fields under it back, nested ones included, and leaves the rest', () => {
    renderWithIcons(<Form start={{ gap: 5, w: 2, d: 3 }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reset Size' }));
    expect(JSON.parse(screen.getByTestId('box').textContent!)).toEqual({ gap: 5, w: 1, d: 1 });
    expect(screen.getByRole('button', { name: 'Reset Size' })).toHaveAttribute('aria-disabled', 'true');
  });
});
