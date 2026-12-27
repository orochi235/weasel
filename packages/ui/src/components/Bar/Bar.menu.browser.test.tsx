import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { ActionsProvider, useAction } from '@weasel-js/routing/react';
import type { Action } from '@weasel-js/routing';
import { pref, type PrefGroup } from '@weasel-js/prefs';
import { Bar, BarMenu, BarPopover } from '@weasel-js/ui/components/Bar';
import { PrefsBar } from '@weasel-js/ui/components/PrefsBar';
import { RunScope } from '@weasel-js/ui/components/Run';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

const ACTIONS: Action[] = [
  { id: 'front', label: 'Bring to front', group: 'arrange', invoker: { timing: 'immediate', run: () => {} } },
  { id: 'back', label: 'Send to back', group: 'arrange', invoker: { timing: 'immediate', run: () => {} } },
];

function Setup() {
  useAction(ACTIONS[0]!);
  useAction(ACTIONS[1]!);
  return <PrefsBar framed label="Tools" schema={pref.group('', { arrange: pref.group('Arrange', { order: pref.actions('arrange') }, { as: 'menu' }) })} />;
}

it('opens the menu under its button, on screen, and gives focus back when it closes', async () => {
  await page.viewport(800, 600);
  render(<ActionsProvider><Setup /></ActionsProvider>);
  const trigger = screen.getByRole('button', { name: 'Arrange' });
  await userEvent.click(trigger);
  const menu = screen.getByRole('menu');
  const below = trigger.getBoundingClientRect();
  const at = menu.getBoundingClientRect();
  expect(Math.abs(at.top - below.bottom)).toBeLessThanOrEqual(2);
  expect(Math.abs(at.left - below.left)).toBeLessThanOrEqual(2);
  expect(at.right).toBeLessThanOrEqual(800);
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

it('closes on a second press of its button rather than reopening', async () => {
  render(<ActionsProvider><Setup /></ActionsProvider>);
  const trigger = screen.getByRole('button', { name: 'Arrange' });
  await userEvent.click(trigger);
  expect(screen.getByRole('menu')).toBeDefined();
  await userEvent.click(trigger);
  expect(screen.queryByRole('menu')).toBeNull();
});

it('opens a menu whose button is folded into More over it, taking a press', async () => {
  const onChange = vi.fn();
  const view: PrefGroup = { name: 'View', as: 'menu', children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: false } } };
  renderWithIcons(
    <div style={{ width: 40 }}>
      <Bar label="Tools" overflow="menu">
        <button key="a" type="button" style={{ width: 30 }}>a</button>
        <BarMenu key="view" label="View" schema={view} values={() => false} onChange={onChange} />
      </Bar>
    </div>,
  );
  await userEvent.click(await screen.findByRole('button', { name: 'More' }));
  await userEvent.click(await screen.findByRole('button', { name: 'View' }));
  await userEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Grid' }));
  expect(onChange).toHaveBeenCalledWith('grid', true);
});

it("opens More on the side its run names, as the bar's own popovers open", async () => {
  await page.viewport(800, 600);
  renderWithIcons(
    <div style={{ height: 90 }}>
      <RunScope side="right">
        <Bar label="Tools" orientation="vertical" overflow="menu">
          <BarPopover key="p" label="P" icon={<i />}>x</BarPopover>
          <button key="b" type="button" style={{ height: 80 }}>b</button>
        </Bar>
      </RunScope>
    </div>,
  );
  for (const name of ['P', 'More']) {
    const trigger = await screen.findByRole('button', { name });
    await userEvent.click(trigger);
    const { left } = (await screen.findByRole('dialog', { name })).getBoundingClientRect();
    expect(left, name).toBeGreaterThanOrEqual(trigger.getBoundingClientRect().right);
    await userEvent.keyboard('{Escape}');
  }
});
