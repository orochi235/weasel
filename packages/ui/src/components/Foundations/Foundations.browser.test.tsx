import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Colors } from './Foundations.stories';
import s from './Foundations.module.css';

// Whether a specimen fits its pane is layout, which jsdom does not do.

beforeEach(async () => {
  await page.viewport(320, 640);
});

afterEach(cleanup);

const rectsOf = (root: ParentNode, className: string) => [...root.querySelectorAll(`.${className}`)].map((el) => el.getBoundingClientRect());

it('keeps both swatches of every color token inside its row in a 320px pane', () => {
  const { container } = render(<>{Colors.render!({} as never, {} as never)}</>);
  const rows = [...container.querySelectorAll(`.${s.colorsRow}`)].filter((row) => !row.classList.contains(s.colorsHeader));
  expect(rows.length).toBeGreaterThan(10);
  for (const row of rows) {
    const box = row.getBoundingClientRect();
    const chips = rectsOf(row, s.swatchPairChip);
    expect(chips).toHaveLength(2);
    for (const chip of chips) expect(chip.right).toBeLessThanOrEqual(box.right + 0.5);
  }
});
