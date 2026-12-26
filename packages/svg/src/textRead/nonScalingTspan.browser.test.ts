/** Whose `vector-effect` pins the stroke of a `<tspan>`'s letters, as Chromium draws a scaled text and as the reader takes it. */
import { describe, expect, it } from 'vitest';
import { parseSvg, type SvgTextNode } from '@weasel-js/svg';

const W = 240;
const H = 160;
const PIN = 'vector-effect="non-scaling-stroke"';
const text = (own: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <text x="4" y="30" font-size="30" font-family="sans-serif" fill="none" stroke="black" stroke-width="1" transform="scale(4)" ${own}>${body}</text></svg>`;

/** How much ink the browser lays down for `svg`, in pixels. */
async function ink(svg: string): Promise<number> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, W, H);
  return ctx.getImageData(0, 0, W, H).data.reduce((sum, v, i) => (i % 4 === 3 ? sum + v / 255 : sum), 0);
}

/** Whether the reader pins the stroke of `svg`'s letters to pixels. */
function readsPinned(svg: string): boolean {
  const node = parseSvg(svg).nodes[0] as SvgTextNode;
  return typeof (node.runs?.[0]?.stroke ?? node.stroke)?.width === 'object';
}

describe("a <tspan>'s stroke under a scaled text", () => {
  it.each([
    ['the text pinned, holding the letters', text(PIN, 'Hi'), true],
    ['the text pinned, the tspan plain', text(PIN, '<tspan>Hi</tspan>'), false],
    ['both pinned', text(PIN, `<tspan ${PIN}>Hi</tspan>`), true],
    ['the tspan pinned', text('', `<tspan ${PIN}>Hi</tspan>`), true],
    ['an outer tspan pinned', text('', `<tspan ${PIN}><tspan>Hi</tspan></tspan>`), false],
  ])('is pinned by the element holding the letters alone: %s', async (_, svg, pinned) => {
    const [drawn, scaled] = await Promise.all([ink(svg), ink(text('', 'Hi'))]);
    // Pinned, the outline is a quarter as wide.
    expect(drawn < scaled / 2).toBe(pinned);
    expect(readsPinned(svg)).toBe(pinned);
  });
});
