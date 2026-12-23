import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../../styles.less';
import './LensOverlay.browser.test.less';
import { cleanup, waitFor } from '@testing-library/react';
import { sceneToAdapter } from '@weasel-js/core';
import { defineInstrument, Lab } from '@weasel-js/labkit';
import { addLensOps, createLensScene, LensOverlay, setLensOps } from '@weasel-js/labkit/loupe';
import { HANDLE_SLOP } from '@weasel-js/labkit/testing/lens';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { requireAt, requireValue } from '../../testing/require';
import type { LensSource, LensSources } from '../sources/lensSource';
import type { LensScene } from './lensTypes';

// Whether a round lens shows anything outside its rim, and where its chrome
// sits, are layout and compositing: a real browser's, read off a screenshot.

let scene: LensScene<string>;

const Story = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Story',
  initialState: () => ({}),
  render: () => <div className="lk-lens-test-floor" />,
});

/** Fills each cell with solid red, so any of it showing is easy to find. */
const red: LensSource<string> = {
  kind: 'live',
  produces: 'dom',
  label: () => 'Live',
  status: () => true,
  subscribe: () => () => {},
  attach: (slot) => {
    const fill = document.createElement('div');
    fill.className = 'lk-lens-test-red';
    slot.append(fill);
    return { update: () => {}, detach: () => fill.remove() };
  },
};

/** A Pixels source that captures, so the chrome offers the Pixel grid. */
const pixels: LensSource<string> = {
  kind: 'pixels',
  produces: 'pixels',
  label: () => 'Pixels',
  status: () => true,
  subscribe: () => () => {},
  attach: () => ({ update: () => {}, detach: () => {} }),
  capture: () => new Promise(() => {}),
};

afterEach(() => cleanup());
beforeEach(async () => {
  await page.viewport(1000, 700);
  scene = createLensScene<string>();
  sceneToAdapter(scene).applyOps(
    addLensOps(scene, 'a', {
      body: { x: 560, y: 240 },
      reticle: { x: 300, y: 260 },
    }),
    'add',
  );
});

async function mount(
  readouts?: () => ReactNode,
  sources: LensSources<string> = { live: red },
): Promise<HTMLElement> {
  renderWithIcons(
    <div className="lk-lens-test-host">
      <Lab
        loupe={false}
        instruments={[Story]}
        labChrome={[
          {
            id: 'loupe',
            region: 'overlay',
            render: () => (
              <LensOverlay
                scene={scene}
                sources={sources}
                {...(readouts ? { renderReadouts: readouts } : {})}
              />
            ),
          },
        ]}
      />
    </div>,
  );
  return waitFor(() => {
    const interior = document.querySelector<HTMLElement>('.lk-lens-interior');
    if (!interior?.querySelector('.lk-lens-test-red')) throw new Error('the lens has not mounted');
    return interior;
  });
}

async function decodePng(base64: string): Promise<ImageData> {
  const img = new Image();
  img.src = `data:image/png;base64,${base64}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = requireValue(c.getContext('2d'));
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

const isRed = (img: ImageData, x: number, y: number) => {
  const i = (Math.round(y) * img.width + Math.round(x)) * 4;
  return (
    requireAt(img.data, i) > 200 &&
    requireAt(img.data, i + 1) < 60 &&
    requireAt(img.data, i + 2) < 60
  );
};

test('clips a round lens’s interior to its circle', async () => {
  const interior = await mount();
  const img = await decodePng(await page.screenshot({ element: interior, save: false }));
  const s = img.width / interior.getBoundingClientRect().width;
  // Just inside the corner of the rim's bounding box, which lies outside the circle.
  expect(isRed(img, 4 * s, 4 * s)).toBe(false);
  expect(isRed(img, img.width / 2, img.height / 2)).toBe(true);
});

test('keeps the chrome within the body’s width, below the reach of its handles', async () => {
  // A comparison, a host that draws readouts and a Pixels source show every toggle the chrome has.
  sceneToAdapter(scene).applyOps(setLensOps(scene, 'a', { compare: 'b', view: 'split' }), 'split');
  const interior = await mount(() => null, { live: red, pixels });
  const chrome = requireValue(interior.querySelector<HTMLElement>('.lk-lens-chrome'));
  await waitFor(() => expect(chrome.querySelectorAll('button')).toHaveLength(8));
  const body = interior.getBoundingClientRect();
  const strip = chrome.getBoundingClientRect();
  expect(strip.left).toBeGreaterThanOrEqual(body.left - 0.5);
  expect(strip.right).toBeLessThanOrEqual(body.right + 0.5);
  expect(strip.top).toBeCloseTo(body.bottom + HANDLE_SLOP, 0);
  for (const button of chrome.querySelectorAll('button')) {
    const r = button.getBoundingClientRect();
    expect(r.left).toBeGreaterThanOrEqual(body.left - 0.5);
    expect(r.right).toBeLessThanOrEqual(body.right + 0.5);
  }
});

test('keeps a readout inside a round lens’s circle, however long its text', async () => {
  sceneToAdapter(scene).applyOps(setLensOps(scene, 'a', { readouts: ['contrast'] }), 'readout');
  const interior = await mount(() => (
    <span>12.34:1 · AA pass · AAA pass · large text · and more besides</span>
  ));
  const readout = await waitFor(() => {
    const el = interior.querySelector<HTMLElement>('.lk-lens-readouts');
    if (!el?.textContent) throw new Error('no readout');
    return el;
  });
  const body = interior.getBoundingClientRect();
  const r = readout.getBoundingClientRect();
  const cx = body.left + body.width / 2;
  const cy = body.top + body.height / 2;
  for (const [x, y] of [
    [r.left, r.top],
    [r.right, r.top],
    [r.left, r.bottom],
    [r.right, r.bottom],
  ] as const) {
    expect(Math.hypot(x - cx, y - cy)).toBeLessThanOrEqual(body.width / 2 + 0.5);
  }
});

test.each(['circle', 'square'] as const)(
  'keeps a readout clear of why a %s lens fell back to another source',
  async (shape) => {
    sceneToAdapter(scene).applyOps(
      setLensOps(scene, 'a', { shape, source: 'pixels', readouts: ['token'] }),
      'fallback',
    );
    const interior = await mount(() => <span>--wzl-surface</span>, {
      live: red,
      pixels: { ...pixels, status: () => 'install playwright' },
    });
    const reason = requireValue(interior.querySelector('.lk-lens-reason')).getBoundingClientRect();
    const readout = requireValue(
      interior.querySelector('.lk-lens-readouts'),
    ).getBoundingClientRect();
    expect(readout.height).toBeGreaterThan(0);
    expect(reason.height).toBeGreaterThan(0);
    expect(readout.top).toBeGreaterThanOrEqual(reason.bottom);
  },
);
