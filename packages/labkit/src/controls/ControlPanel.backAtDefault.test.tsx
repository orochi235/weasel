import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from '../lab/Lab';

const unset = undefined as never;
const instrument = defineInstrument({
  name: 'Blank',
  config: f.schema({
    note: f.string(unset),
    framed: f.boolean(unset),
    mode: f.enum(unset, ['slim', 'full']),
    count: f.number().min(0),
    size: f.number(4).min(0),
  }),
  initialState: () => ({}),
  render: ({ config }) => (
    <output aria-label="config">
      {JSON.stringify(config, (_, v) => (v === undefined ? 'nothing' : v))}
    </output>
  ),
});

const mount = () => renderSettled(<Lab instruments={[instrument]} />, { wrapper: withIcons });
const config = () => JSON.parse(screen.getByLabelText('config').textContent ?? '{}');
const reset = (name: string) => screen.queryByRole('button', { name: `Reset ${name}` });
const box = () => screen.getByRole<HTMLInputElement>('checkbox', { name: 'Framed' });
const type = (field: HTMLElement, text: string) => {
  act(() => field.focus());
  fireEvent.change(field, { target: { value: text } });
  fireEvent.blur(field);
};

describe('<ControlPanel> a setting edited back to its default', () => {
  it('offers no reset once text or a number that started blank is emptied', async () => {
    await mount();
    for (const [role, name, key, text] of [
      ['textbox', 'Note', 'note', 'hi'],
      ['spinbutton', 'Count', 'count', '3'],
    ] as const) {
      expect(reset(name)).toBeNull();
      type(screen.getByRole(role, { name }), text);
      await waitFor(() => expect(reset(name)).not.toBeNull());
      type(screen.getByRole(role, { name }), '');
      await waitFor(() => expect(reset(name)).toBeNull());
      expect(config()[key]).toBe('nothing');
    }
  });

  it('steps a checkbox that started blank through on and off, which keeps the reset, to blank', async () => {
    await mount();
    expect([box().indeterminate, reset('Framed')]).toEqual([true, null]);
    fireEvent.click(box());
    fireEvent.click(box());
    expect([config().framed, box().indeterminate]).toEqual([false, false]);
    expect(reset('Framed')).not.toBeNull();
    fireEvent.click(box());
    expect([config().framed, box().indeterminate, reset('Framed')]).toEqual([
      'nothing',
      true,
      null,
    ]);
  });

  it('takes the reset away on an undo, and offers a choice that started blank its way back', async () => {
    await mount();
    const pick = async (name: string) => {
      fireEvent.click(screen.getByRole('button', { name: /Mode$/, expanded: false }));
      fireEvent.click(await screen.findByRole('option', { name }));
    };
    await pick('slim');
    await waitFor(() => expect(reset('Mode')).not.toBeNull());
    await pick('Unset');
    await waitFor(() => expect(reset('Mode')).toBeNull());
    fireEvent.click(box());
    expect(reset('Framed')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(reset('Framed')).toBeNull();
  });

  it('leaves focus on the control when its reset takes itself away', async () => {
    await mount();
    type(screen.getByRole('spinbutton', { name: 'Size' }), '9');
    await waitFor(() => expect(reset('Size')).not.toBeNull());
    act(() => reset('Size')?.focus());
    fireEvent.click(reset('Size') as HTMLElement);
    expect(config().size).toBe(4);
    await waitFor(() => expect(screen.getByRole('spinbutton', { name: 'Size' })).toHaveFocus());
  });
});
