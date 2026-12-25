import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../styles.less';
import './Specimen.browser.test.less';
import { cleanup } from '@testing-library/react';
import { Specimen } from '@weasel-js/labkit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, expect, test } from 'vitest';

afterEach(cleanup);

const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

/** How far `el`'s box runs past `cell`'s on either side, in px. */
function overrun(el: Element, cell: Element): number {
  const a = el.getBoundingClientRect();
  const b = cell.getBoundingClientRect();
  return Math.max(b.left - a.left, a.right - b.right, 0);
}

test('fits a host narrower than one track: the grid and its plots stay inside their cells', async () => {
  const { container } = renderWithIcons(
    <div className="lk-specimen-test-narrow">
      <Specimen />
    </div>,
  );
  await frame();
  for (const grid of container.querySelectorAll<HTMLElement>('.lk-specimen__grid')) {
    // One track, no wider than the room. What a control inside does with a cell that narrow is its own: the
    // RadioGroup's row and the PrefsForm's rail still run past it.
    const tracks = getComputedStyle(grid).gridTemplateColumns.split(' ');
    expect(tracks).toHaveLength(1);
    expect(Number.parseFloat(tracks[0] ?? '')).toBeLessThanOrEqual(grid.clientWidth);
    const page = grid.closest('.lk-specimen') as HTMLElement;
    expect(overrun(grid, page)).toBeLessThanOrEqual(0.5);
  }
  for (const name of ['Plot2D', 'Curve', 'Points']) {
    const plot = container.querySelector(`svg[aria-label="${name}"]`) as SVGSVGElement;
    const cell = plot.closest('.lk-specimen__cell') as HTMLElement;
    expect(overrun(plot, cell), name).toBeLessThanOrEqual(0.5);
    const box = plot.getBoundingClientRect();
    // Scaled as a whole: still twice as wide as it is tall.
    expect(box.width / box.height, name).toBeCloseTo(2, 1);
  }
});

test('draws its plots at their own size in a wide host', async () => {
  const { container } = renderWithIcons(
    <div className="lk-specimen-test-wide">
      <Specimen />
    </div>,
  );
  await frame();
  for (const name of ['Plot2D', 'Curve', 'Points']) {
    const box = (
      container.querySelector(`svg[aria-label="${name}"]`) as SVGSVGElement
    ).getBoundingClientRect();
    expect(box.width, name).toBe(260);
    expect(box.height, name).toBe(130);
  }
  const grid = container.querySelector('.lk-specimen__grid') as HTMLElement;
  expect(getComputedStyle(grid).gridTemplateColumns.split(' ').length).toBeGreaterThan(1);
});
