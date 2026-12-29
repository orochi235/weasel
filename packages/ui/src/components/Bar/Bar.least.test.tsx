import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Bar } from './Bar';
import { DockBarContext } from '../ToolbarDock/dockContext';
import { stubLayout } from './layoutStub.fixtures';

// jsdom lays nothing out: each cell is 30 px long, a spacer 0, and the bar 500 px, so its line holds every cell.
beforeEach(() => {
  stubLayout((el) => ({ width: el.matches('[data-bar-item]:not([aria-hidden])') ? 30 : 0, height: 20 }));
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(500);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('keeps room for its first cell, not a spacer ahead of it, as the least it can be', () => {
  const reported: (number | undefined)[] = [];
  render(
    <DockBarContext.Provider value={{ barId: 'b', label: 'B', movable: false, arrows: false, toggle: false, onLeast: (px) => { reported.push(px); } }}>
      <Bar label="Tools" overflow="menu">
        <Bar.Spacer />
        <button type="button">a</button>
        <button type="button">b</button>
      </Bar>
    </DockBarContext.Provider>,
  );
  expect(reported.at(-1)).toBe(30);
});
