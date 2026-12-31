/** The params of ui's own `Bar` stories, under the argTypes forge reads from `BarProps`: each loads blank, and takes
 *  its reset away once put back by hand. */
import { createMemoryAdapter, Lab } from '@weasel-js/labkit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import * as stories from '../../../ui/src/components/Bar/fields/Bar.stories';
import { PROP_ARG_TYPES_EXPORT } from '../csf/propArgTypes';
import type { IndexEntry } from '../story/types';
import { createPropReader, type PropTable } from '../vite/propTypes';
import { installResizeObserver } from './labHarness';
import { useStoryRegistry } from './useStoryRegistry';

installResizeObserver();

const ROOT = resolve(import.meta.dirname, '../../../..');
const file = resolve(ROOT, 'packages/ui/src/components/Bar/fields/Bar.stories.tsx');
const entry: IndexEntry = { id: 'ui-bar--groups', title: 'ui/Bar', name: 'Groups', exportName: 'Groups', file };

const CHECKBOXES = ['Disabled', 'Divided', 'Fit', 'Off', 'Read only', 'Roving', 'Wrap'];
const TEXTS = ['Class name', 'Disabled reason', 'Label', 'Overflow label', 'Read only reason', 'Roving items'];
const CHOICES = [['Framed', 'band'], ['Lead', 'icon'], ['Orientation', 'vertical'], ['Overflow', 'menu'], ['Size', 'sm']] as const;

let argTypes: PropTable['argTypes'];

beforeAll(async () => {
  const reader = await createPropReader(ROOT, () => [file]);
  argTypes = reader!.read(file)!.argTypes;
}, 120_000);

function Registry() {
  const registry = useStoryRegistry([entry], {
    frameUrl: '/frame.html',
    importers: { [file]: () => Promise.resolve({ ...stories, [PROP_ARG_TYPES_EXPORT]: argTypes }) },
  });
  return <Lab instruments={registry.instruments} opening={[entry.id]} storage={createMemoryAdapter()} storageKey="bar-args" />;
}

const open = async () => {
  renderWithIcons(<Registry />);
  await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Roving' })).toBeTruthy(), { timeout: 15_000 });
};
const reset = (name: string) => screen.queryByRole('button', { name: `Reset ${name}` });
const box = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const text = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });

describe('the params of a Bar story', () => {
  it('are one row for each prop a control can edit', () => {
    const words = (key: string) => key.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`).replace(/^./, (c) => c.toUpperCase());
    expect(Object.keys(argTypes).map(words).sort()).toEqual([...CHECKBOXES, ...TEXTS, ...CHOICES.map(([name]) => name)].sort());
  });

  it('load blank, with no reset', async () => {
    await open();
    for (const name of CHECKBOXES) expect([name, box(name).indeterminate, reset(name)]).toEqual([name, true, null]);
    for (const name of TEXTS) expect([name, text(name).value, reset(name)]).toEqual([name, '', null]);
    for (const [name] of CHOICES) {
      expect(screen.getByRole('button', { name: new RegExp(`${name}$`), expanded: false })).toHaveTextContent('Choose option…');
      expect(reset(name)).toBeNull();
    }
  });

  it('lose the reset an edit brought once stepped, emptied, or set back to blank', async () => {
    await open();
    for (const name of CHECKBOXES) {
      fireEvent.click(box(name));
      await waitFor(() => expect([name, reset(name) === null]).toEqual([name, false]));
      fireEvent.click(box(name));
      fireEvent.click(box(name));
      await waitFor(() => expect([name, reset(name), box(name).indeterminate]).toEqual([name, null, true]));
    }
    for (const name of TEXTS) {
      for (const [typed, offered] of [['x', true], ['', false]] as const) {
        act(() => text(name).focus());
        fireEvent.change(text(name), { target: { value: typed } });
        fireEvent.blur(text(name));
        await waitFor(() => expect([name, reset(name) !== null]).toEqual([name, offered]));
      }
    }
    for (const [name, option] of CHOICES) {
      for (const [picked, offered] of [[option, true], ['Unset', false]] as const) {
        fireEvent.click(screen.getByRole('button', { name: new RegExp(`${name}$`), expanded: false }));
        fireEvent.click(await screen.findByRole('option', { name: picked }));
        await waitFor(() => expect([name, reset(name) !== null]).toEqual([name, offered]));
      }
    }
  });
});
