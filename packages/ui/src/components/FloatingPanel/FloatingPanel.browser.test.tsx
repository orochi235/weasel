import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { Corner } from 'windease';
import { FloatingPanel } from './FloatingPanel';
import t from './FloatingPanel.browser.test.module.css';

// How wide an absolutely positioned box lays out is layout, which jsdom does not do.

afterEach(cleanup);

const WRAPPING = 'a line of wrapping text '.repeat(40);
const frames = async (n: number) => {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
};

it('keeps a panel of wrapping text the same width wherever in its container it sits', async () => {
  const ui = (anchor: Corner) => <div className={t.host}><FloatingPanel anchor={anchor}>{WRAPPING}</FloatingPanel></div>;
  const { container, rerender } = render(ui('top-left'));
  const panel = container.querySelector(`.${t.host} > div`) as HTMLElement;
  await frames(4);
  const atLeft = panel.getBoundingClientRect().width;
  rerender(ui('top-right'));
  await frames(4);
  expect(Math.abs(panel.getBoundingClientRect().width - atLeft)).toBeLessThan(0.5);
  expect(atLeft).toBeLessThanOrEqual(400);
});
