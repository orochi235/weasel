import { useTransformFollower, type AnyScene, type Scene, type TransformFollower } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import { useOptionalDepRegistry } from '@weasel-js/routing/react';
import { createPart } from '@weasel-js/registry';
import { useEffect, useRef } from 'react';
import { avoidFollower, installAvoidRouting, type AvoidRouting, type AvoidRoutingOptions } from './install';

/** One scene's routing, installed by the first caller to mount while none is and shared by every caller mounted. */
interface Shared {
  routing: AvoidRouting;
  opts: AvoidRoutingOptions<unknown>;
  users: number;
}

const sharedOf = createPart((_scene: AnyScene): { current: Shared | null } => ({ current: null }));

/** `scene`'s shared routing, installed with `opts` if none is, and a release that removes it with its last user. */
function acquire<TPose>(scene: Scene<unknown, string, TPose>, opts: AvoidRoutingOptions<TPose>): { shared: Shared; release: () => void } {
  const slot = sharedOf(scene as unknown as AnyScene);
  slot.current ??= { routing: installAvoidRouting(scene, opts), opts: opts as AvoidRoutingOptions<unknown>, users: 0 };
  const shared = slot.current;
  shared.users++;
  let released = false;
  return {
    shared,
    release: () => {
      if (released) return;
      released = true;
      if (--shared.users > 0) return;
      shared.routing.dispose();
      if (slot.current === shared) slot.current = null;
    },
  };
}

/**
 * Route `scene`'s `avoid` connectors around its shapes for the life of the
 * calling component: each edit reroutes what it disturbed in its own history
 * entry, and a drag reroutes the connectors near what it moves each frame.
 * Mount it as a child of `<SceneCanvas>`, where the drag's follower is heard,
 * after any `waypointFollower`, whose carried waypoints the drag routes through.
 *
 * Every canvas that can drag a scene's shapes mounts it, a main canvas and an
 * editable overview alike. The callers on one scene share one edit pass and
 * one router, removed with the last of them to unmount, and each canvas gets a
 * follower of its own over that router, so a drag on any of them previews the
 * route its commit writes. The caller that installs the routing, the first to
 * mount while none is, makes the router with its options, and its scene
 * options (`poseDescriptor` and the rest) read the scene for every commit and
 * every preview; it stays as made until the last caller unmounts, even after
 * that one goes. Another caller's options reach only its own follower:
 * `pixelSize` and `frameBudgetMs`. Options are read when the scene changes;
 * `pixelSize` defaults to the caller's own canvas's view.
 */
export function useAvoidRouting<TPose>(scene: Scene<unknown, string, TPose>, opts: AvoidRoutingOptions<TPose> = {}): void {
  const deps = useOptionalDepRegistry();
  const latest = useLatest(opts);
  const follower = useRef<TransformFollower | null>(null);
  useEffect(() => {
    const own = latest.current;
    const pixelSize = () => latest.current.pixelSize?.() ?? 1 / Math.abs(deps?.get('view')?.get().scale.x || 1);
    const { shared, release } = acquire(scene, own);
    const frameBudgetMs = own.frameBudgetMs ?? shared.opts.frameBudgetMs;
    follower.current = avoidFollower(scene, shared.routing.router, {
      ...(shared.opts as AvoidRoutingOptions<TPose>),
      pixelSize,
      ...(frameBudgetMs === undefined ? {} : { frameBudgetMs }),
    });
    return () => {
      release();
      follower.current = null;
    };
  }, [scene, deps, latest]);
  useTransformFollower(() => follower.current);
}
