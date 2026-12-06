import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SpanStrip } from '@weasel-js/ui/components/SpanStrip';

// Where boxes land and what color resolves to are layout and computed style, which jsdom does not do.

afterEach(cleanup);

const strip = (name: string) => screen.getByRole('meter', { name });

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
    const filled = strip('g').querySelector('[aria-hidden] > [data-state]')!;
    const color = getComputedStyle(filled).color;
    expect(color, color).toMatch(/^(rgb\((0, 0, 0|255, 255, 255)\)|oklch\((0|1) 0 0\))$/);
  });
});

describe('in a right-to-left page', () => {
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
