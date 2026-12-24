import { describe, it, expect, vi } from 'vitest';
import type { CanvasExtensionApi, CanvasInspection, ContributionDepReader } from '@weasel-js/core';
import { createDispatchTrace, createTraceRing } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core';
import { canvasRoot } from './attach';
import { historySlice } from './history';

type Listeners<T extends unknown[] = []> = Set<(...args: T) => void>;
const add = <T extends unknown[]>(set: Listeners<T>) => (l: (...args: T) => void) => { set.add(l); return () => { set.delete(l); }; };

/** A canvas whose deps, inspection included, publish when a test says, telling readers through its dep registry. */
function canvas(opts: { inspection?: boolean } = {}) {
  const deps: Record<string, unknown> = {};
  const registryListeners: Listeners = new Set();
  const viewListeners: Listeners = new Set();
  const inspectionListeners: Listeners<[string]> = new Set();
  const registry = { subscribe: add(registryListeners) };
  /** An inspection with an override spy and a coord trace of its own, heard through the canvas's listeners. */
  const makeInspection = () => {
    const coords = createTraceRing<never>(10, false);
    return {
      setDebugOverride: vi.fn(),
      label: () => null,
      coords: () => coords,
      actions: () => null,
      deps: () => registry,
      tools: () => ({ active: null, registry: {} }),
      subscribe: add(inspectionListeners),
    } as unknown as CanvasInspection & { setDebugOverride: ReturnType<typeof vi.fn> };
  };
  const inspection = makeInspection();
  if (opts.inspection) deps.inspection = inspection;
  const api = { element: null, getView: () => null, subscribeView: add(viewListeners), getDebug: () => null } as unknown as CanvasExtensionApi;
  const reader = { get: (name: string) => deps[name], subscribe: registry.subscribe } as unknown as ContributionDepReader;
  const { root, stop } = canvasRoot(api, reader);
  return {
    root,
    stop,
    inspection,
    makeInspection,
    publish(name: string, value: unknown) {
      deps[name] = value;
      for (const l of [...registryListeners]) l();
    },
    emit(change: string) { for (const l of [...inspectionListeners]) l(change); },
    moveView() { for (const l of [...viewListeners]) l(); },
  };
}

const mark = { kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} } as const;

describe('a root over a canvas that publishes its inspection after it attaches', () => {
  it('hears view changes before the inspection, and the inspection\'s changes once it publishes', () => {
    const t = canvas();
    const heard: string[] = [];
    const off = t.root.subscribe((area) => heard.push(area));
    t.moveView();
    expect(heard).toEqual(['view']);
    t.publish('inspection', t.inspection);
    heard.length = 0;
    t.emit('tool');
    expect(heard).toContain('tool');
    off();
  });

  it('says which scene the history steps belong to, and moves on when a swap goes unannounced', () => {
    const t = canvas({ inspection: true });
    const first = createScene({ systemLayers: [{ id: 'main' }] });
    t.publish('scene', first);
    t.emit('scene');
    first.add(mark);
    const before = historySlice(t.root, 0, false);
    expect(before.entries).toHaveLength(1);
    t.publish('scene', createScene({ systemLayers: [{ id: 'main' }] }));
    const after = historySlice(t.root, before.cursor, false);
    expect(after.scene).not.toBe(before.scene);
    expect(after.entries).toEqual([]);
    t.stop();
  });

  it('follows a scene swap and a republished trace', () => {
    const t = canvas();
    const release = t.root.source.trace.watch();
    const releaseHistory = t.root.source.history!.watch();
    t.publish('inspection', t.inspection);
    const trace = createDispatchTrace(10, false);
    t.publish('dispatchTrace', trace);
    expect(trace.recording()).toBe(true);
    const scene = createScene({ systemLayers: [{ id: 'main' }] });
    t.publish('scene', scene);
    t.emit('scene');
    scene.add(mark);
    expect(t.root.source.history!.since(0).entries).toHaveLength(1);
    release();
    releaseHistory();
    t.stop();
  });
});

describe('a root over a canvas whose dep registry cannot list itself', () => {
  it('announces no registry change when a dep value changes', () => {
    const t = canvas({ inspection: true });
    const heard: string[] = [];
    const off = t.root.subscribe((area) => heard.push(area));
    t.publish('selection', { current: ['a'] });
    expect(heard).not.toContain('registry');
    off();
  });
});

describe('a root over a canvas whose inspection is published late, replaced, or stacked and unstacked', () => {
  const bounds = { overlays: { bounds: true }, highlight: [] };

  it('lays an override set before the inspection publishes once it does', () => {
    const t = canvas();
    t.root.source.setOverride(bounds);
    t.publish('inspection', t.inspection);
    expect(t.inspection.setDebugOverride).toHaveBeenLastCalledWith({ bounds: true });
    t.root.source.setOverride(null);
    expect(t.inspection.setDebugOverride).toHaveBeenLastCalledWith(null);
  });

  it('moves a held override to a replacement and takes it off the one replaced', () => {
    const t = canvas({ inspection: true });
    t.root.source.setOverride(bounds);
    const next = t.makeInspection();
    t.publish('inspection', next);
    expect(t.inspection.setDebugOverride).toHaveBeenLastCalledWith(null);
    expect(next.setDebugOverride).toHaveBeenLastCalledWith({ bounds: true });
    t.root.source.setOverride(null);
    expect(next.setDebugOverride).toHaveBeenLastCalledWith(null);
  });

  it('leaves nothing of a departed panel on an inspection restored after a stacked one', () => {
    const t = canvas({ inspection: true });
    t.root.source.setOverride(bounds);
    const stacked = t.makeInspection();
    t.publish('inspection', stacked);
    t.root.source.setOverride(null);
    expect(stacked.setDebugOverride).toHaveBeenLastCalledWith(null);
    t.publish('inspection', t.inspection);
    expect(t.inspection.setDebugOverride).toHaveBeenLastCalledWith(null);
  });

  it('moves a coord trace already read onto the inspection published late, and makes none unread', () => {
    const t = canvas();
    const release = t.root.source.coords.watch();
    const heard: string[] = [];
    const off = t.root.subscribe((area) => heard.push(area));
    t.publish('inspection', t.inspection);
    const ring = t.inspection.coords();
    expect(ring.recording()).toBe(true);
    heard.length = 0;
    ring.push(undefined as never);
    expect(heard).toEqual(['trace']);
    off();
    release();
    const unread = canvas();
    const spy = vi.spyOn(unread.inspection, 'coords');
    unread.publish('inspection', unread.inspection);
    expect(spy).not.toHaveBeenCalled();
  });

  it('follows a scene published before the inspection, neither announced', () => {
    const t = canvas();
    const heard: string[] = [];
    const off = t.root.subscribe((area) => heard.push(area));
    const scene = createScene({ systemLayers: [{ id: 'main' }] });
    t.publish('scene', scene);
    t.publish('inspection', t.inspection);
    heard.length = 0;
    const before = t.root.version('scene');
    scene.add(mark);
    expect(heard).toContain('scene');
    expect(t.root.version('scene')).toBeGreaterThan(before);
    off();
  });

  it('announces the scene, the selection, the tools and the registry when the inspection is replaced', () => {
    const t = canvas({ inspection: true });
    const heard: string[] = [];
    const off = t.root.subscribe((area) => heard.push(area));
    t.publish('inspection', t.makeInspection());
    expect(heard).toEqual(expect.arrayContaining(['scene', 'selection', 'tool', 'registry']));
    off();
  });
});

describe('a root\'s info subscriber', () => {
  const pose3 = { position: { x: 0, y: 0, z: 0 } };

  it('hears the dimension change when a scene edit or swap brings in or takes away a 3D first root', () => {
    const t = canvas({ inspection: true });
    const scene = createScene<unknown, string>({ systemLayers: [{ id: 'main' }] });
    t.publish('scene', scene);
    let heard = 0;
    const off = t.root.subscribeInfo(() => { heard++; });
    scene.add(mark);
    expect(heard).toBe(0);
    for (const id of [...scene.roots]) scene.remove(id);
    const id = scene.add({ ...mark, pose: pose3 } as never);
    expect(t.root.info().dimension).toBe('3d');
    expect(heard).toBe(1);
    scene.remove(id);
    expect(heard).toBe(2);
    const deep = createScene<unknown, string>({ systemLayers: [{ id: 'main' }] });
    deep.add({ ...mark, pose: pose3 } as never);
    t.publish('scene', deep);
    t.emit('scene');
    expect(heard).toBe(3);
    off();
    deep.remove(deep.roots[0]!);
    expect(heard).toBe(3);
  });
});
