import { cleanup, render } from '@testing-library/react';
import { type CSSProperties, useRef } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { useNearViewport } from '@weasel-js/react';

// Clipping and scroll position are layout, which jsdom does not compute, and its IntersectionObserver is a stub.

afterEach(cleanup);

function Probe({ clip, top }: { clip: boolean; top: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref, '50%');
  const box: CSSProperties = { position: 'fixed', left: 20, top, width: 200, height: 100, overflow: 'hidden' };
  return (
    <div style={clip ? { ...box, width: 10 } : box}>
      <div style={{ marginLeft: 50, width: 120, height: 80 }} ref={ref} data-near={String(near)} />
    </div>
  );
}

const near = () => document.querySelector('[data-near]')?.getAttribute('data-near');

function Scroller() {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref, '50%');
  return (
    <div data-scroller style={{ position: 'fixed', left: 20, top: 40, width: 200, height: 100, overflow: 'auto' }}>
      <div style={{ height: 20_000 }}>
        <div style={{ width: 120, height: 80 }} ref={ref} data-near={String(near)} />
      </div>
    </div>
  );
}

test('an element its scroll container clips away tracks how far that container scrolls it', async () => {
  await page.viewport(800, 600);
  render(<Scroller />);
  await expect.poll(near).toBe('true');
  const scroller = document.querySelector('[data-scroller]') as HTMLElement;
  scroller.scrollTop = 200;
  await new Promise((done) => setTimeout(done, 300));
  expect(near()).toBe('true');
  // Clipped the whole way: the observer reports nothing past the first step out of the container.
  scroller.scrollTop = 5000;
  await expect.poll(near).toBe('false');
  scroller.scrollTop = 200;
  await expect.poll(near).toBe('true');
  scroller.scrollTop = 5000;
  await expect.poll(near).toBe('false');
  scroller.scrollTop = 0;
  await expect.poll(near).toBe('true');
});

test('an element clipped away by an ancestor while on screen still counts as near', async () => {
  await page.viewport(800, 600);
  const { rerender } = render(<Probe clip={false} top="40px" />);
  await expect.poll(near).toBe('true');
  rerender(<Probe clip top="40px" />);
  // Long enough for the observer to report the clip.
  await new Promise((done) => setTimeout(done, 300));
  expect(near()).toBe('true');
});

test('an element past the margin counts as far, and one inside it as near', async () => {
  await page.viewport(800, 600);
  const { rerender } = render(<Probe clip={false} top="40px" />);
  await expect.poll(near).toBe('true');
  rerender(<Probe clip={false} top="2000px" />);
  await expect.poll(near).toBe('false');
  rerender(<Probe clip={false} top="700px" />);
  await expect.poll(near).toBe('true');
});

/** A tile that clips its content away whole, below `above` px of something else; `lead` px sit above the content in the tile. */
function ClippedTile({ above, lead = 0 }: { above: number; lead?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref, '50%');
  return (
    <div>
      <div style={{ height: above }} />
      <div style={{ position: 'relative', width: 10, height: 100, overflow: 'hidden' }}>
        <div style={{ height: lead }} />
        <div style={{ marginLeft: 50, width: 120, height: 80 }} ref={ref} data-near={String(near)} />
      </div>
    </div>
  );
}

test('an element its tile clips away follows the tile when something above it grows or shrinks', async () => {
  await page.viewport(800, 600);
  const { rerender } = render(<ClippedTile above={0} />);
  await new Promise((done) => setTimeout(done, 300));
  expect(near()).toBe('true');
  rerender(<ClippedTile above={3000} />);
  await expect.poll(near).toBe('false');
  rerender(<ClippedTile above={100} />);
  await expect.poll(near).toBe('true');
});

test('an element its tile clips away follows a move inside the tile, which the tile does not make', async () => {
  await page.viewport(800, 600);
  const { rerender } = render(<ClippedTile above={0} />);
  await new Promise((done) => setTimeout(done, 300));
  expect(near()).toBe('true');
  rerender(<ClippedTile above={0} lead={3000} />);
  await expect.poll(near).toBe('false');
  rerender(<ClippedTile above={0} lead={50} />);
  await expect.poll(near).toBe('true');
});

test('a target needs a layout box inside the viewport to count as near', async () => {
  function Target({ display, top }: { display: string; top: number }) {
    const ref = useRef<HTMLDivElement>(null);
    const isNear = useNearViewport(ref, '0px', false);
    return <div ref={ref} data-near={String(isNear)} style={{ display, position: 'fixed', top, width: 30, height: 30 }} />;
  }
  await page.viewport(800, 600);
  const { rerender } = render(<Target display="none" top={2000} />);
  await new Promise((done) => setTimeout(done, 300));
  expect(near()).toBe('false');
  rerender(<Target display="block" top={2000} />);
  expect(near()).toBe('false');
  rerender(<Target display="block" top={50} />);
  await expect.poll(near).toBe('true');
});

test('a clipped element in a shadow tree is asked about as its scroller there scrolls', async () => {
  await page.viewport(800, 600);
  const host = document.body.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  function InShadow() {
    const ref = useRef<HTMLDivElement>(null);
    const isNear = useNearViewport(ref, '0px', false);
    return createPortal(
      <div data-scroller style={{ position: 'fixed', left: 20, top: 40, width: 200, height: 100, overflow: 'hidden' }}>
        <div style={{ height: 20_000, paddingTop: 5000 }}>
          <div style={{ width: 120, height: 80 }} ref={ref} data-near={String(isNear)} />
        </div>
      </div>,
      shadow,
    );
  }
  render(<InShadow />);
  const shown = () => shadow.querySelector('[data-near]')?.getAttribute('data-near');
  try {
    await new Promise((done) => setTimeout(done, 300));
    expect(shown()).toBe('false');
    // Still 150 px below the scroller's edge, and inside the viewport.
    shadow.querySelector('[data-scroller]')!.scrollTop = 4750;
    await expect.poll(shown, { timeout: 500 }).toBe('true');
  } finally {
    cleanup();
    host.remove();
  }
});
