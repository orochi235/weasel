import { fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from '../lab/Lab';

const placed = defineInstrument({
  name: 'Placed',
  config: f.schema({
    at: f
      .object({ x: f.number(1), y: f.number(2) })
      .label('At')
      .auto(() => ({ x: 8, y: 9 }))
      .initial(AUTO),
  }),
  initialState: () => ({}),
  render: (ctx) => <output>{JSON.stringify(ctx.config)}</output>,
});

const pin = () => screen.getByRole('button', { name: 'Pin At' });

it('puts an object setting of a trial back to auto from its reset and its label', async () => {
  await renderSettled(<Lab instruments={[placed]} loupe={false} />, { wrapper: withIcons });
  fireEvent.click(pin());
  expect(pin()).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Reset At' }));
  expect(pin()).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(pin());
  fireEvent.click(pin());
  expect(pin()).toHaveAttribute('aria-pressed', 'false');
});
