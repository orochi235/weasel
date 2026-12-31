import '@weasel-js/theme/tokens.css';
import { useLayoutEffect, useMemo, useState } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { SceneCanvas, WeaselProvider, placedPagesOf } from '@weasel-js/core';
import { parseColorBytes } from '@weasel-js/paint';
import { viewWorldToScreen, type View } from '@weasel-js/geom';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { ThemeProvider } from '@weasel-js/theme/react';
import { createFirstScene } from '../36-large/document';
import { ICONS } from '../36-large/icons';
import { stoatTheme } from '../31-themes/theme';
import { BACKGROUND_PROGRAM, DOTS, backgroundUniforms, createBackgroundLayer } from './background';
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

/** The background alone at the slider's least spacing, under a view held by the test. */
const FINE = { ...DOTS, spacing: 8 };
const WHITE = '#ffffff';
const BLACK = '#000000';
function FineDots({ view }: { view: View }) {
  const [scene] = useState(createFirstScene);
  const layer = useMemo(() => createBackgroundLayer(backgroundUniforms(WHITE, BLACK, FINE)), []);
  return (
    <WeaselProvider icons={ICONS}>
      <div style={{ width: 400 }}>
        <SceneCanvas
          height={200}
          scene={scene}
          shaders={[BACKGROUND_PROGRAM]}
          layers={{ background: { layer, before: 'scene' } }}
          view={view}
          onViewChange={() => {}}
        />
      </div>
    </WeaselProvider>
  );
}

it('fades the dots to their average coverage where a pixel spans a whole period, however the view pans', async () => {
  // At 10% on a 1x display a pixel spans 10 world units, more than the period of 8; on a denser display the view is
  // zoomed out by its ratio too, so a device pixel spans as much. It is far from the document, so only the background
  // shows.
  const zoom = 0.1 / window.devicePixelRatio;
  const zoomed: View = { x: -20000, y: -20000, scale: { x: zoom, y: zoom } };
  const app = render(<FineDots view={zoomed} />);
  const canvas = app.container.querySelector('canvas')!;
  // The dot's area over its cell's, of black on white.
  const coverage = (Math.PI * FINE.radius * FINE.radius) / (FINE.spacing * FINE.spacing);
  const average = Math.round(255 * (1 - coverage));
  const probes = [0.15, 0.4, 0.65, 0.9].flatMap((fx) => [0.2, 0.5, 0.8].map((fy) => ({ fx, fy })));
  /** The largest distance from that average of any probe, read in the canvas's own pixels. */
  const farthest = () => Math.max(...probes.map(({ fx, fy }) => apart(
    pixelAt(canvas, Math.round(canvas.width * fx), Math.round(canvas.height * fy)).slice(0, 3),
    [average, average, average],
  )));
  await expect.poll(farthest).toBeLessThanOrEqual(3);

  // Panned by less than a period, 3.3 world units across and 2 down.
  app.rerender(<FineDots view={{ ...zoomed, x: zoomed.x + 3.3, y: zoomed.y + 2 }} />);
  await new Promise((done) => setTimeout(done, 100));
  await expect.poll(farthest).toBeLessThanOrEqual(3);
});
