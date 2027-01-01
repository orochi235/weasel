import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import { DepRegistryProvider, useDepRegistry, useDepSource, type DepRegistry } from '../actions/depRegistry';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import type { ActionsRegistry } from '../actions/registry';
import type { ActionDeps } from '../actions/invoker';
import type { Contribution } from '../../contributions/types';
import { useGestureDispatcher } from './useGestureDispatcher';

const NO_ENTRIES = new Map();
const CHANNELS = { contextMenu: false, ingest: false } as const;

/** A command on the registry in scope, and an app-wide dispatcher with no canvas. */
function AppKeys({ run, yieldKeys }: { run: (by: string) => void; yieldKeys: boolean }) {
  const registry = useActionsRegistry() as ActionsRegistry;
  useEffect(() => registry.register({
    id: 'test.q', label: 'Q', requires: ['by' as never], defaultBinding: [{ kind: 'key', key: 'q' }, { kind: 'key', key: '[', mods: { alt: true, ctrl: true } }],
    invoker: { timing: 'immediate' as const, run: (deps: ActionDeps) => run(deps.by === 'canvas' ? 'canvas' : 'app') },
  }), [registry, run]);
  useGestureDispatcher({
    canvasRef: { current: null }, actions: registry, entriesById: NO_ENTRIES,
    channels: CHANNELS, keyboard: 'first', hears: 'own', yieldKeys,
  });
  return null;
}

/** A canvas dispatching on the same registry, so it hears every key the app does; its deps say `by: 'canvas'`,
 *  so a run says whose it is. It holds the keys once pressed, or from mount with `claim`. */
function Canvas({ claim }: { claim: boolean }) {
  return <DepRegistryProvider><CanvasIn claim={claim} /></DepRegistryProvider>;
}

function CanvasIn({ claim }: { claim: boolean }) {
  const registry = useActionsRegistry() as ActionsRegistry;
  const ref = useRef<HTMLDivElement>(null);
  useDepSource('by' as never, (() => 'canvas') as never);
  useGestureDispatcher({ canvasRef: ref, actions: registry, entriesById: NO_ENTRIES, channels: CHANNELS, claimKeys: claim });
  return <div ref={ref} data-testid="canvas" />;
}

/** A keyboard-off canvas that claims nothing. */
function OffCanvas() {
  const registry = useActionsRegistry() as ActionsRegistry;
  const ref = useRef<HTMLDivElement>(null);
  useGestureDispatcher({ canvasRef: ref, actions: registry, entriesById: NO_ENTRIES, channels: CHANNELS, keyboard: false });
  return <div ref={ref} data-testid="off" />;
}

function mount(yieldKeys: boolean, run: (by: string) => void, claim = false) {
  const r = render(
    <DepRegistryProvider><ActionsProvider><ActiveToolContextProvider>
      <AppKeys run={run} yieldKeys={yieldKeys} />
      <Canvas claim={claim} />
    </ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>,
  );
  const holdKeys = () => {
    fireEvent.pointerDown(r.getByTestId('canvas'), { button: 0, pointerId: 1 });
    fireEvent.pointerUp(r.getByTestId('canvas'), { button: 0, pointerId: 1 });
  };
  return { holdKeys };
}

const press = () => act(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true, cancelable: true }));
});

describe('useGestureDispatcher — yieldKeys', () => {
  it('hears a key while no canvas holds them', () => {
    const run = vi.fn();
    mount(true, run);
    press();
    expect(run.mock.calls).toEqual([['app']]);
  });

  it('hears none once a canvas on its registry claims the keys on mount, leaving the key to it', () => {
    const run = vi.fn();
    mount(true, run, true);
    press();
    expect(run.mock.calls).toEqual([['canvas']]);
  });

  it('leaves the key to that canvas, which runs it once', () => {
    const run = vi.fn();
    mount(true, run).holdKeys();
    press();
    expect(run.mock.calls).toEqual([['canvas']]);
  });

  it('a press on a canvas with its keyboard channel off does not make it hold the keys', () => {
    const run = vi.fn();
    render(
      <DepRegistryProvider><ActionsProvider><ActiveToolContextProvider>
        <AppKeys run={run} yieldKeys />
        <OffCanvas />
      </ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>,
    );
    fireEvent.pointerDown(document.querySelector('[data-testid="off"]')!, { button: 0, pointerId: 1 });
    press();
    expect(run.mock.calls).toEqual([['app']]);
  });

  it('hears the key again once the canvas that held them unmounts', () => {
    const run = vi.fn();
    const tree = (canvas: boolean) => (
      <DepRegistryProvider><ActionsProvider><ActiveToolContextProvider>
        <AppKeys run={run} yieldKeys />
        {canvas ? <Canvas claim={false} /> : null}
      </ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>
    );
    const r = render(tree(true));
    fireEvent.pointerDown(r.getByTestId('canvas'), { button: 0, pointerId: 1 });
    fireEvent.pointerUp(r.getByTestId('canvas'), { button: 0, pointerId: 1 });
    r.rerender(tree(false));
    press();
    expect(run.mock.calls).toEqual([['app']]);
  });

  it('without it, still hears the key while the canvas holds them', () => {
    const run = vi.fn();
    mount(false, run, true);
    press();
    expect(run.mock.calls).toEqual([['app']]);
  });

  it('yields AltGr text to the canvas keymap', () => {
    const run = vi.fn();
    openKeymap(run);
    const event = new KeyboardEvent('keydown', { key: '[', code: 'Digit8', ctrlKey: true, altKey: true, cancelable: true });
    Object.defineProperty(event, 'getModifierState', { value: (key: string) => key === 'AltGraph' });
    act(() => { window.dispatchEvent(event); });
    expect(run).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  it('yields repeats of a keystroke that closed the canvas keymap', () => {
    const run = vi.fn();
    openKeymap(run, true);
    press();
    const repeat = new KeyboardEvent('keydown', { key: 'q', repeat: true, cancelable: true });
    act(() => { window.dispatchEvent(repeat); });
    expect(run.mock.calls).toEqual([['keymap']]);
    expect(repeat.defaultPrevented).toBe(true);
  });

  it.each([false, true])('settles a cascading keymap when the app takes its next key, held: %s', (held) => {
    const run = vi.fn();
    let deps: DepRegistry | undefined;
    const entry: Contribution = { ...ARRANGE, eligibility: { keymap: { unbound: 'cascade' } }, bindings: [] };
    const entries = new Map([[entry.id, entry]]);
    render(
      <DepRegistryProvider><ActionsProvider><ActiveToolContextProvider>
        <AppKeys run={run} yieldKeys />
        <DepRegistryProvider><ActionsProvider>
          <KeymapCanvas run={run} entries={entries} reach={(d) => { deps = d; }} />
        </ActionsProvider></DepRegistryProvider>
      </ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>,
    );
    const stack = deps!.get('keymaps')!;
    act(() => { stack.push('arrange', 'Arrange', held ? { heldBy: 'leader' } : {}); });
    press();
    expect(run.mock.calls).toEqual([['app']]);
    if (held) act(() => { stack.release('leader'); });
    expect(stack.open()).toEqual([]);
  });

  it('leaves a key to the open keymap of a canvas in a scope below that holds the keys', () => {
    const run = vi.fn();
    let deps: DepRegistry | undefined;
    render(
      <DepRegistryProvider><ActionsProvider><ActiveToolContextProvider>
        <AppKeys run={run} yieldKeys />
        <DepRegistryProvider><ActionsProvider>
          <KeymapCanvas run={run} reach={(d) => { deps = d; }} />
        </ActionsProvider></DepRegistryProvider>
      </ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>,
    );
    press();
    act(() => { deps!.get('keymaps')!.push('arrange', 'Arrange'); });
    press();
    expect(run.mock.calls).toEqual([['app'], ['keymap']]);
  });
});

describe('useGestureDispatcher — yieldKeys and a keymap binding its gates bar', () => {
  /** The app's Ctrl+Alt+[ and a canvas keymap that binds the chord held, on an action `enabled` or not. */
  function pressChord(enabled: boolean) {
    const run = vi.fn();
    openKeymap(run, false, enabled);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '[', ctrlKey: true, altKey: true, cancelable: true })); });
    return run.mock.calls;
  }

  it('runs the app shortcut when the held binding of the chord is disabled', () => {
    expect(pressChord(false)).toEqual([['app']]);
  });

  it('leaves the chord to the held binding when it is enabled', () => {
    expect(pressChord(true)).toEqual([['held']]);
  });
});

describe('useGestureDispatcher — yieldKeys with the canvas in an iframe', () => {
  /** The app on this window, and in an iframe a canvas holding the keys. */
  function mountFramed(canvas: ReactNode, run: (by: string) => void) {
    const doc = document.body.appendChild(document.createElement('iframe')).contentDocument!;
    const container = doc.body.appendChild(doc.createElement('div'));
    render(
      <DepRegistryProvider><ActionsProvider><ActiveToolContextProvider>
        <AppKeys run={run} yieldKeys />
        {createPortal(canvas, container)}
      </ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>,
    );
  }

  it('keeps a key pressed in this window, which a keymap open in the iframe cannot take', () => {
    const run = vi.fn();
    let deps: DepRegistry | undefined;
    mountFramed(
      <DepRegistryProvider><ActionsProvider>
        <KeymapCanvas run={run} reach={(d) => { deps = d; }} />
      </ActionsProvider></DepRegistryProvider>, run,
    );
    act(() => { deps!.get('keymaps')!.push('arrange', 'Arrange'); });
    press();
    expect(run.mock.calls).toEqual([['app']]);
  });

  it('keeps a key pressed in this window though a canvas on its own registry holds the keys in the iframe', () => {
    const run = vi.fn();
    mountFramed(<Canvas claim />, run);
    press();
    expect(run.mock.calls).toEqual([['app']]);
  });
});

function openKeymap(run: (by: string) => void, close = false, held = true) {
  let deps: DepRegistry | undefined;
  render(
    <DepRegistryProvider><ActionsProvider><ActiveToolContextProvider>
      <AppKeys run={run} yieldKeys />
      <DepRegistryProvider><ActionsProvider>
        <KeymapCanvas run={run} reach={(d) => { deps = d; }} close={close} held={held} />
      </ActionsProvider></DepRegistryProvider>
    </ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>,
  );
  act(() => { deps?.get('keymaps')?.push('arrange', 'Arrange'); });
}

const ARRANGE: Contribution = { id: 'arrange', eligibility: { keymap: true }, bindings: [
  { spec: { kind: 'key', key: 'q' }, actionId: 'test.inside' },
  { spec: { kind: 'keyHeld', key: '[', mods: { alt: true, ctrl: true } }, actionId: 'test.held' },
] };
const KEYMAP_ENTRIES = new Map([[ARRANGE.id, ARRANGE]]);

/** A canvas in its own scope that claims the keys, with a keymap binding the app's key to an action of its own. */
function KeymapCanvas({ run, reach, close = false, held = true, entries = KEYMAP_ENTRIES }: {
  run: (by: string) => void; reach: (deps: DepRegistry) => void; close?: boolean; held?: boolean; entries?: ReadonlyMap<string, Contribution>;
}) {
  const registry = useActionsRegistry() as ActionsRegistry;
  const ref = useRef<HTMLDivElement>(null);
  const deps = useDepRegistry();
  reach(deps);
  useEffect(() => registry.register({
    id: 'test.inside', label: 'Inside', invoker: { timing: 'immediate' as const, run: () => {
      run('keymap');
      if (close) deps.get('keymaps')?.closeInnermost();
    } },
  }), [registry, run, deps, close]);
  useEffect(() => registry.register({
    id: 'test.held', label: 'Held', enabled: () => held || 'off',
    invoker: { timing: 'ongoing' as const, start: () => { run('held'); return { onEnd: () => {} }; } },
  }), [registry, run, held]);
  useGestureDispatcher({ canvasRef: ref, actions: registry, entriesById: entries, channels: CHANNELS, claimKeys: true });
  return <div ref={ref} />;
}
