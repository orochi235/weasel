import { expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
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
      changed: () => onSelect.mock.calls.length + onAltSelect.mock.calls.length > 0,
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
