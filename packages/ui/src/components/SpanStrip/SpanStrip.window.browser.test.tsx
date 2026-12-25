import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { Button } from 'react-aria-components';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { SpanStrip, type SpanStripSpan } from '@weasel-js/ui/components/SpanStrip';

// What focus scrolls and where text lands are layout, which jsdom does not do.

afterEach(cleanup);

const strip = () => screen.getByRole('meter', { name: 's' });
const textRect = (el: Element) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect();
};

describe('a span the window cuts', () => {
  for (const follower of [false, true]) {
    it(`starts its label inside the window when it began before it${follower ? ', with a span after it' : ''}`, () => {
      const spans: SpanStripSpan[] = [{ id: 'r', label: 'Review', ms: 60_000, start: 0, state: 'done' }];
      if (follower) spans.push({ id: 'n', label: 'Next', ms: 10_000, state: 'done' });
      const to = follower ? 70_000 : 60_000;
      render(<div style={{ width: 400 }}><SpanStrip aria-label="s" window={{ from: 30_000, to }} at={45_000} spans={spans} /></div>);
      const box = strip().getBoundingClientRect();
      const segment = strip().querySelector('[title="Review"]')!;
      const [live, played] = [segment.firstElementChild!, segment.querySelector('[data-fill] > *')!].map(textRect);
      expect(live!.width).toBeGreaterThan(0);
      expect(live!.left).toBeGreaterThanOrEqual(box.left);
      expect(live!.right).toBeLessThanOrEqual(box.right);
      expect(played!.left).toBeCloseTo(live!.left, 1);
      expect(played!.top).toBeCloseTo(live!.top, 1);
    });
  }
});

describe('a control in a span outside the window', () => {
  const details = (id: string, start: number, ms: number): SpanStripSpan => ({ id, label: id, start, ms, content: <Button>{`Details ${id}`}</Button> });

  it('is skipped by Tab, and the strip never scrolls', async () => {
    render(<div style={{ width: 300 }}>
      <button type="button">before</button>
      <SpanStrip aria-label="s" window={{ from: 0, to: 10 }} at={5} spans={[details('in', 0, 5), details('out', 10.5, 5)]} />
      <button type="button">after</button>
    </div>);
    screen.getByRole('button', { name: 'before' }).focus();
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe('Details in');
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe('after');
    expect(strip().scrollLeft).toBe(0);
  });

  it('does not scroll the strip when its control lies past the edge of a partly shown span', async () => {
    const wide: SpanStripSpan = { id: 'part', label: 'part', start: 9, ms: 10, content: <><span style={{ display: 'inline-block', width: 200 }} /><Button>far</Button></> };
    render(<div style={{ width: 300 }}><SpanStrip aria-label="s" window={{ from: 0, to: 10 }} at={5} spans={[wide]} /></div>);
    const segment = strip().querySelector<HTMLElement>('[title="part"]')!;
    const left = segment.getBoundingClientRect().left;
    screen.getByRole('button', { name: 'far' }).focus();
    expect(strip().scrollLeft).toBe(0);
    expect(segment.firstElementChild!.scrollLeft).toBe(0);
    expect(segment.getBoundingClientRect().left).toBeCloseTo(left, 1);
  });

  it('lets go of focus when its span leaves the window, without moving the strip', async () => {
    const spans = [details('a', 0, 5), details('b', 5, 5)];
    const { rerender } = render(<div style={{ width: 300 }}><SpanStrip aria-label="s" window={{ from: 0, to: 10 }} at={5} spans={spans} /></div>);
    screen.getByRole('button', { name: 'Details b' }).focus();
    rerender(<div style={{ width: 300 }}><SpanStrip aria-label="s" window={{ from: 0, to: 5 }} at={5} spans={spans} /></div>);
    await expect.poll(() => document.activeElement?.textContent).not.toBe('Details b');
    expect(strip().scrollLeft).toBe(0);
    expect(strip().querySelector<HTMLElement>('[title="a"]')!.getBoundingClientRect().left).toBeCloseTo(strip().getBoundingClientRect().left + strip().clientLeft, 1);
  });
});
