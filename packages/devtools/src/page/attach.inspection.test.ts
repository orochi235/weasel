import { describe, it, expect } from 'vitest';
import type { CanvasExtensionApi, CanvasInspection, ContributionDepReader } from '@weasel-js/core';
import { createDispatchTrace } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core';
import { canvasRoot } from './attach';

type Listeners<T extends unknown[] = []> = Set<(...args: T) => void>;
const add = <T extends unknown[]>(set: Listeners<T>) => (l: (...args: T) => void) => { set.add(l); return () => { set.delete(l); }; };

/** A canvas whose deps, inspection included, publish when a test says, telling readers through its dep registry. */
function canvas(opts: { inspection?: boolean } = {}) {
  const deps: Record<string, unknown> = {};
  const registryListeners: Listeners = new Set();
  const viewListeners: Listeners = new Set();
  const inspectionListeners: Listeners<[string]> = new Set();
  const registry = { subscribe: add(registryListeners) };
  const inspection = {
    setDebugOverride: () => {},
    label: () => null,
    coords: () => undefined,
    actions: () => null,
    deps: () => registry,
    tools: () => ({ active: null, registry: {} }),
    subscribe: add(inspectionListeners),
  } as unknown as CanvasInspection;
  if (opts.inspection) deps.inspection = inspection;
  const api = { element: null, getView: () => null, subscribeView: add(viewListeners), getDebug: () => null } as unknown as CanvasExtensionApi;
  const reader = { get: (name: string) => deps[name], subscribe: registry.subscribe } as unknown as ContributionDepReader;
  const { root, stop } = canvasRoot(api, reader);
  return {
    root,
    stop,
    inspection,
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
