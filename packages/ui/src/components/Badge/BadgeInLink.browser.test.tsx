import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, test } from 'vitest';
import { Badge } from '@weasel-js/ui/components/Badge';
import s from './BadgeInLink.browser.test.module.css';

afterEach(cleanup);

async function pixelsOf(el: Element): Promise<ImageData> {
  const img = new Image();
  img.src = `data:image/png;base64,${await page.screenshot({ element: el, save: false })}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

/** How many pixels in columns [x0, x1) of `img` are the underline's red. */
function redIn(img: ImageData, x0: number, x1: number): number {
  let n = 0;
  for (let y = 0; y < img.height; y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(img.width, Math.ceil(x1)); x++) {
      const i = (y * img.width + x) * 4;
      if (img.data[i]! > 200 && img.data[i + 1]! < 60 && img.data[i + 2]! < 60) n++;
    }
  }
  return n;
}

describe('a badge inside an underlined link', () => {
  for (const shape of ['pill', 'plain'] as const) {
    test(`${shape}: the link's underline stops at the badge`, async () => {
      const { getByTestId } = render(
        <a href="#x" className={s.link} data-testid="link">
          before <Badge data-testid="badge" shape={shape}>label</Badge> after
        </a>,
      );
      await document.fonts.ready;
      const link = getByTestId('link');
      const badge = getByTestId('badge').getBoundingClientRect();
      const box = link.getBoundingClientRect();
      const img = await pixelsOf(link);
      const dpr = img.width / box.width;
      const left = (badge.left - box.left) * dpr;
      const right = (badge.right - box.left) * dpr;
      expect(redIn(img, 0, left)).toBeGreaterThan(0);
      // A device pixel in from each edge, past any antialiased seam.
      expect(redIn(img, left + dpr, right - dpr)).toBe(0);
    });
  }
});

describe('decoration inside a badge', () => {
  const line = (el: Element) => getComputedStyle(el).textDecorationLine;

  test('a caller\'s <s> and <u> keep their lines', () => {
    const { getByTestId } = render(
      <Badge>
        <s data-testid="s">old</s> <u data-testid="u">new</u>
      </Badge>,
    );
    expect(line(getByTestId('s'))).toBe('line-through');
    expect(line(getByTestId('u'))).toBe('underline');
  });

  test('a link in the label, and a removable badge\'s link label, have none', () => {
    const { getByTestId, getByRole } = render(
      <>
        <Badge>
          <a href="#in" data-testid="inner">in</a>
        </Badge>
        <Badge href="#x" onRemove={() => {}}>
          link
        </Badge>
      </>,
    );
    expect(line(getByTestId('inner'))).toBe('none');
    expect(line(getByRole('link', { name: 'link' }))).toBe('none');
  });
});
