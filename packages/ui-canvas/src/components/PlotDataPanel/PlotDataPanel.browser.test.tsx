import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PlotDataPanel } from './PlotDataPanel';

afterEach(cleanup);

test('a table takes the panel’s whole width and fits it without scrolling', () => {
  render(
    <div style={{ width: 320 }}>
      <PlotDataPanel
        onChange={() => {}}
        data={{
          kind: 'xychart', title: 'Sales', x: { kind: 'band', categories: ['Jan', 'Feb'] },
          series: [{ kind: 'bar', name: 'North', values: [4, 6] }, { kind: 'line', name: 'South', values: [2, 5] }],
        }}
      />
    </div>,
  );
  for (const grid of screen.getAllByRole('table')) {
    const scroller = grid.parentElement!.parentElement!;
    expect(scroller.clientWidth).toBeGreaterThan(240);
    expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth);
  }
});
