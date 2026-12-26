import { afterEach, expect, it } from 'vitest';
import { act, useRef, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useElementSize, type ElementSize } from './useElementSize';
import { contentBoxOf } from './clientToCanvas';

// A classic scrollbar, which takes space: overlay scrollbars take none, and the default style depends on the system.
const RULES = `
  .scroller { width: 300px; height: 120px; overflow: scroll; border: 2px solid; padding: 3px; }
  .scroller::-webkit-scrollbar { width: 15px; height: 15px; }
  .scroller::-webkit-scrollbar-thumb { background: #888; }
`;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
});

function Probe({ dir, seen }: { dir: 'ltr' | 'rtl'; seen: (s: ElementSize, el: HTMLElement | null) => void }): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  seen(useElementSize(ref, { beforePaint: true }), ref.current);
  return <div ref={ref} className="scroller" dir={dir}><div style={{ width: 600, height: 600 }} /></div>;
}

/** What a ResizeObserver reports for `el`'s content box. */
function observed(el: HTMLElement): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const ro = new ResizeObserver(([entry]) => {
      ro.disconnect();
      resolve({ width: entry!.contentRect.width, height: entry!.contentRect.height });
    });
    ro.observe(el);
  });
}

for (const dir of ['ltr', 'rtl'] as const) {
  it(`agrees with the ResizeObserver's content box on a scroller whose scrollbar takes space (${dir})`, async () => {
    const style = document.createElement('style');
    style.textContent = RULES;
    const host = document.createElement('div');
    document.body.append(style, host);
    let last: ElementSize | null = null;
    root = createRoot(host);
    await act(async () => { root!.render(<Probe dir={dir} seen={(s) => { last = s; }} />); });
    const el = host.querySelector<HTMLElement>('.scroller')!;
    const want = await observed(el);
    expect(want.width).toBeCloseTo(300 - 6 - 15, 0);
    expect(last).toMatchObject({ width: want.width, height: want.height, measured: true });
    // The content box starts past the scrollbar where right to left draws it, on the left.
    const box = contentBoxOf(el);
    const r = el.getBoundingClientRect();
    expect(box.left - r.left).toBeCloseTo(dir === 'rtl' ? 2 + 15 + 3 : 2 + 3, 0);
  });
}
