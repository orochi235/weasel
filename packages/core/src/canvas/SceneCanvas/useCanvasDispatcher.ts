import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react';
import { useLatest } from '@weasel-js/react';
import { createDispatcher, type ActionsRegistry, type Dispatcher } from '@weasel-js/routing';
import type { SceneCanvasApi } from '../extension/canvasExtension';
import type { GestureSource } from '../frame/gestureBounds';
import { createDispatcherPreviewSources, createGestureSource } from './dispatcherGestureBounds';
import { publishPreviews } from '../previews/publishPreviews';
import type { Scene } from 'core/scene/types';

/**
 * One `Dispatcher` for the current scene of a `<SceneCanvas>`, shared by the gesture
 * mounter that pumps input into it and the layers that walk its in-flight
 * handles, with the lookups those layers and `<Canvas>` read it through. It
 * resolves an action id in `registry`, read at call time, and publishes its
 * in-flight previews on `scene`.
 */
export function useCanvasDispatcher(registry: ActionsRegistry | null, scene: Scene<unknown, string, unknown>): {
  dispatcher: Dispatcher;
  resolveAll: SceneCanvasApi['resolveAll'];
  resolverRef: RefObject<SceneCanvasApi['resolveAll'] | null>;
  /** In-flight preview ids, nascent-insert bounds, and the pump signal. */
  gestureSource: GestureSource;
  /** Ids whose committed paint an in-flight ghost hides. */
  previewIdsExtra: () => string[];
  /** The pose an in-flight handle proposes for an id. */
  previewPoseExtra: (id: string) => unknown;
} {
  const registryRef = useLatest(registry);
  const owner = useMemo(() => ({
    scene,
    dispatcher: createDispatcher({ getAction: (id) => registryRef.current?.list().find((a) => a.id === id) }),
  }), [scene, registryRef]);
  const { dispatcher } = owner;
  const resolverRef = useRef<SceneCanvasApi['resolveAll'] | null>(null);
  const resolveAll = useCallback<SceneCanvasApi['resolveAll']>((input, options) =>
    resolverRef.current?.(input, options) ?? [], []);
  const gestureSource = useMemo(() => createGestureSource(() => dispatcher), [dispatcher]);
  const { previewIdsExtra, previewPoseExtra } = useMemo(
    () => createDispatcherPreviewSources(() => dispatcher), [dispatcher],
  );
  useEffect(() => {
    const unpublish = publishPreviews(owner.scene, dispatcher);
    return () => {
      unpublish();
      dispatcher.cancelAll('cancel', { keepUi: true });
    };
  }, [owner, dispatcher]);
  return { dispatcher, resolveAll, resolverRef, gestureSource, previewIdsExtra, previewPoseExtra };
}
