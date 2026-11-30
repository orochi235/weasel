import { screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { expect, it, vi } from 'vitest';
import type { LabContribution } from '../chrome/labTypes';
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

it('drops the full loupe’s entry from `labChrome` under another preset too, with a warning', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const mine: LoupePreset = { id: 'mine', mount: () => <p>my loupe</p> };
  // `labLoupe`'s id, as a stand-in: importing it would load the module this file's mock forbids.
  const full: LabContribution = { id: 'lk-loupe', region: 'overlay', render: () => <p>full</p> };
  const again: LabContribution = { id: 'mine', region: 'overlay', render: () => <p>again</p> };
  await renderSettled(
    <Lab title="T" instruments={[bare]} loupe={mine} labChrome={[full, again]} />,
    { wrapper: withIcons },
  );
  expect(screen.getByText('my loupe')).toBeInTheDocument();
  expect(screen.queryByText('full')).toBeNull();
  expect(screen.queryByText('again')).toBeNull();
  expect(warn).toHaveBeenCalledWith(expect.stringMatching(/"lk-loupe" in `labChrome` is dropped/));
  expect(warn).toHaveBeenCalledWith(expect.stringMatching(/"mine" in `labChrome` is dropped/));
  warn.mockRestore();
});
