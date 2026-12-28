import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Bar, type BarProps } from '@weasel-js/ui/components/Bar';

// Which cells share a wrapped line is layout, which jsdom does not do.

afterEach(cleanup);

const frames = async (n = 3) => {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
};

const SIZES = [50, 30, 50, 44, 62, 20, 50];
const HOSTS = [65, 78, 90, 118, 140, 171, 230, 600];

/** What the bar draws on each of its lines, first to last: `|` for a divider, and the cells by their place. */
function lines(down: boolean, shown: (el: Element) => boolean): string[] {
  const bar = screen.getByRole('toolbar');
  const on = getComputedStyle(bar).direction === 'rtl' ? -1 : 1;
  const byLine = new Map<number, [number, string][]>();
  let cell = 0;
  for (const el of bar.querySelectorAll<HTMLElement>(':scope > [data-bar-item]')) {
    const name = el.getAttribute('role') === 'separator' ? '|' : String(cell++);
    if (!shown(el)) continue;
    const line = down ? el.offsetLeft + el.offsetWidth / 2 : el.offsetTop + el.offsetHeight / 2;
    byLine.set(line, [...(byLine.get(line) ?? []), [down ? el.offsetTop : on * el.offsetLeft, name]]);
  }
  return [...byLine].sort(([a], [b]) => a - b).map(([, cells]) => cells.sort(([a], [b]) => a - b).map(([, name]) => name).join(''));
}
/** Where each line's first cell starts. */
function starts(bar: Element, down: boolean): number[] {
  const at = new Map<number, number>();
  const rtl = getComputedStyle(bar).direction === 'rtl';
  for (const el of bar.querySelectorAll<HTMLElement>(':scope > [data-bar-item]:not([role="separator"])')) {
    const line = down ? el.offsetLeft : el.offsetTop;
    const start = down ? el.offsetTop : rtl ? -el.offsetLeft - el.offsetWidth : el.offsetLeft;
    at.set(line, Math.min(at.get(line) ?? Number.POSITIVE_INFINITY, start));
  }
  return [...at.values()];
}
const visible = (el: Element) => getComputedStyle(el).visibility === 'visible';

it.each<[string, Partial<BarProps>, string]>([
  ['across', {}, ''],
  ['across, framed', { framed: true }, ''],
  ['across, read right to left', { rootAttrs: { dir: 'rtl' } }, ''],
  ['across, under a turned ancestor', {}, 'rotate(90deg)'],
  ['down', { orientation: 'vertical' }, ''],
  ['down, segmented', { orientation: 'vertical', framed: 'segmented' }, ''],
])('a divided bar wrapping %s draws no divider at either end of a line, as it narrows and widens', async (_, props, transform) => {
  const down = props.orientation === 'vertical';
  const at = (size: number) => (
    <div style={{ ...(down ? { display: 'flex', blockSize: size, inlineSize: 600 } : { inlineSize: size }), transform }}>
      <Bar label="Tools" wrap divided {...props}>
        {SIZES.map((length, i) => <span key={i} style={{ display: 'block', ...(down ? { width: 20, height: length } : { width: length, height: 20 }) }} />)}
      </Bar>
    </div>
  );
  const { rerender } = render(at(HOSTS[0]!));
  let wrapped = 0;
  for (const size of [...HOSTS, ...[...HOSTS].reverse()]) {
    rerender(at(size));
    await frames();
    const drawn = lines(down, visible);
    if (drawn.length > 1) wrapped++;
    for (const line of drawn) expect(line, `${size}px: ${drawn.join(' / ')}`).toMatch(/^\d(\|\d)*$/);
    expect(drawn.join('').replaceAll('|', '')).toBe('0123456');
    // Hidden or not, a divider moves no cell: each line starts at the bar's own start.
    const bar = screen.getByRole('toolbar');
    expect(new Set(starts(bar, down)).size, `${size}px`).toBe(1);
    // Nothing to scroll to but a cell longer than the bar's inside.
    const { paddingLeft, paddingRight } = getComputedStyle(bar);
    if (!down && bar.clientWidth - Number.parseFloat(paddingLeft) - Number.parseFloat(paddingRight) >= Math.max(...SIZES)) expect(bar.scrollWidth, `${size}px`).toBe(bar.clientWidth);
  }
  expect(wrapped).toBeGreaterThan(down ? 1 : 5);
});

it('lays a divided line that does not wrap out as one that cannot', async () => {
  const lefts = async (wrap: boolean) => {
    render(<Bar label="Tools" divided wrap={wrap}>{SIZES.map((width, i) => <span key={i} style={{ width, height: 20 }} />)}</Bar>);
    await frames();
    const found = Array.from(screen.getByRole('toolbar').querySelectorAll<HTMLElement>(':scope > [data-bar-item]'), (el) => el.offsetLeft);
    cleanup();
    return found;
  };
  expect(await lefts(true)).toEqual(await lefts(false));
});
