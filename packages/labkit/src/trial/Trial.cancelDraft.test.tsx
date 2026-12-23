import { fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from '../lab/Lab';

const spaced = defineInstrument({
  name: 'Spaced',
  config: f.schema({
    gap: f.number().label('Gap'),
    size: f
      .number(3)
      .label('Size')
      .auto(() => 10)
      .initial(AUTO),
  }),
  initialState: () => ({}),
  render: (ctx) => <output>{String((ctx.config as { gap?: number }).gap)}</output>,
});

const typeThenEscape = (name: string) => {
  const input = screen.getByRole('spinbutton', { name });
  input.focus();
  fireEvent.change(input, { target: { value: '7' } });
  fireEvent.keyDown(input, { key: 'Escape' });
  return input;
};

it('puts a trial setting back as a canceled edit found it, unset or auto', async () => {
  await renderSettled(<Lab instruments={[spaced]} loupe={false} />, { wrapper: withIcons });
  expect(typeThenEscape('Gap')).toHaveValue('');
  expect(screen.getByRole('status')).toHaveTextContent('undefined');
  expect(typeThenEscape('Size')).toHaveValue('10');
  expect(screen.getByRole('button', { name: 'Pin Size' })).toHaveAttribute('aria-pressed', 'false');
});
