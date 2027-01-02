import { createPart, getOwn } from '@weasel-js/registry';
import { useCallback, useMemo, type RefObject } from 'react';
import { useLatest } from '@weasel-js/react';
import type { Dispatcher, RuleCtx } from '@weasel-js/routing';
import type { NodeId } from 'core/scene/types';
import type { SceneChanges } from 'core/scene/store/sceneChanges';
import type { View } from 'core/viewport/view';
import { mergeVisibilityRules, never, useHoverTracking, type HoverTracking, type VisibilityRules } from 'domains/chrome-caps';
import {
  useChromeCaps,
  type ChromeCaps,
  type ChromeCapsSource,
  type ViewRuleInputs,
} from 'domains/chrome-caps/useChromeCaps';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { useOptionalViewRegistry } from '../subviews/viewRegistry';
import { presetChromeRules, type EnabledPresets } from './features';
import { PRESET_OWNED_CHROME } from './presets/chrome';
import type { BestHitPicker } from './useBestHit';
import { worldPointAt } from './worldPointAt';
import { pickViewFor } from './useScenePickers';
import { useChromeRulesDep } from '../deps/chromeRules';

/**
 * The node under the pointer, for `RuleCtx.hover`. One lookup, not a
 * client-to-world thunk beside a picker: the point and the camera its
 * tolerance converts against have to come from the same view. Hover has no
 * pointer to capture, so whichever view is under the cursor owns the point.
 */
export function useSceneHover(args: {
  canvasApiRef: RefObject<Pick<CanvasExtensionApi, 'clientToWorld'> | null>;
  /** The surface's own camera, for a point no declared view claims. */
  viewRef: { readonly current: View };
  nodeAtPointRef: { readonly current: BestHitPicker | undefined };
  picker?: BestHitPicker | undefined;
  layerVisibility?: object | undefined;
  layerOrder?: readonly string[] | undefined;
  onChange?: (id: NodeId | null) => void;
  /** The scene, whose changes can move a node under a still pointer. */
  scene: Pick<SceneChanges, 'subscribe'>;
  /** The surface camera's change notice, which moves the world under a still pointer. */
  subscribeView: (fn: () => void) => () => void;
}): HoverTracking {
  const { canvasApiRef, viewRef, nodeAtPointRef, onChange, scene, subscribeView, picker, layerVisibility, layerOrder } = args;
  const surfaceViewRegistry = useOptionalViewRegistry();
  const subscribeChanges = useCallback((changed: () => void) => {
    if (surfaceViewRegistry) return surfaceViewRegistry.subscribeFrame(changed);
    const offScene = scene.subscribe(changed);
    const offView = subscribeView(changed);
    return () => { offScene(); offView(); };
  }, [scene, subscribeView, surfaceViewRegistry]);
  const nodeAtClientPoint = useCallback((clientX: number, clientY: number) => {
    const api = canvasApiRef.current;
    if (!api) return null;
    const target = surfaceViewRegistry?.resolver.at(null, clientX, clientY);
    const at = worldPointAt(api, target, clientX, clientY);
    if (!at) return null;
    // A view judges its own layers; the surface's gate is the picker's default.
    const hit = nodeAtPointRef.current?.(
      { x: at[0], y: at[1] },
      target?.id != null
        ? pickViewFor(surfaceViewRegistry ?? null, target.id, viewRef.current)
        : target?.view ?? viewRef.current,
    );
    return hit ? { id: hit.id as NodeId } : null;
    // Surface gates and the live picker can change without a scene or camera event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasApiRef, nodeAtPointRef, surfaceViewRegistry, viewRef, picker, layerVisibility, layerOrder]);
  return useHoverTracking({
    ...(onChange ? { subscribeChanges } : {}),
    nodeAtClientPoint,
    ...(onChange ? { onChange } : {}),
  });
}

/**
 * The surface's chrome-visibility rules: the presets' defaults under the
 * consumer's `chromeVisibility`, which wins.
 *
 * An unselectable canvas hides the marquee and lasso by default: every
 * selection write no-ops there, so the select tool's empty-drag binding still
 * claims the gesture, keeping it from falling through to an ambient drag such
 * as insert, but paints nothing.
 */
export function useChromeRules(args: {
  enabled: EnabledPresets;
  selectable: boolean;
  chromeVisibility: VisibilityRules | undefined;
}): VisibilityRules {
  const { enabled, selectable, chromeVisibility } = args;
  return useMemo(() => {
    const defaults = presetChromeRules(enabled, PRESET_OWNED_CHROME);
    if (!selectable) {
      defaults['action.marquee'] = never;
      defaults['action.lasso'] = never;
    }
    return mergeVisibilityRules(defaults, chromeVisibility);
  }, [chromeVisibility, selectable, enabled]);
}

const hiddenSets = createPart((hides: readonly string[]): ReadonlySet<string> => new Set(hides));

/** The chrome the active tool hides (`ToolDef.hides`), or undefined. */
export function hiddenChromeOf(tools: { active: string | null; registry: Readonly<Record<string, { hides?: readonly string[] }>> }): ReadonlySet<string> | undefined {
  const hides = tools.active ? getOwn(tools.registry, tools.active)?.hides : undefined;
  return hides ? hiddenSets(hides) : undefined;
}

/** The chrome-caps answers for the surface's own view. */
export function useSurfaceChromeCaps(args: {
  source: ChromeCapsSource;
  /** The selection as rendered. `SelectionApi.current` can be a live getter
   *  that runs ahead of the commit the painted chrome was built from. */
  selection: readonly NodeId[];
  getMultiActive?: (() => boolean) | undefined;
  viewRef: { readonly current: View };
  dispatcher: Pick<Dispatcher, 'getActiveAction'>;
}): {
  chromeCaps: ChromeCaps;
  getIsVisible: () => (id: string) => boolean;
  getRuleCtx: () => RuleCtx | undefined;
} {
  const { viewRef, dispatcher, getMultiActive } = args;
  const chromeCaps = useChromeCaps(args.source);
  const committedSelectionRef = useLatest(args.selection);
  const currentRuleInputs = useCallback((): ViewRuleInputs => ({
    selection: committedSelectionRef.current,
    multiActive: getMultiActive?.() ?? false,
    view: viewRef.current,
    action: dispatcher.getActiveAction(),
  }), [dispatcher, committedSelectionRef, viewRef, getMultiActive]);
  const getIsVisible = useCallback(
    (): ((id: string) => boolean) => chromeCaps.isVisible(currentRuleInputs()),
    [chromeCaps, currentRuleInputs],
  );
  const getRuleCtx = useCallback(
    () => chromeCaps.ruleCtx(currentRuleInputs()),
    [chromeCaps, currentRuleInputs],
  );
  return { chromeCaps, getIsVisible, getRuleCtx };
}

/**
 * The surface's chrome: hover tracking, the visibility rules with the `chromeRules` dep that sets
 * them at run time, and the chrome-caps answers they feed. `source` is the chrome-caps source minus the parts built here.
 */
export function useSceneCanvasChrome(args: {
  source: Omit<ChromeCapsSource, 'rules' | 'getHover'>;
  rules: Parameters<typeof useChromeRules>[0];
  hover: Omit<Parameters<typeof useSceneHover>[0], 'viewRef'>;
  selection: readonly NodeId[];
  getMultiActive?: (() => boolean) | undefined;
  viewRef: { readonly current: View };
  dispatcher: Pick<Dispatcher, 'getActiveAction'>;
}) {
  const { rules, viewRef } = args;
  // Always on: a rule the `chromeRules` dep sets and a binding's `hovering` gate read it too.
  const { getHover, canvasRef: trackHoverOn } = useSceneHover({ ...args.hover, viewRef });
  const chromeRules = useChromeRulesDep(useChromeRules(rules));
  const caps = useSurfaceChromeCaps({
    source: { rules: chromeRules.rules, getHover, ...args.source },
    selection: args.selection,
    getMultiActive: args.getMultiActive,
    viewRef,
    dispatcher: args.dispatcher,
  });
  return { ...caps, trackHoverOn, chromeRules: chromeRules.dep };
}
