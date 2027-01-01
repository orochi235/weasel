// The HUD's three value drags, each through every ending `docs/conventions.md` ("Edit callbacks") lists.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { stubHudFonts } from './hudCanvas.fixture';
import { describeHudEdits, mountHudCanvas, mouseOn, settled, type HudCanvas, type HudEditControl } from './hudEdits.fixture';
import { createLoupe, type LoupeHandle, type LoupeOptions } from './loupe/createLoupe';
import { rimOf } from './loupe/rimTracks';
import type { WidgetBounds } from './widget';

it('sends edit fixture points in client coordinates on an offset canvas', () => {
  const canvas = document.createElement('canvas');
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 50, 400, 400));
  const down = vi.fn();
  canvas.addEventListener('pointerdown', down);
  mouseOn(canvas).press({ x: 20, y: 20 });
  expect(down).toHaveBeenCalledWith(expect.objectContaining({ clientX: 120, clientY: 70 }));
});

const BOX: WidgetBounds = { x: 100, y: 100, width: 120, height: 100 };

/** A titled window dragged from `from`, 30 and then 50 px right and down. */
const openWindow = (from: { x: number; y: number }) => ({ hud }: HudCanvas): HudEditControl<WidgetBounds> => {
  const heard: unknown[] = [];
  const win = hud.window({ id: 'w', title: 'W', ...BOX, onMove: (b) => heard.push(b), onResize: (b) => heard.push(b) });
  const by = (d: number) => ({ x: from.x + d, y: from.y + d });
  return {
    value: () => win.bounds, heard, from, to: by(30), past: by(50),
    told: (b) => [b],
    hide: win.setHidden,
    remove: () => hud.remove(win),
  };
};

describeHudEdits('a window moved by its titlebar', openWindow({ x: 140, y: 110 }));
describeHudEdits('a window resized by its edge', openWindow({ x: 219, y: 160 }));

const LENS: WidgetBounds = { x: 120, y: 120, width: 100, height: 100 };

function openLens({ hud, canvas, api }: HudCanvas, opts: Partial<LoupeOptions>): LoupeHandle {
  return createLoupe({
    hud, canvas, source: [], bounds: LENS, factor: 4, requestRedraw: () => api.requestRedraw(), camera: () => api.getView(), ...opts,
  } as LoupeOptions);
}

const RIM = rimOf(LENS, true, { width: 400, height: 400 });
const zoomAt = (stop: number) => RIM.track('zoom').at(stop / 6).point;

describeHudEdits<number>('a lens’s zoom', (on) => {
  const heard: unknown[] = [];
  const lens = openLens(on, { onFactorChange: (f) => heard.push(f) });
  return {
    value: () => lens.factor, heard, from: zoomAt(2), to: zoomAt(4), past: zoomAt(5),
    told: (f) => [f],
    hide: lens.window.setHidden,
    remove: lens.dispose,
  };
});

/** The aim's mode, and the world point of its pin. */
const aimOf = (lens: LoupeHandle) => ({ mode: lens.aimMode, ...(lens.aimMode === 'pinned' ? { at: lens.aim } : {}) });
type Aim = ReturnType<typeof aimOf>;

describeHudEdits<Aim>('a lens’s pin, dragged off its dock', (on) => {
  const heard: unknown[] = [];
  const lens = openLens(on, { onAimModeChange: (m) => heard.push(m) });
  return {
    value: () => aimOf(lens), heard, from: RIM.dock, to: { x: 320, y: 320 }, past: { x: 340, y: 60 },
    told: (a) => [a.mode],
    hide: lens.window.setHidden,
    remove: lens.dispose,
  };
}, { click: true });

describeHudEdits<Aim>('a lens’s pin, dragged by its target', (on) => {
  const heard: unknown[] = [];
  const lens = openLens(on, { onAimModeChange: (m) => heard.push(m) });
  const from = { x: 250, y: 250 };
  lens.pinAt(from);
  return {
    value: () => aimOf(lens), heard, from, to: { x: 320, y: 320 }, past: { x: 340, y: 60 },
    // The mode never changed, and the mode is all a pin's owner hears of.
    told: () => [],
    hide: lens.window.setHidden,
    remove: lens.dispose,
  };
});

describe('a HUD drag', () => {
  beforeEach(stubHudFonts);

  it('ends where its owner moves the window, putting nothing back', async () => {
    const on = await mountHudCanvas();
    const heard: unknown[] = [];
    const win = on.hud.window({ id: 'w', title: 'W', ...BOX, onMove: (b) => heard.push(b) });
    const mouse = mouseOn(on.canvas);
    mouse.press({ x: 140, y: 110 });
    mouse.move({ x: 170, y: 140 });
    const told = heard.length;
    const put = { ...BOX, x: 10, y: 20 };
    act(() => win.setBounds(put));
    mouse.move({ x: 200, y: 200 });
    mouse.release({ x: 210, y: 210 });
    await settled();
    expect(win.bounds).toEqual(put);
    expect(heard).toHaveLength(told);
  });

  it('puts a window back as its own report disposes it', async () => {
    const on = await mountHudCanvas();
    const heard: WidgetBounds[] = [];
    const win = on.hud.window({ id: 'w', title: 'W', ...BOX, onMove: (b) => { heard.push(b); win.dispose(); } });
    const mouse = mouseOn(on.canvas);
    mouse.press({ x: 140, y: 110 });
    mouse.move({ x: 170, y: 140 });
    mouse.move({ x: 200, y: 200 });
    mouse.release({ x: 200, y: 200 });
    await settled();
    expect(heard).toEqual([{ ...BOX, x: 130, y: 130 }, BOX]);
    expect(on.hud.widgets()).not.toContain(win);
  });

  it('goes on with the zoom while its pointer is far from the ring', async () => {
    const on = await mountHudCanvas();
    const heard: number[] = [];
    let lens!: LoupeHandle;
    await act(async () => { lens = openLens(on, { onFactorChange: (f) => heard.push(f) }); });
    const mouse = mouseOn(on.canvas);
    mouse.hover(zoomAt(2));
    mouse.press(zoomAt(2));
    // Straight below the lens's middle, nearest the last stop, and 110 px past the ring.
    const far = { x: 172, y: 344 };
    mouse.move(zoomAt(4));
    mouse.move(far);
    mouse.move({ x: far.x + 1, y: far.y });
    expect(lens.factor).toBe(64);
    mouse.release({ x: far.x + 1, y: far.y });
    await settled();
    expect(lens.factor).toBe(64);
    expect(heard).toEqual([16, 64]);
  });

  it('leaves a factor between stops alone when its thumb is clicked, and puts it back exactly', async () => {
    const on = await mountHudCanvas();
    const heard: number[] = [];
    let lens!: LoupeHandle;
    await act(async () => { lens = openLens(on, { factor: 5, onFactorChange: (f) => heard.push(f) }); });
    const mouse = mouseOn(on.canvas);
    mouse.hover(zoomAt(2));
    mouse.press(zoomAt(2));
    mouse.release(zoomAt(2));
    await settled();
    expect(heard).toEqual([]);
    mouse.press(zoomAt(2));
    mouse.move(zoomAt(4));
    mouse.move(zoomAt(2));
    mouse.release(zoomAt(2));
    await settled();
    expect(lens.factor).toBe(5);
  });

  it('commits a press on the zoom’s band as it lands', async () => {
    const on = await mountHudCanvas();
    const heard: number[] = [];
    let lens!: LoupeHandle;
    await act(async () => { lens = openLens(on, { onFactorChange: (f) => heard.push(f) }); });
    const mouse = mouseOn(on.canvas);
    mouse.hover(zoomAt(5));
    mouse.press(zoomAt(5));
    expect(lens.factor).toBe(32);
    mouse.release(zoomAt(5));
    await settled();
    expect(heard).toEqual([32]);
  });
});
