import { afterEach, beforeEach, expect, it } from 'vitest';
import { act, useRef, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useElementSize, type ElementSize } from './useElementSize';
import { contentBoxOf } from './clientToCanvas';

// A styled scrollbar, whose gutter takes 15px whatever the system draws, though headless Chromium draws none. The
// suite hides every scrollbar, so the sheet that does so is off for these tests, and this one goes in the head before
// anything mounts: Chrome reserves nothing for a box already laid out without it.
const RULES = `
  .scroller {
    width: 300px; height: 120px; overflow: scroll; border: 2px solid; padding: 3px;
    scrollbar-width: auto !important; scrollbar-color: auto; scrollbar-gutter: stable;
  }
  .scroller::-webkit-scrollbar { width: 15px; height: 15px; }
  .scroller::-webkit-scrollbar-thumb { background: #888; }
`;

let root: Root | null = null;
let hide: HTMLStyleElement | undefined;
let sheet: HTMLStyleElement | null = null;
beforeEach(() => {
  hide = [...document.querySelectorAll('style')].find((el) => el.textContent?.includes('scrollbar-width: none'));
  if (hide) hide.disabled = true;
  sheet = document.createElement('style');
  sheet.textContent = RULES;
  document.head.append(sheet);
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
  sheet?.remove();
  if (hide) hide.disabled = false;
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
    const host = document.createElement('div');
    document.body.append(host);
    let last: ElementSize | null = null;
    root = createRoot(host);
    await act(async () => { root!.render(<Probe dir={dir} seen={(s) => { last = s; }} />); });
    const el = host.querySelector<HTMLElement>('.scroller')!;
    const want = await observed(el);
    // 300px is the content box, or the border box where a reset makes it so; the scrollbar comes off either.
    const content = getComputedStyle(el).boxSizing === 'border-box' ? 300 - 4 - 6 : 300;
    const seen = `offset ${el.offsetWidth} client ${el.clientWidth} clientLeft ${el.clientLeft} observed ${want.width}`;
    expect(el.offsetWidth - el.clientWidth - 4, seen).toBe(15);
    expect(want.width, seen).toBeCloseTo(content - 15, 0);
    expect(last).toMatchObject({ width: want.width, height: want.height, measured: true });
    // The content box starts past the scrollbar where right to left draws it, on the left.
    const box = contentBoxOf(el);
    const r = el.getBoundingClientRect();
    expect(box.left - r.left).toBeCloseTo(dir === 'rtl' ? 2 + 15 + 3 : 2 + 3, 0);
  });
}
