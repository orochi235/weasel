import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SpanStrip, SpanStrips } from '@weasel-js/ui/components/SpanStrip';

// Where boxes land and what color resolves to are layout and computed style, which jsdom does not do.

afterEach(cleanup);

const strip = (name: string) => screen.getByRole('meter', { name });
/** The x of `el`'s center from the inside of `of`'s left border. */
const centerIn = (of: HTMLElement, el: Element) => {
  const r = el.getBoundingClientRect();
  return r.left + r.width / 2 - of.getBoundingClientRect().left - of.clientLeft;
};

describe('a span', () => {
  it('paints no wider than its share of the strip, and paints nothing with no length', () => {
    const spans = [
      { id: 'a', label: 'alpha', ms: 1, start: 0 }, { id: 'b', label: 'beta', ms: 0, start: 10 }, { id: 'c', label: 'c', ms: 89, start: 11 },
    ];
    render(<div style={{ width: 302 }}><SpanStrip aria-label="s" window={{ from: 0, to: 100 }} at={100} spans={spans} /></div>);
    const [a, b] = [...strip('s').querySelectorAll(':scope > [data-state]')].map((el) => el.getBoundingClientRect().width);
    expect(a).toBeCloseTo(3, 0);
    expect(b).toBeCloseTo(0, 0);
  });

  it('is inked black or white where played, even on a gray right at the switch', () => {
    const spans = [{ id: 'g', label: 'gray', ms: 10, state: 'done' as const, color: 'oklch(56.35% 0 0)' }];
    render(<SpanStrip aria-label="g" window={{ from: 0, to: 10 }} at={10} spans={spans} />);
    const filled = strip('g').querySelector('[data-state] > [data-fill]')!;
    const color = getComputedStyle(filled).color;
    expect(color, color).toMatch(/^(rgb\((0, 0, 0|255, 255, 255)\)|oklch\((0|1) 0 0\))$/);
  });
});

describe('in a right-to-left page', () => {
  it('centers the playhead and each seam on their time', () => {
    const spans = [{ id: 'a', label: 'a', ms: 50, state: 'done' as const }, { id: 'b', label: 'b', ms: 50 }];
    render(<div dir="rtl" style={{ width: 402 }}><SpanStrip aria-label="s" window={{ from: 0, to: 100 }} at={25} spans={spans} /></div>);
    const marks = [...strip('s').children].filter((el) => el.tagName === 'SPAN' && el.getAttribute('aria-hidden') === 'true');
    expect(marks).toHaveLength(2);
    expect(centerIn(strip('s'), marks[0]!)).toBeCloseTo(200, 0);
    expect(centerIn(strip('s'), marks[1]!)).toBeCloseTo(100, 0);
  });

  it("centers a stack's playhead on its time", () => {
    render(<div dir="rtl"><SpanStrips window={{ from: 0, to: 10 }} at={5} rows={[{ id: 'r', 'aria-label': 'r', spans: [{ id: 'a', label: 'a', ms: 10 }] }]} /></div>);
    const head = screen.getByRole('list').nextElementSibling!;
    expect(getComputedStyle(head, '::before').marginLeft).toBe('-1px');
  });

  it("runs a narrow open span's label on toward the strip's end", () => {
    const spans = [
      { id: 'x', label: 'first', ms: 4, start: 0, state: 'done' as const },
      { id: 'y', label: 'a long label on a short open span', ms: 4, start: 4, state: 'done' as const },
    ];
    render(<div dir="rtl" style={{ width: 402 }}><SpanStrip aria-label="s" window={{ from: 0, to: 400 }} at={400} spans={spans} /></div>);
    const open = strip('s').querySelector<HTMLElement>(':scope > [data-open]')!;
    const label = open.firstElementChild!.getBoundingClientRect();
    expect(label.width).toBeGreaterThan(open.getBoundingClientRect().width);
    expect(label.left).toBeCloseTo(open.getBoundingClientRect().left, 0);
  });
});

describe('a stack', () => {
  it('overlaps neighboring rows by exactly their one shared border line', () => {
    const rows = ['a', 'b', 'c'].map((id) => ({ id, 'aria-label': id, spans: [{ id: `${id}1`, label: id, ms: 10 }] }));
    render(<SpanStrips window={{ from: 0, to: 10 }} rows={rows} />);
    const [a, b, c] = ['a', 'b', 'c'].map((name) => strip(name).getBoundingClientRect());
    expect(b!.top - a!.bottom).toBeCloseTo(-1, 2);
    expect(c!.top - b!.bottom).toBeCloseTo(-1, 2);
  });

  it('keeps room for its strips beside a lead too long for it', () => {
    const lead = 'a task name far too long to sit beside its strip in a dock this narrow';
    render(<div style={{ width: 240 }}><SpanStrips window={{ from: 0, to: 10 }} rows={[{ id: 'r', 'aria-label': 'r', lead, spans: [{ id: 'a', label: 'a', ms: 10 }] }]} /></div>);
    expect(strip('r').getBoundingClientRect().width).toBeGreaterThan(120);
  });
});

it('aligns the stack playhead and ruler with both strip edges', async () => {
  const window = { from: 0, to: 1000 };
  const ruler = { steps: [100], format: String };
  const rows = [{ id: 'r', 'aria-label': 'r', spans: [{ id: 'a', label: 'a', ms: 1000 }] }];
  const stack = (at: number) => <div style={{ width: 800 }}><SpanStrips window={window} ruler={ruler} rows={rows} at={at} /></div>;
  const { container, rerender } = render(stack(0));
  await expect.poll(() => container.querySelector('[data-tick-at="0"]')).not.toBeNull();
  const head = screen.getByRole('list').nextElementSibling!;
  const headX = () => head.getBoundingClientRect().left + parseFloat(getComputedStyle(head, '::before').left);
  const lane = strip('r');
  const left = lane.getBoundingClientRect().left + lane.clientLeft;
  const right = left + lane.clientWidth;
  expect(headX()).toBeCloseTo(left, 1);
  expect(container.querySelector('[data-tick-at="0"]')!.getBoundingClientRect().left).toBeCloseTo(left, 1);
  rerender(stack(1000));
  expect(headX()).toBeCloseTo(right, 1);
  const end = container.querySelector('[data-tick-at="1000"]')!;
  expect(end.getBoundingClientRect().right).toBeCloseTo(right, 1);
  const label = end.firstElementChild!;
  expect(label.textContent).toBe('1000');
  expect(label.getBoundingClientRect().left).toBeGreaterThan(left);
  expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(right);
});

it('hangs a tick label inward when its line is just short of the ruler end', async () => {
  const rows = [{ id: 'r', 'aria-label': 'r', spans: [{ id: 'a', label: 'a', ms: 1000 }] }];
  const { container } = render(
    <div style={{ width: 320 }}>
      <SpanStrips window={{ from: 0, to: 1000 }} ruler={{ steps: [1000], origin: 990, format: String }} rows={rows} />
    </div>,
  );
  const tick = () => container.querySelector<HTMLElement>('[data-tick-at="990"]');
  await expect.poll(() => tick()?.dataset.side).toBe('end');
  const label = tick()!.firstElementChild!;
  expect(label).not.toHaveAttribute('data-crowded');
  expect(label.getBoundingClientRect().right).toBeLessThan(tick()!.parentElement!.getBoundingClientRect().right);
});
