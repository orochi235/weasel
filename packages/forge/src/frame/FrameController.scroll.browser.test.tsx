import { act } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { loadNativeModule, openChannel } from '@weasel-js/forge/testing/frame';
import type { FromFrame, ToFrame } from '../protocol/messages';
import { meta, story } from '@weasel-js/forge';
import { startFrame } from '@weasel-js/forge/frame';

// The frame document's own scroll is layout: a real browser's.

const tall = loadNativeModule(
  {
    default: meta({ title: 'Test/Tall' }),
    Tall: story({ render: () => <div style={{ width: 3000, height: 4000 }} /> }),
  },
  'Test/Tall',
)[0]!;

let grow: () => void = () => {};
function Growing() {
  const [height, setHeight] = useState(100);
  grow = () => setHeight(4000);
  return <div style={{ height }} />;
}

const growing = loadNativeModule(
  { default: meta({ title: 'Test/Growing' }), Growing: story({ render: () => <Growing /> }) },
  'Test/Growing',
)[0]!;

const image = loadNativeModule(
  {
    default: meta({ title: 'Test/Image' }),
    Image: story({
      render: () => (
        <div style={{ height: 100 }}>
          <div style={{ height: 100 }}>
            <img alt="" />
          </div>
        </div>
      ),
    }),
  },
  'Test/Image',
)[0]!;

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) act(() => stop());
  window.scrollTo(0, 0);
});

function start(shown = tall) {
  const { port1, port2 } = new MessageChannel();
  const shell = openChannel<FromFrame, ToFrame>(port1);
  const frame = openChannel<ToFrame, FromFrame>(port2);
  const received: FromFrame[] = [];
  shell.on((msg) => received.push(msg));
  const container = document.createElement('div');
  document.body.append(container);
  const stop = startFrame({ story: shown, channel: frame, container });
  stops.push(() => {
    stop();
    container.remove();
    shell.close();
    frame.close();
  });
  act(() => shell.send({ type: 'init', config: {}, state: null, globals: {} }));
  const scrolls = () => received.filter((m) => m.type === 'scroll');
  return { shell, scrolls };
}

it('reports where its document stands, from the start and on each scroll', async () => {
  await page.viewport(400, 300);
  const { scrolls } = start();
  await expect.poll(() => scrolls()).toEqual([{ type: 'scroll', left: 0, top: 0 }]);
  window.scrollTo(30, 250);
  await expect.poll(() => scrolls().at(-1)).toEqual({ type: 'scroll', left: 30, top: 250 });
});

it('scrolls its document to where the shell says', async () => {
  await page.viewport(400, 300);
  const { shell } = start();
  await expect.poll(() => document.documentElement.scrollHeight).toBeGreaterThanOrEqual(4000);
  shell.send({ type: 'scroll', left: 40, top: 600 });
  await expect.poll(() => [window.scrollX, window.scrollY]).toEqual([40, 600]);
});

it('scrolls its document at once, on both axes, under a smooth scroll-behavior', async () => {
  await page.viewport(400, 300);
  const { shell, scrolls } = start();
  await expect.poll(() => document.documentElement.scrollHeight).toBeGreaterThanOrEqual(4000);
  document.documentElement.style.scrollBehavior = 'smooth';
  try {
    shell.send({ type: 'scroll', left: 40, top: 600 });
    await expect.poll(() => scrolls().length).toBeGreaterThan(1);
    // The first place reported after the ask is the place asked for, with none on the way.
    expect(scrolls()[1]).toEqual({ type: 'scroll', left: 40, top: 600 });
  } finally {
    document.documentElement.style.scrollBehavior = '';
  }
});

it('stands where the shell last said once a document too short for it grows', async () => {
  await page.viewport(400, 300);
  const { shell } = start(growing);
  shell.send({ type: 'scroll', left: 0, top: 600 });
  // Answered after the message before it, so the scroll has been asked for by now.
  await expect.poll(() => document.querySelector('[style*="100px"]')).not.toBeNull();
  await new Promise((done) => setTimeout(done, 50));
  expect(window.scrollY).toBe(0);
  act(() => grow());
  await expect.poll(() => window.scrollY).toBe(600);
});

it('stands where the shell last said once an image has loaded past a box that keeps its size', async () => {
  await page.viewport(400, 300);
  const { shell } = start(image);
  shell.send({ type: 'scroll', left: 0, top: 600 });
  await expect.poll(() => document.querySelector('img')).not.toBeNull();
  await new Promise((done) => setTimeout(done, 50));
  expect(window.scrollY).toBe(0);
  document.querySelector('img')!.src = URL.createObjectURL(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="4000"/>'], { type: 'image/svg+xml' }));
  await expect.poll(() => window.scrollY).toBe(600);
});
