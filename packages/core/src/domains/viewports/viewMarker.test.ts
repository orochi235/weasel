import { describe, it, expect, vi } from 'vitest';
import { polygonFromPoints } from '@weasel-js/geom';
import type { PathDrawCommand } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import { aimSpace2d, rectAim, type ViewAim } from './aim';
import { createViewMarkerLayer, grabViewMarker, type ViewMarkerHost, type ViewMarkerProps } from './viewMarker';

const host: ViewMarkerHost = {
  aimOf: (id: string | null): ViewAim | null => {
    if (id === null) return rectAim(null, { x: 0, y: 0, width: 400, height: 300 });
    if (id === 'pip') return rectAim('pip', { x: 0, y: 0, width: 560, height: 420 });
    return null;
  },
  setAim: vi.fn(() => true),
  canSetAim: (id: string | null) => id !== 'readonly',
};
const view: View = { x: 0, y: 0, scale: { x: 0.25, y: 0.25 } };
const dims = { width: 140, height: 105, dpr: 1 };

describe('createViewMarkerLayer', () => {
  it('draws the source aim in the frame it is handed', () => {
    const [cmd] = createViewMarkerLayer(() => ({ id: 'm', source: null, target: 'pip' }), host).draw({}, view, dims) as PathDrawCommand[];
    expect(cmd!.path).toEqual(polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 75 }, { x: 0, y: 75 }]));
    expect(cmd!.stroke).toMatchObject({ paint: { kind: 'solid', color: '#ffffff' }, width: 1, dash: [2, 3] });
    expect(cmd!.fill).toBeUndefined();
  });

  it('is a screen-space layer named for its marker', () => {
    expect(createViewMarkerLayer(() => ({ id: 'm', source: null, target: 'pip' }), host))
      .toMatchObject({ id: 'view-marker:m', space: 'screen' });
  });

  it('draws an aim handed in by value', () => {
    const source = { aim: () => rectAim(null, { x: 0, y: 0, width: 400, height: 300 }) };
    const [cmd] = createViewMarkerLayer(() => ({ id: 'm', source, target: 'pip' }), host).draw({}, view, dims) as PathDrawCommand[];
    expect(cmd!.path).toEqual(polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 75 }, { x: 0, y: 75 }]));
  });

  it("repaints when an aim handed in by value says it changed", () => {
    const listeners = new Set<() => void>();
    const source = {
      aim: () => rectAim(null, { x: 0, y: 0, width: 400, height: 300 }),
      subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
    };
    const layer = createViewMarkerLayer(() => ({ id: 'm', source, target: 'pip' }), host);
    const redraw = vi.fn();
    const off = layer.subscribe!(redraw);
    for (const l of listeners) l();
    expect(redraw).toHaveBeenCalledOnce();
    off();
    expect(listeners.size).toBe(0);
  });

  it('follows its source at draw when switched between two stores, and back', () => {
    const store = () => {
      const listeners = new Set<() => void>();
      return {
        listeners,
        aim: () => rectAim(null, { x: 0, y: 0, width: 400, height: 300 }),
        subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
        notify: () => { for (const l of [...listeners]) l(); },
      };
    };
    const a = store();
    const b = store();
    let source: ViewMarkerProps['source'] = a;
    const layer = createViewMarkerLayer(() => ({ id: 'm', source, target: 'pip' }), host);
    const redraw = vi.fn();
    const off = layer.subscribe!(redraw);
    source = b;
    layer.draw({}, view, dims);
    expect(a.listeners.size).toBe(0);
    b.notify();
    expect(redraw).toHaveBeenCalledOnce();
    source = 'pip';
    layer.draw({}, view, dims);
    expect(b.listeners.size).toBe(0);
    source = a;
    layer.draw({}, view, dims);
    a.notify();
    expect(redraw).toHaveBeenCalledTimes(2);
    off();
    expect(a.listeners.size + b.listeners.size).toBe(0);
  });

  it('draws nothing for a source with no view, or a source that is its own target', () => {
    expect(createViewMarkerLayer(() => ({ id: 'm', source: 'gone', target: 'pip' }), host).draw({}, view, dims)).toEqual([]);
    expect(createViewMarkerLayer(() => ({ id: 'm', source: 'pip', target: 'pip' }), host).draw({}, view, dims)).toEqual([]);
  });

  it('takes its style from the props it reads at draw time', () => {
    let width = 1;
    const layer = createViewMarkerLayer(() => ({ id: 'm', source: null, target: 'pip', style: { stroke: '#f00', width } }), host);
    width = 3;
    const [cmd] = layer.draw({}, view, dims) as PathDrawCommand[];
    expect(cmd!.stroke).toMatchObject({ paint: { kind: 'solid', color: '#f00' }, width: 3, dash: [2, 3] });
  });
});

describe('grabViewMarker', () => {
  const props: ViewMarkerProps = { id: 'm', source: null, target: 'pip' };
  const space = aimSpace2d('pip', view, dims);
  const R = { x: 0, y: 0, width: 400, height: 300 };

  it('grabs inside the outline, and within the slop outside it', () => {
    expect(grabViewMarker(props, host, space, { x: 50, y: 40 })).not.toBeNull();
    expect(grabViewMarker(props, host, space, { x: 103, y: 40 })).not.toBeNull();
    expect(grabViewMarker(props, host, space, { x: 110, y: 40 })).toBeNull();
  });

  it('grabs only near its rim once it covers most of its frame, leaving the frame its presses', () => {
    // The root's 400×300 aim in a frame zoomed in to fill 90% of it.
    const big = aimSpace2d('pip', { x: 0, y: 0, scale: { x: 0.3, y: 0.3 } }, { width: 126, height: 100 });
    expect(grabViewMarker(props, host, big, { x: 60, y: 45 })).toBeNull();
    expect(grabViewMarker(props, host, big, { x: 118, y: 45 })).not.toBeNull();
    expect(grabViewMarker(props, host, big, { x: 122, y: 45 })).not.toBeNull();
  });

  it('measures its cover by the part inside the frame, so one mostly off the frame keeps its interior', () => {
    // An aim spanning frame x -100..30, y 0..100 of a 100×100 frame: 30% of the frame, though 130% by its full area.
    const offHost: ViewMarkerHost = { ...host, aimOf: () => rectAim('src', { x: -100, y: 0, width: 130, height: 100 }) };
    const frame = aimSpace2d('pip', { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100 });
    expect(grabViewMarker({ id: 'm', source: 'src', target: 'pip' }, offHost, frame, { x: 15, y: 50 })).not.toBeNull();
  });

  it('lets a press beside a fully clipped outline fall through', () => {
    const frame = aimSpace2d('pip', { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100 });
    const outside = { ...host, aimOf: () => rectAim(null, { x: 102, y: 10, width: 10, height: 30 }) };
    expect(grabViewMarker(props, outside, frame, { x: 99, y: 20 })).toBeNull();
  });

  it('rechecks writability and zoom during a raw grab', () => {
    let aim = rectAim(null, R);
    let writable = true;
    const setAim = vi.fn(() => true);
    const grab = grabViewMarker(props, { aimOf: () => aim, canSetAim: () => writable, setAim }, space, { x: 50, y: 20 })!;
    writable = false;
    expect(grab.moveTo({ x: 240, y: 120 })).toBe(false);
    expect(setAim).not.toHaveBeenCalled();
    writable = true;
    expect(grab.moveTo({ x: 240, y: 120 })).toBe(true);
    aim = rectAim(null, { ...R, width: R.width / 2 });
    expect(grab.moveTo({ x: 280, y: 120 })).toBe(false);
    expect(setAim).toHaveBeenCalledTimes(1);
  });

  it('ends the grab when the same source stops supplying an aim', () => {
    let aim: ViewAim | null = rectAim(null, R);
    const source = { aim: () => aim, setAim: vi.fn() };
    const grab = grabViewMarker({ ...props, source }, host, space, { x: 50, y: 20 })!;
    aim = null;
    expect(grab.moveTo({ x: 240, y: 120 })).toBe(false);
    expect(source.setAim).not.toHaveBeenCalled();
  });

  it('moves the source by the world distance from the press', () => {
    grabViewMarker(props, host, space, { x: 50, y: 20 })!.moveTo({ x: 240, y: 120 }); // frame (60, 30)
    expect(host.setAim).toHaveBeenLastCalledWith(null, expect.objectContaining({ extent: { x: 40, y: 40, width: 400, height: 300 } }));
  });

  it('measures every move from the press, so a source that moved between moves keeps following', () => {
    let aim = rectAim(null, R);
    const source = { aim: () => aim, setAim: vi.fn((next: ViewAim) => { aim = next as typeof aim; }) };
    const grab = grabViewMarker({ ...props, source }, host, space, { x: 50, y: 20 })!;
    grab.moveTo({ x: 240, y: 120 });
    grab.moveTo({ x: 280, y: 80 });
    expect(source.setAim).toHaveBeenCalledTimes(2);
    expect(source.setAim.mock.lastCall![0].extent).toEqual({ x: 80, y: 0, width: 400, height: 300 });
  });

  it.each([
    ['another view', rectAim('other', R)],
    ['a view at another zoom', rectAim(null, { ...R, width: 560, height: 420 })],
  ])('ends the grab when the marker switches to the source of %s', (_name, aim) => {
    const source = { aim: () => rectAim(null, R), setAim: vi.fn() };
    const replacement = {
      aim: () => aim,
      setAim: vi.fn(),
    };
    const pressed = { ...props, source };
    let current = pressed;
    const grab = grabViewMarker(pressed, host, space, { x: 50, y: 20 }, () => current)!;
    grab.moveTo({ x: 240, y: 120 });
    current = { ...pressed, source: replacement };
    grab.moveTo({ x: 280, y: 80 });
    current = pressed;
    grab.moveTo({ x: 320, y: 80 });
    expect(replacement.setAim).not.toHaveBeenCalled();
    expect(source.setAim).toHaveBeenCalledTimes(1);
  });

  it('ends the grab when the marker names another view id', () => {
    const setAim = vi.fn();
    const live: ViewMarkerHost = { aimOf: (id) => rectAim(id, R), setAim, canSetAim: () => true };
    const pressed: ViewMarkerProps = { ...props, source: 'a' };
    const grab = grabViewMarker(pressed, live, space, { x: 50, y: 20 }, () => ({ ...pressed, source: 'b' }))!;
    grab.moveTo({ x: 240, y: 120 });
    expect(setAim).not.toHaveBeenCalled();
  });

  it('does not grab a source with no writer, or a marker that is not interactive', () => {
    expect(grabViewMarker({ ...props, source: { aim: () => rectAim(null, R) } }, host, space, { x: 50, y: 40 })).toBeNull();
    expect(grabViewMarker({ ...props, interactive: false }, host, space, { x: 50, y: 40 })).toBeNull();
  });

  it('does not grab a view whose aim writes go nowhere, so the press falls through', () => {
    const shown = { ...host, aimOf: (id: string | null) => rectAim(id, R) };
    expect(grabViewMarker({ ...props, source: 'readonly' }, shown, space, { x: 50, y: 40 })).toBeNull();
    expect(grabViewMarker({ ...props, source: 'other' }, shown, space, { x: 50, y: 40 })).not.toBeNull();
  });

  it('does not grab a source that names no view, or one that is its own target', () => {
    expect(grabViewMarker({ ...props, source: 'gone' }, host, space, { x: 50, y: 40 })).toBeNull();
    expect(grabViewMarker({ ...props, source: 'pip' }, host, space, { x: 50, y: 40 })).toBeNull();
  });
});
