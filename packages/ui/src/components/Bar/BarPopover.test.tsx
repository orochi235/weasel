import { afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { BarPopover } from './BarPopover';
import { RunScope, useRun } from '../Run';
import { BarOverflow } from './BarOverflow';
import { FitLabel, FitScope } from '../FitLabel/FitLabel';

afterEach(cleanup);

function Side() {
  return <output aria-label="side">{useRun().side ?? 'none'}</output>;
}

it("hands its body no side, so a popover nested in it opens as a straight bar's would", async () => {
  await renderSettled(
    <RunScope side="left">
      <BarPopover label="Outer"><Side /></BarPopover>
    </RunScope>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Outer' }));
  expect(screen.getByRole('status', { name: 'side' }).textContent).toBe('none');
});

it('stays shut when re-enabled after being disabled while open', async () => {
  const cell = (off: boolean) => <BarPopover label="Outer" disabled={off}><Side /></BarPopover>;
  const { rerender } = await renderSettled(cell(false));
  fireEvent.click(screen.getByRole('button', { name: 'Outer' }));
  expect(screen.getByRole('dialog', { name: 'Outer' })).toBeInTheDocument();
  rerender(cell(true));
  expect(screen.queryByRole('dialog', { name: 'Outer' })).toBeNull();
  rerender(cell(false));
  expect(screen.queryByRole('dialog', { name: 'Outer' })).toBeNull();
});

it.each([
  ['a popover', (body: ReactNode) => <BarPopover label="Open">{body}</BarPopover>],
  ['the More menu', (body: ReactNode) => <BarOverflow label="Open" open onOpenChange={() => {}}>{body}</BarOverflow>],
])("keeps the labels in %s out of the bar's fit scope", async (_, opened) => {
  const register = vi.fn(() => () => {});
  await renderSettled(<FitScope value={{ step: 1, register }}>{opened(<FitLabel forms={['Alignment', 'Al']} />)}</FitScope>);
  if (screen.queryByText('Alignment') === null) fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(screen.getByText('Alignment')).toBeInTheDocument();
  expect(register).not.toHaveBeenCalled();
});
