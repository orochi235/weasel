/**
 * The kit `booleansAdapter` dep: what the Pathfinder actions, and any tool
 * reading the dep, work on over a canvas's own leaves — its path leaves, and
 * any leaf whose painter gives an `outline`, a text node's glyphs.
 *
 * `presets.booleans` publishes it over the canvas's scene. A consumer replaces it
 * with `useBooleansAdapter` from under the canvas; the newest registration wins,
 * and a canvas child registers after the presets' components.
 */
import { useMemo } from 'react';
import { useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { PoseDescriptor, Scene, OperandsDep } from '@weasel-js/core/engine';
import type { OpsApplier } from '@weasel-js/core';
import { createSceneBooleansAdapter, type SceneLeafReads } from './sceneLeaves';

/** The reads a scene-backed adapter takes, each the latest of what the hook was last handed. */
export function useSceneLeafReads(
  scene: Scene<unknown, string, unknown>,
  operands: OperandsDep,
  applier: OpsApplier,
  poseDescriptor?: PoseDescriptor<unknown>,
): SceneLeafReads {
  const sceneRef = useLatest(scene);
  const operandsRef = useLatest(operands);
  const applierRef = useLatest(applier);
  const descriptorRef = useLatest(poseDescriptor);
  return useMemo(() => ({
    scene: () => sceneRef.current,
    operands: () => operandsRef.current,
    applier: () => applierRef.current,
    poseDescriptor: () => descriptorRef.current,
  }), [sceneRef, operandsRef, applierRef, descriptorRef]);
}

/** Publish a `booleansAdapter` over `scene`'s leaves, acting on `operands`: {@link createSceneBooleansAdapter}. */
export function useBooleansAdapterDepSource(
  scene: Scene<unknown, string, unknown>,
  operands: OperandsDep,
  adapter: OpsApplier,
  poseDescriptor?: PoseDescriptor<unknown>,
): void {
  const reads = useSceneLeafReads(scene, operands, adapter, poseDescriptor);
  const booleans = useMemo(() => createSceneBooleansAdapter(reads), [reads]);
  useDepSource('booleansAdapter', () => booleans);
}
