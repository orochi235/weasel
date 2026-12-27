import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../styles.less';
import './Specimen.browser.test.less';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { Specimen } from '@weasel-js/labkit';
import { createToastQueue, ToastRegion } from '@weasel-js/ui/components/Toast';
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
    // RadioGroup's row still runs past it.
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

test('fits the PrefsForm in a cell narrower than its column', async () => {
  const { container } = renderWithIcons(
    <div className="lk-specimen-test-track">
      <Specimen />
    </div>,
  );
  await frame();
  const form = container.querySelector('[data-pref-scroll]') as HTMLElement;
  expect(form.clientWidth).toBeLessThan(300);
  expect(form.scrollWidth).toBeLessThanOrEqual(form.clientWidth);
});

test("keeps the timeline's graph lanes inside the height it is given", async () => {
  const { container } = renderWithIcons(
    <div className="lk-specimen-test-wide">
      <Specimen />
    </div>,
  );
  fireEvent.click(screen.getByRole('switch', { name: 'Graph mode' }));
  await frame();
  const box = container.querySelector('.lk-specimen__timeline') as HTMLElement;
  const timeline = box.firstElementChild as HTMLElement;
  const past = timeline.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
  expect(past).toBeLessThanOrEqual(0.5);
});

test("faces the sidebar's border toward the main area in either direction", () => {
  for (const dir of ['ltr', 'rtl']) {
    renderWithIcons(
      <div dir={dir} className="lk-specimen-test-wide">
        <Specimen />
      </div>,
    );
    const sidebar = screen.getByRole('complementary', { name: 'Specimen sidebar' });
    const main = sidebar.previousElementSibling as HTMLElement;
    const css = getComputedStyle(sidebar);
    const mainIsLeft = main.getBoundingClientRect().left < sidebar.getBoundingClientRect().left;
    expect(mainIsLeft, dir).toBe(dir === 'ltr');
    expect([css.borderLeftWidth, css.borderRightWidth], dir).toEqual(
      mainIsLeft ? ['1px', '0px'] : ['0px', '1px'],
    );
    cleanup();
  }
});

test('stops the resize pane at what its box shows, and follows a host narrowed later', async () => {
  const { container } = renderWithIcons(
    <div className="lk-specimen-test-wide">
      <Specimen />
    </div>,
  );
  await frame();
  const handle = screen.getByRole('separator', { name: 'Resize' });
  const pane = container.querySelector('.lk-specimen__pane') as HTMLElement;
  const box = handle.parentElement as HTMLElement;
  const shown = () => {
    const width = pane.getBoundingClientRect().width;
    expect(Number(handle.getAttribute('aria-valuenow'))).toBeCloseTo(width, 0);
    expect(pane.textContent).toBe(`${handle.getAttribute('aria-valuenow')}px`);
    expect(overrun(pane, box)).toBeLessThanOrEqual(0.5);
    return width;
  };
  expect(shown()).toBe(160);
  fireEvent.keyDown(handle, { key: 'End' });
  expect(shown()).toBe(220);
  (container.firstElementChild as HTMLElement).className = 'lk-specimen-test-narrow';
  await expect.poll(() => pane.getBoundingClientRect().width).toBeLessThan(220);
  const narrowed = shown();
  fireEvent.keyDown(handle, { key: 'End' });
  expect(shown()).toBe(narrowed);
});

/** Whether two elements' boxes share any area. */
function overlap(a: Element, b: Element): boolean {
  const p = a.getBoundingClientRect();
  const q = b.getBoundingClientRect();
  return p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;
}

test("shows the demo toast in its own cell, clear of the host app's and another specimen's", async () => {
  const app = createToastQueue();
  const { container } = renderWithIcons(
    <div className="lk-specimen-test-wide">
      <ToastRegion queue={app} />
      <Specimen />
      <Specimen />
    </div>,
  );
  app.add('info', 'From the app', { ttlMs: null });
  for (const button of screen.getAllByRole('button', { name: 'Toast' })) fireEvent.click(button);
  await expect.poll(() => screen.queryAllByText('Saved').length).toBe(2);
  await frame();
  const boxes = [...container.querySelectorAll('.lk-specimen__floating-host')];
  const demos = screen.getAllByText('Saved').map((el) => el.closest('[role="alertdialog"]'));
  const [first, second] = demos as [Element, Element];
  for (const demo of [first, second]) {
    const box = boxes.find((b) => b.contains(demo)) as Element;
    expect(overrun(demo, box)).toBeLessThanOrEqual(0.5);
    demo.scrollIntoView({ block: 'start' });
    const theirs = screen.getByText('From the app').closest('[role="alertdialog"]') as Element;
    expect(overlap(demo, theirs)).toBe(false);
  }
  expect(overlap(first, second)).toBe(false);
});
