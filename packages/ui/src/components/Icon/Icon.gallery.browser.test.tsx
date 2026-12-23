import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { AtProofSize } from './Icon.gallery.stories';
import s from './Icon.gallery.stories.module.css';

// Whether a proof fits its pane is layout, which jsdom does not do.

beforeEach(async () => {
  await page.viewport(320, 640);
});

afterEach(cleanup);

it('fits a proof-size glyph in a 320px pane with the workshop’s padding', () => {
  const story = AtProofSize.render?.({} as never, {} as never) as ReactElement;
  const { container } = render(<div style={{ width: 320 - 2 * 16 }}>{story}</div>);
  const sheets = [...container.querySelectorAll<HTMLElement>(`.${s.sheet}`)];
  expect(sheets.length).toBeGreaterThan(0);
  for (const sheet of sheets) expect(sheet.scrollWidth).toBeLessThanOrEqual(sheet.clientWidth);
});
