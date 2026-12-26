import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { TileShelf } from '@weasel-js/ui/components/IsoTile';

afterEach(cleanup);

/** The top of a label's em box: its baseline less its font size, in the SVG's units. */
const emTop = (el: SVGTextElement): number => el.y.baseVal[0]!.value - parseFloat(getComputedStyle(el).fontSize);

const shelf = (labels: string[]) => (
  <TileShelf aria-label="shelf" groups={labels.map((label, i) => ({ key: `${i}`, label, items: [{ key: `t${i}` }] }))} />
);

/** Each label's drawn left and right edges, in the shelf's units, and the shelf's width. */
function drawn(root: HTMLElement) {
  const labels = [...root.querySelectorAll('text')].map((el) => {
    // Not `getBBox`, whose box Linux grows to whole units on either side.
    const last = el.getNumberOfChars() - 1;
    return { left: el.getStartPositionOfChar(0).x, right: el.getEndPositionOfChar(last).x };
  });
  return { labels, width: root.querySelector('svg')!.viewBox.baseVal.width };
}

function expectApart(root: HTMLElement): void {
  const { labels, width } = drawn(root);
  for (const [i, { left, right }] of labels.entries()) {
    expect(left).toBeGreaterThanOrEqual((labels[i - 1]?.right ?? -0.5) + (i ? 13.5 : 0));
    expect(right).toBeLessThanOrEqual(width + 0.5);
  }
}

test.each([
  ['wide capitals', ['WWWWMMMMWWWW', 'MMMMWWWWMMMM', 'WMWMWMWMWMWM']],
  ['CJK', ['完了した項目の一覧', '保留中の項目の一覧', '未着手の項目']],
])('labels of %s over one-tile groups stay a group gap apart and inside the shelf', async (_, labels) => {
  const { container, rerender } = render(shelf(['a', 'b', 'c']));
  await document.fonts.ready;
  rerender(shelf(labels));
  expectApart(container);
});

test('labels make room again when their font grows', async () => {
  const { container } = render(shelf(['pending', 'blocked', 'done']));
  await document.fonts.ready;
  const before = drawn(container).width;
  container.style.setProperty('--wzl-font-size-2xs', '30px');
  await waitFor(() => expect(drawn(container).width).toBeGreaterThan(before * 2));
  expectApart(container);
  // The label row grows too: every label's em box, which holds its capitals, starts below the board the tiles stand
  // on. Not its glyph cell, whose ascent the web font pads past the capitals.
  const board = Number(container.querySelector('line')!.getAttribute('y1'));
  await waitFor(() => {
    for (const el of container.querySelectorAll('text')) expect(emTop(el)).toBeGreaterThanOrEqual(board);
  });
});
