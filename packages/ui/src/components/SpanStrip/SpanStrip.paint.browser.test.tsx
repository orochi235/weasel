import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { Button } from 'react-aria-components';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { SpanStrip, type SpanStripSpan } from '@weasel-js/ui/components/SpanStrip';

// Which box paints on top is layout, which jsdom does not do. Hit testing follows paint order, so the fills take
// pointer events here only to be found by it.

let sheet: HTMLStyleElement;
beforeEach(() => {
  sheet = document.createElement('style');
  sheet.textContent = '[data-fill] { pointer-events: auto !important; }';
  document.head.append(sheet);
});
afterEach(() => { cleanup(); sheet.remove(); });

const strip = () => screen.getByRole('meter', { name: 's' });
const topAt = (x: number) => {
  const box = strip().getBoundingClientRect();
  return document.elementFromPoint(box.left + strip().clientLeft + x, box.top + box.height / 2);
};

describe('a later span over an earlier played one', () => {
  for (const later of [{ state: 'pending' as const }, { state: 'done' as const, fill: 0 }, { state: 'active' as const, fill: 0.5 }]) {
    it(`paints wholly above it, ${later.state} with fill ${later.fill ?? 'default'}`, () => {
      const spans: SpanStripSpan[] = [
        { id: 'red', label: 'red', start: 0, ms: 1000, state: 'done', color: 'red' },
        { id: 'blue', label: 'blue', start: 300, ms: 500, color: 'blue', ...later },
      ];
      render(<div style={{ width: 1002 }}><SpanStrip aria-label="s" window={{ from: 0, to: 1000 }} at={900} spans={spans} /></div>);
      for (const x of [350, 550, 750]) expect(topAt(x)?.closest('[data-state]')?.getAttribute('title'), `at ${x}`).toBe('blue');
      expect(topAt(100)?.closest('[data-state]')?.getAttribute('title')).toBe('red');
      expect(topAt(100)?.closest('[data-fill]')).not.toBeNull();
    });
  }
});

describe('a focused control left of the playhead', () => {
  it('shows above the fill, in the fill ink, with the copy stepped aside and the fill still drawn', async () => {
    const spans: SpanStripSpan[] = [{ id: 'a', label: 'a', ms: 10, state: 'done', color: 'black', content: <Button>Details</Button> }];
    render(<div style={{ width: 400 }}><button type="button">before</button><SpanStrip aria-label="s" window={{ from: 0, to: 10 }} at={8} spans={spans} /></div>);
    screen.getByRole('button', { name: 'before' }).focus();
    await userEvent.tab();
    const button = screen.getByRole('button', { name: 'Details' });
    expect(document.activeElement).toBe(button);
    const segment = button.closest<HTMLElement>('[data-state]')!;
    const live = segment.firstElementChild as HTMLElement;
    const fill = segment.querySelector<HTMLElement>('[data-fill]')!;
    expect(getComputedStyle(fill.firstElementChild!).visibility).toBe('hidden');
    expect(getComputedStyle(fill).backgroundColor).toBe('rgb(0, 0, 0)');
    expect(getComputedStyle(live).color).toBe(getComputedStyle(fill).color);
    expect(getComputedStyle(live).color).not.toBe(getComputedStyle(segment).color);
    const r = button.getBoundingClientRect();
    expect(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)).toBe(button);
    button.blur();
    expect(getComputedStyle(fill.firstElementChild!).visibility).toBe('visible');
  });

  it("takes the track's ink where the span is not played", async () => {
    const spans: SpanStripSpan[] = [{ id: 'a', label: 'a', ms: 10, state: 'done', color: 'black', content: <Button>Details</Button> }, { id: 'b', label: 'b', ms: 10 }];
    render(<div style={{ width: 400 }}><button type="button">before</button><SpanStrip aria-label="s" window={{ from: 0, to: 20 }} at={0} spans={spans} /></div>);
    screen.getByRole('button', { name: 'before' }).focus();
    await userEvent.tab();
    const segment = screen.getByRole('button', { name: 'Details' }).closest('[data-state]')!;
    const live = segment.firstElementChild!;
    expect(getComputedStyle(live).color).toBe(getComputedStyle(segment).color);
    expect(getComputedStyle(live).color).not.toBe(getComputedStyle(segment.querySelector('[data-fill]')!).color);
    expect(getComputedStyle(segment.querySelector('[data-fill]')!.firstElementChild!).visibility).toBe('hidden');
  });
});
