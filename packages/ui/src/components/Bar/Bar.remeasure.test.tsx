import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Bar } from './Bar';
import { stubLayout } from './layoutStub.fixtures';

// jsdom lays nothing out: each cell is 30 px long and the bar 200 px, with 6 px between cells, so every cell fits.
// Hidden, nothing has a layout box and the bar's room reads 0.
let hidden = false;
const style = document.createElement('style');
style.textContent = '[role="toolbar"] { column-gap: 6px; } [data-dense="loose"] [role="toolbar"] { column-gap: 16px; }';
beforeAll(() => document.head.append(style));
afterAll(() => style.remove());
beforeEach(() => {
  hidden = false;
  stubLayout((el) => (hidden ? null : { width: el.matches('[data-bar-item]') ? 30 : el.getAttribute('role') === 'toolbar' ? 200 : 0, height: 20 }));
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function width(this: Element) {
    return !hidden && this.getAttribute('role') === 'toolbar' ? 200 : 0;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Counter({ name }: { name: string }) {
  const [n, setN] = useState(0);
  return <button type="button" onClick={() => setN(n + 1)}>{`${name} ${n}`}</button>;
}

it('keeps every cell on its line, and the state in it, through being hidden and shown', async () => {
  render(
    <div data-testid="panel">
      <Bar label="Tools" overflow="menu"><Counter name="a" /><Counter name="b" /></Bar>
    </div>,
  );
  expect(getComputedStyle(screen.getByRole('toolbar')).columnGap).toBe('6px');
  fireEvent.click(screen.getByRole('button', { name: 'b 0' }));
  const panel = screen.getByTestId('panel');
  hidden = true;
  // A tab switch sets an attribute on an ancestor, which the bar reads again on.
  await act(async () => panel.setAttribute('data-tab', 'off'));
  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  hidden = false;
  await act(async () => panel.setAttribute('data-tab', 'on'));
  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  expect(screen.getByRole('button', { name: 'b 1' })).toBeInTheDocument();
});

it('measures again when an ancestor changes the gap between its cells, though no cell resizes', async () => {
  render(
    <div data-testid="host">
      <Bar label="Tools" overflow="menu"><Counter name="a" /><Counter name="b" /></Bar>
    </div>,
  );
  const bar = screen.getByRole('toolbar');
  expect(bar.style.getPropertyValue('--bar-natural')).toBe('66px');
  await act(async () => screen.getByTestId('host').setAttribute('data-dense', 'loose'));
  expect(bar.style.getPropertyValue('--bar-natural')).toBe('76px');
});
