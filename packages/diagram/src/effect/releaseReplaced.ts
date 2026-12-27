import { useEffect, useRef } from 'react';
import { bitmapSrc } from '@weasel-js/core';
import { releaseImageSource } from '@weasel-js/core/renderer';
import type { DiagramSpec } from '../dataTypes';
import { useReleaseOnUnmount } from '../releaseOnUnmount';
import type { EffectRun } from './types';

/** Free the texture of each of `run`'s previews that `painted`, the specs drawn, no longer shows, and of every
 *  one on unmount, rather than leave it until the bitmap is collected. One shown again is uploaded again. Runs
 *  after `DiagramView` has reconciled the specs. */
export function useReleaseReplaced(run: EffectRun | undefined, painted: readonly DiagramSpec[]): void {
  const shown = useRef<ReadonlySet<ImageBitmap>>(new Set());
  useEffect(() => {
    const srcs = new Set(painted.map((spec) => (spec.data as { image?: { src: string } }).image?.src));
    const previews = Object.values(run?.stages ?? {}).flatMap((s) => Object.values(s.previews ?? {}));
    const now = new Set(previews.filter((bitmap) => srcs.has(bitmapSrc(bitmap))));
    for (const old of shown.current) if (!now.has(old)) releaseImageSource(old);
    shown.current = now;
  }, [run, painted]);
  useReleaseOnUnmount(shown, releaseImageSource);
}
