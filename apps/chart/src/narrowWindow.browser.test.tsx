/**
 * A window narrower than both sidebars and the stage: the canvas keeps a width of its own in chart and pipeline
 * modes, and the row scrolls to the far panel's edge.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@weasel-js/theme/tokens.css';
import { makeChoose } from './testing/choose';
import { mountChartApp, unmountChartApp } from './testing/mountChartApp';

const choose = makeChoose((el) => userEvent.click(el));

beforeEach(async () => {
  await page.viewport(450, 800);
  localStorage.clear();
});

afterEach(() => {
  unmountChartApp();
  localStorage.clear();
});

describe('WeaselChart in a narrow window', () => {
  it('keeps the canvas, and lets the row scroll to the Format panel', async () => {
    const { canvas } = await mountChartApp();
    expect(canvas.getBoundingClientRect().width).toBeGreaterThan(0);
    const body = document.querySelector<HTMLElement>('.wc-body')!;
    expect(body.scrollWidth).toBeGreaterThan(body.clientWidth);
    body.scrollLeft = body.scrollWidth;
    const format = document.querySelector<HTMLElement>('[aria-label="Format"]')!.getBoundingClientRect();
    expect(format.right).toBeLessThanOrEqual(body.getBoundingClientRect().right + 0.5);
  });

  it('keeps the canvas in pipeline mode', async () => {
    await mountChartApp();
    await choose('Mode', /^Pipeline/);
    await expect.poll(() => document.querySelector('[aria-label="Stages"]')).not.toBeNull();
    await expect.poll(() => document.querySelector<HTMLElement>('.wc-host')!.getBoundingClientRect().width).toBeGreaterThanOrEqual(160);
  });
});
