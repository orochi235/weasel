/**
 * What the path-effect labs share: the live effect they open on, and the wiring
 * that carries the control panel's settings to every effect of its kind.
 */
import {
  asNodeId, derivedDepOf, PATH_EFFECT_DERIVATIONS, type PathEffect, pathEffectNode, pathEffectOf, pathEffectParts,
  type RectPose, type Scene,
} from '@weasel-js/core';
import { boundsOfPath } from '@weasel-js/geom';
import { useTrialConfigChange } from '@weasel-js/labkit';
import { useLatest } from '@weasel-js/react';
import type { ActionParamSchema, ActionTunings, NodeId } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { useEffect, useMemo } from 'react';

type LabScene = Scene<unknown, 'default', RectPose>;

/** The path effects a lab's panel sets, each made by the action of the same id. */
type LabEffectKind = 'repeatAlong' | 'bendAlong' | 'tween';

/** `effect` as a scene node over the nodes `sources` names. The scene needs `withPathEffectsRegistry()` to hold one. */
export const effectNode = (id: string, effect: PathEffect, sources: readonly string[]) =>
  ({ ...pathEffectNode(effect, sources.map(asNodeId), 'default', PATH_EFFECT_DERIVATIONS), id: asNodeId(id) });

/**
 * The panel's settings for every `kind` effect: written onto each one in `scene` as the panel
 * changes, through the `editPathEffect` action and inside the settings change's undo step, so one
 * Undo takes back the panel and the effects together; and returned as the tuning that hands them
 * to a new `kind` effect made from the bar or its key. Each lab's config is exactly its effect's settings.
 */
export function usePathEffectSettings<K extends LabEffectKind>(scene: LabScene, kind: K, config: ActionParamSchema[K]): ActionTunings {
  const registry = useActionsRegistry();
  useTrialConfigChange<ActionParamSchema[K]>((settings) => {
    const ids = [...scene.renderOrder()].filter((id) => pathEffectOf(scene.get(id))?.kind === kind);
    if (ids.length > 0) registry?.trigger('editPathEffect', { ...settings, ids });
  });
  usePathEffectProbe(scene);
  // Thunked, so a change reaches an action already bound.
  const latest = useLatest(config);
  // A computed key of a generic `K` widens to a string index, so the literal needs the cast to read as K's tuning.
  return useMemo(() => ({ [kind]: { params: () => latest.current } }) as ActionTunings, [kind, latest]);
}

/** The bounds of each part a path effect in `scene` paints, by node id. */
export type PathEffectProbe = Record<string, { x: number; y: number; width: number; height: number }[]>;

/**
 * Test probe `pathEffects`: what each live effect paints right now, read
 * from the live scene, so a test sees what the canvas does rather than what
 * a fresh scene loaded from a snapshot would.
 */
function usePathEffectProbe(scene: LabScene): void {
  useEffect(() => {
    const hook = window.__weaselTest;
    if (!hook) return;
    return hook.registerProbe('pathEffects', (): PathEffectProbe => {
      const out: PathEffectProbe = {};
      for (const id of scene.renderOrder()) {
        const node = scene.get(id)!;
        if (pathEffectOf(node) === null) continue;
        const deps = (node.dependsOn as readonly NodeId[]).map((d) => derivedDepOf(scene, d));
        out[id] = (pathEffectParts(node, deps) ?? []).map(({ path }) => boundsOfPath(path));
      }
      return out;
    });
  }, [scene]);
}
