import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { CSSProperties } from 'react';
import { Plot2D } from '@weasel-js/ui/components/Plot2D';

afterEach(cleanup);

test('grid and axes paint in the color they are given, over the stylesheet default', () => {
  const { container } = render(
    <Plot2D
      width={200}
      height={100}
      grid={{ color: { space: 'srgb', coords: [0, 1, 0] } }}
      axes={{ color: { space: 'srgb', coords: [1, 0, 0] } }}
    />,
  );
  const grid = container.querySelector('[data-plot-element="grid"]')!;
  const axis = container.querySelector('[data-plot-element="axis"]')!;
  expect(getComputedStyle(grid).stroke).toBe('rgb(0, 255, 0)');
  expect(getComputedStyle(axis).stroke).toBe('rgb(255, 0, 0)');
});

test('grid and axes keep the stylesheet default when no color is given', () => {
  const { container } = render(<Plot2D width={200} height={100} grid={{}} />);
  expect(getComputedStyle(container.querySelector('[data-plot-element="grid"]')!).stroke).not.toBe('none');
  expect(getComputedStyle(container.querySelector('[data-plot-element="axis"]')!).stroke).not.toBe('none');
});

test('a press maps back to the plot point under it through a CSS scale on one axis', () => {
  const onPointerDown = vi.fn();
  const { container } = render(<Plot2D width={400} height={200} style={{ transform: 'scaleX(2)' }} onPointerDown={onPointerDown} />);
  const svg = container.querySelector('svg')!;
  const rect = svg.getBoundingClientRect();
  // The plot point (100, 50), drawn twice as wide.
  fireEvent.pointerDown(svg, { clientX: rect.left + 200, clientY: rect.top + 50, pointerId: 1 });
  const { plot } = onPointerDown.mock.calls[0][1];
  expect(plot.x).toBeCloseTo(100, 3);
  expect(plot.y).toBeCloseTo(50, 3);
});

test('plot colors inherit from their wrapper', () => {
  const { container } = render(
    <div style={{ '--plot-bg': 'red', '--plot-axis': 'blue' } as CSSProperties}>
      <Plot2D width={200} height={100} />
    </div>,
  );
  expect(getComputedStyle(container.querySelector('svg')!).backgroundColor).toBe('rgb(255, 0, 0)');
  expect(getComputedStyle(container.querySelector('[data-plot-element="axis"]')!).stroke).toBe('rgb(0, 0, 255)');
});

test.each(['inside', 'outside'] as const)('anchors %s y labels at the physical left edge in RTL', (labels) => {
  const { container } = render(
    <div dir="rtl"><Plot2D width={200} height={100} yRange={[-10, 10]} yTicks={{ labels, gap: 8 }} /></div>,
  );
  const left = container.querySelector('svg')!.getBoundingClientRect().left;
  const ticks = container.querySelectorAll('[data-plot-element="tick-label"][data-axis="y"]');
  expect(ticks.length).toBeGreaterThan(0);
  for (const tick of ticks) {
    const bounds = tick.getBoundingClientRect();
    if (labels === 'outside') expect(bounds.right).toBeLessThan(left);
    else {
      expect(bounds.left).toBeGreaterThan(left);
      const anchor = left + Number(tick.getAttribute('x'));
      if (tick.getAttribute('text-anchor') === 'end') expect(bounds.right).toBeCloseTo(anchor, 0);
      else expect(bounds.left).toBeCloseTo(anchor, 0);
    }
  }
});

test('inert plots keep SVG marks out of sequential and programmatic focus', async () => {
  const view = (inert: boolean) => (
    <>
      <button>Before</button>
      <Plot2D width={200} height={100} inert={inert}>
        <circle tabIndex={0} aria-label="Mark" cx={20} cy={20} r={10} />
      </Plot2D>
      <button>After</button>
    </>
  );
  const { container, getByRole, rerender } = render(view(false));
  const mark = container.querySelector('circle')!;
  const before = getByRole('button', { name: 'Before' });
  before.focus();
  await userEvent.tab();
  expect(document.activeElement).toBe(mark);

  rerender(view(true));
  before.focus();
  mark.focus();
  expect(document.activeElement).toBe(before);
  await userEvent.tab();
  expect(document.activeElement).toBe(getByRole('button', { name: 'After' }));

  rerender(view(false));
  expect(container.querySelector('circle')).toBe(mark);
  mark.focus();
  expect(document.activeElement).toBe(mark);
});
