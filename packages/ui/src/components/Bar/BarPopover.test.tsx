import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { BarPopover } from './BarPopover';
import { RunScope, useRun } from '../Run';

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
