import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { Bar } from '../Bar';
import { BarMenu } from './BarMenu';
import { stubLayout } from '../layoutStub.fixtures';

// jsdom lays nothing out: each cell is 30 px long and the bar as long as `room`, so a short room folds the last cells.
let room = 200;
beforeEach(() => {
  room = 200;
  stubLayout((el) => ({ width: el.matches('[data-bar-item]') ? 30 : el.getAttribute('role') === 'toolbar' ? room : 0, height: 20 }));
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function width(this: Element) {
    return this.getAttribute('role') === 'toolbar' ? room : 0;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const VIEW: PrefGroup = {
  name: 'View', description: '', as: 'menu',
  children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: false } },
};

const tree = () => (
  <div data-testid="panel">
    <Bar label="Tools" overflow="menu">
      <button key="a" type="button">a</button>
      <button key="b" type="button">b</button>
      <BarMenu key="view" label="View" schema={VIEW} values={() => false} onChange={() => {}} defaultOpen />
    </Bar>
  </div>
);

/** Sets the bar's room and has it measured again, as a layout change on an ancestor does. */
async function resize(to: number) {
  room = to;
  await act(async () => screen.getByTestId('panel').setAttribute('data-room', String(to)));
}

it('opens a defaultOpen menu once, not again as its cell folds into More, comes back, and folds again', async () => {
  render(tree());
  expect(screen.getByRole('menu')).toBeInTheDocument();
  act(() => { const view = screen.getByRole('button', { name: /View/ }); fireEvent.pointerDown(view, { button: 0 }); fireEvent.click(view, { detail: 1 }); });
  expect(screen.queryByRole('menu')).toBeNull();
  await resize(50);
  expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
  expect(screen.queryByRole('menu')).toBeNull();
  await resize(200);
  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  expect(screen.queryByRole('menu')).toBeNull();
  await resize(50);
  expect(screen.queryByRole('menu')).toBeNull();
});

it('opens nothing from the copy of a folded cell it draws out of sight to measure', async () => {
  room = 50;
  render(tree());
  expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument();
  expect(screen.queryByRole('menu')).toBeNull();
});
