import { describe, it, expect } from 'vitest';
import type { CanvasExtensionApi, CanvasInspection, ContributionDepReader } from '@weasel-js/core';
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
