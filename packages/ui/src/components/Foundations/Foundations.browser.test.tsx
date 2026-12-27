import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { FamilyCards } from './fontFamilies.story';
import { Colors, Lines } from './Foundations.stories';
import { SizeScale } from './sizeScale.story';
import s from './Foundations.module.css';

// Whether a specimen fits its pane is layout, which jsdom does not do.

beforeEach(async () => {
  await page.viewport(320, 640);
});

afterEach(cleanup);

/** What a story with no args renders. */
const storyOf = (story: { render?: (args: never, context: never) => unknown }) => story.render?.({} as never, {} as never) as ReactElement;

const rectsOf = (root: ParentNode, className: string) => [...root.querySelectorAll(`.${className}`)].map((el) => el.getBoundingClientRect());

it('keeps both swatches of every color token inside its row in a 320px pane', () => {
  const { container } = render(storyOf(Colors));
  const rows = [...container.querySelectorAll(`.${s.colorsRow}`)].filter((row) => !row.classList.contains(s.colorsHeader));
  expect(rows.length).toBeGreaterThan(10);
  for (const row of rows) {
    const box = row.getBoundingClientRect();
    const chips = rectsOf(row, s.swatchPairChip);
    expect(chips).toHaveLength(2);
    for (const chip of chips) expect(chip.right).toBeLessThanOrEqual(box.right + 0.5);
  }
});

it('shows a currentColor token as each mode paints it, alpha included', () => {
  const { container } = render(storyOf(Colors));
  const row = [...container.querySelectorAll(`.${s.colorsRow}`)].find((r) => r.firstElementChild?.textContent === '--wzl-fg-muted')!;
  const values = [...row.querySelectorAll(`.${s.swatchPairValue}`)].map((el) => el.textContent);
  expect(values).toHaveLength(2);
  for (const value of values) expect(value).toMatch(/^#[0-9a-f]{8}$/);
  expect(values[0]).not.toBe(values[1]);
});

it('keeps every weight specimen inside its family card at the largest sample size in a 320px pane', () => {
  const { container } = render(<FamilyCards sampleSize={48} />);
  const cards = [...container.querySelectorAll(`.${s.familyCard}`)];
  expect(cards.length).toBeGreaterThan(1);
  for (const card of cards) {
    const box = card.getBoundingClientRect();
    const samples = [...rectsOf(card, s.weightSample), ...rectsOf(card, s.weightSampleItalic)];
    expect(samples.length).toBeGreaterThan(1);
    for (const sample of samples) expect(sample.right).toBeLessThanOrEqual(box.right + 0.5);
  }
});

it('gives every line sample a visible length in a 320px pane', () => {
  const { container } = render(storyOf(Lines));
  const lines = rectsOf(container, s.lineSample);
  expect(lines).toHaveLength(3);
  for (const line of lines) expect(line.width).toBeGreaterThanOrEqual(48);
});

it('reads a viewport-relative step again as the pane resizes', async () => {
  const { container } = render(<div style={{ ['--wzl-font-size-md' as string]: '5vw' }}><SizeScale /></div>);
  const sample = [...container.querySelectorAll<HTMLElement>(`.${s.sizeSample}`)].find((el) => el.textContent!.endsWith('-md'))!;
  const label = sample.previousElementSibling!;
  await expect.poll(() => label.textContent).toBe('md 16px');
  await page.viewport(640, 640);
  await expect.poll(() => label.textContent).toBe('md 32px');
  expect(getComputedStyle(sample).fontSize).toBe('32px');
});
