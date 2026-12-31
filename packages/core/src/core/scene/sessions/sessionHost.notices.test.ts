import { describe, expect, it } from 'vitest';
import { createScene } from '../scene';
import { createEditingSession } from './editingSession';
import { sessionHostOf } from './sessionHost';
import type { RectPose } from '../types';
import type { NodeId } from '@weasel-js/routing';

const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

/** A scene selecting `a`, session `one` selecting `b`, and `c` for a listener to move. */
function setup() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const [a, b, c] = [0, 10, 20].map((x) => scene.add({ kind: 'mark', layer: 'main', pose: box(x), data: {} })) as [NodeId, NodeId, NodeId];
  scene.history.clear();
  const one = createEditingSession(scene);
  const two = createEditingSession(scene);
  scene.setSelection([a]);
  one.setSelection([b]);
  two.setSelection([c]);
  return { scene, one, two, a, b, c };
}

type Setup = ReturnType<typeof setup>;
type Where = 'scene' | 'history' | 'session two';

/** Arm a one-time listener of kind `where` that moves `c` through the scene, or through session two when it listens
 *  there, and notes whether a session was acting when it heard. */
function arm({ scene, two, c }: Setup, where: Where) {
  const heard: { actingOwn?: boolean } = {};
  const host = sessionHostOf(scene)!;
  let armed = true;
  const listener = (): void => {
    if (!armed) return;
    armed = false;
    heard.actingOwn = host.acting() === host.own;
    if (where === 'session two') two.setPose(c, box(99));
    else scene.setPose(c, box(99));
  };
  if (where === 'scene') scene.subscribe(listener);
  else if (where === 'history') scene.history.subscribe(listener);
  else two.subscribe(listener);
  return heard;
}

describe("a listener's edit during a session's edit", () => {
  for (const where of ['scene', 'history', 'session two'] as const) {
    for (const during of ['edit', 'undo'] as const) {
      it(`records the selection of whoever it edits through, not the acting session (${where}, during an ${during})`, () => {
        const s = setup();
        const { scene, one, two, a, b, c } = s;
        if (during === 'undo') one.setPose(b, box(50));
        const heard = arm(s, where);
        if (during === 'undo') one.undo();
        else one.setPose(b, box(50));
        expect(heard.actingOwn).toBe(true);
        expect(scene.get(c)!.pose.x).toBe(99);
        // Undo the listener's edit from where it was made: the selection it restores is that one's own.
        if (where === 'session two') {
          two.setSelection([a]);
          two.undo();
          expect(two.getSelection()).toEqual([c]);
        } else {
          scene.setSelection([b]);
          scene.undo();
          expect(scene.getSelection()).toEqual([a]);
        }
        expect(one.getSelection()).toEqual([b]);
        expect(scene.get(c)!.pose.x).toBe(20);
      });
    }
  }
});

describe('the session acting when a notice returns', () => {
  it('is the one whose edit sent it', () => {
    const s = setup();
    const { scene, b } = s;
    const host = sessionHostOf(scene)!;
    arm(s, 'scene');
    const caller = host.open();
    host.actingAs(caller, () => {
      scene.setPose(b, box(50));
      expect(host.acting()).toBe(caller);
    });
  });
});

