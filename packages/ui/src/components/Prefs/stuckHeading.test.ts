import { afterEach, describe, expect, it, vi } from 'vitest';

let fire: ((entries: ResizeObserverEntry[]) => void) | undefined;
vi.mock('@weasel-js/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/react')>()),
  watchResize: (_el: Element, cb: (entries: ResizeObserverEntry[]) => void) => { fire = cb; return () => {}; },
}));

const { trackStuckHeading } = await import('./stuckHeading');

afterEach(() => { document.body.innerHTML = ''; fire = undefined; });

function heading(writingMode: string) {
  const section = document.createElement('section');
  const h = document.createElement('h3');
  h.style.writingMode = writingMode;
  section.append(h);
  document.body.append(section);
  return { section, h };
}

const entry = (target: Element) =>
  ({ target, borderBoxSize: [{ inlineSize: 120, blockSize: 20 }], contentRect: { width: 0, height: 0 } }) as unknown as ResizeObserverEntry;

describe('trackStuckHeading', () => {
  it('records the heading physical height in horizontal writing', () => {
    const { section, h } = heading('horizontal-tb');
    trackStuckHeading(h);
    fire!([entry(h)]);
    expect(section.style.getPropertyValue('--pref-stuck-height')).toBe('20px');
  });

  it('records the inline size as the height in vertical writing', () => {
    const { section, h } = heading('vertical-rl');
    trackStuckHeading(h);
    fire!([entry(h)]);
    expect(section.style.getPropertyValue('--pref-stuck-height')).toBe('120px');
  });
});
