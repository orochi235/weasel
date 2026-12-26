import '@weasel-js/theme/tokens.css';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { TileStacks } from '@weasel-js/ui/components/IsoTile';

afterEach(cleanup);

/** The top of a label's em box: its baseline less its font size, in the SVG's units. */
const emTop = (el: SVGTextElement): number => el.y.baseVal[0]!.value - parseFloat(getComputedStyle(el).fontSize);

test.each([
  ['ltr', 'three left'],
  ['rtl', 'three left'],
  ['ltr', 'بقي ثلاثة'],
  ['rtl', 'بقي ثلاثة'],
])('in a %s page, the trailing label "%s" sits in the room past the last column', (dir, trailing) => {
  const { container } = render(
    <div dir={dir}><TileStacks aria-label="stacks" columns={[[{ key: 'a' }], [{ key: 'b' }]]} trailing={trailing} /></div>,
  );
  const label = [...container.querySelectorAll('text')].find((t) => t.textContent === trailing)!;
  const box = label.getBBox();
  expect(box.x).toBeGreaterThanOrEqual(2 * 38);
  expect(box.x + box.width).toBeLessThanOrEqual(container.querySelector('svg')!.viewBox.baseVal.width);
});

test('column numbers stay under the axis when their font grows', async () => {
  const { container } = render(<TileStacks aria-label="stacks" columns={[[{ key: 'a' }], [{ key: 'b' }]]} span={10} />);
  container.style.setProperty('--wzl-font-size-2xs', '30px');
  const svg = container.querySelector('svg')!;
  const axis = Number(svg.querySelector('line')!.getAttribute('y1'));
  await waitFor(() => {
    for (const el of svg.querySelectorAll('text')) expect(emTop(el)).toBeGreaterThanOrEqual(axis);
  });
});
