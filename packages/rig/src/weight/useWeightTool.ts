import { useMemo } from 'react';
import { useKitSettings, useLatest } from '@weasel-js/react';
import {
  shareToolOptions, type ToolKeybinding, type ToolOptionShare, defineTool, type NodeId,
} from '@weasel-js/routing';
import type { PoseDescriptor, Scene } from '@weasel-js/core';
import type { Tool } from '@weasel-js/core';
import { createBoneOverlay } from '../bone/boneOverlay';
import { listenAll, placedRig } from '../bone/placedRig';
import { useLiveSubscribe } from '../bone/liveSubscribe';
import { activeJointIn, createRigEditState, type RigEditState } from '../bone/rigEditState';
import { createWeightActions, weighedPaths, WEIGHT_TOOL_OPTIONS, type WeightEnv } from './weightActions';
import { createWeightOverlay } from './weightOverlay';
import { icon } from '../icons.gen';
import type {} from '../actionParamSchema';

/** Options for `useWeightTool`. */
export interface UseWeightToolOptions {
  scene: Scene<unknown, string, unknown>;
  /** The node whose data holds the skeleton; the tool paints the paths under it. */
  rig: () => NodeId | null;
  /** Shared with `useBoneTool`, so both act on one joint. Default: the tool's own. */
  state?: RigEditState;
  /** Override the default keybinding (`{ key: 'W' }`). Pass `null` to omit. */
  keybinding?: ToolKeybinding | null;
  /** Screen px around a joint within which a click picks it. Default 10. */
  reachPx?: number;
  /** Notified when what `rig` answers changes other than through the scene, so the tool's
   *  overlay repaints. Not needed when `rig` reads only the scene.
   *  Keep it stable across renders: a new function is taken for a new source, and repaints the overlays. */
  subscribe?: (listener: () => void) => () => void;
  /** The descriptor the rig's pose is read through, to place its skeleton. Give the one handed to
   *  `useRigNode`. Default `AUTO_POSE_DESCRIPTOR`. */
  descriptor?: PoseDescriptor<unknown>;
  /** Laid over its options' shares: `{ radiusPx: BRUSH_SIZE_PX }` (`@weasel-js/brush`) gives it the size every
   *  brush naming that key shares. Keep it stable across renders. */
  share?: ToolOptionShare;
}

/**
 * Paints how much the active joint weighs each point of the paths under a rig node, into
 * their `data.skin`. A click on a joint makes it the active one. A drag is a round brush:
 * points under it follow the active joint more, the nearer the brush's center, and their
 * other joints give way; with Alt held they follow it less. A click away from any joint is
 * one dab while a joint is active, and nothing while none is. Its size is its options' `radiusPx` ({@link WEIGHT_TOOL_OPTIONS}), stepped by `[` `]`
 * and Shift+wheel, and its cursor is a ring that size. Every point shows as a dot colored by
 * the active joint's share of it. A stroke is one undo entry, and until it ends its weights are in `state.painted()`, which `useRigNode`
 * binds when given the same `state` as `painting`.
 */
export function useWeightTool(options: UseWeightToolOptions): Tool {
  const ownState = useMemo(() => createRigEditState(), []);
  const state = options.state ?? ownState;
  const opts = useLatest({
    scene: options.scene, rig: options.rig, reachPx: options.reachPx ?? 10, descriptor: options.descriptor,
  });
  const subscribe = useLiveSubscribe(options.subscribe);
  const env = useMemo((): WeightEnv => ({
    state,
    scene: () => opts.current.scene,
    placed: () => placedRig(opts.current.scene, opts.current.rig(), opts.current.descriptor),
    reachPx: () => opts.current.reachPx,
    painted: () => state.painted(),
    paint: (next) => state.paint(next),
  }), [opts, state]);

  const actions = useMemo(() => createWeightActions(env), [env]);
  const kitSettings = useKitSettings();
  const overlay = useMemo(() => {
    const listen = listenAll((fn) => state.listen(fn), subscribe, (fn) => kitSettings.subscribe(fn));
    const active = () => {
      const at = env.placed();
      return activeJointIn(state, at?.id, at?.skeleton);
    };
    return [
      createWeightOverlay({
        id: 'weight-tool-points',
        paths: () => weighedPaths(env),
        active,
        subscribe: listen,
        pointRadiusPx: () => kitSettings.get('targets.weightPointRadiusPx'),
      }),
      createBoneOverlay({
        id: 'weight-tool-skeleton',
        skeleton: () => env.placed()?.skeleton ?? null,
        active,
        subscribe: listen,
        jointRadiusPx: () => kitSettings.get('targets.boneJointRadiusPx'),
      }),
    ];
  }, [env, state, kitSettings, subscribe]);

  const { keybinding, share } = options;
  return useMemo(() => defineTool({
    id: 'weight',
    capabilities: ['rig.edit'],
    hookName: 'useWeightTool',
    cursor: 'crosshair',
    presentation: { label: 'Weight', icon: icon('weight'), group: 'shape' },
    ...(keybinding === null ? {} : { keybinding: keybinding ?? { key: 'W' } }),
    actions,
    options: shareToolOptions(WEIGHT_TOOL_OPTIONS, share),
    overlay,
    onDeactivate: () => env.paint(null),
    bindings: [
      { spec: { kind: 'click', mods: { shift: 'optional', alt: 'optional' } }, actionId: 'weight.dab', opts: { id: 'weight.dab' } },
      { spec: { kind: 'drag', mods: { shift: 'optional', alt: 'optional' } }, actionId: 'weight.paint', opts: { id: 'weight.paint' } },
    ],
  }), [actions, overlay, keybinding, env, share]);
}
