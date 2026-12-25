import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { Button } from 'react-aria-components';
import { afterEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { SpanStrip, type SpanStripSpan } from '@weasel-js/ui/components/SpanStrip';

// Which box paints on top is layout and pixels, which jsdom does not do.

afterEach(cleanup);

const strip = () => screen.getByRole('meter', { name: 's' });

async function pixels(el: Element): Promise<{ at: (fx: number, y: number) => [number, number, number] }> {
  const img = new Image();
  img.src = `data:image/png;base64,${await page.screenshot({ element: el, save: false })}`;
  await img.decode();
  const ctx = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const scale = img.width / el.getBoundingClientRect().width;
  return {
    at: (fx, y) => {
      const d = ctx.getImageData(Math.round(fx * img.width), Math.round(y * scale), 1, 1).data;
      return [d[0]!, d[1]!, d[2]!];
    },
  };
}

describe('a later span over an earlier played one', () => {
  for (const later of [{ state: 'pending' as const }, { state: 'done' as const, fill: 0 }, { state: 'active' as const, fill: 0.5 }]) {
    it(`paints wholly above it, ${later.state} with fill ${later.fill ?? 'default'}`, async () => {
      const spans: SpanStripSpan[] = [
        { id: 'red', label: '', start: 0, ms: 1000, state: 'done', color: 'rgb(255, 0, 0)' },
        { id: 'blue', label: '', start: 300, ms: 500, color: 'rgb(0, 0, 255)', ...later },
      ];
      render(<div style={{ width: 402 }}><SpanStrip aria-label="s" window={{ from: 0, to: 1000 }} at={900} spans={spans} /></div>);
      const shot = await pixels(strip());
      const [r, , b] = shot.at(0.1, 4);
      expect([r > 200, b < 20], 'red alone').toEqual([true, true]);
      // Red's fill over blue would leave pure red; blue on top shows blue, filled or as its tint over red.
      for (const fx of [0.35, 0.55, 0.75]) expect(shot.at(fx, 4)[2], `blue at ${fx}`).toBeGreaterThan(25);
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
