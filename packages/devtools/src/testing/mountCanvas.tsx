/** A `<SceneCanvas>` in jsdom with a small scene, for the panel's tests: a group holding one leaf, and a second leaf. */
import { vi } from 'vitest';
import { SceneCanvas, useScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import * as presets from '@weasel-js/editing/presets';
import { devtools, type DevtoolsRoot } from '../hook';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';

// The panel's Select button writes the canvas's selection, which only an editing selection takes.
const FEATURES = [presets.selection];

type Data = { label: string; paint?: () => void };
type Pose = { x: number; y: number; width: number; height: number };

/** Hands each canvas a recording WebGL2 context of its own, since jsdom has none, and returns what puts
 *  `getContext` back — so `beforeAll(stubWebGL)` undoes it after the file's tests. */
export function stubWebGL(): () => void {
  const recorders = new WeakMap<object, ReturnType<typeof createGLRecorder>>();
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  const spy = vi.spyOn(proto, 'getContext').mockImplementation(function (this: object, kind: unknown) {
    if (kind !== 'webgl2') return null;
    const recorder = recorders.get(this) ?? createGLRecorder();
    recorders.set(this, recorder);
    return recorder.gl;
  });
  return () => spy.mockRestore();
}

const AMBIENT = [devtools];

export function TestCanvas({ label = 'board' }: { label?: string }) {
  const scene = useScene<Data, 'main', Pose>({
    systemLayers: [{ id: 'main' }],
    initial: [
      { id: 'group' as NodeId, kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 }, data: { label: 'g' } },
      {
        id: 'inner' as NodeId, kind: 'mark', layer: 'main', parent: 'group' as NodeId, locked: true,
        pose: { x: 5, y: 5, width: 10, height: 10 }, data: { label: 'inner', paint() {} },
      },
      { id: 'solo' as NodeId, kind: 'mark', layer: 'main', pose: { x: 60, y: 60, width: 20, height: 20 }, data: { label: 'solo' } },
    ],
  });
  return (
    <SceneCanvas
      scene={scene} width={200} height={200} features={FEATURES} tools={{ hand: true }} ambient={AMBIENT} aria-label={label}
    />
  );
}

/** The root a mounted canvas registered, by its label. */
export function rootByLabel(label: string): DevtoolsRoot {
  const hook = window.__weaselDevtools__!;
  const info = hook.roots().find((r) => r.label === label);
  if (!info) throw new Error(`no canvas labeled "${label}"`);
  return hook.root(info.id)!;
}
