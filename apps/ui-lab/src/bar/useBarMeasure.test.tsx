import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { arcShape } from '@weasel-js/geom';
import { useBarMeasure } from './useBarMeasure';

afterEach(cleanup);

const shape = arcShape({ center: { x: 120, y: 120 }, radius: 100, start: 290, end: 70 });

function Probe() {
  const root = useRef<HTMLDivElement>(null);
  const { popover } = useBarMeasure(root, shape, () => 0);
  return (
    <>
      <div data-weasel-overlay="" data-placement="top" />
      <div ref={root}>
        <div role="toolbar">
          <span data-bar-item="a"><button type="button" id="mine" aria-label="Mine" aria-expanded="true" /></span>
        </div>
      </div>
      <div data-weasel-overlay="" data-placement="bottom" aria-labelledby="mine" />
      <output aria-label="placement">{popover?.placement ?? 'none'}</output>
    </>
  );
}

it("reads the placement of the open trigger's own popover, not the first overlay on the page", () => {
  render(<Probe />);
  expect(screen.getByRole('status', { name: 'placement' }).textContent).toBe('bottom');
});
