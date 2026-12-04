import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { heldPathWarpOf } from '@weasel-js/path-tools';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { StrictMode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PinWarpSolverLabDemo, SHAPE_ID } from '../PinWarpSolverLabDemo';
import { stubResizeObserver } from './pathEditLabHarness';
import { withIcons } from '../../testIcons';

// Without a context that answers like WebGL2 the paint bails before any layer
// draws, and the mesh layer is what reports the counts the panel shows.
beforeAll(() => {
  window.history.replaceState(null, '', '/?test=1');
  stubResizeObserver();
  const recorder = createGLRecorder();
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  const original = proto.getContext;
  proto.getContext = vi.fn((kind: unknown) => (kind === 'webgl2' ? recorder.gl : null));
  const box = vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON() {} }) as DOMRect,
  );
  return () => { proto.getContext = original; box.mockRestore(); };
});
afterEach(() => {
  cleanup();
  delete window.__weaselTest;
});

const text = (id: string) => screen.getByTestId(id).textContent;
const frame = () => act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));

/** Paint until the panel shows `id` passing `ok`, or give up after a second's frames. A loaded machine can
 *  reach the first call before the panel has mounted, so an absent readout is waited on like a wrong one. */
async function until(id: string, ok: (v: string | null) => boolean) {
  for (let i = 0; i < 60; i++) {
    const el = screen.queryByTestId(id);
    if (el && ok(el.textContent)) break;
    await frame();
  }
  return text(id);
}

const pinsOf = () => {
  const node = window.__weaselTest!.getScene().nodes.find((n) => n.id === SHAPE_ID)!;
  const held = heldPathWarpOf(node.data);
  return held?.warp.kind === 'pin' ? held.warp.pins : [];
};

const scrubTo = (index: number) =>
  act(() => { fireEvent.change(screen.getByRole('slider', { name: 'Step of the solve' }), { target: { value: String(index) } }); });

// Each test mounts the whole lab and paints until the solve settles: about a second here, past 5s on a loaded node.
describe('PinWarpSolverLabDemo', { timeout: 15_000 }, () => {
  it('opens the squashed disc on the untangled result, and scrubbing back to step 2 shows the fold', async () => {
    await renderSettled(<StrictMode><PinWarpSolverLabDemo /></StrictMode>, { wrapper: withIcons });
    const at = await until('step', (v) => /^\d+\/\d+$/.test(v ?? ''));
    const [i, n] = at!.split('/').map(Number);
    expect(i).toBe(n);
    expect(text('inverted')).toBe('0');

    await scrubTo(1);
    expect(await until('step', (v) => v === `2/${n}`)).toBe(`2/${n}`);
    expect(Number(text('inverted'))).toBeGreaterThan(0);
    expect(Number(text('inverted-outline'))).toBeGreaterThan(0);
    expect(screen.getByText('Step 2: rigid copies')).toBeTruthy();
  });

  it('swaps the shape and its pins with the pin set', async () => {
    await renderSettled(<StrictMode><PinWarpSolverLabDemo /></StrictMode>, { wrapper: withIcons });
    const discTriangles = await until('triangles', (v) => v !== '–');

    await userEvent.click(screen.getByRole('radio', { name: 'Bend' }));
    expect(await until('triangles', (v) => v !== discTriangles && v !== '–')).not.toBe(discTriangles);
    expect(text('inverted')).toBe('0');
    expect(pinsOf()).toHaveLength(3);

    await userEvent.click(screen.getByRole('radio', { name: 'S bar' }));
    await until('triangles', (v) => v !== '–');
    expect(pinsOf()).toHaveLength(4);
  });
});
