import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';

let finish!: () => void;
let fail!: (err: Error) => void;
let warm: () => Promise<void> = async () => {};
const rendered = vi.hoisted(() => [] as { view: unknown; config?: unknown; background?: unknown }[]);
const warmed = vi.hoisted(() => [] as { camera: unknown }[]);
vi.mock('@weasel-js/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/core')>()),
  warmRender: (opts: { render: { camera: unknown } }) => { warmed.push({ camera: structuredClone(opts.render.camera) }); return warm(); },
  renderDebugSnapshot: (args: { view: unknown; config: unknown; background?: unknown }) => {
    rendered.push(structuredClone({ view: args.view, config: args.config, background: args.background }));
    return {};
  },
  rasterToPng: () => new Promise((resolve, reject) => { finish = () => resolve(new Blob(['png'])); fail = reject; }),
}));

const { DebugOverlayDemo } = await import('../DebugOverlayDemo');

describe('DebugOverlayDemo', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('makes no object URL for a snapshot that finishes after the demo has gone', async () => {
    const made: string[] = [];
    const revoked: string[] = [];
    vi.stubGlobal('URL', Object.assign(class extends URL {}, {
      createObjectURL: () => { made.push(`blob:${made.length}`); return made.at(-1)!; },
      revokeObjectURL: (u: string) => { revoked.push(u); },
    }));
    const { getByRole, unmount } = render(<DebugOverlayDemo />);
    await act(async () => { fireEvent.click(getByRole('button', { name: 'snapshot' })); });
    expect(finish).toBeTypeOf('function');
    unmount();
    await act(async () => { finish(); });
    expect(made.filter((u) => !revoked.includes(u))).toEqual([]);
  });

  it('says the snapshot failed when the raster fails, rather than leaving the rejection unhandled', async () => {
    const { getByRole } = render(<DebugOverlayDemo />);
    await act(async () => { fireEvent.click(getByRole('button', { name: 'snapshot' })); });
    await act(async () => { fail(new Error('context lost')); });
    expect(getByRole('alert').textContent).toContain('context lost');
  });

  it('composites the snapshot over the background the canvas shows', async () => {
    rendered.length = 0;
    const { container, getByRole } = render(<DebugOverlayDemo />);
    container.querySelector('canvas')!.style.backgroundColor = 'rgb(1, 2, 3)';
    await act(async () => { fireEvent.click(getByRole('button', { name: 'snapshot' })); });
    expect(rendered.at(-1)!.background).toBe('rgb(1, 2, 3)');
  });

  it('shows one overlay alone on Alt-click, and every overlay on a second', () => {
    const { getByRole } = render(<DebugOverlayDemo />);
    const bar = getByRole('group', { name: 'Debug overlays' });
    const segments = [...bar.querySelectorAll('button')];
    const pressed = () => segments.map((b) => b.getAttribute('aria-pressed'));
    fireEvent.click(segments[1]!, { altKey: true });
    expect(pressed()).toEqual(segments.map((_, i) => String(i === 1)));
    fireEvent.click(segments[1]!, { altKey: true });
    expect(pressed()).toEqual(segments.map(() => 'true'));
  });

  it('draws the snapshot through the view it shows once its loads finish, not the one it was asked at', async () => {
    let loaded!: () => void;
    warm = () => new Promise((resolve) => { loaded = resolve; });
    warmed.length = 0;
    rendered.length = 0;
    const { container, getByRole } = render(<DebugOverlayDemo />);
    await act(async () => { fireEvent.click(getByRole('button', { name: 'snapshot' })); });
    act(() => { fireEvent.wheel(container.querySelector('canvas')!, { deltaX: 40, deltaY: 30 }); });
    await act(async () => { loaded(); });
    warm = async () => {};
    expect(rendered).toHaveLength(1);
    expect(rendered[0]!.view).not.toEqual(warmed[0]!.camera);
  });

  it('draws the overlays switched on while it waited, with the frame it reads then', async () => {
    let loaded!: () => void;
    warm = () => new Promise((resolve) => { loaded = resolve; });
    rendered.length = 0;
    const { getByRole } = render(<DebugOverlayDemo />);
    await act(async () => { fireEvent.click(getByRole('button', { name: 'snapshot' })); });
    act(() => { fireEvent.click(getByRole('button', { name: 'all on' })); });
    await act(async () => { loaded(); });
    warm = async () => {};
    expect(rendered).toHaveLength(1);
    expect(Object.values(rendered[0]!.config as Record<string, boolean>).every(Boolean)).toBe(true);
  });
});
