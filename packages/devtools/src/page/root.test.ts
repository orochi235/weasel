import { describe, it, expect, vi } from 'vitest';
import { createDispatchTrace, createTraceRing } from '@weasel-js/routing';
import { createScene, type NodeId } from '@weasel-js/core';
import type { DevtoolsArea } from './protocol';
import { createDevtoolsRoot, type DevtoolsRootSource } from './root';

function setup() {
  const scene = createScene<unknown, string>({ systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
  const source = {
    scene: () => scene as never,
    trace: createDispatchTrace(10, false),
    coords: createTraceRing(10, false),
  } as unknown as DevtoolsRootSource;
  const root = createDevtoolsRoot(source);
  const heard: DevtoolsArea[] = [];
  root.subscribe((area) => heard.push(area));
  return { scene, a, heard };
}

describe('a devtools root following its scene', () => {
  it('reports no scene change for a change of selection alone', () => {
    const { scene, a, heard } = setup();
    scene.setSelection([a]);
    scene.setSelection([]);
    expect(heard).not.toContain('scene');
  });

  it('reports an edit, and an edit that also drops a selected node', () => {
    const { scene, a, heard } = setup();
    scene.setPose(a as NodeId, { x: 5, y: 5, width: 10, height: 10 });
    expect(heard.filter((x) => x === 'scene')).toHaveLength(1);
    scene.setSelection([a]);
    scene.remove(a as NodeId);
    expect(heard.filter((x) => x === 'scene')).toHaveLength(2);
    expect(scene.getSelection()).toEqual([]);
  });
});

describe('a devtools root attaching to its source', () => {
  /** A source that counts who listens to it, and runs `publish` as each subscription to its own changes is made. */
  function counted(publish: (listener: (area: DevtoolsArea) => void) => void) {
    let held = 0;
    const hold = () => { held++; return () => { held--; }; };
    const ring = { subscribe: hold };
    const source = {
      scene: () => null, trace: ring, coords: ring, history: ring,
      subscribe: (listener: (area: DevtoolsArea) => void) => {
        publish(listener);
        return hold();
      },
    } as unknown as DevtoolsRootSource;
    return { root: createDevtoolsRoot(source), held: () => held };
  }

  it('attaches once when a source that publishes as it is heard brings in another listener', () => {
    const { root, held } = counted((listener) => listener('view'));
    const offs: (() => void)[] = [];
    const inner = vi.fn();
    offs.push(root.subscribe(() => {
      if (offs.length > 0) return;
      root.subscribe(() => {})();
      offs.push(root.subscribe(inner));
    }));
    expect(offs).toHaveLength(2);
    expect(held()).toBe(4);
    root.notify('view');
    expect(inner).toHaveBeenCalledTimes(1);
    for (const off of offs) off();
    expect(held()).toBe(0);
  });

  it('holds nothing when a subscription throws, and attaches for the next listener', () => {
    let broken = true;
    const { root, held } = counted(() => { if (broken) throw new Error('not ready'); });
    const refused = vi.fn();
    expect(() => root.subscribe(refused)).toThrow('not ready');
    expect(held()).toBe(0);
    broken = false;
    const off = root.subscribe(() => {});
    expect(held()).toBe(4);
    root.notify('view');
    expect(refused).not.toHaveBeenCalled();
    off();
    expect(held()).toBe(0);
  });
});
