import { useActionsRegistry } from '@weasel-js/routing/react';
import { createReflectable, type Reflection } from '@weasel-js/registry';
import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import type { CameraView } from './CameraInput';

/** Options for `CameraRegistry.register`. */
export interface CameraPublishOptions {
  /** A camera nobody has used yet: it goes live over other idle ones, never over one published without this. */
  idle?: boolean;
}

/**
 * Cameras by key, for chrome that acts on a camera it does not contain — the
 * lab's zoom controls, which drive whichever trial has the focus.
 */
export interface CameraRegistry {
  /** Publish `camera` under `key` and return its release. Registrants for one
   *  key stack, newest live, an idle one under every one that is not. */
  register(key: string, camera: CameraView, options?: CameraPublishOptions): () => void;
  get(key: string): CameraView | null;
  /** Fires after any register or release. Shaped for `useSyncExternalStore`. */
  subscribe(listener: () => void): () => void;
  /** Each key's live camera and the ones it covers. */
  readonly reflection: Reflection<CameraView>;
}

const IDLE_RANK = -1;

/** An empty in-memory `CameraRegistry`. */
export function createCameraRegistry(): CameraRegistry {
  const cameras = createReflectable<CameraView>({ name: 'cameras', layered: true });
  return {
    register: (key, camera, options) =>
      cameras.push(key, camera, { rank: options?.idle ? IDLE_RANK : 0 }),
    get: (key) => cameras.get(key) ?? null,
    subscribe: cameras.subscribe,
    reflection: cameras.reflection,
  };
}

/** The registry a lab keeps its trials' cameras in. */
export const CameraRegistryContext = createContext<CameraRegistry | null>(null);

const noSubscribe = (): (() => void) => () => undefined;
const noCamera = (): null => null;

/** The camera live under `key` in the lab's registry, or null where none is. A server render has none: cameras
 *  publish themselves from effects. */
export function useRegisteredCamera(key: string): CameraView | null {
  const cameras = useContext(CameraRegistryContext);
  return useSyncExternalStore(
    cameras?.subscribe ?? noSubscribe,
    () => cameras?.get(key) ?? null,
    noCamera,
  );
}

/** Where a camera publishes itself. The host binds the key — a trial provides
 *  one that registers under its own id — so the camera needs no name. */
export const CameraPublishContext = createContext<
  ((camera: CameraView, options?: CameraPublishOptions) => () => void) | null
>(null);

/** Publish `camera` to the host in scope for as long as the caller is mounted,
 *  and again each time its input scope becomes the active one — a registry
 *  key stacks newest-live, so the camera last used is the one chrome reaches.
 *  Mounted in a scope that is not active, it publishes idle, under the camera in use.
 *  Call it inside the camera's scope. */
export function usePublishCamera(camera: CameraView): void {
  const publish = useContext(CameraPublishContext);
  const actions = useActionsRegistry();
  useEffect(() => {
    if (!publish) return;
    let release = publish(camera, { idle: actions ? !actions.isActive() : false });
    if (!actions) return release;
    let was = actions.isActive();
    const off = actions.subscribe(() => {
      const now = actions.isActive();
      if (now && !was) {
        release();
        release = publish(camera);
      }
      was = now;
    });
    return () => {
      off();
      release();
    };
  }, [publish, camera, actions]);
}
