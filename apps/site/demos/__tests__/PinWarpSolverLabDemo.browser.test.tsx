import '@weasel-js/theme/tokens.css';
import '../../canvas-kit-demo.css';
import { asNodeId, type EditableShape } from '@weasel-js/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createLabScene, PinWarpSolverLabDemo, SHAPE_ID } from '../PinWarpSolverLabDemo';
import { meshModelOf } from '../pinWarpSolverLab/meshModel';
import { PRESETS, type PresetId } from '../pinWarpSolverLab/presets';
import { withIcons } from '../../testIcons';
import { canvasGl } from '@weasel-js/core/testing/canvasPixels';

afterEach(cleanup);

/** Index 1 of the trace is the second linear step: what the two-step solve alone returns. */
const TWO_STEP = 1;

/** The disc's model at step `index` of its solve. */
function discAt(index: number) {
  const node = createLabScene('disc').get(asNodeId(SHAPE_ID)) as EditableShape;
  return meshModelOf(node, meshModelOf(node, null)!.steps[index])!;
}

/** How many of the scene canvas's pixels are magenta inside a CSS-pixel rect, read back from its GL context. */
function magentaIn(canvas: HTMLCanvasElement, x0 = 0, y0 = 0, x1 = Infinity, y1 = Infinity): number {
  const gl = canvasGl(canvas);
  const rect = canvas.getBoundingClientRect();
  const dpr = canvas.width / rect.width;
  const px = new Uint8Array(canvas.width * canvas.height * 4);
  gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let n = 0;
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(rect.height, y1); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(rect.width, x1); x++) {
      const i = (Math.round(canvas.height - 1 - y * dpr) * canvas.width + Math.round(x * dpr)) * 4;
      if (px[i] > 200 && px[i + 1] < 110 && px[i + 2] > 160) n++;
    }
  }
  return n;
}

async function mount(width = 1100) {
  await page.viewport(width, 800);
  const { container } = render(<PinWarpSolverLabDemo />, { wrapper: withIcons });
  await expect.poll(() => container.querySelector('.lk-trial-scene canvas'), { timeout: 8000 }).toBeTruthy();
  await expect.poll(() => screen.queryByTestId('step')?.textContent, { timeout: 8000 }).toMatch(/^\d+\/\d+$/);
  return { container, canvas: () => container.querySelector<HTMLCanvasElement>('.lk-trial-scene canvas')! };
}

const scrubTo = (index: number) =>
  fireEvent.change(screen.getByRole('slider', { name: 'Step of the solve' }), { target: { value: String(index) } });

test('the squashed disc paints its fold magenta at step 2, none once untangled, and the gentle bend none', async () => {
  const { canvas } = await mount();
  await expect.poll(() => screen.getByTestId('inverted').textContent, { timeout: 8000 }).toBe('0');
  expect(magentaIn(canvas())).toBe(0);

  await scrubTo(TWO_STEP);
  // Where step 2's turned-over triangle lies, in world space; the view opens unscrolled at 1:1.
  const model = discAt(TWO_STEP);
  const t = model.ratio.findIndex((r) => r <= 0);
  const corner = (k: number, c: number) => model.world[2 * model.triangles[3 * t + k] + c];
  const cx = (corner(0, 0) + corner(1, 0) + corner(2, 0)) / 3, cy = (corner(0, 1) + corner(1, 1) + corner(2, 1)) / 3;
  await expect.poll(() => magentaIn(canvas(), cx - 14, cy - 14, cx + 14, cy + 14), { timeout: 8000 }).toBeGreaterThan(20);
  const away = magentaIn(canvas()) - magentaIn(canvas(), cx - 16, cy - 16, cx + 16, cy + 16);
  expect(away, 'step 2 of the disc has no other turned-over triangle').toBe(0);

  // A lab's radio is a visually hidden input; its label is what takes the click.
  await userEvent.click(screen.getByRole('radio', { name: 'Bend' }).closest('label')!);
  await expect.poll(() => screen.queryByTestId('step')?.textContent, { timeout: 8000 }).toMatch(/^\d+\/\d+$/);
  await scrubTo(TWO_STEP);
  await expect.poll(() => screen.getByTestId('step').textContent, { timeout: 8000 }).toMatch(/^2\//);
  expect(magentaIn(canvas())).toBe(0);
});

const fire = (el: Element, type: string, x: number, y: number) =>
  el.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y,
  }));

test('step 2’s mesh and count follow a pin dragged three quarters back, where its fold grows', async () => {
  const { canvas } = await mount();
  await scrubTo(TWO_STEP);
  const atRest = discAt(TWO_STEP).inverted;
  expect(atRest).toBeGreaterThan(0);
  await expect.poll(() => screen.getByTestId('inverted').textContent, { timeout: 8000 }).toBe(String(atRest));
  const before = magentaIn(canvas());

  // The disc's top pin sits at (134, 108), and was placed at (160, 82).
  const { left, top } = canvas().getBoundingClientRect();
  await act(async () => {
    fire(canvas(), 'pointerdown', left + 134, top + 108);
    for (let i = 1; i <= 8; i++) fire(canvas(), 'pointermove', left + 134 + (19.5 * i) / 8, top + 108 - (19.5 * i) / 8);
    fire(canvas(), 'pointerup', left + 153.5, top + 88.5);
  });
  await expect.poll(() => Number(screen.getByTestId('inverted').textContent), { timeout: 8000 }).toBeGreaterThan(atRest);
  await expect.poll(() => magentaIn(canvas()), { timeout: 8000 }).toBeGreaterThan(before);
});

test('the canvas, its controls and the panel fit a window 800 px tall', async () => {
  const { container, canvas } = await mount();
  const frame = container.firstElementChild!.getBoundingClientRect();
  const box = canvas().getBoundingClientRect();
  expect(frame.height).toBeLessThanOrEqual(460);
  expect(box.height).toBeLessThanOrEqual(420);
  expect(box.height).toBeGreaterThan(300);
});

test('on a narrow trial the panel sits clear of the canvas, so every pin there takes a press', async () => {
  const { container, canvas } = await mount(560);
  for (const preset of Object.keys(PRESETS) as PresetId[]) {
    await userEvent.click(screen.getByRole('radio', { name: PRESETS[preset].label }).closest('label')!);
    await expect.poll(() => screen.queryByTestId('step')?.textContent, { timeout: 8000 }).toMatch(/^\d+\/\d+$/);
    const box = canvas().getBoundingClientRect();
    const panel = container.querySelector('section[aria-label="Solver"]')!.getBoundingClientRect();
    expect(panel.top >= box.bottom || panel.left >= box.right, preset).toBe(true);
    const inside = PRESETS[preset].pins.filter(({ to }) => to.x < box.width && to.y < box.height);
    expect(inside.length, preset).toBeGreaterThan(0);
    for (const { to } of inside) {
      const hit = document.elementFromPoint(box.left + to.x, box.top + to.y);
      expect(hit?.closest('.lk-trial-scene'), `${preset} pin at ${to.x}, ${to.y}`).toBeTruthy();
    }
  }
});
