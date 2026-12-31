/** The pen's rubber band snaps as a click would with the modifiers held, and moves when one changes. */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, createEvent } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { createPointerStore } from '@weasel-js/routing/react';
import { createScene, SceneCanvas, type HeldModifiers, type RectPose, type Scene } from '@weasel-js/core';
import type { ModifierState } from '@weasel-js/routing';
import { gridSnapSourceForTests as gridSource } from '@weasel-js/core/test-seams';
import { KIT_TOOL_IDS } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { pathToolsPreset } from '../featurePresets';
import { usePathToolsTools } from '../toolSets';
import { createPenPreviewLayer } from './penPreviewLayer';
import { NO_MODS, setup } from './testing/penHarness';

// The real layer, recorded: the pen hands its state to nothing else.
vi.mock('./penPreviewLayer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./penPreviewLayer')>();
  return { ...actual, createPenPreviewLayer: vi.fn(actual.createPenPreviewLayer) };
});

function keys() {
  let held = NO_MODS;
  const subs = new Set<() => void>();
  const dep: HeldModifiers = { get: () => held, subscribe: (fn) => { subs.add(fn); return () => { subs.delete(fn); }; } };
  return { dep, subs, hold: (mods: Partial<ModifierState>) => { held = { ...NO_MODS, ...mods }; act(() => { for (const fn of subs) fn(); }); } };
}

describe('the pen trail under held modifiers', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('lands where a click would, and follows a modifier under a still pointer', () => {
    const pointer = createPointerStore(), held = keys();
    const p = setup({ deps: { pointer, heldModifiers: held.dep }, snap: [gridSource(10)] });
    p.click(0, 0);
    act(() => { pointer.set({ world: { x: 52, y: 13 }, viewId: null }); });
    expect(p.scratch.cursor).toEqual({ x: 50, y: 10 });
    held.hold({ ctrl: true });
    expect(p.scratch.cursor).toEqual({ x: 52, y: 13 });
    held.hold({});
    expect(p.scratch.cursor).toEqual({ x: 50, y: 10 });
  });

  it.each([{ shift: true }, { ctrl: true }, { ctrl: true, shift: true }])('shows where a click under %o lands', (mods) => {
    const pointer = createPointerStore(), held = keys();
    const p = setup({ deps: { pointer, heldModifiers: held.dep }, snap: [gridSource(10)] });
    p.click(0, 0);
    act(() => { pointer.set({ world: { x: 52, y: 13 }, viewId: null }); });
    held.hold(mods);
    const shown = { ...p.scratch.cursor! };
    const place = p.actionOf('pen.placeAnchor').invoker;
    if (place?.timing !== 'immediate') throw new Error('pen.placeAnchor is not immediate');
    act(() => { place.run(p.deps, { press: { x: 52, y: 13 }, mods: { ...NO_MODS, ...mods } } as never); });
    expect(p.scratch.current!.anchors.at(-1)).toMatchObject(shown);
  });

  it.each([
    { platform: 'MacIntel', mod: { meta: true }, other: { ctrl: true } },
    { platform: 'Win32', mod: { ctrl: true }, other: { meta: true } },
  ])('hints no close on $platform while the key held makes a click finish the path open', ({ platform, mod, other }) => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform);
    const pointer = createPointerStore(), held = keys();
    const p = setup({ deps: { pointer, heldModifiers: held.dep } });
    p.click(0, 0); p.click(100, 0); p.click(100, 100);
    act(() => { pointer.set({ world: { x: 2, y: 2 }, viewId: null }); });
    expect(p.scratch.closeHintActive).toBe(true);
    held.hold(mod);
    expect(p.scratch.closeHintActive).toBe(false);
    expect(p.scratch.cursor).toEqual({ x: 0, y: 0 });
    held.hold(other);
    expect(p.scratch.closeHintActive).toBe(true);
    held.hold({});
    expect(p.scratch.closeHintActive).toBe(true);
    held.hold(mod);
    expect(p.modClick(2, 2)).toBe(true);
    expect(p.adapter.added.map((a) => a.closed)).toEqual([false]);
  });

  it('lets go of the modifiers with the path', () => {
    const pointer = createPointerStore(), held = keys();
    const p = setup({ deps: { pointer, heldModifiers: held.dep } });
    p.click(0, 0);
    expect(held.subs.size).toBe(1);
    p.escape();
    expect(held.subs.size).toBe(0);
  });
});

function PenCanvas({ scene }: { scene: Scene<unknown, 'main', RectPose> }) {
  return (
    <SceneCanvas
      features={[presets.draw, pathToolsPreset]} tools={usePathToolsTools()} scene={scene} width={200} height={200} layers={{}}
      defaultTools={KIT_TOOL_IDS} defaultActiveTool="pen" snap={{ sources: [gridSource(10)] }}
    />
  );
}

describe('the pen trail on a canvas', () => {
  beforeAll(() => {
    const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
    proto.getContext = vi.fn(() => null);
    proto.setPointerCapture = vi.fn();
    proto.releasePointerCapture = vi.fn();
  });
  afterEach(cleanup);

  it('hears a modifier from the keyboard', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const canvas = render(<PenCanvas scene={scene} />).container.querySelector('canvas')!;
    const scratch = vi.mocked(createPenPreviewLayer).mock.lastCall![0].state;
    const send = (type: 'pointerDown' | 'pointerUp' | 'pointerMove', x: number, y: number) => {
      const ev = createEvent[type](canvas, { pointerId: 1, button: 0, isPrimary: true });
      Object.defineProperty(ev, 'clientX', { value: x });
      Object.defineProperty(ev, 'clientY', { value: y });
      act(() => { canvas.dispatchEvent(ev); });
    };
    const key = (type: 'keydown' | 'keyup', ctrlKey: boolean) =>
      act(() => { window.dispatchEvent(new KeyboardEvent(type, { key: 'Control', code: 'ControlLeft', ctrlKey, bubbles: true })); });
    send('pointerDown', 12, 18);
    send('pointerUp', 12, 18);
    send('pointerMove', 63, 47);
    expect(scratch.cursor).toEqual({ x: 60, y: 50 });
    key('keydown', true);
    expect(scratch.cursor).toEqual({ x: 63, y: 47 });
    key('keyup', false);
    expect(scratch.cursor).toEqual({ x: 60, y: 50 });
  });
});
