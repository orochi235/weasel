import { HOME_VIEW, fitViewToBounds } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import type { View } from '@weasel-js/geom';
import { useCallback, useEffect, useRef } from 'react';
import type { PageSize } from './paperLayer';

const NOT_FIT = Symbol('not fit yet');

/** Options for {@link usePageFit}. */
export interface PageFitOptions {
  /** What the fit leaves around the page, in screen pixels. Default 24. */
  padding?: number;
  /** The smallest scale the fit may zoom out to, `fitViewToBounds`' default (0.1) if unset. Lower it for a page wider
   *  than ten views. A host using `usePages` too gives it the same one. */
  minScale?: number;
}

/**
 * Fits the page — at the world origin unless it says where it is — to the workspace on the first measured size and whenever `fitKey` changes,
 * deliberately not on later resizes, which would hijack the user's pan and zoom. `page` is
 * `null` in a document without pages (`usePages`' `shown`), and the fit is then the world origin
 * at scale 1. Returns the refit itself, for `viewport.recenter`; its identity never changes.
 */
export function usePageFit(
  workspace: { width: number; height: number },
  fitKey: unknown,
  page: (PageSize & { x?: number; y?: number }) | null,
  setView: (view: View) => void,
  { padding = 24, minScale }: PageFitOptions = {},
): () => void {
  const lastFitKeyRef = useRef<unknown>(NOT_FIT);
  const workspaceRef = useLatest(workspace);
  const pageRef = useLatest(page);
  const setViewRef = useLatest(setView);
  const optionsRef = useLatest({ padding, minScale });
  const recenter = useCallback(() => {
    const dims = workspaceRef.current;
    if (dims.width === 0 || dims.height === 0) return;
    const p = pageRef.current;
    if (p === null) {
      setViewRef.current(HOME_VIEW);
      return;
    }
    setViewRef.current(fitViewToBounds(
      { x: p.x ?? 0, y: p.y ?? 0, width: p.width, height: p.height },
      dims,
      HOME_VIEW,
      optionsRef.current,
    ) ?? HOME_VIEW);
  }, [workspaceRef, pageRef, setViewRef, optionsRef]);
  useEffect(() => {
    if (workspace.width === 0 || workspace.height === 0) return;
    if (lastFitKeyRef.current === fitKey) return;
    lastFitKeyRef.current = fitKey;
    recenter();
  }, [fitKey, workspace.width, workspace.height, page?.width, page?.height, recenter]);
  return recenter;
}
