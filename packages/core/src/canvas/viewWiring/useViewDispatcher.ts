/** A `<CanvasView>`'s own dispatcher, and what the view reads off it. */
import { useCallback, useEffect, useMemo } from 'react';
import type { View } from 'core/viewport/view';
import { createDispatcher, type SelectionApi } from '@weasel-js/routing';
import {
  createGestureSource,
  createDispatcherPreviewSources,
} from '../SceneCanvas/dispatcherGestureBounds';
import { previewDataLifetime, trackPreviewData } from '../previews/previewData';
import type { Scene } from 'core/scene/types';
import type { ViewRuleInputs } from '../subviews/viewInputs';

/**
 * One dispatcher per view: in-flight handles are per-view state, and two views
 * must not be able to see each other's. `own` is the gesture-shaped half of the
 * view's helpers, read off this dispatcher, which is where a gesture inside the
 * view lands; `ruleInputs` is the chrome-caps context the view answers for.
 */
export function useViewDispatcher(
  selectionNow: () => SelectionApi, camera: () => View, getMultiActive: () => boolean,
  scene?: Scene<unknown, string, unknown>,
) {
  const owner = useMemo(() => ({ scene, dispatcher: createDispatcher() }), [scene]);
  const { dispatcher } = owner;
  useEffect(() => {
    if (!owner.scene) return;
    const scene = owner.scene;
    const keepTracked = previewDataLifetime(scene);
    const stop = dispatcher.subscribe(() => {
      const handles = dispatcher.inFlight();
      keepTracked(handles.values());
      for (const handle of handles.values()) trackPreviewData(scene, handle);
    });
    return () => { stop(); keepTracked([]); };
  }, [dispatcher, owner]);

  const own = useMemo(() => ({
    gestureSource: createGestureSource(() => dispatcher),
    ...createDispatcherPreviewSources(() => dispatcher),
  }), [dispatcher]);

  const ruleInputs = useCallback((): ViewRuleInputs => ({
    selection: selectionNow().get(),
    multiActive: getMultiActive(),
    view: camera(),
    action: dispatcher.getActiveAction(),
  }), [camera, selectionNow, dispatcher, getMultiActive]);

  return { dispatcher, own, ruleInputs };
}
