import { cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../DiagramView', () => ({ DiagramView: () => null }));
const released = vi.hoisted(() => [] as object[]);
vi.mock('@weasel-js/core/renderer', async (original) => ({
  ...(await original<object>()),
  releaseImageSource: (key: object) => { released.push(key); },
}));

import { EffectChart } from './EffectChart';
import type { EffectPipeline, EffectRun } from './types';

const pipeline: EffectPipeline = {
  stages: [{ id: 'a', title: 'A', outputs: [{ id: 'out', type: 'image' }, { id: 'mask', type: 'image' }] }],
  wires: [],
};
const OPTIONS = { showPreviews: true };
const bitmap = (): ImageBitmap => ({ width: 4, height: 4, close() {} }) as unknown as ImageBitmap;
const runOf = (previews: Record<string, ImageBitmap>): EffectRun => ({ stages: { a: { previews } } });

afterEach(async () => {
  cleanup();
  // An unmount frees a microtask later.
  await Promise.resolve();
  released.length = 0;
});

// A proxy: that the chart asked the renderer to free a texture. Whether the
// texture is really freed, and not re-uploaded for a kept bitmap, is a browser check.
describe('EffectChart previews', () => {
  it('frees the texture of a preview a new run replaced, and keeps one it handed back', () => {
    const kept = bitmap();
    const first = bitmap();
    const chart = (run: EffectRun) => <EffectChart pipeline={pipeline} options={OPTIONS} run={run} width={100} height={100} />;
    const { rerender } = render(chart(runOf({ out: first, mask: kept })));
    expect(released).toEqual([]);
    rerender(chart(runOf({ out: bitmap(), mask: kept })));
    expect(released).toEqual([first]);
  });

  it('frees the textures of a run still shown once its previews are turned off', () => {
    const out = bitmap();
    const run = runOf({ out });
    const chart = (options: object) => <EffectChart pipeline={pipeline} options={options} run={run} width={100} height={100} />;
    const { rerender } = render(chart(OPTIONS));
    expect(released).toEqual([]);
    rerender(chart({ showPreviews: false }));
    expect(released).toEqual([out]);
    rerender(chart(OPTIONS));
    rerender(chart({ showPreviews: false }));
    expect(released).toEqual([out, out]);
  });

  it('frees every preview it shows when it unmounts', async () => {
    const out = bitmap();
    const { unmount } = render(<EffectChart pipeline={pipeline} options={OPTIONS} run={runOf({ out })} width={100} height={100} />);
    unmount();
    await Promise.resolve();
    expect(released).toEqual([out]);
  });

  it('frees no preview it still shows through StrictMode\'s rehearsal unmount', async () => {
    const out = bitmap();
    const { unmount } = render(<EffectChart pipeline={pipeline} options={OPTIONS} run={runOf({ out })} width={100} height={100} />, { reactStrictMode: true });
    await Promise.resolve();
    expect(released).toEqual([]);
    unmount();
    await Promise.resolve();
    expect(released).toEqual([out]);
  });
});
