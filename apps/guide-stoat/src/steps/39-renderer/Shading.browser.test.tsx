import '@weasel-js/theme/tokens.css';
import { useLayoutEffect } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { parseColorBytes, placedPagesOf, viewWorldToScreen } from '@weasel-js/core';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { ThemeProvider } from '@weasel-js/theme/react';
import { createFirstScene } from '../36-large/document';
import { stoatTheme } from '../31-themes/theme';
import { START, Shading, useShadingColors, type ShadingColors } from './Shading';

type At = { x: number; y: number };

/** World points on the background, at the dots' opening spacing of 24 and clear of the page's shadow: the center of
 *  a dot, and a point midway between four dots. */
const ON_DOT = { x: 240, y: -24 };
const BETWEEN_DOTS = { x: 252, y: -12 };
/** The first page: from (0, 0), 600 by 300. */
const PAGE = placedPagesOf(createFirstScene())[0];

beforeAll(async () => {
  await page.viewport(1200, 900);
});
afterEach(cleanup);

/** The red, green, and blue bytes of the canvas pixel under a world point, as the view the example opens at maps it. */
function rgbAt(canvas: HTMLCanvasElement, world: At): number[] {
  const at = viewWorldToScreen(START, world);
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  return pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr)).slice(0, 3);
}

/** The red, green, and blue bytes of a CSS color. */
const rgbOf = (color: string): number[] => parseColorBytes(color).slice(0, 3);

/** How far apart two colors are, as their largest difference in any channel. */
const apart = (a: number[], b: number[]): number => Math.max(...a.map((c, i) => Math.abs(c - b[i])));

function Probe({ onColors }: { onColors: (colors: ShadingColors) => void }) {
  const colors = useShadingColors();
  useLayoutEffect(() => { onColors(colors); }, [colors, onColors]);
  return null;
}

/** The colors the example reads from its theme, read the same way under the same theme and mode. */
function themeColors(): ShadingColors {
  const read: { colors?: ShadingColors } = {};
  const probe = render(
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }}>
      <Probe onColors={(colors) => { read.colors = colors; }} />
    </ThemeProvider>,
  );
  probe.unmount();
  if (!read.colors) throw new Error('the theme answered no colors');
  return read.colors;
}

/** The example, once its background has painted, with its canvas and the theme's colors. */
async function mount() {
  const colors = themeColors();
  const app = render(<Shading />);
  const canvas = app.getByRole('region', { name: 'Document' }).querySelector('canvas')!;
  await expect.poll(() => apart(rgbAt(canvas, BETWEEN_DOTS), rgbOf(colors.ground))).toBeLessThanOrEqual(1);
  return { canvas, ground: rgbOf(colors.ground), dot: rgbOf(colors.dot) };
}

it('draws the background in the colors its uniforms carry, a dot at each multiple of the spacing', async () => {
  const { canvas, dot } = await mount();
  expect(apart(rgbAt(canvas, ON_DOT), dot)).toBeLessThanOrEqual(1);
});

it('casts the page shadow below and to the right, and none above or to the left', async () => {
  const { canvas, ground } = await mount();
  // Three units past the right edge and the bottom edge, on the background between dots.
  const right = { x: PAGE.x + PAGE.width + 3, y: PAGE.y + PAGE.height / 2 };
  const below = { x: PAGE.x + PAGE.width / 2, y: PAGE.y + PAGE.height + 3 };
  // Ten units past the left edge and the top edge: farther than the falloff reaches against the offset.
  const left = { x: PAGE.x - 10, y: PAGE.y + PAGE.height / 2 };
  const above = { x: PAGE.x + PAGE.width / 2, y: PAGE.y - 10 };
  const darker = (at: At) => Math.min(...rgbAt(canvas, at).map((c, i) => ground[i] - c));

  await expect.poll(() => darker(right)).toBeGreaterThanOrEqual(8);
  await expect.poll(() => darker(below)).toBeGreaterThanOrEqual(8);
  expect(apart(rgbAt(canvas, left), ground)).toBeLessThanOrEqual(1);
  expect(apart(rgbAt(canvas, above), ground)).toBeLessThanOrEqual(1);
});
