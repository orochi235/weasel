import { layerAffordance, type SurfaceContribution, type ViewApi } from '@weasel-js/core';
import { useOptionalDepRegistry } from '@weasel-js/routing/react';
import {
  mergeContributions,
  type ActionsRegistry,
  type AffordanceHit,
  type DepName,
  type DepSource,
} from '@weasel-js/routing';
import { createContext, type RefObject, useContext, useEffect, useMemo } from 'react';
import { hostBox } from './hostBox';

const NO_ENTRIES: ReadonlyMap<string, SurfaceContribution> = new Map();
const NONE: readonly SurfaceContribution[] = [];

/** Contributions every camera below installs after its own: what a host, such as a trial, puts on each of its
 *  cameras. Pass a stable list. */
export const CameraContributionsContext = createContext<readonly SurfaceContribution[]>(NONE);

/** What {@link useCameraContributions} hands the camera's dispatcher. */
export interface CameraContributionRouting {
  entriesById: ReadonlyMap<string, SurfaceContribution>;
  /** The topmost layer claim under a world point; absent with no layer that hit-tests. */
  affordanceAt?: (world: { x: number; y: number }) => AffordanceHit | null;
}

/** Run each registration and return a release of them all. One that throws releases those before it, then throws:
 *  an effect that throws never returns its cleanup. */
function registerAll(registrations: readonly (() => () => void)[]): () => void {
  const offs: (() => void)[] = [];
  const release = () => {
    for (const off of offs.splice(0)) off();
  };
  try {
    for (const register of registrations) offs.push(register());
  } catch (err) {
    release();
    throw err;
  }
  return release;
}

/**
 * Install the input roles of `own` and of {@link CameraContributionsContext}'s contributions on a camera, which may
 * not share an id, an action id or a dep name, and nothing else is checked: each one's actions in `registry`, its deps in the dep registry
 * in scope, its bindings in the dispatcher's entries, and its layers' `hitTest`s as the affordances those bindings
 * target, the last registered hit first, in the camera's frame-local world. A camera draws nothing, so the layers'
 * painting, `attach`, the frame hooks, overlays, views, markers and menus are left alone, their ids unchecked.
 */
export function useCameraContributions(
  own: readonly SurfaceContribution[] | undefined,
  registry: ActionsRegistry,
  camera: ViewApi,
  hostRef: RefObject<HTMLElement | null>,
): CameraContributionRouting {
  const depRegistry = useOptionalDepRegistry();
  const inherited = useContext(CameraContributionsContext);
  // Routing's merge, not the surface's: it holds ids and dep names unique and nothing else, so a view or a marker a
  // contribution carries for the surface it was made for, which the camera ignores, never stops it mounting here.
  const contributions = useMemo(
    () => (own || inherited.length > 0 ? mergeContributions(own ?? NONE, inherited) : undefined),
    [own, inherited],
  );

  useEffect(() => {
    if (!contributions) return;
    return registerAll(
      contributions.flatMap((c) => (c.actions ?? []).map((a) => () => registry.register(a))),
    );
  }, [contributions, registry]);

  useEffect(() => {
    if (!contributions || !depRegistry) return;
    return registerAll(
      contributions.flatMap((c) =>
        Object.entries(c.deps ?? {}).map(
          ([name, source]) =>
            () =>
              depRegistry.register(name as DepName, source as DepSource<DepName>),
        ),
      ),
    );
  }, [contributions, depRegistry]);

  return useMemo(() => {
    if (!contributions || contributions.length === 0) return { entriesById: NO_ENTRIES };
    const entriesById = new Map(contributions.map((c) => [c.id, c]));
    const hitLayers = contributions.flatMap((c) => c.layers ?? []).filter((l) => l.hitTest);
    if (hitLayers.length === 0) return { entriesById };
    hitLayers.reverse();
    return {
      entriesById,
      affordanceAt: (world) => {
        const box = hostBox(hostRef.current);
        const dims = { width: box?.width ?? 0, height: box?.height ?? 0 };
        const view = camera.get();
        for (const layer of hitLayers) {
          const claim = layer.hitTest?.(world.x, world.y, undefined, view, dims);
          if (claim) return layerAffordance(layer.id, claim);
        }
        return null;
      },
    };
  }, [contributions, camera, hostRef]);
}
