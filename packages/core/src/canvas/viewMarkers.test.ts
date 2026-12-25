import { describe, it, expect, vi, afterEach } from 'vitest';
import type { AimSource, ViewMarkerGrab, ViewMarkerHost, ViewMarkerProps } from 'domains/viewports/viewMarker';
import { rectAim } from 'domains/viewports/aim';
import { createViewMarkerRegistry, type RegisteredMarker } from './viewMarkers';

function registry() {
  const markers = new Set<RegisteredMarker>();
  const reg = createViewMarkerRegistry(markers, {
    host: { aimOf: () => null, setAim: () => false },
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
      host: { aimOf: () => null, setAim: () => false },
      surface: () => ({ view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), dims: () => ({ width: 400, height: 300 }) }),
      resolve: () => undefined,
      changed: () => {},
    });
    reg.gateMarkers(() => true);
    const setAim = vi.fn();
    const source: AimSource = { aim: () => rectAim(null, { x: 100, y: 100, width: 100, height: 100 }), setAim };
    let props: ViewMarkerProps = { id: 'm', source, target: null };
    const off = reg.registerMarker(() => props);
    const grab = (reg.markerAt(null, { x: 150, y: 150 })!.payload as ViewMarkerGrab);
    return { grab, setAim, off, source, set: (next: ViewMarkerProps) => { props = next; } };
  }

  it('writes nothing more once the marker is unregistered', () => {
    const { grab, setAim, off } = pressed();
    grab.moveTo({ x: 160, y: 150 });
    expect(setAim).toHaveBeenCalledTimes(1);
    off();
    grab.moveTo({ x: 170, y: 150 });
    expect(setAim).toHaveBeenCalledTimes(1);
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
