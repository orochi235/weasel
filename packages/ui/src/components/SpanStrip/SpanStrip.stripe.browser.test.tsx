import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SpanStrip, SpanStrips, type SpanStripSpan } from '@weasel-js/ui/components/SpanStrip';

// A line box against its segment is layout, which jsdom does not do.

afterEach(cleanup);

const spans: SpanStripSpan[] = [
  { id: 'a', label: 'alpha', ms: 10, start: 0 },
  { id: 'b', label: 'beta', ms: 10, start: 0, track: 1 },
  { id: 'c', label: 'gamma', ms: 10, start: 10, trackSpan: 3 },
  { id: 'd', label: 'delta', ms: 10, start: 0, track: 2 },
];

/** Each segment's height against its live label's line box. */
const heights = (name: string) => [...screen.getByRole('meter', { name }).querySelectorAll<HTMLElement>(':scope > [data-state]')]
  .map((seg) => [seg.getBoundingClientRect().height, seg.firstElementChild!.getBoundingClientRect().height]);

const matches = (name: string) => {
  const all = heights(name);
  expect(all.length).toBeGreaterThan(0);
  for (const [seg, line] of all) expect(line).toBeCloseTo(seg!, 1);
};

describe("a stripe's label", () => {
  for (const boxSizing of ['content-box', 'border-box'] as const) {
    it(`is as tall as its segment in a standalone strip under ${boxSizing}`, () => {
      render(<div style={{ width: 300 }}><SpanStrip aria-label="one" window={{ from: 0, to: 20 }} at={5} spans={[spans[0]!]} /></div>);
      screen.getByRole('meter', { name: 'one' }).style.boxSizing = boxSizing;
      matches('one');
    });

    it(`is as tall as its segment on several tracks under ${boxSizing}`, () => {
      render(<div style={{ width: 300, ['--span-strip-height' as string]: '60px' }}><SpanStrip aria-label="many" window={{ from: 0, to: 20 }} at={5} spans={spans} /></div>);
      screen.getByRole('meter', { name: 'many' }).style.boxSizing = boxSizing;
      matches('many');
    });
  }

  it('is as tall as its segment in a stack', () => {
    render(<div style={{ width: 300 }}><SpanStrips window={{ from: 0, to: 20 }} at={5} rows={[
      { id: 'r', 'aria-label': 'r', spans: [spans[0]!] }, { id: 's', 'aria-label': 's', spans },
    ]} /></div>);
    matches('r');
    matches('s');
  });

  it('keeps the strip as wide as its container gives it', () => {
    render(<div style={{ width: 300 }}><SpanStrip aria-label="w" window={{ from: 0, to: 20 }} at={5} spans={spans} /></div>);
    expect(screen.getByRole('meter', { name: 'w' }).getBoundingClientRect().width).toBeCloseTo(300, 0);
  });
});
