import { fireEvent, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { expect, it, vi } from 'vitest';
import type { LabContribution } from '../chrome/labTypes';
import type { Instrument } from '../instrument/types';
import { LOUPE_LITE } from '../loupe/lite';
import type { LoupePreset } from '../loupe/presets';
import { Lab } from './Lab';
import { useLabChromeAll } from './labChromeAll';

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

it('mounts the lite loupe under `LOUPE_LITE`, which the trial toolbar’s Loupe toggle turns on', async () => {
  const user = userEvent.setup();
  await renderSettled(<Lab title="T" instruments={[bare]} loupe={LOUPE_LITE} />, {
    wrapper: withIcons,
  });
  expect(document.querySelector('.lk-lite-loupe')).not.toBeNull();
  const toggle = await screen.findByRole('button', { name: 'Loupe' });
  expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await user.click(toggle);
  expect(toggle).toHaveAttribute('aria-pressed', 'true');
  const body = document.querySelector('.lk-lab__body') as HTMLElement;
  fireEvent.pointerMove(body, { clientX: 40, clientY: 25 });
  expect(body.querySelector('.lk-loupe')).not.toBeNull();
});

it('warns about a dropped entry again in a lab mounted after the first unmounts', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const mine: LoupePreset = { id: 'mine', mount: () => <p>my loupe</p> };
  const again: LabContribution = { id: 'mine', region: 'overlay', render: () => <p>again</p> };
  const lab = () => <Lab title="T" instruments={[bare]} loupe={mine} labChrome={[again]} />;
  const first = await renderSettled(lab(), { wrapper: withIcons });
  first.unmount();
  await renderSettled(lab(), { wrapper: withIcons });
  const dropped = warn.mock.calls.filter(([m]) =>
    /"mine" in `labChrome` is dropped/.test(String(m)),
  );
  expect(dropped).toHaveLength(2);
  warn.mockRestore();
});

it('refuses a contribution in another region that shares the preset’s id', () => {
  const inspect: LoupePreset = { id: 'inspect', mount: () => <p>my loupe</p> };
  const footer: LabContribution = {
    id: 'inspect',
    region: 'footer',
    item: { text: 'Inspect' },
  };
  expect(() =>
    renderHook(() =>
      useLabChromeAll({
        instruments: [bare],
        marks: false,
        tools: undefined,
        labChrome: [footer],
        loupe: inspect,
      }),
    ),
  ).toThrow(/duplicate contribution id "inspect"/);
});
