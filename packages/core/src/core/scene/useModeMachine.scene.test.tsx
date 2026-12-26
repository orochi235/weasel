import { render } from '@testing-library/react';
import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_MODES, type ModeMachine } from '@weasel-js/modes';
import { useModeMachine } from '@weasel-js/modes/react';
import { createScene } from './scene';
import { asNodeId } from './types';

const A = asNodeId('a');
const POSE = { x: 0, y: 0, width: 10, height: 10 };

function makeScene() {
  const scene = createScene<unknown, 'default'>({ systemLayers: [{ id: 'default' }] });
  scene.add({ id: A, kind: 'mark', layer: 'default', pose: { ...POSE }, data: {} });
  scene.history.clear();
  return scene;
}

type AnyScene = ReturnType<typeof makeScene>;

/** A component that rerenders on every change the scene announces, mounted before the mode's owner. */
function Watcher({ scene, seen }: { scene: AnyScene; seen: number[] }) {
  seen.push(useSyncExternalStore(scene.subscribe, scene.getVersion));
  return null;
}

describe('useModeMachine over a scene a mounted component already watches', () => {
  it('records an edit a child makes on mount in the initial mode, and cancel takes it back', () => {
    for (const effect of [useLayoutEffect, useEffect]) {
      const scene = makeScene();
      let machine: ModeMachine | null = null;
      function Child() {
        effect(() => { scene.setPose(A, { ...POSE, x: 50 }); }, []);
        return null;
      }
      function Owner() {
        machine = useModeMachine(scene, { modes: DEFAULT_MODES, initial: 'crop' });
        return <Child />;
      }
      const seen: number[] = [];
      const { rerender } = render(<><Watcher scene={scene} seen={seen} /></>);
      rerender(<><Watcher scene={scene} seen={seen} /><Owner /></>);
      expect(scene.get(A)!.pose.x).toBe(50);
      machine!.cancelMode();
      expect(scene.get(A)!.pose.x).toBe(0);
      expect(scene.history.canUndo()).toBe(false);
    }
  });

  it('a machine remade for a new scene lands its journal on the old one and records on the new', () => {
    const first = makeScene();
    const second = makeScene();
    let machine: ModeMachine | null = null;
    function Owner({ scene }: { scene: AnyScene }) {
      machine = useModeMachine(scene, { modes: DEFAULT_MODES, initial: 'crop' });
      return null;
    }
    const seen: number[] = [];
    const { rerender } = render(<><Watcher scene={first} seen={seen} /><Watcher scene={second} seen={seen} /><Owner scene={first} /></>);
    first.setPose(A, { ...POSE, x: 20 });
    rerender(<><Watcher scene={first} seen={seen} /><Watcher scene={second} seen={seen} /><Owner scene={second} /></>);
    expect(first.history.openJournals()).toEqual([]);
    expect(first.history.canUndo()).toBe(true);
    expect(machine!.getActiveJournal()).toBe(second.history.activeJournal?.());
    second.setPose(A, { ...POSE, x: 30 });
    machine!.cancelMode();
    expect(second.get(A)!.pose.x).toBe(0);
  });

  it('lands the open journal on unmount outside the insertion phase, so a watcher\'s update is no insertion-effect update', () => {
    const scene = makeScene();
    function Owner() {
      useModeMachine(scene, { modes: DEFAULT_MODES, initial: 'crop' });
      return null;
    }
    const seen: number[] = [];
    const { rerender } = render(<><Watcher scene={scene} seen={seen} /><Owner /></>);
    expect(scene.history.openJournals()).toHaveLength(1);
    const errors = vi.spyOn(console, 'error');
    rerender(<><Watcher scene={scene} seen={seen} /></>);
    expect(scene.history.openJournals()).toEqual([]);
    expect(errors.mock.calls.filter(([m]) => String(m).includes('useInsertionEffect'))).toEqual([]);
    errors.mockRestore();
  });
});
