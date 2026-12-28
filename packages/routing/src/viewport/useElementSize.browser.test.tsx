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

function Probe({ dir, seen }: { dir: 'ltr' | 'rtl' | 'both'; seen: (s: ElementSize, el: HTMLElement | null) => void }): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  seen(useElementSize(ref, { beforePaint: true }), ref.current);
  return <div ref={ref} className="scroller" dir={dir === 'both' ? 'ltr' : dir} style={dir === 'both' ? { scrollbarGutter: 'stable both-edges' } : undefined}><div style={{ width: 600, height: 600 }} /></div>;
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

for (const dir of ['ltr', 'rtl', 'both'] as const) {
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
    const gutter = dir === 'both' ? 30 : 15;
    expect(el.offsetWidth - el.clientWidth - 4, seen).toBe(gutter);
    expect(want.width, seen).toBeCloseTo(content - gutter, 0);
    expect(last).toMatchObject({ width: want.width, height: want.height, measured: true });
    // The content box starts past the scrollbar where right to left draws it, on the left.
    const box = contentBoxOf(el);
    const r = el.getBoundingClientRect();
    expect(box.left - r.left).toBeCloseTo(dir === 'ltr' ? 2 + 3 : 2 + 15 + 3, 0);
  });
}

it('measures non-replaced inline elements as empty and replaced inline elements at their content size', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  let sizes: ElementSize[] = [];
  function Inline() {
    const text = useRef<HTMLSpanElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    sizes = [useElementSize(text), useElementSize(canvas)];
    return <><span ref={text} style={{ display: 'inline' }}>Text</span>
      <canvas ref={canvas} style={{ display: 'inline' }} width={42} height={24} /></>;
  }
  root = createRoot(host);
  await act(async () => root!.render(<Inline />));
  expect(sizes).toEqual([{ width: 0, height: 0, measured: true }, { width: 42, height: 24, measured: true }]);
});

it('observes an element after it moves out of a template document', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const template = document.createElement('template');
  template.innerHTML = '<div style="width: 42px; height: 24px"></div>';
  const target = template.content.firstElementChild as HTMLElement;
  let size: ElementSize | undefined;
  function Adopted() {
    const ref = useRef(target);
    size = useElementSize(ref, { beforePaint: true });
    return null;
  }
  root = createRoot(host);
  await act(async () => root!.render(<Adopted />));
  await act(async () => {
    document.body.append(target);
    root!.render(<Adopted />);
  });
  expect(size).toMatchObject({ width: 42, height: 24, measured: true });
  await act(async () => {
    target.style.width = '80px';
    await observed(target);
  });
  expect(size).toMatchObject({ width: 80, height: 24 });
});
