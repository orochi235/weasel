import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { rangeSweep, Sequence } from '@weasel-js/ui/components/Sequence';

afterEach(cleanup);

it('scrolls a grid wider than its container within the container', () => {
  const { container } = render(
    <div style={{ width: 320, overflow: 'hidden' }}>
      <Sequence aria-label="Grid" sweep={rangeSweep({ from: 0, to: 2, step: 1 })} across={rangeSweep({ from: 0, to: 11, step: 1 })}>
        {() => <span style={{ display: 'inline-block', width: 40, height: 20 }} />}
      </Sequence>
    </div>,
  );
  const scroller = container.querySelector('table')!.parentElement!;
  expect(scroller.getBoundingClientRect().width).toBeLessThanOrEqual(320);
  expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
  scroller.scrollLeft = scroller.scrollWidth;
  expect(scroller.scrollLeft).toBeGreaterThan(0);
});
