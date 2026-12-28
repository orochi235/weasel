/** The params of a component story that passes few args, as `Bar`'s does: most props load blank, and one edited back
 *  to blank offers no reset. */
import { createMemoryAdapter, Lab } from '@weasel-js/labkit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import type { IndexEntry } from '../story/types';
import { installResizeObserver } from './labHarness';
import { useStoryRegistry } from './useStoryRegistry';

installResizeObserver();

const entry: IndexEntry = { id: 'ui-strip--a', title: 'ui/Strip', name: 'A', exportName: 'A', file: '/s.stories.tsx' };

/** `wraps` is on unless told otherwise, so off and not passed are two settings. */
function Strip({ wraps = true, ...rest }: { wraps?: boolean; label?: string; gap?: number; lead?: string; framed?: boolean }) {
  return <output data-testid="props">{JSON.stringify({ wraps, ...rest })}</output>;
}

const module = {
  default: {
    title: 'ui/Strip',
    component: Strip,
    args: { framed: false },
    argTypes: {
      wraps: { control: 'boolean' },
      label: { control: 'text' },
      gap: { control: 'number' },
      lead: { control: 'select', options: ['icon', 'label'] },
      framed: { control: 'boolean' },
    },
  },
  A: {},
};
const options = { frameUrl: '/frame.html', importers: { [entry.file]: () => Promise.resolve(module) } };
let storage = createMemoryAdapter();

function Registry() {
  const registry = useStoryRegistry([entry], options);
  return <Lab instruments={registry.instruments} opening={[entry.id]} storage={storage} storageKey="arg-reset" />;
}

beforeEach(() => {
  storage = createMemoryAdapter();
});

const open = async () => {
  renderWithIcons(<Registry />);
  await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Wraps' })).toBeTruthy(), { timeout: 15_000 });
};
const props = () => JSON.parse(screen.getByTestId('props').textContent!) as Record<string, unknown>;
const reset = (name: string) => screen.queryByRole('button', { name: `Reset ${name}` });
const box = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const type = (role: string, name: string, text: string) => {
  const field = screen.getByRole(role, { name });
  act(() => field.focus());
  fireEvent.change(field, { target: { value: text } });
  fireEvent.blur(field);
};

describe('a story’s params, loaded blank', () => {
  it('offer no reset until edited, and none once text or a number is emptied', async () => {
    await open();
    for (const name of ['Wraps', 'Label', 'Gap', 'Lead', 'Framed']) expect(reset(name)).toBeNull();
    for (const [role, name, text] of [['textbox', 'Label', 'Tools'], ['spinbutton', 'Gap', '6']] as const) {
      type(role, name, text);
      await waitFor(() => expect(reset(name)).not.toBeNull());
      type(role, name, '');
      await waitFor(() => expect(reset(name)).toBeNull());
    }
    expect(props()).toEqual({ wraps: true, framed: false });
  });

  it('tell a flag turned off from one not passed, and step it back to not passed', async () => {
    await open();
    expect(box('Wraps').indeterminate).toBe(true);
    fireEvent.click(box('Wraps'));
    fireEvent.click(box('Wraps'));
    await waitFor(() => expect(props().wraps).toBe(false));
    expect([box('Wraps').indeterminate, reset('Wraps') !== null]).toEqual([false, true]);
    fireEvent.click(box('Wraps'));
    await waitFor(() => expect(props().wraps).toBe(true));
    expect([box('Wraps').indeterminate, reset('Wraps')]).toEqual([true, null]);
  });

  it('take a reset away when the arg is switched back or undone, leaving focus on the control', async () => {
    await open();
    fireEvent.click(box('Framed'));
    expect(reset('Framed')).not.toBeNull();
    fireEvent.click(box('Framed'));
    expect(reset('Framed')).toBeNull();
    fireEvent.click(box('Wraps'));
    act(() => reset('Wraps')!.focus());
    fireEvent.click(screen.getByRole('button', { name: /^Undo\b/ }));
    await waitFor(() => expect(reset('Wraps')).toBeNull());
    await waitFor(() => expect(box('Wraps')).toHaveFocus());
  });
});
