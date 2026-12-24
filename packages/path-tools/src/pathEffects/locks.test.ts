import { describe, expect, it } from 'vitest';
import { rectPath } from '@weasel-js/geom';
import { ActionDisabledReason, type Action, type ActionDeps, type ImmediateInvoker } from '@weasel-js/routing';
import { asNodeId, createScene, type RectPose, withPathEffectsRegistry } from '@weasel-js/core';
import { bendAlongAction, editPathEffectAction, tweenAction } from './actions';
import { releasePathEffectAction, setEffectPathAction } from './retarget';
import { releaseTweenSpineAction, setTweenSpineAction } from './spine';

const box = (id: string, x: number) => ({
  id: asNodeId(id), kind: 'mark' as const, layer: 'default' as const, pose: { x, y: 0, width: 20, height: 20 },
  data: { path: rectPath(0, 0, 20, 20), fill: { paint: { color: '#f00' } } },
});

function setup(make: { invoker?: unknown }, ...sources: string[]) {
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }], registry: withPathEffectsRegistry(), initial: ['a', 'b', 'c', 'd'].map((id, i) => box(id, i * 50)),
  });
  let held = sources;
  const deps = { scene, operands: { get: () => held, set: (next: string[]) => { held = next; } } } as unknown as ActionDeps;
  (make.invoker as ImmediateInvoker).run(deps, {});
  const fx = held[0]!;
  scene.setLocked(asNodeId(fx), true);
  return { scene, deps, fx, select: (...ids: string[]) => { held = ids; } };
}

/** `action` over `deps` answers Locked, and its run leaves the document as it is. */
function refuses(scene: { toJSON(): unknown }, deps: ActionDeps, action: Action, params?: Record<string, unknown>) {
  const before = JSON.stringify(scene.toJSON());
  expect(action.enabled!(deps, undefined, undefined, params)).toBe(ActionDisabledReason.Locked);
  (action.invoker as ImmediateInvoker).run(deps, params);
  expect(JSON.stringify(scene.toJSON())).toBe(before);
}

describe('a locked path effect', () => {
  it('takes no settings, whether named or selected', () => {
    const { scene, deps, fx, select } = setup(bendAlongAction, 'a', 'b');
    refuses(scene, deps, editPathEffectAction as Action, { scale: 2 });
    select();
    refuses(scene, deps, editPathEffectAction as Action, { ids: [fx], scale: 2 });
  });

  it('keeps its path and is not released', () => {
    const { scene, deps, fx, select } = setup(bendAlongAction, 'a', 'b');
    refuses(scene, deps, releasePathEffectAction);
    select(fx, 'c');
    refuses(scene, deps, setEffectPathAction);
  });

  it('keeps its spine', () => {
    const { scene, deps, fx, select } = setup(tweenAction, 'a', 'b', 'c');
    refuses(scene, deps, releaseTweenSpineAction);
    select(fx, 'd');
    refuses(scene, deps, setTweenSpineAction);
  });
});
