import { screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import type { LoupePreset } from '../loupe/presets';
import { Lab } from './Lab';

vi.mock('../loupe/lens/LabLoupe', () => {
  throw new Error('the full loupe’s module loaded');
});

const bare: Instrument = { name: 'Bare', initialState: () => ({}), render: () => null };

it('mounts a preset in place of the full loupe, and never loads the full loupe’s module', async () => {
  const mine: LoupePreset = { id: 'mine', mount: () => <p>my loupe</p> };
  await renderSettled(<Lab title="T" instruments={[bare]} loupe={mine} />, { wrapper: withIcons });
  expect(screen.getByText('my loupe')).toBeInTheDocument();
  expect(document.querySelector('.lk-lab-loupe')).toBeNull();
});
