import { useInsertionEffect, useMemo, useRef } from 'react';
import { viewToMat3, type DrawCommand, type WeaselRenderer } from '@weasel-js/renderer';
import type { Rect } from '@weasel-js/geom';
import type { View } from 'core/viewport/view';
import type { CanvasIdReadOptions } from '../extension/canvasExtension';
import type { IdReaders } from '../surface/useCanvasHandle';
import { paintedIdOptions } from './paintedIdOptions';
import type { FrameLoop } from '../frame/useFrameLoop';

/** The last frame a canvas painted, as an id read draws it: with no layer from tiles, whose pixels carry no ids. */
export interface IdFrame {
  renderer: WeaselRenderer;
  /** Built from the inputs the frame read, on first ask for a tiled frame. */
  commands: () => readonly DrawCommand[];
  /** Whether `commands` is built yet, and so is the painted frame's own whatever has changed since. */
  built: () => boolean;
  view: View;
}

/**
 * Whether the frames `frames` hold can be read for the ids they painted. A frame whose commands are not built yet would
 * build them from inputs an edit may have moved since, so when a redraw is pending this paints first, in place, which
 * replaces those frames: read them again after. False when it had to paint and could not (a hidden canvas, a lost
 * context, a read from inside a paint), so there is no frame to read.
 */
export function idFramesReadable(
  frames: Iterable<{ built(): boolean }>, loop: Pick<FrameLoop, 'paintNow' | 'contentPending'>,
): boolean {
  for (const frame of frames) if (!frame.built()) return !loop.contentPending() || loop.paintNow();
  return true;
}

const NO_READERS: IdReaders = { readIds: () => Promise.resolve(null), readIdsSync: () => null };

/**
 * Publish the canvas's id reads of `lastRef`'s frame into `readIdsRef`: the ids the canvas last painted. A frame whose
 * commands are not built yet would build them from inputs an edit may have moved since, so when a redraw is pending
 * the read paints first, in place, and reads the frame it painted; one that cannot paint now (a hidden canvas, a
 * lost context, a read from inside a paint) answers `null`, no frame to read.
 */
export function useIdReaders(
  lastRef: { readonly current: IdFrame | null },
  loop: Pick<FrameLoop, 'paintNow' | 'contentPending'>,
): { readonly current: IdReaders } {
  const readIdsRef = useRef<IdReaders>(NO_READERS);
  const { paintNow, contentPending } = loop;
  const readers = useMemo<IdReaders>(() => {
    const live = () => {
      const was = lastRef.current;
      if (was && !idFramesReadable([was], { paintNow, contentPending })) return null;
      const last = lastRef.current;
      return last && !last.renderer.isContextLost() ? last : null;
    };
    const args = (last: IdFrame, rect: Rect, options?: CanvasIdReadOptions) =>
      [last.commands() as DrawCommand[], viewToMat3(last.view), paintedIdOptions(rect, options)] as const;
    return {
      readIds: (rect, options) => {
        const last = live();
        return last ? last.renderer.renderIdsAsync(...args(last, rect, options)) : Promise.resolve(null);
      },
      readIdsSync: (rect, options) => {
        const last = live();
        if (!last) return null;
        return last.renderer.backend === 'webgpu' ? null : last.renderer.renderIds(...args(last, rect, options));
      },
    };
  }, [lastRef, paintNow, contentPending]);
  useInsertionEffect(() => {
    readIdsRef.current = readers;
  });
  return readIdsRef;
}
