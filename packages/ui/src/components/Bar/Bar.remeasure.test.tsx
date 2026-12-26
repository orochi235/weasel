import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Bar } from './Bar';
import { stubLayout } from './layoutStub.fixtures';

// jsdom lays nothing out: each cell is 30 px long and the bar 200 px, with 6 px between cells, so every cell fits.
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
