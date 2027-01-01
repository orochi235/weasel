import { describe, expect, it, vi } from 'vitest';
import { createDispatchCore, holdSurface, type DispatchCoreSources } from '../dispatchCore';
import { createDispatcher } from '../dispatcher';
import { makeCtx, makeRegistry, ongoingAction } from '../testing/dispatcherStubs';
import { trackDispatchers } from '../surface/trackDispatchers';
import type { InputEvent } from './matcher';
import type { ViewIdResolver } from '../contract/gestureDispatcherOptions';

/** A resolver that pins a pressed pointer to `pinTo` and routes everything else to `elsewhere`. */
function resolver(pinTo: string, elsewhere: string) {
  const pins = new Map<number, string>();
  const r: ViewIdResolver = {
    begin: vi.fn((pointerId: number) => { pins.set(pointerId, pinTo); return { id: pinTo }; }),
    at: vi.fn((pointerId: number | null) => ({ id: (pointerId !== null ? pins.get(pointerId) : undefined) ?? elsewhere })),
    end: vi.fn((pointerId: number) => { pins.delete(pointerId); }),
  };
  return r;
}

describe('a pointer pinned to a view', () => {
  it('stays routed to it, and is unpinned by the resolver that pinned it, after the host replaces its resolver', () => {
    const first = resolver('A', 'A');
    const second = resolver('B', 'B');
    let current = first;
    const targets = [{ id: 'A', dispatcher: createDispatcher() }, { id: 'B', dispatcher: createDispatcher() }];
    const core = createDispatchCore({
      canvas: null,
      root: () => ({ id: null, dispatcher: createDispatcher() }),
      views: () => ({ targets: () => targets, resolver: current }),
    } as unknown as DispatchCoreSources);
    core.routeDown(1, 0, 0);
    current = second;
    core.routeAt(1, 100, 0);
    expect(core.routedView()).toBe('A');
    core.routeRelease(1);
    expect(first.end).toHaveBeenCalledWith(1);
    expect(second.end).not.toHaveBeenCalled();
    core.routeAt(1, 100, 0);
    expect(core.routedView()).toBe('B');
  });

  it('stays with the root it went down in, and out of the resolver, when the host adds views before its release', () => {
    const added = resolver('A', 'A');
    const root = createDispatcher();
    let views: { targets: () => { id: string; dispatcher: ReturnType<typeof createDispatcher> }[]; resolver: ViewIdResolver } | undefined;
    const core = createDispatchCore({ canvas: null, root: () => ({ id: null, dispatcher: root }), views: () => views } as unknown as DispatchCoreSources);
    core.routeDown(1, 0, 0);
    const addedDispatcher = createDispatcher();
    views = { targets: () => [{ id: 'A', dispatcher: addedDispatcher }], resolver: added };
    core.routeAt(1, 100, 0);
    expect(core.routedView()).toBeNull();
    core.routeRelease(1);
    expect(added.end).not.toHaveBeenCalled();
    core.routeAt(1, 100, 0);
    expect(core.routedView()).toBe('A');
  });
});

describe('a context taken for one view', () => {
  it("keeps that view's deps and rules after the routing moves to another view", () => {
    const canvas = document.createElement('canvas');
    const base = { register: vi.fn(), get: vi.fn(() => 'canvas') };
    const view = (id: string) => ({ id, dispatcher: createDispatcher(), deps: () => ({ camera: `${id}-camera` }), getRuleCtx: () => ({ view: id }) });
    const targets = [view('A'), view('B')];
    const core = createDispatchCore({
      canvas,
      root: () => ({ id: null }),
      views: () => ({ targets: () => targets, resolver: resolver('A', 'A') }),
      context: () => ({ depRegistry: base }),
      clientToLocal: () => undefined,
    } as unknown as DispatchCoreSources);
    core.setRoutedView('A');
    const ctx = core.ctxNow();
    core.setRoutedView('B');
    expect(ctx.viewId).toBe('A');
    expect(ctx.depRegistry.get('inputSurface')).toBe(canvas);
    expect(ctx.depRegistry.get('camera' as never)).toBe('A-camera');
    expect(ctx.getRuleCtx?.()).toEqual({ view: 'A' });
    expect(core.ctxNow().depRegistry.get('camera' as never)).toBe('B-camera');
  });
});


describe('view replacement during input', () => {
  const mods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
  const down = { kind: 'pointerdown', pointerId: 1, x: 0, y: 0, clientX: 0, clientY: 0, ...mods } satisfies InputEvent;
  function setup() {
    const root = { id: null, dispatcher: createDispatcher() };
    const panel = { id: 'panel', dispatcher: createDispatcher() };
    const targets = [panel];
    const panelResolver = resolver('panel', 'panel');
    const onEnd = vi.fn();
    const context = makeCtx({ actions: makeRegistry([
      ongoingAction('drag', { kind: 'drag' }, vi.fn(() => ({ onEnd }))),
      ongoingAction('hold', { kind: 'keyHeld', key: 'h' }, vi.fn(() => ({ onEnd }))),
    ]) });
    const src = {
      canvas: null,
      root: () => root,
      views: () => ({ targets: () => targets, resolver: panelResolver }),
      context: () => context,
      clientToLocal: () => undefined,
      uses: () => {},
      disposed: () => false,
    } as unknown as DispatchCoreSources;
    return { core: createDispatchCore(src), root, panel, targets, onEnd };
  }

  it.each([false, true])('releases the original drag when its view is removed (replacement: %s)', (replace) => {
    const { core, panel, targets, onEnd } = setup();
    core.routeDown(1, 0, 0);
    core.dispatch(down);
    targets.splice(0, 1, ...(replace ? [{ id: 'panel', dispatcher: createDispatcher() }] : []));
    core.routeAt(1, 20, 0);
    expect(core.dispatch({ ...down, kind: 'pointerup', x: 20, clientX: 20 })).toBe('handled');
    expect(panel.dispatcher.inFlight().size).toBe(0);
    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ viewId: 'panel' }), 'commit');
  });

  it('routes a buffered press to root when the pinned view was replaced before it opened', () => {
    const { core, root, targets } = setup();
    core.routeDown(1, 0, 0);
    targets.splice(0, 1, { id: 'panel', dispatcher: createDispatcher() });
    core.routeAt(1, 20, 0);
    expect(core.dispatcherNow()).toBe(root.dispatcher);
  });

  it('invalidates a saved root route when its dispatcher changes', () => {
    const { core, root } = setup();
    const saved = core.saveRoute();
    root.dispatcher = createDispatcher();
    expect(core.restoreRoute(saved)).toBe(false);
  });

  it('falls back to root from a restored view that closed holding nothing', () => {
    const { core, root, targets } = setup();
    core.setRoutedView('panel');
    core.restoreRoute(core.saveRoute());
    targets.splice(0, 1);
    expect(core.dispatcherNow()).toBe(root.dispatcher);
  });

  it('keeps the view context of a held key whose dispatcher is no longer live', () => {
    const { core, panel, targets, onEnd } = setup();
    core.setRoutedView('panel');
    core.dispatch({ kind: 'keyHeld', phase: 'down', key: 'h', ...mods });
    targets.splice(0, 1);
    core.setRoutedView(null);
    core.dispatch({ kind: 'keyHeld', phase: 'up', key: 'h', ...mods }, panel.dispatcher);
    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ viewId: 'panel' }), 'commit');
  });
});


it.each(['wheel', 'contextmenu'])('gives keys to the first keyboard-enabled dispatcher on an unhandled %s', (type) => {
  const canvas = document.createElement('canvas');
  const first = vi.fn();
  const second = vi.fn();
  const removeFirst = holdSurface(canvas, {}, first);
  const removeSecond = holdSurface(canvas, { wheel: true }, second);
  const core = createDispatchCore({
    canvas,
    actions: () => ({ activate: second }),
    takeKeys: second,
  } as unknown as DispatchCoreSources);
  try {
    const event = new MouseEvent(type);
    core.activate(event);
    expect(first).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
    core.activateHandled(event);
    expect(first).toHaveBeenCalledOnce();
  } finally {
    removeSecond();
    removeFirst();
  }
});

it('does not dispatch or resubscribe when reconciliation disposes the surface', () => {
  const previous = createDispatcher();
  const next = createDispatcher();
  const handled = vi.spyOn(next, 'handleInput');
  const subscribed = vi.spyOn(next, 'subscribe');
  let disposed = false;
  let live = [previous, next];
  const tracked = trackDispatchers({
    dispatchers: () => live,
    dispatchersChanged: () => () => {},
    requestRedraw: () => {},
  }, () => {}, () => disposed);
  const context = makeCtx({ actions: makeRegistry([
    ongoingAction('hold', { kind: 'keyHeld', key: 'h' }, vi.fn(() => ({
      onEnd: () => { disposed = true; tracked.stop(); },
    }))),
  ]) });
  const core = createDispatchCore({
    canvas: null,
    root: () => ({ id: null, dispatcher: next }),
    views: () => undefined,
    context: () => context,
    clientToLocal: () => undefined,
    uses: tracked.uses,
    disposed: () => disposed,
  } as unknown as DispatchCoreSources);
  const down = {
    kind: 'keyHeld', phase: 'down', key: 'h', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
  } satisfies InputEvent;
  expect(core.dispatch(down, previous)).toBe('handled');
  live = [next];
  expect(core.dispatch(down)).toBe('unhandled');
  expect(handled).not.toHaveBeenCalled();
  expect(subscribed).toHaveBeenCalledOnce();
});

it('measures drag and wheel points in the same pixels on a scaled surface', () => {
  const canvas = document.createElement('canvas');
  Object.defineProperties(canvas, { offsetWidth: { value: 100 }, offsetHeight: { value: 100 } });
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
  const dispatcher = createDispatcher();
  const move = vi.fn();
  const context = makeCtx({ actions: makeRegistry([
    ongoingAction('drag', { kind: 'drag' }, vi.fn(() => ({ onMove: move }))),
  ]) });
  const core = createDispatchCore({
    canvas,
    root: () => ({ id: null, dispatcher }),
    views: () => undefined,
    context: () => context,
    clientToLocal: () => undefined,
    uses: () => true,
    disposed: () => false,
  } as unknown as DispatchCoreSources);
  const down = {
    kind: 'pointerdown', pointerId: 1, x: 0, y: 0, clientX: 0, clientY: 0,
    altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
  } satisfies InputEvent;
  core.dispatch(down);
  core.dispatch({ ...down, kind: 'pointermove', x: 20, clientX: 40 });
  expect(core.toViewLocal(40, 0)).toEqual({ x: 20, y: 0 });
  expect(move).toHaveBeenCalledWith(expect.objectContaining({ drag: expect.objectContaining({ screenDelta: { x: 20, y: 0 } }) }));
});
