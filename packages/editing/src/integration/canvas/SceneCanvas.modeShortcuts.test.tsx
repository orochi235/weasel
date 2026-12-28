/**
 * A mode's declared shortcuts reach the canvas's dispatcher as bindings gated
 * on the active mode, installed by the `createModeShortcutsContribution` contribution.
 */
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { act, cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { createModeRegistry, DEFAULT_MODES, NORMAL, type ModeDefinition, type ModeRegistry } from '@weasel-js/modes';
import { createModeShortcutsContribution, type ModeShortcutHandlers } from '@weasel-js/routing';
import { isApplePlatform } from '@weasel-js/gestures';
import { SceneCanvas } from '@weasel-js/core';
import type { ToolsApi } from '@weasel-js/core';
import { createScene, asNodeId } from '@weasel-js/core/engine';
import { drawPreset } from '../../presets/composites';

type D = { kind: 'rect' };
type L = 'main';
type P = { x: number; y: number; width: number; height: number };

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const ID = asNodeId('a');
/** A soft mode that still lets a drag marquee, so a gesture can be in flight when Escape lands. */
const WORKING: ModeDefinition = { ...NORMAL, id: 'working', label: 'Working', exit: { shortcut: 'Escape' } };
/** A mode that starts on a tool of its own, as path edit starts on path-tools' anchors tool. */
const TOOLED: ModeDefinition = { ...NORMAL, id: 'tooled', label: 'Tooled', defaultTool: 'select', exit: { shortcut: 'Escape' } };

function setup(initial: string, handlers: ModeShortcutHandlers, { wireMode = true } = {}) {
  const registry: ModeRegistry = createModeRegistry({ modes: [...DEFAULT_MODES, WORKING, TOOLED], initial });
  const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: ID, kind: 'mark', data: { kind: 'rect' }, layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 } });
  scene.setSelection([ID]);
  const tools: { current?: ToolsApi } = {};
  const { container } = render(
    <SceneCanvas features={[drawPreset]} scene={scene} layers={{}} width={64} height={64}
      ambient={[createModeShortcutsContribution(registry, handlers)]} onToolsCreated={(t) => { tools.current = t; }}
      {...(wireMode ? { modes: registry } : {})} />,
  );
  const key = (key: string, init: KeyboardEventInit = {}) => act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
  });
  const canvas = container.querySelector('canvas')!;
  const pointer = (type: string, x: number, y: number) => act(() => {
    canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: 1 }));
  });
  return { registry, scene, key, pointer, tools, selected: () => scene.getSelection() };
}

describe('mode shortcuts', () => {
  it("leave a soft mode on its exit shortcut, ahead of Escape's clear-selection", () => {
    const exit = vi.fn();
    const t = setup('path-edit', { exit });
    t.key('Escape');
    expect(exit).toHaveBeenCalledOnce();
    expect(t.selected()).toEqual([ID]);
  });

  it('uses the shared registry to enter path edit and leave it by key', () => {
    const t = setup('normal', {
      enter: (id) => t.registry.setMode(id),
      exit: () => t.registry.setMode('normal'),
    });
    t.key('Enter');
    expect(t.registry.current().id).toBe('path-edit');
    t.key('Escape');
    expect(t.registry.current().id).toBe('normal');
  });

  it('bind Escape once per mode, so no route conflict is reported for it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setup('path-edit', { exit: vi.fn() });
    const conflicts = warn.mock.calls.map((c) => String(c[0])).filter((m) => m.includes('route conflict') && m.includes('Escape'));
    warn.mockRestore();
    expect(conflicts).toEqual([]);
  });

  it("return to the mode's default tool on Escape first, and leave on the next", () => {
    const exit = vi.fn();
    const t = setup('tooled', { exit });
    expect(t.tools.current?.active).toBe('select');
    act(() => t.tools.current!.setActive('hand'));
    t.key('Escape');
    expect(exit).not.toHaveBeenCalled();
    expect(t.tools.current?.active).toBe('select');
    t.key('Escape');
    expect(exit).toHaveBeenCalledOnce();
  });

  it('leave Escape to the rest of the ladder in a mode that declares nothing for it', () => {
    const exit = vi.fn();
    const cancel = vi.fn();
    const t = setup('normal', { exit, cancel });
    t.key('Escape');
    expect(exit).not.toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();
    expect(t.selected()).toEqual([]);
  });

  it('yield to cancelling a gesture in flight', () => {
    const exit = vi.fn();
    const t = setup('working', { exit });
    t.pointer('pointerdown', 40, 40);
    t.pointer('pointermove', 55, 55);
    t.key('Escape');
    expect(exit).not.toHaveBeenCalled();
    t.pointer('pointerup', 55, 55);
    t.key('Escape');
    expect(exit).toHaveBeenCalledOnce();
  });

  it('commit and cancel a strict mode', () => {
    const commit = vi.fn();
    const cancel = vi.fn();
    const t = setup('free-transform', { commit, cancel });
    t.key('Enter');
    expect(commit).toHaveBeenCalledOnce();
    t.key('Escape');
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('commit a strict mode on Enter, and enter no mode from inside one', () => {
    const commit = vi.fn();
    const enter = vi.fn();
    const t = setup('free-transform', { commit, enter, canEnter: () => true });
    t.key('Enter');
    t.key('c');
    expect(commit).toHaveBeenCalledOnce();
    expect(enter).not.toHaveBeenCalled();
  });

  it('discard a soft mode on Cmd+Escape on a Mac, and only discard', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const exit = vi.fn();
    const discard = vi.fn();
    const t = setup('path-edit', { exit, discard });
    t.key('Escape', { metaKey: true });
    expect(discard).toHaveBeenCalledOnce();
    expect(exit).not.toHaveBeenCalled();
  });

  it('bind no discard key off a Mac, where Ctrl+Escape is the Start menu', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Win32');
    const discard = vi.fn();
    const t = setup('path-edit', { discard });
    t.key('Escape', { ctrlKey: true });
    t.key('Escape', { metaKey: true });
    expect(discard).not.toHaveBeenCalled();
  });

  it('enter a mode from another one, unless the handler says it cannot', () => {
    const enter = vi.fn();
    let ready = false;
    const t = setup('normal', { enter, canEnter: () => ready });
    const mac = isApplePlatform();
    const modAltT = { code: 'KeyT', altKey: true, metaKey: mac, ctrlKey: !mac };
    t.key('†', modAltT);
    expect(enter).not.toHaveBeenCalled();
    ready = true;
    t.key('†', modAltT);
    expect(enter).toHaveBeenCalledWith('free-transform');
  });

  it('bind no role the handlers leave out', () => {
    const t = setup('path-edit', {});
    t.key('Escape');
    expect(t.selected()).toEqual([]);
  });

  it('stay inert on a canvas with no mode wired, rather than swallow the key', () => {
    const exit = vi.fn();
    const t = setup('path-edit', { exit }, { wireMode: false });
    t.registry.setMode('normal');
    t.key('Escape');
    expect(exit).not.toHaveBeenCalled();
    expect(t.selected()).toEqual([]);
  });
});
