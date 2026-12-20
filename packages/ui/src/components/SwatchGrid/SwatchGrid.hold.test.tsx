import { expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { arcShape } from '@weasel-js/geom';
import { describeHold, type HoldSubject } from '../Disabled/testing/holdCases.fixtures';
import { Along } from '../Along';
import { ReadOnly } from '../Disabled';
import { SwatchGrid, type SwatchGridOption } from './SwatchGrid';

const OPTIONS: SwatchGridOption[] = [
  { value: '#ff0000ff', label: 'Red' },
  { value: '#00ff00ff', label: 'Green' },
];

function palette(wrapRun: (node: ReactElement) => ReactElement): HoldSubject {
  return (mount, own) => {
    const onSelect = vi.fn();
    const onAltSelect = vi.fn();
    mount(wrapRun(<SwatchGrid aria-label="Colors" options={OPTIONS} value="#ff0000ff" onSelect={onSelect} onAltSelect={onAltSelect} {...own} />));
    const swatches = () => screen.getAllByRole('button');
    const green = () => screen.getByRole('button', { name: 'Green' });
    return {
      targets: swatches,
      // A held palette refuses only applies: the arrows still rove, which the reason cases' reachability shows.
      paths: {
        click: () => fireEvent.click(green()),
        'shift-click': () => fireEvent.click(green(), { shiftKey: true }),
        'context menu': () => fireEvent.contextMenu(green()),
        'shift-Enter': () => fireEvent.keyDown(green(), { key: 'Enter', shiftKey: true }),
      },
      calls: { onSelect, onAltSelect },
    };
  };
}

describeHold('SwatchGrid', palette((n) => n), { readonlyRole: false });
const ARC = arcShape({ center: { x: 200, y: 200 }, radius: 100, start: 270, end: 90 });
describeHold('SwatchGrid on rings', palette((n) => <Along shape={ARC}>{n}</Along>), { readonlyRole: false });

it('read-only, the arrows still move among the swatches', () => {
  render(<ReadOnly><SwatchGrid aria-label="Colors" options={OPTIONS} onSelect={() => {}} /></ReadOnly>);
  const [red, green] = screen.getAllByRole('button');
  red!.focus();
  fireEvent.keyDown(red!, { key: 'ArrowRight' });
  expect(green).toHaveFocus();
});

it.each([['in a grid', false], ['on rings', true]])('%s, disabled with no reason while focused, the arrows move nothing', (_, curved) => {
  const view = (disabled: boolean) => {
    const grid = <SwatchGrid aria-label="Colors" options={OPTIONS} onSelect={() => {}} disabled={disabled} />;
    return curved ? <Along shape={ARC}>{grid}</Along> : grid;
  };
  const { rerender } = render(view(false));
  const red = screen.getByRole('button', { name: 'Red' });
  act(() => red.focus());
  rerender(view(true));
  for (const key of ['ArrowRight', 'End']) fireEvent.keyDown(red, { key });
  expect(red).toHaveFocus();
});
