import type { CanvasSource } from '@weasel-js/loupe';
import { createPart } from '@weasel-js/registry';
import { type LoupeSource, resolveLoupeSource } from '../sourceLens';
import { createRelay } from './relay';

/** How long a capture or a sample keeps a captured canvas copying its frames after it was last asked for one, with
 *  no lens attached: what Difference, the pixel grid, and the eyedropper read between their asks. */
export const CAPTURE_HOLD_MS = 1000;

const feedFor = createPart((src: CanvasSource) => (fn: () => void) => src.subscribeFrame(fn));

/**
 * Who is reading the canvas `source` names now, and the retain that keeps a captured one copying frames while they
 * do: the lens cells attached, and anything that asked within {@link CAPTURE_HOLD_MS}. Frame listeners follow the
 * canvas the getter names now.
 */
export function createCanvasHold(source: LoupeSource, isShown: (src: CanvasSource) => boolean) {
  let cells = 0;
  let briefly = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  // Keyed on the resolved source: an inline getter is a new function every render.
  let held: { source: CanvasSource; release: () => void } | null = null;
  const frames = createRelay(() => {
    const src = resolveLoupeSource(source);
    return src
      ? {
          owner: src,
          presentation: isShown(src),
          subscribe: feedFor(src),
        }
      : null;
  });

  const hold = (src: CanvasSource | null) => {
    const next = cells > 0 || briefly ? src : null;
    if (held?.source === next) return;
    const previous = held;
    // Recorded before retaining: a retain can redraw at once, and a listener capturing then holds again.
    const mine = next ? { source: next, release: () => {} } : null;
    held = mine;
    previous?.release();
    if (!mine) return;
    let release: () => void;
    try {
      release = mine.source.retain();
    } catch (error) {
      if (held === mine) held = null;
      throw error;
    }
    if (held === mine) mine.release = release;
    else release();
  };
  /** The canvas the getter names now, held or let go as its readers stand. */
  const resolve = (): CanvasSource | null => {
    const src = resolveLoupeSource(source);
    hold(src);
    frames.refresh();
    return src;
  };
  return {
    resolve,
    /** Holds the canvas for {@link CAPTURE_HOLD_MS} from now, so its drawer's next `capture` gives a frame. */
    holdAwhile(): CanvasSource | null {
      briefly = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        briefly = false;
        timer = null;
        resolve();
      }, CAPTURE_HOLD_MS);
      return resolve();
    },
    /** One more lens cell reading, or `-1` one fewer. */
    count(delta: 1 | -1): void {
      cells += delta;
      try {
        resolve();
      } catch (error) {
        if (delta === 1) {
          cells--;
          if (cells === 0 && !briefly) hold(null);
        }
        throw error;
      }
    },
    subscribe: frames.subscribe,
  };
}
