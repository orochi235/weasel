import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { StrictMode, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { PrefsForm } from './PrefsForm';

const num = (name: string) => ({ kind: 'number', name, description: '', default: 4 }) as const;
const SCHEMA = {
  name: 'Settings',
  children: {
    first: { name: 'First', children: { lead: num('Lead') } },
    glow: {
      name: 'Glow',
      resettable: true,
      children: {
        on: { kind: 'boolean', name: 'Glow on', description: '', default: false, heading: true },
        size: num('Size'),
      },
    },
    edge: { name: 'Edge', resettable: true, children: { width: num('Width'), depth: num('Depth') } },
  },
} satisfies PrefGroup;

const CHANGED = { first: { lead: 4 }, glow: { on: false, size: 9 }, edge: { width: 9, depth: 4 } };
const DEFAULTS = { first: { lead: 4 }, glow: { on: false, size: 4 }, edge: { width: 4, depth: 4 } };

function Form({ layout, disabledPaths }: { layout: 'list' | 'rail' | 'columns'; disabledPaths?: ReadonlySet<string> }) {
  const [values, setValues] = useState<Record<string, Record<string, unknown>>>(CHANGED);
  return (
    <>
      <PrefsForm schema={{ name: '', children: { all: SCHEMA } } as PrefGroup} layout={layout} values={{ all: values }} disabledPaths={disabledPaths}
        onChange={(path, value) => setValues((v) => {
          const [, group, key] = path.split('.') as [string, string, string];
          return { ...v, [group]: { ...v[group], [key]: value } };
        })} />
      <button type="button" onClick={() => setValues(DEFAULTS)}>Undo</button>
    </>
  );
}

const reset = (name: string) => screen.getByRole('button', { name: `Reset ${name}` });
const field = (name: string) => screen.getByRole('spinbutton', { name });
/** Long enough for a focus move, which waits out the commit in a microtask. */
const settled = () => act(async () => {});

describe('a group heading’s reset that goes disabled holding focus', () => {
  it.each(['list', 'rail', 'columns'] as const)('leaves it on the control in the heading (%s)', async (layout) => {
    renderWithIcons(<StrictMode><Form layout={layout} /></StrictMode>);
    act(() => reset('Glow').focus());
    fireEvent.keyDown(reset('Glow'), { key: 'Enter' });
    expect(reset('Glow')).toHaveAttribute('aria-disabled', 'true');
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Glow' })).toHaveFocus());
  });

  it.each([
    ['a key', () => fireEvent.keyDown(reset('Edge'), { key: ' ' })],
    ['an undo', () => fireEvent.click(screen.getByRole('button', { name: 'Undo' }))],
  ])('leaves it on the group’s first control where the heading has none, after %s', async (_, take) => {
    renderWithIcons(<Form layout="list" />);
    act(() => reset('Edge').focus());
    take();
    expect(reset('Edge')).toHaveAttribute('aria-disabled', 'true');
    await waitFor(() => expect(field('Width')).toHaveFocus());
  });

  it('leaves focus alone when something else holds it', async () => {
    renderWithIcons(<Form layout="list" />);
    act(() => field('Lead').focus());
    fireEvent.click(reset('Edge'));
    await settled();
    expect(field('Lead')).toHaveFocus();
  });

  it('moves focus into no other group when its own has no control to take it', async () => {
    const form = (held: readonly string[]) => <Form layout="list" disabledPaths={new Set(held)} />;
    const { rerender } = renderWithIcons(form([]));
    act(() => reset('Edge').focus());
    rerender(form(['all.edge', 'all.edge.width', 'all.edge.depth']));
    await settled();
    expect(reset('Edge')).toHaveAttribute('aria-disabled', 'true');
    for (const name of ['Lead', 'Size', 'Width', 'Depth']) expect(field(name)).not.toHaveFocus();
  });
});
