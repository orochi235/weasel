import { describe, it, expect, vi, afterEach } from 'vitest';
import type { AimSource, ViewMarkerGrab, ViewMarkerHost, ViewMarkerProps } from 'domains/viewports/viewMarker';
import { rectAim } from 'domains/viewports/aim';
import { createViewMarkerRegistry, type RegisteredMarker } from './viewMarkers';

function registry() {
  const markers = new Set<RegisteredMarker>();
  const reg = createViewMarkerRegistry(markers, {
    host: { aimOf: () => null, setAim: () => false, canSetAim: () => false },
    surface: () => null,
    resolve: () => undefined,
    changed: () => {},
  });
  const layerOf = (props: () => ViewMarkerProps) => [...markers].find((m) => m.props === props)!.layer;
  return { layerOf, reg };
}

const error = vi.spyOn(console, 'error').mockImplementation(() => {});
afterEach(() => error.mockClear());

describe('registerMarker', () => {
  it('lets a marker skipped for a taken id take over when the holder leaves', () => {
    const { layerOf, reg } = registry();
    const first = (): ViewMarkerProps => ({ id: 'm', source: null, target: 'pip' });
    const second = (): ViewMarkerProps => ({ id: 'm', source: null, target: 'pip' });
    const off = reg.registerMarker(first);
    reg.registerMarker(second);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('marker "m" is already on this surface'));
    expect(reg.markerLayers('pip')).toEqual([layerOf(first)]);
    off();
    expect(reg.markerLayers('pip')).toEqual([layerOf(second)]);
  });

  it('keeps a marker registered twice until both registrations leave', () => {
    const { reg } = registry();
    const props = (): ViewMarkerProps => ({ id: 'm', source: null, target: 'pip' });
    const first = reg.registerMarker(props);
    const second = reg.registerMarker(props);
    reg.markerLayers('pip');
    expect(error).toHaveBeenCalledTimes(1);
    second();
    second();
    expect(reg.markerLayers('pip')).toHaveLength(1);
    first();
    expect(reg.markerLayers('pip')).toHaveLength(0);
  });

  it('skips a marker whose props change to an id another marker holds', () => {
    const { layerOf, reg } = registry();
    let id = 'b';
    const a = (): ViewMarkerProps => ({ id: 'a', source: null, target: 'pip' });
    const b = (): ViewMarkerProps => ({ id, source: null, target: 'pip' });
    reg.registerMarker(a);
    reg.registerMarker(b);
    expect(reg.markerLayers('pip')).toHaveLength(2);
    id = 'a';
    expect(reg.markerLayers('pip')).toEqual([layerOf(a)]);
    expect(error).toHaveBeenCalledTimes(1);
    reg.markerLayers('pip');
    expect(error).toHaveBeenCalledTimes(1);
  });
});

describe('createViewMarkerRegistry', () => {
  it.each([
    { rect: { x: 0, y: 0, width: 200, height: 100 }, clip: { x: 0, y: 0, width: 100, height: 100 } },
    { rect: { x: -100, y: 0, width: 200, height: 100 } },
    { rect: { x: 0, y: 0, width: 200, height: 100 }, within: [{ x: 0, y: 0, width: 100, height: 100 }] },
    { rect: { x: 0, y: 0, width: 100, height: 100 }, shape: 'round' as const },
  ])('leaves marker interior presses to the view when the marker fills its visible frame', (frame) => {
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const registry = createViewMarkerRegistry(new Set<RegisteredMarker>(), {
      host: { aimOf: () => null, setAim: () => false, canSetAim: () => false },
      surface: () => ({ view: () => view, dims: () => ({ width: 400, height: 300 }) }),
      resolve: () => ({ id: 'pip', view, ...frame }),
      changed: () => {},
    });
    const x = frame.rect.x < 0 ? 100 : 0;
    const source = {
      aim: () => rectAim(null, { x: x + 3, y: 3, width: 94, height: 94 }),
      setAim: vi.fn(),
    };
    registry.gateMarkers(() => true);
    registry.registerMarker(() => ({ id: 'm', source, target: 'pip' }));
    const layer = registry.markerLayers('pip')[0]!;
    expect(registry.markerHit('pip', layer, { x: x + 50, y: 50 })).toBeNull();
    expect(registry.markerHit('pip', layer, { x: x + 50, y: 3 })).not.toBeNull();
  });

  it('lists a marker in the frame it registered for until it registers again', () => {
    const registry = createViewMarkerRegistry(new Set<RegisteredMarker>(), {
      host: {} as ViewMarkerHost, surface: () => null, resolve: () => undefined, changed: vi.fn(),
    });
    let props: ViewMarkerProps = { id: 'm', source: 'a', target: null };
    const read = (): ViewMarkerProps => props;
    const off = registry.registerMarker(read);
    props = { ...props, target: 'pip' };
    // Root's list is memoized on registrations and a view's is read each frame; both answer the same.
    expect(registry.markerLayers(null)).toHaveLength(1);
    expect(registry.markerLayers('pip')).toHaveLength(0);

    off();
    registry.registerMarker(read);
    expect(registry.markerLayers(null)).toHaveLength(0);
    expect(registry.markerLayers('pip')).toHaveLength(1);
  });
});

describe('a drag on a marker whose source is an aim by value', () => {
  /** A registry on a 400 × 300 surface at identity, with markers open, and one marker outlining (100, 100)–(200, 200). */
  function pressed() {
    const reg = createViewMarkerRegistry(new Set<RegisteredMarker>(), {
      host: { aimOf: () => null, setAim: () => false, canSetAim: () => false },
      surface: () => ({ view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), dims: () => ({ width: 400, height: 300 }) }),
      resolve: () => undefined,
      changed: () => {},
    });
    reg.gateMarkers(() => true);
    const setAim = vi.fn();
    const source: AimSource = { aim: () => rectAim(null, { x: 100, y: 100, width: 100, height: 100 }), setAim };
    let props: ViewMarkerProps = { id: 'm', source, target: null };
    const off = reg.registerMarker(() => props);
    const grab = (reg.markerHit(null, reg.markerLayers(null)[0]!, { x: 150, y: 150 })!.payload as ViewMarkerGrab);
    const wait = (replacement: AimSource) =>
      reg.registerMarker(() => ({ id: 'm', target: null, source: replacement }));
    return { grab, setAim, off, source, wait, set: (next: ViewMarkerProps) => { props = next; } };
  }

  it('writes nothing more once the marker is unregistered', () => {
    const { grab, setAim, off } = pressed();
    grab.moveTo({ x: 160, y: 150 });
    expect(setAim).toHaveBeenCalledTimes(1);
    off();
    grab.moveTo({ x: 170, y: 150 });
    expect(setAim).toHaveBeenCalledTimes(1);
  });

  it('does not move a waiting marker that takes over the pressed marker’s id', () => {
    const { grab, setAim, off, source, wait } = pressed();
    const replacement = vi.fn();
    wait({ ...source, setAim: replacement });
    off();
    grab.moveTo({ x: 170, y: 150 });
    expect(setAim).not.toHaveBeenCalled();
    expect(replacement).not.toHaveBeenCalled();
  });

  it('writes nothing more once the marker stops being interactive', () => {
    const { grab, setAim, source, set } = pressed();
    set({ id: 'm', source, target: null, interactive: false });
    grab.moveTo({ x: 170, y: 150 });
    expect(setAim).not.toHaveBeenCalled();
  });

  it('moves a source handed in anew through the new one\'s writer', () => {
    const { grab, setAim, source, set } = pressed();
    const replaced = vi.fn();
    set({ id: 'm', source: { ...source, setAim: replaced }, target: null });
    grab.moveTo({ x: 170, y: 150 });
    expect(setAim).not.toHaveBeenCalled();
    expect(replaced).toHaveBeenCalledTimes(1);
  });
});

describe('a marker handed a new source object', () => {
  /** A source counting its listeners, its aim a fixed rect. */
  function counted(): AimSource & { listeners: Set<() => void>; notify(): void } {
    const listeners = new Set<() => void>();
    return {
      listeners,
      aim: () => rectAim(null, { x: 0, y: 0, width: 10, height: 10 }),
      subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
      notify: () => { for (const fn of [...listeners]) fn(); },
    };
  }

  it('moves its subscription to the new source once committed, keeping its place', () => {
    const { layerOf, reg } = registry();
    const a = counted();
    const b = counted();
    let props: ViewMarkerProps = { id: 'm', source: a, target: 'pip' };
    const read = () => props;
    reg.registerMarker((): ViewMarkerProps => ({ id: 'first', source: null, target: 'pip' }));
    reg.registerMarker(read);
    const order = reg.markerLayers('pip');
    const redraw = vi.fn();
    const off = layerOf(read).subscribe!(redraw);
    a.notify();
    expect(redraw).toHaveBeenCalledTimes(1);

    props = { ...props, source: b };
    reg.resubscribeMarker(read);
    b.notify();
    expect(redraw).toHaveBeenCalledTimes(2);
    a.notify();
    expect(redraw).toHaveBeenCalledTimes(2);
    expect(a.listeners.size).toBe(0);
    expect(b.listeners.size).toBe(1);
    expect(reg.markerLayers('pip')).toEqual(order);

    // A second resubscribe with the same source takes no second subscription.
    reg.resubscribeMarker(read);
    expect(b.listeners.size).toBe(1);
    off();
    expect(b.listeners.size).toBe(0);
  });
});
