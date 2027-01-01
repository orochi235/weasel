import { registerPresentationOwner } from 'domains/presentation/presentationStep';
/**
 * Builds a stable `ViewApi` that reads from `currentViewRef` and writes via
 * `onViewChange`. It does **not** call `useDepSource('view', ...)` itself:
 * `useStandardActions` publishes the `view` dep it is handed.
 */
import { useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import type React from 'react';
import type { ViewApi } from 'interactions/actions/depTypes/depSchema';
import type { ViewAnimationApi } from 'core/viewport/useViewAnimation';
import type { DecayLoopOptions } from 'core/viewport/useDecayLoop';
import type { View } from 'core/viewport/view';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { HOME_VIEW } from 'core/viewport/homeView';

interface Wiring {
  currentViewRef: React.RefObject<View>;
  canSet?: () => boolean;
  onViewChange: (v: View) => void;
  recenter?: () => View | void;
  hostSize?: () => { width: number; height: number } | null;
  animation?: ViewAnimationApi;
  decay?: DecayApi;
  layerIsPainted?: (layerId: string) => boolean;
  contentBounds?: () => Bounds | null;
  layerRanks?: () => ReadonlyMap<string, number> | null;
}

/** The slice of `useDecayLoop` the view dep republishes. */
export interface DecayApi {
  start(config: DecayLoopOptions): void;
  cancel(): void;
}

export function useViewDepSource(
  currentViewRef: React.RefObject<View>,
  onViewChange: (v: View) => void,
  recenter?: () => View | void,
  hostSize?: () => { width: number; height: number } | null,
  animation?: ViewAnimationApi,
  decay?: DecayApi,
  layerIsPainted?: (layerId: string) => boolean,
  contentBounds?: () => Bounds | null,
  layerRanks?: () => ReadonlyMap<string, number> | null,
  canSet?: () => boolean,
): ViewApi {
  // Every method reads through this, so the latest onViewChange / recenter /
  // runner is captured without the API object itself changing identity.
  const wiring = useLatest<Wiring>({
    currentViewRef, onViewChange, canSet, recenter, hostSize, animation, decay, layerIsPainted, contentBounds, layerRanks,
  });

  // An unwired optional member must read falsy — `viewportZoomAction` branches
  // on `view.recenter`, and a forwarder is truthy — so the identity-stable API
  // is rebuilt whenever that presence set changes. An API kept from before the
  // host dropped a member still has its forwarder: that one answers as the
  // member's absence does (`resetView`'s home, `set` for `animate`, no coasting,
  // every layer painted, nothing measured) rather than calling what is gone.
  const hasRecenter = !!recenter;
  const hasHostSize = !!hostSize;
  const hasAnimation = !!animation;
  const hasDecay = !!decay;
  const hasLayerIsPainted = !!layerIsPainted;
  const hasContentBounds = !!contentBounds;
  const hasLayerRanks = !!layerRanks;
  return useMemo((): ViewApi => {
    const set = (v: View) => {
      wiring.current.animation?.stopIfExternal();
      wiring.current.onViewChange(v);
    };
    const view: ViewApi = {
      get: () => wiring.current.currentViewRef.current,
      // Not the canvas's only cancel feed (`onViewChange` is), but a `view` dep
      // wired to something other than a `<SceneCanvas>` has only this one.
      set,
      canSet: () => wiring.current.canSet?.() ?? true,
      ...(hasRecenter ? { recenter: () => (wiring.current.recenter ? wiring.current.recenter() : HOME_VIEW) } : {}),
      ...(hasHostSize ? { hostSize: () => wiring.current.hostSize?.() ?? null } : {}),
      ...(hasAnimation
        ? {
            animate: (to: View, opts?: Parameters<ViewAnimationApi['animate']>[1]) => {
              const animation = wiring.current.animation;
              if (animation) animation.animate(to, opts);
              else set(to);
            },
            stopAnimation: () => wiring.current.animation?.stop(),
            animationTarget: () => wiring.current.animation?.target() ?? null,
          }
        : {}),
      ...(hasDecay
        ? {
            decay: (config: DecayLoopOptions) => wiring.current.decay?.start(config),
            stopDecay: () => wiring.current.decay?.cancel(),
          }
        : {}),
      ...(hasLayerIsPainted
        ? { layerIsPainted: (layerId: string) => wiring.current.layerIsPainted?.(layerId) ?? true }
        : {}),
      ...(hasContentBounds ? { contentBounds: () => wiring.current.contentBounds?.() ?? null } : {}),
      ...(hasLayerRanks ? { layerRanks: () => wiring.current.layerRanks?.() ?? null } : {}),
    };
    registerPresentationOwner(view, currentViewRef);
    return view;
  }, [wiring, currentViewRef, hasRecenter, hasHostSize, hasAnimation, hasDecay, hasLayerIsPainted, hasContentBounds, hasLayerRanks]);
}
