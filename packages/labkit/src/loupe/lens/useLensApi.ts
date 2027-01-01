import { useLatest } from '@weasel-js/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createLensApiBinding, type LensApi, type LensApiRefs } from './lensApi';
import type { LensScene } from './lensTypes';

/**
 * A lens api over `scene` for as long as the calling component is mounted, disposed when it unmounts, so a scene
 * that outlives the component keeps none of its Follow holds or listeners.
 */
export function useLensApi<C>(scene: LensScene<C>, refs: LensApiRefs<C>): LensApi<C> {
  const latest = useLatest(refs);
  const [binding, setBinding] = useState(() => createLensApiBinding(scene, () => latest.current));
  if (binding.api.scene !== scene) {
    setBinding(createLensApiBinding(scene, () => latest.current));
  }
  const { api, refreshRefs } = binding;
  useLayoutEffect(() => refreshRefs());
  const disposed = useRef<LensApi<C> | null>(null);
  useEffect(() => {
    // StrictMode's remount comes back to an API the cleanup disposed.
    if (disposed.current === api) {
      setBinding(createLensApiBinding(scene, () => latest.current));
      return;
    }
    return () => {
      disposed.current = api;
      api.dispose();
    };
  }, [api, scene, latest]);
  return api;
}
