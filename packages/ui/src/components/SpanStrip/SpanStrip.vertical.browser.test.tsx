import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SpanStrip, SpanStrips } from '@weasel-js/ui/components/SpanStrip';

// Box sizes across writing modes are layout, which jsdom does not do.

afterEach(cleanup);

const vertical = { writingMode: 'vertical-rl', width: 300, height: 200 } as const;
const spans = [{ id: 'a', label: 'alpha', ms: 5, state: 'done' as const }, { id: 'b', label: 'beta', ms: 5 }];

describe('in a vertical page', () => {
  it('runs a strip across its container, its playhead down the strip at its time', () => {
    render(<div style={vertical}><SpanStrip aria-label="s" window={{ from: 0, to: 10 }} at={5} spans={spans} /></div>);
    const strip = screen.getByRole('meter', { name: 's' });
    expect(getComputedStyle(strip).writingMode).toBe('horizontal-tb');
    const box = strip.getBoundingClientRect();
    expect(box.width).toBeCloseTo(300, 0);
    const head = [...strip.children].at(-1)!.getBoundingClientRect();
    expect(head.height).toBeCloseTo(strip.clientHeight, 0);
    expect(head.left + head.width / 2 - box.left - strip.clientLeft).toBeCloseTo(strip.clientWidth / 2, 0);
    const [a, b] = [...strip.querySelectorAll(':scope > [data-state]')].map((el) => el.getBoundingClientRect());
    expect(a!.top).toBeCloseTo(b!.top, 1);
    expect(b!.left).toBeGreaterThan(a!.left);
  });

  it("lays a stack's rows top to bottom, with one playhead down all of them", () => {
    const rows = ['r', 's'].map((id) => ({ id, 'aria-label': id, lead: id, spans }));
    render(<div style={vertical}><SpanStrips window={{ from: 0, to: 10 }} at={5} rows={rows} /></div>);
    const [r, s] = ['r', 's'].map((name) => screen.getByRole('meter', { name }).getBoundingClientRect());
    expect(s!.top - r!.bottom).toBeCloseTo(-1, 1);
    expect(s!.left).toBeCloseTo(r!.left, 1);
    expect(r!.width).toBeGreaterThan(100);
    const head = screen.getByRole('list').nextElementSibling!;
    expect(parseFloat(getComputedStyle(head, '::before').height)).toBeGreaterThan(s!.bottom - r!.top);
  });
});
