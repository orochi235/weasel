import { act, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { BandEditor } from '../BandEditor';
import { Button } from '../Button';
import { Input } from '../Input';
import { LabeledRow } from '../PanelCells/LabeledRow';
import { PropertyRow } from '../Properties';
import { Transport } from '../Transport';
import { ReasonTold } from './Disabled';

it('remembers each reason told around a control, however the tellers nest', () => {
  render(
    <>
      <span id="row">Locked by the row</span>
      <span id="list">Shared by the list</span>
      <ReasonTold reason="Locked" by="row">
        <ReasonTold reason="Shared" by="list">
          <ReasonTold reason={undefined} by="nothing">
            <Input aria-label="Outer" disabled disabledReason="Locked" />
            <Input aria-label="Inner" readOnly readOnlyReason="Shared" />
            <Input aria-label="Own" disabled disabledReason="Busy" />
            <Button disabled disabledReason="Locked">Save</Button>
          </ReasonTold>
        </ReasonTold>
      </ReasonTold>
    </>,
  );
  expect(screen.getByRole('textbox', { name: 'Outer' })).toHaveAccessibleDescription('Locked by the row');
  expect(screen.getByRole('textbox', { name: 'Inner' })).toHaveAccessibleDescription('Shared by the list');
  expect(screen.getByRole('textbox', { name: 'Own' })).toHaveAccessibleDescription('Busy');
  expect(screen.getByRole('button', { name: 'Save' })).toHaveAccessibleDescription('Locked by the row');
  act(() => screen.getByRole('textbox', { name: 'Outer' }).focus());
  expect(screen.queryByRole('tooltip')).toBeNull();
  act(() => screen.getByRole('textbox', { name: 'Own' }).focus());
  expect(screen.getByRole('tooltip')).toHaveTextContent('Busy');
});

it('describes a slider nested in a held control by the reason its root tells, under one tooltip', () => {
  const bands = [{ from: 0, data: 'a' }, { from: 40, data: 'b' }];
  const { unmount } = render(<BandEditor value={bands} min={0} max={100} scale="linear" onChange={() => {}} disabled disabledReason="Locked" />);
  const seam = screen.getByRole('slider', { name: 'Seam 1' });
  expect(seam).toHaveAccessibleDescription('Locked');
  act(() => seam.focus());
  expect(screen.getAllByRole('tooltip')).toHaveLength(1);
  unmount();
  render(
    <Transport
      playing={false} loop={false} rate={1} playhead={1} duration={4} readOnly readOnlyReason="Shared"
      onPlayingChange={() => {}} onLoopChange={() => {}} onRateChange={() => {}} onSeek={() => {}}
    />,
  );
  const position = screen.getByRole('slider', { name: 'Position' });
  expect(position).toHaveAccessibleDescription('Shared');
  act(() => position.focus());
  expect(screen.getAllByRole('tooltip')).toHaveLength(1);
});

it('describes every control of a held property row by its help, also once another comes before it', async () => {
  const row = (first: boolean) => (
    <PropertyRow label="Size" group disabled disabledReason="Locked">
      {first && <Input key="a" aria-label="Width" />}
      <Input key="b" aria-label="Height" />
    </PropertyRow>
  );
  const { rerender } = render(row(false));
  expect(screen.getByRole('textbox', { name: 'Height' })).toHaveAccessibleDescription('Locked');
  await act(async () => { rerender(row(true)); });
  expect(screen.getByRole('textbox', { name: 'Width' })).toHaveAccessibleDescription('Locked');
  expect(screen.getByRole('textbox', { name: 'Height' })).toHaveAccessibleDescription('Locked');
});

it('describes the controls of a held panel row by its reason', () => {
  render(<LabeledRow label="Size" marked={false} attrs={{}} disabled disabledReason="Locked"><Input aria-label="Width" /></LabeledRow>);
  expect(screen.getByRole('textbox', { name: 'Width' })).toHaveAccessibleDescription('Locked');
});
