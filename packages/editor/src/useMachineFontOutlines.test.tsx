import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMachineFontOutlines } from './useMachineFontOutlines';

const fonts = vi.hoisted(() => ({
  holds: 0,
  pending: [] as { finish: () => void; refuse: () => void }[],
}));

vi.mock('@weasel-js/font', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/font')>()),
  holdMachineFontOutlines: () => new Promise<{ release: () => void }>((resolve, reject) => {
    fonts.pending.push({
      finish: () => {
        fonts.holds++;
        resolve({ release: () => { fonts.holds--; } });
      },
      refuse: () => reject(new DOMException('denied', 'NotAllowedError')),
    });
  }),
}));

afterEach(() => {
  cleanup();
  fonts.holds = 0;
  fonts.pending = [];
});

const mount = (onRefused?: () => void) =>
  renderHook(({ enabled }) => useMachineFontOutlines({ enabled, onRefused }), { initialProps: { enabled: false } });

describe('useMachineFontOutlines', () => {
  it('leaves the outlines off when the switch goes off before they finish loading', async () => {
    const { rerender } = mount();
    rerender({ enabled: true });
    rerender({ enabled: false });
    await act(async () => { for (const p of fonts.pending) p.finish(); });
    expect(fonts.holds).toBe(0);
  });

  it('keeps the outlines a later switch-on asked for', async () => {
    const { rerender } = mount();
    rerender({ enabled: true });
    rerender({ enabled: false });
    rerender({ enabled: true });
    await act(async () => { for (const p of [...fonts.pending].reverse()) p.finish(); });
    expect(fonts.holds).toBe(1);
  });

  it.each([false, true])('releases its registration on unmount (pending: %s)', async (pending) => {
    const { rerender, unmount } = mount();
    rerender({ enabled: true });
    const finish = async () => act(async () => { fonts.pending[0]!.finish(); });
    if (!pending) await finish();
    unmount();
    if (pending) await finish();
    expect(fonts.holds).toBe(0);
  });

  it('reports a refusal through onRefused', async () => {
    const onRefused = vi.fn();
    const { rerender } = mount(onRefused);
    rerender({ enabled: true });
    await act(async () => { for (const p of fonts.pending) p.refuse(); });
    expect(onRefused).toHaveBeenCalledTimes(1);
  });

  it('leaves the switch on when only a request a later switch-on replaced is refused', async () => {
    const onRefused = vi.fn();
    const { rerender } = mount(onRefused);
    rerender({ enabled: true });
    rerender({ enabled: false });
    rerender({ enabled: true });
    await act(async () => {
      fonts.pending[0]!.refuse();
      fonts.pending[1]!.finish();
    });
    expect(onRefused).not.toHaveBeenCalled();
    expect(fonts.holds).toBe(1);
  });
});
